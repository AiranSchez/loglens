import {element, disclosure} from './dashboard'
import type {Report, StoryEntry, StoryStep} from './protocol'

const fmt = (n: number) => new Intl.NumberFormat('es-ES').format(n)
const date = (utc: string | null) => utc?.replace('T',' ').replace('Z',' UTC') ?? 'Sin fecha'
const headline = (step: StoryStep) => step.eventName ? (step.row.message.split(/\s+EventName\s*[=:]/i)[0].trim() || step.eventName) : step.row.message
const reviewReason: Record<string,string> = { missing_time:'No hay fechas suficientes', failure_signal:'Señal de fallo en el mensaje', unpaired:'Inicio o fin sin pareja inequívoca', slow_pair:'Tiempo inicio/fin fuera del margen', varying_state:'Contenido cambiante o no verificable', irregular_gap:'Intervalos irregulares' }

function stepLine(step: StoryStep, open: (line: number) => HTMLButtonElement): HTMLElement {
  const item = element('li')
  const heading = element('div')
  heading.className = 'story-step-title'
  const label = element('strong', step.eventName || step.row.message)
  label.dataset.level = step.row.level
  heading.append(element('time',date(step.row.timeUtc)), label)
  if (step.outcome) heading.append(element('span',step.outcome))
  item.append(heading)
  if (step.eventName) item.append(element('p', step.row.message))
  if (step.row.truncated) item.append(element('small','Mensaje recortado; puedes ver el original.'))
  item.append(open(step.row.line))
  return item
}

function card(entry: StoryEntry, open: (line: number) => HTMLButtonElement): HTMLElement {
  const box = element('article')
  box.className = 'story-card'
  const marked = entry.steps.filter(s => s.eventName || ['WARN','ERROR','FATAL'].includes(s.row.level))
  const first = marked[0] ?? entry.steps[0]
  const last = marked.at(-1) ?? entry.steps.at(-1)!
  const heading = element('div')
  heading.className = 'story-heading'
  heading.append(element('strong', headline(first)), element('span', fmt(entry.count) + (entry.count === 1 ? ' registro' : ' registros')))
  if (first.row.level !== 'INFO') heading.dataset.level = first.row.level
  box.append(element('small', date(entry.firstUtc) + (entry.firstUtc !== entry.lastUtc ? ' → ' + date(entry.lastUtc) : '')), heading)
  if (entry.correlation && entry.count > 1) {
    const label = element('p', (headline(last)) + (last.outcome ? ' · ' + last.outcome : ''))
    label.className = 'story-result'
    box.append(label)
    const preview = element('ol')
    preview.className = 'story-preview'
    for (const step of marked.slice(0,6)) preview.append(element('li', (step.row.timeUtc ? date(step.row.timeUtc).split(' ')[1] : 'Sin fecha') + ' · ' + headline(step) + (step.outcome ? ' [' + step.outcome + ']' : '')))
    if (preview.childElementCount) box.append(preview)
    const list = element('ol')
    list.className = 'story-steps'
    for (const step of entry.steps) list.append(stepLine(step, open))
    if (entry.count > entry.steps.length) list.append(element('li', 'Se muestran los primeros y últimos 10 registros. Los originales siguen en el explorador.'))
    box.append(disclosure('Ver pasos correlacionados (' + entry.steps.length + ' de ' + entry.count + ')', list))
  } else {
    if (first.eventName) box.append(element('small',first.eventName + (first.outcome ? ' · ' + first.outcome : '')))
    box.append(open(first.row.line))
  }
  return box
}

export function narrative(report: Report, open: (line: number) => HTMLButtonElement, group: (line: number) => HTMLButtonElement,
  page: (label: string, page: number, boundary: boolean) => HTMLButtonElement): HTMLElement {
  const section = element('section')
  section.id = 'story'
  section.className = 'table-panel narrative'
  section.append(element('h3','Qué ha pasado'))
  const remainder = report.matched - report.routineCount
  const pct = report.matched ? 100 * report.routineCount / report.matched : 0
  const stats = element('div')
  stats.className = 'noise-stats'
  stats.append(element('strong',fmt(remainder) + ' registros para revisar'),element('strong',fmt(report.routineCount) + ' de rutina probable'))
  const meter = element('div')
  meter.className = 'noise-meter'
  meter.setAttribute('role','img')
  meter.setAttribute('aria-label',pct.toFixed(1) + '% de rutina probable')
  const routine = element('span')
  routine.style.width = pct + '%'
  meter.append(routine)
  const explanation = element('p',pct.toFixed(1) + '% de actividad periódica agrupada. Nada se elimina; errores, advertencias y señales no clasificadas permanecen accesibles.')
  explanation.className = 'muted'
  section.append(stats,meter,explanation)
  if (report.routineGroupCount) {
    const list = element('div')
    for (const {group: g, maxGapSeconds, maxLatencyMs} of report.routines) {
      const row = element('article')
      row.className = 'finding'
      row.append(element('strong',fmt(g.count) + ' registros · ' + g.service),
        element('p',g.template),element('small','Máximo intervalo: ' + maxGapSeconds + ' s' + (maxLatencyMs ? ' · tiempo inicio/fin máx. ' + maxLatencyMs + ' ms' : '')),group(g.sampleLine))
      list.append(row)
    }
    if (report.routineGroupCount > report.routines.length) list.append(element('p','Mostrando ' + report.routines.length + ' de ' + report.routineGroupCount + ' patrones.'))
    section.append(disclosure('Actividad periódica agrupada · ' + fmt(report.routineCount) + ' registros',list))
  }
  if (report.routineReviewCount) {
    const review = element("div")
    for (const item of report.routineReviews) {
      const row = element("article")
      row.className = "finding"
      row.append(element("strong",reviewReason[item.reason]), element("p", item.group.template), group(item.group.sampleLine))
      review.append(row)
    }
    section.append(disclosure("Patrones que requieren revisión · " + report.routineReviewCount, review, true))
  }
  if (!report.storyCount) {
    section.append(element('p','No hay más eventos en esta selección.'))
    return section
  }
  section.append(element('h4', 'Cronología de eventos · ' + fmt(report.storyNotableCount) + ' grupos con señales explícitas'))
  const marked = report.story.filter(e => e.notable)
  const other = report.story.filter(e => !e.notable)
  const intro = element('p','Se agrupan los registros que comparten un identificador explícito. La coincidencia no demuestra por sí sola una operación ni su causa.')
  intro.className = 'muted'
  section.append(intro)
  for (const entry of marked) section.append(card(entry,open))
  if (other.length) {
    const list = element('div')
    for (const entry of other) list.append(card(entry,open))
    section.append(disclosure('Otras actividades sin clasificar · ' + fmt(report.storyCount - report.storyNotableCount) + ' grupos (' + other.length + ' en esta página)',list,!report.storyNotableCount || !marked.length))
  }
  const controls = element('div')
  controls.className = 'actions'
  controls.append(element('span','Grupos ' + (report.storyPage * 20 + 1) + '–' + Math.min(report.storyPage * 20 + 20, report.storyCount) + ' de ' + report.storyCount),
    page('Volver una página de eventos',report.storyPage - 1,report.storyPage === 0),page('Más eventos',report.storyPage + 1,(report.storyPage + 1) * 20 >= report.storyCount))
  section.append(controls)
  return section
}
