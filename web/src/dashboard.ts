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
  section.append(element('h3', t("Qué muestran estos logs", "What these logs show")))
  const errors = count(report, 'ERROR') + count(report, 'FATAL')
  const warnings = count(report, 'WARN')
  const unknown = count(report, 'UNKNOWN')
  const warningText = warnings === 1 ? t("1 advertencia", "1 warning") : number(warnings) + t(" advertencias", " warnings")
  const httpOnly = report.httpDerived > 0 && report.httpDerived === report.matched
  const headline = element('p', httpOnly ? t("Respuestas HTTP: ", "HTTP responses: ") + number(errors) + " 5xx · " + number(warnings) + " 4xx." : report.matched === 0 ? t("No hay coincidencias con estos filtros.", "No matches for these filters.") :
    unknown === report.matched ? t("No se han reconocido los niveles de estos registros. No se puede determinar si contienen errores.", "The levels of these records were not recognized. Errors cannot be ruled out.") :
    errors > 0 ? (errors === 1 ? t("Se ha detectado 1 registro de error o crítico y ", "Detected 1 error or critical record and ") : t("Se han detectado ", "Detected ") + number(errors) + t(" registros de error o críticos y ", " error or critical records and ")) + warningText + '.' :
      warnings > 0 ? t("No se han detectado errores ni críticos; hay ", "No errors or critical records detected; ") + warningText + '.' :
        t("No se han detectado errores, críticos ni advertencias en los registros interpretados.", "No errors, critical records or warnings detected in the interpreted records."))
  headline.className = errors ? 'summary-error' : warnings || unknown || report.rejected ? 'summary-warning' : 'summary-ok'
  section.append(headline)
  const stats = element('dl')
  stats.className = 'stats diagnosis-stats'
  for (const [label, value, hint, severity] of [
    [t("Registros analizados", "Records analyzed"), report.matched, number(report.accepted + report.rejected) + t(" registros de entrada", " input records"), ''],
    [httpOnly ? "HTTP 5xx" : t("Errores y críticos", "Errors and critical"), errors, httpOnly ? t("Estado HTTP", "HTTP status") : count(report, 'FATAL') + ' FATAL', 'ERROR'],
    [httpOnly ? "HTTP 4xx" : t("Advertencias", "Warnings"), warnings, httpOnly ? t("Estado HTTP", "HTTP status") : 'WARN', 'WARN'],
    [t("Repeticiones", "Repetitions"), report.matched - report.groupCount, number(report.groupCount) + t(" grupos distintos", " distinct groups"), ''],
  ] as const) {
    const box = element('div')
    box.dataset.level = severity
    box.append(element('dt', label), element('dd', number(value)), element('small', hint))
    stats.append(box)
  }
  section.append(stats)
  if (report.httpDerived) section.append(muted(t("Clasificación HTTP inferida: ", "Inferred HTTP classification: ") + number(report.httpDerived) + t(" registros de acceso (1xx–3xx INFO, 4xx WARN, 5xx ERROR). No son niveles emitidos por la aplicación.", " access records (1xx–3xx INFO, 4xx WARN, 5xx ERROR). These are not application-emitted log levels.")))
  const period = element('div')
  period.className = 'observed-period'
  period.append(element('h4', t("Periodo observado (UTC)", "Observed period (UTC)")))
  if (report.firstUtc && report.lastUtc) {
    period.append(element('p', time(report.firstUtc) + ' → ' + time(report.lastUtc)))
  } else period.append(element('p', t("No se han reconocido fechas.", "No timestamps recognized.")))
  if (report.undated) period.append(element('small', number(report.undated) + t(" registros sin fecha.", " undated records.")))
  section.append(period)
  if (report.coverage) section.append(muted(t("Cobertura de la exportación: ", "Export coverage: ") + report.coverage + t(". El fichero puede contener solo una parte del periodo solicitado.", ". The file may contain only part of the requested period.")))
  if (unknown || report.rejected || report.warningCount) section.append(muted(t("Calidad del análisis: ", "Analysis quality: ") + unknown + t(" registros sin nivel reconocido; ", " records with unrecognized level; ") +
    report.rejected + t(" descartados; ", " rejected; ") + report.warningCount + t(" avisos de lectura.", " parsing notices.")))
  section.append(element('small', t("Repeticiones = registros adicionales con el mismo servicio, nivel y mensaje o plantilla. No equivale a operaciones repetidas.", "Repetitions are additional records with the same service, level and message or template. They do not represent repeated operations.")))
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
