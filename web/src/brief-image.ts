/* Hallmark · component: shareable PNG · genre: modern-minimal · theme: Pulse · anchor: mint
 * Hallmark · pre-emit critique: P5 H5 E4 S5 R5 V5
 */
import type { Brief } from './brief'
import { t } from './i18n'
import { fmt } from './triage'

const width = 760
const scale = 2
const margin = 32
const inner = width - 2 * margin
const color = {
  paper: '#0d1d25', text: '#e9f2f5', muted: '#a3bbc5', accent: '#73dec0',
  border: '#304752', panel: '#142a34', error: '#ff8791', warning: '#f6cc79',
}
const fonts = {
  display: '"Avenir Next", system-ui, sans-serif',
  body: 'system-ui, sans-serif',
  mono: 'ui-monospace, SFMono-Regular, Consolas, monospace',
}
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

function layout(ctx: CanvasRenderingContext2D, brief: Brief, draw: boolean): number {
  ctx.textBaseline = 'top'
  const font = (weight: number, size: number, family = fonts.body) => { ctx.font = weight + ' ' + size + 'px ' + family }
  const rect = (x: number, y: number, w: number, h: number, fill: string) => {
    if (draw) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h) }
  }
  const text = (value: string, x: number, y: number, w: number, size: number,
    weight: number, fill: string, align: CanvasTextAlign = 'left', family = fonts.body): number => {
    font(weight, size, family)
    const rows = lines(ctx, value, w)
    const step = Math.ceil(size * 1.36)
    if (draw) {
      ctx.textAlign = align; ctx.fillStyle = fill
      rows.forEach((line, i) => ctx.fillText(line, align === 'right' ? x + w : x, y + i * step))
    }
    return rows.length * step
  }
  const rule = (y: number, x = margin, w = inner) => rect(x, y, w, 1, color.border)
  const table = (heading: string, rows: Row[], x: number, y: number, w: number): number => {
    y += text(heading, x, y, w, 17, 700, color.text) + 8
    const gap = 12
    const labelWidth = Math.floor(w * .68)
    for (const [label, value] of rows) {
      rule(y, x, w)
      const a = text(label, x, y + 8, labelWidth, 14, 500, color.muted)
      const b = text(value, x + labelWidth + gap, y + 8, w - labelWidth - gap, 14, 700, color.text, 'right')
      y += Math.max(a, b) + 16
    }
    return y
  }
  const {total, errors, warnings, routine} = brief.metrics
  const [result, quality, correlations, priorities] = brief.sections
  const [brand, title] = brief.title.split(' · ')
  let y = margin
  text(brand, margin, y, 200, 28, 800, color.text, 'left', fonts.display)
  font(800, 28, fonts.display)
  text('/', margin + ctx.measureText(brand).width, y, 24, 28, 800, color.accent, 'left', fonts.display)
  let left = y + 38
  left += text(title, margin, left, 330, 13, 650, color.muted) + 3
  left += text(brief.subtitle, margin, left, 330, 12, 500, color.muted)
  let right = y + 4
  if (brief.period) {
    const [from, to] = brief.period.split(' → ')
    right += text(from, margin + 336, right, inner - 336, 12, 650, color.text, 'right', fonts.mono)
    if (to) right += text('→ ' + to, margin + 336, right, inner - 336, 12, 500, color.muted, 'right', fonts.mono)
  }
  y = Math.max(left, right) + 12
  rule(y); y += 24

  const top = y
  let headingY = y
  headingY += text(t('Actividad analizada', 'Analyzed activity'), margin, headingY, 260, 23, 750, color.text, 'left', fonts.display) + 4
  const totalLabel = result.rows[0][1]
  font(750, 76, fonts.display)
  const totalSize = Math.min(76, Math.floor(76 * 250 / Math.max(1, ctx.measureText(totalLabel).width)))
  headingY += text(totalLabel, margin, headingY, 258, totalSize, 750, color.text, 'left', fonts.display) - Math.floor(totalSize * .2) + 4
  headingY += text(result.rows[0][0], margin, headingY, 240, 13, 550, color.muted)
  const donutX = margin + 357
  const donutY = top + 68
  const radius = 53
  const data = [
    { label: t('Otros niveles', 'Other levels'), value: total - errors - warnings, tone: color.accent },
    { label: result.rows[2][0], value: warnings, tone: color.warning },
    { label: result.rows[1][0], value: errors, tone: color.error },
  ]
  if (draw) {
    const arc = (from: number, to: number, stroke: string) => {
      ctx.strokeStyle = stroke; ctx.lineWidth = 12
      ctx.beginPath(); ctx.arc(donutX, donutY, radius, from, to); ctx.stroke()
    }
    arc(0, Math.PI * 2, color.border)
    if (total > 0) {
      let angle = -Math.PI / 2
      for (const item of data) {
        const next = angle + item.value / total * Math.PI * 2
        if (next > angle) arc(angle, next, item.tone)
        angle = next
      }
    }
    font(750, 19, fonts.mono); ctx.fillStyle = color.text;ctx.textAlign = 'center'
    ctx.fillText(totalLabel, donutX, donutY - 12)
  }
  let legendY = top + 14
  const legendX = margin + 428
  const legendWidth = inner - 428
  for (const item of data) {
    rect(legendX, legendY + 6, 9, 9, item.tone)
    const numberWidth = 92
    const a = text(item.label, legendX + 17, legendY, legendWidth - numberWidth - 20, 13, 550, color.muted)
    const b = text(fmt(item.value), legendX + legendWidth - numberWidth, legendY - 2, numberWidth, 17, 700, item.tone, 'right', fonts.mono)
    legendY += Math.max(a, b) + 12
  }
  y = Math.max(headingY, legendY, donutY + radius + 10) + 22

  if (brief.peak) {
    const peak = brief.peak
    const panelX = margin + 16, panelY = y + 14, leftWidth = 410, rightWidth = inner - leftWidth - 48
    const titleLabel = peak.label + ' · ' + peak.duration
    font(650, 14)
    const topHeight = lines(ctx, titleLabel, leftWidth).length * Math.ceil(14 * 1.36)
    font(700, 18, fonts.mono)
    const timeHeight = peak.time ? lines(ctx, peak.time, leftWidth).length * Math.ceil(18 * 1.36) : 0
    const peakRows = [
      { label: 'FATAL', value: peak.fatal, tone: color.error },
      { label: 'ERROR', value: peak.error, tone: color.error },
      { label: 'WARN', value: peak.warn, tone: color.warning },
    ].filter(item => item.value > 0)
    const countsHeight = peakRows.length * Math.ceil(15 * 1.36)
    const panelHeight = Math.max(topHeight + (timeHeight ? timeHeight + 5 : 0), countsHeight) + 28
    rect(margin, y, inner, panelHeight, color.panel)
    rect(margin, y, inner, 1, color.border); rect(margin, y + panelHeight - 1, inner, 1, color.border)
    text(titleLabel, panelX, panelY, leftWidth, 14, 650, color.muted)
    if (peak.time) text(peak.time, panelX, panelY + topHeight + 5, leftWidth, 18, 700, color.text, 'left', fonts.mono)
    let countY = panelY
    for (const item of peakRows) countY += text(fmt(item.value) + ' ' + item.label, margin + inner - 16 - rightWidth, countY, rightWidth, 15, 700, item.tone, 'right', fonts.mono)
    y += panelHeight + 24
  }

  y += text(priorities.heading, margin, y, inner, 22, 750, color.text, 'left', fonts.display) + 8
  if (brief.source) {
    y += text(brief.source[0] + ' · ' + brief.source[1], margin, y, inner, 13, 550, color.muted) + 10
  }
  for (const pattern of brief.patterns) {
    rule(y); y += 10
    const tone = pattern.level === 'WARN' ? color.warning : color.error
    const rightWidth = 124
    const heading = pattern.service ? pattern.level + ' · ' + pattern.service : pattern.label
    const topHeight = text(heading, margin, y, inner - rightWidth - 12, 13, 700, tone, 'left', fonts.mono)
    const countHeight = text(pattern.count, margin + inner - rightWidth, y, rightWidth, 13, 650, color.muted, 'right', fonts.mono)
    y += Math.max(topHeight, countHeight)
    if (pattern.template) y += text(pattern.template, margin, y + 3, inner, 15, 650, color.text, 'left', fonts.mono) + 3
    y += 12
  }
  if (!brief.source && !brief.patterns.length && !brief.peak) {
    y += text(priorities.rows[0][1], margin, y, inner, 14, 550, color.muted) + 12
  }

  y += 9; rule(y); y += 14
  const routineTop = y
  const routineLabel = result.rows[4][0]
  const ratio = result.rows[4][1] + ' / ' + totalLabel
  const routineTextHeight = text(routineLabel, margin, y, inner - 210, 15, 650, color.text)
  const ratioHeight = text(ratio, margin + inner - 200, y, 200, 23, 700, color.accent, 'right', fonts.mono)
  y += routineTextHeight + 6
  rect(margin, y, inner - 210, 7, color.border)
  if (total > 0) rect(margin, y, (inner - 210) * routine / total, 7, color.accent)
  y = Math.max(y + 7, routineTop + ratioHeight) + 12
  y += text(result.rows[3][1] + t(' repeticiones adicionales', ' additional repetitions'), margin, y, inner, 13, 500, color.muted)
  y += 20; rule(y); y += 20

  const columnGap = 24
  const column = (inner - columnGap) / 2
  const qualityRows = brief.period ? quality.rows.slice(0, -1) : quality.rows
  y = Math.max(table(quality.heading, qualityRows, margin, y, column),
    table(correlations.heading, correlations.rows, margin + column + columnGap, y, column)) + 20
  rule(y); y += 12
  y += text(brief.note, margin, y, inner, 12, 500, color.muted)
  y += 12
  y += text('LogLens / Blood + WASM', margin, y, inner, 10, 650, color.muted, 'right', fonts.mono)
  return Math.ceil(y + margin)
}

export function renderBriefImage(canvas: HTMLCanvasElement, brief: Brief): void {
  let ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')
  const height = layout(ctx, brief, false)
  canvas.width = width * scale
  canvas.height = height * scale
  ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')
  ctx.scale(scale, scale)
  ctx.fillStyle = color.paper
  ctx.fillRect(0, 0, width, height)
  layout(ctx, brief, true)
}

export function briefPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (blob) resolve(blob)
    else reject(new Error('PNG unavailable'))
  }, 'image/png'))
}
