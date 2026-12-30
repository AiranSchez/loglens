import { harnessURL } from './urls'
import { expect, test, type Page } from '@playwright/test'
import type { Format, ProbeMode } from './harness/probe-protocol'

const date = '2026-01-01T11:01:05+01:00'
const message = 'áñ 東京 🚀, "hola"'
const expected = { version: 1, ok: true, accepted: 1, message, utc: '2026-01-01T10:01:05Z', code: '' }
const fixture = {
  csv: `${date},"áñ 東京 🚀, ""hola"""`,
  jsonl: String.raw`{"timestamp":"${date}","message":"\u00e1\u00f1 \u6771\u4eac \ud83d\ude80, \"hola\""}`,
  text: `${date} ${message}`,
}

async function open(page: Page) {
  await page.goto(harnessURL)
  await expect(page.getByRole('status')).toHaveText('Motor listo en Worker')
}

function run(page: Page, files: (string | number[])[], format: Format, repetitions = 1,
  mode: ProbeMode = 'normal') {
  return page.evaluate(({ files, format, repetitions, mode }) => {
    const buffers = files.map(file => (typeof file === 'string'
      ? new TextEncoder().encode(file) : Uint8Array.from(file)).buffer)
    return window.probe.run(buffers, format, repetitions, mode)
  }, { files, format, repetitions, mode })
}

test('Worker de la base /loglens/: Unicode, UTC y errores recuperables', async ({ page, context }) => {
  const requests: { url: string; method: string }[] = []
  context.on('request', request => requests.push({ url: request.url(), method: request.method() }))
  await open(page)
  expect(new URL(page.url()).pathname).toBe('/loglens/tests/harness/index.html')
  const startup = requests.length
  expect(requests.filter(({ url }) => /\.wasm(?:\?|$)/.test(url))).not.toHaveLength(0)
  for (const { url, method } of requests) {
    expect(new URL(url).origin).toBe(new URL(page.url()).origin)
    expect(method).toBe('GET')
  }
  for (const format of ['csv', 'jsonl', 'text'] as const) {
    const report = await run(page, [fixture[format]], format)
    expect(report.results).toEqual([expected])
    expect(report.outstanding).toBe(0)
  }
  const csv = await run(page, [`${date},"sin cerrar`, fixture.csv], 'csv', 2)
  expect(csv.results).toMatchObject([{ ok: false, code: 'BAD_CSV' }, expected])
  const json = await run(page, ['{', fixture.jsonl], 'jsonl', 2)
  expect(json.results).toMatchObject([{ ok: false, code: 'BAD_JSON' }, expected])
  const text = await run(page, ['', [240, 159, 154], fixture.text, `${date} otra línea`], 'text', 4)
  expect(text.results).toMatchObject([
    { ok: false, code: 'EMPTY' }, { ok: false, code: 'INVALID_UTF8' }, expected,
    { ...expected, message: 'otra línea' },
  ])
  expect(requests.slice(startup)).toEqual([])
})

test('ABI: centinelas intactos, reintento exacto y crecimiento real', async ({ page }) => {
  await open(page)
  const retry = await run(page, [fixture.text], 'text', 1, 'retry')
  expect(retry.results).toEqual([expected])
  expect(retry.guarded).toBe(true)
  const [required] = retry.retrySizes
  expect(required).toBeGreaterThan(8)
  expect(retry.retrySizes).toEqual([required, required])
  expect(retry.capacities).toEqual([8, required])
  expect(retry.timings).toHaveLength(1)
  expect(retry.timings[0].executions).toBe(2)
  expect(retry.timings[0].engineMs).toBeGreaterThanOrEqual(0)
  expect(retry.outstanding).toBe(0)

  const growth = await run(page, [fixture.text], 'text', 1, 'growth')
  expect(growth.growth).toBe(true)
  expect(growth.results).toEqual([expected])
  expect(growth.outstanding).toBe(0)
})

test('ABI: fallo de asignación descarta la instancia sin liberar sobre ella', async ({ page }) => {
  await open(page)
  const failed = await run(page, [fixture.text], 'text', 1, 'allocation-failure')
  expect(failed.allocationFailure).toBe(true)
  expect(failed.freesAfterFailure).toBe(0)
  await page.getByRole('button', { name: 'Reiniciar motor' }).click()
  await expect(page.getByRole('status')).toHaveText('Motor listo en Worker')
  expect((await run(page, [fixture.text], 'text')).results).toEqual([expected])
})

test('64 KiB: 100 consultas estables tras calentar, también alternando tamaños', async ({ page }, info) => {
  await open(page)
  const length = 65536 - date.length - 1
  const padded = 'a'.repeat(length)
  for (const alternating of [false, true]) {
    const files = [`${date} ${padded}`]
    if (alternating) files.push(fixture.text)
    const report = await run(page, files, 'text', 110)
    expect(report.timings).toHaveLength(110)
    expect(report.timings.every(t => t.executions >= 1 && t.executions <= 2 && Number.isFinite(t.engineMs) && t.engineMs >= 0)).toBe(true)
    expect(report.results.slice(10)).toEqual(
      Array.from({ length: 100 }, (_, i) => alternating && i % 2 ? expected : { ...expected, message: padded }),
    )
    expect(new Set(report.pages.slice(-20)).size).toBe(1)
    expect(report.outstanding).toBe(0)
    info.annotations.push({
      type: 'páginas WASM',
      description: `${alternating ? 'alternas' : 'fijas'}: calentamiento ${report.pages[9]}, pico ${Math.max(...report.pages)}, últimas 20 ${report.pages.at(-1)}`,
    })
  }
})

test('Cancelar un lote en curso y abrir un archivo nuevo', async ({ page }) => {
  await open(page)
  const cancellation = await page.evaluate(file => {
    const bytes = new TextEncoder().encode(file).buffer
    return window.probe.run([bytes], 'text', 10_000, 'normal', () => {
      document.querySelector<HTMLButtonElement>('#reset')!.click()
    }).then(() => 'no cancelado', (error: Error) => error.message)
  }, fixture.text)
  expect(cancellation).toBe('Análisis cancelado')
  await expect(page.getByRole('status')).toHaveText('Motor listo en Worker')
  expect((await run(page, [`${date} nuevo archivo`], 'text')).results)
    .toEqual([{ ...expected, message: 'nuevo archivo' }])
})

test('Fallo de carga de WASM visible y reinicio recuperable', async ({ page, context }) => {
  const wasm = (url: URL) => url.pathname.startsWith('/loglens/') &&
    url.pathname.endsWith('.wasm') && !url.searchParams.has('import')
  await context.route(wasm, route => route.fulfill({ status: 404 }))
  await page.goto(harnessURL)
  await expect(page.getByRole('status')).toHaveText('No se pudo cargar el motor WASM.')
  await context.unroute(wasm)
  await page.getByRole('button', { name: 'Reiniciar motor' }).click()
  await expect(page.getByRole('status')).toHaveText('Motor listo en Worker')
  expect((await run(page, [fixture.text], 'text')).results).toEqual([expected])
})
