# LogLens · Plan técnico del MVP

**Destinatario** — GPT-6.2 Sol · **Revisión documental** — 30 de diciembre de 2026 · **Destino futuro** — `https://airanschez.com/loglens/`

**Ruta de lectura para ejecutar** — [Prueba técnica](#p0) · [Comandos](#comandos) · [Caso de referencia](#referencia) · [Bloqueos](#bloqueos) · [Cierre](#cierre)

## 1. Mandato y primera decisión

Construye en un directorio independiente de LogLens una aplicación estática que permita abrir un archivo, entender qué ha fallado, acotar los resultados y descargar un informe Markdown. Todo el análisis se ejecuta en Blood compilado a WebAssembly dentro del navegador. Trabaja con datos creados desde cero. No abras logs reales, ni siquiera anonimizados. No toques la web personal, otros proyectos ni archivos sincronizados de referencia. No publiques, despliegues, hagas push ni crees servicios externos.

**Empieza por P0.** Solo se autoriza la interfaz completa cuando un navegador real ejecute el binario desde un Worker, con ida y vuelta UTF-8, CSV, JSON, memoria y ruta de producción comprobados. Si falla, aplica las alternativas de §9 y detente con evidencia si sigue fallando. Si pasa, continúa de forma autónoma en orden. No pidas confirmación para las decisiones ya resueltas en este documento.

Se distinguen tres tipos de afirmación en todo el plan.

- **Confirmado** significa documentado o visible en el código oficial. No implica que LogLens se haya compilado.
- **Decisión** fija el comportamiento de este MVP y sus pruebas. Los nombres de archivos, mensajes, exportaciones propias, límites y presupuestos son propuestas de LogLens.
- **Por validar** identifica una propiedad que debe demostrarse ejecutando la versión fijada. No se han instalado herramientas, compilado ejemplos ni ejecutado tests para redactar este plan.

## 2. Evidencia técnica

### Versión que se debe reproducir

**Confirmado.** La última [release oficial consultada](https://github.com/anomalyco/blood/releases/tag/v0.0.26) es **v0.0.26**, publicada el 28 de diciembre de 2026 UTC a partir de [5e39bf1df33b6f948a10ad29dc8060682bf0233d](https://github.com/anomalyco/blood/tree/5e39bf1df33b6f948a10ad29dc8060682bf0233d). Sigue en pre-alpha, sin garantía de compatibilidad antes de 1.0. El [README](https://github.com/anomalyco/blood/blob/v0.0.26/README.md) y la [guía de paquetes](https://github.com/anomalyco/blood/blob/v0.0.26/docs/guide/packages.md) definen instalación, versión y dependencias.

Hay un desfase importante. El [SKILL.md de la etiqueta](https://github.com/anomalyco/blood/blob/v0.0.26/skills/blood/SKILL.md#L16) todavía identifica su sintaxis como 0.0.25. El [documento de la rama dev consultada](https://github.com/anomalyco/blood/blob/c816a996a088017dea12f3ccbfe1c4534d9037bd/skills/blood/SKILL.md) ya indica 0.0.26. Usa la guía para orientarte. Ante diferencias, prevalecen el compilador 0.0.26, sus firmas locales, las fuentes del tag y las pruebas. Evita copiar la versión del ejemplo de instalación antiguo.

| Tema | Confirmado en las fuentes oficiales | Por validar en LogLens |
|---|---|---|
| Destino | [Targets](https://github.com/anomalyco/blood/blob/v0.0.26/docs/targets.md#L19-L47) y [FFI](https://github.com/anomalyco/blood/blob/v0.0.26/docs/guide/ffi.md#L55-L62) admiten `wasm32-unknown-unknown` con `--emit cdylib`, memoria exportada, Clang con wasm32 y `wasm-ld`. SIMD128 está activo por defecto. | El artefacto de nuestro paquete carga sin imports, WASI, libc del anfitrión ni permisos externos. |
| Interoperabilidad | [Exportaciones](https://github.com/anomalyco/blood/blob/v0.0.26/docs/guide/ffi.md#L22-L30) y [host del benchmark](https://github.com/anomalyco/blood/blob/v0.0.26/bench/wasm/run.mjs#L241-L259) documentan slices como puntero y longitud, salida mutable separada y asignación explícita. No se retornan slices. | Una única función con tres slices y resultado i32 conserva la firma, escribe dentro del espacio cedido y permite reintentar. |
| Memoria | El [runtime](https://github.com/anomalyco/blood/blob/v0.0.26/compiler/llvm/runtime/wasm.blood) amplía memoria lineal en páginas de 64 KiB. El [host web oficial](https://github.com/anomalyco/blood/blob/v0.0.26/pkg/ui/web/js/window.js#L38-L74) trata una trampa como fallo de instancia. | Que las vistas se renueven, la memoria se reutilice en cargas repetidas y un fallo pueda recuperarse creando otra instancia. |
| Texto | La [guía de bytes](https://github.com/anomalyco/blood/blob/v0.0.26/docs/guide/bytes.md) describe strings UTF-8, validación con `std.bytes.validate_utf8` y copia validada con `std.text.from_utf8_slice`. Las vistas prestadas tienen vida limitada. | Igualdad exacta con tildes, caracteres japoneses y emoji, rechazo de secuencias malformadas y cortes en fronteras válidas. |
| CSV | [csv](https://github.com/anomalyco/blood/blob/v0.0.26/pkg/csv/README.md) es un paquete oficial independiente, en Blood y sin capacidades. `csv.Cursor`, `next_record` y `csv.OwnedRecord` permiten leer registros completos. El modo RFC admite comillas permisivas por defecto. | Usar las opciones estrictas, BOM y límites con el cursor en wasm32. El benchmark usa otra ruta de lectura, `csv.fold_all`. |
| JSONL | [std.json](https://github.com/anomalyco/blood/blob/v0.0.26/std/json.blood) ofrece decodificación tipada, DOM y framing. [decode_value_bytes](https://github.com/anomalyco/blood/blob/v0.0.26/std/json/dom.blood#L1036-L1057) acepta un límite de profundidad y exige un documento completo. | Procesar una línea por vez con el DOM acotado, errores recuperables y salida codificada con `std.json.encode`. El ejemplo oficial usa Framer y decodificación tipada. |
| Tiempo | [std.time](https://github.com/anomalyco/blood/blob/v0.0.26/std/time.blood#L596-L610) proporciona `parse_rfc3339` y [format_rfc3339](https://github.com/anomalyco/blood/blob/v0.0.26/std/time.blood#L992). | Que parseo, conversión UTC y formateo puro enlacen sin reloj del sistema y den el mismo resultado en nativo y WASM. |
| Web Worker | El [benchmark](https://github.com/anomalyco/blood/blob/v0.0.26/bench/wasm/README.md) ejecuta [CSV y NDJSON](https://github.com/anomalyco/blood/blob/v0.0.26/bench/wasm/blood/bench.blood) en Node y Bun. Blood documenta un hilo en WASM. [Vite](https://vite.dev/guide/features#web-workers) empaqueta Workers y [la plataforma web](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers) permite transferir ArrayBuffer. | No se ha encontrado garantía oficial específica de Blood para este Worker. Probarlo en Chromium, Firefox y WebKit. La arquitectura propuesta usa un Worker dedicado sin hilos WASM ni memoria compartida. |

## 3. Arquitectura mínima

**Decisión.** Una página, TypeScript estricto, DOM nativo, CSS y Vite. Un Worker dedicado de tipo módulo por archivo activo, una instancia WASM por Worker y un único paquete Blood. Ningún framework de interfaz, paquete de gráficos, router, plugin WASM ni servicio remoto. Playwright cubre integración y recorrido completo.

1. La página inicia el Worker y espera a que esté listo. Acepta un archivo desde el selector accesible o mediante arrastre. Comprueba cantidad y tamaño antes de leer. Transfiere los bytes como ArrayBuffer sin decodificarlos. No envía el nombre al motor.
2. El Worker resuelve el WASM local con la importación de URL de Vite (`?url`), obtiene los bytes, inspecciona el módulo y crea la instancia. Usa la forma estática recomendada por Vite para detectar el constructor de Worker y su URL relativa. Carga una vez al inicio de la sesión, nunca en función de datos del archivo.
3. El Worker conserva la entrada en una reserva de memoria lineal. Cada consulta vuelve a recorrerla en Blood. El motor valida, interpreta, normaliza, filtra, cuenta, agrupa, ordena y devuelve una vista acotada. No retiene vistas ni objetos entre llamadas. Esto evita handles persistentes, globales mutables y una segunda implementación del modelo en JS. El coste es repetir el análisis al aplicar filtros. Medirlo antes de optimizar.
4. TypeScript valida el contrato, presenta el resultado ya ordenado y genera Markdown a partir de esa misma vista. Puede decodificar el JSON del protocolo. Nunca interpreta una línea de log ni recalcula estadísticas. Los filtros se aplican con botón o Enter, sin recalcular por pulsación.
5. Al limpiar, cancelar o cambiar de archivo, invalidar la sesión, terminar el Worker y retirar las referencias a los datos, resultados y descargas. Crear otro Worker antes de aceptar una carga nueva. Sin persistencia ni promesas de borrado físico de la RAM.

**Privacidad por construcción.** Sin backend, base de datos, IA, autenticación, telemetría, CDN, tipografías externas, Service Worker, almacenamiento local, historial de consultas ni logs de depuración con contenido de usuario. No enviar datos por URL, red, consola o informes de error. Solo se descargan los recursos estáticos propios. Abrir un archivo no inicia solicitudes. Los informes se crean bajo acción explícita mediante Blob local y se revoca su URL tras descargar.

### Estructura propuesta

Carpeta raíz independiente `loglens/`. Crear cada archivo al necesitarlo. Mantener las pruebas de Blood junto al módulo probado. Conservar la ruta de fuentes que cree la plantilla de biblioteca.

| Ruta relativa | Responsabilidad |
|---|---|
| `engine/package.blood`, `engine/package.lock` | Paquete `loglens`, toolchain, dependencia oficial csv, capacidades vacías y un símbolo FFI permitido. |
| `engine/` · fuentes `lib.blood`, `model.blood`, `normalize.blood` | Límite ABI, modelos de entrada/salida y reglas comunes. |
| Mismo directorio de fuentes · `csv_input.blood`, `jsonl.blood`, `text.blood` | Un lector por formato. No ocultar los tres detrás de un sistema de plugins. |
| Mismo directorio · `analyze.blood`, `*_tests.blood` | Filtros, recuentos, grupos, tiempo y pruebas. Separar un módulo solo si ya tiene una responsabilidad propia. |
| `web/index.html`, `web/src/main.ts`, `web/src/styles.css` | Estados, controles, accesibilidad y presentación. |
| `web/src/engine.worker.ts`, `web/src/wasm.ts`, `web/src/protocol.ts` | Sesión, transporte binario, tipos y validación en tiempo de ejecución. |
| `web/src/generated/loglens.wasm` | Artefacto regenerable e ignorado por Git. Crear su directorio antes de compilar. |
| `web/src/markdown.ts` | Escapado y descarga, sin consultas ni cálculos. |
| `web/tests/fixtures/`, `web/tests/wasm.spec.ts`, `web/tests/flow.spec.ts` | Datos sintéticos, resultados esperados escritos a mano, ABI real y recorrido de usuario. Fuera de los archivos públicos. |
| `web/vite.config.ts`, `web/tsconfig.json`, `web/playwright.config.ts`, `web/package.json`, `web/package-lock.json` | Base, compilación, pruebas y versiones. `web/dist/` es la única salida para hosting futuro. |
| `README.md`, `docs/validation.md`, `LICENSE`, `.gitignore` | Uso, límites, resultados por fase, licencia y exclusión de cachés, artefactos y datos locales. |

## 4. Contrato v1

### Interfaz binaria propuesta

El símbolo público **`loglens_query`** es propio de LogLens. Nombre interno propuesto en Blood **`loglens.query`**. Será la raíz del build y el único símbolo de aplicación autorizado en el manifiesto. Decisión basada en el [manifiesto de ejemplo](https://github.com/anomalyco/blood/blob/v0.0.26/bench/wasm/blood/package.blood). Evitar exportaciones auxiliares que el enlazador pueda eliminar. Función no genérica, sin `fails` hacia el host. Resolver errores de dominio dentro de Blood.

| Posición en WASM | Parámetros de 32 bits, en orden | Propietario |
|---|---|---|
| 1 y 2 | Dirección y longitud del archivo, slice de bytes de solo lectura | Worker, toda la sesión |
| 3 y 4 | Dirección y longitud de la consulta JSON UTF-8, slice de solo lectura | Worker, una consulta |
| 5 y 6 | Dirección y capacidad del destino, slice mutable de bytes | Worker, una consulta |
| Retorno | i32 con la longitud exacta de la respuesta UTF-8, sin terminador | Blood calcula, Worker verifica |

- Exigir cero imports y comprobar `memory`, `blood_alloc`, `blood_free` y `loglens_query`. Si se exporta `__wasm_call_ctors`, invocarlo una vez al crear la instancia. No depender de un SDK JS de Blood.
- Reservar zonas disjuntas con `blood_alloc` pasando tamaño en bytes y alineación 16. Interpretar direcciones como u32, verificar cero, capacidad y extremo dentro de la memoria antes de leer o escribir. Para archivo vacío usar puntero y longitud cero. No pedir una reserva vacía. Renovar todas las vistas desde `memory.buffer` después de cada asignación o ejecución que pueda hacer crecer la memoria. Nunca conservar una vista JS para la llamada siguiente.
- Codificar la consulta con TextEncoder. Empezar con **64 KiB** de salida. Si el resultado es positivo y superior a la capacidad, Blood no escribe nada y comunica el tamaño necesario. Liberar el destino, reservar exactamente ese tamaño hasta **1 MiB** y repetir una sola vez con idéntica consulta. Si cambia el tamaño requerido o vuelve a faltar espacio, fallo de protocolo. Cero o negativo es fallo interno. Errores esperables se comunican como JSON válido, incluso si necesitan reintento.
- Copiar solo los bytes escritos, decodificar UTF-8 en modo estricto y comprobar esquema, versión, límites y sumas. Los enteros del JSON deben ser seguros en JS. Evitar i64 en la frontera. Los tiempos se transmiten como texto UTC.
- En ejecución normal o error recuperable, liberar cada reserva temporal exactamente una vez con `blood_free` y el tamaño reservado, no la longitud escrita. Al cerrar normalmente, liberar también la entrada si el Worker está disponible. Si hay trampa, puntero inválido, corrupción, agotamiento o cancelación forzada, desechar la instancia completa sin volver a entrar en ella. Terminar el Worker desde la página, ya que una llamada síncrona bloquea su cola.

### Mensajes y modelo lógico

**Página y Worker.** Cada mensaje incluye `version` igual a 1, `sessionId` y `requestId` enteros crecientes dentro de su ámbito. Inicio con `ready`. `open` transfiere bytes, formato y consulta inicial. `query` reutiliza la entrada. `result` o `error` contestan a la petición correspondiente. Una petición en vuelo como máximo. Iniciar un temporizador de 10 segundos en la página por cada análisis. Si vence, destruir la sesión y ofrecer reintento. Ignorar mensajes de otra sesión o petición. Deshabilitar exportación mientras haya cambios pendientes, un fallo o una carga en curso. El botón de cancelar sigue operativo.

| Objeto | Campos y reglas |
|---|---|
| Consulta enviada a Blood | `version`, `format` entre csv, jsonl y text, `level`, `service`, `contains`, `fromUtc`, `toUtc`. Todos presentes. Filtros ausentes como cadena vacía. Máximo 4 KiB de JSON y 256 bytes UTF-8 para búsqueda. |
| Evento interno | `line` física inicial desde 1, `time` opcional en nanosegundos de Blood, `level` canónico, `service` y `message` completos. Un evento se consume en el recorrido. No devolver el archivo ni una lista entera al DOM. |
| Resultado válido | `version`, `ok` verdadero, `format`, `accepted`, `rejected`, `matched`, `undated`, `levels`, `services`, `groups`, `groupCount`, `timeline`, `bucketMinutes`, `diagnostics`, `warningCount`. Colecciones vacías como listas. |
| Niveles y servicios | Pares `name` y `count`. Todos los niveles, incluidos ceros. Todos los servicios del archivo aceptado con recuento filtrado, incluidos ceros, para conservar las opciones del selector. |
| Grupo | `level`, `service`, `template`, `truncated`, `count`, `sampleLine`, `firstUtc` y `lastUtc`. Las fechas son nulas si no hay instantes válidos. |
| Cronología | `startUtc`, `clipped`, `count`, `warn`, `error` y `fatal`. El indicador `clipped` señala un borde temporal recortado. Solo intervalos con incidencias fechadas. |
| Diagnóstico | `code`, `line` y `byteOffset`. Posición física desde 1 y desplazamiento en bytes desde 0 en el archivo original. Usar nulo para posiciones desconocidas. Máximo 10 ejemplos en orden de lectura. Sin fragmentos de entrada. `warningCount` cuenta avisos de eventos aceptados. `rejected` cuenta registros omitidos. |
| Fallo de dominio | `version`, `ok` falso, `code`, línea y desplazamiento opcionales. Códigos mínimos `EMPTY`, `INVALID_UTF8`, `BAD_HEADER`, `BAD_CSV`, `NO_VALID_ROWS`, `BAD_QUERY`, `LIMIT`. Indicar qué límite se alcanzó. No devolver agregados parciales. |

El adaptador distingue errores de lectura, carga de WASM, ABI, memoria y tiempo agotado. La UI traduce los códigos a mensajes en español y ofrece corregir filtros o elegir archivo. Una consulta incorrecta conserva la sesión y la entrada. Una nueva carga descarta cualquier informe anterior.

## 5. Reglas funcionales y límites del MVP

**Decisiones de producto.** Un archivo a la vez, máximo **2 MiB** (2 097 152 bytes), **20 000 registros** de datos no vacíos, aceptados o rechazados, **64 KiB** por línea de texto o JSONL y por campo crudo CSV, **128 columnas** y **256 servicios** diferentes, incluido el desconocido. Servicio de hasta 128 bytes una vez recortado. Son límites iniciales de LogLens para acotar memoria y latencia. Validar tamaño en página y motor. Al superar un límite global, de línea, campo, servicio o columnas, devolver `LIMIT`. Nunca presentar un prefijo como si fuera el total.

### Importación

- Aceptar `.csv`, `.jsonl`, `.ndjson`, `.txt` y `.log` sin distinción de mayúsculas. Sugerir el formato por extensión. Permitir selección explícita para archivos desconocidos o mal etiquetados. No inferir por MIME ni cambiar a texto silenciosamente. Rechazar selección múltiple. No descomprimir ni leer directorios.
- Validar en Blood todos los bytes como UTF-8. Saltar un único BOM inicial. No sustituir caracteres inválidos. Admitir LF y CRLF, última línea sin salto y líneas vacías. Texto y JSONL ignoran líneas solo de espacios o tabuladores. CSV ignora registros de cero campos. Archivo sin datos, incluida una cabecera sola, produce `EMPTY`. Con datos pero sin registros válidos, `NO_VALID_ROWS`.
- **CSV.** Coma, cabecera obligatoria, comillas estrictas, dobles comillas escapadas y saltos dentro de campos. Usar un cursor sobre los mismos bytes inmutables, reutilizar OwnedRecord y copiar los valores que sobrevivan al siguiente registro. Recortar y convertir cabeceras a minúsculas ASCII. Falta de columna de mensaje, columnas repetidas o dos alias del mismo campo implican `BAD_HEADER`. Anchura distinta a la cabecera o mensaje vacío rechazan solo ese registro. Comillas mal cerradas, desnudas o con texto detrás implican `BAD_CSV` para todo el archivo. Convertir la posición de error de csv desde su base 1 y compensar el BOM una sola vez.
- **JSONL.** Un objeto completo por línea y profundidad máxima 16 según el decodificador. Leer claves exactas de primer nivel. Para claves repetidas gana la última aparición y para alias presentes gana el primero de la lista siguiente. Rechazar la línea si es JSON inválido, excede profundidad, contiene valores concatenados, es un array o carece de mensaje textual no vacío. Ignorar campos extra, sin aplanar objetos. Una línea rota no consume la siguiente.
- **Campos estructurados**, por prioridad. Mensaje `message`, `msg`, `line`. Fecha `timestamp`, `time`, `ts`. Nivel `level`, `severity`. Servicio `service`, `app`, `source`. Valores opcionales ausentes, nulos o vacíos equivalen a desconocidos. Tipos opcionales no textuales se ignoran con aviso. No convertir objetos a texto.
- **Texto plano.** Una línea por evento. Reconocer en orden un primer token con fecha RFC 3339, un nivel conocido solo o entre corchetes y un servicio entre corchetes después del nivel. Cada parte reconocida se separa por espacio o tabulador. Ejemplo sintético válido, `2026-01-01T10:00:00Z ERROR [api] Pedido 123`. Sin prefijo reconocido, conservar la línea recortada. Si no quedara mensaje, conservar la línea completa como mensaje sin metadatos. No deducir fechas locales, unir trazas multilínea ni buscar niveles dentro del mensaje.

### Normalización, filtros y agregados

1. Recortar espacios y tabuladores externos. Conservar mayúsculas del servicio y del mensaje. Servicio ausente toma el literal reservado `(sin servicio)`. Normalizar nivel en mayúsculas ASCII. Orden fijo TRACE, DEBUG, INFO, WARN, ERROR, FATAL, UNKNOWN. Convertir WARNING en WARN, ERR en ERROR y CRITICAL en FATAL. Los demás niveles van a UNKNOWN.
2. Admitir instantes RFC 3339 con zona explícita. Comparar en Blood, emitir UTC con Z. Fecha estructurada presente pero inválida produce aviso, evento sin fecha y ningún instante inventado. En texto libre, un token no reconocido sigue siendo mensaje. Sin zona o con hora local no se presupone la zona del equipo.
3. Aplicar todos los filtros con AND antes de agregar. Nivel y servicio coinciden exactamente. Búsqueda literal en el mensaje original recortado, sensible a mayúsculas y acentos. Sin regex. Rango UTC con inicio incluido y fin excluido. Admitir un solo extremo. Con algún extremo, excluir eventos sin fecha. Rango invertido, igual o inválido da `BAD_QUERY`. No convertir automáticamente el rango a la hora local.
4. Para agrupar, reducir secuencias de espacios, tabuladores y saltos a un espacio. Reemplazar solo tokens enteros de al menos tres dígitos ASCII por `<n>`. Conservar códigos cortos, puntuación, UUID y texto restante. La clave es la tupla de nivel, servicio y plantilla completa. No concatenar con un separador ambiguo. Recortar solo la vista previa a 240 bytes UTF-8 en frontera válida. Diferentes claves con el mismo prefijo siguen siendo grupos distintos.
5. Acumular totales por nivel y servicio. Para claves externas preferir ordenar y recorrer vectores con comparador explícito, evitando depender de tablas hash sin semilla o de entropía del host. Servicios por total descendente y nombre en orden de bytes UTF-8. Grupos por frecuencia descendente, luego orden fijo de nivel, servicio y plantilla por bytes. Mostrar los 20 primeros, `groupCount` total y la menor línea física de cada grupo. Las fechas de grupo son mínimos y máximos reales, aunque el archivo esté desordenado.
6. Incidencia significa WARN, ERROR o FATAL. Agrupar solo incidencias fechadas coincidentes en intervalos UTC alineados al epoch. Empezar en 1 minuto y duplicar la anchura hasta que el primer y último índice abarquen como máximo 120 intervalos. Usar división hacia menos infinito, también antes de 1970. Trabajar en minutos y con aritmética comprobada para evitar desbordar nanosegundos. Si el mínimo representable impide formatear el primer borde, usar el primer evento fechado de ese intervalo como etiqueta y marcar el recorte. Orden ascendente, sin rellenar huecos. Si no hay incidencias fechadas, lista vacía y anchura 1.
7. `accepted` y `rejected` describen el archivo completo. `matched` y `undated` describen los aceptados que pasan los filtros y el subconjunto sin fecha. La suma de niveles y la de servicios deben coincidir por separado con `matched`. La suma de la cronología debe coincidir con las incidencias filtradas con fecha. Los 20 grupos visibles pueden sumar menos que `matched`. Ninguna coincidencia es éxito con totales a cero.

### Informe Markdown

En español, nombre fijo `loglens.md`, UTF-8, fin de línea LF y orden determinista. Incluir formato, filtros aplicados, aceptados, descartes, avisos, coincidencias, eventos sin fecha, niveles, servicios, grupos visibles sobre total y cronología UTC con anchura. Señalar recortes y ausencia de resultados. No incluir nombre del fichero, archivo original ni líneas completas adicionales. Advertir que plantillas y filtros pueden contener texto sensible y que el informe requiere revisión antes de compartirse.

Usar texto plano en el DOM. En el informe, neutralizar HTML y sintaxis Markdown de campos externos, incluidas barras verticales, enlaces, imágenes, comillas invertidas y saltos. No evaluar HTML, abrir vínculos ni insertar imágenes. Probar contenido hostil tanto en vista como en el archivo descargado.

<a id="referencia"></a>

## 6. Caso de referencia compartido

Construir a mano el mismo conjunto sintético en los tres formatos. El símbolo «—» indica ausencia. En texto usar el prefijo definido arriba. Los números de esta tabla identifican eventos, no líneas físicas del CSV.

| Evento | Instante | Nivel | Servicio | Mensaje |
|---|---|---|---|---|
| A | 2026-01-01T10:00:00Z | INFO | api | Inicio |
| B | 2026-01-01T10:01:45Z | ERROR | api | Pedido 123 |
| C | 2026-01-01T11:01:05+01:00 | ERR | api | Pedido 456 |
| D | 2026-01-01T10:02:00Z | WARNING | cola | Reintento 東京 🚀 |
| E | — | ERROR | cola | Falló envío |
| F | — | — | — | Texto libre |

**Resultados de referencia obligatorios.** Seis aceptados, cero rechazados, seis coincidencias y dos sin fecha. INFO 1, WARN 1, ERROR 3, UNKNOWN 1. Servicios api 3, cola 2 y sin servicio 1. Cinco grupos. Primero `Pedido <n>` con dos eventos, primero cronológicamente C a las 10:01:05Z y último B a las 10:01:45Z. La línea de ejemplo corresponde a B. La cronología muestra dos ERROR a las 10:01 y un WARN a las 10:02. Ni A ni E entran en ella.

| Consulta | Resultado esperado |
|---|---|
| ERROR y api | B y C, un grupo, ningún evento sin fecha |
| Desde 10:01:00Z hasta 10:02:00Z del mismo día | C y B. D queda fuera por el límite superior |
| Contiene `456` | Solo C, una ocurrencia de la misma plantilla |
| Servicio cola | D y E, una incidencia fechada y un evento sin fecha |
| Contiene `東京` o, en otra prueba, `🚀` | Solo D en cada consulta |
| Contiene `pedido` | Cero, por sensibilidad a mayúsculas |
| Sin filtros tras limpiar la consulta | Vuelven los seis eventos |

No generar los resultados esperados con el propio motor. Comparar los tres formatos descontando solo `format` y posiciones físicas justificadas. Usar el mismo oráculo en pruebas de Blood, ABI y navegador.

## 7. Ejecución por fases

Cada fase depende de la anterior. Terminar sus pruebas antes de avanzar. En `docs/validation.md` registrar versión, comando, entorno, número de pruebas, resultado y cualquier desviación. Solo métricas y errores saneados. No confundir una prueba omitida con una aprobada. Las letras de P0 son pasos consecutivos de una sola prueba técnica.

<a id="p0"></a>

### P0a · Reproducción del entorno

- Verificar §8 en el Mac. Crear únicamente las dos carpetas del proyecto, la biblioteca Blood, un anfitrión Vite mínimo sin pantalla de producto y el arnés de Playwright. Fijar versiones, registrar firmas reales y resolver csv desde el tag. Retirar el ejemplo de saludo.
- Compilar una única exportación alcanzable con el contrato de §4. Comprobar el artefacto recién generado con WebAssembly.validate y examinar imports y exports antes de instanciarlo.
- **Pasa** si el build parte de fuentes y lockfiles, el módulo es válido, carece de imports y expone los cuatro elementos requeridos. **Bloquea** si depende de WASI, no hay linker compatible, falta una exportación obligatoria o no se puede reproducir la versión.

### P0b · Prueba diferencial de Blood y WASM

- Implementar únicamente una muestra vertical. Leer un registro CSV con coma, comillas dobles y emoji, un objeto JSONL equivalente con Unicode escapado y una línea de texto UTF-8. Devolver desde Blood el recuento, el contenido sintético exacto y una hora convertida de +01:00 a UTC. La respuesta experimental puede incluir el eco solo en el arnés. Retirarlo al introducir el contrato definitivo.
- Probar las mismas entradas con `blood test` y a través del adaptador WASM real. Incluir `áñ 東京 🚀`, cadena vacía, bytes UTF-8 truncados, JSON roto, comilla sin cerrar y dos llamadas consecutivas distintas. Confirmar que un fallo recuperable no contamina la siguiente consulta.
- Forzar una salida de 8 bytes con centinelas antes y después. Comprobar ausencia de escritura parcial y segundo intento exacto. Provocar crecimiento real mediante reservas mayores que la memoria libre y comprobar que se renuevan las vistas. Instrumentar solo en tests las reservas y liberaciones del host. Probar también el fallo de asignación simulado en el adaptador sin agotar el equipo.
- **Pasa** si todas las expectativas se cumplen, los centinelas siguen intactos, el buffer cambia al crecer y no hay reservas temporales pendientes. **Bloquea** cualquier trampa ante una entrada malformada normal, divergencia, lectura fuera de rango o pérdida de Unicode.

### P0c · Prueba decisiva en navegador

- Servir el build local en `/loglens/`. Desde Playwright iniciar el Worker real, comprobar que el análisis ocurre dentro de él y repetir la parte WASM de P0b en Chromium, Firefox y WebKit. Evitar exponer métodos de depuración en producción. Verificar la ruta de desarrollo al menos en Chromium.
- Tras 10 consultas de calentamiento, repetir 100 veces una muestra idéntica de 64 KiB en la misma instancia. Medir páginas de memoria lineal al final de cada llamada. Exigir que las últimas 20 no sigan creciendo y que los resultados sean idénticos. Repetir con tamaños alternos pequeños y grandes ya calentados. Una meseta no prueba por sí sola ausencia de fugas, por eso se exige también el balance de reservas.
- Cancelar una operación en curso, descartar su respuesta tardía y volver a abrir otro archivo. Comprobar que un fallo de carga del binario da un error visible en el arnés y permite reiniciar. Verificar que, tras `ready`, una importación y varias consultas no originan peticiones.
- **Decisión de avance.** Registrar PASA solo si P0a, P0b y P0c son reproducibles en los tres motores de navegador donde corresponda. Registrar BLOQUEADO ante cualquier prueba imprescindible fallida o no ejecutada. No construir la interfaz completa con respuestas simuladas.

### P1 · Modelo común y texto

- Sustituir el eco por la respuesta v1. Implementar validación de archivo y consulta, líneas, campos, nivel y fechas. Probar texto con el caso de §6, BOM, CRLF, espacios, última línea sin salto, solo nivel, prefijo desconocido, palabra ERROR en mitad del texto, archivo vacío y UTF-8 inválido.
- **Pasa** si los seis eventos internos y sus posiciones son correctos, no se pierden caracteres ni se inventan metadatos y los errores tienen código estable. Conservar las comprobaciones ABI de P0 independientes del eco.

### P2 · CSV

- Añadir lector estricto y mapeo común. Probar comas dentro de campos, doble comilla, salto dentro de mensaje, cabeceras barajadas, mayúsculas, alias ambiguos, columna final vacía, filas irregulares y un error tras un registro multilínea.
- **Pasa** si la muestra válida coincide con P1, el registro multilínea cuenta una vez y la línea posterior mantiene su número físico. Una fila de anchura incorrecta se descarta y permite continuar. Una comilla sin cerrar invalida el archivo sin resumen parcial.

### P3 · JSONL

- Decodificar cada línea en Blood. Probar claves repetidas, alias, campos anidados inocuos, par de sustitutos Unicode escapado, mensaje nulo, tipos incorrectos, fecha inválida, exceso de profundidad y una línea rota entre dos válidas.
- **Pasa** si los eventos válidos coinciden con §6, el caso intercalado acepta dos y rechaza uno, una fecha inválida conserva el mensaje con aviso y los casos sin registros utilizables se distinguen de un archivo vacío.

### P4 · Consultas y resumen

- **P4.1** Implementar filtros, recuentos y diagnósticos. Comprobar todas las consultas de §6, rango imposible, fechas sin zona, límite exacto y una unidad de exceso por cada máximo.
- **P4.2** Implementar plantillas y grupos. Probar 99 frente a 100, dígitos dentro de palabras, empates, 21 grupos, claves con separadores, prefijos idénticos de 240 bytes y emoji cruzando el corte.
- **P4.3** Implementar cronología. Probar instantes equivalentes en dos zonas, entrada desordenada, épocas negativas, 120 y 121 posiciones de minuto, intervalos vacíos y errores solo sin fecha.
- **Pasa** si coinciden recuentos, orden, fechas y sumas en Blood y WASM. Verificar estabilidad de dos consultas idénticas, quitar filtros y recuperar el resumen original. Volver a ejecutar los controles de memoria de P0 con el motor completo.

### P5 · Interfaz y exportación

- **P5.1** Implementar estados inicial, cargando, resultados, cero coincidencias y error recuperable. Mostrar antes de elegir archivo los formatos, límites y procesamiento local. Selector y arrastre comparten flujo. Incluir cancelar, limpiar y reemplazar.
- **P5.2** Componer resumen de cifras, filtros, niveles, servicios, grupos y cronología con tablas accesibles y barras CSS. Mostrar descartes y campos sin fecha. Respetar el tema del sistema y permitir alternar claro y oscuro durante la sesión. Etiquetas explícitas, foco visible, estado anunciado y niveles legibles sin depender del color.
- **P5.3** Añadir descarga Markdown. Comparar con archivo esperado completo, también filtrado. Ensayar texto que imita HTML, imágenes Markdown, tuberías y saltos. Verificar que ningún valor activo se interpreta como marcado.
- **Pasa** si se puede completar el flujo solo con teclado y mediante arrastre, en ambos temas, a 360 y 1280 píxeles sin desbordamiento horizontal de página. Carga A seguida de B, cancelación y limpieza no dejan datos ni descargas de A. No aparece una pantalla de error al filtrar a cero.

### P6 · Verificación final del paquete estático

- Ejecutar las tres importaciones, consultas de referencia, reinicio y descarga contra el build optimizado en los tres navegadores. Probar recarga directa de `/loglens/`, red lenta, WASM ausente, archivo múltiple, límites y sesión nueva tras un fallo.
- En contexto limpio de Playwright bloquear Service Workers y observar desde antes de navegar página y Workers. Admitir solo GET locales de rutas estáticas previstas, sin datos dinámicos. Bloquear y fallar ante intentos externos, POST, beacons o sockets. Introducir un marcador sintético único en archivo, nombre y filtro. Comprobar que no llega a solicitudes, URL de la página, consola, almacenamiento ni cookies. Tras `ready`, poner el contexto sin conexión y completar consulta y descarga. No exigir recarga sin conexión. Repetir sin bloqueo de red para detectar intentos ocultos con el observador activo.
- Medir tiempo desde transferencia hasta vista y desde aplicar filtros hasta vista, tamaño comprimido de JS, CSS y WASM por separado y pico observado de memoria lineal. Datos sintéticos de 1 MiB con 10 000 filas, 10 servicios y 100 plantillas, además de archivos en los límites con alta cardinalidad. En Chromium de escritorio, tras un calentamiento, objetivo de mediana de cinco ciclos inferior a 2 s para abrir y 1 s para consultar el primer conjunto. Son objetivos de diseño, no mediciones. Registrar desviaciones. Ninguna operación válida de las muestras límite debe agotar el temporizador de 10 s ni bloquear el botón de cancelar.
- **Pasa** si se repite desde dependencias bloqueadas, sin binario previo, con todos los tests verdes, privacidad verificada y recursos locales correctos. No distribuir el arnés, fixtures, rutas absolutas del equipo ni datos de prueba en `dist/`. Ejecutar el arnés de bajo nivel como entrada exclusiva de pruebas y verificar aparte el Worker empaquetado con la aplicación final.

<a id="comandos"></a>

## 8. Comandos y reproducibilidad

**Comprobación documental, no ejecución del proyecto.** Los verbos y opciones siguientes están en los enlaces indicados. Los nombres de paquete, raíz, rutas y puertos son adaptaciones explícitas para este proyecto. No existen aún scripts npm propios. Ejecutar cada comando por separado desde el directorio indicado. Si una herramienta pide elegir opciones, conservar TypeScript sin framework, instalación local y sin iniciar servidores públicos.

### Entorno del Mac

La inspección de solo lectura del 30 de diciembre detectó macOS 26.5.2 en Apple Silicon, Homebrew, Node 25.2.1, npm 11.21.2 y Apple Clang 21.0.0. No aparecieron `blood` ni `wasm-ld` en PATH. El Clang del sistema no listó wasm entre sus destinos. Verificar de nuevo al empezar, ya que otra sesión puede tener un PATH diferente.

- Elegir **Node 24 LTS** actualizado para este proyecto. El [entorno documentado de Playwright](https://playwright.dev/docs/intro#system-requirements) cubre las últimas versiones 22, 24 y 26. [Node 25](https://nodejs.org/en/about/previous-releases) ya está fuera de soporte. Usar el gestor de versiones disponible o un binario oficial aislado, sin sustituir el Node global. Registrar las versiones exactas de Node y npm.
- Si ya existe Blood compatible, comprobar `blood --version` en el directorio de trabajo. Si falta, usar el archivo oficial `blood-0.0.26-macos-arm64.tar.gz` de la [release](https://github.com/anomalyco/blood/releases/tag/v0.0.26), comprobarlo con `shasum -a 256 blood-0.0.26-macos-arm64.tar.gz` y comparar con `SHA256SUMS.txt`. SHA-256 publicado para ese archivo concreto, `d057a989731a975d68da322a5cee546b72dff5a0553ae9a7df0bf3cdbe2bf028`. Extraer solo tras verificar, en una carpeta privada nueva de herramientas, preservando juntos `blood` y `std-store`. Usar el PATH de la sesión. Evitar instaladores que apunten a HEAD y cambios de versión por defecto.
- Comprobar `clang --version`, `clang --print-targets` y `wasm-ld --version` con los binarios elegidos. Hace falta el destino wasm32 y el linker. La [guía de destinos](https://github.com/anomalyco/blood/blob/v0.0.26/docs/targets.md#L46) indica `brew install llvm lld` para macOS. Es una instalación de sistema de referencia, no una orden para modificar el Mac durante la planificación. En la implementación, preferir herramientas existentes o aisladas y seleccionar sus rutas mediante `BLOOD_CC` y `BLOOD_WASM_LD` solo en la sesión. Si se usa Homebrew, localizar con `brew --prefix llvm` y `brew --prefix lld`. El benchmark cita Clang 23, sin establecerlo como mínimo general. No dar por válido un Clang solo por su número de versión.
- No desactivar controles de integridad ni cambiar perfiles del shell. Si faltan herramientas, agotar las opciones aisladas permitidas antes de declarar el bloqueo. La descarga de herramientas y paquetes durante la preparación es independiente del procesamiento local en la aplicación terminada.

### Preparación única

| Directorio | Comando documentado o adaptado | Comprobación |
|---|---|---|
| Raíz de LogLens | `blood new engine --name loglens --lib` | Solo si no existe el paquete. La [CLI](https://github.com/anomalyco/blood/blob/v0.0.26/compiler/drive/cli_parse.blood) y la [plantilla](https://github.com/anomalyco/blood/blob/v0.0.26/compiler/drive/cli/new.blood) admiten biblioteca sin main. |
| `engine/` | `blood toolchain use 0.0.26` y después `blood --version` | Fijar en el manifiesto local. Verificar que ninguna variable de entorno fuerce otra versión. Si la instalación aislada no admite esta orden, declarar manualmente el campo toolchain del paquete con 0.0.26 y comprobarlo. |
| `engine/` | `blood guide ffi`, `blood guide bytes`, `blood guide packages`, `blood guide testing` | Revisar ABI y reglas antes de implementar. Si el binario no incluye las guías, usar las fuentes enlazadas del tag. |
| `engine/` | `blood pkg search csv`, `blood pkg add csv --dry-run`, `blood pkg add csv`, `blood pkg lock` | Confirmar que csv proviene de la fuente oficial .Blood del tag, sin capacidades adicionales. Conservar package.lock. |
| `engine/` | `blood map --sig 'csv.*'`, `blood map --sig 'std.json.*'`, `blood map --sig 'std.bytes.*'`, `blood show --docs std.time.parse_rfc3339` | Confirmar los nombres antes de escribir llamadas o utilidades equivalentes. |
| Raíz de LogLens | `npm create vite@latest web -- --template vanilla-ts` | Solo para crear la carpeta vacía inicial, según la [guía de Vite](https://vite.dev/guide/). Registrar la versión elegida. No volver a generar el proyecto. |
| `web/` | `npm install` y `npm install -D -E @playwright/test` | Conservar package-lock.json y las versiones resueltas. Ver [npm install](https://docs.npmjs.com/cli/v11/commands/npm-install/) y [Playwright](https://playwright.dev/docs/intro). |
| `web/` | `npx playwright install` | Usar la CLI instalada en el proyecto y sus [navegadores compatibles](https://playwright.dev/docs/browsers). Definir los proyectos chromium, firefox y webkit en la configuración de pruebas. |

### Reconstrucción y ejecución local

En una copia limpia ya preparada con ambos manifiestos y lockfiles, restaurar con `blood pkg fetch` en `engine/` y `npm ci` en `web/`. Instalar los navegadores correspondientes si faltan. Las [dependencias de Blood](https://github.com/anomalyco/blood/blob/v0.0.26/docs/guide/packages.md#L48-L82) deben seguir fijadas al tag y [npm ci](https://docs.npmjs.com/cli/v11/commands/npm-ci/) debe aceptar el lockfile sin actualizarlo.

| Orden | Directorio | Comando | Qué demuestra |
|---|---|---|---|
| 1 | `engine/` | `blood test` | Ejecuta los tests alcanzados. Exigir al menos uno y revisar el recuento. |
| 2 | `engine/` | `blood test --engine native` | Contraste nativo según la [guía de pruebas](https://github.com/anomalyco/blood/blob/v0.0.26/docs/guide/testing.md). No sustituye el ensayo WASM. |
| 3 | `engine/` | `blood check` y luego `blood lint` | Validar también lo que las pruebas no alcanzan. |
| 4 | `engine/` | `blood build loglens.query --target wasm32-unknown-unknown --emit cdylib -o ../web/src/generated/loglens.wasm` | Build propuesto con la raíz de §4 y el directorio de salida previamente creado. Ver [FFI](https://github.com/anomalyco/blood/blob/v0.0.26/docs/guide/ffi.md#L46-L62) y [precedente oficial](https://github.com/anomalyco/blood/blob/v0.0.26/bench/wasm/README.md#reproduce). El benchmark usa el alias --cdylib. No combinar las dos formas. |
| 5 | `web/` | `npx tsc --noEmit` | [Comprobación TypeScript](https://www.typescriptlang.org/docs/handbook/compiler-options.html) estricta. Incluir el adaptador y el Worker. |
| 6 | `web/` | `npx vite --host 127.0.0.1 --port 5173 --strictPort` | Desarrollo en `http://127.0.0.1:5173/loglens/`. Recompilar Blood manualmente tras cada cambio de motor. |
| 7 | `web/` | `npx vite build --base=/loglens/` | [Build estático](https://vite.dev/guide/build#public-base-path) con la misma base configurada para desarrollo. No reutilizar un binario anterior si el paso 4 falla. |
| 8 | `web/` | `npx vite preview --host 127.0.0.1 --port 4173 --strictPort` | [Previsualización local](https://vite.dev/guide/cli), nunca servidor de producción. Mantener activa durante las pruebas del build. |
| 9 | `web/` en otra terminal | `npx playwright test tests/wasm.spec.ts --project=chromium` y después `npx playwright test` | [CLI de pruebas](https://playwright.dev/docs/test-cli). Configurar baseURL `http://127.0.0.1:4173/loglens/` y usar rutas relativas. La segunda orden recorre los tres proyectos y todas las pruebas existentes. |

El paso 6 es para desarrollo. En una verificación limpia ejecutar 1 a 5 y 7 a 9. Detener al acabar los servidores iniciados por el agente. Si hay conflicto de puerto, elegir otro libre y actualizar la URL de la prueba en esa sesión. No cerrar procesos ajenos.

**Hosting futuro.** Configurar `base` como `/loglens/` en Vite, mantener WASM como [recurso separado](https://vite.dev/guide/assets#explicit-inline-handling) y comprobar el nombre resuelto en el build. Copiar en el futuro solo el contenido de `web/dist/` bajo esa ruta. Servir WASM con `application/wasm`, JavaScript con MIME válido, sin reescritura a HTML de los assets ausentes. Verificar que la página anfitriona no inyecte analítica ni un Service Worker que intercepte archivos. Si existe CSP, comprobar cómo se sirve también al Worker y revisar [la directiva específica de WASM](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src). No relajar globalmente la política del dominio. No probar contra el sitio real ni modificarlo.

<a id="bloqueos"></a>

## 9. Riesgos, alternativas y condiciones de parada

| Evidencia del problema | Siguiente acción permitida, manteniendo Blood |
|---|---|
| Versión o firma distinta | Reconfirmar versión efectiva, std-store, lockfile y firmas locales. Corregir la invocación del tag fijado. No migrar a dev ni actualizar automáticamente. |
| Falta la exportación o aparece WASI | Revisar raíz alcanzable, símbolo FFI, target y capacidades. Usar el paquete `loglens` como raíz de cdylib si la raíz por función no se conserva. Aislar la dependencia que importa servicios y sustituirla por su ruta pura. No aceptar imports sin resolver. |
| SIMD impide cargar | Repetir el build con `BLOOD_CPU=-mno-simd128` solo en esa invocación, según FFI. Si resuelve el problema, elegir un único binario compatible y repetir todas las pruebas. |
| El Worker no encuentra WASM | Verificar respuesta, MIME, base, resolución de URL y binario emitido. Como alternativa, resolver la URL estática en la página y enviarla al Worker durante el arranque. Mantener la ejecución en el Worker. |
| Cursor CSV o DOM JSON no funcionan en WASM | Probar `csv.fold_all` con decodificación de campos escapados o `std.json.decode_bytes` por línea con campos tipados. Exigir paridad con el contrato, incluidos alias, errores y profundidad. Si una alternativa pierde semántica y no hay otra ruta oficial viable, detener esa fase. No reescribir un parser general. |
| Memoria creciente o latencia excesiva | Medir por separado parseo, agrupación, serialización y copias. Reutilizar buffers, evitar copias de mensajes y liberar temporales por consulta. Si procede, crear una instancia nueva por consulta reutilizando el módulo compilado y los bytes en el Worker. Repetir P0 y las pruebas de carga. No introducir cachés, estado inseguro o streaming sin evidencia y revisión del alcance. |
| Trampa o entrada hostil | Descartar el Worker, mostrar error controlado y reducir el caso a datos sintéticos mínimos. Añadir una regresión. No capturar la trampa para presentar resultados parciales ni ocultar un fallo con una versión en TS. |

**Detener la implementación** si, tras aplicar la alternativa pertinente y repetir el caso mínimo, persiste un bloqueo de P0, falta una herramienta esencial que no puede obtenerse en el entorno autorizado, se requiere modificar otro proyecto, hay divergencias de integridad, se supera el límite duro de tiempo de las muestras válidas, se filtran datos o el siguiente paso exige sacar lógica del motor de Blood. Si el bloqueo es solo de una comprobación, completar antes las verificaciones independientes de la fase. Nunca marcar PASA por inferencia.

Al detenerse, dejar **BLOQUEADO** con fase, versiones, prueba mínima sintética, comando exacto, resultado esperado y observado, intentos realizados y requisito concreto para reanudar. No continuar con fases dependientes. Si se alcanza el final, entregar el estado real sin desplegar.

<a id="cierre"></a>

## 10. Definition of Done

- [ ] P0 documentada con evidencia de imports, exports, UTF-8, memoria, recuperación y Worker de producción en Chromium, Firefox y WebKit.
- [ ] Motor completo en Blood. Los tres lectores superan §6 y sus casos límite. Ningún procesamiento de logs delegado a TypeScript, IA o servicios externos.
- [ ] Aplicación responsive en español, ambos temas, teclado y arrastre, filtros combinables, resumen, servicios, grupos, cronología UTC y descarga Markdown fiel a la vista.
- [ ] Errores recuperables y límites visibles. Sin informes parciales engañosos, resultados obsoletos, contenido activo ni transmisión o persistencia de datos. Pruebas de red y sin conexión superadas.
- [ ] Pruebas de motor, ABI y E2E verificadas desde instalación limpia. Registrar desviaciones de los objetivos de rendimiento y tamaño. Ningún bloqueo duro abierto.
- [ ] Único paquete estático reproducible bajo `/loglens/`. Recursos correctos al recargar. Ningún cambio en airanschez.com.
- [ ] README con instalación, comandos realmente ejecutados, formatos, ejemplos artificiales, límites, privacidad, riesgos de los informes y estado pre-alpha de Blood. Lockfiles y fuentes listos para revisión. Elegir MIT como licencia propuesta si el proyecto nuevo carece de otra, conservar avisos de terceros aplicables y señalar la elección para revisión del titular antes de publicar. No inventar titularidad.
- [ ] Informe final del agente con alcance conseguido, pruebas y cifras reales, limitaciones restantes, ruta local y confirmación de que no publicó nada.

**Fuera de alcance** — varios archivos simultáneos, ingesta continua, formatos propietarios, búsqueda regex, correlación distribuida, paneles configurables, edición de logs, exportaciones adicionales, sincronización, almacenamiento persistente, PWA y automatización del despliegue.
