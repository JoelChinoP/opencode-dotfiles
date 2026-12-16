import { Plugin } from "@opencode/plugin/tui";
import { rmSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { requestFiles } from "./clipboard.js";

export default Plugin.define({
  id: "cliphop",
  setup(context) {
    if (!process.env.SSH_CONNECTION || !process.stdout.isTTY) return;
    const { renderer, keymap, ui } = context;
    const controller = new AbortController();
    const { signal } = controller;
    let busy = false;
    const inPrompt = () => keymap.mode.current() === "base" &&
      keymap.commands().some(command => command.id === "prompt.paste");

    async function paste(prepared) {
      const editor = renderer.currentFocusedEditor;
      if (busy || !editor || signal.aborted || !inPrompt()) return;
      const session = ui.router.current().sessionID;
      const text = editor.plainText;
      const focused = () => !signal.aborted && renderer.currentFocusedEditor === editor &&
        ui.router.current().sessionID === session && editor.plainText === text && inPrompt();
      busy = true;
      let directory;
      try {
        const files = await requestFiles(renderer, signal, prepared);
        if (!focused()) return;
        directory = await mkdtemp("/tmp/cliphop-");
        const paths = [];
        for (const { data, ext } of files) {
          const path = `${directory}/clipboard-${paths.length + 1}.${ext}`;
          await writeFile(path, data, { mode: 0o600, flag: "wx" });
          paths.push(path);
        }
        if (!focused()) return;
        // OpenCode reads pasted paths asynchronously before embedding the attachments.
        renderer.keyInput.processPaste(Buffer.from(paths.join(" ")));
        const pending = directory;
        const cleanup = () => {
          clearTimeout(timer);
          signal.removeEventListener("abort", cleanup);
          process.off("exit", cleanup);
          try { rmSync(pending, { recursive: true, force: true }); } catch {
            if (!signal.aborted) ui.toast.show({ title: "ClipHop", message: "Could not remove temporary files.", variant: "error" });
          }
        };
        const timer = setTimeout(cleanup, 10000);
        timer.unref();
        signal.addEventListener("abort", cleanup, { once: true });
        process.once("exit", cleanup);
        directory = undefined;
      } catch (error) {
        if (!signal.aborted) ui.toast.show({ title: "ClipHop", message: error.message, variant: "error" });
      } finally {
        busy = false;
        if (directory) await rm(directory, { recursive: true, force: true }).catch(() => {});
      }
    }

    keymap.layer(() => ({
      commands: [{
        id: "cliphop.paste", title: "Paste image over SSH", group: "ClipHop",
        bind: "ctrl+alt+v", run: () => paste(false),
      }, {
        id: "cliphop.files", title: "Paste prepared files over SSH", group: "ClipHop",
        bind: "ctrl+alt+shift+p", run: () => paste(true),
      }],
      bindings: ["cliphop.paste", "cliphop.files"],
    }));
    return () => controller.abort();
  },
});
