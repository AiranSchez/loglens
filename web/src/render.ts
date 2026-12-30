import { t } from './i18n'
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
  return table(title, [name, t("Coincidencias", "Matches")], entries.map(item => {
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
  const investigate = (line: number) => action(t("Investigar", "Investigate"), () => select({ group: line }))
  const split = element('div')
  split.className = 'split'
  split.append(counts(t("Niveles", "Levels"), t("Nivel", "Level"), report.levels, report.matched))
  const selectBucket = (bucket: Bucket) => select({window:{fromUtc:bucket.startUtc,toUtc:bucket.endUtc ?? '',label:'Intervalo de la gráfica'}})
  const exact = table(t("Cronología UTC · intervalos de ", "UTC timeline · intervals of ") + report.bucketMinutes + ' min',
    [t("Inicio UTC", "UTC start"), t("Registros", "Records"), 'WARN', 'ERROR', 'FATAL', t("Acción", "Action")],
    report.timeline.map(b => [b.startUtc + (b.clipped ? t(" (borde recortado)", " (clipped edge)") : ''), b.count, b.warn, b.error, b.fatal, action(t("Investigar intervalo", "Investigate interval"), () => selectBucket(b))]))
  const overview = element('div')
  overview.className = 'overview-grid'
  overview.append(findings(report, investigate))
  const graph = disclosure(t("Gráfica de actividad · investigar intervalos", "Activity chart · investigate intervals"), chronology(report, exact, (bucket, label) => action(label, () => selectBucket(bucket))), root.querySelector<HTMLDetailsElement>("#activity-graph")?.open ?? true)
  graph.id = "activity-graph"
  const navigation = element('nav')
  navigation.className = 'report-nav'
  navigation.setAttribute('aria-label', t('Navegación del informe', 'Report navigation'))
  for (const [id, label] of [['story', t('Cronología', 'Timeline')], ['activity-graph', t('Gráficas', 'Charts')], ['analytics', t('Estadísticas', 'Statistics')], ['explorer-panel', t('Originales', 'Originals')]]) {
    const link = element('button', label)
    link.type = 'button'
    link.setAttribute('aria-controls', id)
    link.setAttribute('aria-label', label)
    link.addEventListener('click', () => {
      const target = root.querySelector<HTMLElement>('#' + id)
      if (target instanceof HTMLDetailsElement) target.open = true
      if (target) { target.tabIndex = -1; target.scrollIntoView({block:'start'}); target.focus({preventScroll:true}) }
    })
    navigation.append(link)
  }
  const sidebar = element('aside')
  sidebar.className = 'report-sidebar'
  sidebar.setAttribute('aria-label', t('Resumen y navegación', 'Summary and navigation'))
  const overviewSummary = summary(report)
  sidebar.append(navigation, overviewSummary)
  const workspace = element('div')
  workspace.className = 'report-workspace'
  const story = narrative(report, {
    open: line => { const button = action(t("Ver original", "View original"), () => select({storyDetail: line})); button.dataset.storyOriginal = String(line); return button },
    close: () => action(t("Cerrar original", "Close original"), () => select({storyDetail: 0})),
    group: line => action(t("Ver patrón", "View pattern"), () => select({group: line})),
    correlated: line => action(t("Ver todos los registros correlacionados", "View all correlated records"), () => select({correlation: line})),
    trace: line => action(t("Ver traza", "View trace"), () => select({trace: line})),
    context: (window) => action(t("Ver contexto ± 1 min", "View context ± 1 min"), () => select({window})),
    page: (label, page, boundary) => action(label, () => select({storyPage: page}), boundary),
    scope: (label, mode, active) => { const button = action(label, () => select({storyMode: mode}), active); button.setAttribute("aria-pressed", String(active)); return button },
    expanded, otherOpen, detail: storyDetail ? report.detail : null, detailRaw: storyDetail ? report.detailRaw : null, detailRawTruncated: report.detailRawTruncated,
  })
  workspace.append(story, graph)
  root.replaceChildren(sidebar, workspace)
  const chartContainer = graph.querySelector<HTMLElement>('.activity-charts')
  if (chartContainer) disposeCharts = mountActivityCharts(chartContainer, report, selectBucket)
  const repeated = element('section')
  repeated.className = 'table-panel'
  repeated.append(element('h3', t("Mensajes más repetidos", "Most repeated messages")))
  const repeats = report.groups.filter(g => g.count > 1).slice(0, 5)
  if (!repeats.length) repeated.append(empty(t("No hay mensajes o plantillas repetidos.", "No repeated messages or templates.")))
  for (const group of repeats) {
    const row = element('article')
    row.className = 'finding'
    row.append(element('strong', group.count + t(" veces · ", " times · ") + group.level + ' · ' + group.service),
      element('p', group.template + (group.truncated ? ' …' : '')), investigate(group.sampleLine))
    repeated.append(row)
  }
  split.append(repeated)
  const analytics = element("div")
  analytics.append(overview, split)
  const analyticsPanel = disclosure(t("Estadísticas: gráficas, incidencias por tipo y niveles", "Statistics: charts, incident types and levels"), analytics, analyticsOpen)
  analyticsPanel.id = "analytics"
  workspace.append(analyticsPanel)
  workspace.append(disclosure(t("Servicios", "Services"), counts(t("Servicios", "Services"), t("Servicio", "Service"), report.services, report.matched)))
  workspace.append(disclosure(t("Todos los grupos · ", "All groups · ") + Math.min(20, report.groupCount) + t(" de ", " of ") + report.groupCount, report.groups.length ? table(t("Grupos · ", "Groups · ") + report.groups.length + t(" de ", " of ") + report.groupCount,
    [t("Nivel", "Level"), t("Servicio", "Service"), t("Plantilla", "Template"), t("Coincidencias", "Matches"), t("Línea", "Line"), t("Primera UTC", "First UTC"), t("Última UTC", "Last UTC"), t("Acción", "Action")],
    report.groups.map(g => [g.level, g.service, g.template + (g.truncated ? t(" … (recortada)", " … (truncated)") : ''),
      g.count, g.sampleLine, g.firstUtc ?? '—', g.lastUtc ?? '—', action(t("Ver registros", "View records"), () => select({ group: g.sampleLine }))])) : empty(t("No hay grupos.", "No groups."))))
  const explorer = element('section')
  explorer.className = 'table-panel'
  explorer.id = 'log-explorer'
  explorer.append(element('h3', t("Explorador de logs", "Log explorer")))
  const controls = element('div')
  controls.className = 'actions'
  const start = report.page * 20
  controls.append(element('span', report.rowCount ? `${t("Registros","Records")} ${start + 1}–${Math.min(start + 20, report.rowCount)} ${t("de","of")} ${report.rowCount}` : t("No hay registros.", "No records.")))
  if (report.groupLine) {
    controls.append(element('span', report.groupByTrace ? `${t("Traza de la línea","Trace of line")} ${report.groupLine}` : report.groupByCorrelation ? `${t("Identificador correlacionado de la línea","Correlated identifier of line")} ${report.groupLine}` : `${t("Grupo de la línea","Group of line")} ${report.groupLine}`),
      action(t("Todos los grupos", "All groups"), () => select({ group: 0 })))
  }
  controls.append(action(t("Anterior", "Previous"), () => select({ page: report.page - 1 }), report.page === 0),
    action(t("Siguiente", "Next"), () => select({ page: report.page + 1 }), start + 20 >= report.rowCount))
  explorer.append(controls)
  if (report.rows.length) explorer.append(table(t("Registros", "Records"), [t("Línea", "Line"), t("Fecha UTC", "UTC timestamp"), t("Nivel", "Level"), t("Servicio", "Service"), t("Mensaje original", "Original message"), t("Acción", "Action")],
    report.rows.map(row => [row.line, row.timeUtc ?? '—', row.level, row.service,
      row.message + (row.truncated ? ' …' : ''), action(t("Detalle", "Detail"), () => select({ detail: row.line }))])))
  if (report.detail && !storyDetail) {
    const panel = element('div')
    panel.className = 'log-detail'
    panel.append(element('h3', `${t("Detalle · línea","Detail · line")} ${report.detail.line}`),
      element('pre', report.detail.message + (report.detail.truncated ? t(" … (recortado)", " … (truncated)") : '')),
      element('h3', t("Registro original", "Original record")),
      element('pre', (report.detailRaw ?? '—') + (report.detailRawTruncated ? t(" … (recortado)", " … (truncated)") : '')),
      action(t("Cerrar detalle", "Close detail"), () => select({ detail: 0 })))
    explorer.append(panel)
  }
  const explorerPanel = disclosure(t("Explorador de logs · ", "Log explorer · ") + report.rowCount + t(" registros", " records"), explorer, Boolean(wasExploring || report.groupLine || report.page || (!storyDetail && report.detail)))
  explorerPanel.id = 'explorer-panel'
  workspace.append(explorerPanel)
  if (report.diagnostics.length) {
    workspace.append(table(t("Ejemplos de avisos y descartes", "Examples of notices and rejected records"), [t("Diagnóstico", "Diagnostic"), t("Línea", "Line"), 'Byte'],
      report.diagnostics.map(d => [diagnosisName()[d.code], d.line ?? '—', d.byteOffset ?? '—'])))
  }
}
