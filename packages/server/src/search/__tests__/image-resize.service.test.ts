import sharp from 'sharp'
import { describe, expect, it } from 'vitest'

import { resizeImage } from '../image-resize.service'

describe('Image Resize Service', () => {
  it('passes through small images without resizing them', async () => {
    const originalBuffer = await sharp({
      create: {
        width: 800,
        height: 600,
        channels: 3,
        background: { r: 255, g: 0, b: 0 },
      },
    })
      .jpeg()
      .toBuffer()

    const result = await resizeImage(originalBuffer, 'image/jpeg')
    expect(result.resized).toBe(false)
    expect(result.originalDims).toEqual([800, 600])
    expect(result.finalDims).toEqual([800, 600])
    expect(result.buffer).toBe(originalBuffer)
  })

  it('resizes large images exceeding 1024px maximum bounds', async () => {
    // Generate a 2000x1500 image
    const largeBuffer = await sharp({
      create: {
        width: 2000,
        height: 1500,
        channels: 4,
        background: { r: 0, g: 255, b: 0, alpha: 0.5 },
      },
    })
      .png()
      .toBuffer()

    const result = await resizeImage(largeBuffer, 'image/png')
    expect(result.resized).toBe(true)
    expect(result.originalDims).toEqual([2000, 1500])
    expect(result.finalDims).toEqual([1024, 768])
    expect(result.mimeType).toBe('image/png')
    expect(result.buffer).not.toBe(largeBuffer)
  })

  it('returns original fallback on empty or invalid corrupt image', async () => {
    const corruptBuffer = Buffer.from('this is not an image')
    const result = await resizeImage(corruptBuffer, 'image/jpeg')
    expect(result.resized).toBe(false)
    expect(result.originalDims).toEqual([0, 0])
    expect(result.finalDims).toEqual([0, 0])
    expect(result.buffer).toBe(corruptBuffer)
  })

  it('applies compression output appropriately', async () => {
    const webPBuffer = await sharp({
      create: {
        width: 1500,
        height: 1500,
        channels: 3,
        background: { r: 0, g: 0, b: 255 },
      },
    })
      .webp()
      .toBuffer()
    const result = await resizeImage(webPBuffer, 'image/webp')
    expect(result.resized).toBe(true)
    expect(result.finalDims).toEqual([1024, 1024])
  })
})
