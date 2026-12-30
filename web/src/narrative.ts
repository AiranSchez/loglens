import { t, locale } from './i18n'
import {element, disclosure} from './dashboard'
import type {LogRow, Report, StoryEntry, StoryStep, InvestigationWindow} from './protocol'

const fmt = (n: number) => new Intl.NumberFormat(locale()).format(n)
const date = (utc: string | null) => utc?.replace('T',' ').replace('Z',' UTC') ?? t("Sin fecha", "No date")
const clock = (utc: string | null) => utc?.slice(11,19) ?? t("Sin hora", "No time")
const day = (utc: string | null) => utc?.slice(0,10) ?? t("Sin fecha", "No date")
const headline = (step: StoryStep) => step.eventName || step.correlationField ? (step.row.message.split(/\s+(?:EventName|OperationId|GuidCode|CommGuid|RequestId|CorrelationId|TraceId|Outcome)\s*=/i)[0].trim() || step.row.message) : step.row.message
const reviewReason = (): Record<string,string> => ({ missing_time:t("No hay fechas suficientes", "Insufficient timestamps"), failure_signal:t("Señal de fallo en el mensaje", "Failure signal in message"), unpaired:t("Inicio o fin sin pareja inequívoca", "Start or end without an unambiguous pair"), slow_pair:t("Tiempo inicio/fin fuera del margen", "Start/end duration outside threshold"), varying_state:t("Contenido cambiante o no verificable", "Changing or unverifiable content"), irregular_gap:t("Intervalos irregulares", "Irregular intervals") })

interface StoryActions {
  open: (line: number) => HTMLButtonElement
  close: () => HTMLButtonElement
  group: (line: number) => HTMLButtonElement
  correlated: (line: number) => HTMLButtonElement
  trace: (line: number) => HTMLButtonElement
  context: (window: InvestigationWindow) => HTMLButtonElement
  page: (label: string, page: number, boundary: boolean) => HTMLButtonElement
  scope: (label: string, mode: "all" | "incidents", active: boolean) => HTMLButtonElement
  expanded: Set<string>
  otherOpen: boolean
  detail: LogRow | null
  detailRaw: string | null
  detailRawTruncated: boolean
}

function duration(entry: StoryEntry): string {
  if (!entry.firstUtc || !entry.lastUtc || entry.firstUtc === entry.lastUtc) return ''
  const ms = Date.parse(entry.lastUtc) - Date.parse(entry.firstUtc)
  if (ms <= 0) return '< 1 ms'
  if (ms < 1000) return fmt(ms) + ' ms'
  if (ms < 60000) return (ms/1000).toLocaleString(locale(),{maximumFractionDigits:2}) + ' s'
  if (ms < 3600000) return Math.round(ms/60000) + ' min'
  return (ms/3600000).toLocaleString(locale(),{maximumFractionDigits:1}) + ' h'
}

function rawDetail(actions: StoryActions): HTMLElement {
  const panel = element('div')
  panel.className = 'log-detail timeline-raw'
  panel.tabIndex = -1
  const header = element('div')
  header.className = 'timeline-raw-head'
  header.append(element('strong',t("Detalle · línea ", "Detail · line ") + actions.detail!.line),actions.close())
  panel.append(header,element('pre',actions.detail!.message + (actions.detail!.truncated ? t(" … (recortado)", " … (truncated)") : '')))
  const raw = element('div')
  raw.append(element('pre',actions.detailRaw ?? '—'))
  if (actions.detailRawTruncated) raw.append(element('small',t("Registro original recortado por el límite de 32 KiB.", "Original record truncated at the 32 KiB limit.")))
  panel.append(disclosure(t("Registro original", "Original record"),raw))
  return panel
}

function stepLine(step: StoryStep, actions: StoryActions, recovery = false): HTMLElement {
  const item = element('li')
  item.className = 'timeline-step'
  if (recovery) item.dataset.recovery = 'true'
  const time = element('time',clock(step.row.timeUtc))
  if (step.row.timeUtc) time.dateTime = step.row.timeUtc
  time.title = date(step.row.timeUtc)
  const label = element('div')
  const title = element('strong', headline(step))
  title.dataset.level = step.row.level
  label.append(title,element('small',step.row.level + ' · ' + step.row.service + (step.outcome ? ' · ' + step.outcome : '')))
  if (step.correlationField) {
    const why = step.correlationSource === 'structured' ? t('Campo estructurado', 'Structured field') : t('Campo del mensaje', 'Message field')
    label.append(element('small', step.correlationField + ' · ' + why + ' · ' + t('Línea ', 'Line ') + step.row.line))
  }
  if (recovery) {
    const evidence = element('small', t('Evidencia de recuperación posterior', 'Evidence of later recovery'))
    evidence.className = 'recovery-evidence'
    label.append(evidence)
  }
  const control = actions.detail?.line === step.row.line ? null : actions.open(step.row.line)
  item.append(time,label)
  if (control) {
    const buttons = element("div"); buttons.className = "actions"
    buttons.append(control)
    if (step.trace) buttons.append(actions.trace(step.row.line))
    item.append(buttons)
  }
  if (actions.detail?.line === step.row.line) item.append(rawDetail(actions))
  return item
}

function card(entry: StoryEntry, actions: StoryActions, incidentView: boolean): HTMLElement {
  const box = element('details')
  box.className = 'timeline-event'
  box.dataset.storyLine = String(entry.steps[0].row.line)
  box.dataset.level = entry.peakLevel
  box.open = actions.expanded.has(box.dataset.storyLine) || entry.steps.some(s => s.row.line === actions.detail?.line)
  const marked = entry.steps.filter(s => s.eventName || ['WARN','ERROR','FATAL'].includes(s.row.level))
  const first = (incidentView ? entry.steps.find(s => ["WARN","ERROR","FATAL"].includes(s.row.level)) : undefined) ?? marked[0] ?? entry.steps[0]
  const last = marked.at(-1) ?? entry.steps.at(-1)!
  const outcome = [...entry.steps].reverse().find(s => s.outcome)?.outcome
  const title = headline(first)
  const final = headline(last)
  const trigger = element('summary')
  trigger.className = 'timeline-event-summary'
  const when = element('div')
  when.className = 'timeline-when'
  const observedAt = incidentView ? entry.incidentUtc : entry.firstUtc
  const stamp = element('time', clock(observedAt))
  if (observedAt) stamp.dateTime = observedAt
  stamp.title = date(observedAt)
  when.append(stamp)
  const elapsed = duration(entry)
  if (elapsed) when.append(element('small',elapsed))
  const marker = element('span')
  marker.className = 'timeline-marker'
  marker.setAttribute('aria-hidden','true')
  const label = element('div')
  label.className = 'timeline-label'
  label.append(element('strong',title))
  if (entry.count > 1 && final !== title) label.append(element('small',final))
  if (incidentView && entry.correlation) {
    const counts = [entry.warnCount ? entry.warnCount + ' WARN' : '', entry.errorCount ? entry.errorCount + ' ERROR' : '', entry.fatalCount ? entry.fatalCount + ' FATAL' : ''].filter(Boolean).join(' · ')
    label.append(element('small',fmt(entry.serviceCount) + t(' fuentes · ', ' sources · ') + counts))
  }
  const meta = element('div')
  meta.className = 'timeline-meta'
  const level = element('span',entry.peakLevel)
  level.className = 'timeline-level'
  level.dataset.level = entry.peakLevel
  meta.append(level,element('small',fmt(entry.count) + (entry.count === 1 ? ' log' : ' logs')))
  if (incidentView) {
    const state = element('small', entry.recovery ? t('Recuperación registrada', 'Recovery recorded') : entry.correlation && entry.count > 1 ? t('Sin recuperación observada', 'No recovery observed') : entry.correlation ? t('ID sin pareja', 'ID without match') : t('Sin ID vinculado', 'No linked ID'))
    state.className = 'episode-state'
    state.dataset.recovered = String(Boolean(entry.recovery))
    meta.append(state)
  } else if (outcome) meta.append(element('small',outcome))
  const caret = element('span','›')
  caret.className = 'timeline-caret'
  caret.setAttribute('aria-hidden','true')
  trigger.append(when,marker,label,meta,caret)
  box.append(trigger)
  const body = element('div')
  body.className = 'timeline-content'
  if (entry.correlation || incidentView) {
    const proof = element('div')
    proof.className = 'episode-proof'
    if (entry.correlation) {
      const id = entry.correlation.slice(entry.correlation.indexOf(':') + 1)
      proof.append(element('strong', entry.count > 1 ? t('Por qué están vinculados', 'Why they are linked') : t('Identificador presente, sin otros registros coincidentes', 'Identifier present, no matching records')),
        element('p', entry.correlationFields.join(' / ') + ': ' + id),
        element('small', entry.count === 1 ? t('No se encontró otro registro con el mismo identificador en la selección.', 'No other record with the same identifier in the selection.') : entry.correlation.startsWith('operationuuid:')
          ? t('Coincidencia exacta del UUID de operación; no por proximidad temporal.', 'Exact operation UUID match; not temporal proximity.')
          : t('Mismo tipo y valor exacto de identificador. No por proximidad temporal.', 'Same identifier type and exact value. Not temporal proximity.')))
      const names = entry.services.map(name => name === '(sin servicio)' ? t('Sin servicio identificado', 'Unidentified service') : name)
      proof.append(element('p', t('Fuentes observadas: ', 'Observed sources: ') + names.join(' · ') +
        (entry.serviceCount > names.length ? ' +' + (entry.serviceCount - names.length) : '')))
      if (entry.firstUtc && entry.lastUtc) proof.append(element('small',date(entry.firstUtc) + ' → ' + date(entry.lastUtc)))
      if (incidentView && entry.count > 1) {
        if (entry.recovery) {
          const recovery = entry.recovery
          const line = element('p',t('Recuperación registrada en línea ', 'Recovery recorded on line ') + recovery.row.line + ' · ' + date(recovery.row.timeUtc))
          line.className = 'recovery-evidence'
          proof.append(line,element('small',recovery.outcome || recovery.eventName))
        } else proof.append(element('p',t('No se ha observado una señal positiva explícita posterior a la última incidencia en esta selección.', 'No explicit positive signal after the last incident was observed in this selection.')))
      }
    } else {
      proof.append(element('strong',t('Registro sin identificador vinculable', 'Record without a linkable identifier')),
        element('p',t('No se asocia a otro grupo solo por cercanía temporal.', 'Not assigned to another group solely by temporal proximity.')))
    }
    body.append(proof)
  }
  const list = element('ol')
  list.className = 'timeline-steps'
  for (const step of entry.steps) list.append(stepLine(step,actions,entry.recovery?.row.line === step.row.line))
  body.append(list)
  if (entry.count > entry.steps.length) body.append(element('p',t("Se muestran hasta 20 registros, conservando la primera incidencia y la evidencia de recuperación si existen. Abre el grupo completo para ver el resto.", "Up to 20 records are shown, preserving the first incident and recovery evidence when present. Open the full group for the rest.")))
  if (entry.correlation && entry.count > 1) body.append(actions.correlated(entry.steps[0].row.line))
  if (observedAt) {
    const observedMs = Date.parse(observedAt)
    const min = Date.parse("1677-09-21T00:12:43.146Z"), max = Date.parse("2262-04-11T23:47:16.854Z")
    body.append(element('small',t('El contexto temporal incluye registros cercanos; no demuestra que estén vinculados.', 'Time context includes nearby records; it does not prove a link.')))
    body.append(actions.context({fromUtc: observedMs - 60000 < min ? "" : new Date(observedMs - 60000).toISOString(), toUtc: observedMs + 60000 > max ? "" : new Date(observedMs + 60000).toISOString(), label:"Contexto del evento (todos los servicios y niveles)", allServices:true}))
  }
  box.append(body)
  return box
}

function stream(entries: StoryEntry[], actions: StoryActions, incidentView = false): HTMLElement {
  const timeline = element('div')
  timeline.className = 'event-timeline'
  let previousDay = ''
  for (const entry of entries) {
    const currentDay = day(incidentView ? entry.incidentUtc : entry.firstUtc)
    if (currentDay !== previousDay) {
      const header = element('div',currentDay === t("Sin fecha", "No date") ? currentDay : currentDay + ' · UTC')
      header.className = 'timeline-date'
      timeline.append(header)
      previousDay = currentDay
    }
    timeline.append(card(entry,actions,incidentView))
  }
  return timeline
}

export function narrative(report: Report, actions: StoryActions): HTMLElement {
  const section = element('section')
  section.id = 'story'
  section.className = 'table-panel narrative'
  section.append(element('h3',t("Qué ha pasado", "What happened")))
  const remainder = report.matched - report.routineCount
  const pct = report.matched ? 100 * report.routineCount / report.matched : 0
  const stats = element('div')
  stats.className = 'noise-stats'
  stats.append(element('strong',fmt(remainder) + t(" registros sin plegar", " unfolded records")),element('strong',fmt(report.routineCount) + t(" de rutina probable", " probable routine records")))
  const meter = element('div')
  meter.className = 'noise-meter'
  meter.setAttribute('role','img')
  meter.setAttribute('aria-label',pct.toFixed(1) + t("% de rutina probable", "% probable routine"))
  const routine = element('span')
  routine.style.width = pct + '%'
  meter.append(routine)
  const explanation = element('p',pct.toFixed(1) + t("% agrupado · Los originales siguen disponibles.", "% grouped · Original records remain available."))
  explanation.className = 'muted'
  section.append(stats)
  if (report.routineCount) section.append(meter,explanation)
  if (report.routineReviewCount) {
    const review = element('div')
    for (const item of report.routineReviews) {
      const row = element('article')
      row.className = 'finding'
      row.append(element('strong',reviewReason()[item.reason]), element('p', item.group.template), actions.group(item.group.sampleLine))
      review.append(row)
    }
    section.append(disclosure(t("Patrones que requieren revisión · ", "Patterns to review · ") + report.routineReviewCount, review, true))
  }
  if (report.durationReviewCount) {
    const list = element('div')
    for (const review of report.durationReviews) {
      const row = element('article'); row.className = 'finding'
      row.append(element('strong',fmt(review.durationMs) + t(" ms · mediana ", " ms · median ") + fmt(review.medianMs) + ' ms (' + review.comparable + t(" grupos comparables)", " comparable groups)")),element('p',review.row.message),actions.correlated(review.row.line))
      list.append(row)
    }
    const note = element('p',t("Duración observada entre el primer y último log del grupo, no tiempo de ejecución garantizado. Umbral: 3× la mediana y al menos 1 s adicional.", "Observed time between the first and last log of the group, not necessarily execution time. Threshold: 3× the median and at least 1 s longer."))
    note.className = 'muted'; list.prepend(note)
    section.append(disclosure(t("Duraciones atípicas · ", "Unusual durations · ") + report.durationReviewCount + t(" grupos", " groups"),list))
  }
  const incidentView = report.storyScope === 'incidents'
  if (report.storyCount) {
    const title = element('div')
    title.className = 'timeline-title'
    title.append(element('h4',t("Cronología de eventos", "Event timeline")),element('span','UTC'))
    const tabs = element('div')
    tabs.className = 'story-scope'
    tabs.setAttribute('role','group')
    tabs.setAttribute('aria-label',t("Vista de la cronología", "Timeline view"))
    tabs.append(actions.scope(t("Incidencias (", "Incidents (") + fmt(report.storyIncidentCount) + ')','incidents',incidentView),
      actions.scope(t("Toda la actividad (", "All activity (") + fmt(report.storyCount) + ')','all',!incidentView))
    section.append(title,tabs)
    const visibleCount = incidentView ? report.storyIncidentCount : report.storyCount
    if (incidentView) {
      if (report.storyIncidentCount) {
        const overview = element('div')
        overview.className = 'correlation-summary'
        for (const [value,label] of [[report.storyCorrelatedIncidents,t('Grupos vinculados','Linked groups')],[report.storyUnlinkedIncidents + report.storySingleIdIncidents,t('Registros sin vínculo','Unlinked records')],[report.storyRecoveredCount,t('Con recuperación registrada','Recovery recorded')]] as const) {
          const item = element('div')
          item.append(element('strong',fmt(value)),element('small',label))
          overview.append(item)
        }
        section.append(overview)
        if (report.storySingleIdIncidents || report.storyUnlinkedIncidents) section.append(element('small',fmt(report.storySingleIdIncidents) + t(' ID sin pareja · ', ' IDs without match · ') + fmt(report.storyUnlinkedIncidents) + t(' sin identificador', ' without identifier')))
      }
      if (report.findings.length) {
        const overview = element('div')
        overview.className = 'incident-overview'
        overview.append(element('h4',t("Qué se repite en las incidencias", "Recurring incidents")))
        const types = element('ul')
        const sorted = [...report.findings].sort((a,b) => b.group.count - a.group.count)
        for (const finding of sorted.slice(0,3)) {
          const item = element('li')
          const badge = element('strong',fmt(finding.group.count) + '×')
          badge.dataset.level = finding.group.level
          const text = element('span',finding.sample.split(/\s+EventName\s*[=:]/i)[0])
          item.append(badge,text)
          types.append(item)
        }
        overview.append(types)
        if (report.findingCount > 3) overview.append(element('small',t("Más tipos disponibles en las estadísticas.", "More types in the statistics.")))
        section.append(overview)
      }
      if (visibleCount) {
        const hint = element('p',t("Grupos con errores, críticos o advertencias. Los recuentos no equivalen a incidencias físicas independientes.", "Groups with errors, critical records or warnings. Counts do not represent independent physical incidents."))
        hint.className = 'muted'
        section.append(hint,stream(report.story,actions,true))
      } else section.append(element('p',t("No hay errores ni advertencias reconocidos en esta selección.", "No recognized errors or warnings in this selection.")))
    } else {
      const marked = report.story.filter(e => e.notable)
      const other = report.story.filter(e => !e.notable)
      section.append(stream(marked,actions))
      if (other.length) {
        const unclassified = disclosure(t("Otras actividades · ", "Other activity · ") + fmt(report.storyCount - report.storyNotableCount) + t(" grupos", " groups"),stream(other,actions),actions.otherOpen || !marked.length || other.some(e=>e.steps.some(s=>s.row.line === actions.detail?.line)))
        unclassified.id = 'other-events'
        section.append(unclassified)
      }
    }
    if (visibleCount > 20) {
      const controls = element('div')
      controls.className = 'actions timeline-pages'
      controls.append(element('span',t("Grupos ", "Groups ") + (report.storyPage * 20 + 1) + '–' + Math.min(report.storyPage * 20 + 20, visibleCount) + t(" de ", " of ") + visibleCount),
        actions.page(t("Volver una página de eventos", "Previous event page"),report.storyPage - 1,report.storyPage === 0),actions.page(t("Más eventos", "More events"),report.storyPage + 1,(report.storyPage + 1) * 20 >= visibleCount))
      section.append(controls)
    }
  } else section.append(element('p',t("No hay más eventos en esta selección.", "No more events in this selection.")))
  if (report.routineGroupCount) {
    const list = element('div')
    for (const {group: g, maxGapSeconds, maxLatencyMs} of report.routines) {
      const row = element('article')
      row.className = 'finding'
      row.append(element('strong',fmt(g.count) + t(" registros · ", " records · ") + g.service),
        element('p',g.template),element('small',t("Máximo intervalo: ", "Maximum interval: ") + maxGapSeconds + ' s' + (maxLatencyMs ? t(" · tiempo inicio/fin máx. ", " · max start/end time ") + maxLatencyMs + ' ms' : '')),actions.group(g.sampleLine))
      list.append(row)
    }
    if (report.routineGroupCount > report.routines.length) list.append(element('p',t("Mostrando ", "Showing ") + report.routines.length + t(" de ", " of ") + report.routineGroupCount + t(" patrones.", " patterns.")))
    section.append(disclosure(t("Actividad periódica agrupada · ", "Grouped periodic activity · ") + fmt(report.routineCount) + t(" registros", " records"),list))
  }
  return section
}
