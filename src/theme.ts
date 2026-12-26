export type Theme = 'auto' | 'light' | 'dark'

/** Liegt in localStorage statt in der Datenbank, damit die Farben schon vor dem ersten Bild stimmen. */
const KEY = 'darstellung'

export const getTheme = (): Theme => {
  const saved = localStorage.getItem(KEY)
  return saved === 'light' || saved === 'dark' ? saved : 'auto'
}

export function applyTheme(theme = getTheme()) {
  document.documentElement.style.colorScheme = theme === 'auto' ? 'light dark' : theme
  const color = getComputedStyle(document.documentElement).backgroundColor
  document.querySelector('meta[name=theme-color]')!.setAttribute('content', color)
}

export function setTheme(theme: Theme) {
  localStorage.setItem(KEY, theme)
  applyTheme(theme)
}

/** Übernimmt die Textgröße, die am iPhone eingestellt ist. 17 px ist dort der Normalwert. */
export function applyTextSize() {
  if (!CSS.supports('font', '-apple-system-body') || !matchMedia('(pointer: coarse)').matches) return
  const probe = document.createElement('span')
  probe.style.font = '-apple-system-body'
  document.body.append(probe)
  const size = parseFloat(getComputedStyle(probe).fontSize)
  probe.remove()
  document.documentElement.style.fontSize = `${Math.min(1.4, Math.max(0.9, size / 17)) * 100}%`
}
