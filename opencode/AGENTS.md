# Guía de este repositorio

- Las rutas y los comandos de esta guía parten de `opencode/`. El perfil
  instalable vive en `templates/`, mientras `templates/AGENTS.md` se instala como regla
  global. Lo específico de plataforma va en `arch/` o `windows/`.
- La instalación completa está implementada solo para Arch; `windows/README.md`
  copia manualmente `opencode.jsonc`, sin desplegar plugins ni skills.
- Consulta la documentación de V2 al modificar configuración o plugins:
  https://opencode.ai/v2/docs/config.

## Perfil y despliegue

- `templates/opencode.jsonc` registra los plugins de servidor Architect, Engram, Ponytail y
  Account Quota y `image-preview` (RPC, TUI y Desktop); la statusline, ClipHop
  y el lanzador de editores se registran en `templates/cli.json`. Tras desplegar el perfil, el instalador vuelve a ejecutar
  la integración oficial de Herdr si encuentra Herdr estable >= 0.9.1 en el PATH.
- Account Quota (`/quota`) es una copia solo de ejecución de su propio proyecto:
  no la edites aquí. Su única entrada trae también su TUI y su RPC, nunca va en
  `cli.json` y activa `experimentalCodexUsage` y `experimentalClaudeUsage`. Para
  actualizarla, vuelve a copiar los archivos de `runtime_files` de su
  `scripts/host-lab.sh` y fija `version` y `content_sha256` en `arch/check.mjs`.
- Architect trae TUI y RPC propios. Mantén sus contratos y las asignaciones de
  hijos en `ctx.storage` y las métricas de prueba bajo XDG_STATE_HOME, fuera del
  checkout. El límite de hijos es su opción `maxChildren`, no un número del
  prompt. El enrutador lee solo `snapshot` local de Account Quota; no refresca
  ni cambia cuentas.
- Ponytail usa el paquete oficial `@dietrichgebert/ponytail@5.3.3`, con API V2.
  `plugins/ponytail-session` reutiliza su catálogo y reglas con nivel por sesión
  en `ctx.storage` y base `lite`. No registres además el paquete npm directamente.
- Engram usa el binario 3.7.2 y la política local V2 sin captura automática.
  Al actualizar su versión, verifica checksums, migración en copia y contratos MCP.
- Deja plantillas sin credenciales ni rutas personales: `arch/install.sh` escribe
  en el staging las rutas absolutas de Engram y skills y fuerza loopback y puerto fijo
  (`OPENCODE_SERVICE_PORT`, 49374 por defecto) en `service.json` antes de validar y reemplazar el perfil global. El instalador
  **reemplaza**, no fusiona, y respalda el perfil anterior y la base Engram.
- Si modificas una skill, actualiza su `content_sha256` en
  `templates/skills-lock.json`; Playwright CLI también tiene un lock npm en
  `templates/tools/playwright-cli/` y usa Chromium del sistema.

## Verificación

- `node arch/check.mjs`: plugins, permisos, modelos y hashes de skills sobre las
  plantillas, sin red ni servicio. `python arch/check-install.py`: instalador en
  HOME/XDG aislados con dobles de binarios; requiere Bash, Zsh y herramientas de
  Arch. `bash arch/check-documents.sh`: smoke DOCX/PDF con Pandoc, LibreOffice y Poppler.
- `python -I arch/check-visuals.py --output DIR-NUEVO`: DOCX editorial, PPTX con
  PptxGenJS, diagramas Graphviz y regresiones del validador. Requiere `slides-node`
  del perfil; conserva renders para inspección visual. No llama modelos.
- `bash arch/verify.sh` valida el perfil *instalado*, no `templates/`; usa
  `--config-dir DIR` para un staging preparado o `--live` después de activar el
  servicio. Para `--live`, invoca el script por ruta absoluta desde un directorio
  sin configuración de proyecto, para no alterar las comprobaciones de MCPs.
