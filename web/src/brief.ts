import { t, currentLanguage } from './i18n'
import { element } from './dashboard'
import { fmt, intervalCounts, priorityFindings, priorityInterval, utcLabel, affectedServices, serviceLabel, sourcePriorityLabel } from './triage'
import type { Query, Report } from './protocol'

interface BriefSection { heading: string; rows: [string, string][] }
interface BriefPattern { label: string; level: string; count: string; service?: string; template?: string }
interface BriefPeak { label: string; counts: string; duration: string; time?: string; fatal: number; error: number; warn: number }
export interface Brief {
  title: string; subtitle: string; sections: BriefSection[]; note: string
  metrics: { total: number; errors: number; warnings: number; routine: number }
  period?: string
  source?: [string, string]
  patterns: BriefPattern[]
  peak?: BriefPeak
}

const count = (report: Report, level: string) => report.levels.find(item => item.name === level)?.count ?? 0
const row = (name: string, value: number): [string, string] => [name, fmt(value)]

export function buildBrief(report: Report, query: Query, details: boolean, demo = false): Brief {
  const selected = Boolean(query.level || query.service || query.contains || query.fromUtc || query.toUtc)
  const errors = count(report, 'ERROR') + count(report, 'FATAL')
  const warnings = count(report, 'WARN')
  const unknown = count(report, 'UNKNOWN')
  const title = t('LogLens · Informe de análisis', 'LogLens · Analysis report')
  const scope = selected ? t('Selección filtrada', 'Filtered selection') : t('Archivo completo', 'Full file')
  const subtitle = (demo ? t('Demo · Datos ficticios · ', 'Demo · Synthetic data · ') : '') + scope + ' · ' + (details ? t('Con contexto', 'With context') : t('Solo cifras agregadas', 'Aggregate figures only'))
  const result: BriefSection = {
    heading: t('Resultado', 'Result'),
    rows: [
      row(t('Registros en la selección', 'Records in selection'), report.matched),
      row('ERROR / FATAL', errors),
      row('WARN', warnings),
      row(t('Repeticiones adicionales', 'Additional repetitions'), report.matched - report.groupCount),
      row(t('Rutina probable (no descartada)', 'Probable routine (not discarded)'), report.routineCount),
    ],
  }
  const quality: BriefSection = {
    heading: t('Cobertura y calidad', 'Coverage and quality'),
    rows: [
      row(t('Registros de entrada', 'Input records'), report.accepted + report.rejected),
      row(t('Descartes del archivo', 'Rejected input records'), report.rejected),
      row(t('Nivel no reconocido', 'Unrecognized level'), unknown),
      row(t('Sin fecha reconocida', 'Unrecognized timestamp'), report.undated),
      row(t('Avisos de lectura', 'Parsing notices'), report.warningCount),
    ],
  }
  if (report.httpDerived) quality.rows.push(row(t('Niveles HTTP inferidos (no emitidos por la app)', 'Inferred HTTP levels (not app-emitted)'), report.httpDerived))
  const period = details && report.firstUtc && report.lastUtc ? utcLabel(report.firstUtc) + ' → ' + utcLabel(report.lastUtc) : undefined
  if (period) quality.rows.push([t('Periodo de la selección', 'Selection period'), period])
  const correlations: BriefSection = {
    heading: t('Incidencias y correlación', 'Incidents and correlation'),
    rows: [
      row(t('Grupos vinculados por ID', 'Groups linked by ID'), report.storyCorrelatedIncidents),
      row(t('Registros con ID sin pareja', 'Unmatched ID records'), report.storySingleIdIncidents),
      row(t('Registros sin ID vinculable', 'Records without linkable ID'), report.storyUnlinkedIncidents),
      row(t('Grupos con recuperación observada', 'Groups with recovery observed'), report.storyRecoveredCount),
    ],
  }
  const patterns: BriefPattern[] = priorityFindings(report).map(({ group }, i) => ({
    label: t('Patrón ', 'Pattern ') + (i + 1) + ' · ' + group.level,
    level: group.level,
    count: fmt(group.count) + (group.count === 1 ? t(' registro', ' record') : t(' registros', ' records')),
    ...(details ? { service: group.service, template: group.template + (group.truncated ? '…' : '') } : {}),
  }))
  const priority: BriefSection = {
    heading: t('Prioridades de revisión', 'Review priorities'),
    rows: patterns.map(pattern => [pattern.label, pattern.count + (details ? ' · ' + pattern.service + ' · ' + pattern.template : '')]),
  }
  const affected = affectedServices(report)[0]
  const source: [string, string] | undefined = affected ? [sourcePriorityLabel(affected), (details ? serviceLabel(affected.name) + ' · ' : '') + intervalCounts(affected)] : undefined
  if (source) priority.rows.unshift(source)
  const bucket = priorityInterval(report)
  const peak: BriefPeak | undefined = bucket ? {
    label: t('Intervalo prioritario', 'Priority interval'),
    counts: intervalCounts(bucket), duration: report.bucketMinutes + ' min', fatal: bucket.fatal, error: bucket.error, warn: bucket.warn,
    ...(details ? { time: utcLabel(bucket.startUtc) } : {}),
  } : undefined
  if (peak) priority.rows.push([peak.label, peak.counts + ' · ' + peak.duration + (peak.time ? ' · ' + peak.time : '')])
  const sections = [result, quality, correlations]
  if (priority.rows.length) sections.push(priority)
  else sections.push({
    heading: t('Prioridades de revisión', 'Review priorities'),
    rows: [[t('Resultado', 'Result'), report.matched === 0 ? t('Sin coincidencias.', 'No matches.') :
      unknown ? t('No hay incidencias reconocidas; existen niveles desconocidos.', 'No recognized incidents; unknown levels are present.') :
      t('No se reconocieron errores, críticos ni advertencias.', 'No recognized errors, critical records or warnings.')]],
  })
  const note = t('Recuentos de registros y grupos, no de incidentes físicos independientes. Una recuperación exige evidencia explícita. El archivo puede ser parcial y la ausencia de errores registrados no demuestra ausencia de fallos.',
    'Counts represent records and groups, not independent physical incidents. Recovery requires explicit evidence. The file may be partial; the absence of recorded errors does not prove there were no failures.')
  return { title, subtitle, sections, note, metrics: { total: report.matched, errors, warnings, routine: report.routineCount }, period, source, patterns, peak }
}

export function renderBrief(root: HTMLElement, brief: Brief): void {
  const header = element('header')
  header.append(element('h3', brief.title), element('p', brief.subtitle))
  const children: HTMLElement[] = [header]
  for (const section of brief.sections) {
    const block = element('section')
    block.append(element('h4', section.heading))
    const list = element('dl')
    for (const [label, value] of section.rows) {
      const entry = element('div')
      entry.append(element('dt', label), element('dd', value))
      list.append(entry)
    }
    block.append(list)
    children.push(block)
  }
  const note = element('p', brief.note)
  note.className = 'muted'
  root.replaceChildren(...children, note)
}

export function briefText(brief: Brief): string {
  return [brief.title, brief.subtitle, '', ...brief.sections.flatMap(section =>
    [section.heading, ...section.rows.map(([label, value]) => '• ' + label + ': ' + value), '']), brief.note].join('\n')
}

const escape = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

export function briefHtml(brief: Brief): string {
  return '<!doctype html>\n<html lang="' + currentLanguage() + '" translate="no" class="notranslate"><head><meta name="google" content="notranslate"><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">' +
    '<title>' + escape(brief.title) + '</title><style>' +
    'body{font:16px/1.5 system-ui,sans-serif;color:#182532;background:#f3f5f7;margin:0}main{max-width:800px;margin:auto;padding:28px 20px}header{border-bottom:3px solid #087163;margin-bottom:20px}h1{font-size:28px;line-height:1.25;margin:0}header p,footer{color:#526172}section{background:#fff;border:1px solid #d5dee5;border-radius:8px;margin:12px 0;padding:12px 18px;break-inside:avoid}h2{font-size:17px;margin:0 0 4px}dl{margin:0}dl div{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;padding:6px 0;border-top:1px solid #d5dee5}dt,dd{overflow-wrap:anywhere}dd{margin:0;font-weight:600;text-align:right}footer{font-size:13px;margin-top:20px}@media(max-width:480px){dl div{grid-template-columns:1fr;gap:2px}dd{text-align:left}}@media print{body{background:#fff;font-size:11pt}main{padding:0}section{border-color:#bbb}}' +
    '</style></head><body><main><header><h1>' + escape(brief.title) + '</h1><p>' + escape(brief.subtitle) + '</p></header>' +
    brief.sections.map(section => '<section><h2>' + escape(section.heading) + '</h2><dl>' +
      section.rows.map(([label, value]) => '<div><dt>' + escape(label) + '</dt><dd>' + escape(value) + '</dd></div>').join('') +
      '</dl></section>').join('') + '<footer>' + escape(brief.note) + '</footer></main></body></html>\n'
}
