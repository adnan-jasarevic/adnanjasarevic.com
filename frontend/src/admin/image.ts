// Same limit as the API.
const MAX_BYTES = 300 * 1024
const MAX_WIDTH = 1600
const MAX_HEIGHT = 4000
const MIN_WIDTH = 480
const QUALITIES = [0.86, 0.78, 0.7, 0.6]

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))

async function encode(canvas: HTMLCanvasElement, quality: number) {
  const webp = await toBlob(canvas, 'image/webp', quality)
  // Safari can't write webp and hands back a PNG instead.
  if (webp?.type === 'image/webp') return webp
  return toBlob(canvas, 'image/jpeg', quality)
}

/** Scales a picture down and compresses it until the API accepts it. */
export async function prepareScreenshot(file: Blob): Promise<Blob> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error('This file can’t be read as an image. Choose a PNG, JPEG or webp file.')
  }

  try {
    let scale = Math.min(1, MAX_WIDTH / bitmap.width, MAX_HEIGHT / bitmap.height)
    for (let first = true; first || bitmap.width * scale >= MIN_WIDTH; first = false, scale *= 0.85) {
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))
      const context = canvas.getContext('2d')
      if (!context) break
      context.fillStyle = '#fff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.imageSmoothingQuality = 'high'
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      for (const quality of QUALITIES) {
        const blob = await encode(canvas, quality)
        if (blob && blob.size <= MAX_BYTES) return blob
      }
    }
  } finally {
    bitmap.close()
  }
  throw new Error('This picture is still over 300 KB after shrinking it. Crop it or choose a simpler one.')
}
