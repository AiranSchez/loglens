# LogLens · 0.10.0

**Encuentra las incidencias sin perderte entre miles de líneas de logs.**

[Abrir LogLens en airanschez.com](https://www.airanschez.com/loglens/)

LogLens es un analizador local de logs en español, inglés y japonés. El motor
[Blood](https://github.com/anomalyco/blood) 0.0.26, compilado a WebAssembly,
procesa los datos en un Worker; TypeScript valida el resultado y presenta
las gráficas, la cronología y los informes.

![LogLens analizando la demo sintética en modo Pulse oscuro](docs/loglens-preview.png)

- **Investiga:** radar de incidencias, patrones repetidos, operaciones vinculadas y acceso al registro original.
- **Importa:** CSV, JSONL, NDJSON y texto, hasta 100 MiB o 500.000 registros.
- **Comparte:** PNG, Markdown o HTML, con contexto sensible desactivado por defecto en el informe compartible.
- **Prueba:** demo de 55.000 registros sintéticos, generada en tu navegador.

Sin cuentas, backend, servicios de IA ni envío de los archivos a servidores. Las
preferencias de idioma, tema y paleta se guardan localmente. Los archivos y
resultados se mantienen en memoria hasta limpiarlos o cerrar la página.

## Ejecutar en local

Se necesita Blood **0.0.26** con su `std-store`, Clang con destino wasm32,
`wasm-ld` y Node **24 LTS**. Blood sigue en **pre-alpha**: no lo sustituyas
por otra versión sin validar el motor y la ABI. En el Mac usado para validar,
desde la raíz de LogLens:

```sh
export PATH="$PWD/.tools/blood-0.0.26:$HOME/.nvm/versions/node/v24.20.0/bin:$PATH"
export BLOOD_CC=/opt/homebrew/opt/llvm/bin/clang
export BLOOD_WASM_LD=/opt/homebrew/opt/lld/bin/wasm-ld
mkdir -p web/src/generated

(cd engine && blood pkg fetch && \
  blood build loglens.query --target wasm32-unknown-unknown --emit cdylib \
    -o ../web/src/generated/loglens.wasm)

cd web
npm ci
npm run build
npm run preview
```

Abre [http://127.0.0.1:4173/loglens/](http://127.0.0.1:4173/loglens/).
La mesa de análisis muestra primero las gráficas; el resumen y los accesos a incidencias, cronología, estadísticas y originales siguen disponibles, con navegación lateral en pantallas amplias y apilada en móviles. Estadísticas presenta distribuciones por niveles y servicios, errores y advertencias y patrones repetidos. Originales ofrece una lista paginada con detalle en línea y copia explícita del registro original. Cambiar entre vistas no reanaliza el archivo; investigar un patrón abre sus registros. Pulsa **Probar demo** para explorar un fichero sintético generado en el navegador (55.000 registros, seis horas de actividad de nueve servicios ficticios, picos de incidencias y recuperaciones). El selector ES/EN/日本語 cambia la interfaz y las descargas sin descartar el archivo ni volver a analizarlo. Se guardan únicamente las preferencias de idioma, paleta y modo de color; nunca los logs.

Para desarrollo, `npm run dev` usa el puerto 5173. Si cambias el motor,
vuelve a compilar el WASM antes de ejecutar o empaquetar la web.

## Formatos y límites

- **CSV**: cabecera y coma como separador. Admite campos entre comillas,
  comillas dobles escapadas y saltos dentro de campos.
- **JSONL / NDJSON**: un objeto JSON por línea. La profundidad máxima es 16.
- **TXT / LOG**: una línea por evento. Puedes anteponer fecha RFC 3339,
  nivel y servicio entre corchetes; si no hay prefijo, se usa el texto.

En CSV y JSONL, las claves reconocidas incluyen `message/msg/line`,
`timestamp/time/ts`, `level/severity` y `service/app/source`.
La importación por extensión admite también logs rotados (p. ej. `access.log.1`)
y `.out` / `.err`. En TXT/LOG, los objetos JSON completos con mensaje
reconocido se interpretan por línea; las líneas desconocidas siguen disponibles.

### Formatos validados

| Ecosistema | Soporte |
| --- | --- |
| Grafana / .NET | CSV y TXT exportados por Grafana, logfmt y JSON incrustado, plantillas .NET |
| Nginx | [Access common/combined](https://nginx.org/en/docs/http/ngx_http_log_module.html) con fecha y offset; [error log](https://nginx.org/en/docs/ngx_core_module.html) con nivel explícito |
| Java | [Spring Boot console](https://docs.spring.io/spring-boot/reference/features/logging.html) y [Log4j PatternLayout](https://logging.apache.org/log4j/2.x/manual/installation.html) con fecha, thread, nivel, logger y mensaje; aliases JSON de uso común |
| Node.js | [Pino](https://getpino.io/) con forma estándar `msg`, `time` entero en ms y `level` numérico (10–60); JSONL textual tipo Winston |
| Kubernetes / Docker | [CRI](https://kubernetes.io/docs/concepts/cluster-administration/logging/) con timestamp, stream y bandera F/P; salida con timestamp de `kubectl logs` y JSON de contenedor |

Para practicar, abre los ficheros ficticios de [examples/](examples/).

**Semántica conservadora:** en access logs, los niveles se infieren del código HTTP (1xx–3xx INFO, 4xx WARN, 5xx ERROR) y se etiquetan como clasificación inferida en la interfaz e informe; no son niveles de aplicación. Las fechas locales sin offset quedan sin fecha en UTC. `stderr` no equivale a ERROR, y los fragmentos CRI se conservan individualmente como UNKNOWN, incluyendo el fragmento de cierre. No se reensamblan todavía stack traces ni líneas parciales. Los formatos personalizados pueden necesitar adaptación; no se promete compatibilidad con todos los formatos de cada ecosistema.

La fecha y los demás metadatos son opcionales. Ejemplos artificiales:

```text
2026-01-01T11:01:05+01:00 ERROR [api] Pedido 456
INFO [cola] Reintento 東京 🚀
```

```csv
timestamp,level,service,message
2026-01-01T10:01:05Z,ERROR,api,"Aviso, ""ejemplo"" 🚀"
```

```jsonl
{"timestamp":"2026-01-01T10:01:05Z","level":"ERROR","service":"api","message":"Aviso sintético"}
```

Un archivo UTF-8 de hasta **100 MiB**, **500 000 registros** no vacíos,
**64 KiB** por línea o campo CSV, **128 columnas**, y **256 servicios** con
hasta **128 bytes** por nombre. La búsqueda es literal y distingue mayúsculas
y acentos (hasta 256 bytes UTF-8). Las fechas se muestran en UTC; al filtrar
por rango, el inicio se incluye y el final no. Los eventos sin fecha no
coinciden con un rango temporal.

## Explorar incidencias

Los grupos conservan los números y códigos de error por defecto; cuando el log estructurado declara explícitamente una plantilla .NET, usan esa plantilla con discriminadores de error, resultado y contexto. El diagnóstico muestra recuentos de errores y advertencias, periodo observado, registros y repeticiones. La cronología usa TanStack Charts 1.7.2 (SVG, sin framework) para representar todos los registros fechados y, en una escala separada con el mismo eje UTC, errores y advertencias por intervalo. Los colores apilados distinguen otros niveles, WARN y ERROR/FATAL; seleccionar una barra investiga ese intervalo sin perder los filtros anteriores. La tabla exacta ofrece el mismo acceso mediante botones. Se muestran hasta 50 grupos por nivel de incidencia (FATAL, ERROR y WARN); se indica el total si hay más. El explorador y las tablas detalladas se abren bajo petición. Las repeticiones son registros adicionales dentro de un mismo grupo (nivel, servicio y mensaje o plantilla), no duplicados exactos del archivo. Los recuentos son de registros, no operaciones únicas, y los registros sin nivel reconocido no prueban ausencia de incidencias. Pulsa Ver registros en un grupo para examinar sus eventos, navega páginas de hasta 20 registros o selecciona Detalle para ver el mensaje y el registro original (hasta 32 KiB de datos crudos). Los filtros de la página principal se aplican antes de agrupar, mientras que la selección de grupo solo acota el explorador. El resumen Markdown sigue representando los filtros globales.

## Privacidad y descarga

El sitio solo solicita sus propios recursos estáticos al iniciar el motor de
una sesión. No envía datos del archivo ni del filtro a servicios externos,
no usa telemetría ni guarda logs en el almacenamiento persistente del navegador (solo preferencias de apariencia e idioma). Limpiar,
cancelar o elegir otro archivo descarta la sesión anterior; no se promete
borrado físico de la memoria.

El informe `loglens.md` es una descarga local solicitada explícitamente.
Puede incluir texto sensible en filtros y plantillas; revísalo antes de
compartirlo. LogLens no elimina ni modifica el archivo original.

## Validar

Desde la raíz, con el entorno anterior:

```sh
(cd engine && blood test && blood test --engine native && blood check && blood lint)
(cd engine/tests/p0 && blood pkg fetch && blood test && blood test --engine native && \
  blood build loglens.query --target wasm32-unknown-unknown --emit cdylib \
    -o ../../../web/src/generated/probe.wasm)

cd web
npx playwright install chromium firefox webkit
npm run build
npm run build:probe
npm test
```

Consulta [docs/validation.md](docs/validation.md) para resultados, entorno y
desviaciones. Los datos sintéticos y el arnés de pruebas se ejecutan aparte
y no forman parte de `web/dist/`.

Si se aloja en el futuro, servir **solo** el contenido de `web/dist/` en
`/loglens/`, con `application/wasm` para el binario y sin reescribir los
assets ausentes a HTML. El preview es solo para validación local. No se ha
desplegado ni modificado el sitio personal.

**Licencia:** [MIT](LICENSE), Copyright (c) 2026 Airán Sánchez.
El compilador, el runtime y las dependencias
conservan sus propios avisos y condiciones. Consulta los [avisos de Blood](web/public/legal/blood/THIRD-PARTY-NOTICES.md)
y los [avisos de las dependencias del frontend](web/public/legal/NOTICE.txt).

## Cronología operativa (0.3)

El panel «Qué ha pasado» separa rutinas probables de otros registros, sin borrarlos.
Solo se pliegan patrones de nivel INFO/DEBUG/TRACE, con al menos 12 eventos
fechados durante al menos cinco minutos, y una cadencia sin huecos grandes.
Para mensajes de inicio/fin de endpoint se exige el mismo servicio, endpoint
e identificador de traza, un único inicio y fin y tiempos dentro del margen
(1 s absoluto, y máximo 4 veces la mediana o 250 ms). Para señales como
heartbeat, polling o snapshots se exige contenido estable. Patrones con
señales de fallo, cambios, parejas incompletas o cadencia irregular se
mantienen visibles para revisión. No es una clasificación de causa raíz.

Los eventos con nombre estructurado y los WARN/ERROR/FATAL se priorizan,
y se correlacionan cuando comparten un identificador de solicitud, operación,
correlación, transacción, comando o traza reconocido. No se presume que una
coincidencia sea una operación única. Los demás registros se pueden abrir
en la misma cronología o en el explorador original, y no se envía nada fuera
del navegador. Las reglas no dependen del dominio de una aplicación.

La cronología presenta filas compactas por fecha y hora UTC, gravedad máxima, duración observada y número de logs. Pulsa en un evento para desplegar sus pasos; el detalle y el registro original se consultan en la propia cronología. Los grupos correlacionados pueden abrirse completos en el explorador paginado. Las gráficas y estadísticas siguen disponibles como análisis secundario.

Al encontrar advertencias o errores, la cronología abre por defecto la vista de incidencias. Cada grupo conserva sus registros correlacionados y se ordena por la primera incidencia observada. La vista de actividad completa permite recuperar los demás grupos con paginación y las rutinas plegadas permanecen accesibles. El recuento de repeticiones no implica que las operaciones normales sean ruido.

El encabezado de resultados muestra el tamaño exacto del fichero en bytes (con unidad legible) y el tiempo de ejecución del motor Blood en WASM para el análisis inicial. El cronómetro suma las llamadas a loglens_query, incluido un eventual reintento por tamaño del búfer de salida; excluye lectura del fichero, transferencia, validación de resultados y renderizado. Conserva la medida inicial al filtrar y muestra por separado la última consulta.

## Investigación (0.4)

- Abre la gráfica de actividad y pulsa una barra o pico para seleccionar exactamente el intervalo UTC, con límite final exclusivo. Cada evento fechado permite investigar el minuto anterior y posterior en todos los servicios y niveles. Se puede volver a la selección previa.
- Los picos de volumen requieren al menos cinco intervalos con actividad y un recuento de al menos tres veces su mediana, con cinco registros adicionales. Las duraciones atípicas requieren al menos cinco grupos correlacionados comparables por servicio y patrones inicial/final, una duración observada de tres veces la mediana y un segundo adicional. Son señales para revisar, no diagnósticos ni tiempos SLA.
- Los pasos con identificador de traza permiten abrir los registros de esa traza en el explorador, incluso si tienen otros identificadores de solicitud o servicio, dentro de los filtros aplicados.
- Además del CSV Date/Time/Line se admite la exportación Grafana con labels/Time/Line/tsNs y el TXT con prefijo servicio/nivel. Se usa tsNs como UTC exacto y se recupera el nivel interior si el envoltorio es UNKNOWN.

## Correlación y recuperación (0.7)

La cronología distingue los grupos vinculados por un identificador explícito,
los registros cuyo ID no tiene pareja y las incidencias sin ID. Muestra las
fuentes, el periodo observado, los niveles y los registros que justifican cada
grupo. No vincula registros solo por proximidad temporal. Los identificadores
de distintos tipos se mantienen separados, excepto OperationId y GuidCode
cuando contienen el mismo UUID completo.

Una recuperación se señala únicamente si el grupo contiene evidencia explícita
de éxito o recuperación posterior a su última advertencia o error, con fecha
conocida. No prueba una causa raíz ni que el sistema entero se haya recuperado.
Los recuentos se refieren a la selección actual; los originales siguen
accesibles. Prueba [interleaved-incidents.jsonl](examples/interleaved-incidents.jsonl):
dos operaciones intercaladas, una recuperación registrada y un error sin ID.

## Rendimiento (0.8)

El motor admite hasta 100 MiB y 500 000 registros no vacíos (ambos límites
se aplican). Mantiene una sola colección de registros: las clasificaciones
usan índices compactos y las rutinas se marcan sin duplicar sus mensajes.
El informe y el acceso a los originales conservan la misma semántica.

Durante la lectura se muestra el porcentaje real de bytes leídos. Mientras
Blood ejecuta el análisis síncrono en el Worker, se indican sus fases sin
inventar un porcentaje; puedes cancelar la lectura o terminar el Worker en
cualquier momento. Una consulta tiene un máximo de 60 segundos. Los ficheros
grandes necesitan más memoria y pueden no caber en dispositivos móviles.
El encabezado muestra registros procesados por segundo (aceptados y
descartados / tiempo inicial de ejecución WASM), conservando el valor al
filtrar. El tiempo no incluye la lectura ni el renderizado.

Para medir el motor en el mismo equipo, desde `web/`, con el WASM compilado:

```sh
node scripts/benchmark.mjs 8 80000 text
node scripts/benchmark.mjs 10 100000 text
node scripts/benchmark.mjs 50 500000 text
node scripts/benchmark.mjs 100 500000 text src/generated/loglens.wasm dense
node scripts/benchmark.mjs 100 500000 csv src/generated/loglens.wasm dense
node scripts/benchmark.mjs 100 500000 jsonl src/generated/loglens.wasm dense
```

La prueba de navegador usa 100 MiB en Chromium y 10 MiB en Firefox/WebKit;
para comprobar el máximo en los tres, ejecuta
`LOGLENS_BENCH_MAX=1 npm test -- --grep 'V0.8: ficheros grandes' --workers=1`.
Las muestras de rendimiento son sintéticas y no se guardan en el repositorio.

## Diagnóstico e informe compartible (0.9)

La cronología comienza con los patrones prioritarios: FATAL antes que ERROR
y WARN, y dentro de cada gravedad por frecuencia. Cada patrón abre sus
registros originales. El intervalo prioritario se ordena por el número de
ERROR/FATAL y después WARN; puedes acotar la investigación a ese periodo.
Blood calcula los recuentos exactos de FATAL, ERROR y WARN por servicio en
toda la selección, incluidos registros sin fecha. La distribución indica
señales para revisar, no una causa raíz ni una medición de disponibilidad.

El botón **Informe compartible** abre una vista previa del resumen que puedes
copiar como texto o descargar como HTML autónomo e imprimible. Por defecto,
solo incluye cifras agregadas: no exporta mensajes, IDs, nombres de
servicios, nombres de fichero, valores de filtros ni fechas exactas. Estas
cifras también pueden ser confidenciales. Si marcas **Incluir contexto**,
se añaden nombres de fuentes, plantillas prioritarias y periodos; pueden
contener información sensible. Revisa la vista previa antes de compartir.
La opción se desmarca al volver a abrir. El informe HTML no incorpora
JavaScript ni recursos externos. La descarga Markdown detallada sigue
disponible y no cambia su formato.

Desde el informe compartible también puedes **Descargar imagen** (PNG).
La vista previa y el archivo usan el mismo lienzo de 1 520 px de ancho y
altura adaptable al contenido. Se renderiza con Canvas 2D local, sin
servicios, fuentes remotas ni capturas del navegador. Mantiene la selección
de contexto y las mismas garantías del resumen textual; los datos externos
solo se dibujan como texto. El informe como texto y HTML sigue disponible.

La imagen usa el diseño **Pulse**: fondo oscuro, distribución proporcional
por niveles (otros, WARN y ERROR/FATAL), barra de rutina probable,
intervalo prioritario y patrones. Las gráficas se basan en los recuentos
exactos de la selección, también cuando no hay coincidencias. La demo
se identifica explícitamente como datos ficticios. El modo agregado sigue
sin exportar nombres, tiempos, identificadores ni mensajes originales.

## Diagnóstico compacto (0.9.3–0.9.4)

Tras leer un fichero, la vista inicial **Incidencias** muestra cinco patrones
de mayor prioridad, agrupados por nivel, servicio y plantilla exacta del motor
Blood. Cada fila presenta el número de registros y su primera y última fecha
observada, con un acceso a los originales. **Mostrar más patrones** añade
cinco filas sin reanalizar; el informe indica cuántos patrones hay en total
y cuando se aplica el límite de 50 por nivel. Un patrón no equivale a una
incidencia física ni implica que haya permanecido activa entre sus fechas.

La cronología de operaciones vinculadas, gráficas, estadísticas y originales
son pestañas independientes, no secciones apiladas. Las gráficas se montan
cuando se abren. Los filtros rápidos por nivel exacto y servicio conservan
las demás condiciones; las gráficas permiten acotar intervalos y recuperar
la selección y vista anteriores. **Quitar filtros** restablece la selección
completa. La rutina y los diagnósticos secundarios se despliegan bajo demanda.

## Interfaz Pulse (0.9.5)

El área de trabajo utiliza una barra lateral en escritorio y navegación
adaptada a móviles. La cabecera, el resumen y los controles visuales adoptan
la identidad Pulse en claro y oscuro; la distribución por niveles muestra
proporciones reales de la selección. La importación y los filtros avanzados
mantienen los mismos controles, con los límites y explicaciones secundarios
plegables. El motor, formatos, informes y flujo de investigación conservan
su comportamiento.

## Interfaz 0.9.6

- Las gráficas son la vista inicial al importar un archivo: volumen, niveles de incidencia y acceso a los registros.
- Cronología con eventos desplegables y movimiento breve que respeta `prefers-reduced-motion`.
- Paletas Pulse, Ocean, Ember e Iris, modo claro/oscuro e idiomas español, inglés y japonés. Se guardan únicamente estas preferencias en el navegador; los registros siguen siendo locales.

## Radar 0.9.7

El radar representa los intervalos UTC del motor Blood en tres bandas, FATAL, ERROR y WARN. La intensidad es relativa al máximo de cada nivel; el porcentaje del intervalo prioritario se calcula sobre los registros fechados de ERROR/FATAL (o WARN si no hay ERROR/FATAL). Se muestra el recuento exacto y se puede investigar mediante clic, flechas y Enter. No se infieren causas ni se traducen nombres de niveles, el lenguaje Blood o los mensajes originales. El zoom se ha retirado: el clic en las gráficas y los filtros temporales siguen disponibles.

## Demo 0.9.8

El ejemplo genera 55.000 registros JSONL de seis horas en el navegador, con aproximadamente 80 MB de datos estructurados. Incluye nueve servicios ficticios, actividad periódica, tráfico variable, 1.032 WARN, 176 ERROR y 5 FATAL, con operaciones vinculadas, recuperaciones y fallos sin recuperación. No contiene registros reales ni requiere descargar un fichero de ejemplo. Se analiza con el mismo motor Blood que cualquier archivo importado.

## Candidato a publicación (0.9.9)

La versión de producción incluye favicon, metadatos para compartir, avisos de
dependencias y una política de seguridad de contenido que limita la red al
origen del sitio. El [plan de publicación](docs/release.md) recoge el montaje
en la web personal y las comprobaciones pendientes del despliegue real.

## Publicación (0.10.0)

Código abierto bajo MIT y compilación estática para el portfolio. El paquete
incluye la licencia de LogLens, los avisos de terceros y un enlace al código
fuente. El proyecto se mantiene en su propio repositorio, independiente de
Astro y Vercel.
