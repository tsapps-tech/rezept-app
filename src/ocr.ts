import { createWorker, OEM } from 'tesseract.js'

const file = (name: string) => new URL(`ocr/${name}`, document.baseURI).href

/** Verkleinert sehr große Fotos, damit der Speicher auf dem iPhone reicht. */
async function toCanvas(image: File): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(image)
  const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas
}

/** Erkennt deutschen Text direkt auf dem Gerät. Das Bild wird nirgendwohin geschickt. */
export async function readText(image: File, onProgress: (percent: number) => void): Promise<string> {
  const canvas = await toCanvas(image)
  const worker = await createWorker('deu', OEM.LSTM_ONLY, {
    workerPath: file('worker.min.js'),
    corePath: file('tesseract-core-simd-lstm.wasm.js'),
    langPath: new URL('ocr', document.baseURI).href,
    workerBlobURL: false,
    cacheMethod: 'none', // Die Sprachdatei speichert schon der Service Worker.
    logger: ({ status, progress }) => {
      if (status === 'recognizing text') onProgress(Math.round(progress * 100))
    },
  })
  try {
    return (await worker.recognize(canvas)).data.text.trim()
  } finally {
    await worker.terminate()
  }
}
