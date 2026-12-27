// node arch/check-ponytail.mjs /ruta/ponytail-session — sin servicio ni llamadas a modelos.
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { tmpdir } from "node:os";

assert.ok(process.argv[2], "Indica el directorio instalado de ponytail-session");
const packageRoot = resolve(process.argv[2]);
const manifest = JSON.parse(readFileSync(join(packageRoot, "package.json"), "utf8"));
assert.equal(manifest.dependencies["@dietrichgebert/ponytail"], "5.3.3");
const temporary = mkdtempSync(join(tmpdir(), "ponytail-check-"));
try {
  process.env.XDG_CONFIG_HOME = temporary;
  delete process.env.PONYTAIL_DEFAULT_MODE;
  mkdirSync(join(temporary, "ponytail"));
  mkdirSync(join(temporary, "opencode"));
  writeFileSync(join(temporary, "ponytail/config.json"), JSON.stringify({ defaultMode: "lite" }));
  const { default: plugin } = await import(pathToFileURL(join(packageRoot, manifest.exports["."])));
  const hooks = new Map();
  const commands = new Map();
  const skills = new Set();
  const prompts = [];
  const storage = new Map();
  const setup = () => plugin.setup({
    storage,
    session: {
      hook: async (name, callback) => hooks.set(name, callback),
      prompt: async (prompt) => prompts.push(prompt),
    },
    command: { transform: async (callback) => callback({ add: (command) => commands.set(command.name, command) }) },
    skill: { transform: async (callback) => callback({ add: (skill) => skills.add(skill.id) }) },
  });
  await setup();
  const context = async (sessionID, hook = "context") => {
    const event = { sessionID, system: [] };
    await hooks.get(hook)(event);
    return event.system.map((part) => part.text).join("\n");
  };
  for (const id of ["ses_first", "ses_new"]) {
    assert.match(await context(id), /PONYTAIL MODE ACTIVE — level: lite/);
  }
  assert.equal(prompts.length, 0, "Activar lite por defecto no debe iniciar una conversación");
  assert.equal(await context("ses_first", "compaction"), await context("ses_first"));
  for (const name of ["ponytail", "ponytail-review", "ponytail-audit", "ponytail-debt", "ponytail-gain", "ponytail-help"]) {
    assert.ok(commands.has(name) && skills.has(name), name);
  }
  const change = (sessionID, text) => commands.get("ponytail").execute({ sessionID, prompt: { text } });
  await Promise.all([change("ses_first", "full"), change("ses_new", "off")]);
  await setup();
  assert.match(await context("ses_first"), /level: full/);
  assert.match(await context("ses_first", "compaction"), /level: full/);
  assert.equal(await context("ses_new"), "");
  assert.equal(await context("ses_new", "compaction"), "");
  assert.match(await context("ses_next"), /level: lite/);
  await change("ses_first", "");
  await change("ses_new", "");
  assert.match(await context("ses_first"), /level: full/);
  assert.match(await context("ses_new"), /level: lite/);
  await change("ses_first", "default ultra");
  assert.match(await context("ses_first"), /level: full/);
  assert.match(await context("ses_last"), /level: ultra/);
  await commands.get("ponytail-review").execute({ sessionID: "ses_first", prompt: { text: "feature/login" } });
  assert.match(prompts.at(-1).text, /feature\/login/);
  assert.throws(() => readFileSync(join(temporary, "opencode/.ponytail-active")), { code: "ENOENT" });
  console.log("OK: Ponytail 5.3.3, lite automático, aislamiento, recarga, seis comandos/skills y compactación.");
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
