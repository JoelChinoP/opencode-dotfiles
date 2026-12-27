// Local trial only. Never call the server or load sessions to summarize the counters.
import { createReadStream, existsSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";

const file = join(process.env.XDG_STATE_HOME || join(homedir(), ".local/state"), "opencode/architect/steps.jsonl");
const args = process.argv.slice(2);
if (args.length > 1 || (args.length && !["--clear", "--sessions"].includes(args[0]))) {
  throw new Error("Usage: node arch/architect-stats.mjs [--sessions | --clear]");
}
if (args[0] === "--clear") {
  rmSync(file, { force: true });
  console.log("Local Architect trial counters cleared. Set telemetry to false to stop recording.");
} else if (!existsSync(file)) {
  console.log("No Architect samples yet.");
} else {
  const totals = new Map();
  for await (const line of createInterface({ input: createReadStream(file) })) {
    let row;
    try { row = JSON.parse(line); } catch { continue; }
    const group = args[0] === "--sessions" ? row.parent ?? row.session : `${row.agent} ${row.model}#${row.effort}`;
    const counters = totals.get(group) ?? { group, steps: 0, input: 0, cached: 0, written: 0, output: 0, reasoning: 0, ms: 0 };
    for (const key of ["input", "cached", "written", "output", "reasoning", "ms"]) counters[key] += row[key] ?? 0;
    counters.steps++;
    totals.set(group, counters);
  }
  console.table([...totals.values()]);
}
