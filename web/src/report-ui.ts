import { element } from './dashboard'
import type { Filters, InvestigationWindow, StoryMode } from './protocol'

export type ExplorerSelection = { group?: number; page?: number; detail?: number; storyPage?: number; storyDetail?: number; correlation?: number; storyMode?: StoryMode; window?: InvestigationWindow; trace?: number; quick?: Partial<Pick<Filters, "level" | "service">>; resetQuick?: boolean }
export type Select = (selection: ExplorerSelection) => void
export type ReportView = 'activity' | 'statistics' | 'originals'

export function action(label: string, run: () => void, boundary = false): HTMLButtonElement {
  const button = element('button', label)
  button.type = 'button'
  button.dataset.explorer = 'true'
  button.dataset.boundary = String(boundary)
  button.disabled = boundary
  button.addEventListener('click', run)
  return button
}

export function table(title: string, headings: string[], rows: (number | string | HTMLElement)[][]): HTMLElement {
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

export function muted(text: string): HTMLElement {
  const p = element('p', text)
  p.className = 'muted'
  return p
}
