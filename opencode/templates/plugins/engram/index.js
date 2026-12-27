// Política local V2: la decisión de consultar o guardar sigue siendo del agente.
const policy = `Engram — memoria crítica del proyecto.
Busca con mem_search si el usuario pregunta por antecedentes o pide consultar memoria, al
retomar trabajo sin contexto suficiente o ante un fallo recurrente. Usa pocas
palabras distintivas. Sin match_mode puede haber coincidencias parciales; comprueba
la relevancia con mem_get_observation. mem_context solo para recuperación.

Antes de leer, reutiliza la identidad verificada para este directorio o
consulta mem_current_project({}) y contrasta cwd/project_path con la sesión.
Si coinciden, omite project, incluso en repos nuevos. Si difieren, verifica con
mem_current_project({directory}) y usa project explícito solo para leer un proyecto
existente confirmado. Ante unknown_project o ambiguous_project, usa available_projects
o mem_list_projects una vez. Reintenta solo tras resolver la identidad. No inventes
proyectos ni crees sesiones para leer. all_projects solo para búsquedas entre proyectos
solicitadas; scope personal también puede cruzar proyectos.

Antes de responder, usa mem_save si el usuario pide recordar algo o si aprendiste
una decisión, preferencia persistente o causa y solución no obvias útiles en otra
sesión. Resume el porqué con título buscable y topic_key estable. Para modificar un
ID conocido usa mem_update con expected_project del recuerdo. Omite project en
guardados y resúmenes locales: el plugin verifica el proyecto del directorio
activo y registra la sesión real si falta. Espera el resultado;
no dupliques un guardado exitoso. Si falla, informa del fallo sin afirmar que guardaste.
No archives prompts, secretos, logs, resultados temporales ni actividad rutinaria.
mem_session_summary solo para traspasos duraderos; mem_session_end con el id real
solo al cierre definitivo. Tras compactar usa el resumen nativo. Sin llamadas de rutina.`;

function replaceProtocol(text) {
  // Conserva la ruta de Code Mode que V2 antepone a initialize.instructions.
  return text.replace(
    /(<server name="engram">(?:\s*Use tools from this server through `execute`[^\n<]*)?)[\s\S]*?<\/server>/g,
    "$1\n    Usa la política de memoria crítica del plugin local.\n  </server>",
  );
}

function instruct(event, text) {
  for (const part of event.system) {
    if (part.type === "text") part.text = replaceProtocol(part.text);
  }
  event.system.push({ type: "text", text });
  // En V2.5 Claude Agent ya tomó una copia del sistema antes de los hooks locales.
  if (event.model?.providerID === "claude-agent" && typeof event.options?.claudeCodeInstructions === "string") {
    event.options.claudeCodeInstructions = `${replaceProtocol(event.options.claudeCodeInstructions)}\n\n${text}`;
  }
}

function unknownSession(error, sessionID) {
  try {
    const failure = JSON.parse(error.message);
    return failure.error_code === "unknown_session" && failure.invalid_session_id === sessionID;
  } catch {
    return false;
  }
}

export default {
  id: "engram",
  async setup(ctx) {
    async function registration(sessionID) {
      const { location } = await ctx.session.get({ sessionID });
      return { id: sessionID, directory: location.directory };
    }

    await ctx.session.hook("context", (event) => {
      instruct(event, `${policy}\nOpenCode session_id: ${event.sessionID}`);
    });
    await ctx.tool.hook("execute.before", async (event) => {
      if (event.tool === "engram_mem_session_start") {
        event.input = await registration(event.sessionID);
      }
      if (event.tool === "engram_mem_save" || event.tool === "engram_mem_session_summary") {
        event.input = { ...event.input, session_id: event.sessionID };
        if (event.tool === "engram_mem_save") event.input.capture_prompt = false;
      }
      if (event.tool === "engram_mem_search") {
        const requested = event.input?.limit;
        const limit = Number.isInteger(requested) && requested > 0 ? Math.min(requested, 5) : 5;
        event.input = { ...event.input, limit, response_format: "compact" };
      }
      if (event.tool === "engram_mem_context") {
        const requested = event.input?.max_bytes;
        const maxBytes = Number.isInteger(requested) && requested > 0 ? Math.min(requested, 8192) : 8192;
        event.input = { ...event.input, compact: true, max_bytes: maxBytes };
      }
    });
    await ctx.tool.transform((editor) => {
      const start = editor.get("engram_mem_session_start");
      const current = editor.get("engram_mem_current_project");
      if (!start || !current) return;
      editor.namespace({ name: "engram", description: "Search project memory and save durable decisions and fixes." });
      for (const name of ["engram_mem_save", "engram_mem_session_summary"]) {
        editor.update(name, (tool) => {
          const write = tool.execute;
          tool.description = name === "engram_mem_save"
            ? "Save a durable observation with title, content and a stable topic_key. OpenCode supplies the session and local project."
            : "Save a durable handoff for the current OpenCode session.";
          tool.execute = async (input, context) => {
            const session = await registration(context.sessionID);
            // Al mover una sesión, Engram conserva su primer proyecto aunque se vuelva a registrar.
            if (input.project === undefined) {
              const { output } = await current.execute({ directory: session.directory }, context);
              if (!output?.project) throw new Error(output?.error_hint || "Engram could not identify the session project.");
              input = { ...input, project: output.project };
            }
            try {
              return await write(input, context);
            } catch (error) {
              // Engram rechaza el ID desconocido antes de escribir. Otros fallos pueden ser parciales.
              if (!unknownSession(error, context.sessionID)) throw error;
              await start.execute(session, context);
              return write(input, context);
            }
          };
        });
      }
      editor.update("engram_mem_search", (tool) => {
        const search = tool.execute;
        tool.description = "Search project memory. With no match_mode, try all terms first, then any on an empty project result.";
        tool.execute = async (input, context) => {
          const result = await search(input, context);
          if (input.match_mode || input.all_projects || input.scope === "personal") return result;
          if (!result.output?.project || result.output.results?.length || !/\S\s+\S/.test(input.query)) return result;
          return search({ ...input, match_mode: "any" }, context);
        };
      });
    });
    await ctx.session.hook("compaction", (event) => {
      instruct(event, "Conserva objetivo, decisiones, archivos activos, fallos pendientes, verificación e IDs de memoria útiles. Conserva la identidad Engram verificada con su directorio y los proyectos rechazados para no repetir consultas fallidas. Omite logs y búsquedas duplicadas. No ordenes llamadas automáticas a Engram al continuar.");
    });
  },
};
