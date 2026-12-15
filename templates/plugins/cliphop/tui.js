import { Plugin } from "@opencode/plugin/tui";
import { rmSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { requestImage } from "./clipboard.js";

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

    async function paste() {
      const editor = renderer.currentFocusedEditor;
      if (busy || !editor || signal.aborted || !inPrompt()) return;
      const session = ui.router.current().sessionID;
      const text = editor.plainText;
      const focused = () => !signal.aborted && renderer.currentFocusedEditor === editor &&
        ui.router.current().sessionID === session && editor.plainText === text && inPrompt();
      busy = true;
      let directory;
      try {
        const image = await requestImage(renderer, signal);
        if (!focused()) return;
        directory = await mkdtemp("/tmp/cliphop-");
        const file = `${directory}/clipboard.png`;
        await writeFile(file, image, { mode: 0o600, flag: "wx" });
        if (!focused()) return;
        // OpenCode asynchronously converts a pasted PNG path to an inline attachment.
        renderer.keyInput.processPaste(Buffer.from(file));
        const pending = directory;
        const cleanup = () => {
          clearTimeout(timer);
          signal.removeEventListener("abort", cleanup);
          process.off("exit", cleanup);
          try { rmSync(pending, { recursive: true, force: true }); } catch {
            if (!signal.aborted) ui.toast.show({ title: "ClipHop", message: "Could not remove temporary PNG.", variant: "error" });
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
        bind: "ctrl+alt+v", run: paste,
      }],
      bindings: ["cliphop.paste"],
    }));
    return () => controller.abort();
  },
});
