// Legt die Dateien der Texterkennung in public/ocr ab, damit sie von unserer
// eigenen Adresse kommen und auch offline verfügbar sind.
import { copyFileSync, mkdirSync } from 'node:fs'

mkdirSync('public/ocr', { recursive: true })
for (const [from, to] of [
  ['tesseract.js/dist/worker.min.js', 'worker.min.js'],
  ['tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js'],
  ['@tesseract.js-data/deu/4.0.0_best_int/deu.traineddata.gz', 'deu.traineddata.gz'],
]) copyFileSync(`node_modules/${from}`, `public/ocr/${to}`)
