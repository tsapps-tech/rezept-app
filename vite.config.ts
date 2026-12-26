import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Trägt nach dem Bauen alle Dateien in den Service Worker ein, damit die App offline startet. */
function offlineFiles(): Plugin {
  return {
    name: 'offline-files',
    apply: 'build',
    closeBundle() {
      const walk = (dir: string): string[] =>
        readdirSync(dir).flatMap((name) => {
          const path = join(dir, name)
          return statSync(path).isDirectory() ? walk(path) : [path]
        })
      const files = walk('dist').filter((file) => !file.endsWith('sw.js') && !/[\\/]ocr[\\/]/.test(file)).sort()
      const hash = createHash('sha256')
      files.forEach((file) => hash.update(file).update(readFileSync(file)))
      const list = ['./', ...files.map((file) => relative('dist', file).replaceAll('\\', '/'))]
      const sw = readFileSync('dist/sw.js', 'utf8')
        .replace('__VERSION__', hash.digest('hex').slice(0, 12))
        .replace('/*__FILES__*/', list.map((file) => JSON.stringify(file)).join(', '))
      writeFileSync('dist/sw.js', sw)
    },
  }
}

export default defineConfig({
  // Relative Pfade: funktioniert unter jeder Adresse, auch in einem Unterordner von GitHub Pages.
  base: './',
  plugins: [react(), offlineFiles()],
  // Ältere Ziele würden light-dark() ersetzen, dann wirkt die Einstellung „Hell/Dunkel“ in der App nicht.
  build: { cssTarget: ['safari17.5', 'chrome123', 'edge123', 'firefox125'] },
  define: {
    __BUILD__: JSON.stringify(new Date().toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Berlin' })),
  },
})
