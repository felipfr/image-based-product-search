import sharp from 'sharp'

interface ResizeResult {
  buffer: Buffer
  mimeType: string
  resized: boolean
  originalDims: [number, number]
  finalDims: [number, number]
}

export async function resizeImage(buffer: Buffer, mimeType: string): Promise<ResizeResult> {
  try {
    const image = sharp(buffer)
    const metadata = await image.metadata()

    const width = metadata.width ?? 0
    const height = metadata.height ?? 0

    if (!width || !height) {
      return {
        buffer,
        mimeType,
        resized: false,
        originalDims: [0, 0],
        finalDims: [0, 0],
      }
    }

    if (width <= 1024 && height <= 1024) {
      return {
        buffer,
        mimeType,
        resized: false,
        originalDims: [width, height],
        finalDims: [width, height],
      }
    }

    const resizedImage = image.resize({
      width: 1024,
      height: 1024,
      fit: 'inside',
      withoutEnlargement: true,
    })

    const converters: Record<string, (img: sharp.Sharp) => Promise<Buffer>> = {
      'image/jpeg': (img) => img.jpeg({ quality: 85 }).toBuffer(),
      'image/webp': (img) => img.webp({ quality: 80 }).toBuffer(),
      'image/png': (img) => img.png({ compressionLevel: 8 }).toBuffer(),
    }

    const converter = converters[mimeType] || ((img: sharp.Sharp) => img.toBuffer())
    const finalBuffer = await converter(resizedImage)
    const finalMimeType = mimeType

    const finalMetadata = await sharp(finalBuffer).metadata()

    return {
      buffer: finalBuffer,
      mimeType: finalMimeType,
      resized: true,
      originalDims: [width, height],
      finalDims: [finalMetadata.width ?? 0, finalMetadata.height ?? 0],
    }
  } catch {
    // Best effort on corrupt/invalid image, it will be handled by Gemini and not cause the entire search to fail
    return {
      buffer,
      mimeType,
      resized: false,
      originalDims: [0, 0],
      finalDims: [0, 0],
    }
  }
}
