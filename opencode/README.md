# OpenCode

Ejecuta los comandos de esta guía desde `opencode/` (`cd opencode` desde la raíz).

Perfil de **OpenCode V2 para Arch Linux**, con Engram, Ponytail oficial y
statusline local. Versiones de referencia: OpenCode **2.5.0**, Engram **3.7.2**
y Ponytail **5.3.3**.

| Integración | Estado |
| --- | --- |
| Context7 MCP remoto | Activado; documentación solo cuando hace falta |
| Engram MCP local | Activado; memoria crítica y contexto limitado |
| CodeGraph MCP local | `codegraph serve --mcp`, desactivado por defecto |
| Engram local V2 | Política crítica y guía de compactación |
| Ponytail V2 | Paquete npm 5.3.3 fijado; `lite` automático y nivel persistente por conversación |
| subagent-statusline.v2 local | Estado y navegación de subagentes en la TUI |
| Editores locales | `/open-zed` y `/open-vscode` abren carpetas desde la TUI sin llamar al modelo |
| Account Quota 1.0.1 local | `/quota`: cuota y saldo de tus cuentas y orden de rutas; lectura experimental de Codex y Claude Code activada |
| Herdr | Integración oficial automática si ya está instalado, estable >= 0.9.1 |
| Documentos, presentaciones y diagramas | `document-files`, `presentation-slides` y `diagram-design`; [arquitectura para presentar o editar](docs/calidad-visual.md) |
| Desarrollo web | `frontend-design` para diseño visual; `modern-web-guidance` para HTML, CSS, APIs del navegador, accesibilidad y compatibilidad. Guías locales, sin telemetría |
| Navegador | Skill y `@playwright/cli@0.1.21` fijados; Chromium del sistema |
| Gobernanza de skills | Catálogo permitido y mantenimiento manual no autoinvocable |

Ponytail queda activado en `lite` durante la instalación, sin iniciar un chat ni
enviar un mensaje para configurarlo. `ponytail-session` reutiliza las reglas,
los seis comandos y las skills del paquete oficial.

Uso recomendado: `lite` como base diaria, incluidas revisiones normales;
`/ponytail full` para implementación o refactorización con énfasis en soluciones
mínimas, y `/ponytail lite` para volver. No hay cambios automáticos de nivel.
El nivel elegido solo afecta al chat actual, incluso al reabrirlo.
`/ponytail` sin argumentos conserva el nivel activo o reactiva el modo.
Solo `/ponytail default <nivel>` cambia la base de OpenCode para chats sin nivel explícito.

- `/ponytail-review [commit, rama o archivos]`: revisión puntual de cambios;
  sin argumentos revisa los cambios sin confirmar.
- `/ponytail-audit [directorio o módulo]`: auditoría del alcance indicado;
  sin argumentos analiza el repositorio actual.

Se añaden `/ponytail-debt`, `/ponytail-gain` y `/ponytail-help`. `/review` nativo
sigue disponible. `templates/commands/` conserva las variantes locales en español
de review/audit como overrides opcionales; el instalador usa los comandos oficiales.

## Instalar

Lee [arch/README.md](arch/README.md) antes de ejecutar:

```sh
bash arch/install.sh
```

El instalador **reemplaza el perfil global**, con respaldo completo del anterior
y de la base Engram. No es un merge: modelos/proveedores personalizados, reglas,
skills y plugins previos quedan en el respaldo. Las credenciales y sesiones que
OpenCode guarda en su directorio de datos se conservan. `service.json` conserva sus
ajustes, fijando la escucha en `127.0.0.1`. El perfil se valida antes de reemplazar
el anterior. No ejecuta `sudo` ni instala paquetes con pacman por ti.

Para desplegar sin reiniciar el servicio: `bash arch/install.sh --no-start`.

Playwright CLI es obligatorio y se usa por defecto para automatización, pruebas
y depuración web. El instalador pregunta si quieres configurar
[Browse opcional](arch/README.md#browse-opcional). Pulsa Enter para conservar
el estado actual o usa `--with-browse` / `--without-browse` para decidir sin la pregunta.

Si tienes LibreOffice instalado, elige **2. Solo CLI** para ocultarlo del
lanzador y de «Abrir con» y conservar la conversión automática de documentos.
También puedes hacerlo por separado con `bash arch/libreoffice.sh cli`.
La [verificación](docs/verificacion.md) distingue las pruebas aisladas de la
sincronización con la instalación del equipo.

Tras instalar, abre una terminal Bash/Zsh nueva: `oc` abre OpenCode y
`oc-last` retoma la última sesión; `oc --session ses_ID` abre una concreta.
Por SSH, con el mismo usuario y HOME/XDG, se usan los mismos comandos en el
directorio del proyecto. V2 ya descubre/inicia un servicio separado de la terminal.

## Abrir la carpeta en un editor

Ambos comandos piden una ventana nueva (`-n`) para conservar el proyecto que
ya tengas abierto. Sin argumentos se abre la carpeta de la sesión activa. Para elegir una subcarpeta,
escribe `@` y parte de su nombre. Con el selector abierto, `Enter` elige la carpeta;
otro `Enter` ejecuta el comando. También puedes escribir la ruta relativa sin `@`
(entre comillas si tiene espacios). Si el nombre empieza literalmente por `@`,
puedes usar `./@equipo`.

```text
/open-zed
/open-zed @templates/plugins
/open-vscode "mi carpeta"
/open-vscode @templates --profile "desarrollo web"
```

`--profile` también funciona sin carpeta. Busca entre los perfiles con nombre
guardados por VS Code sin distinguir mayúsculas: `desarrollo web` encuentra
`Desarrollo Web`. Si el nombre no existe, o coincide con varios y no es exacto,
el comando avisa sin abrir el editor ni crear un perfil. Sin `--profile`, VS Code
usa su asociación habitual. El plugin requiere `zed` o `code` en el `PATH` de la
TUI y acceso local a la carpeta. La búsqueda de perfiles usa el catálogo local de
VS Code estable para Linux (`Code/User/globalStorage/storage.json`).

## Permisos y contexto

- Confirmaciones TUI en `prompt`. Shell y subagentes no piden autorización;
  `sudo` sigue denegado y las lecturas sensibles o pesadas (`.env`, `*.pem`,
  `*.key`, `node_modules`, `.venv`, `build`, `.git`…) siguen pidiéndola. Cambiar
  el modo desde `Ctrl+P` afecta a la TUI global; no hay un `autoaccept` de TUI
  por proyecto.
- Preferencias TUI: tema `opencode-classic` oscuro, razonamiento oculto, contadores de tokens,
  `prompt.editor: false`, vista previa de imágenes en el prompt, desplazamiento sin
  aceleración y navegación de páginas con `<leader>k` / `<leader>j`.
- `gpt-image-2` queda declarado como modelo de imagen de OpenAI para
  `experimental.image_generate`; no compacta ni tiene límites de contexto.
- Las skills integradas permitidas, las administradas y las seis de Ponytail se cargan sin preguntar.
  También se autorizan `context7:context7-mcp` y `browse:browse` con sus actualizaciones.
  Los demás IDs se deniegan por defecto, incluso con `autoaccept`. Para habilitar una skill
  de proyecto, permite su ID en el `opencode.jsonc` del proyecto.
- Se prioriza código fuente; leer dependencias y artefactos requiere confirmación.
  La búsqueda se acota por instrucciones, no mediante `watcher.ignore`.
- Engram: el agente busca antecedentes y guarda decisiones o soluciones duraderas
  cuando corresponde. El plugin vincula los guardados a la sesión real, sin capturar
  prompts. Si una consulta de varias palabras no encuentra nada, prueba una vez con
  coincidencias parciales en el mismo proyecto. `match_mode: "all"` exige todas las
  palabras. Hasta 5 resultados y 8 KiB de `mem_context`. [Detalles](docs/hallazgos.md#engram-gate-crítico).
- Títulos: `agents.title.model` usa `opencode/big-pickle`, gratuito y disponible
  desde octubre de 2025. El catálogo lo admite, pero la prueba real con V2.0.8
  recibe HTTP 403 de Zen; véase [verificación](docs/verificacion.md).
- Compactación automática: 20 % de entrada libre y 15k recientes. Luna y Luna
  Fast conservan el límite de entrada de 370k (umbral de 296k).

## Architect (OpenCode 2.5.1)

Selecciona **Arch** con `Ctrl+X` → `A` y el modelo y esfuerzo que prefieras
en `/models`. Envía un mensaje normal o `/goal <objetivo>` para trabajar hasta
alcanzarlo. Tú eliges el modelo principal. Si el proveedor indica que se agotó
la cuota al reintentar, Arch pasa a Opus o Sol del otro proveedor disponible.
Build sigue siendo el agente inicial.
Pide un plan para investigar sin editar, o pide implementar para ejecutar.

- Primero búsqueda acotada. Para flujos desconocidos, comprueba el índice con
  `codegraph status --json` y usa la CLI local `codegraph explore --max-files 3`
  solo donde exista un índice vigente. Sin índice o sin CLI sigue con búsqueda
  normal. El MCP global sigue apagado. Si quieres indexar un proyecto, ejecuta
  allí `codegraph init` (crea `.codegraph/`; nunca lo hace Architect).
- Arch decide si delegar sin que tengas que pedirlo y reevalúa la decisión
  si cambia el alcance o el riesgo. Resuelve directamente tareas sencillas o
  muy acopladas. Delega investigaciones amplias a `scout`, partes independientes
  de una implementación a `worker` y revisiones de alto impacto a `advisor`,
  incluso en cambios pequeños de autenticación, permisos o migraciones con riesgo
  de pérdida de datos.
- Hasta cuatro delegaciones simultáneas por sesión y un solo `scout` a la vez.
  El límite es la opción `maxChildren` de la entrada `./plugins/architect` en
  `opencode.jsonc`; al guardarla se aplica sin reiniciar y el plugin se lo indica
  a Arch en cada paso, así que no hay que tocar su prompt.
- `scout` investiga con Luna Low → Sonnet
  Low. `worker` implementa con Opus (`claude-agent/opus`) → Sol 6.2, ambos
  con esfuerzo predeterminado. `advisor` usa Opus XHigh → Astra 6.3 predeterminado.
  A igual prioridad de cuota, Astra revisa a Opus y Opus revisa a Sol o Astra.
  Arch indica `T3: Review T2` para revisar la tarea T2 según el proveedor que
  la informó, o `Review Arch` para revisar trabajo propio sin contrato. Sin
  referencia se usa el último informe de Arch o worker del contrato activo,
  o el último worker de la sesión sin contrato; en su defecto, el modelo principal.
  Si solo queda un proveedor, asume los tres roles.
  Los modelos explícitos se respetan. Ante errores de proveedor como 429 o 503,
  el plugin cambia automáticamente de modelo y reintenta el paso en la **misma**
  sesión hija. No repite rutas ni reenvía la misión. Si la hija ya usó herramientas,
  solo cambia por cuota o suscripción agotada y continúa con su historial; ante
  otros errores se detiene. Al agotar las rutas, el padre recibe el fallo.
- El plugin lee el snapshot local de Account Quota al elegir ruta, sin activar
  cuentas ni consultar servicios de consumo. Refresca en `/quota` con `r` o `a`.
  Evalúa el mínimo restante de 5 h y semana; por debajo de 30 % y 15 % baja
  la prioridad; agotado se excluye. Datos caducados o ausentes conservan el
  orden base. Si Claude no identifica la carpeta activa solo penaliza cuando
  todos los perfiles tienen mediciones vigentes y están bajos.
- Para trabajo sustancial `work_contract` guarda el objetivo, tareas,
  evidencias y siguiente paso en `ctx.storage`, separado por directorio,
  fuera del checkout. En otro chat del mismo directorio pide «lista los
  contratos pendientes» y «reanuda el contrato ID». Reanudar transfiere la
  titularidad al nuevo chat. Arch puede ampliar un contrato activo con `add(tasks)`
  hasta 24 tareas en total, conservando identificadores y evidencias.
  Los hijos solo pueden informar o bloquear su
  tarea. El padre debe comprobar la evidencia antes de verificar; el plugin
  exige evidencia, no valida su veracidad. El pie de la TUI muestra el avance.
- Con un contrato, cada delegación empieza por el ID de su tarea (`T1: ...`).
  Delegar una tarea pendiente la inicia; una tarea informada o bloqueada necesita
  antes un `start` explícito, porque reiniciarla borra su evidencia.
- Para corregir a un hijo que sigue trabajando, Arch vuelve a llamar a `subagent`
  con su `sessionID`: el seguimiento se une a la ejecución en curso, no ocupa
  otro hueco y conserva modelo y tarea. Una tarea con hijo activo no admite otro.
- Las asignaciones de los hijos también se guardan en `ctx.storage`. Una recarga
  de configuración o un reinicio del servicio no impiden que un hijo en curso
  informe su tarea ni liberan su hueco antes de tiempo.

### Medición temporal

`node arch/architect-stats.mjs` agrupa por rol/modelo/esfuerzo; añade
`--sessions` para sumar hijos y padre. `ms` suma pasos, no es tiempo de
reloj en paralelo. Compara con `opencode stats --project . --models --cost`;
los tokens no equivalen directamente a cuota. Solo eventos de Architect y sus
roles, sin textos, rutas, credenciales ni tráfico de telemetría. Archivo:
`${XDG_STATE_HOME:-$HOME/.local/state}/opencode/architect/steps.jsonl`.
Al terminar la prueba pon `telemetry: false` en la entrada `./plugins/architect`
del perfil y la plantilla y ejecuta `node arch/architect-stats.mjs --clear`.
No se eliminan contratos.

## Subagentes

OpenCode V2.5 ejecuta los subagentes en segundo plano y entrega su resultado
a la sesión principal.

El panel usa etiquetas en inglés y muestra tarea, agente/modelo, estado y tiempo
de sesión. Muestra primero los `Running` y después el resto, en ambos casos
por orden de inicio. Empieza con cinco filas y cada clic en `+N more` muestra
hasta cinco más. Se oculta cuando la sesión no tiene subagentes. El tiempo va desde la
creación hasta el último reposo, o hasta ahora si sigue activo; no es tiempo
facturado del modelo.

- `[Open]` o clic en el título: entra en la sesión hija.
- `/subagents` o `↓` desde el prompt vacío: abre el selector nativo.
- Dentro del selector: `Ctrl+A` alterna activos/inactivos, `Enter` abre el
  seleccionado y `Ctrl+D` lo interrumpe. `Ctrl+D` fuera del selector tiene otra
  función. En la navegación de la sesión hija, `↑` vuelve al padre.

Panel y controles nativos comprobados en OpenCode **2.0.32**, incluida una
interrupción real de un subagente de prueba. `node arch/check.mjs` cubre estados,
prioridad y duración.

## Archivos

- `AGENTS.md`: reglas del proyecto y criterio de simplicidad para este repositorio.
- `templates/`: configuración portable, reglas, plugins locales y seis skills
  administradas. `skills-lock.json` fija procedencia, runtime y licencia;
  `tools/playwright-cli/` y `tools/presentations/` contienen los locks npm exactos.
- `arch/install.sh`: requisitos, Engram oficial verificado, respaldo, despliegue
  y export de `PONYTAIL_DEFAULT_MODE=lite`, más atajos en Bash/Zsh.
- `arch/verify.sh`: comprobaciones locales; `--live` comprueba el servicio y MCPs.
- `arch/check.mjs`: pruebas de los plugins, sin modelos ni red externa.
- `python -I arch/check-architect-host.py`: prueba Architect con `/goal`, contrato,
  delegación de una tarea pendiente, recuperación 429 → 503 → éxito e informe del hijo
  tras recargar, con OpenCode real y proveedores locales simulados.
- `node arch/check-ponytail.mjs ~/.config/opencode/plugins/ponytail-session`:
  prueba aislamiento, recarga y compactación sin llamadas a modelos.
- `arch/check-install.py`: instalación y atajos en HOME/XDG aislados, con binarios simulados.
- `arch/check-documents.sh`: smoke DOCX/PDF con las herramientas nativas.
- `arch/check-visuals.py`: DOCX editorial, PPTX editable, diagramas y regresiones de
  validación; `--output DIR-NUEVO` conserva archivos para inspección visual.
- [docs/calidad-visual.md](docs/calidad-visual.md): uso de las skills y protocolo de
  comparación con Claude Code usando el mismo modelo y encargo.
- [docs/contraste-dotfiles.md](docs/contraste-dotfiles.md): comparación con el repositorio
  anterior, propuesta de permisos y pendientes priorizados.
- [docs/hallazgos.md](docs/hallazgos.md): correcciones al informe y decisiones.
- [docs/fuentes.md](docs/fuentes.md): documentación primaria, versiones y licencias.
- [docs/verificacion.md](docs/verificacion.md): evidencia y límites de lo probado.
- `docs/oc-search-config.md`: informe original, conservado como contexto histórico.

Windows queda pendiente: su guía inicial aún no despliega el perfil completo de
plugins. La instalación soportada en esta revisión es la de Arch.
