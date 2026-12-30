import type { Report, Finding, Bucket } from './protocol'

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string | number): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (text !== undefined) node.textContent = String(text)
  return node
}

export function disclosure(title: string, content: HTMLElement, open = false): HTMLDetailsElement {
  const details = element('details')
  details.className = 'table-panel disclosure'
  details.open = open
  details.append(element('summary', title), content)
  return details
}

const number = (n: number) => new Intl.NumberFormat('es-ES').format(n)
const count = (report: Report, level: string) => report.levels.find(item => item.name === level)?.count ?? 0
const time = (utc: string) => utc.replace('T', ' ').replace('Z', ' UTC')
const muted = (text: string) => { const p = element('p', text); p.className = 'muted'; return p }

export function summary(report: Report): HTMLElement {
  const section = element('section')
  section.className = 'table-panel summary'
  section.append(element('h3', 'Qué muestran estos logs'))
  const errors = count(report, 'ERROR') + count(report, 'FATAL')
  const warnings = count(report, 'WARN')
  const unknown = count(report, 'UNKNOWN')
  const warningText = warnings === 1 ? '1 advertencia' : number(warnings) + ' advertencias'
  const headline = element('p', report.matched === 0 ? 'No hay coincidencias con estos filtros.' :
    unknown === report.matched ? 'No se han reconocido los niveles de estos registros. No se puede determinar si contienen errores.' :
    errors > 0 ? 'Se han detectado ' + number(errors) + ' registros de error o críticos y ' + warningText + '.' :
      warnings > 0 ? 'No se han detectado errores ni críticos; hay ' + warningText + '.' :
        'No se han detectado errores, críticos ni advertencias en los registros interpretados.')
  headline.className = errors ? 'summary-error' : warnings || unknown || report.rejected ? 'summary-warning' : 'summary-ok'
  section.append(headline)
  const stats = element('dl')
  stats.className = 'stats diagnosis-stats'
  for (const [label, value, hint, severity] of [
    ['Registros analizados', report.matched, number(report.accepted + report.rejected) + ' registros de entrada', ''],
    ['Errores y críticos', errors, count(report, 'FATAL') + ' FATAL', 'ERROR'],
    ['Advertencias', warnings, 'WARN', 'WARN'],
    ['Repeticiones', report.matched - report.groupCount, number(report.groupCount) + ' grupos distintos', ''],
  ] as const) {
    const box = element('div')
    box.dataset.level = severity
    box.append(element('dt', label), element('dd', number(value)), element('small', hint))
    stats.append(box)
  }
  section.append(stats)
  const period = element('div')
  period.className = 'observed-period'
  period.append(element('h4', 'Periodo observado (UTC)'))
  if (report.firstUtc && report.lastUtc) {
    period.append(element('p', time(report.firstUtc) + ' → ' + time(report.lastUtc)))
  } else period.append(element('p', 'No se han reconocido fechas.'))
  if (report.undated) period.append(element('small', number(report.undated) + ' registros sin fecha.'))
  section.append(period)
  if (report.coverage) section.append(muted('Cobertura de la exportación: ' + report.coverage + '. El fichero puede contener solo una parte del periodo solicitado.'))
  if (unknown || report.rejected || report.warningCount) section.append(muted('Calidad del análisis: ' + unknown + ' registros sin nivel reconocido; ' +
    report.rejected + ' descartados; ' + report.warningCount + ' avisos de lectura.'))
  section.append(element('small', 'Repeticiones = registros adicionales con el mismo servicio, nivel y mensaje o plantilla. No equivale a operaciones repetidas.'))
  return section
}

function findingCard(finding: Finding, action: (line: number) => HTMLButtonElement): HTMLElement {
  const group = finding.group
  const item = element('article')
  item.className = 'finding'
  const heading = element('div')
  heading.className = 'finding-heading'
  const label = element('strong', group.level + ' · ' + group.service)
  label.dataset.level = group.level
  heading.append(label, element('strong', number(group.count) + (group.count === 1 ? ' registro' : ' registros')))
  item.append(heading, element('p', finding.sample),
    element('small', group.firstUtc ? time(group.firstUtc) +
      (group.firstUtc !== group.lastUtc && group.lastUtc ? ' → ' + time(group.lastUtc) : '') : 'Sin fecha reconocida'),
    action(group.sampleLine))
  return item
}

export function findings(report: Report, action: (line: number) => HTMLButtonElement): HTMLElement {
  const section = element('section')
  section.className = 'table-panel'
  section.id = 'incidents'
  section.append(element('h3', 'Errores y advertencias'))
  for (const [title, levels] of [['Errores y críticos', ['FATAL', 'ERROR']], ['Advertencias', ['WARN']]] as const) {
    const entries = report.findings.filter(f => (levels as readonly string[]).includes(f.group.level))
    const total = levels.reduce((acc, level) => acc + count(report, level), 0)
    const block = element('div')
    block.className = 'incident-section'
    block.append(element('h4', title + ' · ' + number(total) + (total === 1 ? ' registro' : ' registros')))
    if (!entries.length) block.append(muted('Ninguno reconocido.'))
    for (const item of entries.slice(0, 5)) block.append(findingCard(item, action))
    if (entries.length > 5) {
      const more = element('div')
      for (const item of entries.slice(5)) more.append(findingCard(item, action))
      block.append(disclosure('Ver otros ' + (entries.length - 5) + ' grupos', more))
    }
    section.append(block)
  }
  if (report.findingCount > report.findings.length) section.append(muted('Se muestran ' + report.findings.length +
    ' de ' + report.findingCount + ' grupos de incidencias (hasta 50 por nivel). Filtra por servicio, nivel o fecha para acotar.'))
  return section
}

export function chronology(report: Report, exact: HTMLElement, selectBucket: (bucket: Bucket, label: string) => HTMLButtonElement): HTMLElement {
  const section = element('section')
  section.className = 'table-panel chronology'
  section.append(element('h3', 'Cronología de actividad'))
  if (!report.timeline.length) {
    section.append(muted('No hay registros con fecha reconocida.'))
    return section
  }
  const interval = report.bucketMinutes * 60000
  const first = Math.floor(Date.parse(report.timeline[0].startUtc) / interval)
  const last = Math.floor(Date.parse(report.timeline.at(-1)!.startUtc) / interval)
  const indexed = new Map(report.timeline.map(b => [Math.floor(Date.parse(b.startUtc) / interval), b]))
  const maxVolume = Math.max(...report.timeline.map(b => b.count))
  const maxIncidents = Math.max(...report.timeline.map(b => b.warn + b.error + b.fatal))
  section.append(muted('Intervalos de ' + report.bucketMinutes + ' min · UTC. Selecciona una barra para investigar sus registros. Los huecos indican ausencia de registros en el fichero.'))
  for (const [title, max, incidents] of [['Todos los registros', maxVolume, false], ['Solo errores y advertencias', maxIncidents, true]] as const) {
    const label = element('div')
    label.className = 'chart-label'
    label.append(element('strong', title), element('small', 'Máx. ' + number(max) + ' por intervalo'))
    const plot = element('div')
    plot.className = 'timeline-plot'
    plot.style.gridTemplateColumns = 'repeat(' + (last - first + 1) + ', minmax(0, 1fr))'
    plot.setAttribute('role', 'group')
    plot.setAttribute('aria-label', title)
    for (let i = first; i <= last; i++) {
      const bucket = indexed.get(i)
      const caption = bucket ? time(bucket.startUtc) + ' · ' + bucket.count + ' registros · ' + bucket.warn + ' WARN · ' + (bucket.error + bucket.fatal) + ' errores' : ''
      const slot = bucket && (!incidents || bucket.warn + bucket.error + bucket.fatal > 0) ? selectBucket(bucket, caption) : element('div')
      slot.className = 'timeline-slot'
      if (slot instanceof HTMLButtonElement) { slot.textContent = ''; slot.setAttribute('aria-label', caption); slot.title = caption }
      if (bucket) {
        for (const [n, color] of (incidents ? [[bucket.warn, 'warn'], [bucket.error + bucket.fatal, 'error']] : [[bucket.count, 'normal']]) as [number, string][]) {
          const bar = element('span')
          bar.className = 'timeline-bar ' + color
          bar.style.height = (100 * n / Math.max(1, max)) + '%'
          slot.append(bar)
        }
      }
      plot.append(slot)
    }
    section.append(label, plot)
  }
  const axis = element('div')
  axis.className = 'chart-label timeline-axis'
  axis.append(element('small', time(report.timeline[0].startUtc)), element('small', time(report.timeline.at(-1)!.startUtc)))
  section.append(axis)
  const legend = element('div')
  legend.className = 'chart-legend'
  for (const [label, severity] of [['Actividad', 'normal'], ['WARN', 'warn'], ['ERROR / FATAL', 'error']]) {
    const entry = element('span', label)
    entry.className = severity
    legend.append(entry)
  }
  section.append(legend)
  const peaks = [...report.timeline].filter(b => b.warn + b.error + b.fatal > 0)
    .sort((a, b) => (b.warn + b.error + b.fatal) - (a.warn + a.error + a.fatal)).slice(0, 3)
  if (peaks.length) {
    section.append(element('h4', 'Intervalos con más incidencias'))
    const list = element('ul')
    list.className = 'peak-list'
    for (const b of peaks) { const li = element('li'); li.append(selectBucket(b, time(b.startUtc) + ' · ' + (b.error + b.fatal) + ' errores, ' + b.warn + ' WARN')); list.append(li) }
    section.append(list)
  } else section.append(muted('No hay errores ni advertencias con fecha reconocida.'))
  if (report.volumePeakCount) {
    section.append(element('h4', 'Picos de volumen (' + report.volumePeakCount + ')'))
    section.append(muted('Al menos 3× la mediana de intervalos con registros (' + number(report.volumeMedian) + '). No significa necesariamente una incidencia.'))
    const list = element('ul'); list.className = 'peak-list'
    for (const b of report.volumePeaks) { const li = element('li'); li.append(selectBucket(b, time(b.startUtc) + ' · ' + number(b.count) + ' registros')); list.append(li) }
    section.append(list)
  }
  section.append(disclosure('Ver intervalos y recuentos exactos', exact))
  return section
}
