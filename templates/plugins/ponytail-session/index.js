import ponytail from "@dietrichgebert/ponytail";
import instructions from "./node_modules/@dietrichgebert/ponytail/hooks/ponytail-instructions.js";

export default {
  id: "ponytail",
  async setup(ctx) {
    const defaultMode = async () => (await ctx.storage.get("default")) ?? "lite";
    const modeFor = async (id) => (await ctx.storage.get(id)) ?? defaultMode();

    async function execute({ sessionID, prompt, delivery }) {
      const args = prompt.text.trim().toLowerCase();
      const match = /^(default\s+)?(lite|full|ultra|off)$/.exec(args);
      if (args && !match) throw new Error("Usage: /ponytail [default] lite|full|ultra|off");
      const global = Boolean(match?.[1]);
      let mode = match?.[2] ?? await modeFor(sessionID);
      const resume = !args && mode === "off";
      if (resume) {
        mode = await defaultMode();
        if (mode === "off") mode = "full";
      }
      if (args || resume) {
        await ctx.storage.set(global ? "default" : sessionID, mode);
      }
      await ctx.session.prompt({
        ...prompt, sessionID, delivery,
        text: `Ponytail ${global ? "default" : "mode for this chat"}: ${mode}. Acknowledge briefly.`,
      });
    }

    // Reutiliza el catálogo oficial sin ejecutar su persistencia global ni sus hooks.
    await ponytail.setup({
      skill: ctx.skill,
      session: { prompt: (input) => ctx.session.prompt(input), hook: () => {} },
      command: {
        transform: (register) => ctx.command.transform((editor) => register({
          add: (cmd) => editor.add(cmd.name === "ponytail" ? { ...cmd, execute } : cmd),
        })),
      },
    });

    async function inject(event) {
      const mode = await modeFor(event.sessionID);
      if (mode === "off") return;
      const text = instructions.getPonytailInstructions(mode);
      event.system.push({ type: "text", text });
      if (event.model?.providerID === "claude-agent" && typeof event.options?.claudeCodeInstructions === "string") {
        event.options.claudeCodeInstructions += `\n\n${text}`;
      }
    }
    await ctx.session.hook("context", inject);
    await ctx.session.hook("compaction", inject);
  },
};
