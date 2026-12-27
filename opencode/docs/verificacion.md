# Verificación del perfil Arch

## OpenCode 2.5.0 y Engram 3.7.2 — 11-12-2026

- **Reproducción con 3.6.1 y 3.7.2** en bases desechables. Dos sesiones del
  mismo proyecto hacían fallar `mem_save` sin ID. Un ID sin registrar daba
  `unknown_session` incluso con `_meta["ai.opencode/sessionID"]`. Una palabra
  ausente bastaba para que `mem_search` no devolviese un recuerdo existente.
  Con 3.7.2, reutilizar un ID registrado en otro proyecto guardaba allí la
  observación, incluso tras repetir `mem_session_start` en el directorio nuevo.
  Ambos binarios rechazaron `server/discover` y negociaron `2025-11-25` con
  `initialize`. Se comprobaron las 23 herramientas del perfil `agent`.
- **Migración**: SHA-256 de la descarga amd64 validado contra `checksums.txt` y
  los metadatos de GitHub. Se cotejó también el digest arm64, sin ejecutar ARM.
  En una copia temporal creada con SQLite Backup API apareció `observations.org`.
  `integrity_check=ok` antes y después; sin diferencias en recuentos, IDs, proyectos,
  títulos, contenido ni claves de tema de las observaciones.
- **Host real, modelo simulado**: `opencode run --standalone`, HOME/XDG y
  `ENGRAM_DATA_DIR` temporales, respuestas de modelo vía loopback. Code Mode
  guardó con el ID de OpenCode aun sin registro previo; cero prompts capturados.
  Se probaron guardado con 3.6.1 y 3.7.2, resumen, búsqueda parcial y estricta,
  contexto compacto y `mem_update` con propietario correcto e incorrecto.
  Se simuló un cambio de proyecto: la observación quedó en el nuevo directorio
  lógico y fue recuperable allí. Denegar `mem_session_start` impidió el guardado.
  Con el ID `claude-agent` se
  comprobó la sustitución en `claudeCodeInstructions`, sin contactar con Claude.
- **Perfil completo aislado**: instalación y reinstalación con binarios reales en
  Arch x86_64. `arch/verify.sh --live` pasó en un servicio temporal de OpenCode
  2.5.0: Engram, Ponytail y Account Quota activos, Context7 y Engram conectados,
  CodeGraph desactivado. `node arch/check.mjs` y `python -I arch/check-install.py`
  pasaron, incluida la diferencia entre preferencias instaladas y staging.
- **Perfil habitual**: el servicio y los MCP respondieron, pero `--live` señaló
  Engram 3.6.1, protocolo implícito y puerto sin fijar. El modo TUI `autoaccept`
  se informa por separado. El instalador completo reemplazaría también la opción
  local `providers.claude-agent.settings.configDir`. No se desplegó sobre ese perfil.

Se mantiene Ponytail 5.3.3 (última versión publicada). [OpenCode 2.5.1](https://github.com/anomalyco/opencode/releases/tag/v2.5.1)
mejora, entre otras cosas, los errores de cuota de Claude Agent. La actualización
del binario de sistema se deja al gestor de paquetes.

## Account Quota 1.0.0 — 26-11-2026

OpenCode **2.4.2**. `templates/plugins/account-quota/` es la copia de los 14
archivos de ejecución del proyecto Account Quota (revisión `9257ba83`); el hash
de la copia, `ffcf86c9`, queda fijado en `arch/check.mjs`. La entrada de
`templates/opencode.jsonc` activa sus dos opciones experimentales.

- `node arch/check.mjs`: una sola entrada con sus opciones, ninguna en
  `cli.json`, manifiesto `1.0.0` sin dependencias, lista exacta de archivos,
  ninguna ruta personal y hash de la copia. Con el hash sin fijar, falla justo ahí.
- `python arch/check-install.py`: instalación y reinstalación en Bash y Zsh, con
  `verify.sh --config-dir` sobre el staging preparado. La lista de plugins
  instalada coincide con la plantilla, y la copia, byte a byte.
- Host real con HOME/XDG temporales y solo loopback: con la copia en
  `plugins/account-quota` del directorio de configuración y la entrada literal de
  la plantilla, el plugin queda `active` con servidor, TUI y RPC. Con un login
  sintético de ChatGPT, la lectura de Codex queda disponible a petición; sin
  opciones (control), no.
- Retirada en staging: al quitar solo la entrada y la carpeta, `opencode.jsonc`
  y `cli.json` quedan idénticos a la revisión anterior y los demás plugins siguen
  registrados.

No se ejecutó `install.sh` contra el HOME real ni `verify.sh --live`. La lectura
con cuentas reales de Codex y Claude Code sigue sin probar.

**Reconciliación con el perfil instalado.** Las plantillas incorporan lo que solo
estaba en el perfil instalado: el modelo de imagen `gpt-image-2`, el tema
`opencode-classic`, `scroll.acceleration: false` y `prompt.image_preview: true`.
`arch/check.mjs` acepta modelos `type: "image"` sin límites. Tras aplicar a la
plantilla las rutas de Engram y de skills que escribe el instalador, solo quedan
tres diferencias, todas esperadas: la entrada de Account Quota (nueva), la de
Herdr (la añade su integración) y `session.permissions`, que se mantiene en
`prompt` por decisión del usuario (`autoaccept` se activa desde `Ctrl+P`).

## Editores de la TUI — 21-11-2026

OpenCode **2.3.2**, TUI real en pseudoterminal, `--standalone` y HOME/XDG
temporales. Los ejecutables de prueba `zed` y `code` registraron los argumentos:
`/open-zed` recibió la carpeta activa y `/open-vscode "Mi web" --profile "tRaBaJo WEB"`
recibió la subcarpeta y el nombre guardado `Trabajo Web`. Al retomar una sesión
desde otro directorio, `/open-zed docs` abrió la ruta de la sesión. Una carpeta
inexistente y la ausencia de `zed` en el PATH produjeron avisos en la TUI.
Con el selector `@` se eligió una subcarpeta anidada en Zed y una carpeta con
dos espacios en el nombre en VS Code; la selección conservó los espacios y
permitió añadir `--profile` antes de ejecutar el comando.
No se abrieron ventanas gráficas. `node arch/check.mjs` y la prueba de
instalación/reinstalación aislada para Bash y Zsh también pasaron.

## Engram y Ponytail — 03-11-2026

OpenCode CLI/servicio **2.2.0**, Engram **3.6.1** y Ponytail oficial **5.3.3**.
Actualización puntual del perfil instalado; se preservan modelos, comandos
locales, permisos existentes, Herdr y preferencias TUI.

- Archivo Engram amd64 validado con el SHA-256 de la release oficial. El binario
  2.0.0 y un respaldo SQLite coherente del estado anterior se conservan bajo el
  directorio administrado de binarios/respaldos.
- Migración probada primero en copia y después verificada en la base real:
  `integrity_check=ok`, 720 observaciones, 400 sesiones y 460 prompts históricos.
  Se compararon IDs, títulos, contenidos y propietarios; no cambiaron.
- MCP 3.6.1 probado en una base aislada: handshake, 23 herramientas, registro de
  sesión con directorio, save, search, contexto, update con `expected_project` y
  cierre. Propietario incorrecto rechazado y cero prompts nuevos con
  `capture_prompt=false`.
- Se mantiene el pequeño plugin local de política Engram. No se instala el
  adaptador oficial con captura automática. Los cuatro MCP del servicio usan ya
  el ejecutable 3.6.1 y aparecen conectados; no quedan procesos 2.0.0.
- Ponytail aparece `active` con origen npm y versión 5.3.3. Se retira del perfil
  el adaptador local 4.10.0 para evitar duplicados. Sus seis comandos y skills
  están registrados. La configuración global anterior `defaultMode: off` pasa
  a `lite`, y `.ponytail-active` contiene `lite`.
- `node arch/check-ponytail.mjs /ruta/paquete`: correcto tanto contra el tarball
  oficial como contra el paquete de la caché realmente cargado por OpenCode.
  Prueba `lite` desde la primera petición sin enviar prompts, persistencia entre
  sesiones, modificación por archivo sin chat y reglas durante compactación.
- `node arch/check.mjs`: correcto. Se corrigió una expectativa de modelos
  previamente desalineada con los cinco IDs de la plantilla; no se cambió la
  selección de modelos.
- `TMPDIR=/tmp/opencode python -I arch/check-install.py`: instalación y
  reinstalación Bash/Zsh, respaldos, conservación de otras opciones Ponytail,
  `lite` persistente y rechazo de configuración inválida antes del despliegue.
- La comprobación específica del perfil real confirmó versiones, plugins, MCP,
  comandos/skills, default y conservación semántica del resto de la configuración.
  `arch/verify.sh --live` se detiene en una diferencia **preexistente**:
  `cli.json` tiene `session.permissions: autoaccept`, mientras el perfil base
  exige `prompt`. Se conserva la preferencia del usuario; no es un fallo de las
  integraciones actualizadas.

Límites: sin medición de ahorro de tokens ni prueba visual de la TUI. El plugin
oficial Ponytail comparte nivel entre sesiones y no incluye el indicador lateral
del adaptador anterior. Los benchmarks upstream no demuestran ahorros frente al
perfil local en OpenCode. Las verificaciones anteriores se conservan como historia.

## Sincronización con el equipo — 27-09-2026

OpenCode instalado y servicio **2.0.15**, Engram **2.0.0** y Herdr **0.9.1** con
integración v12. Las decisiones actuales sustituyen las referencias históricas
de este documento sobre CodeGraph remoto y el despliegue global pendiente:

- TUI global en `prompt`. Las autorizaciones por proyecto se gestionan con reglas
  `permissions` o «Allow always»; el cambio de modo desde `Ctrl+P` es global.
- CodeGraph local (`codegraph serve --mcp`) desactivado por defecto.
- Preferencias TUI sincronizadas: contadores de tokens con booleano `true`, tema
  oscuro, razonamiento oculto, editor desactivado, páginas con `<leader>k` /
  `<leader>j` y sin imponer `diffs.source`.
- GPT-6 Astra/Sol/Luna Fast incluidos con 500k/370k/128k. La API del servicio
  confirma esos límites efectivos; no se ha probado una inferencia de 370k.
- El instalador integra Herdr mediante su comando oficial si encuentra una
  versión estable >= 0.9.1. La integración ya instalada del equipo se conserva.

Verificación realizada:

- `node arch/check.mjs`: correcto, incluidos los IDs GPT-6 y el tipo CLI corregido.
- `TMPDIR=/tmp/opencode python -I arch/check-install.py`: correcto en Bash/Zsh,
  con Herdr ausente, compatible, antiguo y fallido mediante dobles. La cadena
  inválida `turn_tokens: "true"` se rechaza antes de reemplazar el perfil.
- `bash /ruta/al/repositorio/opencode/arch/verify.sh --live` desde `/tmp/opencode`: correcto;
  Engram/Ponytail activos, Context7/Engram conectados, CodeGraph desactivado y las
  cuatro skills administradas presentes con hashes válidos.
- Comparación semántica del perfil instalado con las plantillas: coincide tras
  resolver las rutas de Engram/skills y descontar el registro opcional de Herdr.
- Sincronización puntual de `opencode.jsonc` y `cli.json` con respaldo previo en
  `opencode-dotfiles-v2/backups/sync-20260927.*`; sin reinstalar el perfil completo
  ni reiniciar el servicio.

## Verificación inicial — 20-09-2026

Fecha: **20-09-2026**. OpenCode `2.0.8`, paquete Arch `2.0.8-1`; Engram `2.0.0`;
Ponytail local 4.10.0 adaptado. Pruebas en Linux x86_64 con HOME, XDG_CONFIG_HOME,
XDG_DATA_HOME, XDG_STATE_HOME, XDG_CACHE_HOME y ENGRAM_DATA_DIR temporales.
No se aplicó el perfil global real.

## Perfil verificado inicialmente

Engram, Ponytail y la statusline son adaptaciones locales sin dependencias npm.
Playwright CLI es una herramienta separada, instalada desde un lock npm exacto.
Herdr sigue fuera del repositorio: se instala con su mecanismo oficial cuando su
versión soporte OpenCode V2. `arch/check.mjs` prueba la política Engram y los modos
Ponytail; `arch/verify.sh` comprueba los paquetes, `cli.json`, los MCPs y, con
`--live`, el estado real del servicio.

Tras restaurar Ponytail y la statusline (commit `8fce8a1` los había retirado), se
repite la batería completa en el entorno aislado:

| Comprobación | Resultado |
| --- | --- |
| Bash `bash -n arch/*.sh` (por archivo) | Correcto |
| JavaScript `node --check` de Engram y Ponytail | Correcto |
| `node arch/check.mjs` | Ponytail: `lite` inicial, `/ponytail`→`full`, aislamiento por sesión, rechazo de nivel inválido, apagado, precedencia del entorno e invalidación con valor desconocido. Engram: sustitución del protocolo, presupuesto 8 KiB |
| Descarga de Engram | Archivo amd64 con SHA-256 oficial verificado |
| Instalación `--no-start` | Correcta: plugins, cuatro skills, lock de procedencia, wrapper Playwright, `cli.json` y `service.json` conservado |
| Export de entorno | `export PONYTAIL_DEFAULT_MODE=lite` añadido a `$HOME/.zshenv` del entorno aislado; reinstalar detecta la línea existente |
| Instalación completa | Servicio aislado reiniciado y `verify.sh --live` correcto |
| Entorno del servicio | `/proc/<pid>/environ` del servicio incluye `PONYTAIL_DEFAULT_MODE=lite` |
| API `/api/plugin` | `engram` y `ponytail`: `active`, origen local |
| API `/api/mcp` | `context7=connected`, `engram=connected`, `codegraph=disabled` |
| TUI real en pseudo-terminal | `subagent-statusline.v2` importado desde `plugins/subagent-statusline.v2` registrado en `cli.json`: `setup` y cleanup correctos, sin npm ni errores |
| Prueba con plugin marcador | Un plugin TUI mínimo en `cli.json` registró su `setup` en archivo; el mecanismo de plugins de cliente funciona y la statusline usa la misma ruta, sin anidar `chunks/` |
| MCP Engram stdio | Handshake, 19 herramientas, registro de sesión, save, search, contexto compacto y cierre correctos en base de pruebas |
| Respaldos | SQLite Backup API íntegra tras varias instalaciones; JSON del perfil respaldado válido |
| Credenciales en plantillas | Ninguna; la ruta del binario Engram se genera al instalar |

El nivel inicial `lite` efectivo está garantizado por partida doble: el plugin usa
`lite` como último recurso y el instalador exporta la variable en el entorno de la
shell y en el proceso que reinicia el servicio. La precedencia del plugin es
`PONYTAIL_DEFAULT_MODE` → opción `defaultMode` → `lite`.

## Problemas encontrados durante las pruebas

1. **Rutas de plugin a archivos:** el runtime las rechazó con
   `configured plugin path must be a directory`. Resuelto mediante directorios de
   paquete con `package.json` y exports explícitos; la API confirmó ambos plugins
   de servidor activos.
2. **Puerto del servicio aislado:** dos perfiles XDG del mismo usuario intentaron
   usar el mismo puerto por defecto. Se asignó un puerto libre solo al entorno de
   prueba mediante `opencode service set port 4197`; después pasó la instalación
   completa. El perfil distribuido no impone un puerto y preserva `service.json`.
3. **Protocolo Engram duplicado:** el MCP añade instrucciones de guardado
   obligatorio en `initialize`. El hook V2 sustituye solo esa sección sin borrar
   instrucciones de otros servidores.
4. **`defaultMode: off` preexistente:** la máquina tenía
   `~/.config/ponytail/config.json` con `off` para el plugin upstream. No afecta al
   plugin local, pero la variable exportada es la única forma de anularlo también
   en los agentes que usan la resolución upstream.

## Qué no demuestra esta verificación

- No se hizo un benchmark de tokens ni una evaluación estadística de obediencia al
  gate semántico. El modelo decide qué conocimiento es crítico.
- No se envió una tarea a un proveedor LLM real ni se consumieron tokens facturados.
  Una prueba con proveedor simulado no resolvió su modelo temporal; no se considera
  evidencia end-to-end con un modelo.
- No se autenticó CodeGraph ni se consultó un proyecto remoto: queda desactivado.
- Herdr no forma parte de este perfil; su integración oficial V2 no se ejecutó aquí.
  En la máquina real, Herdr 0.9.1 con su integración v12 quedó instalado y su
  plugin de servidor carga en OpenCode 2.0.8.
- Un plugin TUI mínimo en `cli.json` registró su `setup` en archivo; la statusline
  se importó desde su nueva ruta. No se lanzó un subagente real para ver dibujadas
  las filas; solo se comprobó la importación y el mecanismo de carga.
- ARM64 y Windows no se ejecutaron.
- ShellCheck no estaba instalado. Se ejecutó análisis sintáctico Bash y pruebas
  funcionales; su comando opcional está documentado en la guía de Arch.

## Repetir las pruebas básicas

```sh
node arch/check.mjs
python arch/check-install.py
bash arch/check-documents.sh
bash arch/verify.sh
bash arch/verify.sh --live
```

Para un entorno aislado, exporta **todas** las rutas anteriores a un directorio de
prueba, despliega con `--no-start` y configura un puerto libre con el comando nativo
antes de arrancar el servicio. No basta cambiar solo `XDG_CONFIG_HOME`: compartirías
sesiones, credenciales y memoria con el entorno habitual. El instalador también
escribe el export en el `$HOME` del entorno de prueba, no en el real.

Al acabar, detén únicamente el servicio del entorno de prueba con las mismas
variables: `opencode service stop`. No uses `pkill opencode` ni borres bases de datos.

## Revisión posterior: permisos, contexto y SSH

En esta revisión se ejecutaron solo comprobaciones offline y consultas de
documentación/catálogo, sin tareas a modelos, migración ni reinicio del servicio real:

- `arch/check.mjs`: sustitución del protocolo, búsqueda <=5, contexto <=8 KiB,
  `capture_prompt=false` incluso si se solicita `true`, modos Ponytail y ejemplos
  de matching de permisos. Comprueba campos de límites de Astra/Sol/Luna/Terra
  y el modelo gratuito de títulos sin fijar los antiguos presupuestos de entrada.
- `arch/check-install.py`: instalación/reinstalación en Bash/Zsh con rutas con
  espacios y symlinks; puerto conservado y hostname loopback; Ponytail previo
  `off` normalizado a `lite`; argumentos y códigos de salida de `oc`/`oc-last`;
  retirada de aliases simples y binario del monitor anterior.
- Una plantilla inválida falla antes de tocar perfil/rc o crear respaldo; un
  segundo rename fallido restaura byte a byte el perfil anterior en la prueba.
- Si la carpeta de configuración es un symlink relativo, el respaldo contiene
  los archivos y el destino original se conserva.
- `opencode service set hostname 127.0.0.1` en HOME/XDG temporal, sin arrancar
  servidor, confirmó el formato `{"hostname":"127.0.0.1"}` del archivo de servicio.
- Consulta de solo lectura a `/api/model`: el acceso Codex efectivo presenta
  400k/272k/128k para los cuatro modelos. Se contrastó con la API pública.
- Sintaxis Bash y `git diff --check`: correctos.

Los permisos en TUI y el ahorro medido quedan para la migración posterior.
La simulación de matching no reproduce el scanner de comandos de OpenCode.

## Revisión: servicio, contexto ampliado y títulos

- Servicio real: `opencode service status` y `/api/info` confirman V2.0.8 activo;
  `ps` muestra `serve --service` sin TTY y con SID propio. La fuente v2.0.8 usa
  `detached: true` y `unref()`. No se reinició el servicio ni se simuló desconexión
  SSH durante una inferencia.
- Catálogo en Locations temporales bajo `/tmp/opencode`, sin inferencias para
  probar capacidad: el ajuste de solo `context` conserva `input: 272000`. Con la
  configuración final, Astra resuelve 400k/272k/128k (umbral 252k) y Sol/Terra/Luna
  500k/370k/128k (umbral 350k), incluidas Terra/Luna Fast. Una comparación de los
  objetos completos confirma que únicamente cambia `limit`; se conservan variantes,
  transporte, rutas y demás metadatos.
- Los catálogos de una Location recién abierta pueden estar incompletos hasta
  terminar la carga de plugins; la comprobación se hizo con los proveedores listos.
- `opencode/big-pickle`: activo, habilitado y precios cero en catálogo real;
  models.dev fecha su lanzamiento el 17-10-2025.
  DeepSeek V4 Flash Free: `deprecated` en models.dev, ausente de la lista disponible,
  aunque documentación y endpoint Zen todavía lo enumeran.
- Límites, retención de 30k y Big Pickle aplicados a la plantilla; despliegue al
  perfil global pendiente. El buffer permanece en 20k y `auto` activado.
- `node arch/check.mjs` y `TMPDIR=/tmp/opencode python -I arch/check-install.py`:
  correctos, incluyendo cálculo de umbrales, espacio para entrada/salida,
  reinstalación y limpieza de aliases/binario anteriores. `git diff --check`: correcto.
- Prueba de inferencia gratuita: petición genérica de un título, primero directa
  y luego mediante `opencode run --model opencode/big-pickle` con un agente temporal
  de un paso y herramientas denegadas. Zen respondió HTTP 403 en ambos casos:
  `OpenCode's free tier can only be used from within OpenCode`. La ejecución nativa
  también falló, así que no se considera validada la generación de títulos.

Esto valida resolución local de configuración, no la aceptación del proveedor
de una solicitud de 370k tokens. El acceso gratuito a Zen queda pendiente de
resolver en esta instalación; el fallback de títulos al principal se comprobó en
el código v2.0.8. La configuración aplicada y las fuentes
están en [contraste-dotfiles.md](contraste-dotfiles.md#3-modelos-y-compactación).

## Revisión: skills, documentos y Playwright CLI

Esta revisión tampoco tocó el perfil global real. Se verificó lo siguiente:

- `frontend-design` se obtuvo del commit fijado de Anthropic con su licencia
  Apache-2.0. `playwright-cli` y sus diez referencias proceden del commit fijado
  de Microsoft; la adaptación local elimina instalación global/`@latest` y añade
  límites para perfiles, secretos, orígenes y `run-code`.
- `skills-lock.json` coincide con las cuatro carpetas. `skill-governance` tiene
  `opencode/autoinvoke: false`; el permiso global deniega IDs desconocidos y
  vuelve a permitir las skills integradas y administradas.
- `npm ci --omit=dev --ignore-scripts` resolvió exactamente tres paquetes:
  `@playwright/cli@0.1.21`, `playwright@1.64.0-alpha-1789764292000` y
  `playwright-core` en la misma revisión. Las integridades del lock coincidieron.
- En HOME/XDG temporal, el instalador tomó la rama npm real, creó el wrapper fuera
  del prefijo global y pasó la prevalidación. El wrapper abrió Chromium del sistema
  sobre una página `data:` local, `find` localizó el botón esperado y `close`
  terminó la sesión. No se descargó un navegador Playwright.
- OpenCode V2 observó la fuente absoluta generada bajo el XDG temporal y
  `/api/skill` registró `document-files`, `frontend-design`, `playwright-cli` y
  `skill-governance`. La carga de plugins/skills es asíncrona al arrancar el
  servicio; por ello `verify.sh --live` espera también el catálogo de skills.
- La verificación `--live` completa pasó en ese HOME/XDG aislado: OpenCode 2.0.8,
  Engram/Ponytail activos, Context7/Engram conectados, CodeGraph desactivado y
  las cuatro skills registradas. El servicio temporal se detuvo al terminar.
- En una sesión temporal con coste y tokens en cero se activó `document-files`
  mediante el endpoint nativo con `resume: false`; el historial registró un
  mensaje `type: skill` con su cuerpo correcto, sin ejecutar un modelo. La sesión
  y el servicio temporal se eliminaron/detuvieron después.
- El smoke documental creó DOCX desde Markdown con Pandoc, validó su ZIP con
  `python -I -m zipfile`, lo leyó de vuelta, convirtió a PDF con un perfil aislado
  de LibreOffice, pasó `qpdf --check`/`pdfinfo`, extrajo texto con Poppler y revisó
  visualmente la primera página renderizada sin cortes ni glifos ausentes.
- `node arch/check.mjs`, `TMPDIR=/tmp/opencode python -I arch/check-install.py`,
  `bash arch/check-documents.sh`, `bash -n arch/*.sh` y `git diff --check`
  pasan con el catálogo nuevo. Los hashes SHA-256 del contenido de cada skill
  también se verifican contra `skills-lock.json`.

No se evaluó la calidad de `frontend-design` con un modelo, no se procesaron
documentos hostiles ni formularios/revisiones avanzadas y no se probó Windows.
`uv` no está instalado ni es necesario: ninguna skill actual importa paquetes
PyPI. La política PEP 723 + lock por script queda como gate para una necesidad
futura, no como infraestructura anticipada.

## Mejora visual — 04-11-2026

Implementados y desplegados `presentation-slides` y `diagram-design`, y ampliado
`document-files` con una referencia editorial generada, checker de paquetes y
renderizado compartido. El catálogo administrado pasa a seis skills con hashes
verificados y permisos explícitos.

Comprobaciones realizadas:

- `node arch/check.mjs`: configuración, permisos, hashes y correspondencia del
  lock PptxGenJS 4.0.1 con su integridad declarada.
- `TMPDIR=/tmp/opencode python -I arch/check-install.py`: instalación/reinstalación
  para Bash/Zsh con espacios en las rutas, wrapper `slides-node`, prevalidación,
  respaldo y restauración, manteniendo las pruebas anteriores.
- `bash arch/check-documents.sh`: flujo documental básico previo conservado.
- `arch/check-visuals.py --output DIR-NUEVO` con el runtime npm real: DOCX editorial
  convertido a PDF, PPTX de tres slides con gráfico/hoja de datos/notas editables,
  diagrama DOT exportado a SVG/PNG/PDF y sus imágenes.
- Se inspeccionaron visualmente la página documental, las tres diapositivas y
  el diagrama. Sin texto cortado, glifos ausentes ni colisiones visibles en los
  ejemplos. Numeración de página visible y jerarquía tipográfica consistente.
- Casos negativos: referencia existente conservada, directorio de render previo
  rechazado, relación interna rota, entidades XML y figura fuera del lienzo
  detectadas. La prueba inicial descubrió un prefijo XML de relación que Pandoc
  no preservaba; el generador ahora serializa ese namespace como predeterminado.
- Sintaxis Bash/Python/JavaScript y `git diff --check`: correctos.
- Instalación real con `--no-start`: npm instaló las 19 dependencias fijadas sin
  lifecycle scripts. Se respaldó el perfil global, se desplegaron las skills y
  se comprobó PptxGenJS 4.0.1 mediante el wrapper instalado.
- `arch/verify.sh --live`, por ruta absoluta desde un directorio sin configuración
  de proyecto: OpenCode 2.2.5, las seis skills registradas, Engram/Ponytail activos,
  Context7/Engram conectados y CodeGraph desactivado. No se reinició el servicio.

Límites: revisión mediante LibreOffice, sin abrir Microsoft Office. El checker
es básico, no XSD completo ni detector general de solapamientos/texto desbordado.
No se ejecutó el benchmark de modelos: el catálogo de OpenCode no ofrecía Claude.
El encargo común y la rúbrica quedan en [calidad-visual.md](calidad-visual.md).

## Modern Web Guidance — 23-11-2026

`node arch/check.mjs` y `python -I arch/check-install.py` pasaron con el séptimo
ID administrado. El CLI real 1.0.2, ejecutado sin red (`unshare --user
--map-root-user --net`), encontró `light-dismiss-a-dialog`, devolvió la guía con
`closedby` y completó `legacy-scan` sobre un HTML de prueba.

`/api/skill` confirmó la ruta global de la skill en la sesión. La comprobación
integral `--live` se detuvo en una preferencia previa de la TUI (`autoaccept`
frente al `prompt` de la plantilla); las comprobaciones estáticas pasaron con
`prompt` en staging. El despliegue de la skill conservó la preferencia instalada.
