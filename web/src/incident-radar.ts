import { t, locale } from './i18n'
import { element } from './dashboard'
import { priorityInterval } from './triage'
import type { Bucket, Report } from './protocol'

const severity = ['fatal', 'error', 'warn'] as const
const number = (n: number) => new Intl.NumberFormat(locale()).format(n)
const percent = (n: number) => new Intl.NumberFormat(locale(), { style: 'percent', maximumFractionDigits: 1 }).format(n)
const pct = (n: number) => n > 0 && n < .001 ? '< ' + percent(.001) : n < 1 && n > .999 ? '> ' + percent(.999) : percent(n)
const timestamp = (utc: string) => utc.replace('T', ' ').replace('Z', ' UTC')
const briefTime = (utc: string) => new Intl.DateTimeFormat(locale(), {
  timeZone: 'UTC', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
}).format(new Date(utc))
const counts = (b: Bucket) => severity.map(level => number(b[level]) + ' ' + level.toUpperCase()).join(' · ')
const serious = (b: Bucket) => b.error + b.fatal

export function incidentRadar(report: Report, select: (bucket: Bucket) => void): HTMLElement | undefined {
  const peak = priorityInterval(report)
  if (!peak) return
  const step = report.bucketMinutes * 60_000
  const rows = report.timeline.map(bucket => ({
    bucket, start: Date.parse(bucket.startUtc), end: bucket.endUtc ? Date.parse(bucket.endUtc) : Date.parse(bucket.startUtc) + step,
  })).filter(row => Number.isFinite(row.start) && Number.isFinite(row.end) && row.end > row.start)
  if (!rows.length || !rows.some(row => row.bucket === peak)) return
  const start = Math.min(...rows.map(row => row.start))
  const end = Math.max(...rows.map(row => row.end))
  const total = rows.reduce((sum, {bucket}) => sum + (serious(peak) ? serious(bucket) : bucket.warn), 0)
  const focused = serious(peak) || peak.warn
  const section = element('section')
  section.className = 'incident-radar'
  section.setAttribute('aria-label', t('Radar de incidencias', 'Incident radar'))
  const insight = element('div')
  insight.className = 'radar-insight'
  const kicker = element('small', t('Intervalo prioritario', 'Priority interval'))
  kicker.className = 'radar-kicker'
  kicker.title = t('Prioridad: más ERROR / FATAL, después WARN', 'Priority: most ERROR / FATAL, then WARN')
  const time = element('strong', briefTime(peak.startUtc))
  time.className = 'radar-time'
  time.title = timestamp(peak.startUtc) + (peak.endUtc ? ' → ' + timestamp(peak.endUtc) : '')
  const share = element('div')
  share.className = 'radar-share'
  share.dataset.severity = serious(peak) ? 'error' : 'warn'
  const ratio = element('span',number(focused) + ' / ' + number(total))
  ratio.className = 'radar-fraction'
  share.append(element('strong', pct(focused / total)), ratio, element('small',
    serious(peak) ? t('de los registros ERROR / FATAL con fecha', 'of dated ERROR / FATAL records') : t('de los registros WARN con fecha','of dated WARN records')))
  share.title = number(focused) + ' / ' + number(total)
  const action = element('button', t('Investigar pico prioritario', 'Inspect priority interval') + ' ↗')
  action.type = 'button'
  action.className = 'radar-action'
  action.dataset.explorer = 'true'
  action.addEventListener('click', () => select(peak))
  insight.append(kicker,time,share,action)
  const plot = element('div')
  plot.className = 'radar-plot'
  const heading = element('div')
  heading.className = 'radar-heading'
  heading.append(element('h4',t('Radar de incidencias', 'Incident radar')),element('small',report.bucketMinutes + ' min · UTC'))
  const grid = element('div')
  grid.className = 'radar-grid'
  const labels = element('div')
  labels.className = 'radar-labels'
  for (const level of severity) {
    const label = element('span',level.toUpperCase())
    label.dataset.level = level.toUpperCase()
    labels.append(label)
  }
  const track = element('div')
  track.className = 'radar-track'
  track.setAttribute('role','group')
  track.setAttribute('aria-label',t('Intervalos del radar','Radar intervals'))
  const maxima = severity.map(level=> Math.max(1,...rows.map(row=>row.bucket[level])))
  const readout = element('div')
  readout.className = 'radar-readout'
  const readoutTime = element('time')
  const readoutCounts = element('strong')
  const preview = (bucket: Bucket) => {
    readoutTime.textContent = briefTime(bucket.startUtc) + ' UTC'
    readoutTime.title = timestamp(bucket.startUtc) + (bucket.endUtc ? ' → ' + timestamp(bucket.endUtc) : '')
    readoutCounts.textContent = counts(bucket)
  }
  const buttons: HTMLButtonElement[] = []
  const activeRows = rows.filter(({bucket})=>serious(bucket)+bucket.warn>0)
  let current = activeRows.findIndex(row=>row.bucket===peak)
  for (const [index,{bucket,start:from,end:to}] of activeRows.entries()) {
    const cell = element('button')
    cell.type = 'button'
    cell.className = 'radar-column'
    cell.dataset.explorer = 'true'
    cell.dataset.priority = String(bucket===peak)
    cell.style.left = ((from-start)/(end-start)*100) + '%'
    cell.style.width = ((to-from)/(end-start)*100) + '%'
    cell.tabIndex = index === current ? 0 : -1
    cell.setAttribute('aria-label',timestamp(bucket.startUtc)+' · '+counts(bucket))
    cell.title = cell.getAttribute('aria-label')!
    for (const [i,level] of severity.entries()) {
      const segment = element('span')
      segment.dataset.level = level.toUpperCase()
      segment.style.setProperty('--heat', (bucket[level] ? 25+75*Math.sqrt(bucket[level]/maxima[i]) : 0) + '%')
      segment.setAttribute('aria-hidden','true')
      cell.append(segment)
    }
    cell.addEventListener('pointerenter',()=>preview(bucket))
    cell.addEventListener('focus',()=>{
      buttons[current].tabIndex = -1
      current = index
      cell.tabIndex = 0
      preview(bucket)
    })
    cell.addEventListener('click',()=>select(bucket))
    cell.addEventListener('keydown',event=>{
      const next = event.key==='ArrowRight' ? Math.min(buttons.length-1,index+1) :
        event.key==='ArrowLeft' ? Math.max(0,index-1) :
        event.key==='Home' ? 0 : event.key==='End' ? buttons.length-1 : -1
      if (next >= 0) { event.preventDefault(); buttons[next].focus() }
    })
    buttons.push(cell)
    track.append(cell)
  }
  track.addEventListener('pointerleave',()=>preview(activeRows[current].bucket))
  grid.append(labels,track)
  const timeRange = element('div')
  timeRange.className = 'radar-range'
  timeRange.append(element('span', briefTime(new Date(start).toISOString())),element('span',briefTime(new Date(end).toISOString())))
  readout.append(readoutTime,readoutCounts)
  preview(peak)
  const hint = element('small',t('Intensidad relativa por nivel. Selecciona un intervalo para investigarlo.', 'Relative intensity within each level. Select an interval to investigate.'))
  hint.className = 'radar-hint'
  plot.append(heading,grid,timeRange,readout,hint)
  section.append(insight,plot)
  return section
}
