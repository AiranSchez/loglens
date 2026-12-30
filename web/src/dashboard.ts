import { t, locale } from './i18n'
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

const number = (n: number) => new Intl.NumberFormat(locale()).format(n)
const count = (report: Report, level: string) => report.levels.find(item => item.name === level)?.count ?? 0
const time = (utc: string) => utc.replace('T', ' ').replace('Z', ' UTC')
const muted = (text: string) => { const p = element('p', text); p.className = 'muted'; return p }

export function summary(report: Report): HTMLElement {
  const section = element('section')
  section.className = 'table-panel summary'
  const errors = count(report, 'ERROR') + count(report, 'FATAL')
  const warnings = count(report, 'WARN')
  const unknown = count(report, 'UNKNOWN')
  const httpOnly = report.httpDerived > 0 && report.httpDerived === report.matched
  const headline = element('h3', httpOnly ? t("Respuestas HTTP: ", "HTTP responses: ") + number(errors) + " 5xx · " + number(warnings) + " 4xx" :
    report.matched === 0 ? t("No hay coincidencias con estos filtros.", "No matches for these filters.") :
    unknown === report.matched ? t("Niveles desconocidos. No se puede determinar si contienen errores.", "Unknown levels. Errors cannot be ruled out.") :
    errors ? t("Errores detectados", "Errors detected") :
    warnings ? (warnings === 1 ? t("1 advertencia", "1 warning") : number(warnings) + t(" advertencias", " warnings")) :
    t("Sin errores ni advertencias reconocidos", "No recognized errors or warnings"))
  headline.className = errors ? 'summary-error' : warnings || unknown || report.rejected ? 'summary-warning' : 'summary-ok'
  const header = element('div')
  header.className = 'summary-heading'
  header.append(headline)
  if (report.firstUtc && report.lastUtc) {
    const period = element('p', time(report.firstUtc) + ' → ' + time(report.lastUtc))
    period.className = 'summary-period'
    header.append(period)
  } else if (report.matched) header.append(muted(t("No se han reconocido fechas.", "No timestamps recognized.")))
  section.append(header)
  const stats = element('dl')
  stats.className = 'stats diagnosis-stats'
  for (const [label, value, severity] of [
    [t("Registros", "Records"), report.matched, ''],
    [httpOnly ? "HTTP 5xx" : t("Errores y críticos", "Errors and critical"), errors, 'ERROR'],
    [httpOnly ? "HTTP 4xx" : t("Advertencias", "Warnings"), warnings, 'WARN'],
    [t("Repeticiones", "Repetitions"), report.matched - report.groupCount, ''],
  ] as const) {
    const box = element('div')
    box.dataset.level = severity
    box.append(element('dt', label), element('dd', number(value)))
    stats.append(box)
  }
  section.append(stats)
  if (report.matched > 0) {
    const strip = element('div')
    strip.className = 'summary-level-strip'
    strip.setAttribute('role','img')
    strip.setAttribute('aria-label', t('Distribución de niveles: ', 'Level distribution: ') + number(errors) + ' ERROR/FATAL, ' + number(warnings) + ' WARN, ' + number(report.matched - errors - warnings) + t(' otros', ' other'))
    for (const [kind, value] of [['other', report.matched - errors - warnings], ['warning', warnings], ['error', errors]] as const) {
      if (!value) continue
      const segment = element('span')
      segment.dataset.kind = kind
      segment.style.width = (100 * value / report.matched) + '%'
      strip.append(segment)
    }
    section.append(strip)
  }
  const alerts = [unknown ? number(unknown) + t(" sin nivel reconocido", " unrecognized levels") : "",
    report.rejected ? number(report.rejected) + t(" descartados", " rejected") : "",
    report.undated ? number(report.undated) + t(" registros sin fecha", " undated records") : "",
    report.warningCount ? number(report.warningCount) + t(" avisos de lectura", " parsing notices") : "",
    report.coverage ? t("Exportación posiblemente parcial", "Possibly partial export") : ""].filter(Boolean)
  if (alerts.length) {
    const info = element('p', alerts.join(' · '))
    info.className = 'summary-caution'
    section.append(info)
  }
  const details = element('div')
  details.append(muted(number(report.accepted + report.rejected) + t(" registros de entrada · ", " input records · ") + number(report.groupCount) + t(" grupos distintos.", " distinct groups.")))
  if (report.httpDerived) section.append(muted(t("Clasificación HTTP inferida: ", "Inferred HTTP classification: ") + number(report.httpDerived) + t(" registros. No son niveles emitidos por la aplicación.", " records. These are not application-emitted log levels.")))
  if (report.coverage) details.append(muted(t("Cobertura de la exportación: ", "Export coverage: ") + report.coverage))
  details.append(muted(t("Las repeticiones agrupan registros del mismo servicio, nivel y patrón. No equivalen a operaciones repetidas.", "Repetitions group records with the same service, level and pattern, not repeated operations.")))
  section.append(disclosure(t("Más detalles", "More details"), details))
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
  heading.append(label, element('strong', number(group.count) + (group.count === 1 ? t(" registro", " record") : t(" registros", " records"))))
  item.append(heading, element('p', finding.sample),
    element('small', group.firstUtc ? time(group.firstUtc) +
      (group.firstUtc !== group.lastUtc && group.lastUtc ? ' → ' + time(group.lastUtc) : '') : t("Sin fecha reconocida", "No recognized timestamp")),
    action(group.sampleLine))
  return item
}

export function findings(report: Report, action: (line: number) => HTMLButtonElement): HTMLElement {
  const section = element('section')
  section.className = 'table-panel'
  section.id = 'incidents'
  section.append(element('h3', t("Errores y advertencias", "Errors and warnings")))
  for (const [title, levels] of [[t("Errores y críticos", "Errors and critical"), ['FATAL', 'ERROR']], [t("Advertencias", "Warnings"), ['WARN']]] as const) {
    const entries = report.findings.filter(f => (levels as readonly string[]).includes(f.group.level))
    const total = levels.reduce((acc, level) => acc + count(report, level), 0)
    const block = element('div')
    block.className = 'incident-section'
    block.append(element('h4', title + ' · ' + number(total) + (total === 1 ? t(" registro", " record") : t(" registros", " records"))))
    if (!entries.length) block.append(muted(t("Ninguno reconocido.", "None recognized.")))
    for (const item of entries.slice(0, 5)) block.append(findingCard(item, action))
    if (entries.length > 5) {
      const more = element('div')
      for (const item of entries.slice(5)) more.append(findingCard(item, action))
      block.append(disclosure(t("Ver otros ", "Show another ") + (entries.length - 5) + t(" grupos", " groups"), more))
    }
    section.append(block)
  }
  if (report.findingCount > report.findings.length) section.append(muted(t("Se muestran ", "Showing ") + report.findings.length +
    t(" de ", " of ") + report.findingCount + t(" grupos de incidencias (hasta 50 por nivel). Filtra por servicio, nivel o fecha para acotar.", " incident groups (up to 50 per level). Filter by service, level or date to narrow results.")))
  return section
}

export function chronology(report: Report, exact: HTMLElement, selectBucket: (bucket: Bucket, label: string) => HTMLButtonElement): HTMLElement {
  const section = element('section')
  section.className = 'table-panel chronology'
  section.append(element('h3', t("Cronología de actividad", "Activity over time")))
  if (!report.timeline.length) {
    section.append(muted(t("No hay registros con fecha reconocida.", "No records with a recognized timestamp.")))
    return section
  }
  section.append(muted(t("Intervalos de ", "Intervals of ") + report.bucketMinutes + t(" min · UTC. Acerca la gráfica o selecciona una barra para investigar sus registros. Los huecos indican ausencia de registros en el fichero.", " min · UTC. Zoom in or select a bar to investigate its records. Gaps indicate no records in the file.")))
  const charts = element('div')
  charts.className = 'activity-charts'
  section.append(charts)
  const legend = element('div')
  legend.className = 'chart-legend'
  for (const [label, severity] of [[t("Otros niveles", "Other levels"), 'normal'], ['WARN', 'warn'], ['ERROR / FATAL', 'error']]) {
    const entry = element('span', label)
    entry.className = severity
    legend.append(entry)
  }
  section.append(legend)
  const peaks = [...report.timeline].filter(b => b.warn + b.error + b.fatal > 0)
    .sort((a, b) => (b.warn + b.error + b.fatal) - (a.warn + a.error + a.fatal)).slice(0, 3)
  if (peaks.length) {
    section.append(element('h4', t("Intervalos con más incidencias", "Intervals with most incidents")))
    const list = element('ul')
    list.className = 'peak-list'
    for (const b of peaks) { const li = element('li'); li.append(selectBucket(b, time(b.startUtc) + ' · ' + (b.error + b.fatal) + t(" errores, ", " errors, ") + b.warn + ' WARN')); list.append(li) }
    section.append(list)
  } else section.append(muted(t("No hay errores ni advertencias con fecha reconocida.", "No timestamped errors or warnings.")))
  if (report.volumePeakCount) {
    section.append(element('h4', t("Picos de volumen (", "Volume peaks (") + report.volumePeakCount + ')'))
    section.append(muted(t("Al menos 3× la mediana de intervalos con registros (", "At least 3× the median of non-empty intervals (") + number(report.volumeMedian) + t("). No significa necesariamente una incidencia.", "). Not necessarily an incident.")))
    const list = element('ul'); list.className = 'peak-list'
    for (const b of report.volumePeaks) { const li = element('li'); li.append(selectBucket(b, time(b.startUtc) + ' · ' + number(b.count) + t(" registros", " records"))); list.append(li) }
    section.append(list)
  }
  section.append(disclosure(t("Ver intervalos y recuentos exactos", "View exact intervals and counts"), exact))
  return section
}
