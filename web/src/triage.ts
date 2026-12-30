import { t, locale } from './i18n'
import { element } from './dashboard'
import { action, type Select } from './report-ui'
import type { Bucket, Finding, Report, ServiceDistribution } from './protocol'

const levelPriority = (level: string) => level === 'FATAL' ? 3 : level === 'ERROR' ? 2 : 1
const serious = (bucket: Pick<Bucket, "error" | "fatal">) => bucket.error + bucket.fatal
export const fmt = (n: number) => new Intl.NumberFormat(locale()).format(n)
export const utcLabel = (value: string) => value.replace('T', ' ').replace('Z', ' UTC')

export function rankedFindings(report: Report): Finding[] {
  return [...report.findings].sort((a, b) =>
    levelPriority(b.group.level) - levelPriority(a.group.level) || b.group.count - a.group.count
  )
}
export function priorityFindings(report: Report): Finding[] { return rankedFindings(report).slice(0, 3) }

export function priorityInterval(report: Report): Bucket | undefined {
  return [...report.timeline].filter(b => serious(b) + b.warn > 0)
    .sort((a, b) => serious(b) - serious(a) || b.warn - a.warn ||
      (a.startUtc < b.startUtc ? -1 : a.startUtc > b.startUtc ? 1 : 0))[0]
}

export function affectedServices(report: Report): ServiceDistribution[] {
  return report.services.filter(s => serious(s) + s.warn > 0)
    .sort((a, b) => serious(b) - serious(a) || b.warn - a.warn || a.name.localeCompare(b.name))
}
export const sourcePriorityLabel = (source: ServiceDistribution) => serious(source) > 0 ? t('Fuente con más errores y críticos', 'Source with most errors and critical records') : t('Fuente con más advertencias', 'Source with most warnings')
export const serviceLabel = (service: string) => service === '(sin servicio)' ? t('Sin servicio identificado', 'Unidentified service') : service

export function intervalCounts(bucket: Pick<Bucket, 'error' | 'fatal' | 'warn'>): string {
  return [bucket.fatal ? fmt(bucket.fatal) + ' FATAL' : '', bucket.error ? fmt(bucket.error) + ' ERROR' : '',
    bucket.warn ? fmt(bucket.warn) + ' WARN' : ''].filter(Boolean).join(' · ')
}

function observedRange(group: Finding['group']): string {
  if (!group.firstUtc) return t('Sin fecha reconocida', 'No recognized date')
  if (group.firstUtc === group.lastUtc || !group.lastUtc) return utcLabel(group.firstUtc)
  return utcLabel(group.firstUtc) + ' → ' + utcLabel(group.lastUtc)
}

export function priorityOverview(report: Report, select: Select): HTMLElement {
  const findings = rankedFindings(report)
  const interval = priorityInterval(report)
  const block = element('section')
  block.id = 'priority-panel'
  block.className = 'table-panel priority-overview'
  block.setAttribute('aria-label', t('Por dónde empezar', 'Where to start'))
  const heading = element('div')
  heading.className = 'priority-heading'
  heading.append(element('h3', t('Incidencias por patrón', 'Incidents by pattern')), element('small', fmt(report.findingCount) + t(' patrones distintos', ' distinct patterns')))
  block.append(heading)
  if (!findings.length) {
    const unknown = report.levels.find(level => level.name === 'UNKNOWN')?.count ?? 0
    const empty = element('p', !report.matched ? t('La selección está vacía.', 'The selection is empty.') :
      unknown ? t('Sin incidencias reconocidas; hay registros con nivel desconocido.', 'No recognized incidents; some records have unknown levels.') :
      t('No hay errores ni advertencias reconocidos.', 'No recognized errors or warnings.'))
    empty.className = 'priority-empty'
    block.append(empty)
    return block
  }
  const source = affectedServices(report)[0]
  const signalStrip = element('div')
  signalStrip.className = 'priority-signals'
  if (source) {
    const affected = element('div')
    affected.className = 'priority-source'
    const content = element('div')
    content.append(element('small', t('Servicio prioritario', 'Priority service')), element('strong', serviceLabel(source.name)), element('small', intervalCounts(source)))
    affected.append(content, action(t('Filtrar servicio', 'Filter service'), () => select({ quick: {service: source.name} })))
    signalStrip.append(affected)
  }
  if (interval) {
    const peak = element('div')
    peak.className = 'priority-interval'
    const text = element('div')
    text.append(element('small', t('Intervalo prioritario · ', 'Priority interval · ') + report.bucketMinutes + ' min'),
      element('strong', intervalCounts(interval)), element('time', utcLabel(interval.startUtc)))
    const inspect = action(t('Investigar pico', 'Investigate peak'), () => select({ window: {
      fromUtc: interval.startUtc, toUtc: interval.endUtc ?? '', label: 'Intervalo de la gráfica',
    } }))
    peak.append(text, inspect)
    signalStrip.append(peak)
  }
  block.append(signalStrip)
  const list = element('ol')
  list.className = 'priority-list'
  const makeRow = ({group}: Finding) => {
    const row = element('li')
    row.dataset.level = group.level
    const content = element('div')
    const meta = element('small', group.level + ' · ' + serviceLabel(group.service))
    meta.dataset.level = group.level
    const range = element('small', observedRange(group))
    range.className = 'pattern-time'
    content.append(meta, element('strong', group.template + (group.truncated ? '…' : '')), range)
    const controls = element('div')
    controls.className = 'priority-actions'
    const occurrences = element('span', fmt(group.count) + (group.count === 1 ? t(' registro', ' record') : t(' registros', ' records')))
    occurrences.className = 'pattern-occurrences'
    controls.append(occurrences, action(t('Investigar patrón', 'Investigate pattern'), () => select({ group: group.sampleLine })))
    row.append(content, controls)
    return row
  }
  let shown = Math.min(5, findings.length)
  list.append(...findings.slice(0, shown).map(makeRow))
  block.append(list)
  const footer = element('div')
  footer.className = 'pattern-footer'
  const count = element('small')
  const more = element('button', t('Mostrar más patrones', 'Show more patterns'))
  more.type = 'button'
  more.dataset.explorer = 'true'
  const update = () => {
    count.textContent = fmt(shown) + ' / ' + fmt(report.findingCount) + t(' patrones', ' patterns') +
      (report.findingCount > findings.length ? t(' · hasta 50 por nivel; filtra para acotar.', ' · up to 50 per level; filter to narrow.') : '')
    more.hidden = shown >= findings.length
  }
  more.addEventListener('click', () => {
    const next = Math.min(shown + 5, findings.length)
    list.append(...findings.slice(shown, next).map(makeRow))
    shown = next
    update()
  })
  update()
  footer.append(count, more)
  block.append(footer)
  return block
}
