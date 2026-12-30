export function preference(key: string): string | null {
  try { return localStorage.getItem('loglens.' + key) } catch { return null }
}

export function savePreference(key: string, value: string): void {
  try { localStorage.setItem('loglens.' + key, value) } catch { /* Private browsing may disable storage. */ }
}

export const palettes = ['pulse', 'ocean', 'ember', 'iris'] as const
export type Palette = typeof palettes[number]

export function applyPalette(value: string | null): Palette {
  const palette = palettes.find(item => item === value) ?? 'pulse'
  document.documentElement.dataset.palette = palette
  return palette
}
