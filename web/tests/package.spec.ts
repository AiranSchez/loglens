import { devices, expect, test, type Page } from '@playwright/test'
import { readFile, open, mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import { reference, referenceNames } from './fixtures/reference'
import { harnessURL } from './urls'

const readyText = 'Motor listo. Selecciona un archivo.'
const asset = /^\/loglens\/assets\/[\w.-]+\.(?:js|css|wasm)$/

async function upload(page: Page, contents: string | Buffer, name = 'sintético.log') {
  await page.getByLabel('Archivo de logs').setInputFiles({
    name, buffer: typeof contents === 'string' ? Buffer.from(contents) : contents,
    mimeType: 'application/octet-stream',
  })
}

for (const blocked of [true, false]) {
  test(`Privacidad: ${blocked ? 'red vigilada y bloqueada, luego sin conexión' : 'red vigilada sin bloqueo'}`, async ({ page, context, baseURL }) => {
    const marker = 'LOG_MARKER_829701_SINTETICO'
    const requests: string[] = []
    const unexpected: string[] = []
    const consoleText: string[] = []
    const origin = new URL(baseURL!).origin
    function allowed(url: string, method: string, data: string | null) {
      const parsed = new URL(url)
      return parsed.origin === origin && !parsed.search && method === 'GET' && data === null &&
        (parsed.pathname === '/loglens/' || parsed.pathname === '/loglens/favicon.svg' || asset.test(parsed.pathname))
    }
    context.on('request', request => {
      const key = `${request.method()} ${request.url()} ${request.postData() ?? ''}`
      requests.push(key)
      if (!allowed(request.url(), request.method(), request.postData())) unexpected.push(key)
    })
    page.on('websocket', socket => unexpected.push(socket.url()))
    page.on('console', message => consoleText.push(message.text()))
    page.on('pageerror', error => unexpected.push(error.message))
    if (blocked) {
      await context.route('**/*', route => {
        const request = route.request()
        return allowed(request.url(), request.method(), request.postData()) ? route.continue() : route.abort()
      })
    }
    await page.goto('./')
    await expect(page.getByRole('status')).toHaveText(readyText)
    await page.waitForLoadState('networkidle')
    expect(requests.some(line => line.includes('.wasm'))).toBeTruthy()
    const initial = requests.length
    await upload(page, `2026-01-01T10:00:00Z ERROR [api] mensaje ${marker}\n2026-01-01T10:01:00Z INFO [api] otro`, `${marker}.log`)
    await expect(page.getByRole('status')).toContainText('2 coincidencias')
    await page.getByRole('button',{name:'Gráficas',exact:true}).click()
    await expect(page.locator('.activity-plot svg')).toHaveCount(2)
    if (blocked) await context.setOffline(true)
    await page.getByText('Filtros de búsqueda', {exact:true}).click()
    await page.getByLabel('Contiene').fill(marker)
    await page.getByRole('button', { name: 'Aplicar filtros' }).click()
    await expect(page.getByRole('status')).toContainText('1 coincidencia')
    const [file] = await Promise.all([
      page.waitForEvent('download'), page.getByRole('button', { name: 'Descargar Markdown' }).click(),
    ])
    const markdown = await readFile(await file.path(), 'utf8')
    expect(markdown).toContain('MARKER')
    expect(markdown).not.toContain(`${marker}.log`)
    expect(requests.slice(initial)).toEqual([])
    expect(unexpected).toEqual([])
    expect([page.url(), ...requests, ...consoleText].join('\n')).not.toContain(marker)
    expect(await context.cookies()).toEqual([])
    expect(await page.evaluate(async () => ({
      local: localStorage.length, session: sessionStorage.length,
      databases: typeof indexedDB.databases === 'function' ? (await indexedDB.databases()).length : 0,
      caches: (await caches.keys()).length,
    }))).toEqual({ local: 0, session: 0, databases: 0, caches: 0 })
  })
}

test('V0.9.9: metadatos, favicon, avisos y política de producción', async ({ page, context }) => {
  await page.goto('./')
  await expect(page.getByRole('status')).toHaveText(readyText)
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/loglens/favicon.svg')
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', 'https://www.airanschez.com/loglens/social.png')
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute('content', /connect-src 'self'/)
  expect((await page.request.get('./favicon.svg')).ok()).toBe(true)
  expect((await page.request.get('./social.png')).headers()['content-type']).toContain('image/png')
  const notice = await page.request.get('./legal/NOTICE.txt')
  expect(await notice.text()).toContain('@tanstack/charts@1.7.2')
  expect(await notice.text()).toContain('Blood 0.0.26')
  const license = await page.request.get('./legal/LICENSE.txt')
  expect(await license.text()).toContain('Copyright (c) 2026 Airán Sánchez')
  await expect(page.getByRole('link',{name:'GitHub · MIT'})).toHaveAttribute('href','https://github.com/AiranSchez/loglens')
  await expect(page.getByRole('link',{name:'GitHub · MIT'})).toHaveAttribute('target','_blank')

  const escaped: string[] = []
  context.on('request', req => { if (req.url().startsWith('https://example.invalid/')) escaped.push(req.url()) })
  const blocked = await page.evaluate(async () => {
    try { await fetch('https://example.invalid/loglens-privacy-probe'); return false }
    catch { return true }
  })
  expect(blocked).toBe(true)
  expect(escaped).toEqual([])
  await page.goto('./?lang=ja')
  await expect(page.locator('html')).toHaveAttribute('lang','ja')
  expect(await page.evaluate(() => localStorage.length)).toBe(0)
  await page.locator('#language').selectOption('en')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang','en')
})

test('V0.9.9: demo y navegación WebKit con perfil iPhone', async ({ browser, browserName, baseURL }) => {
  test.skip(browserName !== 'webkit', 'Perfil iPhone con motor WebKit')
  test.setTimeout(90_000)
  const context = await browser.newContext({ ...devices['iPhone 13'], baseURL, reducedMotion: 'reduce' })
  try {
    const page = await context.newPage()
    await page.goto('./')
    await expect(page.getByRole('status')).toHaveText(readyText)
    await page.getByRole('button', {name:'Probar demo'}).click()
    await expect(page.getByRole('status')).toHaveText('JSONL: 55000 coincidencias · 0 descartes.', {timeout: 60_000})
    await expect(page.locator('#sample-indicator')).toBeVisible()
    const noOverflow = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
    for (const label of ['Gráficas','Incidencias','Cronología','Estadísticas','Originales']) {
      await page.getByRole('button',{name:label,exact:true}).click()
      expect(await noOverflow()).toBe(true)
    }
    await page.locator('#language').selectOption('ja')
    await page.locator('#palette').selectOption('iris')
    await page.locator('#theme').click()
    expect(await noOverflow()).toBe(true)
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja')
    await expect(page.locator('#sample-indicator')).toHaveText('デモ · サンプルデータ')
    await page.locator('#language').selectOption('en')
    await expect(page.getByRole('status')).toHaveText('JSONL: 55000 matches · 0 rejected records.')
    await page.getByRole('button',{name:'Charts',exact:true}).click()
    expect(await noOverflow()).toBe(true)
  } finally { await context.close() }
})

test('Ruta de producción: arranque lento, WASM ausente, reinicio y recarga directa', async ({ page, context }) => {
  const wasm = /\/loglens\/assets\/[\w.-]+\.wasm$/
  let allow = false
  await context.route(wasm, async route => {
    await new Promise(resolve => setTimeout(resolve, 200))
    if (!allow) await route.fulfill({ status: 404 })
    else await route.continue()
  })
  await page.goto('./')
  await expect(page.getByRole('status')).toContainText('No se pudo cargar el motor WASM')
  expect(new URL(page.url()).pathname).toBe('/loglens/')
  await expect(page.getByLabel('Archivo de logs')).toBeDisabled()
  allow = true
  await page.getByRole('button', { name: 'Reiniciar motor' }).click()
  await expect(page.getByRole('status')).toHaveText(readyText)
  await upload(page, reference.jsonl, referenceNames.jsonl)
  await expect(page.getByRole('status')).toHaveText('JSONL: 6 coincidencias · 0 descartes.')
  await page.reload()
  await expect(page.getByRole('status')).toHaveText(readyText)
  await expect(page.getByRole('heading', { name: 'Resultados' })).toBeHidden()
  const missing = await page.request.get('./assets/ausente.wasm')
  expect(missing.status()).toBe(404)
})

test('Varios archivos y límites no presentan un resumen parcial', async ({ page }, info) => {
  await page.goto('./')
  await expect(page.getByRole('status')).toHaveText(readyText)
  await page.evaluate(() => {
    const dt = new DataTransfer()
    for (const name of ['uno.log', 'dos.log']) dt.items.add(new File(['sintético'], name))
    document.querySelector('#drop')!.dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer: dt }))
  })
  await expect(page.getByRole('status')).toHaveText('Selecciona un solo archivo.')
  const tooLarge = info.outputPath('oversized.log')
  await mkdir(dirname(tooLarge), {recursive: true})
  const sparse = await open(tooLarge, 'w')
  await sparse.truncate(100 * 1024 * 1024 + 1)
  await sparse.close()
  await page.getByLabel('Archivo de logs').setInputFiles(tooLarge)
  await expect(page.getByRole('status')).toContainText('100 MiB')
  await upload(page, 'ERROR cabecera\n' + 'x'.repeat(65537))
  await expect(page.getByRole('status')).toContainText('64 KiB por línea')
  await expect(page.getByRole('heading', { name: 'Resultados' })).toBeHidden()
  await upload(page, 'ERROR válido')
  await expect(page.getByRole('status')).toContainText('1 coincidencia')
})

function sample(bytes: number, count: number, services: number, templates: number): string {
  const size = Math.floor(bytes / count)
  const remainder = bytes % count
  return Array.from({ length: count }, (_, i) => {
    const row = `2026-01-01T10:00:00Z ERROR [srv-${i % services}] Plantilla t${i % templates} peticion ${i + 100}`
    return row.padEnd(size - 1 + Number(i < remainder)) + '\n'
  }).join('')
}

interface Timing { type: 'open' | 'query'; ms: number }
declare global {
  interface Window { loglensTestTimings: Timing[] }
}

test('Chromium: latencia de vista y pico lineal en 1 MiB y 8 MiB', async ({ page, context, browserName }, info) => {
  test.skip(browserName !== 'chromium', 'El objetivo de rendimiento está definido para Chromium de escritorio.')
  test.setTimeout(90_000)
  await page.addInitScript(() => {
    const post = Worker.prototype.postMessage
    window.loglensTestTimings = []
    Worker.prototype.postMessage = function (data: { type?: string }) {
      const type = data?.type
      if (type === 'open' || type === 'query') {
        const start = performance.now()
        const status = document.querySelector('#status')!
        const observer = new MutationObserver(() => {
          if (!status.textContent?.includes(' coincidencia')) return
          window.loglensTestTimings.push({ type, ms: performance.now() - start })
          observer.disconnect()
        })
        observer.observe(status, { childList: true })
      }
      return Reflect.apply(post, this, arguments)
    }
  })

  // ASCII en esta muestra para que la padding mida exactamente bytes UTF-8.
  const small = sample(1048576, 10_000, 10, 100)
  const large = sample(8388608, 80_000, 256, 80_000)
  expect(Buffer.byteLength(small)).toBe(1048576)
  expect(Buffer.byteLength(large)).toBe(8388608)
  await page.goto('./')
  await expect(page.getByRole('status')).toHaveText(readyText)
  const apply = page.getByRole('button', { name: 'Aplicar filtros' })
  const search = page.getByLabel('Contiene')
  const state = page.getByRole('status')
  for (let i = 0; i < 6; i++) {
    await upload(page, small)
    await expect(state).toContainText('10000 coincidencias', { timeout: 10_500 })
    await page.getByText('Filtros de búsqueda', {exact:true}).click()
    await search.fill('t42 ')
    await apply.click()
    await expect(state).toContainText('100 coincidencias', { timeout: 10_500 })
  }
  await upload(page, large)
  await expect(state).toContainText('80000 coincidencias', { timeout: 10_500 })
  await page.getByText('Filtros de búsqueda', {exact:true}).click()
  await search.fill('t79842 ')
  await apply.click()
  await expect(state).toContainText('1 coincidencia', { timeout: 10_500 })

  const timings = await page.evaluate(() => window.loglensTestTimings)
  expect(timings).toHaveLength(14)
  expect(Math.max(...timings.map(t => t.ms))).toBeLessThan(10_000)
  const median = (type: Timing['type']) => timings.filter(t => t.type === type)
    .slice(1, 6).map(t => t.ms).sort((a, b) => a - b)[2]

  const harness = await context.newPage()
  await harness.goto(harnessURL + '?engine=v1')
  await expect(harness.getByRole('status')).toHaveText('Motor listo en Worker')
  const peak: number[] = []
  for (const contents of [small, large]) {
    const report = await harness.evaluate(text => window.probe.run([new TextEncoder().encode(text).buffer], 'text'), contents)
    expect(report.outstanding).toBe(0)
    peak.push(Math.max(...report.pages))
  }
  info.annotations.push({
    type: 'rendimiento',
    description: JSON.stringify({ medianOpenMs: median('open'), medianQueryMs: median('query'),
      largeOpenMs: timings[12].ms, largeQueryMs: timings[13].ms, pages: peak }),
  })
})

test('El límite de 60 segundos descarta la sesión y permite volver a abrir', async ({ page }) => {
  await page.clock.install()
  await page.addInitScript(() => {
    const send = Worker.prototype.postMessage
    let firstOpen = true
    Worker.prototype.postMessage = function (data: { type?: string }) {
      if (firstOpen && data?.type === 'open') {
        firstOpen = false
        return
      }
      return Reflect.apply(send, this, arguments)
    }
  })
  await page.goto('./')
  await expect(page.getByRole('status')).toHaveText(readyText)
  await upload(page, 'ERROR petición retenida por la prueba')
  await expect(page.getByRole('status')).toHaveText('Analizando archivo…')
  await expect(page.locator('#progress-bar')).not.toHaveAttribute('value', /.+/)
  await expect(page.locator('#analysis-progress')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cancelar' })).toBeEnabled()
  await page.clock.fastForward(60_001)
  await expect(page.getByRole('status')).toContainText('El análisis superó 60 segundos')
  await expect(page.getByRole('heading', { name: 'Resultados' })).toBeHidden()
  await page.getByRole('button', { name: 'Reiniciar motor' }).click()
  await expect(page.getByRole('status')).toHaveText(readyText)
  await upload(page, 'INFO sesión nueva')
  await page.getByRole('button',{name:'Estadísticas',exact:true}).click()
  await page.getByText(/Todos los grupos ·/).click()
  await expect(page.getByRole('table', { name: /Grupos/ }).getByRole('cell', { name: 'sesión nueva' })).toBeVisible()
})

test('V0.8: ficheros grandes, recuentos exactos y filtro sin perder métricas', async ({ page, browserName }, info) => {
  test.setTimeout(90_000)
  const atLimit = browserName === 'chromium' || process.env.LOGLENS_BENCH_MAX === '1'
  const mib = atLimit ? 100 : 10
  const count = atLimit ? 500_000 : 100_000
  const bytes = mib * 1024 * 1024
  const size = Math.floor(bytes / count)
  const remainder = bytes % count
  const path = info.outputPath('large-synthetic.log')
  await mkdir(dirname(path), { recursive: true })
  const output = await open(path, 'w')
  try {
    for (let start = 0; start < count; start += 5000) {
      const batch = Array.from({ length: Math.min(5000, count - start) }, (_, index) => {
        const i = start + index
        const row = '2026-01-01T10:00:00Z ' + (i % 100 === 0 ? 'ERROR' : 'INFO') +
          ' [api] OperationId=op-' + Math.floor(i / 2) + ' record ' + i + ' '
        return row.padEnd(size - 1 + Number(i < remainder), 'x') + '\n'
      }).join('')
      await output.writeFile(batch)
    }
  } finally { await output.close() }

  await page.goto('./')
  await expect(page.getByRole('status')).toHaveText(readyText)
  await page.getByLabel('Archivo de logs').setInputFiles(path)
  await expect(page.getByRole('status')).toHaveText('Texto plano: ' + count + ' coincidencias · 0 descartes.', { timeout: 60_000 })
  await expect(page.locator('#file-size')).toHaveAttribute('data-bytes', String(bytes))
  await expect(page.locator('#analysis-progress')).toBeHidden()
  const initial = await page.locator('#engine-time').getAttribute('data-ms')
  const rate = await page.locator('#engine-throughput').getAttribute('data-rate')
  expect(Number(initial)).toBeGreaterThan(0)
  expect(Number(rate)).toBeGreaterThan(0)

  await page.getByText('Filtros de búsqueda', { exact: true }).click()
  await page.getByLabel('Nivel', { exact: true }).selectOption('ERROR')
  await page.getByRole('button', { name: 'Aplicar filtros' }).click()
  await expect(page.getByRole('status')).toHaveText('Texto plano: ' + count / 100 + ' coincidencias · 0 descartes.', { timeout: 60_000 })
  await expect(page.locator('#engine-time')).toHaveAttribute('data-ms', initial!)
  await expect(page.locator('#engine-throughput')).toHaveAttribute('data-rate', rate!)
  info.annotations.push({ type: 'rendimiento-v08', description: JSON.stringify({ mib, count, engineMs: Number(initial), recordsPerSecond: Number(rate) }) })
})
