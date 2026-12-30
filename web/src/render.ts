import { t } from './i18n'
import { mountActivityCharts } from './activity-chart'
import { summary, chronology, disclosure, element } from './dashboard'
import { narrative } from './narrative'
import { action, table, type Select } from './report-ui'
import { statistics } from './statistics'
import { originals } from './originals'
import { priorityOverview, serviceLabel } from './triage'
import type { Bucket, Query, Report } from './protocol'

type Target = 'priority-panel' | 'story' | 'activity-graph' | 'analytics' | 'explorer-panel'

export function showReportTarget(root: HTMLElement, target: Target, focus = false): void {
  root.dataset.reportTarget = target
  for (const pane of root.querySelectorAll<HTMLElement>('[data-report-pane]')) pane.hidden = pane.dataset.reportPane !== target
  for (const button of root.querySelectorAll<HTMLButtonElement>('.report-nav button')) {
    button.setAttribute('aria-pressed', String(button.getAttribute('aria-controls') === target))
  }
  if (target === 'activity-graph') mountCharts?.()
  if (!focus) return
  const node = root.querySelector<HTMLElement>('#' + target)
  if (node instanceof HTMLDetailsElement) node.open = true
  if (node) {
    node.tabIndex = -1
    node.scrollIntoView({block:"nearest"})
    node.focus({preventScroll:true})
  }
}

let disposeCharts: (() => void) | undefined
let mountCharts: (() => void) | undefined
export function disposeActivityCharts(): void { disposeCharts?.(); disposeCharts = mountCharts = undefined }

function quickFilters(report: Report, applied: Query, select: Select): HTMLElement {
  const bar = element('div')
  bar.className = 'quick-filters'
  const severity = element('div')
  severity.className = 'quick-levels'
  severity.setAttribute('role', 'group')
  severity.setAttribute('aria-label', t('Filtrar por nivel', 'Filter by level'))
  for (const level of ['', 'ERROR', 'FATAL', 'WARN', 'INFO', 'DEBUG', 'TRACE', 'UNKNOWN']) {
    if (level && !['ERROR','FATAL','WARN'].includes(level) && level !== applied.level) continue
    const button = action(level || t('Todos', 'All'), () => select({quick:{level}}))
    button.dataset.level = level
    button.setAttribute('aria-pressed', String(applied.level === level))
    severity.append(button)
  }
  const service = element('select')
  service.setAttribute('aria-label', t('Filtrar por servicio', 'Filter by service'))
  service.dataset.explorer = 'true'
  service.append(new Option(t('Todos los servicios','All services'), ''))
  for (const entry of report.services) service.append(new Option(serviceLabel(entry.name), entry.name))
  service.value = applied.service
  service.addEventListener('change', () => select({quick:{service:service.value}}))
  bar.append(severity, service)
  if (applied.level || applied.service || applied.contains || applied.fromUtc || applied.toUtc) {
    const other = element('small', [
      applied.contains ? t('Texto aplicado','Text filter applied') : '',
      applied.fromUtc || applied.toUtc ? t('Periodo acotado','Time range narrowed') : '',
    ].filter(Boolean).join(' · '))
    if (other.textContent) bar.append(other)
    bar.append(action(t('Quitar filtros','Clear filters'), () => select({resetQuick:true})))
  }
  return bar
}

export function renderReport(root: HTMLElement, report: Report, applied: Query, storyDetail: boolean, select: Select): void {
  disposeActivityCharts()
  const expanded = new Set(Array.from(root.querySelectorAll<HTMLDetailsElement>("details[data-story-line][open]"), d => d.dataset.storyLine ?? ""))
  const otherOpen = root.querySelector<HTMLDetailsElement>("#other-events")?.open ?? false
  const groupsOpen = root.querySelector<HTMLDetailsElement>("#all-patterns")?.open ?? false
  const target = (root.dataset.reportTarget ?? "priority-panel") as Target
  const selectBucket = (bucket: Bucket) => select({window:{fromUtc:bucket.startUtc,toUtc:bucket.endUtc ?? '',label:'Intervalo de la gráfica'}})
  const exact = table(t("Cronología UTC · intervalos de ", "UTC timeline · intervals of ") + report.bucketMinutes + ' min',
    [t("Inicio UTC", "UTC start"), t("Registros", "Records"), 'WARN', 'ERROR', 'FATAL', t("Acción", "Action")],
    report.timeline.map(b => [b.startUtc + (b.clipped ? t(" (borde recortado)", " (clipped edge)") : ''), b.count, b.warn, b.error, b.fatal, action(t("Investigar intervalo", "Investigate interval"), () => selectBucket(b))]))
  const graph = chronology(report, exact, (bucket, label) => action(label, () => selectBucket(bucket)))
  graph.id = "activity-graph"
  const navigation = element('nav')
  navigation.className = 'report-nav'
  navigation.setAttribute('aria-label', t('Navegación del informe', 'Report navigation'))
  for (const [id, label] of [
    ['priority-panel', t('Incidencias', 'Incidents')], ['story', t('Cronología', 'Timeline')], ['activity-graph', t('Gráficas', 'Charts')],
    ['analytics', t('Estadísticas', 'Statistics')], ['explorer-panel', t('Originales', 'Originals')],
  ] as const) {
    const link = element('button', label)
    link.type = 'button'
    link.setAttribute('aria-controls', id)
    link.setAttribute('aria-label', label)
    link.addEventListener('click', () => showReportTarget(root, id, true))
    navigation.append(link)
  }
  const header = element('div')
  header.className = 'report-sidebar'
  header.append(summary(report), navigation, quickFilters(report, applied, select))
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
  const stats = statistics(report, select)
  const groups = stats.querySelector<HTMLDetailsElement>('#all-patterns')
  if (groups) groups.open = groupsOpen
  const original = originals(report,storyDetail,select)
  for (const panel of [priorityOverview(report, select), story, graph, stats, original]) {
    panel.dataset.reportPane = panel.id
    workspace.append(panel)
  }
  root.replaceChildren(header,workspace)
  const chartContainer = graph.querySelector<HTMLElement>('.activity-charts')
  mountCharts = chartContainer ? () => {
    if (!disposeCharts) disposeCharts = mountActivityCharts(chartContainer, report, selectBucket)
  } : undefined
  showReportTarget(root,target)
}
