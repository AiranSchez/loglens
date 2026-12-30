import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => ({
  base: '/loglens/',
  appType: 'mpa',
  build: mode === 'probe'
    ? { outDir: '.probe-dist', rolldownOptions: { input: 'tests/harness/index.html' } }
    : undefined,
}))
