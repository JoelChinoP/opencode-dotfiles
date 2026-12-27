# Fuentes primarias y procedencia

Consultadas inicialmente el **20-09-2026**; OpenCode, Engram y Ponytail revisados
el **11-12-2026**. Las URLs sustituyen las citas opacas `turn…` del
informe original. Los hechos del runtime se detallan en [verificacion.md](verificacion.md).

## OpenCode V2

| Fuente | Uso |
| --- | --- |
| [Configuración V2](https://opencode.ai/v2/docs/config) | Campos nativos y separación global/proyecto |
| [Migración V1 → V2](https://opencode.ai/v2/docs/migrate-v1) | `prune` ignorado, LSP, `small_model`, cambios de API |
| [MCP](https://opencode.ai/docs/mcp-servers) | `protocol`, Code Mode, timeouts, `_meta["ai.opencode/sessionID"]` |
| [Cargar plugins](https://opencode.ai/v2/docs/plugins) | Paquetes locales, discovery y precedencia |
| [API de plugins](https://opencode.ai/v2/docs/build/plugins) | `setup`, hooks, storage y transforms |
| [API de plugins TUI](https://opencode.ai/v2/docs/build/plugins/cli) | Slots, cache de sesiones, estado y eventos |
| [CLI config](https://opencode.ai/v2/docs/cli/config) | `cli.json` y plugins del cliente |
| [Compactación](https://opencode.ai/v2/docs/compaction) | `keep.tokens`, `buffer`, checkpoints y defaults |
| [Diagnóstico](https://opencode.ai/v2/docs/troubleshooting) | Servicio, API y logs |
| [OpenAPI V2](https://opencode.ai/v2/openapi.json) | Contratos contrastados con 2.0.8 |
| [Instrucciones MCP en 2.5.0](https://github.com/anomalyco/opencode/blob/v2.5.0/packages/core/src/mcp/instructions.ts) | Ruta de Code Mode antes del protocolo de cada servidor |
| [Plugins de servidor](https://opencode.ai/docs/build/plugins/server) | `ctx.tool.transform`, `execute.before`, sesión y compactación |
| [Claude Agent en 2.5.0](https://github.com/anomalyco/opencode/blob/v2.5.0/packages/core/src/plugin/provider/claude-agent/instructions.ts) | Copia previa de instrucciones y [opción del proveedor](https://github.com/anomalyco/opencode/blob/v2.5.0/packages/core/src/plugin/provider/claude-agent/language-model/system-prompt.ts) |

El paquete Arch de la revisión inicial fue `opencode 2.0.8-1` del repositorio `extra`, verificado
con `pacman -Q` y `pacman -Si`. [Paquete oficial de Arch](https://archlinux.org/packages/extra/x86_64/opencode/).
La guía muestra rutas explícitas a archivos que este runtime rechazó; por eso la
implementación usa directorios de paquete en lugar de copiar esos ejemplos literalmente.

## Engram

- [Release estable v3.7.2](https://github.com/Gentleman-Programming/engram/releases/tag/v3.7.2):
  incorpora optimizaciones de arranque, guardado y contexto de [3.7.0](https://github.com/Gentleman-Programming/engram/releases/tag/v3.7.0)
  y consultas FTS acotadas de [3.7.1](https://github.com/Gentleman-Programming/engram/releases/tag/v3.7.1).
  El parche 3.7.2 solo cambia empaquetado.
- [Soporte OpenCode 2.x desde 3.0.0](https://github.com/Gentleman-Programming/engram/releases/tag/v3.0.0).
- [Plugin upstream V1/V2](https://github.com/Gentleman-Programming/engram/blob/v3.7.2/plugin/opencode/engram.ts):
  ofrece `server` y `setup`. Conservamos la política local para evitar la captura
  automática de prompts y los guardados obligatorios después de compactar.
- [Política de actualización y rollback](https://github.com/Gentleman-Programming/engram/blob/v3.7.2/docs/RELEASE-POLICY.md):
  respaldo y validación antes de adoptar un nuevo core.
- [Checksums oficiales](https://github.com/Gentleman-Programming/engram/releases/download/v3.7.2/checksums.txt).
- [Contrato MCP](https://github.com/Gentleman-Programming/engram/blob/v3.7.2/internal/mcp/mcp.go)
  comprobado contra el binario: 23 herramientas en `--tools=agent`, `mem_search.match_mode`,
  `mem_save.capture_prompt`, `mem_context.compact/max_bytes`,
  `mem_session_start.directory` y `mem_update.expected_project`.

SHA-256 fijados en `arch/install.sh`:

```text
8db9d5db1c1574b8b830aac4ffbe86c024014aed6b9a3f0406ac3361a152cdf0  engram_3.7.2_linux_amd64.tar.gz
cdbbcb68d3e842d3e52e27edccef55e6fe98ce3cdbc90cd79894323b029efb50  engram_3.7.2_linux_arm64.tar.gz
```

## Otros componentes

| Componente | Fuente y procedencia |
| --- | --- |
| Ponytail | [5.3.3 oficial](https://github.com/DietrichGebert/ponytail/releases/tag/v5.3.3), npm `@dietrichgebert/ponytail@5.3.3`; API V2 `setup`, instrucciones en contexto/compactación y seis comandos/skills. `ponytail-session` reemplaza el estado compartido por almacenamiento por chat. MIT. Integridad npm: `sha512-Gq0ESMi1ZkcY+dvH1dyhOzR3+pYQ/LGW39E4dExcCzhaLe1AMPE43sPrW/JbEiaC986dUWeSzs97WfTABLkdDg==` |
| Context7 | [Repositorio oficial](https://github.com/upstash/context7), [MCP/otros clientes](https://context7.com/docs/resources/all-clients); se registra solo `https://mcp.context7.com/mcp`, sin ejecutar el setup que añade skills |
| Skills OpenCode V2 | [Descubrimiento, carga diferida, permisos y `autoinvoke`](https://opencode.ai/v2/docs/skills) |
| frontend-design | [`anthropics/skills` en commit fijado](https://github.com/anthropics/skills/tree/34040c9c568585f6929bedeaad110ad08f079624/skills/frontend-design), Apache-2.0; se conservan `SKILL.md` y licencia sin cambios |
| Modern Web Guidance | [Skill de GoogleChrome](https://github.com/GoogleChrome/modern-web-guidance/tree/2b4aa13a72dd47cd135b06ce5abfccd92e19b24f/skills/modern-web-guidance) y [CLI 1.0.2](https://github.com/GoogleChrome/modern-web-guidance-src/tree/f6d9fc30aff7e177e05a555762808b12eee2c950); skill adaptada al runtime npm fijado, con telemetría desactivada. Código Apache-2.0 y guías CC BY 4.0 |
| Playwright CLI | [`microsoft/playwright-cli` 0.1.21](https://github.com/microsoft/playwright-cli/tree/74354ecc7a43da16d91a9bc54fa8db8283a3fcf5), Apache-2.0; skill adaptada para runtime fijado, perfiles aislados y permisos OpenCode |
| Presentaciones | [PptxGenJS](https://github.com/gitbrent/PptxGenJS), MIT; npm `pptxgenjs@4.0.1`, integridad y transitivas en `templates/tools/presentations/package-lock.json`; scripts de instalación desactivados |
| Referencia documental | [Manual de Pandoc: reference-doc](https://pandoc.org/MANUAL.html#option--reference-doc); referencia generada desde el Pandoc del sistema, estilos locales y validación/renderizado con LibreOffice/Poppler |
| Diagramas | [Modelo de imágenes preferido](https://opencode.ai/v2/docs/config#image-generation) para vistas explicativas; [Graphviz](https://graphviz.org/documentation/) para DOT/SVG/PNG/PDF con Noto de Arch |
| Dependencias Python futuras | [Scripts PEP 723 y locks de uv](https://docs.astral.sh/uv/guides/scripts/), [entornos administrados/PEP 668](https://packaging.python.org/en/latest/specifications/externally-managed-environments/); no se instala uv mientras ninguna skill lo necesite |
| Herdr | [Instalación oficial](https://herdr.dev/docs/integrations/#opencode): `herdr integration install opencode`, soporte V2 y registro de la TUI en `cli.json`; sustituye la adaptación propia |
| subagent-statusline.v2 | Adaptación local restaurada desde la versión de la máquina (estado `done`, `MAX_ROWS`); consolidada en `templates/plugins/` y registrada en `cli.json` como plugin de TUI |
| CodeGraph del informe | [Adaptador OpenCode](https://codegraph.ru/docs/en/integrations/OPENCODE_PLUGIN.html), todavía con hooks V1; no instalado |
| CodeGraph MCP histórico | [Autenticación remota oficial](https://codegraph.ru/docs/en/integrations/REMOTE_MCP_AUTH.html); endpoint usado en la preparación inicial, sustituido el 27-09-2026 por la entrada local desactivada `codegraph serve --mcp` elegida por el usuario |

La política Engram y la statusline son locales. Ponytail usa el paquete oficial
fijado en el lock de `ponytail-session`. Engram no sustituye todas las funciones del plugin
oficial. Al actualizar OpenCode o Engram hay que validar hooks, instrucciones MCP
y parámetros. Las fuentes de permisos, modelos y acceso SSH están en el
[contraste actualizado](contraste-dotfiles.md#fuentes).
