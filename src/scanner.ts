import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader'
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'

prepareZXingModule({ overrides: { locateFile: () => new URL(wasmUrl, document.baseURI).href } })

/** Liest Barcodes aus dem Kamerabild, bis einer gefunden oder abgebrochen wird. */
export async function scanVideo(video: HTMLVideoElement, signal: AbortSignal): Promise<string | null> {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  while (!signal.aborted) {
    if (video.videoWidth) {
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      context.drawImage(video, 0, 0)
      const [hit] = await readBarcodes(context.getImageData(0, 0, canvas.width, canvas.height), {
        formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'],
        maxNumberOfSymbols: 1,
      })
      if (hit?.isValid && !signal.aborted) return hit.text
    }
    await new Promise((resolve) => setTimeout(resolve, 150))
  }
  return null
}

/** Fragt den Produktnamen bei Open Food Facts ab. */
export async function lookupProduct(code: string): Promise<string> {
  try {
    const response = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}?fields=product_name,product_name_de,brands`,
      { signal: AbortSignal.timeout(15000) },
    )
    if (response.status === 404) return 'nicht in Open Food Facts gefunden'
    if (!response.ok) return `Open Food Facts antwortet mit Fehler ${response.status}`
    const { product } = await response.json()
    if (!product) return 'nicht in Open Food Facts gefunden'
    return [product.product_name_de || product.product_name, product.brands].filter(Boolean).join(', ') || 'Produkt ohne Namen'
  } catch {
    return 'Open Food Facts war nicht erreichbar'
  }
}
