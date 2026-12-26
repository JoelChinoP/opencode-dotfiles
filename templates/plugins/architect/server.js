import { choose, routes } from "./routing.js";
import { contracts, progress } from "./work.js";
import { recorder } from "./telemetry.js";

// Claude reports lapsed subscriptions as provider.internal without a status.
const exhausted = error => error?.type === "provider.quota" || error?.status === 402 ||
  /insufficient[_ ]quota|quota exceeded|usage limit|credit balance|out of credits|can't use your Claude subscription/i.test(error?.message ?? "");
const unavailable = error => exhausted(error) || [401, 403, 404, 429, 500, 502, 503, 504].includes(error?.status) ||
  /rate limit|model not found|overloaded/i.test(error?.message ?? "");
const trackedRole = agent => agent === "arch" || Object.hasOwn(routes, agent);

export async function setup(ctx, quota, status) {
  const record = ctx.options?.telemetry === true ? recorder() : null;
  const cooldown = new Map();
  const children = new Map();
  const pending = new Map();
  const steps = new Map();
  const tracked = new Set();
  const work = contracts(ctx, (sessionID, label) => {
    void rpc.events.emit("changed", { sessionID, label }).catch(() => {});
  }, children);
  const rpc = await ctx.rpc.register(status, {
    progress: async ({ sessionID }) => ({ label: progress(await work.current(sessionID)) }),
  });
  await ctx.tool.transform(editor => editor.add(work.tool));

  async function route(role, tried = [], author) {
    const [catalog, providers, snapshot] = await Promise.all([
      ctx.model.list({ location: ctx.location }),
      ctx.provider.list({ location: ctx.location }),
      Promise.resolve().then(() => ctx.rpc(quota).snapshot({})).catch(() => undefined),
    ]);
    const available = new Set(providers.data.filter(p => p.activation === "enabled").map(p => p.id));
    return choose(role, catalog.data.filter(m => available.has(m.providerID) &&
      !tried.includes(`${m.providerID}/${m.id}`)), snapshot, cooldown, Date.now(), author);
  }

  await ctx.tool.hook("execute.before", async event => {
    const child = children.get(event.sessionID);
    if (child) child.startedWork = true;
    if (event.tool !== "subagent" || event.agent !== "arch") return;
    const { input, sessionID } = event;
    if (!Object.hasOwn(routes, input.agent)) throw new Error("Unsupported Architect role.");
    if (children.has(input.sessionID)) throw new Error("Wait for this assignment to finish.");
    const busy = [...children.values(), ...pending.values()].filter(job => job.parent === sessionID);
    if (busy.length >= 3 || (input.agent === "scout" && busy.some(job => job.role === "scout"))) {
      throw new Error("Wait for the current Architect jobs to finish.");
    }
    const job = { parent: sessionID, role: input.agent, pinned: !!input.model, tried: [] };
    pending.set(event.id, job);
    try {
      const workItem = await work.current(sessionID);
      if (workItem && !workItem.done && !workItem.archived) {
        job.task = input.description.match(/^(T\d+)\b/)?.[1];
        job.contract = workItem.id;
        if (!workItem.tasks.some(t => t.id === job.task && t.state === "running") ||
            busy.some(other => other.task === job.task)) throw new Error("Start a distinct task, then prefix description with its ID, e.g. T1: Map callers.");
        input.prompt = `Assigned work_contract task ${job.task}. Report or block this task with evidence.\n${input.prompt}`;
      }
      if (input.agent === "advisor") {
        const target = input.description.match(/\breview (T\d+|Arch)\b/i)?.[1].toUpperCase();
        if (target) job.author = workItem?.tasks.find(t => t.id === target)?.author;
        else job.author = job.contract ? workItem.lastAuthor : await ctx.storage.get(`author:${sessionID}`);
        job.author ??= (await ctx.session.get({ sessionID })).model?.providerID;
      }
      input.model ||= (await route(input.agent, [], job.author)).ref;
      job.name = input.model.split("#")[0];
    } catch (error) {
      pending.delete(event.id);
      throw error;
    }
  });
  await ctx.tool.hook("execute.after", event => {
    const job = pending.get(event.id);
    if (!job) return;
    pending.delete(event.id);
    const id = event.result?.metadata?.sessionID ?? event.result?.output?.sessionID;
    if (id) children.set(id, job);
    else if (unavailable(event.error)) cooldown.set(exhausted(event.error) ? job.name.split("/")[0] : job.name, Date.now() + 60000);
  });
  await ctx.session.hook("retry", async event => {
    const { sessionID, error, model } = event;
    const job = children.get(sessionID);
    if (!unavailable(error)) return;
    if (!job) {
      if (!exhausted(error) || !["openai", "claude-agent"].includes(model.providerID)) return;
      const session = await ctx.session.get({ sessionID });
      if (session.agent !== "arch") return;
      cooldown.set(model.providerID, Date.now() + (error.retryAfterMs || 60000));
      try {
        const next = await route("worker");
        await ctx.session.switchModel({ sessionID, model: next.model });
        event.decision = { retry: true, delay: 0 };
      } catch {
        event.decision = { retry: false };
      }
      return;
    }
    if (job.pinned) return;
    const failed = `${model.providerID}/${model.id}`;
    if (failed !== job.name) return;
    event.decision = { retry: false };
    cooldown.set(exhausted(error) ? model.providerID : failed, Date.now() + (error.retryAfterMs || 60000));
    // After tools have run, only exhausted quota may switch: the same session continues with its history.
    const settled = () => job.startedWork && !exhausted(error);
    if (settled() || job.tried.includes(failed)) return;
    job.tried.push(failed);
    if (job.tried.length >= routes[job.role].length) return;
    try {
      const next = await route(job.role, job.tried, job.author);
      if (children.get(sessionID) !== job || settled()) return;
      await ctx.session.switchModel({ sessionID, model: next.model });
      job.name = next.ref.split("#")[0];
      event.decision = { retry: true, delay: 0 };
    } catch {
      // No usable alternative: retain the original provider failure.
    }
  });

  await ctx.session.hook("context", event => {
    if (record && trackedRole(event.agent)) tracked.add(event.sessionID);
  });
  await ctx.session.hook("compaction", async event => {
    const active = await work.current(event.sessionID);
    if (active && !active.done && !active.archived) {
      event.system.push({ type: "text", text: `Preserve contract ID ${active.id}. Resume with work_contract read and reconcile evidence.` });
    }
  });

  const stop = new AbortController();
  const types = ["session.execution.succeeded", "session.execution.failed", "session.execution.interrupted"];
  if (record) types.push("session.step.started", "session.step.ended");
  void (async () => {
    for await (const { type, data } of ctx.event.subscribe({ types, signal: stop.signal })) {
      const { sessionID, assistantMessageID } = data;
        const job = children.get(sessionID);
        if (job?.role === "worker" && !job.contract && type === "session.execution.succeeded") {
          await ctx.storage.set(`author:${job.parent}`, job.name.split("/")[0]);
        }
      if (type === "session.step.started") {
        if (trackedRole(data.agent)) steps.set(assistantMessageID, { ...data, parent: job?.parent });
      } else if (type === "session.step.ended") {
        const step = steps.get(assistantMessageID);
        steps.delete(assistantMessageID);
        if (step && tracked.has(sessionID)) void record(sessionID, step, data.tokens).catch(() => {});
      } else {
        if (job && unavailable(data.error)) cooldown.set(exhausted(data.error) ? job.name.split("/")[0] : job.name, Date.now() + (data.error.retryAfterMs || 60000));
        children.delete(sessionID);
        tracked.delete(sessionID);
        for (const [key, step] of steps) if (step.sessionID === sessionID) steps.delete(key);
      }
    }
  })().catch(() => { if (!stop.signal.aborted) console.error("Architect event stream stopped."); });
  return () => stop.abort();
}
