// Sammelt die Lizenztexte aller Bausteine, die mit der App ausgeliefert werden.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

const packages = ['react', 'react-dom', 'scheduler', 'dexie', 'fflate', 'lucide-react', 'tesseract.js', 'tesseract.js-core']
const texts = packages.map((name) => {
  const file = readdirSync(`node_modules/${name}`).find((entry) => /^licen[sc]e/i.test(entry))
  if (!file) throw new Error(`Lizenztext von ${name} fehlt`)
  return `${name}\n\n${readFileSync(`node_modules/${name}/${file}`, 'utf8').trim()}`
})
texts.push(readFileSync('src/fonts/LIZENZ.txt', 'utf8').trim(), readFileSync('public/zutaten/LIZENZ.txt', 'utf8').trim())
writeFileSync('public/lizenzen.txt', texts.join(`\n\n${'='.repeat(60)}\n\n`) + '\n')
