const dev = process.env.LOGLENS_TEST_DEV === '1'
export const productURL = `http://127.0.0.1:${dev ? 5173 : 4173}/loglens/`
export const probeRoot = `http://127.0.0.1:${dev ? 5173 : 4273}/loglens/`
export const harnessURL = new URL('tests/harness/index.html', probeRoot).href
