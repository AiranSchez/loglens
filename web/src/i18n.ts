import { japanese } from './ja'
export type Language = 'es' | 'en' | 'ja'
let language: Language = 'es'
export const t = (es: string, en: string): string => language === 'ja' ? japanese[en] ?? en : language === 'en' ? en : es
export const locale = (): string => ({ es: 'es-ES', en: 'en-GB', ja: 'ja-JP' })[language]
export const currentLanguage = (): Language => language

export function setLanguage(next: Language): void {
  language = next
  document.documentElement.lang = language
  document.title = t('LogLens · Analizador local de logs', 'LogLens · Local log analyzer')
  for (const node of document.querySelectorAll<HTMLElement>('[data-en]')) {
    node.dataset.es ??= node.textContent ?? ''
    node.textContent = t(node.dataset.es, node.dataset.en ?? '')
  }
  for (const node of document.querySelectorAll<HTMLElement>('[data-en-aria]')) {
    node.dataset.esAria ??= node.getAttribute('aria-label') ?? ''
    node.setAttribute('aria-label', t(node.dataset.esAria, node.dataset.enAria ?? ''))
  }
  for (const node of document.querySelectorAll<HTMLElement>('[data-en-title]')) {
    node.dataset.esTitle ??= node.title
    node.title = t(node.dataset.esTitle, node.dataset.enTitle ?? '')
  }
  document.querySelector('meta[name="description"]')?.setAttribute('content', t(
    'Analiza y filtra un archivo de logs local sin enviarlo fuera del navegador.',
    'Analyze and filter a log file locally without uploading it.'))
}
