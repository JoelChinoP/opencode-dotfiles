import { createHash, randomUUID } from "node:crypto";

const text = { type: "string", minLength: 1, maxLength: 600 };
const actions = ["create", "read", "list", "resume", "start", "report", "block", "verify", "archive"];
const input = {
  type: "object", additionalProperties: false, required: ["action"],
  properties: {
    action: { type: "string", enum: actions },
    objective: text, tasks: { type: "array", items: text, minItems: 1, maxItems: 24 },
    task: { type: "string", pattern: "^T[1-9][0-9]?$" },
    evidence: text, next: text, contract: { type: "string", pattern: "^[a-f0-9-]{36}$" },
  },
};

const required = value => {
  if (typeof value !== "string" || !value.trim() || value.length > 600) throw new Error("Expected 1–600 characters.");
  return value.trim();
};

export function progress(work) {
  if (!work || work.archived) return "";
  const count = state => work.tasks.filter(t => t.state === state).length;
  return `Arch ${count("verified")}/${work.tasks.length} verified · ${count("running")} running · ${count("reported")} reported · ${count("blocked")} blocked`;
}

export function contracts(ctx, notify, children) {
  const { storage } = ctx;
  const scope = createHash("sha256").update(ctx.location.directory).digest("hex");
  const prefix = `work:${scope}:`;
  const link = id => `session:${scope}:${id}`;
  async function current(sessionID) {
    const id = await storage.get(link(sessionID));
    const work = id && await storage.get(prefix + id);
    if (work?.owner === sessionID) return work;
  }

  async function update(args, context) {
    const { action, contract } = args;
    const parent = context.agent === "Arch";
    const info = await ctx.session.get({ sessionID: context.sessionID });
    const owner = parent ? context.sessionID : info.parentID;
    if (!owner || info.location.directory !== ctx.location.directory ||
        (!parent && (!["worker", "scout", "advisor"].includes(context.agent) ||
          !["report", "block"].includes(action)))) throw new Error("Not an Architect task.");
    let work = await current(owner);
    if (!parent) {
      const assignment = children.get(context.sessionID);
      if (!assignment || assignment.parent !== owner || assignment.task !== args.task ||
          assignment.contract !== work?.id) throw new Error("No matching task assignment.");
    }
    if (action === "read") return work ?? "No active contract";
    if (action === "list") {
      const list = [];
      let after;
      do {
        const page = await storage.scan({ prefix, after, limit: 50 });
        for (const { value } of page.entries) {
          if (!value.archived && !value.done) list.push({ contract: value.id, objective: value.objective });
        }
        after = page.next;
      } while (after && list.length < 50);
      return list;
    }
    if (action === "create" || action === "resume") {
      if (work && !work.done && !work.archived) throw new Error("Read or archive the existing contract first.");
      if (action === "create") {
        if (!Array.isArray(args.tasks) || !args.tasks.length || args.tasks.length > 24) throw new Error("Expected 1–24 tasks.");
        const tasks = args.tasks.map((item, i) => ({ id: `T${i + 1}`, acceptance: required(item), state: "pending" }));
        work = { owner, id: randomUUID(), objective: required(args.objective), tasks };
      } else {
        if (!/^[a-f0-9-]{36}$/.test(contract)) throw new Error("Invalid contract ID.");
        work = await storage.get(prefix + contract);
        if (!work || work.archived || work.done) throw new Error("No resumable contract here.");
        const previous = work.owner;
        work.owner = owner;
        if (previous !== owner) notify(previous, "");
      }
    } else {
      if (!work || work.archived || work.done) throw new Error("No active contract.");
      if (action === "archive") work.archived = true;
      else {
        const task = work.tasks.find(t => t.id === args.task);
        if (!task) throw new Error("Unknown task.");
        if (action === "start" && ["pending", "blocked", "reported", "running"].includes(task.state)) {
          task.state = "running";
          delete task.evidence;
        } else if (["report", "block"].includes(action) && task.state === "running") {
          if (context.agent === "worker") {
            task.author = children.get(context.sessionID).name.split("/")[0];
            work.lastAuthor = task.author;
          }
          task.evidence = required(args.evidence);
          task.state = action === "report" ? "reported" : "blocked";
        } else if (action === "verify" && task.state === "reported") {
          task.check = required(args.evidence);
          task.state = "verified";
        } else throw new Error(`Invalid transition: ${task.state} → ${action}`);
      }
    }
    work.done = work.tasks.every(t => t.state === "verified");
    work.next = work.done ? "Complete" : args.next ? required(args.next) : work.tasks.find(t => t.state !== "verified")?.id;
    await storage.set(prefix + work.id, work);
    if (action === "create" || action === "resume") await storage.set(link(owner), work.id);
    notify(owner, progress(work));
    return ["create", "resume"].includes(action) ? work : progress(work) || "Archived";
  }

  // Serialize child reports with parent verification; a failed transition must not stall later calls.
  let tail = Promise.resolve();
  const tool = {
    name: "work_contract", input, options: { codemode: false },
    description: "External work tracking. create(objective,tasks: acceptance strings), list, resume(contract ID), read, archive. start(task T1), report/block(task,evidence), verify(task,independent evidence). Optional next. Only Architect creates, starts and verifies.",
    async execute(args, context) {
      const result = tail.then(() => update(args, context));
      tail = result.catch(() => {});
      return { content: JSON.stringify(await result) };
    },
  };
  return { current, tool };
}
