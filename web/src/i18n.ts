export type Language = 'es' | 'en'
let language: Language = 'es'
export const t = (es: string, en: string): string => language === 'en' ? en : es
export const locale = (): string => language === 'en' ? 'en-GB' : 'es-ES'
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
}
