import { t } from './i18n'
import { mountActivityCharts } from './activity-chart'
import { summary, chronology, disclosure, element } from './dashboard'
import { narrative } from './narrative'
import { action, table, type Select } from './report-ui'
import { statistics } from './statistics'
import { originals } from './originals'
import type { Bucket, Report } from './protocol'

type Target = 'story' | 'activity-graph' | 'analytics' | 'explorer-panel'
function targetView(target: Target): string {
  return target === 'analytics' ? 'statistics' : target === 'explorer-panel' ? 'originals' : 'activity'
}

export function showReportTarget(root: HTMLElement, target: Target, scroll = false): void {
  root.dataset.reportTarget = target
  for (const pane of root.querySelectorAll<HTMLElement>('[data-report-pane]')) {
    pane.hidden = pane.dataset.reportPane !== targetView(target)
  }
  for (const button of root.querySelectorAll<HTMLButtonElement>('.report-nav button')) {
    button.setAttribute('aria-pressed', String(button.getAttribute('aria-controls') === target))
  }
  if (!scroll) return
  const node = root.querySelector<HTMLElement>('#' + target)
  if (node instanceof HTMLDetailsElement) node.open = true
  if (node) {
    node.tabIndex = -1
    node.scrollIntoView({block:'start'})
    node.focus({preventScroll:true})
  }
}

let disposeCharts: (() => void) | undefined
export function disposeActivityCharts(): void { disposeCharts?.(); disposeCharts = undefined }

export function renderReport(root: HTMLElement, report: Report, storyDetail: boolean, select: Select): void {
  disposeActivityCharts()
  const expanded = new Set(Array.from(root.querySelectorAll<HTMLDetailsElement>("details[data-story-line][open]"), d => d.dataset.storyLine ?? ""))
  const otherOpen = root.querySelector<HTMLDetailsElement>("#other-events")?.open ?? false
  const groupsOpen = root.querySelector<HTMLDetailsElement>("#all-patterns")?.open ?? false
  const target = (root.dataset.reportTarget ?? "story") as Target
  const selectBucket = (bucket: Bucket) => select({window:{fromUtc:bucket.startUtc,toUtc:bucket.endUtc ?? '',label:'Intervalo de la gráfica'}})
  const exact = table(t("Cronología UTC · intervalos de ", "UTC timeline · intervals of ") + report.bucketMinutes + ' min',
    [t("Inicio UTC", "UTC start"), t("Registros", "Records"), 'WARN', 'ERROR', 'FATAL', t("Acción", "Action")],
    report.timeline.map(b => [b.startUtc + (b.clipped ? t(" (borde recortado)", " (clipped edge)") : ''), b.count, b.warn, b.error, b.fatal, action(t("Investigar intervalo", "Investigate interval"), () => selectBucket(b))]))
  const graph = disclosure(t("Gráfica de actividad · investigar intervalos", "Activity chart · investigate intervals"), chronology(report, exact, (bucket, label) => action(label, () => selectBucket(bucket))), root.querySelector<HTMLDetailsElement>("#activity-graph")?.open ?? true)
  graph.id = "activity-graph"
  const navigation = element('nav')
  navigation.className = 'report-nav'
  navigation.setAttribute('aria-label', t('Navegación del informe', 'Report navigation'))
  for (const [id, label] of [['story', t('Cronología', 'Timeline')], ['activity-graph', t('Gráficas', 'Charts')], ['analytics', t('Estadísticas', 'Statistics')], ['explorer-panel', t('Originales', 'Originals')]] as const) {
    const link = element('button', label)
    link.type = 'button'
    link.setAttribute('aria-controls', id)
    link.setAttribute('aria-label', label)
    link.addEventListener('click', () => showReportTarget(root, id, true))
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
    select,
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
  const activityPane = element('div')
  activityPane.dataset.reportPane = 'activity'
  activityPane.append(story, graph)
  const statsPane = statistics(report,select)
  statsPane.dataset.reportPane = 'statistics'
  const groups = statsPane.querySelector<HTMLDetailsElement>('#all-patterns')
  if (groups) groups.open = groupsOpen
  const originalsPane = originals(report,storyDetail,select)
  originalsPane.dataset.reportPane = 'originals'
  workspace.append(activityPane,statsPane,originalsPane)
  root.replaceChildren(sidebar,workspace)
  showReportTarget(root,target)
  const chartContainer = graph.querySelector<HTMLElement>('.activity-charts')
  if (chartContainer) disposeCharts = mountActivityCharts(chartContainer, report, selectBucket)
}
