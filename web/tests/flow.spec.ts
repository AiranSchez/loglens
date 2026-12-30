import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { reference, referenceNames } from './fixtures/reference'

type Synthetic = { name: string; contents: string }

async function ready(page: Page) {
  await page.goto('./')
  await expect(page.getByRole('status')).toHaveText('Motor listo. Selecciona un archivo.')
}

async function choose(page: Page, data: Synthetic) {
  await page.getByLabel('Archivo de logs').setInputFiles({
    name: data.name, mimeType: 'application/octet-stream', buffer: Buffer.from(data.contents),
  })
}

async function drop(page: Page, files: Synthetic[]) {
  // DataTransfer cannot be passed from the Node side as a plain object.
  await page.evaluate(synthetic => {
    const dt = new DataTransfer()
    for (const { name, contents } of synthetic) dt.items.add(new File([contents], name))
    const event = new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt })
    document.querySelector('#drop')!.dispatchEvent(event)
  }, files)
}

async function download(page: Page) {
  const [artifact] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Descargar Markdown' }).click(),
  ])
  expect(artifact.suggestedFilename()).toBe('loglens.md')
  return readFile(await artifact.path(), 'utf8')
}

test('Teclado: abrir texto, filtrar, descargar dos oráculos y restaurar', async ({ page }) => {
  await ready(page)
  const chooserEvent = page.waitForEvent('filechooser')
  const input = page.getByLabel('Archivo de logs')
  await input.focus()
  await input.press('Space')
  const chooser = await chooserEvent
  await chooser.setFiles({
    name: referenceNames.text, mimeType: 'text/plain', buffer: Buffer.from(reference.text),
  })
  await expect(page.getByRole('status')).toHaveText('Texto plano: 6 coincidencias · 0 descartes.')
  expect(await download(page)).toBe(await readFile(new URL('./fixtures/reference-full.md', import.meta.url), 'utf8'))
  await page.getByText('Filtros de búsqueda', {exact:true}).click()
  await page.getByLabel('Nivel', { exact: true }).selectOption('ERROR')
  await page.getByLabel('Servicio', { exact: true }).selectOption('api')
  await expect(page.getByRole('button', { name: 'Descargar Markdown' })).toBeDisabled()
  await page.getByLabel('Contiene').press('Enter')
  await expect(page.getByRole('status')).toContainText('2 coincidencias')
  expect(await download(page)).toBe(await readFile(new URL('./fixtures/reference-filtered.md', import.meta.url), 'utf8'))
  await page.getByLabel('Contiene').fill('pedido')
  await page.getByRole('button', { name: 'Aplicar filtros' }).press('Enter')
  await expect(page.getByText('No hay coincidencias con estos filtros.')).toBeVisible()
  await page.getByRole('button', { name: 'Restablecer filtros' }).press('Enter')
  await expect(page.getByRole('status')).toContainText('6 coincidencias')
})

test('Arrastre CSV, reemplazo por JSONL y limpieza sin conservar el informe anterior', async ({ page }) => {
  await ready(page)
  await drop(page, [{ name: referenceNames.csv, contents: reference.csv }])
  await expect(page.getByRole('status')).toHaveText('CSV: 6 coincidencias · 0 descartes.')
  await page.getByRole('button',{name:'Estadísticas',exact:true}).click()
  await page.getByText(/Todos los grupos ·/).click()
  await expect(page.getByRole('table', { name: /Grupos/ }).getByRole('cell', { name: 'Pedido 123' })).toBeVisible()
  await choose(page, { name: 'reemplazo.NDJSON', contents: '{"message":"archivo B"}' })
  await expect(page.getByRole('status')).toHaveText('JSONL: 1 coincidencia · 0 descartes.')
  await expect(page.getByRole('cell', { name: 'Pedido 123' })).toHaveCount(0)
  expect(await download(page)).not.toContain('Pedido')
  await page.getByRole('button', { name: 'Limpiar' }).click()
  await expect(page.getByRole('status')).toContainText('Vista limpia')
  await expect(page.getByRole('heading', { name: 'Resultados' })).toBeHidden()
})

test('Formatos explícitos, errores recuperables y filtros pendientes', async ({ page }) => {
  await ready(page)
  await choose(page, { name: 'registro.bin', contents: reference.csv })
  await expect(page.getByRole('status')).toContainText('No se reconoce la extensión')
  await page.getByLabel('Formato', { exact: true }).selectOption('csv')
  await expect(page.getByRole('status')).toContainText('6 coincidencias')
  await page.getByText('Filtros de búsqueda', {exact:true}).click()
  await page.getByLabel('Desde UTC').fill('2026-01-01T10:00:00')
  await page.getByRole('button', { name: 'Aplicar filtros' }).click()
  await expect(page.getByRole('status')).toContainText('Filtros no válidos')
  await expect(page.getByRole('button', { name: 'Descargar Markdown' })).toBeDisabled()
  await page.getByLabel('Desde UTC').fill('2026-01-01T10:01:00Z')
  await page.getByRole('button', { name: 'Aplicar filtros' }).click()
  await expect(page.getByRole('status')).toContainText('3 coincidencias')
})

test('La vista y el Markdown neutralizan HTML, enlaces, tuberías y saltos', async ({ page }) => {
  await ready(page)
  await choose(page, { name: 'hostil.csv', contents:
    'message\n"<img src=x> ![foto](https://ejemplo.invalid/img) | `x`\nsegunda"' })
  await expect(page.getByRole('status')).toContainText('1 coincidencia')
  await expect(page.locator('#report img, #report a')).toHaveCount(0)
  const md = await download(page)
  expect(md).not.toMatch(/<img|!\[|https:\/\//)
  expect(md).toContain('&#60;img src&#61;x&#62;')
  expect(md).toContain('&#124; &#96;x&#96; segunda')
})

test('Tema y tablas sin desbordamiento de página a 360 y 1280 px', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await ready(page)
  await choose(page, { name: referenceNames.text, contents: reference.text })
  await expect(page.getByRole('status')).toContainText('6 coincidencias')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await page.locator('#theme').press('Enter')
  }
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('Cancelar una lectura pendiente no deja que sus bytes reemplacen la siguiente carga', async ({ page }) => {
  await page.addInitScript(() => {
    const read = FileReader.prototype.readAsArrayBuffer
    FileReader.prototype.readAsArrayBuffer = function (file) {
      if (!(file instanceof File) || file.name !== 'pendiente.log') return read.call(this, file)
      this.dispatchEvent(new ProgressEvent('progress', {lengthComputable: true, loaded: 10, total: 20}))
      window.addEventListener('release-synthetic-read', () => read.call(this, file), { once: true })
    }
  })
  await ready(page)
  await choose(page, { name: 'pendiente.log', contents: 'ERROR archivo pendiente' })
  await expect(page.getByRole('status')).toHaveText('Leyendo archivo…')
  await expect(page.locator('#progress-bar')).toHaveJSProperty('value', 50)
  await expect(page.locator('#progress-stage')).toContainText('50%')
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.getByRole('status')).toContainText('Análisis cancelado')
  await choose(page, { name: 'nuevo.log', contents: 'INFO archivo nuevo' })
  await page.getByRole('button',{name:'Estadísticas',exact:true}).click()
  await page.getByText(/Todos los grupos ·/).click()
  await expect(page.getByRole('table', { name: /Grupos/ }).getByRole('cell', { name: 'archivo nuevo' })).toBeVisible()
  await page.evaluate(() => window.dispatchEvent(new Event('release-synthetic-read')))
  await expect(page.getByRole('cell', { name: 'archivo pendiente' })).toHaveCount(0)
  await expect(page.getByRole('table', { name: /Grupos/ }).getByRole('cell', { name: 'archivo nuevo' })).toBeVisible()
})


test('Explorador: códigos distintos, grupo seleccionable, detalle y páginas', async ({ page }) => {
  await ready(page)
  const logs = [
    ...Array.from({ length: 23 }, () => 'ERROR [api] HTTP error 404'),
    'ERROR [api] HTTP error 500',
  ].join('\n')
  await choose(page, { name: 'synthetic.log', contents: logs })
  await page.getByRole('button',{name:'Estadísticas',exact:true}).click()
  await page.getByText(/Todos los grupos ·/).click()
  const groups = page.getByRole('table', { name: /Grupos/ })
  await expect(groups.getByRole('cell', { name: 'HTTP error 404' })).toBeVisible()
  await expect(groups.getByRole('cell', { name: 'HTTP error 500' })).toBeVisible()
  await groups.getByRole('row').filter({ hasText: 'HTTP error 404' }).getByRole('button', { name: 'Ver registros' }).click()
  await expect(page.getByText('Registros 1–20 de 23')).toBeVisible()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await expect(page.getByText('Registros 21–23 de 23')).toBeVisible()
  await page.getByRole('table', { name: 'Registros', exact: true }).getByRole('button', { name: 'Detalle' }).last().click()
  await expect(page.getByRole('heading', { name: 'Detalle · línea 23' })).toBeVisible()
  await page.locator('.original-detail details > summary').click()
  await expect(page.locator('.log-detail pre').first()).toHaveText('HTTP error 404')
  await expect(page.locator('.log-detail pre').last()).toHaveText('ERROR [api] HTTP error 404')
  await page.getByRole('button', { name: 'Todos los grupos' }).click()
  await expect(page.getByText('Registros 1–20 de 24')).toBeVisible()
})

test('Explorador: importar JSON .NET y CSV con Line JSON de Grafana', async ({ page }) => {
  await ready(page)
  const line = { Timestamp: '2026-01-01T10:00:00Z', LogLevel: 'Error', Message: 'Error real de ejemplo', Category: 'Example.Api' }
  await choose(page, {name: 'dotnet.jsonl', contents: JSON.stringify(line)})
  await page.getByRole('button',{name:'Originales',exact:true}).click()
  const rows = page.getByRole('table', {name: 'Registros', exact: true})
  await expect(rows.getByRole('cell', {name: 'Error real de ejemplo'})).toBeVisible()
  await expect(rows.getByRole('cell', {name: 'Example.Api'})).toBeVisible()
  await expect(rows.getByRole('cell', {name: 'ERROR', exact: true})).toBeVisible()
  await rows.getByRole('button', {name: 'Detalle'}).click()
  await expect(page.locator('.log-detail pre').last()).toHaveText(JSON.stringify(line))
  const csv = 'Time,Line\n2026-01-01T10:00:00Z,"' + JSON.stringify(line).replaceAll('"','""') + '"'
  await choose(page, {name: 'grafana.csv', contents: csv})
  await expect(page.getByRole('status')).toHaveText('CSV: 1 coincidencia · 0 descartes.')
  await page.getByRole('button',{name:'Originales',exact:true}).click()
  await expect(rows.getByRole('cell', {name: 'Error real de ejemplo'})).toBeVisible()
  const logfmt = 'message=' + JSON.stringify(JSON.stringify(line)) + ' '
  const lokiCsv = 'Time,Line\n2026-01-01T10:00:00Z,"' + logfmt.replaceAll('"','""') + '"'
  await choose(page, {name: 'loki.csv', contents: lokiCsv})
  await expect(page.getByRole('status')).toHaveText('CSV: 1 coincidencia · 0 descartes.')
  await page.getByRole('button',{name:'Originales',exact:true}).click()
  await expect(rows.getByRole('cell', {name: 'Error real de ejemplo'})).toBeVisible()
})

test('Exportaciones Grafana TXT y CSV: resumen útil y cobertura parcial', async ({ page }) => {
  await ready(page)
  const record = { Timestamp: '2026-01-01T10:00:00Z', LogLevel: 'Warning',
    Message: 'Example queue delayed', Category: 'Example.Worker' }
  const payload = 'message=' + JSON.stringify(JSON.stringify(record)) + ' '
  const plain = 'message=' + JSON.stringify('2026-01-01 10:00:01.000 +00:00 info: [EXAMPLE] OK')
  const txt = '"2 lines shown — 50% of 1h"\nTotal bytes processed: "1 MB"\nCommon labels: {}\n\n\n' +
    '1767261600000\t2026-01-01T10:00:00Z\t' + payload + '\n' +
    '1767261601000\t2026-01-01T10:00:01Z\t' + plain
  await choose(page, {name: 'sample.txt', contents: txt})
  await expect(page.getByRole('status')).toHaveText('Texto plano: 2 coincidencias · 0 descartes.')
  const summary = page.locator('.summary')
  await expect(summary).toContainText('1 WARN')
  await expect(page.locator('#incidents')).toContainText('Example queue delayed')
  await expect(summary).toContainText('50%')
  await expect(summary).toContainText('2026-01-01 10:00:00 UTC')
  await expect(summary).not.toContainText('sin nivel reconocido')
  const csv = 'Date,Time,Line,tsNs,detected_level,level,service_name,source\n' +
    '2026-01-01T10:00:00Z,1767261600000,"' + payload.replaceAll('"','""') +
    '",1767261600000000000,warn,WARN,example-docker,worker\n'
  await choose(page, {name: 'sample.csv', contents: csv})
  await expect(page.getByRole('status')).toHaveText('CSV: 1 coincidencia · 0 descartes.')
  await expect(page.locator('#incidents')).toContainText('WARN · worker')
  await expect(summary).not.toContainText('50%')
  await expect(await download(page)).toContain('Example queue delayed')
})


test('El resumen no interpreta registros sin nivel como ausencia de errores', async ({ page }) => {
  await ready(page)
  await choose(page, {name: 'unknown.log', contents: 'registro sin nivel'})
  await expect(page.locator('.summary')).toContainText('No se puede determinar si contienen errores')
})

test('Diagnóstico visual: repeticiones, actividad, incidencias y acceso al detalle', async ({page}) => {
  await ready(page)
  await choose(page, {name: 'diagnosis.log', contents: [
    '2026-01-01T10:00:00Z INFO [api] Inicio',
    '2026-01-01T10:02:00Z WARN [api] Reintento',
    '2026-01-01T10:02:01Z WARN [api] Reintento',
    '2026-01-01T10:04:00Z ERROR [api] Conexión perdida',
    '2026-01-01T10:05:00Z INFO [api] Inicio',
  ].join('\n')})
  await expect(page.getByRole('status')).toContainText('5 coincidencias')
  await expect(page.locator('.diagnosis-stats dd')).toHaveText(['5', '1', '2', '2'])
  await expect(page.locator('.summary')).toContainText('2026-01-01 10:00:00 UTC → 2026-01-01 10:05:00 UTC')
  await expect(page.locator('#incidents')).toContainText('Conexión perdida')
  await expect(page.locator('#priority-panel')).toContainText('Reintento')
  await page.getByRole('button',{name:'Gráficas',exact:true}).click()
  await expect(page.locator('.activity-plot svg')).toHaveCount(2)
  await expect(page.locator('.activity-plot').first().locator('g.ts-chart__rect > rect[data-ts-key]')).toHaveCount(4)
  await expect(page.locator('.activity-plot').last().locator('g.ts-chart__rect > rect[data-ts-key]')).toHaveCount(2)
  await expect(page.locator('#explorer-panel')).toBeHidden()
  await page.getByRole('button',{name:'Estadísticas',exact:true}).click()
  await page.locator('#incidents .finding').filter({hasText: 'Reintento'}).getByRole('button', {name: 'Investigar'}).click()
  await expect(page.getByText('Registros 1–2 de 2')).toBeVisible()
})

test('V0.3: rutina plegada, warning visible, grupos correlacionados y detalle original', async ({page}) => {
  await ready(page)
  const events = Array.from({length: 12}, (_,i) => ({
    Timestamp: new Date(Date.UTC(2026,0,1,10,i)).toISOString(),
    LogLevel: 'Information', Category: 'monitor', Message: 'Heartbeat OK',
    State: {'{OriginalFormat}': 'Heartbeat OK'},
  }))
  const rows = [...events,
    {Timestamp:'2026-01-01T10:12:00Z', LogLevel:'Information', Category:'api', Message:'Work requested',State:{EventName:'work.requested',RequestId:'a'}},
    {Timestamp:'2026-01-01T10:12:01Z', LogLevel:'Information', Category:'api', Message:'Work completed',State:{EventName:'work.completed',RequestId:'a',Outcome:'completed'}},
    {Timestamp:'2026-01-01T10:13:00Z', LogLevel:'Warning', Category:'api', Message:'Check connection'},
  ]
  await choose(page,{name:'routine.jsonl',contents:rows.map(r=>JSON.stringify(r)).join('\n')})
  await expect(page.getByRole('status')).toContainText('15 coincidencias')
  const story=page.locator('#story')
  await page.getByRole('button',{name:'Cronología',exact:true}).click()
  await expect(story).toContainText('12 de rutina probable')
  await expect(story).toContainText('3 registros sin plegar')
  await expect(story.getByRole('button',{name:'Incidencias (1)',exact:true})).toHaveAttribute('aria-pressed','true')
  await expect(story.locator('.event-timeline > .timeline-event')).toHaveCount(1)
  await expect(story.locator('.timeline-event summary')).toContainText('Check connection')
  await story.getByRole('button',{name:'Toda la actividad (2)',exact:true}).click()
  await expect(story).toContainText('Work requested')
  await expect(story).toContainText('Work completed')
  await expect(story).toContainText('Check connection')
  const event = story.locator('.timeline-event').filter({has: page.locator('summary').filter({hasText:'Work requested'})})
  await expect(event).not.toHaveAttribute('open','')
  await event.locator('summary').first().click()
  await expect(event.locator('.timeline-step')).toHaveCount(2)
  await event.getByRole('button',{name:'Ver original',exact:true}).first().click()
  await expect(story.locator('.log-detail')).toContainText('Work requested')
  await expect(page.locator('#explorer-panel')).toBeHidden()
  await story.locator('.timeline-raw summary').click()
  await expect(story.locator('.timeline-raw pre').last()).toContainText('RequestId')
  await story.getByRole('button',{name:'Cerrar original'}).click()
  await expect(story.locator('.log-detail')).toHaveCount(0)
  await expect(event).toHaveAttribute('open','')
  await event.getByRole('button',{name:'Ver todos los registros correlacionados'}).click()
  await expect(page.getByText('Registros 1–2 de 2')).toBeVisible()
  await expect(page.getByRole('table',{name:'Registros',exact:true})).toContainText('Work completed')
})

test('Métricas de importación: tiempo real, bytes UTF-8 y nueva sesión', async ({page}) => {
  await ready(page)
  const panel = page.locator('#import-metrics')
  await expect(panel).toBeHidden()
  const contents = '2026-01-01T10:00:00Z INFO Aplicación\n2026-01-01T10:01:00Z WARN 例'
  await choose(page,{name:'metrics.log',contents})
  await expect(page.getByRole('status')).toContainText('2 coincidencias')
  await expect(panel).toBeVisible()
  await expect(page.locator('#file-size')).toHaveAttribute('data-bytes',String(Buffer.byteLength(contents)))
  await expect(page.locator('#file-name')).toHaveText('metrics.log')
  const initial = await page.locator('#engine-time').getAttribute('data-ms')
  expect(Number(initial)).toBeGreaterThanOrEqual(0)
  expect(Number.isFinite(Number(initial))).toBe(true)
  expect([1,2]).toContain(Number(await page.locator('#engine-time').getAttribute('data-executions')))
  const rate = await page.locator('#engine-throughput').getAttribute('data-rate')
  expect(Number(rate)).toBe(Number(initial) > 0 ? 2000 / Number(initial) : 0)
  if (Number(initial) === 0) await expect(page.locator("#engine-throughput")).toHaveText("—")
  await expect(page.locator('#analysis-progress')).toBeHidden()
  await expect(page.locator('#last-query-time')).toBeHidden()
  await page.getByText('Filtros de búsqueda',{exact:true}).click()
  await page.getByLabel('Nivel',{exact:true}).selectOption('WARN')
  await page.getByRole('button',{name:'Aplicar filtros'}).click()
  await expect(page.getByRole('status')).toContainText('1 coincidencia')
  await expect(page.locator('#engine-time')).toHaveAttribute('data-ms',initial!)
  await expect(page.locator('#engine-throughput')).toHaveAttribute('data-rate',rate!)
  await expect(page.locator('#last-query-time')).toBeVisible()
  const next = '{"message":"replacement"}'
  await choose(page,{name:'new.jsonl',contents:next})
  await expect(page.getByRole('status')).toContainText('JSONL: 1 coincidencia')
  await expect(page.locator('#file-size')).toHaveAttribute('data-bytes',String(Buffer.byteLength(next)))
  await expect(page.locator('#file-name')).toHaveText('new.jsonl')
  await expect(page.locator('#last-query-time')).toBeHidden()
  await page.getByRole('button',{name:'Limpiar',exact:true}).click()
  await expect(panel).toBeHidden()
})

test('V0.4: investigar intervalo, restaurar y seguir traza entre servicios', async ({page}) => {
  await ready(page)
  const rows = [
    {Timestamp:'2026-01-01T10:00:00Z',LogLevel:'Information',Category:'api',Message:'Request received',TraceId:'same',State:{EventName:'request.received',RequestId:'a'}},
    {Timestamp:'2026-01-01T10:01:10Z',LogLevel:'Warning',Category:'worker',Message:'Queue delayed',TraceId:'same',State:{EventName:'queue.delayed',RequestId:'b'}},
    {Timestamp:'2026-01-01T10:01:20Z',LogLevel:'Information',Category:'worker',Message:'Retry completed',State:{EventName:'retry.completed',RequestId:'b'}},
    {Timestamp:'2026-01-01T10:03:00Z',LogLevel:'Information',Category:'api',Message:'Other event'},
  ]
  await choose(page,{name:'investigation.jsonl',contents:rows.map(r=>JSON.stringify(r)).join('\n')})
  await expect(page.getByRole('status')).toContainText('4 coincidencias')
  await page.getByRole('button',{name:'Gráficas',exact:true}).click()
  await expect(page.locator('#activity-graph')).toBeVisible()
  const plot = page.locator('.activity-plot').last()
  const warning = plot.locator('g[data-ts-key="WARN"] rect').first()
  await warning.hover()
  await expect(page.locator('.activity-tooltip')).toContainText('1 WARN')
  await warning.click()
  await expect(page.locator('#status')).toContainText('2 coincidencias')
  await expect(page.locator('#investigation')).toBeVisible()
  await page.getByRole('button',{name:'Volver a la selección anterior'}).click()
  await expect(page.getByRole('status')).toContainText('4 coincidencias')
  await page.getByRole('button',{name:'Cronología',exact:true}).click()
  const event=page.locator('#story > .event-timeline > .timeline-event').first()
  await event.locator('summary').first().click()
  await event.getByRole('button',{name:'Ver contexto ± 1 min'}).click()
  await expect(page.getByRole('status')).toContainText('2 coincidencias')
  await page.getByRole('button',{name:'Volver a la selección anterior'}).click()
  await expect(page.getByRole('status')).toContainText('4 coincidencias')
  // The open row remains open across the investigation; only open explicitly if needed.
  if (await event.getAttribute('open') === null) await event.locator('summary').first().click()
  await event.getByRole('button',{name:'Ver traza',exact:true}).click()
  await expect(page.getByText('Registros 1–2 de 2',{exact:true})).toBeVisible()
  await expect(page.getByRole('table',{name:'Registros',exact:true})).toContainText('Request received')
  await expect(page.getByRole('table',{name:'Registros',exact:true})).toContainText('Queue delayed')
})

test('V0.4.1: gráficas alineadas, teclado, móvil, tema y limpieza', async ({page}) => {
  await page.setViewportSize({width: 360, height: 800})
  await ready(page)
  await choose(page, {name:'chart.log',contents:[
    '2026-01-01T10:00:00Z INFO [api] Start',
    '2026-01-01T10:01:00Z WARN [api] Retry',
    '2026-01-01T10:03:00Z ERROR [api] Failed',
    '2026-01-01T10:05:00Z INFO [api] Finish',
  ].join('\n')})
  await expect(page.locator('#status')).toContainText('4 coincidencias')
  await page.getByRole('button',{name:'Gráficas',exact:true}).click()
  await expect(page.locator('.activity-plot svg')).toHaveCount(2)
  const ticks = (plot: number) => page.locator('.activity-plot').nth(plot).locator('[data-ts-key^="x-tick-label:"]').allTextContents()
  expect(await ticks(0)).toEqual(await ticks(1))
  const initialRange = await page.locator('.activity-range').textContent()
  await expect(page.locator('.activity-controls')).toHaveCount(0)
  await expect(page.locator('#status')).toContainText('4 coincidencias')
  await expect(page.locator('.activity-range')).toHaveText(initialRange!)
  await page.locator('#theme').click()
  await expect(page.locator('.activity-plot svg')).toHaveCount(2)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.getByText('Ver intervalos y recuentos exactos',{exact:true}).click()
  await page.getByRole('row').filter({hasText:'2026-01-01T10:03:00Z'}).getByRole('button',{name:'Investigar intervalo'}).press('Enter')
  await expect(page.locator('#status')).toContainText('1 coincidencia')
  await page.getByRole('button',{name:'Volver a la selección anterior'}).click()
  await expect(page.locator('#status')).toContainText('4 coincidencias')
  await page.getByRole('button',{name:'Limpiar',exact:true}).click()
  await expect(page.locator('.activity-plot svg')).toHaveCount(0)
  await expect(page.locator('.activity-tooltip')).toHaveCount(0)
})

test('V0.5: demo local, idiomas, informe y navegación sin perder la selección', async ({page, context}) => {
  test.setTimeout(60_000)
  await ready(page)
  await context.setOffline(true)
  await page.getByRole('button',{name:'Probar demo'}).click()
  await expect(page.locator('#status')).toHaveText('JSONL: 55000 coincidencias · 0 descartes.', {timeout:30_000})
  await expect(page.locator('.diagnosis-stats dd')).toHaveText(['55.000', '181', '1032', '54.957'])
  await expect(page.locator('#story')).toContainText('9000 de rutina probable')
  await expect(page.locator('#story')).toContainText('201Con recuperación registrada')
  await expect(page.locator('.incident-radar')).toContainText('67 / 181')
  const bytes = Number(await page.locator('#file-size').getAttribute('data-bytes'))
  expect(bytes).toBeGreaterThan(75 * 1024 * 1024)
  expect(bytes).toBeLessThan(100 * 1024 * 1024)
  await expect(page.locator('#file-name')).toHaveText('loglens-demo.jsonl')
  await expect(page.locator('#sample-indicator')).toHaveText('Demo · datos ficticios')
  const timing = await page.locator('#engine-time').getAttribute('data-ms')
  await page.getByRole('button',{name:'Cronología',exact:true}).click()
  await expect(page.locator('#story')).toBeInViewport()
  const event = page.locator('#story > .event-timeline > .timeline-event').first()
  await event.locator('summary').first().click()
  await expect(event.locator('.timeline-step')).toHaveCount(6)
  await page.locator('#language').selectOption('en')
  await expect(page.locator('html')).toHaveAttribute('lang','en')
  await expect(page.locator('#status')).toHaveText('JSONL: 55000 matches · 0 rejected records.')
  await expect(page.locator('#story')).toContainText('9,000 probable routine records')
  await expect(page.locator('#engine-time')).toHaveAttribute('data-ms',timing!)
  await expect(event).toHaveAttribute('open','')
  await expect(event).toContainText('Job completed after retry')
  await expect(page.getByRole('button',{name:'View original',exact:true}).first()).toBeVisible()
  const [english] = await Promise.all([
    page.waitForEvent('download'), page.getByRole('button',{name:'Download Markdown'}).click(),
  ])
  expect(await readFile(await english.path(),'utf8')).toContain('# LogLens · Report')
  await page.locator('#language').selectOption('es')
  await expect(page.locator('#status')).toHaveText('JSONL: 55000 coincidencias · 0 descartes.')
  expect(await download(page)).toContain('# LogLens · Informe')
  await context.setOffline(false)
  await choose(page,{name:'replacement.txt',contents:'2026-01-01T11:00:00Z INFO [api] New file'})
  await expect(page.locator('#status')).toContainText('1 coincidencia')
  await expect(page.locator('#file-name')).toHaveText('replacement.txt')
  await expect(page.locator('#sample-indicator')).toBeHidden()
  await expect(page.locator('#story')).not.toContainText('Queue response delayed')
  await page.getByRole('button',{name:'Limpiar',exact:true}).click()
  await expect(page.getByRole('button',{name:'Probar demo'})).toBeEnabled()
})

test('V0.5: selector de idioma antes de importar y errores localizados', async ({page}) => {
  await ready(page)
  await page.locator('#language').selectOption('en')
  await expect(page.locator('#status')).toHaveText('Engine ready. Choose a file.')
  await page.getByLabel('Log file').setInputFiles({name:'bad.csv',mimeType:'text/csv',buffer:Buffer.from('id,other\n1,2')})
  await expect(page.locator('#status')).toContainText('Invalid CSV header')
  await page.locator('#language').selectOption('es')
  await expect(page.locator('#status')).toContainText('Cabecera CSV inválida')
})

test('V0.5.2: vistas independientes, distribución, drill-down y original copiable', async ({page}) => {
  test.setTimeout(90_000)
  await page.addInitScript(() => {
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText: async (value:string) => {
      document.documentElement.dataset.copied = value
    }}})
  })
  await ready(page)
  await page.getByRole('button',{name:'Probar demo'}).click()
  await expect(page.locator('#status')).toHaveText('JSONL: 55000 coincidencias · 0 descartes.', {timeout:30_000})
  const initialTiming = await page.locator('#engine-time').getAttribute('data-ms')
  await page.getByRole('button',{name:'Estadísticas',exact:true}).click()
  await expect(page.locator('#analytics')).toBeVisible()
  await expect(page.locator('#story')).toBeHidden()
  await expect(page.locator('#explorer-panel')).toBeHidden()
  await expect(page.locator('.stat-distributions')).toContainText('90,5%')
  await expect(page.locator('.stat-patterns')).toContainText('4019×')
  await expect(page.locator('#last-query-time')).toBeHidden()
  await expect(page.locator('#engine-time')).toHaveAttribute('data-ms',initialTiming!)
  await page.locator('#incidents .finding').filter({has:page.getByText('Connection timed out',{exact:true})}).getByRole('button',{name:'Investigar'}).click()
  await expect(page.locator('#explorer-panel')).toBeVisible({timeout:20_000})
  await expect(page.locator('#analytics')).toBeHidden()
  await expect(page.locator('.originals-toolbar')).toContainText('Registros 1–8 de 8')
  await page.getByRole('button',{name:'Detalle',exact:true}).first().click()
  const raw = page.locator('.original-detail pre').last()
  await expect(raw).toContainText('operation.failed', {timeout:20_000})
  await page.getByRole('button',{name:'Copiar original'}).click()
  await expect(page.locator('html')).toHaveAttribute('data-copied',(await raw.textContent())!)
  await page.getByRole('button',{name:'Todos los grupos',exact:true}).click()
  await expect(page.locator('.originals-toolbar')).toContainText('Registros 1–20 de 55000',{timeout:20_000})
  await page.getByRole('button',{name:'Siguiente',exact:true}).click()
  await expect(page.locator('.originals-toolbar')).toContainText('Registros 21–40 de 55000',{timeout:20_000})
  await page.getByRole('button',{name:'Cronología',exact:true}).click()
  await expect(page.locator('#story')).toBeVisible()
  await expect(page.locator('#explorer-panel')).toBeHidden()
  await page.getByRole('button',{name:'Gráficas',exact:true}).click()
  await expect(page.locator('.activity-plot svg').first()).toBeVisible()
  await page.setViewportSize({width:360,height:800})
  await page.getByRole('button',{name:'Estadísticas',exact:true}).click()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  await page.getByRole('button',{name:'Originales',exact:true}).click()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})

test('V0.6: Nginx access, códigos HTTP inferidos y fechas con zona', async ({page}) => {
  await ready(page)
  const first = '192.0.2.10 - - [30/Dec/2026:10:00:00 +0100] "GET /ready HTTP/1.1" 200 12 "-" "Example Agent"'
  const bad = '192.0.2.11 - - [30/Dec/2026:10:00:01 +0100] "GET /missing HTTP/1.1" 404 0'
  const error = '192.0.2.12 - - [30/Dec/2026:10:00:02 +0100] "POST /jobs HTTP/1.1" 503 41'
  await choose(page,{name:'access.log.1',contents:[first,bad,error].join('\n')})
  await expect(page.locator('#status')).toContainText('3 coincidencias')
  await expect(page.locator('.summary')).toContainText('Respuestas HTTP: 1 5xx · 1 4xx')
  await expect(page.locator('.summary')).toContainText('No son niveles emitidos por la aplicación')
  await expect(page.locator('.summary')).toContainText('2026-12-30 09:00:00 UTC → 2026-12-30 09:00:02 UTC')
  await page.getByRole('button',{name:'Originales',exact:true}).click()
  const row = page.locator('.original-row').filter({hasText:'HTTP 503'})
  await expect(row).toContainText('ERROR')
  await row.getByRole('button',{name:'Detalle'}).click()
  await expect(page.locator('.original-detail pre').last()).toHaveText(error)
  expect(await download(page)).toContain('Clasificación HTTP inferida: 3')
})

test('V0.6: Java, Nginx error, fecha local sin zona y trazas físicas', async ({page}) => {
  await ready(page)
  await choose(page,{name:'mixed.out',contents:[
    '2026-12-30T09:01:00.123Z INFO 123 --- [order-api] [ main] com.example.Boot : Started',
    '2026-12-30 09:01:02,789 ERROR 123 --- [main] com.example.Api : Request failed',
    '2026-12-30 09:02:00,123 [main] WARN com.example.Store - Write delayed',
    '2026/12/30 09:03:05 [error] 123#4: upstream unavailable',
    '    at com.example.Store.method(Store.java:12)',
  ].join('\n')})
  await expect(page.locator('#status')).toContainText('5 coincidencias')
  await expect(page.locator('.diagnosis-stats dd')).toHaveText(['5','2','1','0'])
  await expect(page.locator('.summary')).toContainText('4 registros sin fecha')
  await page.getByRole('button',{name:'Originales',exact:true}).click()
  await expect(page.locator('.original-row').filter({hasText:'Started'})).toContainText('order-api')
  await expect(page.locator('.original-row').filter({hasText:'Write delayed'})).toContainText('com.example.Store')
  await expect(page.locator('.original-row').filter({hasText:'Store.java:12'})).toContainText('UNKNOWN')
})

test('V0.6: Pino en .log, CRI completo y fragmentos, Docker JSON', async ({page}) => {
  await ready(page)
  const rows = [
    '{"level":30,"time":1798621200000,"name":"api","msg":"Request accepted"}',
    '{"level":50,"time":1798621201234,"name":"api","msg":"Queue failed"}',
    '2026-12-30T09:00:02.000000001Z stderr F Diagnostics only',
    '2026-12-30T09:00:03Z stderr P first half',
    '2026-12-30T09:00:04Z stderr F ERROR fragment',
    '2026-12-30T09:00:05Z stdout F WARN [worker] Queue delayed',
    '{"log":"INFO [docker-app] Ready","stream":"stderr","time":"2026-12-30T09:00:06Z"}',
  ]
  await choose(page,{name:'container.log',contents:rows.join('\n')})
  await expect(page.locator('#status')).toContainText('7 coincidencias')
  await expect(page.locator('.diagnosis-stats dd')).toHaveText(['7','1','1','0'])
  await expect(page.locator('.summary')).toContainText('2026-12-30 09:00:00 UTC → 2026-12-30 09:00:06 UTC')
  await page.getByRole('button',{name:'Originales',exact:true}).click()
  await expect(page.locator('.original-row').filter({hasText:'Queue failed'})).toContainText('ERROR')
  await expect(page.locator('.original-row').filter({hasText:'Diagnostics only'})).toContainText('UNKNOWN')
  await expect(page.locator('.original-row').filter({hasText:'ERROR fragment'})).toContainText('UNKNOWN')
  await expect(page.locator('.original-row').filter({hasText:'Queue delayed'})).toContainText('worker')
  await expect(page.locator('.original-row').filter({hasText:'Ready'})).toContainText('docker-app')
})

test('V0.7: interleaved operations, one recovery, unlinked error and raw evidence', async ({page}) => {
  await ready(page)
  const fixture = await readFile(new URL('../../examples/interleaved-incidents.jsonl',import.meta.url),'utf8')
  const rows = fixture.trim().split('\n')
  for (const file of [
    {name:'interleaved.jsonl',contents:fixture},
    {name:'interleaved-grafana.txt',contents:'"7 lines displayed"\nTotal bytes processed: 1000\nCommon labels: {}\n\n'+rows.reverse().map(line=>{
      const row=JSON.parse(line)
      return Date.parse(row.timestamp)+'\t'+row.timestamp+'\t'+line
    }).join('\n')},
  ]) {
    await choose(page,file)
    await expect(page.locator('#status')).toContainText('7 coincidencias')
    await expect(page.locator('.diagnosis-stats dd')).toHaveText(['7','3','2','1'])
    await page.getByRole('button',{name:'Cronología',exact:true}).click()
    await expect(page.locator('.correlation-summary strong')).toHaveText(['2','1','1'])
    await expect(page.locator('#story > .event-timeline > .timeline-event')).toHaveCount(3)
    const recovered = page.locator('.timeline-event').filter({has:page.locator('.episode-state[data-recovered="true"]')})
    await expect(recovered).toHaveCount(1)
    await recovered.locator('summary').first().click()
    await expect(recovered.locator('.episode-proof')).toContainText('OperationId: A')
    await expect(recovered.locator('.episode-proof')).toContainText('checkout · queue · worker')
    await expect(recovered.locator('.timeline-step')).toHaveCount(4)
    await recovered.locator('.timeline-step[data-recovery="true"]').getByRole('button',{name:'Ver original'}).click()
    await expect(recovered.locator('.log-detail')).toContainText('Order recovered')
    await recovered.locator('.timeline-raw summary').click()
    await expect(recovered.locator('.timeline-raw pre').last()).toContainText('"OperationId":"A"')
    await recovered.getByRole('button',{name:'Cerrar original'}).click()
    await recovered.getByRole('button',{name:'Ver todos los registros correlacionados'}).click()
    await expect(page.locator('.originals-toolbar')).toContainText('Registros 1–4 de 4')
    await expect(page.locator('.original-table')).not.toContainText('Health check failed')
    await page.getByRole('button',{name:'Cronología',exact:true}).click()
    await expect(page.locator('.episode-state').filter({hasText:'Sin recuperación observada'})).toHaveCount(1)
    await expect(page.locator('.episode-state').filter({hasText:'Sin ID vinculado'})).toHaveCount(1)
  }
})

test('V0.7: exact OperationId/GuidCode UUID match, other ID types separate', async ({page}) => {
  await ready(page)
  const id='11111111-2222-4333-8444-555555555555'
  await choose(page,{name:'cross-service.log',contents:[
    '2026-01-01T10:00:00Z WARN [queue] Delayed GuidCode='+id,
    '2026-01-01T10:00:01Z ERROR [api] Failed OperationId='+id,
    '2026-01-01T10:00:02Z INFO [queue] [JOB_SUCCEEDED] GuidCode='+id,
    '2026-01-01T10:00:03Z ERROR [device] CommGuid='+id,
  ].join('\n')})
  await expect(page.locator('#status')).toContainText('4 coincidencias')
  await page.getByRole('button',{name:'Cronología',exact:true}).click()
  await expect(page.locator('.correlation-summary strong')).toHaveText(['1','1','1'])
  const group=page.locator('.timeline-event').filter({has:page.locator('[data-recovered="true"]')})
  await group.locator('summary').first().click()
  await expect(group.locator('.episode-proof')).toContainText('GuidCode / OperationId')
  await expect(group.locator('.episode-proof')).toContainText('Coincidencia exacta del UUID de operación')
  await expect(group.locator('.timeline-step')).toHaveCount(3)
  await expect(page.locator('.episode-state').filter({hasText:'ID sin pareja'})).toHaveCount(1)
  await page.setViewportSize({width:360,height:800})
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})

test('V0.9: prioriza gravedad y permite investigar directamente patrón y pico', async ({ page }) => {
  await ready(page)
  const rows = [
    ...Array.from({length: 8}, () => '2026-01-01T10:00:00Z WARN [api] Common warning'),
    '2026-01-01T10:01:00Z FATAL [worker] Fatal failure',
    '2026-01-01T10:01:01Z ERROR [api] Error failure',
    '2026-01-01T10:01:02Z ERROR [api] Error failure',
    '2026-01-01T10:02:00Z INFO [api] Completion',
  ]
  await choose(page, { name: 'priorities.log', contents: rows.join('\n') })
  await expect(page.getByRole('status')).toContainText('12 coincidencias')
  await page.getByRole('button',{name:'Incidencias',exact:true}).click()
  const priority = page.getByRole('region', {name:'Por dónde empezar'})
  await expect(priority.locator('.priority-list strong')).toHaveText(['Fatal failure', 'Error failure', 'Common warning'])
  await expect(priority.locator('.priority-source strong')).toHaveText('api')
  await expect(priority.locator('.priority-source')).toContainText('2 ERROR · 8 WARN')
  await page.getByRole('button', {name:'Estadísticas',exact:true}).click()
  const services = page.getByRole('table',{name:'Incidencias por servicio'})
  await expect(services.getByRole('row').nth(1).getByRole('cell')).toHaveText(['api','0','2','8','11'])
  await expect(services.getByRole('row').nth(2).getByRole('cell')).toHaveText(['worker','1','0','0','1'])
  await page.getByRole('button', {name:'Incidencias',exact:true}).click()
  await expect(priority.locator('.priority-interval')).toContainText('1 FATAL · 2 ERROR')
  await expect(priority.locator('.priority-interval time')).toContainText('10:01:00 UTC')
  await priority.getByRole('button', {name:'Investigar patrón'}).first().click()
  await expect(page.getByRole('table', {name:'Registros', exact:true})).toContainText('Fatal failure')
  await expect(page.getByText('Registros 1–1 de 1')).toBeVisible()
  await page.getByRole('button', {name:'Incidencias', exact:true}).click()
  await priority.getByRole('button', {name:'Investigar pico'}).click()
  await expect(page.getByRole('status')).toContainText('3 coincidencias')
  await expect(page.locator('#investigation')).toBeVisible()
  await page.getByRole('button', {name:'Volver a la selección anterior'}).click()
  await expect(page.getByRole('status')).toContainText('12 coincidencias')
})

test('V0.9: informe agregado sin datos originales; contexto explícito y HTML inerte', async ({ page, context }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: async (text: string) => { (window as unknown as { copied: string }).copied = text },
    } })
  })
  await ready(page)
  const secret = 'PRIVATE_MESSAGE_9287'
  const service = 'PRIVATE_SERVICE_9827'
  const date = '2026-01-01T10:37:59Z'
  const name = 'PRIVATE_FILENAME_2876.jsonl'
  const hostile = '<script src="https://example.invalid/x.js"></script>'
  const contents = [
    JSON.stringify({ timestamp:date, level:'ERROR', service, message:secret + ' ' + hostile + ' RequestId=SECRET_ID_2897' }),
    JSON.stringify({ timestamp:date, level:'INFO', service, message:'unselected record' }),
  ].join('\n')
  await choose(page, {name, contents})
  await expect(page.getByRole('status')).toContainText('2 coincidencias')
  await page.getByText('Filtros de búsqueda', {exact:true}).click()
  await page.getByLabel('Contiene').fill(secret)
  await expect(page.getByRole('button', {name:'Informe compartible'})).toBeDisabled()
  await page.getByRole('button', {name:'Aplicar filtros'}).click()
  await expect(page.getByRole('status')).toContainText('1 coincidencia')
  await page.getByRole('button', {name:'Informe compartible'}).click()
  const dialog = page.getByRole('dialog')
  const preview = dialog.locator('#brief-preview')
  await expect(dialog).toBeVisible()
  await expect(preview).toContainText('Selección filtrada · Solo cifras agregadas')
  await expect(preview).toContainText('Registros en la selección')
  await expect(preview).not.toContainText(secret)
  await expect(preview).not.toContainText(service)
  await dialog.getByRole('button', {name:'Copiar texto'}).click()
  const copied = await page.evaluate(() => (window as unknown as { copied: string }).copied)
  expect(copied).toContain('ERROR / FATAL: 1')
  for (const value of [secret,service,name,date,'SECRET_ID_2897','example.invalid']) expect(copied).not.toContain(value)
  async function html() {
    const [file] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', {name:'Descargar HTML'}).click()])
    expect(file.suggestedFilename()).toBe('loglens-resumen.html')
    return readFile(await file.path(), 'utf8')
  }
  const aggregate = await html()
  for (const value of [secret,service,name,date,'SECRET_ID_2897','example.invalid']) expect(aggregate).not.toContain(value)
  expect(aggregate).toContain("default-src 'none'")
  await dialog.getByLabel('Incluir contexto:',{exact:false}).check()
  await expect(dialog.locator('#brief-warning')).toBeVisible()
  await expect(preview).toContainText(secret)
  await expect(preview).toContainText(service)
  await expect(preview.locator('script,img,a')).toHaveCount(0)
  const detail = await html()
  expect(detail).toContain(secret)
  expect(detail).toContain('&lt;script')
  expect(detail).not.toContain('<script')
  expect(detail).not.toContain(name)
  const artifact = await context.newPage()
  const requests: string[] = []
  artifact.on('request', request => requests.push(request.url()))
  await artifact.setContent(detail)
  await expect(artifact.locator('main')).toContainText(secret)
  await expect(artifact.locator('script,img,a,iframe')).toHaveCount(0)
  expect(requests).toHaveLength(0)
  await artifact.close()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await page.getByRole('button', {name:'Informe compartible'}).click()
  await expect(dialog.locator('#brief-details')).not.toBeChecked()
  await expect(preview).not.toContainText(secret)
  await dialog.getByRole('button', {name:'Cerrar',exact:true}).click()
  await page.locator('#language').selectOption('en')
  await page.getByRole('button', {name:'Shareable report'}).click()
  await expect(preview).toContainText('Filtered selection · Aggregate figures only')
  await expect(preview).toContainText('ERROR / FATAL')
  await expect(preview).not.toContainText(secret)
})

test('V0.9.1: imagen PNG local, misma vista previa, contexto optativo', async ({ page }) => {
  await page.addInitScript(() => {
    const draw = CanvasRenderingContext2D.prototype.fillText
    const capture: string[] = []
    Object.defineProperty(window, 'briefDrawn', {value:capture})
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      if (this.canvas.id === 'brief-image') capture.push(args[0])
      return Reflect.apply(draw, this, args)
    }
  })
  await ready(page)
  const secret = 'PRIVATE_IMAGE_TOKEN'
  const service = 'PRIVATE_IMAGE_SERVICE'
  const date = '2026-01-01T10:37:59Z'
  const contents = JSON.stringify({timestamp:date, level:'ERROR', service, message:secret + ' ' + 'X'.repeat(190) + ' 東京 🚀'})
  await choose(page,{name:'PRIVATE_FILE.jsonl',contents})
  await expect(page.getByRole('status')).toContainText('1 coincidencia')
  await page.getByRole('button',{name:'Informe compartible'}).click()
  const dialog = page.getByRole('dialog')
  const canvas = dialog.locator('#brief-image')
  await expect(canvas).toBeVisible()
  const drawn = () => page.evaluate(() => (window as unknown as {briefDrawn:string[]}).briefDrawn.join(' '))
  const clearDrawn = () => page.evaluate(() => { (window as unknown as {briefDrawn:string[]}).briefDrawn.length = 0 })
  const aggregateText = await drawn()
  expect(aggregateText).toContain('Solo cifras agregadas')
  expect(aggregateText).toContain('ERROR / FATAL')
  for (const value of [secret,service,date,'2026-01-01','PRIVATE_FILE']) expect(aggregateText).not.toContain(value)
  async function png() {
    const [file] = await Promise.all([page.waitForEvent('download'),dialog.getByRole('button',{name:'Descargar imagen'}).click()])
    expect(file.suggestedFilename()).toBe('loglens-resumen.png')
    const data = await readFile(await file.path())
    expect([...data.subarray(0,8)]).toEqual([137,80,78,71,13,10,26,10])
    expect(data.readUInt32BE(16)).toBe(await canvas.evaluate(c => (c as HTMLCanvasElement).width))
    expect(data.readUInt32BE(20)).toBe(await canvas.evaluate(c => (c as HTMLCanvasElement).height))
    expect(data.length).toBeGreaterThan(10000)
    const preview = await canvas.evaluate(c => (c as HTMLCanvasElement).toDataURL('image/png').split(',')[1])
    // Pixel-equivalent image; browsers may choose different PNG compression.
    const equal = await page.evaluate(async ({a,b}) => {
      const load = (base64:string) => new Promise<HTMLImageElement>((resolve,reject) => {
        const img = new Image(); img.onload=()=>resolve(img); img.onerror=reject; img.src='data:image/png;base64,'+base64
      })
      const [left,right] = await Promise.all([load(a),load(b)])
      const pixels = (img:HTMLImageElement) => {
        const tmp=document.createElement('canvas'); tmp.width=img.naturalWidth; tmp.height=img.naturalHeight
        const ctx=tmp.getContext('2d')!;ctx.drawImage(img,0,0);return ctx.getImageData(0,0,tmp.width,tmp.height).data
      }
      const x=pixels(left),y=pixels(right)
      return x.length===y.length && x.every((p,i)=>p===y[i]) && x.some(p=>p!==255)
    },{a:preview,b:data.toString('base64')})
    expect(equal).toBe(true)
    return data
  }
  const aggregate = await png()
  await clearDrawn()
  await dialog.getByLabel('Incluir contexto:',{exact:false}).check()
  await expect(dialog.locator('#brief-warning')).toBeVisible()
  expect(await drawn()).toContain(secret)
  expect(await drawn()).toContain(service)
  expect(await drawn()).toContain('2026-01-01')
  const context = await png()
  expect(context.equals(aggregate)).toBe(false)
  expect(context.readUInt32BE(20)).toBeGreaterThan(aggregate.readUInt32BE(20))
  await dialog.getByLabel('Incluir contexto:',{exact:false}).uncheck()
  expect(await png()).toEqual(aggregate)
  await page.keyboard.press('Escape')
  await expect(canvas).toBeHidden()
  await expect(page.locator('#brief-image')).toHaveJSProperty('width',1)
  await page.locator('#language').selectOption('en')
  await clearDrawn()
  await page.getByRole('button',{name:'Shareable report'}).click()
  expect(await drawn()).toContain('Aggregate figures only')
  await expect(page.getByRole('button',{name:'Download image'})).toBeEnabled()
})

test('V0.9.2: Pulse representa las proporciones reales y la selección vacía', async ({ page }) => {
  test.setTimeout(60_000)
  await page.addInitScript(() => {
    const arc = CanvasRenderingContext2D.prototype.arc
    const rect = CanvasRenderingContext2D.prototype.fillRect
    const state = { arcs: [] as number[], bars: [] as number[] }
    Object.defineProperty(window,'pulseGeometry',{value:state})
    CanvasRenderingContext2D.prototype.arc = function (...args) {
      if (this.canvas.id === 'brief-image') state.arcs.push(args[4] - args[3])
      return Reflect.apply(arc, this, args)
    }
    CanvasRenderingContext2D.prototype.fillRect = function (...args) {
      if (this.canvas.id === 'brief-image' && args[3] === 7) state.bars.push(args[2])
      return Reflect.apply(rect, this, args)
    }
  })
  await ready(page)
  await page.getByRole('button', {name:'Probar demo'}).click()
  await expect(page.getByRole('status')).toContainText('55000 coincidencias', {timeout:30_000})
  await page.getByRole('button', {name:'Informe compartible'}).click()
  await expect(page.locator('#brief-image')).toBeVisible()
  const geometry = () => page.evaluate(() => (window as unknown as {pulseGeometry:{arcs:number[];bars:number[]}}).pulseGeometry)
  const first = await geometry()
  await expect(page.locator('#brief-preview')).toContainText('Datos ficticios')
  expect(first.arcs).toHaveLength(4)
  expect(first.arcs[0]).toBeCloseTo(2*Math.PI)
  expect(first.arcs[1]).toBeCloseTo((55000-1032-181)/55000*2*Math.PI)
  expect(first.arcs[2]).toBeCloseTo(1032/55000*2*Math.PI)
  expect(first.arcs[3]).toBeCloseTo(181/55000*2*Math.PI)
  expect(first.bars).toHaveLength(2)
  expect(first.bars[1]/first.bars[0]).toBeCloseTo(9000/55000)
  await page.keyboard.press('Escape')
  await page.getByText('Filtros de búsqueda', {exact:true}).click()
  await page.getByLabel('Contiene').fill('absent-in-any-demo-row')
  await page.getByRole('button', {name:'Aplicar filtros'}).click()
  await expect(page.getByRole('status')).toHaveText('JSONL: 0 coincidencias · 0 descartes.', {timeout:20_000})
  await page.evaluate(() => {
    const state = (window as unknown as {pulseGeometry:{arcs:number[];bars:number[]}}).pulseGeometry
    state.arcs.length=0;state.bars.length=0
  })
  await page.getByRole('button', {name:'Informe compartible'}).click()
  await expect(page.locator('#brief-image')).toBeVisible()
  const empty = await geometry()
  expect(empty.arcs).toHaveLength(1)
  expect(empty.arcs[0]).toBeCloseTo(2*Math.PI)
  expect(empty.bars).toHaveLength(1)
  await expect(page.getByRole('button',{name:'Descargar imagen'})).toBeEnabled()
})

test('V0.9.3: incidencias agrupadas por patrón, detalle bajo demanda y cinco filas iniciales', async ({ page }) => {
  await ready(page)
  const rows = [
    ...Array.from({length:100},(_,i)=>'2026-01-01T10:'+String(i===99?59:0).padStart(2,'0')+':00Z WARN [worker] Reintento repetido'),
    ...Array.from({length:6},(_,i)=>'2026-01-01T10:01:00Z ERROR [api] Error distinto '+i),
  ]
  await choose(page,{name:'grouped.log',contents:rows.join('\n')})
  await expect(page.getByRole('status')).toContainText('106 coincidencias')
  await expect(page.locator('#activity-graph')).toBeVisible()
  await page.getByRole('button',{name:'Incidencias',exact:true}).click()
  const panel = page.locator('#priority-panel')
  await expect(panel).toBeVisible()
  await expect(panel.locator('.priority-list li')).toHaveCount(5)
  await expect(page.locator('#story')).toBeHidden()
  await expect(page.locator('#analytics')).toBeHidden()
  await expect(page.locator('#activity-graph')).toBeHidden()
  await panel.getByRole('button',{name:'Mostrar más patrones'}).click()
  await expect(panel.locator('.priority-list li')).toHaveCount(7)
  const repeated = panel.locator('.priority-list li').filter({hasText:'Reintento repetido'})
  await expect(repeated).toHaveCount(1)
  await expect(repeated.locator('.pattern-occurrences')).toHaveText('100 registros')
  await expect(repeated.locator('.pattern-time')).toContainText('10:00:00 UTC → 2026-01-01 10:59:00 UTC')
  await repeated.getByRole('button',{name:'Investigar patrón'}).click()
  await expect(page.locator('#explorer-panel')).toBeVisible()
  await expect(page.locator('.originals-toolbar')).toContainText('Registros 1–20 de 100')
})

test('V0.9.4: filtros rápidos por nivel y servicio, intervalos y restauración', async ({ page }) => {
  await ready(page)
  const rows = [
    '2026-01-01T10:00:00Z ERROR [api] Alpha',
    '2026-01-01T10:00:10Z ERROR [worker] Beta',
    '2026-01-01T10:01:00Z WARN [worker] Gamma',
    '2026-01-01T10:02:00Z INFO [api] Delta',
    '2026-01-01T10:03:00Z FATAL [worker] Omega',
  ]
  await choose(page,{name:'quick.log',contents:rows.join('\n')})
  await expect(page.getByRole('status')).toContainText('5 coincidencias')
  const levels = page.getByRole('group',{name:'Filtrar por nivel'})
  const service = page.getByLabel('Filtrar por servicio',{exact:true})
  await levels.getByRole('button',{name:'ERROR',exact:true}).click()
  await expect(page.getByRole('status')).toContainText('2 coincidencias')
  await service.selectOption('worker')
  await expect(page.getByRole('status')).toContainText('1 coincidencia')
  await expect(page.locator('#priority-panel .priority-list strong')).toHaveText(['Beta'])
  await expect(levels.getByRole('button',{name:'ERROR',exact:true})).toHaveAttribute('aria-pressed','true')
  await expect(service).toHaveValue('worker')
  await page.getByRole('button',{name:'Gráficas',exact:true}).click()
  await levels.getByRole('button',{name:'Todos',exact:true}).click()
  await expect(page.getByRole('status')).toContainText('3 coincidencias')
  await expect(page.locator('#activity-graph')).toBeVisible()
  await page.getByText('Ver intervalos y recuentos exactos',{exact:true}).click()
  await page.getByRole('row').filter({hasText:'2026-01-01T10:01:00Z'}).getByRole('button',{name:'Investigar intervalo'}).click()
  await expect(page.getByRole('status')).toContainText('1 coincidencia')
  await expect(page.locator('#priority-panel .priority-list strong')).toHaveText(['Gamma'])
  await expect(page.locator('#investigation')).toBeVisible()
  await page.getByRole('button',{name:'Volver a la selección anterior'}).click()
  await expect(page.getByRole('status')).toContainText('3 coincidencias')
  await expect(page.locator('#activity-graph')).toBeVisible()
  await expect(service).toHaveValue('worker')
  await page.getByRole('button',{name:'Quitar filtros',exact:true}).click()
  await expect(page.getByRole('status')).toContainText('5 coincidencias')
  await expect(service).toHaveValue('')
  await expect(levels.getByRole('button',{name:'Todos',exact:true})).toHaveAttribute('aria-pressed','true')
})

test('V0.9.6: gráficas iniciales, preferencias, japonés y movimiento reducido', async ({page}) => {
  test.setTimeout(60_000)
  await page.emulateMedia({colorScheme:'dark', reducedMotion:'reduce'})
  await ready(page)
  await page.locator('#language').selectOption('ja')
  await expect(page.locator('html')).toHaveAttribute('lang','ja')
  await expect(page.locator('#status')).toHaveText('準備完了。ファイルを選択してください。')
  await page.getByRole('button',{name:'デモを試す'}).click()
  await expect(page.locator('#status')).toHaveText('JSONL：55000件一致 · 0件除外。', {timeout:30_000})
  await expect(page.locator('#activity-graph')).toBeVisible()
  await expect(page.locator('.activity-plot svg')).toHaveCount(2)
  await expect(page.locator('.chart-total')).toHaveText(['55,000','1,213'])
  const timing = await page.locator('#engine-time').getAttribute('data-ms')
  for (const value of ['ocean','ember','iris','pulse']) {
    await page.locator('#palette').selectOption(value)
    await expect(page.locator('html')).toHaveAttribute('data-palette',value)
    await expect(page.locator('#engine-time')).toHaveAttribute('data-ms',timing!)
  }
  await page.locator('#palette').selectOption('iris')
  await page.locator('#theme').click()
  await expect(page.locator('html')).toHaveAttribute('data-theme','light')
  await page.getByRole('button',{name:'タイムライン', exact:true}).click()
  await expect(page.locator('#story')).toBeVisible()
  await expect(page.locator('#story')).toContainText('発生したこと')
  await expect(page.locator('#story')).toContainText('Queue response delayed')
  expect(await page.locator('#story').evaluate(node=>getComputedStyle(node).animationDuration)).toBe('0s')
  await page.getByRole('button',{name:'共有用レポート'}).click()
  await expect(page.locator('#brief-preview')).toContainText('解析レポート')
  await expect(page.locator('#brief-image')).toBeVisible()
  await page.keyboard.press('Escape')
  const [artifact] = await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Markdownを保存'}).click()])
  expect(await readFile(await artifact.path(),'utf8')).toContain('# LogLens · レポート')
  expect(await page.evaluate(()=>Object.fromEntries(Object.entries(localStorage)))).toEqual({'loglens.language':'ja','loglens.palette':'iris','loglens.theme':'light'})
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang','ja')
  await expect(page.locator('#palette')).toHaveValue('iris')
  await expect(page.locator('html')).toHaveAttribute('data-theme','light')
  await expect(page.locator('#status')).toHaveText('準備完了。ファイルを選択してください。')
  await page.getByLabel('ログファイル').setInputFiles({name:'bad.csv',mimeType:'text/csv',buffer:Buffer.from('id,other\n1,2')})
  await expect(page.locator('#status')).toContainText('CSVヘッダーが不正')
})

test('V0.9.7: radar exacto, navegación por teclado y términos sin traducir', async ({page}) => {
  await ready(page)
  await choose(page, {name:'radar.log',contents:[
    '2026-01-01T10:00:00Z INFO [api] Inicio',
    '2026-01-01T10:01:00Z WARN [api] Aviso',
    '2026-01-01T10:02:00Z ERROR [api] Error',
    '2026-01-01T10:02:01Z FATAL [api] Fatal',
    '2026-01-01T10:05:00Z ERROR [api] Otro',
    'ERROR sin fecha',
  ].join('\n')})
  await expect(page.locator('#status')).toContainText('6 coincidencias')
  await expect(page.locator('#activity-graph')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('translate','no')
  await expect(page.locator('.app-footer')).toContainText('Blood / WebAssembly')
  await expect(page.locator('.diagnosis-stats dt')).toHaveText(['Registros','ERROR / FATAL','WARN','Repeticiones'])
  const radar = page.locator('.incident-radar')
  await expect(radar.locator('.radar-fraction')).toHaveText('2 / 3')
  await expect(radar.locator('.radar-share strong')).toContainText('66,7')
  await expect(radar.locator('.radar-column')).toHaveCount(3)
  const priority = radar.locator('[data-priority="true"]')
  await expect(priority).toHaveAttribute('aria-label',/10:02:00 UTC · 1 FATAL · 1 ERROR · 0 WARN/)
  await expect(priority).toHaveAttribute('tabindex','0')
  await priority.focus()
  await page.keyboard.press('ArrowRight')
  await expect(radar.locator('[tabindex="0"]')).toHaveAttribute('aria-label',/10:05:00 UTC/)
  await page.keyboard.press('Enter')
  await expect(page.locator('#status')).toContainText('1 coincidencia')
  await expect(page.locator('#priority-panel')).toBeVisible()
  await page.getByRole('button',{name:'Volver a la selección anterior'}).click()
  await expect(page.locator('#status')).toContainText('6 coincidencias')
  await expect(radar).toBeVisible()
  await page.locator('#language').selectOption('ja')
  await expect(radar).toContainText('インシデントレーダー')
  await expect(page.locator('.diagnosis-stats dt')).toHaveText(['ログ数','ERROR / FATAL','WARN','重複'])
  await expect(page.locator('.app-footer')).toContainText('Blood / WebAssembly')
  await page.locator('#language').selectOption('en')
  await expect(radar).toContainText('Incident radar')
  await expect(radar.locator('.radar-fraction')).toHaveText('2 / 3')
  await page.locator('#language').selectOption('es')
  await choose(page,{name:'clean.log',contents:'2026-01-01T11:00:00Z INFO [api] Normal'})
  await expect(page.locator('#status')).toContainText('1 coincidencia')
  await expect(radar).toHaveCount(0)
})
