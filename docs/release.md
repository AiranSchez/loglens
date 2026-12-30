# LogLens 0.9.9: candidato a publicación

## Alcance

El lanzamiento público todavía no se ha realizado. Este candidato conserva la
arquitectura local: Blood/WASM en un Web Worker y una interfaz estática; ningún
backend, analítica web, fuente remota o servicio de IA. La demo es sintética y
se genera en el navegador. El código se publica bajo licencia MIT; el
despliegue de la aplicación en la web personal es un paso independiente.

### Preparación

- Favicon basado en la marca existente, metadatos Open Graph y captura real de
  la demo sintética (no de registros de trabajo).
- Avisos de Blood y de las 43 dependencias de producción, incluidas transitivas.
- Política de seguridad de contenido en la compilación de producción:
  restringe solicitudes al mismo origen y no permite scripts de terceros.
  Los estilos en atributos se permiten para las gráficas interactivas.
- La ruta del dominio principal se verificó como
  `https://www.airanschez.com/loglens/` (dominio sin www redirige a www).
- Revisión de las 26 revisiones previas: búsqueda de referencias a proyectos,
  instalaciones y empleadores, nombres de ficheros, tamaños de blobs y patrones
  habituales de secretos. Sin coincidencias relevantes. No es una garantía de
  ausencia de datos confidenciales: revisar nuevamente antes de abrir el repo.
- `npm audit --omit=dev`: 0 vulnerabilidades notificadas a fecha de la revisión.

### Comprobaciones realizadas

- Motor: check y lint sin incidencias, 66 pruebas (caché WASM y ejecución nativa).
- Navegador: 135 pruebas superadas en la primera ejecución de la suite completa
  (incluidos 100 MiB/500.000 registros en Chromium, Firefox y WebKit);
  5 pruebas fallaron por expectativas antiguas de la demo o tiempos de espera
  de Firefox. Las cinco superaron la repetición tras ajustar los tests.
  La última ejecución enfocada sobre la compilación final obtuvo 19 aprobadas
  y 2 omitidas por diseño. Total de casos distintos cubiertos: 140, con
  4 omisiones previstas en la suite completa.
- Privacidad: solicitudes monitorizadas y bloqueadas, archivo sintético y
  filtros, exportación Markdown, sin solicitudes tras la carga del motor,
  almacenamiento de preferencias únicamente; prueba CSP de conexión externa
  bloqueada.
- Perfil iPhone 13 (WebKit emulado): demo de 77 MiB, las cinco vistas, modo
  de color, paleta e idiomas sin desbordamiento horizontal.
- Portfolio: compilación real de Astro/Vercel y comparación byte a byte del
  bundle; acceso desde los proyectos ES/EN/JA, idioma inicial, vista móvil,
  importación local, MIME WASM correcto y asset ausente con 404.

## Desplegar en el portfolio

Se verificó una copia temporal de `AiranSchez/Blog-2.0` (main, 7b89b6e),
Astro y Vercel. No se modificó ni publicó el repositorio original.

1. Compilar LogLens desde el commit de lanzamiento en un checkout limpio:
   motor Blood 0.0.26, Node 24, `npm ci`, `npm run build`.
2. Copiar **solo** el contenido del nuevo `web/dist/` a
   `Blog-2.0/public/loglens/`. No copiar fuentes, pruebas, datos, directorios
   de herramientas ni un dist antiguo que contenga assets de varias versiones.
3. Revisar y aplicar [blog-integration.patch](blog-integration.patch) al
   repositorio del portfolio. Añade una tarjeta en Proyectos en los tres idiomas
   y cabeceras Vercel limitadas a LogLens. El enlace usa `?lang=es|en|ja`;
   las preferencias elegidas anteriormente prevalecen. No cambia JaponesApp,
   el resto de rutas ni la configuración general del sitio.
4. Ejecutar `bun install --frozen-lockfile` y `bun run build` en Blog-2.0.
   Comprobar que `.vercel/output/static/loglens/` coincide con el dist de
   LogLens y que Pagefind no indexa la aplicación. El bundle consta de HTML,
   JS, CSS, WASM, icono, imagen social y avisos (aproximadamente 1 MiB).
5. En un preview de Vercel, verificar `/loglens/`, las tarjetas de Proyectos
   ES/EN/JA, MIME `application/wasm`, assets ausentes con 404 y cabeceras
   CSP/nosniff/referrer. Probar una importación local y la demo.
6. Una vez aprobado, desplegar V0.10 y comprobar las mismas rutas en el
   dominio real. Mantener posible rollback al commit anterior del portfolio.

## Puertas pendientes

- Licencia MIT confirmada: Copyright (c) 2026 Airán Sánchez. La licencia de
  Blood y los avisos de terceros ya se distribuyen.
- La prueba de iPhone usa el perfil móvil de Playwright y WebKit de escritorio;
  no sustituye una prueba en un iPhone físico. En móviles con poca memoria
  pueden ser necesarios archivos más pequeños.
- Confirmar funcionamiento con cabeceras y MIME reales de Vercel tras el
  despliegue. Ninguna compilación local autoriza enviar ficheros a un servidor.
