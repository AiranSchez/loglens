import { t, locale } from './i18n'
import { defineChart, mountChart, rect } from '@tanstack/charts'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { scaleUtc } from '@tanstack/charts/scales/time'
import { tooltip } from '@tanstack/charts/tooltip'
import type { Bucket, Report } from './protocol'

const number = () => new Intl.NumberFormat(locale())
const date = () => new Intl.DateTimeFormat(locale(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })
const clock = () => new Intl.DateTimeFormat(locale(), { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })
const fullDate = (ms: number) => new Date(ms).toISOString().replace('T', ' ').slice(0, 16) + ' UTC'

type Interval = { bucket: Bucket; start: number; end: number }
type ChartRow = Interval & { left: Date; right: Date; middle: Date }
type Window = { start: number; end: number }

export function mountActivityCharts(container: HTMLElement, report: Report, select: (bucket: Bucket) => void): () => void {
  const step = report.bucketMinutes * 60_000
  const intervals: Interval[] = report.timeline.map(bucket => ({
    bucket, start: Date.parse(bucket.startUtc), end: bucket.endUtc ? Date.parse(bucket.endUtc) : Date.parse(bucket.startUtc) + step,
  })).filter(row => Number.isFinite(row.start) && Number.isFinite(row.end) && row.end > row.start)
  if (!intervals.length) {
    container.textContent = t("No hay intervalos representables en la gráfica.", "No plottable intervals.")
    return () => {}
  }
  const extent = { start: intervals[0].start, end: intervals.at(-1)!.end }
  let range = { ...extent }
  const duration = () => range.end - range.start
  const fullDuration = extent.end - extent.start
  const controls = document.createElement('div')
  controls.className = 'activity-controls'
  controls.setAttribute('role', 'group')
  controls.setAttribute('aria-label', t("Zoom temporal de las gráficas", "Chart time zoom"))
  const button = (label: string, run: () => void) => {
    const node = document.createElement('button')
    node.type = 'button'
    node.textContent = label
    node.addEventListener('click', run)
    controls.append(node)
    return node
  }
  function setRange(start: number, span: number) {
    span = Math.min(fullDuration, Math.max(step, Math.round(span / step) * step))
    start = extent.start + Math.round((start - extent.start) / step) * step
    start = Math.max(extent.start, Math.min(extent.end - span, start))
    range = { start, end: start + span }
    update()
  }
  const previous = button(t("← Anterior", "← Previous"), () => setRange(range.start - duration(), duration()))
  const closer = button(t("Acercar +", "Zoom in +"), () => setRange(range.start + duration() / 4, duration() / 2))
  const farther = button(t("Alejar −", "Zoom out −"), () => setRange(range.start - duration() / 2, duration() * 2))
  const next = button(t("Siguiente →", "Next →"), () => setRange(range.end, duration()))
  const reset = button(t("Restablecer zoom", "Reset zoom"), () => setRange(extent.start, fullDuration))
  const period = document.createElement('p')
  period.className = 'activity-range'
  period.setAttribute('aria-live', 'polite')
  const toolbar = document.createElement('div')
  toolbar.className = 'activity-toolbar'
  toolbar.append(period, controls)
  container.append(toolbar)

  const charts = [false, true].map(incidents => {
    const panel = document.createElement('div')
    panel.className = 'activity-chart'
    panel.dataset.kind = incidents ? 'incidents' : 'volume'
    const heading = document.createElement('h4')
    const title = incidents ? t("Errores y advertencias", "Errors and warnings") : t("Todos los registros", "All records")
    heading.textContent = title
    const chartHead = document.createElement('div')
    chartHead.className = 'activity-chart-heading'
    const label = document.createElement('div')
    const eyebrow = document.createElement('small')
    eyebrow.textContent = incidents ? t('Incidencias por intervalo', 'Incident activity') : t('Volumen por intervalo', 'Log activity')
    label.append(eyebrow, heading)
    const value = document.createElement('strong')
    value.className = 'chart-total'
    chartHead.append(label, value)
    const plot = document.createElement('div')
    plot.className = 'activity-plot'
    panel.append(chartHead, plot)
    container.append(panel)

    const options = () => {
      const rows: ChartRow[] = intervals
        .filter(row => row.start < range.end && row.end > range.start)
        .map(row => {
          const start = Math.max(row.start, range.start), end = Math.min(row.end, range.end)
          return { ...row, left: new Date(start), right: new Date(end), middle: new Date((start + end) / 2) }
        })
      value.textContent = number().format(rows.reduce((sum, row) => sum + (incidents ? row.bucket.warn + row.bucket.error + row.bucket.fatal : row.bucket.count), 0))
      value.dataset.severity = incidents && rows.some(row => row.bucket.error + row.bucket.fatal) ? 'error' : incidents && rows.some(row => row.bucket.warn) ? 'warn' : ''
      value.title = incidents ? t('Advertencias y errores con fecha','warnings and errors with timestamps') : t('Registros con fecha','records with timestamps')
      const normal = (row: ChartRow) => incidents ? 0 : row.bucket.count - row.bucket.warn - row.bucket.error - row.bucket.fatal
      const warnings = (row: ChartRow) => normal(row) + row.bucket.warn
      const errors = (row: ChartRow) => warnings(row) + row.bucket.error + row.bucket.fatal
      const max = Math.max(1, ...rows.map(errors))
      const yStep = Math.max(1, Math.ceil(max / 4))
      const yMax = Math.ceil(max / yStep) * yStep
      const yTicks = Array.from({ length: yMax / yStep + 1 }, (_, i) => i * yStep)
      const xStep = Math.max(step, Math.ceil(duration() / 6 / step) * step)
      const xTicks = Array.from({ length: Math.floor(duration() / xStep) + 1 }, (_, i) => new Date(range.start + i * xStep))
      const mark = (name: string, color: string, base: (r: ChartRow) => number, top: (r: ChartRow) => number) =>
        rect(rows.filter(row => top(row) > base(row)), {
          id: name, key: row => row.bucket.startUtc, x: 'middle', x1: 'left', x2: 'right', y: top, y1: base, y2: top,
          fill: color, inset: 0.4, radius: 2,
        })
      return {
        definition: defineChart({
          marks: [
            mark(t("Actividad", "Activity"), 'var(--activity)', () => 0, normal),
            mark('WARN', 'var(--warn)', normal, warnings),
            mark('ERROR / FATAL', 'var(--error)', warnings, errors),
          ],
          margin: { left: 50, right: 42, top: 12, bottom: 30 },
          scales: {
            x: { scale: scaleUtc().domain([new Date(range.start), new Date(range.end)]),
              viewport: { domain: [new Date(range.start), new Date(range.end)] },
              axis: { ticks: { values: xTicks, format: (value: Date) => (duration() < 86_400_000 ? clock() : date()).format(value) } } },
            y: { scale: scaleLinear().domain([0, yMax]), grid: true,
              viewport: { domain: [0, yMax] },
              axis: { ticks: { values: yTicks, format: (value: number) => number().format(value) } } },
          },
          tooltip: {
            use: tooltip, sticky: false, className: 'activity-tooltip',
            format: point => {
              const b = point.datum.bucket
              return fullDate(point.datum.start) + '\n' + number().format(b.count) + t(" registros · ", " records · ") +
                number().format(b.warn) + ' WARN · ' + number().format(b.error + b.fatal) + ' ERROR/FATAL'
            },
          },
          maxFocusDistance: 10,
        }),
        height: 228,
        ariaLabel: title + t(" por intervalo UTC. Flechas para explorar, Intro para investigar.", " per UTC interval. Arrow keys to explore, Enter to investigate."),
        onSelect: (point: { datum: ChartRow } | null) => { if (point) select(point.datum.bucket) },
      }
    }
    const host = mountChart(plot, options())
    return { update: () => host.update(options()), destroy: () => host.destroy() }
  })

  function update() {
    period.textContent = fullDate(range.start) + ' → ' + fullDate(range.end)
    previous.disabled = range.start <= extent.start
    closer.disabled = duration() <= step
    farther.disabled = duration() >= fullDuration
    next.disabled = range.end >= extent.end
    reset.disabled = duration() >= fullDuration
    for (const chart of charts) chart.update()
  }
  update()
  return () => { for (const chart of charts) chart.destroy() }
}
