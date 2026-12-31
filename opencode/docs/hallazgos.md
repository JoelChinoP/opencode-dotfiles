# Hallazgos y decisiones — Arch / OpenCode V2

Fecha: **20 de septiembre de 2026**. Alcance: preparar este repositorio y probarlo
en un HOME/XDG aislado. La configuración global del usuario no se ha aplicado.

**Actualización 27-09-2026:** el perfil se sincroniza con el equipo con TUI en
`prompt`, CodeGraph **local desactivado**, variantes GPT-6 Fast y Herdr oficial
condicionado a un binario compatible instalado. Las decisiones históricas sobre
CodeGraph remoto quedan sustituidas; véase [verificación](verificacion.md).

## Correcciones al informe de entrada

El [informe original](oc-search-config.md) es útil como hipótesis, pero sus marcas
`turn…` no son enlaces bibliográficos verificables y varios ejemplos son V1.
Las fuentes primarias consultadas están en [fuentes.md](fuentes.md).

| Informe | Hallazgo V2 / decisión |
| --- | --- |
| `plugin`, `agent`, `permission` | Formas nativas: `plugins`, `agents`, `permissions` |
| MCP directamente bajo `mcp` / `enabled` | `mcp.servers` / `disabled` |
| MCP `timeout: 5000` | Objeto `startup`, `catalog`, `execution`; conservar defaults |
| `compaction.prune: true` | V2 lo ignora y avisa; no equivale a activar pruning |
| `reserved` | Forma nativa `buffer`; cola reciente `keep.tokens` |
| Reserva 12k y temperatura/top_p fijos | Mantener defaults V2 20k/15k y ajustes del modelo, sin proveedor elegido |
| `small_model` | Equivale al modelo del agente `title`; no un modelo pequeño universal |
| LSP como recuperación local | V2 acepta configuración LSP, pero no ejecuta servidores/herramientas LSP actualmente |
| Hook `experimental.session.compacting` | API V2: `ctx.session.hook("compaction", ...)` |
| `engram setup opencode` | En Engram 2.0.0 instala aún el adaptador **OpenCode 1.x** |
| `mem_context` con contadores por sección | MCP 2.0.0 solo expone `project`, `scope`, `compact`, `max_bytes` |
| Ponytail `lite` cuesta 0.2–0.5k | No es una garantía: upstream 4.10.0 conserva casi todo el ruleset en cada modo |
| Todos los plugins en servidor | Statusline y Herdr V2 pertenecen a `cli.json` |
| `codegraph serve --mcp` | No corresponde al producto del informe; usar el endpoint oficial remoto verificado |

La documentación de plugins muestra algunas rutas a archivos, pero la versión
instalada 2.0.8 emite `configured plugin path must be a directory` para las rutas
explícitas probadas. Engram se conserva como paquete local mínimo en
`templates/plugins/engram/`, con `package.json` y exports, sin dependencias npm.
Las rutas de configuración, instalación y pruebas apuntan a ese directorio.

No se empleó el esquema genérico `opencode.ai/config.json` para inferir la forma
V2: se contrastó con la documentación `/v2/`, OpenAPI V2 y el runtime 2.0.8.
Se conserva `$schema` por integración del editor.

## Perfil implementado

- Contexto fijo corto: reglas globales + política Engram + reglas Ponytail inyectadas
  por su plugin local.
- MCP Context7 remoto activado, sin plugin que añada skills.
- MCP Engram local activado con el binario oficial **2.0.0 estable**, perfil agent.
- MCP CodeGraph remoto configurado y desactivado, sin procesos ni índice local.
- Plugins locales mantenidos: Engram, Ponytail y statusline. Herdr se instala por
  su mecanismo oficial.
- Compactación nativa: `auto: true`, `keep.tokens: 30000`, `buffer: 20000`.
- Agentes integrados de OpenCode. Los cinco agentes extra propuestos en el informe
  no son necesarios para los tres MCP de este alcance.
- Cuatro skills administradas: `document-files` local, `frontend-design`
  vendorizada, `playwright-cli` adaptada y `skill-governance` de invocación
  explícita. La [política actual](../arch/README.md#permisos-por-proyecto)
  deniega por defecto los IDs desconocidos.
- Playwright usa CLI fijada y Chromium del sistema, no browser MCP. Se mantienen
  fuera GitHub MCP, cachés personalizadas, embeddings, router y gestor de presupuestos.

## Actualización — 03-11-2026

Engram pasa a 3.6.1 manteniendo el gate crítico local. El adaptador oficial ya
soporta V2 desde 3.0.0; se conserva el local por su política de memoria, no por
incompatibilidad. `mem_update` requiere `expected_project` y el registro de sesión
recibe su directorio absoluto. Ponytail pasa al paquete oficial 5.3.3 con `lite`
persistente global y seis comandos/skills; sustituye el adaptador local y su TUI.
Las referencias siguientes a 2.0.0/4.10.0 describen la implementación anterior.

## Engram: gate crítico

**Revisión 11-12-2026, OpenCode 2.5.0 y Engram 3.7.2.** El agente decide cuándo
usar memoria. Se sustituyó el baremo numérico por casos explícitos: peticiones del
usuario, antecedentes necesarios, decisiones y soluciones reutilizables. Ningún
hook guarda conversaciones, resultados de herramientas ni resúmenes por turno.

El hook anterior eliminaba junto con `initialize.instructions` la línea que
explica cómo acceder a `tools["engram"]` desde Code Mode. Además, `claude-agent`
ya había copiado las instrucciones originales en `claudeCodeInstructions`. El
plugin conserva la ruta, sustituye el protocolo de Engram en ambas representaciones
y respeta las instrucciones de otros servidores. La copia es un detalle de V2.5:
hay que volver a comprobarlo cuando cambie el proveedor.

### Lecturas

- `mem_current_project({})` informa del directorio del MCP. Si difiere de la
  sesión, `mem_current_project({directory})` ayuda a contrastarlos, pero **no
  cambia** el directorio de búsqueda. Para leer otro proyecto hace falta confirmar
  su nombre en Engram. Un repositorio nuevo admite lecturas implícitas aunque un
  filtro explícito devuelva `unknown_project`.
- `mem_search` pide hasta 5 resultados compactos. Engram exige por defecto todas
  las palabras. Si no hay resultados para varias palabras, el plugin prueba una
  sola vez `match_mode: "any"` con los mismos filtros. Si se especificó el modo,
  `all_projects: true` o `scope: "personal"`, no amplía la consulta. No cambia de
  proyecto ni crea sesiones para recuperar una lectura.
- Abrir solo IDs relevantes con `mem_get_observation`. `mem_context` queda para
  recuperación, con `compact=true` y hasta 8192 bytes.

### Escrituras

- OpenCode envía `_meta["ai.opencode/sessionID"]`, pero eso no registra una sesión.
  Si hay varias sesiones abiertas, omitir el ID puede hacer fallar el guardado.
  El plugin fija el ID real en `mem_save` y `mem_session_summary`. Si se mueve
  una sesión, Engram conserva el primer proyecto asociado al ID. Por eso, salvo
  selección explícita, el plugin consulta `mem_current_project` con el directorio
  de la sesión para cada escritura y la interrumpe si no lo puede resolver. Solo ante
  `unknown_session` **del mismo ID** registra la sesión con su directorio absoluto
  y repite la operación una vez. No reintenta errores de proyecto, permisos,
  transporte ni guardados parciales. Un fallo no equivale a un guardado.
- `topic_key` estable para evolución, `mem_update` con `expected_project` del
  recuerdo para un ID conocido. Resumir solo traspasos duraderos y cerrar la
  sesión únicamente cuando termine: `mem_session_start` no reabre una ya cerrada.
- `mem_save_prompt` y `mem_capture_passive` quedan denegados por configuración.
  El hook fuerza `capture_prompt: false` también en el reintento.

## Ponytail y statusline restaurados

El commit `8fce8a1` retiró las adaptaciones de Ponytail, statusline y Herdr, sus
pruebas y la plantilla `cli.json`. A petición del usuario se restauran **Ponytail y
statusline** con sus mecanismos locales; Herdr sigue delegado a su instalador.

- **Ponytail:** el entrypoint upstream 4.10.0 (`config`,
  `experimental.chat.system.transform`, `command.execute.before`) usa la API V1,
  que OpenCode 2.0.8 no ejecuta. Se restaura la adaptación local V2, sin dependencia
  npm, con `/ponytail`, estado por sesión y reglas equivalentes a 4.10.0.
  `PONYTAIL_DEFAULT_MODE` se consulta antes que la opción del plugin (`lite`), así
  que la variable exportada anula el `defaultMode: off` que exista en
  `~/.config/ponytail/config.json` para otros agentes.
- **Statusline:** se restaura el `tui.tsx` de la máquina (versión más reciente que
  la eliminada, con estado `done`), registrado en `cli.json` como plugin de TUI.
  No añade contexto al modelo; no requiere npm.
- **Herdr:** su integración oficial V2 requiere una versión con soporte
  (documentado en 0.9.1; la local 0.8.2 instala V1 y OpenCode 2.0.8 la rechaza).
  Herdr administra ese archivo, así que el repositorio no mantiene una copia.
- **Entorno:** el instalador establece `export PONYTAIL_DEFAULT_MODE=lite` en
  `~/.zshenv` (zsh), `~/.bashrc` (bash) o `~/.profile`, de forma idempotente y
  con respaldo del valor previo; escribe a través del symlink a dotfiles.

Los paquetes publicados se gestionan con `opencode plugin add/check/update`.
`update` omite rutas locales y revisiones exactas; una actualización de OpenCode
o Engram sigue requiriendo comprobar el pequeño adaptador de memoria.

## Instalación y límites

- Pacman para dependencias del sistema; el instalador solo indica el comando.
- Excepción autorizada para Engram: archivo de la release oficial con SHA-256 fijado,
  sin Homebrew, AUR, compilación, curl-pipe-shell ni `@latest` móvil.
- Playwright CLI se instala desde un lock npm exacto, con lifecycle scripts
  desactivados y fuera del prefijo global; utiliza Chromium de Arch.
- No existe un venv de OpenCode ni librerías PyPI globales. Las skills actuales
  usan herramientas del sistema, Node fijado o biblioteca estándar. Una futura
  dependencia Python exige PEP 723 y lock `uv` por script, sin activación global.
- Instalación de perfil limpio con respaldo completo, SQLite Backup API y staging.
- Credenciales/modelos no se inventan. Un proveedor personalizado del perfil anterior
  se recupera selectivamente del respaldo; la autenticación nativa queda en datos.
- CodeGraph está listo como entrada desactivada, no autenticado ni validado contra
  un proyecto real. Su endpoint puede recibir código/contexto al activarlo.
- El ahorro de tokens no está medido aquí. Las cifras del informe son estimaciones,
  no resultados de un benchmark de este perfil.

La revisión posterior añade permisos con confirmación, presupuesto por modelo,
loopback, prevalidación y monitor SSH. Véase el
[contraste actualizado](contraste-dotfiles.md) para decisiones, fuentes y pruebas offline.
