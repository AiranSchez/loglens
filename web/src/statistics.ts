import { t, locale } from './i18n'
import { element, findings, disclosure } from './dashboard'
import { action, table, muted, type Select } from './report-ui'
import { diagnosisName } from './markdown'
import { affectedServices, serviceLabel } from './triage'
import type { Count, Report } from './protocol'

const number = (n: number) => n.toLocaleString(locale())
const percent = (n: number, total: number) => total ? 100 * n / total : 0
const percentage = (n: number, total: number) => {
  const share = percent(n, total)
  return share > 0 && share < .1 ? '< 0.1%' : share.toLocaleString(locale(), {maximumFractionDigits:1}) + '%'
}

function ranked(title: string, entries: Count[], total: number, levels = false): HTMLElement {
  const section = element('section')
  section.className = 'stat-distribution'
  section.append(element('h4', title))
  const sorted = (levels ? entries : [...entries].sort((a,b) => b.count - a.count || a.name.localeCompare(b.name))).filter(item => item.count > 0)
  if (!sorted.length) { section.append(muted(t('No hay registros.', 'No records.'))); return section }
  if (levels) {
    const strip = element('div')
    strip.className = 'level-strip'
    strip.setAttribute('aria-hidden','true')
    for (const item of sorted.filter(x => x.count > 0)) {
      const segment = element('span')
      segment.dataset.level = item.name
      segment.style.flexBasis = percent(item.count,total) + '%'
      strip.append(segment)
    }
    section.append(strip)
  }
  const list = (items: Count[]) => {
    const rows = element('ul')
    rows.className = 'rank-list'
    for(const item of items) {
      const row = element('li')
      const top = element('div')
      top.className = 'rank-label'
      const label = element('strong',item.name || '—')
      const value = element('div')
      value.append(element('strong',number(item.count)),element('small',percentage(item.count,total)))
      top.append(label,value)
      const track = element('div')
      track.className = 'rank-track'
      track.setAttribute('aria-hidden','true')
      const fill = element('span')
      if (levels) fill.dataset.level = item.name
      fill.style.width = percent(item.count,total) + '%'
      track.append(fill)
      row.append(top,track); rows.append(row)
    }
    return rows
  }
  section.append(list(sorted.slice(0,levels ? sorted.length : 6)))
  if (levels) {
    const absent = entries.filter(item => item.count === 0).map(item => item.name)
    if (absent.length) section.append(muted(t('Sin registros: ', 'No records: ') + absent.join(' · ')))
  }
  if (!levels && sorted.length > 6) section.append(disclosure(t('Ver otros ', 'Show another ') + (sorted.length-6) + t(' servicios',' services'), list(sorted.slice(6))))
  return section
}

function repeated(report: Report, select: Select): HTMLElement {
  const section = element('section')
  section.className = 'stat-patterns'
  section.append(element('h4',t('Mensajes más repetidos','Most repeated messages')))
  section.append(muted(t('Agrupados por nivel, servicio y mensaje o plantilla.','Grouped by level, service and message or template.')))
  const groups = report.groups.filter(g => g.count > 1).slice(0,5)
  if (!groups.length) section.append(muted(t('No hay mensajes o plantillas repetidos.','No repeated messages or templates.')))
  const list = element('ol')
  list.className = 'pattern-list'
  for (const group of groups) {
    const item = element('li')
    const count = element('strong',number(group.count) + '×')
    count.className = 'pattern-count'
    count.dataset.level = group.level
    const text = element('div')
    text.className = 'pattern-text'
    text.append(element('small',group.level + ' · ' + group.service),element('p',group.template + (group.truncated ? ' …' : '')))
    item.append(count,text,action(t('Investigar','Investigate'),() => select({group:group.sampleLine})))
    list.append(item)
  }
  section.append(list)
  return section
}

export function statistics(report: Report, select: Select): HTMLElement {
  const section = element('section')
  section.id = 'analytics'
  section.className = 'table-panel statistics-view'
  section.append(element('h3', t('Estadísticas', 'Statistics')),muted(t('Distribución de los registros de la selección actual. Los recuentos no equivalen a operaciones únicas.', 'Breakdown of records in the current selection. Counts do not represent unique operations.')))
  if (report.httpDerived) section.append(muted(t('Incluye niveles inferidos para respuestas HTTP: 1xx–3xx INFO, 4xx WARN y 5xx ERROR.', 'Includes inferred levels for HTTP responses: 1xx–3xx INFO, 4xx WARN and 5xx ERROR.')))
  const distributions = element('div')
  distributions.className = 'stat-distributions'
  distributions.append(ranked(t('Niveles','Levels'),report.levels,report.matched,true), ranked(t('Servicios','Services'),report.services,report.matched))
  section.append(distributions)
  const affected = affectedServices(report)
  if (affected.length) {
    const serviceTable = disclosure(t('Incidencias por servicio · ', 'Incidents by service · ') + affected.length,
      table(t('Incidencias por servicio', 'Incidents by service'), [t('Servicio', 'Service'), 'FATAL', 'ERROR', 'WARN', t('Total de registros', 'Total records')],
        affected.map(s => [serviceLabel(s.name), s.fatal, s.error, s.warn, s.count])), true)
    section.append(serviceTable)
  }
  const known = findings(report,line=>action(t('Investigar','Investigate'),()=>select({group:line})))
  section.append(known,repeated(report,select))
  const groups = disclosure(t('Todos los grupos · ','All groups · ') + Math.min(20,report.groupCount) + t(' de ',' of ') + report.groupCount,
    report.groups.length ? table(t('Grupos · ','Groups · ')+report.groups.length+t(' de ',' of ')+report.groupCount,
      [t('Nivel','Level'),t('Servicio','Service'),t('Plantilla','Template'),t('Coincidencias','Matches'),t('Primera UTC','First UTC'),t('Última UTC','Last UTC'),t('Acción','Action')],
      report.groups.map(g => [g.level,g.service,g.template+(g.truncated?t(' … (recortada)',' … (truncated)'):''),g.count,g.firstUtc??'—',g.lastUtc??'—',action(t('Ver registros','View records'),()=>select({group:g.sampleLine}))])) : muted(t('No hay grupos.','No groups.')))
  groups.id = 'all-patterns'
  section.append(groups)
  if (report.diagnostics.length) section.append(disclosure(t('Ejemplos de avisos y descartes','Examples of notices and rejected records'),table(t('Ejemplos de avisos y descartes','Examples of notices and rejected records'),[t('Diagnóstico','Diagnostic'),t('Línea','Line'),'Byte'],report.diagnostics.map(d=>[diagnosisName()[d.code],d.line??'—',d.byteOffset??'—']))))
  return section
}
