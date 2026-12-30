import { t, locale } from './i18n'
import { element } from './dashboard'
import { action, type Select } from './report-ui'
import type { Bucket, Finding, Report, ServiceDistribution } from './protocol'

const levelPriority = (level: string) => level === 'FATAL' ? 3 : level === 'ERROR' ? 2 : 1
const serious = (bucket: Pick<Bucket, "error" | "fatal">) => bucket.error + bucket.fatal
export const fmt = (n: number) => new Intl.NumberFormat(locale()).format(n)
export const utcLabel = (value: string) => value.replace('T', ' ').replace('Z', ' UTC')

export function priorityFindings(report: Report): Finding[] {
  return [...report.findings].sort((a, b) =>
    levelPriority(b.group.level) - levelPriority(a.group.level) || b.group.count - a.group.count
  ).slice(0, 3)
}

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

export function priorityOverview(report: Report, select: Select): HTMLElement | undefined {
  const findings = priorityFindings(report)
  const interval = priorityInterval(report)
  if (!findings.length && !interval) return
  const block = element('section')
  block.className = 'priority-overview'
  block.setAttribute('aria-label', t('Por dónde empezar', 'Where to start'))
  block.append(element('h4', t('Por dónde empezar', 'Where to start')))
  const intro = element('p', t('Patrones por gravedad y frecuencia; son pistas para investigar, no causas demostradas.', 'Patterns ranked by severity and frequency; clues to investigate, not proven causes.'))
  intro.className = 'muted'
  block.append(intro)
  const source = affectedServices(report)[0]
  if (source) {
    const affected = element('p', sourcePriorityLabel(source) + ': ')
    affected.className = 'priority-source'
    affected.append(element('strong', serviceLabel(source.name)), document.createTextNode(' · ' + intervalCounts(source)))
    block.append(affected)
  }
  const list = element('ol')
  list.className = 'priority-list'
  for (const { group } of findings) {
    const row = element('li')
    const content = element('div')
    const meta = element('small', group.level + ' · ' + fmt(group.count) + (group.count === 1 ? t(' registro · ', ' record · ') : t(' registros · ', ' records · ')) + serviceLabel(group.service))
    meta.dataset.level = group.level
    content.append(meta, element('strong', group.template + (group.truncated ? '…' : '')))
    const button = action(t('Investigar patrón', 'Investigate pattern'), () => select({ group: group.sampleLine }))
    row.append(content, button)
    list.append(row)
  }
  block.append(list)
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
    block.append(peak)
  }
  return block
}
