import { newBase } from './data/store'
import type { Image } from './data/types'

const MAX_SIDE = 1600

/** Verkleinert ein Foto vor dem Speichern. Ein iPhone-Foto schrumpft von einigen MB auf etwa 300 KB. */
export async function readPhoto(file: File): Promise<Image> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const context = canvas.getContext('2d')!
  // Durchsichtige Bilder bekämen als JPEG sonst einen schwarzen Hintergrund.
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82))
  if (!blob) throw new Error('Foto konnte nicht verkleinert werden')
  return { ...newBase(), data: await blob.arrayBuffer(), mime: blob.type, width: canvas.width, height: canvas.height }
}
