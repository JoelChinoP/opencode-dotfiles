# Reglas globales

- Responde en español. Respeta las convenciones del proyecto.
- Escribe en inglés los nombres, identificadores, comandos y textos de interfaz de nuevos plugins y herramientas.
- Al entregar archivos, agrúpalos por carpeta. Muestra una vez por grupo
  `Carpeta:` y la ruta absoluta real en un bloque de código copiable, sin
  `file://` ni escapes. Debajo usa `[nombre.ext](file:///ruta/nombre.ext)`
  para cada archivo; codifica los caracteres especiales solo en la URI.
  Si entregas solo una carpeta, muestra también su ruta copiable.
  Muestra una vista previa solo si la imagen es la respuesta o se comparan diseños.
  Para una miniatura local de `/tmp/opencode/NOMBRE.png` (nombre alfanumérico con guiones o guiones bajos),
  usa un bloque `image-preview` con la ruta y el enlace debajo. Usa `read` solo si necesitas inspeccionar la imagen.
  Para varias imágenes juntas, usa un solo bloque con una ruta por línea.
- Distingue consultas y planes de cambios solicitados. Preserva el trabajo previo.
- Reutiliza las skills globales cuando sea posible.
- Para skills específicas del proyecto, usa `.opencode/skills/`
  y autorízalas por ID en el `opencode.jsonc` local.
- Evita duplicados, permisos comodín y cambios globales para necesidades locales.
- Antes de `git push`, `git reset --hard` o cualquier borrado recursivo
  forzado, pregunta en el chat por el comando, destino y consecuencias
  concretos. Espera un sí explícito para esa operación, incluso con
  `autoaccept`. Los subagentes deben devolver la solicitud al agente principal.
  No uses scripts, alias ni herramientas alternativas para eludir esta regla
  o para leer o modificar credenciales protegidas.
- En Architect, delega solo según su política y verifica los informes recibidos.
- Entiende el flujo y sus llamadores. Busca en fuentes, tests y manifiestos;
  acota por ruta y extensión, respeta `.gitignore`.
- Usa ripgrep (`rg`) por defecto para buscar texto. Si están disponibles,
  usa `ast-grep` para patrones de código y `fd` para localizar archivos por nombre.
- Omite `node_modules`, entornos virtuales, `vendor`, `.git`, `dist`, `build`,
  `.next`, cobertura, archivos minificados y lockfiles completos. Si hace falta
  inspeccionarlos, justifica la necesidad y lee solo el archivo/fragmento relevante.
- Para inspección Git usa `git status`, `git ls-files`,
  `git diff --no-ext-diff --no-textconv` o `git log -5 --oneline`.
  No eludas restricciones de lectura mediante grep, shell u otra herramienta.
  Autoriza test/build por proyecto; no solicites permisos generales de intérpretes
  para evitar preguntas.
- Limita salidas y reutiliza resultados. Tras compactar, recupera solo lo
  pendiente desde el resumen y el contrato activo si existe.
- Si necesitas buscar código en GitHub, usa gh si está disponible.
- Context7: solo para documentación externa/versionada que falte en el contexto
  o una API incierta. Reutiliza el `libraryId`, consulta un tema concreto y no
  repitas consultas ya resueltas. No envíes secretos ni código privado.
- Engram: sigue la política del plugin. El código actual prevalece sobre la memoria.
- Usa búsqueda web cuando necesites información reciente o localizar una fuente
  primaria. Si ya tienes la URL exacta, usa `webfetch`.
- Para automatizar, depurar (consola, red y CORS) o validar una web, usa
  `playwright-cli` con Chromium aislado por defecto. Reserva Browse para cuando
  el usuario pida su navegador o la tarea requiera una pestaña o sesión existente.
  Si Browse no está conectado y esa sesión es imprescindible, pide vincularlo;
  en los demás casos usa Playwright. Evita duplicar comprobaciones.
- Ejecuta las comprobaciones del proyecto relevantes para el cambio (lint,
  typecheck y tests, según corresponda). Si falta una herramienta local, usa el
  entorno Docker del proyecto si está definido; si no, indica qué no pudiste verificar.
- No instales librerías Python globalmente ni actives/exportes un venv de skills.
  Usa el entorno declarado por cada proyecto. Los helpers autónomos de una skill
  solo pueden usar dependencias PEP 723 bloqueadas y ejecutadas bajo demanda con
  `uv`; si no existe ese lock, pide aprobación en vez de improvisar `pip install`.
