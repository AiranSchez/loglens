import { diagnosisName } from './markdown'
import type { Count, Report } from './protocol'

function element<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string | number): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (text !== undefined) node.textContent = String(text)
  return node
}

function table(title: string, headings: string[], rows: (number | string | HTMLElement)[][]): HTMLElement {
  const panel = element('div')
  panel.className = 'table-panel'
  const scroll = element('div')
  scroll.className = 'table-scroll'
  scroll.tabIndex = 0
  scroll.setAttribute('role', 'region')
  scroll.setAttribute('aria-label', title)
  const grid = element('table')
  grid.createCaption().textContent = title
  const header = grid.createTHead().insertRow()
  for (const heading of headings) {
    const th = element('th', heading)
    th.scope = 'col'
    header.append(th)
  }
  const body = grid.createTBody()
  for (const values of rows) {
    const row = body.insertRow()
    for (const value of values) {
      const cell = row.insertCell()
      if (value instanceof HTMLElement) cell.append(value)
      else cell.textContent = String(value)
    }
  }
  scroll.append(grid)
  panel.append(scroll)
  return panel
}

function counts(title: string, name: string, entries: Count[], matched: number): HTMLElement {
  return table(title, [name, 'Coincidencias'], entries.map(item => {
    const number = element('div', item.count)
    const bar = element('div')
    bar.className = 'bar'
    bar.style.width = matched === 0 ? '0%' : `${100 * item.count / matched}%`
    bar.setAttribute('aria-hidden', 'true')
    number.append(bar)
    return [item.name, number]
  }))
}

function empty(title: string): HTMLElement {
  const paragraph = element('p', title)
  paragraph.className = 'muted'
  return paragraph
}

type ExplorerSelection = { group?: number; page?: number; detail?: number }

function action(label: string, run: () => void, boundary = false): HTMLButtonElement {
  const button = element('button', label)
  button.type = 'button'
  button.dataset.explorer = 'true'
  button.dataset.boundary = String(boundary)
  button.disabled = boundary
  button.addEventListener('click', run)
  return button
}

function summary(report: Report, select: (selection: ExplorerSelection) => void): HTMLElement {
  const section = element('section')
  section.className = 'table-panel summary'
  section.append(element('h3', 'Qué muestran estos logs'))
  const count = (level: string) => report.levels.find(item => item.name === level)?.count ?? 0
  const errors = count('ERROR') + count('FATAL')
  const warnings = count('WARN')
  const unknown = count('UNKNOWN')
  const warningText = warnings === 1 ? '1 advertencia' : `${warnings} advertencias`
  const headline = element('p', report.matched === 0 ? 'No hay registros que coincidan con los filtros.' :
    unknown === report.matched ? 'No se han reconocido los niveles de estos registros. No se puede determinar si contienen errores.' :
    errors > 0 ? `Se han detectado ${errors} registros de error o críticos y ${warningText}.` :
      warnings > 0 ? `No se han detectado errores ni críticos; hay ${warningText}.` :
        'No se han detectado errores, críticos ni advertencias en los registros interpretados.')
  headline.className = errors ? 'summary-error' : warnings || unknown || report.rejected ? 'summary-warning' : 'summary-ok'
  section.append(headline)
  section.append(element('p', `Registros analizados: ${report.matched} de ${report.accepted} válidos. ${report.rejected} descartados.`))
  if (report.firstUtc && report.lastUtc) section.append(element('p', `Periodo observado (UTC): ${report.firstUtc} – ${report.lastUtc}.`))
  if (report.coverage) section.append(element('p', `Cobertura indicada por la exportación: ${report.coverage}. No representa necesariamente todos los logs del intervalo solicitado.`))
  if (unknown || report.rejected) section.append(element('p', `Precaución: ${unknown} registros sin nivel reconocido y ${report.rejected} descartados. No se puede inferir ausencia de incidencias en ellos.`))
  if (report.findings.length) {
    section.append(element('h3', 'Hallazgos prioritarios'))
    for (const finding of report.findings) {
      const group = finding.group
      const item = element('article')
      item.className = 'finding'
      item.append(element('strong', `${group.level} · ${group.service} · ${group.count} ocurrencia(s)`),
        element('p', finding.sample),
        element('small', group.firstUtc ? `Primera aparición: ${group.firstUtc} · última: ${group.lastUtc}` : 'Sin fecha reconocida'),
        action('Investigar', () => select({ group: group.sampleLine })))
      section.append(item)
    }
  }
  if (report.groups.length) {
    section.append(element('h3', 'Actividad más frecuente'))
    const list = element('ul')
    for (const top of report.groups.slice(0, 3)) {
      const item = element('li', `${top.template} (${top.count} registros, ${top.level}, ${(100 * top.count / report.matched).toFixed(1)} %).`)
      item.append(document.createTextNode(' '), action('Investigar', () => select({group: top.sampleLine})))
      list.append(item)
    }
    section.append(list)
  }
  section.append(element('small', 'Las frecuencias cuentan registros, no operaciones únicas. El resumen es determinista y no demuestra la salud del sistema fuera del fichero ni la causa raíz.'))
  return section
}

export function renderReport(root: HTMLElement, report: Report, select: (selection: ExplorerSelection) => void): void {
  const stats = element('dl')
  stats.className = 'stats'
  for (const [label, value] of [
    ['Aceptados', report.accepted], ['Descartados', report.rejected], ['Avisos', report.warningCount],
    ['Coincidencias', report.matched], ['Sin fecha', report.undated],
  ] as const) {
    const box = element('div')
    box.append(element('dt', label), element('dd', value))
    stats.append(box)
  }
  const split = element('div')
  split.className = 'split'
  split.append(counts('Niveles', 'Nivel', report.levels, report.matched),
    counts('Servicios', 'Servicio', report.services, report.matched))
  root.replaceChildren(summary(report, select), stats)
  if (!report.matched) root.append(empty('No hay coincidencias con estos filtros.'))
  root.append(split)
  root.append(report.groups.length ? table(`Grupos · ${report.groups.length} de ${report.groupCount}`,
    ['Nivel', 'Servicio', 'Plantilla', 'Coincidencias', 'Línea', 'Primera UTC', 'Última UTC', 'Acción'],
    report.groups.map(g => [g.level, g.service, g.template + (g.truncated ? ' … (recortada)' : ''),
      g.count, g.sampleLine, g.firstUtc ?? '—', g.lastUtc ?? '—', action('Ver registros', () => select({ group: g.sampleLine }))])) : empty('No hay grupos.'))
  const explorer = element('section')
  explorer.className = 'table-panel'
  explorer.id = 'log-explorer'
  explorer.append(element('h3', 'Explorador de logs'))
  const controls = element('div')
  controls.className = 'actions'
  const start = report.page * 20
  controls.append(element('span', report.rowCount ? `Registros ${start + 1}–${Math.min(start + 20, report.rowCount)} de ${report.rowCount}` : 'No hay registros.'))
  if (report.groupLine) {
    controls.append(element('span', `Grupo de la línea ${report.groupLine}`),
      action('Todos los grupos', () => select({ group: 0 })))
  }
  controls.append(action('Anterior', () => select({ page: report.page - 1 }), report.page === 0),
    action('Siguiente', () => select({ page: report.page + 1 }), start + 20 >= report.rowCount))
  explorer.append(controls)
  if (report.rows.length) explorer.append(table('Registros', ['Línea', 'Fecha UTC', 'Nivel', 'Servicio', 'Mensaje original', 'Acción'],
    report.rows.map(row => [row.line, row.timeUtc ?? '—', row.level, row.service,
      row.message + (row.truncated ? ' …' : ''), action('Detalle', () => select({ detail: row.line }))])))
  if (report.detail) {
    const panel = element('div')
    panel.className = 'log-detail'
    panel.append(element('h3', `Detalle · línea ${report.detail.line}`),
      element('pre', report.detail.message + (report.detail.truncated ? ' … (recortado)' : '')),
      element('h3', 'Registro original'),
      element('pre', (report.detailRaw ?? '—') + (report.detailRawTruncated ? ' … (recortado)' : '')),
      action('Cerrar detalle', () => select({ detail: 0 })))
    explorer.append(panel)
  }
  root.append(explorer)
  root.append(report.timeline.length ? table(`Cronología UTC · intervalos de ${report.bucketMinutes} min`,
    ['Inicio UTC', 'Incidencias', 'WARN', 'ERROR', 'FATAL'],
    report.timeline.map(b => [b.startUtc + (b.clipped ? ' (borde recortado)' : ''), b.count, b.warn, b.error, b.fatal]))
    : empty('No hay incidencias con fecha.'))
  if (report.diagnostics.length) {
    root.append(table('Ejemplos de avisos y descartes', ['Diagnóstico', 'Línea', 'Byte'],
      report.diagnostics.map(d => [diagnosisName[d.code], d.line ?? '—', d.byteOffset ?? '—'])))
  }
}
