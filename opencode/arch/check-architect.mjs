import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { setup } from "../templates/plugins/architect/server.js";
import { choose, routes } from "../templates/plugins/architect/routing.js";

export const config = JSON.parse(execFileSync("python", [
  "-I", fileURLToPath(new URL("./jsonc.py", import.meta.url)), "--template",
]));
const catalog = [];
for (const [role, refs] of Object.entries(routes)) {
  assert.equal(config.agents[role].model, refs[0]);
  for (const ref of refs) {
    const [name, variant] = ref.split("#");
    const [providerID, id] = name.split("/");
    let entry = catalog.find(m => m.id === id);
    if (!entry) catalog.push(entry = { providerID, id, enabled: true, variants: [] });
    if (variant) entry.variants.push({ id: variant });
  }
}
const now = Date.now();
const connection = used => ({
  active: true,
  samples: ["weekly", "5h"].map(window => ({ scope: "general", window, observedAt: now, used, source: "fixture" })),
});
const ai = { id: "openai", active: "connection", connections: [connection(85)] };
const claude = { id: "claude-agent", active: "unknown", profiles: true, connections: [connection(10), connection(10)] };
const snapshot = { integrations: [ai, claude], usageFreshnessSeconds: 150 };
const scout = (at, models = catalog) => choose("scout", models, snapshot, new Map(), at).ref;
const [luna, sonnet] = routes.scout;
const pick = (role, author) => choose(role, catalog, snapshot, new Map(), now, author).ref;
assert.equal(scout(now), sonnet);
ai.connections[0].samples[0].resetsAt = now + 1;
assert.equal(scout(now + 2), luna);
delete ai.connections[0].samples[0].resetsAt;
assert.equal(scout(now + 151000), luna);
claude.connections = [connection(100), connection(100)];
assert.equal(scout(now), luna);
assert.equal(pick("worker"), "openai/gpt-6.2-sol");
assert.equal(pick("advisor", "openai"), "openai/gpt-6.3-astra");
ai.connections[0].samples[0].used = 100;
assert.throws(() => scout(now), /No available/);
claude.connections = [connection(10)];
assert.equal(pick("worker"), "claude-agent/opus");
assert.equal(pick("advisor", "claude-agent"), "claude-agent/opus#xhigh");
assert.throws(() => scout(now, []), /No available/);
assert.equal(scout(now + 151000, catalog.filter(m => m.id !== "gpt-6-luna")), sonnet);

const hooks = {};
const stored = new Map();
// Like ctx.storage, every value is a copy: a later mutation persists only through set.
const storage = {
  get: async key => structuredClone(stored.get(key)),
  set: async (key, value) => { stored.set(key, structuredClone(value)); },
  remove: async key => { stored.delete(key); },
  scan: async ({ prefix }) => ({ entries: structuredClone([...stored].filter(([key]) => key.startsWith(prefix)).map(([key, value]) => ({ key, value }))) }),
};
const location = { directory: "/fixture" };
const updates = [];
const live = new Set();
let tool, selected, deliver;
// Hands one event to the newest plugin instance and lets its handler finish.
const emit = async event => { deliver(event); await new Promise(resolve => setImmediate(resolve)); };
const hook = (name, fn) => { hooks[name] = fn; };
const ctx = {
  storage, location, options: {},
  session: {
    hook, get: async ({ sessionID }) => ({
      location, agent: sessionID === "parent" ? "arch" : "scout", parentID: sessionID === "child" ? "parent" : undefined,
      time: live.has(sessionID) ? { busy: 2, idle: 1 } : { busy: 1, idle: 2 },
    }),
    switchModel: async ({ model }) => { selected = model; },
  },
  tool: { hook, transform: fn => fn({ add: t => { tool = t; } }) },
  rpc: Object.assign(() => ({ snapshot: async () => snapshot }), {
    register: async () => ({ events: { emit: async (_, value) => updates.push(value) } }),
  }),
  model: { list: async () => ({ data: catalog }) },
  provider: { list: async () => ({ data: catalog.map(m => ({ id: m.providerID, activation: "enabled" })) }) },
  event: { subscribe: () => ({ [Symbol.asyncIterator]: () => ({
    next: () => new Promise(resolve => { deliver = value => resolve({ value }); }),
  }) }) },
};
const parent = { sessionID: "parent", agent: "arch" };
const child = { sessionID: "child", agent: "scout" };
const call = async (action, props = {}, actor = parent) =>
  JSON.parse((await tool.execute({ action, ...props }, actor)).content);
const stop = await setup(ctx);
claude.connections = [connection(20)];
assert.equal(config.agents.arch.model, undefined);
assert.equal(routes.arch, undefined);
ai.connections = [connection(10)];
assert.equal(pick("advisor", "openai"), "claude-agent/opus#xhigh");
assert.equal(pick("advisor", "claude-agent"), "openai/gpt-6.3-astra");
const work = await call("create", { objective: "Migrate", tasks: ["Map", "Check"] });
await Promise.all(["T1", "T2"].map(task => call("start", { task })));
const before = id => {
  const input = { agent: "scout", description: "T1: Locate", prompt: "Locate" };
  return hooks["execute.before"]({ ...parent, id, tool: "subagent", input }).then(() => input.model);
};
assert.equal(await before("a"), luna);
await assert.rejects(before("duplicate"), /Wait/);
hooks["execute.after"]({ id: "a", result: { metadata: { sessionID: "child" } } });
async function retry(model, status) {
  const event = { ...child, error: { status }, model, decision: { retry: true, delay: 7000 } };
  await hooks.retry(event);
  return event.decision;
}
const first = { providerID: "openai", id: "gpt-6-luna" };
assert.deepEqual(await retry(first, 429), { retry: true, delay: 0 });
assert.equal(selected.id, "claude-sonnet-5");
assert.deepEqual(await retry(selected, 503), { retry: false });
await assert.rejects(before("duplicate"), /Wait/);
const report = { task: "T1", evidence: "src/main:3" };
await assert.rejects(call("verify", report), /Invalid transition/);
await assert.rejects(call("report", { ...report, task: "T2" }, child), /assignment/);
await assert.rejects(call("verify", report, child), /Not an Architect/);
await Promise.all([call("report", report, child), call("report", { ...report, task: "T2" })]);
assert.match(updates.at(-1).label, /2 reported/);
const compact = { ...parent, system: [] };
await hooks.compaction(compact);
assert.ok(compact.system[0].text.includes(work.id));
stop();
const other = { directory: "/other" };
await setup({ ...ctx, location: other, session: { ...ctx.session, get: async () => ({ location: other }) } });
assert.deepEqual(await call("list"), []);
await assert.rejects(call("resume", { contract: work.id }), /No resumable/);
await setup(ctx);
const resumed = { ...parent, sessionID: "new" };
assert.equal((await call("list", {}, resumed))[0].contract, work.id);
await call("resume", { contract: work.id }, resumed);
assert.equal(await call("read"), "No active contract");
for (const task of ["T1", "T2"]) await call("verify", { task, evidence: "Validated against main" }, resumed);
assert.equal((await call("read", {}, resumed)).done, true);
assert.equal(updates.at(-1).label, "Arch 2/2");
for (const pinned of [false, true]) {
  const dispose = await setup(ctx);
  const input = { agent: "scout", description: "Map callers", prompt: "Locate", model: pinned ? luna : undefined };
  await hooks["execute.before"]({ ...parent, id: "d", tool: "subagent", input });
  hooks["execute.after"]({ id: "d", result: { metadata: { sessionID: "child" } } });
  selected = undefined;
  if (!pinned) await hooks["execute.before"]({ ...child, tool: "work_contract" });
  assert.equal((await retry(first, 503)).retry, pinned);
  assert.equal(selected, undefined);
  dispose();
}
for (const [model, expected] of [
  ["claude-agent/opus", "openai/gpt-6.3-astra"],
  ["openai/gpt-6.2-sol", "claude-agent/opus#xhigh"],
  ["openai/gpt-6.3-astra", "claude-agent/opus#xhigh"],
]) {
  const [providerID, id] = model.split("/");
  const session = { location, agent: "arch", model: { providerID, id } };
  const dispose = await setup({ ...ctx, session: { ...ctx.session, get: async () => session } });
  async function review(description) {
    const input = { agent: "advisor", description, prompt: "Check" };
    await hooks["execute.before"]({ ...parent, id: "review", tool: "subagent", input });
    hooks["execute.after"]({ id: "review" });
    assert.equal(input.model, expected);
  }
  storage.set("author:parent", expected.split("/")[0]);
  await review("Review Arch");
  await call("create", { objective: "Extend", tasks: ["Implement"] });
  await call("start", { task: "T1" });
  await call("report", { ...report, next: "Assess risk" });
  await assert.rejects(call("add", { tasks: Array(24).fill("Extra") }), /24/);
  await assert.rejects(call("add", { tasks: ["Valid", " "] }), /characters/);
  const extended = await call("add", { tasks: ["Review"] });
  assert.equal(extended.next, "Assess risk");
  assert.equal(extended.tasks[0].evidence, report.evidence);
  assert.deepEqual(extended.tasks[1], { id: "T2", acceptance: "Review", state: "pending" });
  await call("start", { task: "T2" });
  session.model = { providerID: expected.split("/")[0], id: expected.split("/")[1] };
  await review("T2: Review T1");
  await call("archive");
  await assert.rejects(call("add", { tasks: ["Extra"] }), /No active/);
  dispose();
}
for (const failover of [false, true]) {
  const dispose = await setup(ctx);
  await call("create", { objective: "Cross-review", tasks: ["Implement", "Review"] });
  await call("start", { task: "T1" });
  const input = { agent: "worker", description: "T1: Implement", prompt: "Code" };
  await hooks["execute.before"]({ ...parent, id: "w", tool: "subagent", input });
  assert.equal(input.model, "claude-agent/opus");
  hooks["execute.after"]({ id: "w", result: { metadata: { sessionID: "child" } } });
  await assert.rejects(call("add", { tasks: ["Extra"] }, { ...child, agent: "worker" }), /Not an Architect/);
  if (failover) {
    await retry({ providerID: "claude-agent", id: "opus" }, 503);
    assert.equal(selected.id, "gpt-6.2-sol");
    assert.equal(selected.variant, undefined);
  }
  await call("report", report, { ...child, agent: "worker" });
  await call("start", { task: "T2" });
  dispose();
  const close = await setup(ctx);
  const review = { agent: "advisor", description: "T2: Review T1", prompt: "Check" };
  await hooks["execute.before"]({ ...parent, id: "r", tool: "subagent", input: review });
  assert.equal(review.model, failover ? "claude-agent/opus#xhigh" : "openai/gpt-6.3-astra");
  await call("archive");
  close();
}
for (const error of [
  { type: "provider.quota", message: "You've hit your 5-hour limit · resets 5:30pm (America/Lima)" },
  { type: "provider.internal", message: "Claude Code can't use your Claude subscription, usually because your plan has ended or a payment is past due" },
]) {
  const model = { providerID: "claude-agent", id: "opus" };
  const dispose = await setup(ctx);
  selected = undefined;
  const main = { ...parent, error, model, decision: { retry: false } };
  await hooks.retry(main);
  assert.deepEqual(main.decision, { retry: true, delay: 0 });
  assert.equal(selected.id, "gpt-6.2-sol");
  dispose();
  const close = await setup(ctx);
  selected = undefined;
  await hooks["execute.before"]({ ...parent, id: "q", tool: "subagent", input: { agent: "worker", description: "Implement", prompt: "Code" } });
  hooks["execute.after"]({ id: "q", result: { metadata: { sessionID: "child" } } });
  await hooks["execute.before"]({ ...child, tool: "edit" });
  const worker = { ...child, error, model, decision: { retry: false } };
  await hooks.retry(worker);
  assert.deepEqual(worker.decision, { retry: true, delay: 0 });
  assert.equal(selected.id, "gpt-6.2-sol");
  close();
}
await setup(ctx);
const exhausted = { ...parent, error: { status: 402 }, model: first };
await hooks.retry(exhausted);
assert.equal(selected.id, "opus");
assert.equal(await before("onlyClaude"), sonnet);
hooks["execute.after"]({ id: "onlyClaude" });
const both = { ...exhausted, model: selected };
await hooks.retry(both);
assert.deepEqual(both.decision, { retry: false });
await assert.rejects(before("none"), /No available/);
// The limit comes from the plugin option alone: Arch is told by the plugin, never by a number in the template.
assert.doesNotMatch(config.agents.arch.system, /concurrent children/);
const { maxChildren } = config.plugins.find(entry => entry.package === "./plugins/architect").options;
assert.ok(maxChildren === undefined || (Number.isInteger(maxChildren) && maxChildren > 0), "maxChildren: positive integer");
for (const [options, limit] of [[{}, 4], [{ maxChildren: 2 }, 2], [{ maxChildren: "6" }, 4]]) {
  const dispose = await setup({ ...ctx, options });
  const text = `At most ${limit} concurrent children, one scout per question.`;
  for (const [providerID, instructions] of [["openai", "Rules"], ["claude-agent", `Rules\n\n${text}`]]) {
    const event = { ...parent, model: { providerID }, system: [], options: { claudeCodeInstructions: "Rules" } };
    await hooks.context(event);
    assert.deepEqual([event.system, event.options.claudeCodeInstructions], [[{ type: "text", text }], instructions]);
  }
  const unaware = { ...child, system: [] };
  await hooks.context(unaware);
  assert.deepEqual(unaware.system, []);
  const launch = id => hooks["execute.before"]({ ...parent, id, tool: "subagent", input: { agent: "worker", description: "Implement", prompt: "Code" } });
  for (let slot = 0; slot < limit; slot++) await launch(`slot${slot}`);
  await assert.rejects(launch("extra"), /Wait/);
  dispose();
}
// Automatic start, follow-ups to a running child and assignments that survive a reload.
{
  const worker = { ...child, agent: "worker" };
  const launch = async (id, extra) => {
    const input = { agent: "worker", description: "T1: Implement", prompt: "Code", ...extra };
    await hooks["execute.before"]({ ...parent, id, tool: "subagent", input });
    return input;
  };
  let dispose = await setup(ctx);
  await call("create", { objective: "Reload", tasks: ["Implement"] });
  await assert.rejects(launch("untracked", { description: "Implement" }), /task ID/);
  await launch("first");
  assert.equal((await call("read")).tasks[0].state, "running");
  hooks["execute.after"]({ id: "first", result: { output: { sessionID: "child" } } });
  await assert.rejects(launch("again"), /already has a child/);
  const followUp = await launch("more", { sessionID: "child" });
  assert.deepEqual([followUp.model, followUp.prompt], [undefined, "Code"]);
  await assert.rejects(hooks["execute.before"]({ ...parent, sessionID: "new", id: "foreign", tool: "subagent", input: followUp }), /follow-up/);
  await hooks["execute.before"]({ ...worker, tool: "edit" });
  dispose();
  live.add("child");
  dispose = await setup(ctx);
  assert.equal((await launch("still", { sessionID: "child" })).model, undefined);
  // The child used a tool before the reload, so only exhausted quota may still switch its model.
  selected = undefined;
  assert.deepEqual(await retry({ providerID: "claude-agent", id: "opus" }, 503), { retry: false });
  assert.equal(selected, undefined);
  assert.deepEqual(await retry({ providerID: "claude-agent", id: "opus" }, 402), { retry: true, delay: 0 });
  dispose();
  dispose = await setup(ctx);
  await call("report", report, worker);
  assert.equal((await call("read")).tasks[0].author, "openai");
  await assert.rejects(launch("reported"), /task ID/);
  // A stopping server resumes its sessions on the next start, so only a real end forgets the child.
  await emit({ type: "session.execution.interrupted", data: { sessionID: "child", reason: "shutdown" } });
  assert.equal((await launch("kept", { sessionID: "child" })).model, undefined);
  await emit({ type: "session.execution.succeeded", data: { sessionID: "child" } });
  await assert.rejects(call("block", report, worker), /assignment/);
  dispose();
  dispose = await setup(ctx);
  await assert.rejects(call("block", report, worker), /assignment/);
  await call("archive");
  dispose();
  live.delete("child");
}
console.log("OK: Arch — quotas, primary/worker cross-review, contract expansion, fallback, no replay, pinned model, concurrency limit, automatic start, follow-ups, reload, compaction, isolation and resume.");
