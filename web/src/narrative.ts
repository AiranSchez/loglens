import {element, disclosure} from './dashboard'
import type {LogRow, Report, StoryEntry, StoryStep, InvestigationWindow} from './protocol'

const fmt = (n: number) => new Intl.NumberFormat('es-ES').format(n)
const date = (utc: string | null) => utc?.replace('T',' ').replace('Z',' UTC') ?? 'Sin fecha'
const clock = (utc: string | null) => utc?.slice(11,19) ?? 'Sin hora'
const day = (utc: string | null) => utc?.slice(0,10) ?? 'Sin fecha'
const headline = (step: StoryStep) => step.eventName ? (step.row.message.split(/\s+EventName\s*[=:]/i)[0].trim() || step.eventName) : step.row.message
const reviewReason: Record<string,string> = { missing_time:'No hay fechas suficientes', failure_signal:'Señal de fallo en el mensaje', unpaired:'Inicio o fin sin pareja inequívoca', slow_pair:'Tiempo inicio/fin fuera del margen', varying_state:'Contenido cambiante o no verificable', irregular_gap:'Intervalos irregulares' }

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
  if (ms < 60000) return (ms/1000).toLocaleString('es-ES',{maximumFractionDigits:2}) + ' s'
  if (ms < 3600000) return Math.round(ms/60000) + ' min'
  return (ms/3600000).toLocaleString('es-ES',{maximumFractionDigits:1}) + ' h'
}

function rawDetail(actions: StoryActions): HTMLElement {
  const panel = element('div')
  panel.className = 'log-detail timeline-raw'
  panel.tabIndex = -1
  const header = element('div')
  header.className = 'timeline-raw-head'
  header.append(element('strong','Detalle · línea ' + actions.detail!.line),actions.close())
  panel.append(header,element('pre',actions.detail!.message + (actions.detail!.truncated ? ' … (recortado)' : '')))
  const raw = element('div')
  raw.append(element('pre',actions.detailRaw ?? '—'))
  if (actions.detailRawTruncated) raw.append(element('small','Registro original recortado por el límite de 32 KiB.'))
  panel.append(disclosure('Registro original',raw))
  return panel
}

function stepLine(step: StoryStep, actions: StoryActions): HTMLElement {
  const item = element('li')
  item.className = 'timeline-step'
  const time = element('time',clock(step.row.timeUtc))
  if (step.row.timeUtc) time.dateTime = step.row.timeUtc
  time.title = date(step.row.timeUtc)
  const label = element('div')
  const title = element('strong', headline(step))
  title.dataset.level = step.row.level
  label.append(title,element('small',step.row.level + ' · ' + step.row.service + (step.outcome ? ' · ' + step.outcome : '')))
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
  const meta = element('div')
  meta.className = 'timeline-meta'
  const level = element('span',entry.peakLevel)
  level.className = 'timeline-level'
  level.dataset.level = entry.peakLevel
  meta.append(level,element('small',fmt(entry.count) + (entry.count === 1 ? ' log' : ' logs')))
  if (outcome) meta.append(element('small',outcome))
  const caret = element('span','›')
  caret.className = 'timeline-caret'
  caret.setAttribute('aria-hidden','true')
  trigger.append(when,marker,label,meta,caret)
  box.append(trigger)
  const body = element('div')
  body.className = 'timeline-content'
  if (entry.correlation && entry.count > 1) {
    const caption = element('p','Registros vinculados por el mismo identificador explícito.')
    caption.className = 'muted'
    body.append(caption)
  }
  const list = element('ol')
  list.className = 'timeline-steps'
  for (const step of entry.steps) list.append(stepLine(step,actions))
  body.append(list)
  if (entry.count > entry.steps.length) body.append(element('p','Se muestran hasta 20 registros, conservando la primera incidencia si existe. Abre el grupo completo para ver el resto.'))
  if (entry.correlation && entry.count > 1) body.append(actions.correlated(entry.steps[0].row.line))
  if (observedAt) {
    const t = Date.parse(observedAt)
    const min = Date.parse("1677-09-21T00:12:43.146Z"), max = Date.parse("2262-04-11T23:47:16.854Z")
    body.append(actions.context({fromUtc: t - 60000 < min ? "" : new Date(t - 60000).toISOString(), toUtc: t + 60000 > max ? "" : new Date(t + 60000).toISOString(), label:"Contexto del evento (todos los servicios y niveles)", allServices:true}))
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
      const header = element('div',currentDay === 'Sin fecha' ? currentDay : currentDay + ' · UTC')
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
  section.append(element('h3','Qué ha pasado'))
  const remainder = report.matched - report.routineCount
  const pct = report.matched ? 100 * report.routineCount / report.matched : 0
  const stats = element('div')
  stats.className = 'noise-stats'
  stats.append(element('strong',fmt(remainder) + ' registros sin plegar'),element('strong',fmt(report.routineCount) + ' de rutina probable'))
  const meter = element('div')
  meter.className = 'noise-meter'
  meter.setAttribute('role','img')
  meter.setAttribute('aria-label',pct.toFixed(1) + '% de rutina probable')
  const routine = element('span')
  routine.style.width = pct + '%'
  meter.append(routine)
  const explanation = element('p',pct.toFixed(1) + '% agrupado · Los originales siguen disponibles.')
  explanation.className = 'muted'
  section.append(stats)
  if (report.routineCount) section.append(meter,explanation)
  if (report.routineReviewCount) {
    const review = element('div')
    for (const item of report.routineReviews) {
      const row = element('article')
      row.className = 'finding'
      row.append(element('strong',reviewReason[item.reason]), element('p', item.group.template), actions.group(item.group.sampleLine))
      review.append(row)
    }
    section.append(disclosure('Patrones que requieren revisión · ' + report.routineReviewCount, review, true))
  }
  if (report.durationReviewCount) {
    const list = element('div')
    for (const review of report.durationReviews) {
      const row = element('article'); row.className = 'finding'
      row.append(element('strong',fmt(review.durationMs) + ' ms · mediana ' + fmt(review.medianMs) + ' ms (' + review.comparable + ' grupos comparables)'),element('p',review.row.message),actions.correlated(review.row.line))
      list.append(row)
    }
    const note = element('p','Duración observada entre el primer y último log del grupo, no tiempo de ejecución garantizado. Umbral: 3× la mediana y al menos 1 s adicional.')
    note.className = 'muted'; list.prepend(note)
    section.append(disclosure('Duraciones atípicas · ' + report.durationReviewCount + ' grupos',list))
  }
  const incidentView = report.storyScope === 'incidents'
  if (report.storyCount) {
    const title = element('div')
    title.className = 'timeline-title'
    title.append(element('h4','Cronología de eventos'),element('span','UTC'))
    const tabs = element('div')
    tabs.className = 'story-scope'
    tabs.setAttribute('role','group')
    tabs.setAttribute('aria-label','Vista de la cronología')
    tabs.append(actions.scope('Incidencias (' + fmt(report.storyIncidentCount) + ')','incidents',incidentView),
      actions.scope('Toda la actividad (' + fmt(report.storyCount) + ')','all',!incidentView))
    section.append(title,tabs)
    const visibleCount = incidentView ? report.storyIncidentCount : report.storyCount
    if (incidentView) {
      if (report.findings.length) {
        const overview = element('div')
        overview.className = 'incident-overview'
        overview.append(element('h4','Qué se repite en las incidencias'))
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
        if (report.findingCount > 3) overview.append(element('small','Más tipos disponibles en las estadísticas.'))
        section.append(overview)
      }
      if (visibleCount) {
        const hint = element('p','Solo grupos con errores, críticos o advertencias. Cada fila conserva los logs vinculados.')
        hint.className = 'muted'
        section.append(hint,stream(report.story,actions,true))
      } else section.append(element('p','No hay errores ni advertencias reconocidos en esta selección.'))
    } else {
      const marked = report.story.filter(e => e.notable)
      const other = report.story.filter(e => !e.notable)
      section.append(stream(marked,actions))
      if (other.length) {
        const unclassified = disclosure('Otras actividades · ' + fmt(report.storyCount - report.storyNotableCount) + ' grupos',stream(other,actions),actions.otherOpen || !marked.length || other.some(e=>e.steps.some(s=>s.row.line === actions.detail?.line)))
        unclassified.id = 'other-events'
        section.append(unclassified)
      }
    }
    if (visibleCount > 20) {
      const controls = element('div')
      controls.className = 'actions timeline-pages'
      controls.append(element('span','Grupos ' + (report.storyPage * 20 + 1) + '–' + Math.min(report.storyPage * 20 + 20, visibleCount) + ' de ' + visibleCount),
        actions.page('Volver una página de eventos',report.storyPage - 1,report.storyPage === 0),actions.page('Más eventos',report.storyPage + 1,(report.storyPage + 1) * 20 >= visibleCount))
      section.append(controls)
    }
  } else section.append(element('p','No hay más eventos en esta selección.'))
  if (report.routineGroupCount) {
    const list = element('div')
    for (const {group: g, maxGapSeconds, maxLatencyMs} of report.routines) {
      const row = element('article')
      row.className = 'finding'
      row.append(element('strong',fmt(g.count) + ' registros · ' + g.service),
        element('p',g.template),element('small','Máximo intervalo: ' + maxGapSeconds + ' s' + (maxLatencyMs ? ' · tiempo inicio/fin máx. ' + maxLatencyMs + ' ms' : '')),actions.group(g.sampleLine))
      list.append(row)
    }
    if (report.routineGroupCount > report.routines.length) list.append(element('p','Mostrando ' + report.routines.length + ' de ' + report.routineGroupCount + ' patrones.'))
    section.append(disclosure('Actividad periódica agrupada · ' + fmt(report.routineCount) + ' registros',list))
  }
  return section
}
