import { harnessURL } from './urls'
import { expect, test, type Page } from '@playwright/test'
import type { Filters, Format, ProbeMode } from './harness/probe-protocol'
import { reference } from './fixtures/reference'

async function exercise(page: Page, files: string[], format: Format, filters: Partial<Filters> = {},
  repetitions = 1, mode: ProbeMode = 'normal') {
  return page.evaluate(({ files, format, filters, repetitions, mode }) =>
    window.probe.run(files.map(file => new TextEncoder().encode(file).buffer), format,
      repetitions, mode, undefined, filters),
  { files, format, filters, repetitions, mode })
}

test.beforeEach(async ({ page }) => {
  await page.goto(harnessURL + '?engine=v1')
  await expect(page.getByRole('status')).toHaveText('Motor listo en Worker')
})

test('Motor completo: paridad entre CSV, JSONL y texto y oráculo de consultas', async ({ page }) => {
  let previous: unknown
  for (const format of ['text', 'csv', 'jsonl'] as const) {
    const reply = await exercise(page, [reference[format]], format)
    const [report] = reply.results as Record<string, unknown>[]
    expect(report).toMatchObject({
      accepted: 6, rejected: 0, matched: 6, undated: 2, groupCount: 6, format,
      levels: [
        { name: 'TRACE', count: 0 }, { name: 'DEBUG', count: 0 }, { name: 'INFO', count: 1 },
        { name: 'WARN', count: 1 }, { name: 'ERROR', count: 3 }, { name: 'FATAL', count: 0 },
        { name: 'UNKNOWN', count: 1 },
      ],
      services: [{ name: 'api', count: 3 }, { name: 'cola', count: 2 }, { name: '(sin servicio)', count: 1 }],
      timeline: [
        { startUtc: '2026-01-01T10:00:00Z', count: 1, warn: 0, error: 0, fatal: 0 },
        { startUtc: '2026-01-01T10:01:00Z', count: 2, warn: 0, error: 2, fatal: 0 },
        { startUtc: '2026-01-01T10:02:00Z', count: 1, warn: 1, error: 0, fatal: 0 },
      ],
    })
    const groups = report.groups as Record<string, unknown>[]
    const lineOffset = format === 'csv' ? 1 : 0
    expect(groups.find(g => g.template === 'Pedido 123')).toEqual({
      level: 'ERROR', service: 'api', template: 'Pedido 123', truncated: false,
      count: 1, sampleLine: 2 + lineOffset, firstUtc: '2026-01-01T10:01:45Z',
      lastUtc: '2026-01-01T10:01:45Z',
    })
    const normalized = {
      ...report, format: null, groups: groups.map(g => ({ ...g, sampleLine: Number(g.sampleLine) - lineOffset })),
      rows: (report.rows as Record<string, unknown>[]).map(row => ({ ...row, line: Number(row.line) - lineOffset })),
      story: (report.story as {steps: {row: Record<string, unknown>}[]}[]).map(entry => ({...entry, steps: entry.steps.map(step => ({...step, row: {...step.row, line: Number(step.row.line) - lineOffset}}))})),
      findings: (report.findings as {group: Record<string, unknown>; sample: string}[]).map(f => ({...f, group: {...f.group, sampleLine: Number(f.group.sampleLine) - lineOffset}})),
    }
    if (previous !== undefined) expect(normalized).toEqual(previous)
    previous = normalized
    expect(reply.outstanding).toBe(0)

    for (const [filters, matched, undated] of [
      [{ level: 'ERROR', service: 'api' }, 2, 0],
      [{ fromUtc: '2026-01-01T10:01:00Z', toUtc: '2026-01-01T10:02:00Z' }, 2, 0],
      [{ contains: '456' }, 1, 0], [{ service: 'cola' }, 2, 1],
      [{ contains: '東京' }, 1, 0], [{ contains: '🚀' }, 1, 0], [{ contains: 'pedido' }, 0, 0],
      [{}, 6, 2],
    ] as const) {
      const filtered = await exercise(page, [reference[format]], format, filters)
      expect(filtered.results).toMatchObject([{ accepted: 6, matched, undated }])
    }
  }
})

test('Motor completo: ABI sin escrituras parciales y meseta tras 100 consultas', async ({ page }, info) => {
  const guarded = await exercise(page, [reference.text], 'text', {}, 1, 'retry')
  expect(guarded.guarded).toBe(true)
  expect(guarded.capacities).toEqual([8, guarded.retrySizes[0]])
  expect(new Set(guarded.retrySizes).size).toBe(1)
  expect(guarded.outstanding).toBe(0)

  const fixed = 'x'.repeat(65536)
  for (const files of [[fixed], [fixed, reference.text]]) {
    const report = await exercise(page, files, 'text', {}, 110)
    expect(new Set(report.pages.slice(-20)).size).toBe(1)
    expect(report.outstanding).toBe(0)
    for (let i = 10; i < 110; i++) expect(report.results[i]).toEqual(report.results[i % files.length])
    info.annotations.push({ type: 'páginas v1', description: `${files.length}: ${Math.max(...report.pages)}` })
  }
})
