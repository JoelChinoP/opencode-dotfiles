import { catalogModel, dataOf, REQUIRED } from "../account-quota/routing.js";
import { freshness, sampleState } from "../account-quota/rules.js";

const astra = "openai/gpt-6.3-astra";
const luna = "openai/gpt-6-luna";
const sonnet = "claude-agent/claude-sonnet-5";
const opus = "claude-agent/opus";
export const routes = {
  scout: [`${luna}#low`, `${sonnet}#low`],
  worker: [opus, "openai/gpt-6.2-sol"],
  advisor: [`${opus}#xhigh`, astra],
};

// Never attribute a particular Claude folder's measurements to an unknown active profile.
export function remaining(snapshot, provider, ref, now) {
  const source = snapshot?.integrations?.find(i => i.id === provider);
  if (!source || !REQUIRED[provider]) return;
  if (source.profiles) {
    // Only deprioritize an ambiguous provider when every possible profile is low.
    const levels = source.connections.map(c => balance(source, c, ref, now, snapshot));
    if (levels.length && levels.every(n => n !== undefined)) return Math.max(...levels);
    return;
  }
  if (source.active !== "connection") return;
  const active = source.connections.filter(c => c.active);
  if (active.length !== 1 || active[0].reconnectRequired) return;
  return balance(source, active[0], ref, now, snapshot);
}

function balance(source, connection, ref, now, snapshot) {
  if (connection.reconnectRequired) return;
  const { samples, failure } = dataOf(source, connection);
  const ttl = freshness(snapshot.usageFreshnessSeconds);
  const fresh = samples.filter(s => (s.scope === "general" || s.scope === ref) &&
    Number.isFinite(s.used) && s.observedAt <= now &&
    sampleState(s, failure?.source === s.source ? failure : undefined, now, ttl) === "Fresh");
  if (fresh.some(s => s.used >= 100)) return 0;
  if (!REQUIRED[source.id].every(w => fresh.some(s => s.window === w && s.scope === "general"))) return;
  return 100 - Math.max(...fresh.map(s => s.used));
}

export function choose(role, catalog, snapshot, cooldown, now = Date.now(), author) {
  const choices = [];
  for (const ref of routes[role]) {
    const [name, variant] = ref.split("#");
    const [providerID, id] = name.split("/");
    if (cooldown.get(name) > now || cooldown.get(providerID) > now) continue;
    const integration = snapshot?.integrations?.find(i => i.id === providerID);
    if (integration?.active === "none" || integration?.connections.some(c => c.active && c.reconnectRequired)) continue;
    const model = catalogModel(catalog, providerID, id);
    if (!model || (variant && !model.variants?.some(v => v.id === variant))) continue;
    const left = remaining(snapshot, providerID, ref, now);
    if (left === 0) continue;
    // Keep ordering for normal/unknown usage. Reserve scarce quota before exhausting it.
    const priority = left < 15 ? 2 : left < 30 ? 1 : 0;
    choices.push({ ref, priority, sameAuthor: providerID === author, model: { providerID, id, variant } });
  }
  const choice = choices.sort((a, b) => a.priority - b.priority || a.sameAuthor - b.sameAuthor)[0];
  if (!choice) throw new Error(`No available ${role} route. Check /quota and provider status.`);
  return choice;
}
