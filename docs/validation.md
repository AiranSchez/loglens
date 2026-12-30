# Validación de LogLens

Fecha: 2026-12-30 (Asia/Tokyo)

## V0.9.5 · 30 de diciembre de 2026

- Rediseño Pulse: navegación lateral con iconos y contador de patrones, adaptable a pantallas estrechas; cabecera compacta, rendimiento en una banda y resumen con distribución proporcional por gravedad. Mismos filtros y resultados.
- Importación prioriza el fichero, dejando los límites bajo demanda; filtros avanzados accesibles junto al área de resultados. Tema claro y oscuro conservados.
- Verificación visual de la portada y diagnóstico a 320, 360, 375, 414, 768 y 1 280 px en claro y oscuro: sin desbordamiento horizontal ni recorte en la navegación. Contraste mínimo verificado de los colores principales: 6,27:1 en claro y 6,91:1 en oscuro.
- Blood: 66/66 pruebas VM y nativo, check y lint correctos. Suite Playwright: 130 pruebas superadas (2 omitidas por diseño); 21 pruebas adicionales de navegación, filtros y diseño superadas tras pulir la composición.


## V0.9.3–V0.9.4 · 30 de diciembre de 2026

- Vista inicial de incidencias agrupadas por nivel, servicio y patrón exacto del motor Blood, con recuentos y primera/última fecha observada. Cinco patrones visibles inicialmente y ampliación local en tandas de cinco; límite por nivel indicado cuando corresponde.
- Resumen compacto, pestañas independientes, cronología con análisis secundarios plegados y gráficas montadas bajo demanda. Filtros rápidos de nivel y servicio; investigación de periodo restaura la vista y condiciones anteriores.
- Fichero real de 55 000 registros: 93 patrones de incidencia, cinco visibles inicialmente, diez al pulsar Mostrar más; los originales siguen accesibles. Comparación de archivos y publicación web fuera de esta versión.
- Blood: 66/66 pruebas VM y nativo, check y lint correctos. Suite Playwright: 130 pruebas superadas (2 omitidas por diseño), con verificaciones adicionales de navegación y diseño tras compactar la vista. Comprobado sin desbordamiento a 320, 360, 375, 414, 768 y 1 280 px.


## V0.9.2 · 30 de diciembre de 2026

- Informe PNG con la dirección visual Pulse elegida: distribución circular por nivel, barra de rutina probable, intervalo prioritario y patrones. Los gráficos reciben contadores exactos, sin derivarlos de cadenas formateadas. Selección vacía con gráfico neutral.
- La exportación mantiene el control de contexto y el marcado explícito de datos ficticios en la demo. No cambia el procesamiento Blood ni el formato HTML.
- Verificación visual de la demo (1 520 × 2 144 px con contexto) y vista previa sin desbordamiento a 320, 375, 414, 768 y 1 280 px. Exportación local comprobada también con la muestra real de 55 000 registros, sin versionar ni compartir los datos.
- Blood: 66/66 pruebas VM y nativo, check y lint correctos. Playwright: 124 pruebas superadas en Chromium, Firefox y WebKit (2 omitidas por diseño); proporciones de los arcos y barra verificadas, imagen idéntica a la vista previa y contexto privado por defecto.


## V0.9.1 · 30 de diciembre de 2026

- Informe compartible como PNG: vista previa y exportación del mismo lienzo, 1 520 px de ancho y altura adaptable con ajuste de palabras largas y caracteres Unicode. Sin dependencias ni recursos externos.
- Opción de contexto desactivada por defecto. Al cerrar se libera el lienzo y al cambiar el contexto se vuelve a dibujar. Se conservan la copia de texto, la descarga HTML y una vista textual accesible.
- Validación visual con la demo a 360 y 1280 px, sin desbordamientos; imágenes de 1 520 × 1 652 px (agregada) y 1 520 × 2 094 px (con contexto). Datos exclusivamente sintéticos.
- Blood: 66/66 pruebas VM y nativo, check y lint correctos. Playwright: 121 pruebas superadas en los tres navegadores (2 omitidas por diseño). Se comprueba equivalencia píxel a píxel del PNG con la vista previa, ocultación de textos privados por defecto, contexto optativo, restauración y liberación del lienzo.


## V0.9.0 · 30 de diciembre de 2026

- Panel de prioridades: patrones ordenados por gravedad y frecuencia, fuente con más errores o advertencias e intervalo con más ERROR/FATAL y después WARN. Acceso directo al patrón y al intervalo, con restauración de filtros.
- Recuentos exactos de WARN, ERROR y FATAL por servicio calculados en Blood sobre la selección completa (incluidos los registros sin fecha). La validación TypeScript comprueba que sus sumas coinciden con los niveles globales.
- Vista previa de informe, copia de texto y descarga HTML autónoma sin scripts, peticiones externas, mensajes, identificadores, nombres ni fechas por defecto. El contexto es optativo y se desmarca en cada apertura; el HTML escapa los datos externos y aplica CSP. Markdown detallado sin cambios.
- Verificación local del fichero real de 85 818 929 bytes y 55 000 registros: 168 ERROR, 1 508 WARN, 25 UNKNOWN y 0 descartes; fuente con 166 ERROR y 712 WARN, intervalo prioritario con 94 ERROR y 98 WARN. No se incluyeron datos originales, nombres ni identificadores reales en el repositorio.
- Verificación visual de prioridades e informe a 360 y 1280 px, sin desbordamiento horizontal. Pruebas de navegación, filtros, copia, ausencia de datos originales por defecto, escape HTML, cambio de idioma y ausencia de solicitudes externas al abrir el informe.
- Blood: 66/66 pruebas VM y nativo, check y lint correctos. Playwright: 118 pruebas superadas en Chromium, Firefox y WebKit (2 omitidas por diseño), incluidas las de ficheros grandes. Paridad completa con el informe V0.8 de la exportación real salvo los nuevos contadores por servicio.


## V0.8.0 · 30 de diciembre de 2026

- Límite de 100 MiB y 500 000 registros, incluido el filtrado y la paginación. Clasificación mediante índices compactos y una sola colección de registros, con rutinas marcadas sin duplicar mensajes. Búfer inicial de salida de 512 KiB para evitar repetir análisis grandes.
- Porcentaje real de lectura, fases del Worker, cancelación y métrica de registros por segundo. Timeout de análisis de 60 s; sin porcentaje inventado dentro de Blood.
- 65/65 pruebas Blood VM y nativo, check y lint correctos; 112 pruebas Playwright superadas (2 omitidas por diseño). Además, las tres pruebas a 100 MiB/500 000 registros superadas secuencialmente: Chromium 2,68 s (186 456 reg/s), Firefox 10,73 s (46 590 reg/s), WebKit 2,02 s (248 139 reg/s). Filtro exacto de 5 000 ERROR comprobado en cada navegador.
- Mismo fichero sintético de 8 MiB/80 000 registros, WASM en Node 24: V0.7 382 ms y 238 MiB de memoria WASM reservada; V0.8 331 ms y 87 MiB (63 % menos memoria). V0.8: 10 MiB/100 000 registros en 425 ms; 50 MiB/500 000 en 2,52 s; 100 MiB/500 000 en 2,92 s TXT, 3,47 s CSV y 3,80 s JSONL con mensajes densos. No es una garantía de latencia ni de memoria total del navegador.
- Verificados el límite de 500 001 registros, la cancelación del análisis activo de 100 MiB, la recuperación de una sesión nueva y las métricas sin desbordamiento a 360 y 1280 px. El informe JSON de la exportación real de 137 logs y cinco ejemplos sintéticos coincide exactamente con V0.7. Sin datos reales versionados.


## V0.7.0 · 30 de diciembre de 2026

- Correlación explícita por tipo e ID exactos, con equivalencia UUID completa entre OperationId y GuidCode; los IDs de otros tipos no se fusionan. Los registros sin pareja se distinguen de los grupos vinculados.
- Evidencia de recuperación explícita posterior a la última incidencia del grupo; sin inferencia por cercanía temporal, ni de causa raíz. Se conservan los registros originales y sus fuentes.
- 65 pruebas Blood en VM y nativo, check y lint correctos; 109 pruebas Playwright superadas en Chromium, Firefox y WebKit (2 omitidas por diseño). Build WASM y TypeScript correcto.
- Exportación real de Grafana comprobada localmente: 137 registros, 7 ERROR, 13 WARN, 6 grupos vinculados, 8 registros con ID sin pareja y ninguna recuperación explícita. Fichero sintético nuevo, probado a 360 y 1280 px. Sin datos reales versionados.


## V0.6.0 · 30 de diciembre de 2026

- Adaptadores Blood para access/error de Nginx, Spring Boot, Log4j, Pino, Kubernetes CRI y Docker JSON; texto mixto con objetos JSON, salidas con timestamp, alias estructurados y ficheros rotados. Los registros desconocidos se conservan, los timestamps locales sin zona no se convierten por suposición y el nivel HTTP inferido se identifica explícitamente.
- Fragmentos CRI conservados como UNKNOWN hasta su cierre, sin confundir stderr con un nivel de error. Los logs originales permanecen accesibles; las trazas multilínea no se reensamblan todavía.
- 59/59 pruebas Blood en VM y nativo, check y lint correctos; 103 pruebas Playwright superadas en Chromium, Firefox y WebKit (2 omitidas por diseño), incluida la prueba de 8 MiB/80.000 registros. Build WASM/TypeScript correcto.
- Cinco archivos sintéticos en examples/ comprobados en la app local. Dos exportaciones reales de Grafana conservaron los recuentos previos: 5.000 registros, 1 WARN, 4.850 de rutina probable; y 1.000 registros, 11 WARN, 764 repeticiones. No se versionaron datos reales.

## V0.5.2 · 30 de diciembre de 2026

- Estadísticas y originales ahora son vistas independientes del área de cronología y gráficas. Distribución por nivel/servicio con porcentajes y barras, grupos e incidencias con acceso directo a sus registros; lista paginada de registros con mensaje compacto, nivel, servicio, detalle original expandible y copia explícita.
- Se conserva la cronología, gráficas, métricas, filtros globales y consultas Blood. Navegación local entre vistas sin reanalizar; selección de patrón o traza abre originales. El registro copiado coincide con el original proporcionado por el motor (se advierte si está recortado).
- 94 pruebas Playwright superadas en Chromium, Firefox y WebKit (2 omitidas por diseño); build correcto. Prueba de copia mediante un doble del portapapeles, no sobrescribe el portapapeles del usuario. CSV real de 1.000 registros: estadísticas, 11 WARN, originales, detalle y retorno a gráfica con selección de 93 registros; comprobado responsive. Sin datos reales versionados.

## V0.5.1 · 30 de diciembre de 2026

- Iteración Hallmark Workbench: portada con fragmento de la demo y acción de importación independiente; diagnóstico en dos columnas con navegación y resumen lateral, cronología como área principal. Sin nuevos frameworks, dependencias ni cambios de motor.
- Importación antes de la muestra en móviles; comprobado sin desbordamiento a 320, 375, 414, 768, 1280 y 1440 px en claro/oscuro. Datos de muestra exclusivamente sintéticos. Las gráficas y el explorador siguen integrados en el flujo.
- Build correcto y 91 pruebas Playwright superadas en Chromium, Firefox y WebKit (2 omitidas por diseño). Navegación por botón con foco en destino, demo offline, filtros y restauración de intervalo. CSV real de 1.000 registros: selección de 93 y regreso a 1.000.
- Contraste calculado de texto, secundario, botón primario, WARN y ERROR sobre sus superficies: mínimo 5,40:1 en claro y 7,04:1 en oscuro. Sin datos reales versionados.

## V0.5.0 · 30 de diciembre de 2026

- Rediseño de portada y área de diagnóstico, importación compacta, acceso directo a cronología, gráficas, estadísticas y originales. Interfaz y exportación Markdown ES/EN; cambio de idioma sin releer el archivo ni ejecutar el motor.
- Demo local y explícitamente ficticia: 58 registros JSONL, 48 registros rutinarios plegados (82,8 %), 2 WARN y 1 ERROR en una operación con recuperación; ninguna información de producción en los ejemplos.
- Validación visual de la portada y el informe a 320, 375, 414, 768 y 1280 px, sin desbordamiento horizontal, claro y oscuro. CSV real de 1.000 registros: mismos 11 WARN, 764 repeticiones, intervalo seleccionado de 93 registros y restauración al total, también en inglés.
- Blood sin cambios de código: 48/48 pruebas VM y nativo, check y lint correctos. Build de producción correcto; 91 pruebas Playwright superadas en Chromium, Firefox y WebKit (2 omitidas por diseño), incluida demo local sin red e informes bilingües.

## V0.4.1 · 30 de diciembre de 2026

- TanStack Charts 1.7.2, sin framework añadido. Dos gráficas SVG con el mismo eje UTC, barras apiladas, escala de incidencias independiente, zoom sincronizado, tooltips y selección de intervalos. Tabla exacta navegable por teclado.
- Verificación local de exportaciones reales de 1.000 y 5.000 registros: escalas alineadas, aviso aislado visible, investigación y restauración; tema claro y oscuro comprobados a 1280 y 360 px. Los ficheros reales permanecen fuera del repo.
- 85 pruebas Playwright superadas en Chromium, Firefox y WebKit (2 benchmarks omitidos por diseño); pruebas de zoom, tooltip, click, teclado, restauración, limpieza y privacidad.
- Motor Blood sin cambios: 48/48 pruebas en VM y nativo, check y lint correctos. Build correcto; JS principal 142,77 kB (50,41 kB gzip). npm audit de dependencias de producción sin vulnerabilidades conocidas. Privacidad verificada también con gráficas montadas y red bloqueada.

## V0.4.0 · 30 de diciembre de 2026

- Gráfica interactiva, selección de intervalo exacto y contexto ±1 minuto con restauración de filtros. Explorador por traza explícita entre servicios e identificadores.
- Picos de volumen y duraciones observadas comparadas con medianas de conjuntos suficientes, sin inferir causa raíz. Exportación Grafana labels/Time/Line/tsNs y TXT con prefijos y metadatos Line limit reconocidos.
- 48/48 pruebas Blood en VM y nativo, check y lint correctos; 82 pruebas Playwright superadas en Chromium, Firefox y WebKit (2 benchmarks omitidos por diseño). Build correcto.
- Verificación local de tres exportaciones alternativas de Grafana y CSV de incidencias; intervalos exactos, contexto, regreso al informe completo y ancho móvil comprobados. Ningún log real incorporado al repositorio.

## V0.3.3 · 30 de diciembre de 2026

- Tiempo de ejecución acumulado de llamadas al motor WASM, incluido el reintento ABI por búfer, y tamaño exacto del fichero visibles al importar. Se preserva la medida inicial al consultar y se muestra la última consulta por separado.
- 79 pruebas Playwright superadas en Chromium, Firefox y WebKit (2 benchmarks omitidos por diseño). El test ABI confirma las dos ejecuciones en un reintento y el test de flujo verifica bytes UTF-8, persistencia al filtrar y reinicio al reemplazar o limpiar.
- Tres ficheros reales de diferentes tamaños comprobados localmente, sin versionar datos ni enviar información a servidores. La medición depende del equipo, navegador y carga; no es un benchmark universal.

## V0.3.2 · 30 de diciembre de 2026

- Vista de incidencias automática cuando hay WARN/ERROR/FATAL. Agrupa por identificador, ordena por primera incidencia, conserva la primera incidencia aun en correlaciones de más de 20 registros y permite recuperar la vista completa mediante un selector.
- Resumen compacto de los tipos de incidencias más frecuentes. Diferencia los registros operativos repetidos de los patrones periódicos plegados.
- 43/43 pruebas Blood en VM y nativo, check y lint sin hallazgos; 76 pruebas de navegador superadas (2 benchmarks omitidos por diseño), compilación correcta. Prueba local con un fichero real adicional: la vista de incidencias coincide con los warnings reconocidos; cambio a actividad completa, detalle original y ancho móvil comprobados. Sin datos reales versionados.

## V0.3.1 · 30 de diciembre de 2026

- Cronología visual compacta por día y hora UTC, con duración observada, gravedad máxima y número de registros. Los pasos y originales se despliegan bajo petición en el propio evento; el explorador puede filtrar por el identificador correlacionado completo.
- 41/41 pruebas de Blood en VM y nativo, check y lint correctos, build de producción y 76 pruebas de navegador superadas en Chromium, Firefox y WebKit (2 benchmarks omitidos por diseño).
- Verificación de TXT y CSV del usuario: mismos recuentos de rutina y eventos; apertura del original en línea y navegación del grupo correlacionado comprobadas. QA visual con ejemplos sintéticos a 360 y 1280 px; sin datos reales versionados.

## V0.3.0 · 30 de diciembre de 2026

- Detección conservadora de rutinas por cadencia, contenido estable y pares de inicio/fin correlacionados. Se señalan patrones con intervalos irregulares, cambios, ausencia de pareja o latencias fuera del margen sin eliminar sus registros.
- Cronología paginada de eventos no rutinarios, con señales explícitas priorizadas, correlación por identificadores estructurados y detalle de registros originales. No se infieren causas ni operaciones únicas.
- 40/40 pruebas del motor Blood en VM y nativo; check y lint sin hallazgos. 76 tests Playwright superados en Chromium, Firefox y WebKit, dos benchmarks omitidos intencionalmente. Build correcto.
- Se verificaron de nuevo los dos formatos reales del usuario localmente; ambos coincidieron en recuentos, rutina probable y grupos destacados. El render se comprobó con ejemplos sintéticos y a 360 px. No se versionó ningún dato real ni se publicó la app.

## V0.2.2 · 30 de diciembre de 2026

- Diagnóstico visual: recuentos de registros, errores, advertencias y repeticiones adicionales basadas en grupos; periodo UTC, incidencias ordenadas por gravedad y frecuencia, hasta 50 grupos por nivel con total explícito.
- Cronología de todos los registros fechados con gráfica independiente de incidencias, intervalos de mayor concentración y tabla exacta. El detalle bruto y las tablas secundarias permanecen plegados inicialmente.
- 36/36 pruebas Blood VM y nativo, check y lint sin hallazgos; TypeScript y build correctos. 73 pruebas Playwright pasaron en Chromium, Firefox y WebKit; 2 benchmarks omitidos intencionalmente. Comprobado el layout a 360 y 1280 px.
- TXT y CSV reales comprobados localmente sin incorporar datos al repositorio; los recuentos globales, niveles, agrupaciones y rango temporal coincidieron. Sin dependencias nuevas ni publicación.

## V0.2.1 · 30 de diciembre de 2026

- Soporte para exportaciones TXT tabuladas y CSV completos de Grafana, incluyendo metadatos de cobertura, payloads JSON escapados y líneas de consola. Se usan alias de CSV por prioridad en el perfil Grafana en lugar de rechazarlos indiscriminadamente.
- Los resúmenes destacan errores y avisos con ejemplos, primera/última aparición, cobertura, actividad dominante y registros sin nivel. Las plantillas declaradas se usan con discriminadores de error y contexto; los registros no estructurados conservan códigos exactos.
- 34/34 pruebas de Blood en VM y nativo, check y lint correctos. 70 pruebas de Playwright superadas en Chromium, Firefox y WebKit, 2 benchmarks omitidos por diseño, 0 fallos; build correcto. Benchmark sintético de 8 MiB: 188 ms apertura y 58 ms consulta en Chromium.
- Dos exportaciones aportadas por el usuario se probaron exclusivamente en su navegador local, sin copiar datos al repositorio ni generar fixtures a partir de ellas. Las pruebas versionadas son artificiales. Sin despliegue.

## V0.2 · 30 de diciembre de 2026

- Explorador de registros paginado (20 por página), selección de grupo y detalle del mensaje/registro original bajo petición. El registro crudo se acota a 32 KiB con indicador de truncamiento. Los datos se procesan íntegramente en Blood y no salen del navegador.
- Grupos conservan códigos numéricos; caso 404/500 separado. Importación .NET JSONL y CSV de Grafana/Loki con JSON o mensaje logfmt escapado, incluyendo rescate del timestamp ISO interno. Fixtures exclusivamente sintéticos.
- Nuevo límite: 8 MiB y 80 000 registros. Los demás límites siguen vigentes. En Chromium, la muestra sintética de 8 MiB con 80 000 registros, 256 servicios y 80 000 plantillas tardó 178,8 ms al abrir y 57,3 ms al consultar; pico lineal de 1273 páginas (79,56 MiB). La muestra de 1 MiB tuvo medianas de 27,1 y 7,1 ms respectivamente. No generalizar estas cifras a todos los equipos o formatos.
- Verificación final: 31/31 tests Blood en VM (2 en caché en la última ejecución) y 31/31 en nativo, check y lint sin hallazgos, TypeScript estricto y build de producción. Playwright: 64 pruebas pasaron en Chromium, Firefox y WebKit; dos benchmarks omitidos intencionalmente en los navegadores distintos de Chromium, 0 fallos. Se verificaron también los flujos de privacidad y cancelación.
- No se añadieron dependencias de ejecución, no se desplegó la web ni se probaron logs reales. La prueba de rendimiento está en tests/package.spec.ts.

## Histórico · PASA P0a–P6 · MVP V0.1 local, sin publicar

### Reanudación · 2026-12-30 (JST)

No se descargó ni verificó de nuevo el archivo de Blood. El ejecutable ya
extraído devolvió `blood 0.0.26 (#26b18274, store vintage #33f2e756)` con
código 0 sin tocar las protecciones de macOS. Se usaron LLVM/LLD 23.1.8,
Node 24.20.0 y npm 11.19.0. El anfitrión fija Vite 8.3.7, TypeScript 6.0.3
y Playwright 1.58.2.

- **P0a — PASA.** `blood pkg fetch` verificó el lock de `csv` 0.1.0
  (`refs/tags/v0.0.26`, commit `5e39bf1df33b6f948a10ad29dc8060682bf0233d`,
  caps vacías). `npm ci` aceptó el lock sin actualizarlo. Se compiló con
  `blood build loglens.query --target wasm32-unknown-unknown --emit cdylib -o ../web/src/generated/loglens.wasm`
  desde `engine/`. La muestra final ocupó 163 978 bytes;
  `WebAssembly.validate` devolvió `true`. Imports: ninguno. Exports:
  `memory`, `blood_alloc`, `blood_free`, `loglens_query`,
  `__wasm_call_ctors` y `__blood_last_trap_ptr`. Único símbolo de aplicación:
  `loglens_query`. El Worker ejecuta los constructores una sola vez.
- **P0b — PASA.** `blood test` y `blood test --engine native`: 3/3
  cada uno, sin omisiones. `blood check` y `blood lint`: sin hallazgos.
  Las firmas locales confirmaron `csv.Cursor.next_record` con
  `OwnedRecord` y `strict_quotes`, `std.bytes.validate_utf8`,
  `std.json.decode_value_bytes(bytes, 16)` y `std.time.parse_rfc3339` /
  `format_rfc3339`. CSV con comas y comillas escapadas, JSON con sustitutos
  Unicode y texto devolvieron el mismo Unicode y UTC. Vacío, UTF-8 truncado,
  CSV sin cerrar y JSON roto se recuperaron sin contaminar la consulta
  siguiente. El destino inicial de 8 bytes y sus centinelas quedaron
  intactos; el reintento usó el tamaño exacto. Se observó crecimiento real y
  el resultado siguió siendo correcto. Sin reservas temporales pendientes
  tras consultas normales o recuperables; el fallo de asignación simulado
  descartó la instancia sin volver a liberar sobre ella.
- **P0c — PASA.** Desde `web/`, `npm run build` y `npm test`: 18/18
  contra el build en `/loglens/` (6 Chromium, 6 Firefox, 6 WebKit);
  `LOGLENS_TEST_DEV=1 npm test -- --project=chromium`: 6/6.
  El fallo de carga visible se ensayó interceptando los bytes de WASM,
  no el módulo JS de URL de Vite. Tras cancelar un lote iniciado en el
  Worker se abrió otro archivo. Tras `ready` no se observaron solicitudes
  durante las importaciones y consultas. En los tres navegadores, tras
  10 calentamientos y 100 consultas con una entrada de 64 KiB, tanto
  en consultas fijas como alternando tamaños, las últimas 20 mediciones
  se mantuvieron en 21 páginas de 64 KiB (1 376 256 bytes). El arnés es
  técnico y todavía no es la aplicación de producto.

### Motor, interfaz y paquete final

- **P1 — PASA.** Texto con BOM, CRLF, línea final sin salto, tabuladores y
  posiciones físicas del caso de seis registros; prefijos reconocidos solo al
  inicio, UTF-8 estricto y errores estables. Cuatro pruebas en VM y cuatro en
  nativo al cerrar P1. El WASM real devolvió los seis aceptados y dos sin fecha
  del oráculo, y recuperó vacío y UTF-8 truncado.
- **P2 — PASA.** CSV con cabeceras reordenadas y alias, comillas estrictas,
  registros multilínea, anchura irregular recuperable y posición del error
  corregida por BOM. Ocho pruebas acumuladas en VM y nativo.
- **P3 — PASA.** JSONL con última clave repetida y primer alias presente,
  Unicode escapado, profundidad 16, tipos opcionales, fechas inválidas y
  recuperación tras una línea rota. Doce pruebas acumuladas en VM y nativo.
- **P4 — PASA.** Filtros, sumas, límites, plantillas, orden de grupos y
  cronología UTC con división piso y borde recortado: 25 pruebas del motor
  en cada ejecución (VM y nativo). El Worker comparó los tres formatos y
  las consultas del oráculo con expectativas escritas a mano. Repetidos
  los centinelas y reintentos de ABI con el motor completo. Con 10
  calentamientos y 100 consultas de 64 KiB, fijas y alternas, las últimas
  20 mediciones fueron de 23 páginas de 64 KiB (1 507 328 bytes) en los tres
  navegadores, sin reservas temporales pendientes.
- **P5 — PASA.** 18 pruebas contra el paquete de producto (6 por navegador):
  apertura por teclado y arrastre, filtros combinables y cero resultados,
  cambio de formato, limpieza y reemplazo, cancelación sin respuesta tardía,
  tema del sistema y manual sin desbordamiento a 360/1280 px, y descarga
  Markdown completa y filtrada comparada byte por byte. El Markdown y la
  vista neutralizaron HTML, imágenes, enlaces y separadores sintéticos.
- **P6 — PASA.** Reconstrucción desde los lockfiles, apartando ambos WASM
  previos antes de compilar. Resultado final: **58 pruebas de navegador
  pasaron** (20 Chromium 145.0.7632.6, 19 Firefox 146.0.1 y 19 WebKit 26.0;
  0 fallos). Las otras dos son el benchmark, que solo aplica a Chromium
  según el plan. En desarrollo se repitieron **8/8** pruebas de Worker en
  Chromium. `blood check` y `blood lint` sin hallazgos en motor y arnés;
  TypeScript estricto pasó. El WASM final es válido, sin imports y con las
  cuatro exportaciones obligatorias. No se encontraron rutas absolutas ni
  fixtures en los assets de producto.

#### Reconstrucción y pruebas ejecutadas

Las variables de entorno y rutas están en el [README](../README.md). Se
usaron las versiones de P0. Desde la raíz se ejecutaron, por separado:

```sh
(cd engine && blood pkg fetch && blood test && blood test --engine native && blood check && blood lint &&
  blood build loglens.query --target wasm32-unknown-unknown --emit cdylib -o ../web/src/generated/loglens.wasm)
(cd engine/tests/p0 && blood pkg fetch && blood test && blood test --engine native && blood check && blood lint &&
  blood build loglens.query --target wasm32-unknown-unknown --emit cdylib -o ../../../web/src/generated/probe.wasm)
(cd web && npm ci --prefer-offline --fetch-retries=0 && npm run build && npm run build:probe &&
  npm test -- --reporter=line,json)
(cd web && LOGLENS_TEST_DEV=1 npm test -- --project=chromium tests/wasm.spec.ts tests/v1-wasm.spec.ts --reporter=line)
```

El arnés de P0 se conserva bajo `engine/tests/p0/` y `web/tests/harness/`;
su binario se recompila por separado. Playwright levantó los previews
durante las pruebas y los cerró después. Solo `web/dist/` es el producto.
El resultado JSON local de la última ejecución está en
`.tools/p6-clean.json`, excluido de distribución.

#### Privacidad y rutas

- En los tres navegadores se observaron página y Workers desde antes de
  navegar, con Service Workers bloqueados. Solo se vieron GET de los
  recursos estáticos permitidos. La importación de una sesión lista y las
  consultas no añadieron solicitudes. Tampoco hubo sockets, peticiones
  externas, POST ni marcadores del archivo, nombre o filtro en URL, red,
  consola o almacenamiento. Se repitió la observación sin bloqueo.
- Con el archivo ya abierto, se puso el contexto sin conexión y se
  completaron consulta y descarga en los tres navegadores. En un ensayo
  adicional, la lectura de un archivo inyectado por Playwright **después**
  de activar el modo sin conexión falló en WebKit. Ese orden no está
  validado; no se afirma que una sesión nueva pueda arrancar sin red.
- Se verificaron recarga directa en `/loglens/`, MIME de WASM, 404 de
  assets ausentes (sin fallback de HTML), arranque lento, error visible
  por WASM ausente y reinicio. Un análisis retenido deliberadamente en el
  arnés del navegador fue descartado al superar 10 s; la sesión siguiente
  abrió otro archivo.
- No se abrieron datos reales, no se publicó nada y no se modificó
  `airanschez.com`. El hosting futuro y su configuración no se probaron.

#### Rendimiento y tamaño

Medición en Chromium de escritorio, desde transferencia de bytes hasta
actualización de la vista y desde envío de la consulta hasta la vista. El
conjunto de 1 MiB usa 10 000 filas, 10 servicios y 100 plantillas. Un ciclo
de calentamiento y mediana de cinco ciclos, sin incluir la carga inicial
de los recursos. Las páginas son el máximo lineal observado en el arnés
con el mismo motor (no el RSS del navegador).

| Muestra sintética | Abrir | Consultar | Pico lineal observado |
|---|---:|---:|---:|
| 1 MiB · 10 000 filas | 17,7 ms | 7,2 ms | 84 páginas (5,25 MiB) |
| 2 MiB · 20 000 filas · 256 servicios · 20 000 plantillas | 38,1 ms | 17,0 ms | 257 páginas (16,06 MiB) |

Sin desviación de los objetivos de 2 s / 1 s ni del límite de 10 s en
estas muestras. Tamaños de producción medidos con gzip (nivel 9):
**7 693 bytes JS** (incluido el Worker), **1 158 bytes CSS** y
**85 716 bytes WASM** (**266 033 bytes** sin comprimir). Los avisos de
Blood 0.0.26 están en `legal/blood/` dentro del paquete.

## Histórico · P0a bloqueada inicialmente (obtención de herramientas)

No se ha iniciado P1–P6. La regla de avance exige una ejecución real del motor Blood en un Worker de Chromium.

### Entorno comprobado

- Mac Apple Silicon (arm64), Darwin 25.5.0.
- Node global v25.2.1; npm global 11.21.2.
- Node 24 LTS ya disponible en `~/.nvm/versions/node/v24.20.0/bin/node`: v24.20.0.
- Apple Clang disponible; `xcrun clang --print-targets | grep wasm` no mostró ningún destino wasm.
- `blood` y `wasm-ld` no disponibles en PATH. No se hallaron binarios ni archivos Blood v0.0.26 en las rutas de herramientas y cachés inspeccionadas.
- Chrome y Safari instalados; caché de Playwright con chromium-1208 y chromium_headless_shell-1208. No se han ejecutado pruebas de navegador.

### Intento 1 — Terminal, descarga oficial

Comando ejecutado:

```sh
curl -IL --connect-timeout 8 --max-time 15 https://github.com/anomalyco/blood/releases/download/v0.0.26/blood-0.0.26-macos-arm64.tar.gz
```

Resultado observado: `curl: (6) Could not resolve host: github.com`.

Comprobación complementaria: el endpoint oficial de API `https://api.github.com/repos/anomalyco/blood/releases/tags/v0.0.26` devuelve igualmente `curl: (6) Could not resolve host: api.github.com`. Se inspeccionaron rutas locales y cachés para no depender de la red, sin hallar las herramientas necesarias.

### Intento 2 — Navegador Chrome, descarga oficial de GitHub

La página oficial https://github.com/anomalyco/blood/releases/tag/v0.0.26 se abrió correctamente. Release inmutable, tag v0.0.26, commit 5e39bf1df33b6f948a10ad29dc8060682bf0233d. El asset `blood-0.0.26-macos-arm64.tar.gz` (133 MB) mostraba SHA-256:

```text
d057a989731a975d68da322a5cee546b72dff5a0553ae9a7df0bf3cdbe2bf028
```

Coincide con PLAN.md. Al pulsar el asset, Chrome redirigió a release-assets.githubusercontent.com y mostró:

```text
La página release-assets.githubusercontent.com está bloqueada.
Chrome ha bloqueado esta página.
ERR_BLOCKED_BY_CLIENT
```

No se obtuvo ni extrajo el archivo. No se alteraron configuraciones globales ni se desactivaron controles.

### Esperado vs. observado

- Esperado: obtener y verificar el archivo oficial, extraer Blood + std-store en herramientas aisladas, comprobar `blood --version` y disponer de Clang wasm32 + wasm-ld.
- Observado: descarga bloqueada en ambas vías. Blood y linker no disponibles, por lo que no se pudo generar ni instanciar un módulo WASM.
- ABI, UTF-8, CSV, JSONL, memoria, recuperación de errores y Worker: **NO EJECUTADO**. No hay artefacto WASM que ensayar.

### Requisito y siguiente paso

1. Obtener acceso autorizado a los assets oficiales desde la terminal o aportar el archivo oficial macOS ARM64 (y preferiblemente SHA256SUMS.txt) dentro de la carpeta del proyecto; verificar el hash antes de extraer.
2. Disponer de LLVM/Clang wasm32 y wasm-ld aislados, o rutas a binarios ya instalados. No modificar el entorno global.
3. Retomar P0a exactamente donde se detuvo: configurar la toolchain local, fijar Blood 0.0.26, crear biblioteca y arnés mínimo y compilar. Después ejecutar P0b y P0c en Chromium. Verificar Firefox y WebKit en P6.
4. Continuar con P1 solo si se valida P0 en Chromium. No generar la interfaz mediante simulación ni motor alternativo.

No hay MVP, build, URL local ni resultados de pruebas. No se han usado datos reales ni se ha publicado nada.

### Revisión posterior del bloqueo

Se comprobó el proyecto, Downloads y PATH después de los dos intentos. No ha aparecido el archivo oficial ni los binarios Blood/wasm-ld. No se repitió la descarga ni se inició una fase dependiente.

Bloqueo reconfirmado: el archivo oficial y los binarios siguen ausentes. Objetivo detenido hasta un cambio externo autorizado; sin nuevos intentos ni avance a fases dependientes.

## Actualización — el usuario aportó la toolchain (12:04 JST)

- Archivo local: `~/Downloads/blood-0.0.26-macos-arm64.tar.gz`.
- SHA-256 calculado y coincidente con la release oficial: `d057a989731a975d68da322a5cee546b72dff5a0553ae9a7df0bf3cdbe2bf028`.
- Extraído sin modificar configuración global en `.tools/blood-0.0.26/`, con `blood`, `std-store`, licencias y guías.
- `file` identifica el ejecutable como Mach-O de 64 bits arm64. `codesign --verify --verbose=2` lo reconoce válido en disco (firma ad hoc).
- `/opt/homebrew/opt/llvm/bin/clang` es Homebrew clang 23.1.8 con wasm32 y wasm64; `/opt/homebrew/opt/lld/bin/wasm-ld` es Homebrew LLD 23.1.8.
- El primer intento de `.tools/blood-0.0.26/blood --version` terminó con código 137 (SIGKILL) sin salida. El ejecutable conserva `com.apple.quarantine`; no se ha eliminado ni desactivado ninguna protección. No se ha determinado la causa definitiva de SIGKILL.
- Siguiente paso: comprobar la ejecución del binario en una terminal local autorizada, resolver cualquier aviso de macOS por los medios habituales y proseguir con P0a. No se ha validado aún la versión efectiva ni creado WASM.
