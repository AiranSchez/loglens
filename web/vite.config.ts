import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => ({
  base: '/loglens/',
  appType: 'mpa',
  plugins: mode === 'probe' ? [] : [{
    name: 'loglens-production-policy',
    apply: 'build',
    transformIndexHtml: {
      order: 'pre',
      handler: () => [{
        tag: 'meta',
        attrs: {
          'http-equiv': 'Content-Security-Policy',
          content: "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'",
        },
        injectTo: 'head-prepend',
      }],
    },
  }],
  build: mode === 'probe'
    ? { outDir: '.probe-dist', rolldownOptions: { input: 'tests/harness/index.html' } }
    : undefined,
}))
