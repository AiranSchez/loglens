const dev = process.env.LOGLENS_TEST_DEV === '1'
export const productPort = Number(process.env.LOGLENS_TEST_PORT ?? (dev ? 5173 : 4173))
export const probePort = dev ? productPort : Number(process.env.LOGLENS_PROBE_PORT ?? 4273)
export const productURL = `http://127.0.0.1:${productPort}/loglens/`
export const probeRoot = `http://127.0.0.1:${probePort}/loglens/`
export const harnessURL = new URL('tests/harness/index.html', probeRoot).href
