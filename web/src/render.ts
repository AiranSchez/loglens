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

export function renderReport(root: HTMLElement, report: Report): void {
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
  root.replaceChildren(stats)
  if (!report.matched) root.append(empty('No hay coincidencias con estos filtros.'))
  root.append(split)
  root.append(report.groups.length ? table(`Grupos · ${report.groups.length} de ${report.groupCount}`,
    ['Nivel', 'Servicio', 'Plantilla', 'Coincidencias', 'Línea', 'Primera UTC', 'Última UTC'],
    report.groups.map(g => [g.level, g.service, g.template + (g.truncated ? ' … (recortada)' : ''),
      g.count, g.sampleLine, g.firstUtc ?? '—', g.lastUtc ?? '—'])) : empty('No hay grupos.'))
  root.append(report.timeline.length ? table(`Cronología UTC · intervalos de ${report.bucketMinutes} min`,
    ['Inicio UTC', 'Incidencias', 'WARN', 'ERROR', 'FATAL'],
    report.timeline.map(b => [b.startUtc + (b.clipped ? ' (borde recortado)' : ''), b.count, b.warn, b.error, b.fatal]))
    : empty('No hay incidencias con fecha.'))
  if (report.diagnostics.length) {
    root.append(table('Ejemplos de avisos y descartes', ['Diagnóstico', 'Línea', 'Byte'],
      report.diagnostics.map(d => [diagnosisName[d.code], d.line ?? '—', d.byteOffset ?? '—'])))
  }
}
