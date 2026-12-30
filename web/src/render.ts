import { mountActivityCharts } from './activity-chart'
import { diagnosisName } from './markdown'
import { summary, findings, chronology, disclosure } from './dashboard'
import { narrative } from './narrative'
import type { Bucket, Count, Report, StoryMode, InvestigationWindow } from './protocol'

function element<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string | number): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (text !== undefined) node.textContent = String(text)
  return node
}

function table(title: string, headings: string[], rows: (number | string | HTMLElement)[][]): HTMLElement {
  const panel = element('div')
  panel.className = 'table-panel'
  const scroll = element('div')
  scroll.className = 'table-scroll'
  scroll.tabIndex = 0
  scroll.setAttribute('role', 'region')
  scroll.setAttribute('aria-label', title)
  const grid = element('table')
  grid.createCaption().textContent = title
  const header = grid.createTHead().insertRow()
  for (const heading of headings) {
    const th = element('th', heading)
    th.scope = 'col'
    header.append(th)
  }
  const body = grid.createTBody()
  for (const values of rows) {
    const row = body.insertRow()
    for (const value of values) {
      const cell = row.insertCell()
      if (value instanceof HTMLElement) cell.append(value)
      else cell.textContent = String(value)
    }
  }
  scroll.append(grid)
  panel.append(scroll)
  return panel
}

function counts(title: string, name: string, entries: Count[], matched: number): HTMLElement {
  return table(title, [name, 'Coincidencias'], entries.map(item => {
    const number = element('div', item.count)
    const bar = element('div')
    bar.className = 'bar'
    bar.style.width = matched === 0 ? '0%' : `${100 * item.count / matched}%`
    bar.setAttribute('aria-hidden', 'true')
    number.append(bar)
    return [item.name, number]
  }))
}

function empty(title: string): HTMLElement {
  const paragraph = element('p', title)
  paragraph.className = 'muted'
  return paragraph
}

type ExplorerSelection = { group?: number; page?: number; detail?: number; storyPage?: number; storyDetail?: number; correlation?: number; storyMode?: StoryMode; window?: InvestigationWindow; trace?: number }

function action(label: string, run: () => void, boundary = false): HTMLButtonElement {
  const button = element('button', label)
  button.type = 'button'
  button.dataset.explorer = 'true'
  button.dataset.boundary = String(boundary)
  button.disabled = boundary
  button.addEventListener('click', run)
  return button
}

let disposeCharts: (() => void) | undefined
export function disposeActivityCharts(): void { disposeCharts?.(); disposeCharts = undefined }

export function renderReport(root: HTMLElement, report: Report, storyDetail: boolean, select: (selection: ExplorerSelection) => void): void {
  disposeActivityCharts()
  const expanded = new Set(Array.from(root.querySelectorAll<HTMLDetailsElement>("details[data-story-line][open]"), d => d.dataset.storyLine ?? ""))
  const otherOpen = root.querySelector<HTMLDetailsElement>("#other-events")?.open ?? false
  const analyticsOpen = root.querySelector<HTMLDetailsElement>("#analytics")?.open ?? false
  const wasExploring = root.querySelector<HTMLDetailsElement>('#explorer-panel')?.open ?? false
  const investigate = (line: number) => action('Investigar', () => select({ group: line }))
  const split = element('div')
  split.className = 'split'
  split.append(counts('Niveles', 'Nivel', report.levels, report.matched))
  const selectBucket = (bucket: Bucket) => select({window:{fromUtc:bucket.startUtc,toUtc:bucket.endUtc ?? '',label:'Intervalo de la gráfica'}})
  const exact = table('Cronología UTC · intervalos de ' + report.bucketMinutes + ' min',
    ['Inicio UTC', 'Registros', 'WARN', 'ERROR', 'FATAL', 'Acción'],
    report.timeline.map(b => [b.startUtc + (b.clipped ? ' (borde recortado)' : ''), b.count, b.warn, b.error, b.fatal, action('Investigar intervalo', () => selectBucket(b))]))
  const overview = element('div')
  overview.className = 'overview-grid'
  overview.append(findings(report, investigate))
  const graph = disclosure("Gráfica de actividad · investigar intervalos", chronology(report, exact, (bucket, label) => action(label, () => selectBucket(bucket))), root.querySelector<HTMLDetailsElement>("#activity-graph")?.open ?? true)
  graph.id = "activity-graph"
  root.replaceChildren(summary(report), graph, narrative(report, {
    open: line => { const button = action("Ver original", () => select({storyDetail: line})); button.dataset.storyOriginal = String(line); return button },
    close: () => action("Cerrar original", () => select({storyDetail: 0})),
    group: line => action("Ver patrón", () => select({group: line})),
    correlated: line => action("Ver todos los registros correlacionados", () => select({correlation: line})),
    trace: line => action("Ver traza", () => select({trace: line})),
    context: (window) => action("Ver contexto ± 1 min", () => select({window})),
    page: (label, page, boundary) => action(label, () => select({storyPage: page}), boundary),
    scope: (label, mode, active) => { const button = action(label, () => select({storyMode: mode}), active); button.setAttribute("aria-pressed", String(active)); return button },
    expanded, otherOpen, detail: storyDetail ? report.detail : null, detailRaw: storyDetail ? report.detailRaw : null, detailRawTruncated: report.detailRawTruncated,
  }))
  const chartContainer = graph.querySelector<HTMLElement>('.activity-charts')
  if (chartContainer) disposeCharts = mountActivityCharts(chartContainer, report, selectBucket)
  const repeated = element('section')
  repeated.className = 'table-panel'
  repeated.append(element('h3', 'Mensajes más repetidos'))
  const repeats = report.groups.filter(g => g.count > 1).slice(0, 5)
  if (!repeats.length) repeated.append(empty('No hay mensajes o plantillas repetidos.'))
  for (const group of repeats) {
    const row = element('article')
    row.className = 'finding'
    row.append(element('strong', group.count + ' veces · ' + group.level + ' · ' + group.service),
      element('p', group.template + (group.truncated ? ' …' : '')), investigate(group.sampleLine))
    repeated.append(row)
  }
  split.append(repeated)
  const analytics = element("div")
  analytics.append(overview, split)
  const analyticsPanel = disclosure("Estadísticas: gráficas, incidencias por tipo y niveles", analytics, analyticsOpen)
  analyticsPanel.id = "analytics"
  root.append(analyticsPanel)
  root.append(disclosure('Servicios', counts('Servicios', 'Servicio', report.services, report.matched)))
  root.append(disclosure('Todos los grupos · ' + Math.min(20, report.groupCount) + ' de ' + report.groupCount, report.groups.length ? table('Grupos · ' + report.groups.length + ' de ' + report.groupCount,
    ['Nivel', 'Servicio', 'Plantilla', 'Coincidencias', 'Línea', 'Primera UTC', 'Última UTC', 'Acción'],
    report.groups.map(g => [g.level, g.service, g.template + (g.truncated ? ' … (recortada)' : ''),
      g.count, g.sampleLine, g.firstUtc ?? '—', g.lastUtc ?? '—', action('Ver registros', () => select({ group: g.sampleLine }))])) : empty('No hay grupos.')))
  const explorer = element('section')
  explorer.className = 'table-panel'
  explorer.id = 'log-explorer'
  explorer.append(element('h3', 'Explorador de logs'))
  const controls = element('div')
  controls.className = 'actions'
  const start = report.page * 20
  controls.append(element('span', report.rowCount ? `Registros ${start + 1}–${Math.min(start + 20, report.rowCount)} de ${report.rowCount}` : 'No hay registros.'))
  if (report.groupLine) {
    controls.append(element('span', report.groupByTrace ? `Traza de la línea ${report.groupLine}` : report.groupByCorrelation ? `Identificador correlacionado de la línea ${report.groupLine}` : `Grupo de la línea ${report.groupLine}`),
      action('Todos los grupos', () => select({ group: 0 })))
  }
  controls.append(action('Anterior', () => select({ page: report.page - 1 }), report.page === 0),
    action('Siguiente', () => select({ page: report.page + 1 }), start + 20 >= report.rowCount))
  explorer.append(controls)
  if (report.rows.length) explorer.append(table('Registros', ['Línea', 'Fecha UTC', 'Nivel', 'Servicio', 'Mensaje original', 'Acción'],
    report.rows.map(row => [row.line, row.timeUtc ?? '—', row.level, row.service,
      row.message + (row.truncated ? ' …' : ''), action('Detalle', () => select({ detail: row.line }))])))
  if (report.detail && !storyDetail) {
    const panel = element('div')
    panel.className = 'log-detail'
    panel.append(element('h3', `Detalle · línea ${report.detail.line}`),
      element('pre', report.detail.message + (report.detail.truncated ? ' … (recortado)' : '')),
      element('h3', 'Registro original'),
      element('pre', (report.detailRaw ?? '—') + (report.detailRawTruncated ? ' … (recortado)' : '')),
      action('Cerrar detalle', () => select({ detail: 0 })))
    explorer.append(panel)
  }
  const explorerPanel = disclosure('Explorador de logs · ' + report.rowCount + ' registros', explorer, Boolean(wasExploring || report.groupLine || report.page || (!storyDetail && report.detail)))
  explorerPanel.id = 'explorer-panel'
  root.append(explorerPanel)
  if (report.diagnostics.length) {
    root.append(table('Ejemplos de avisos y descartes', ['Diagnóstico', 'Línea', 'Byte'],
      report.diagnostics.map(d => [diagnosisName[d.code], d.line ?? '—', d.byteOffset ?? '—'])))
  }
}
