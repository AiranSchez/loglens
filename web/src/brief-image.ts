import type { Brief } from './brief'

const width = 760
const scale = 2
const margin = 28
const inner = width - 2 * margin
const color = { text: '#182532', muted: '#526172', accent: '#087163', border: '#d5dee5',
  panel: '#f4f7f8', error: '#b32e40', warning: '#9b5b04', white: '#ffffff' }
type Row = [string, string]

function lines(ctx: CanvasRenderingContext2D, value: string, maxWidth: number): string[] {
  const result: string[] = []
  let line = ''
  for (const word of value.trim().split(/\s+/u)) {
    if (!word) continue
    const next = line ? line + ' ' + word : word
    if (ctx.measureText(next).width <= maxWidth) { line = next; continue }
    if (line) result.push(line)
    line = ''
    for (const char of Array.from(word)) {
      if (line && ctx.measureText(line + char).width > maxWidth) { result.push(line); line = '' }
      line += char
    }
  }
  if (line) result.push(line)
  return result.length ? result : ['']
}

function layout(ctx: CanvasRenderingContext2D, brief: Brief, withContext: boolean, draw: boolean): number {
  ctx.textBaseline = 'top'
  const font = (weight: number, size: number) => { ctx.font = weight + ' ' + size + 'px system-ui, sans-serif' }
  const rect = (x: number, y: number, w: number, h: number, fill: string) => {
    if (draw) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h) }
  }
  const text = (value: string, x: number, y: number, w: number, size: number,
    weight: number, fill: string, align: CanvasTextAlign = 'left'): number => {
    font(weight, size)
    const rows = lines(ctx, value, w)
    const step = Math.ceil(size * 1.36)
    if (draw) {
      ctx.textAlign = align; ctx.fillStyle = fill
      rows.forEach((line, i) => ctx.fillText(line, align === 'right' ? x + w : x, y + i * step))
    }
    return rows.length * step
  }
  const table = (heading: string, rows: Row[], x: number, y: number, w: number, narrow = false): number => {
    y += text(heading, x, y, w, 17, 700, color.text) + 7
    const gap = 12
    const labelWidth = Math.floor(w * (narrow ? .68 : withContext ? .4 : .55))
    const valueWidth = w - labelWidth - gap
    for (const [label, value] of rows) {
      rect(x, y, w, 1, color.border)
      const a = text(label, x, y + 7, labelWidth, 14, 500, color.muted)
      const b = text(value, x + labelWidth + gap, y + 7, valueWidth, 14, 650, color.text, 'right')
      y += Math.max(a, b) + 14
    }
    return y
  }

  rect(0, 0, width, 5, color.accent)
  let y = margin
  y += text(brief.title, margin, y, inner, 29, 750, color.text) + 5
  y += text(brief.subtitle, margin, y, inner, 15, 500, color.muted) + 20
  const [result, quality, correlations, priorities] = brief.sections
  y += text(result.heading, margin, y, inner, 17, 700, color.text) + 9
  const cards = result.rows.slice(0, 3)
  const gap = 10
  const cardWidth = Math.floor((inner - gap * (cards.length - 1)) / cards.length)
  const cardHeight = 100
  cards.forEach(([label, value], i) => {
    const x = margin + i * (cardWidth + gap)
    const tone = i === 1 ? color.error : i === 2 ? color.warning : color.accent
    rect(x, y, cardWidth, cardHeight, color.panel)
    rect(x, y, cardWidth, 3, tone)
    text(label, x + 12, y + 12, cardWidth - 24, 14, 650, color.muted)
    text(value, x + 12, y + 53, cardWidth - 24, 29, 750, tone)
  })
  y += cardHeight + 9
  for (const [label, value] of result.rows.slice(3)) {
    rect(margin, y, inner, 1, color.border)
    const a = text(label, margin, y + 8, inner * .7, 14, 500, color.muted)
    const b = text(value, margin + inner * .72, y + 8, inner * .28, 14, 650, color.text, 'right')
    y += Math.max(a, b) + 16
  }
  y += 20
  if (withContext) {
    y = table(quality.heading, quality.rows, margin, y, inner) + 20
    y = table(correlations.heading, correlations.rows, margin, y, inner) + 20
  } else {
    const columnGap = 24
    const column = (inner - columnGap) / 2
    y = Math.max(table(quality.heading, quality.rows, margin, y, column, true),
      table(correlations.heading, correlations.rows, margin + column + columnGap, y, column, true)) + 20
  }
  y = table(priorities.heading, priorities.rows, margin, y, inner) + 16
  rect(margin, y, inner, 2, color.accent)
  y += 12
  y += text(brief.note, margin, y, inner, 12, 500, color.muted)
  return Math.ceil(y + margin)
}

export function renderBriefImage(canvas: HTMLCanvasElement, brief: Brief, withContext: boolean): void {
  let ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')
  const height = layout(ctx, brief, withContext, false)
  canvas.width = width * scale
  canvas.height = height * scale
  ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')
  ctx.scale(scale, scale)
  ctx.fillStyle = color.white
  ctx.fillRect(0, 0, width, height)
  layout(ctx, brief, withContext, true)
}

export function briefPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (blob) resolve(blob)
    else reject(new Error('PNG unavailable'))
  }, 'image/png'))
}
