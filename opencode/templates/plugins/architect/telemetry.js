import { mkdir, appendFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { homedir } from "node:os";
import { join } from "node:path";

const dir = join(process.env.XDG_STATE_HOME || join(homedir(), ".local/state"), "opencode/architect");
const tag = id => createHash("sha256").update(id).digest("hex").slice(0, 16);

export function recorder() {
  let ready;
  return async function record(sessionID, step, tokens) {
    ready ??= mkdir(dir, { recursive: true, mode: 0o700 });
    await ready;
    const { agent, model, started } = step;
    const row = {
      at: started, session: tag(sessionID), parent: step.parent && tag(step.parent),
      agent, model: `${model.providerID}/${model.id}`, effort: model.variant,
      ms: Date.now() - started, input: tokens.input, output: tokens.output,
      reasoning: tokens.reasoning, cached: tokens.cache?.read, written: tokens.cache?.write,
    };
    await appendFile(join(dir, "steps.jsonl"), JSON.stringify(row) + "\n", { mode: 0o600 });
  };
}
