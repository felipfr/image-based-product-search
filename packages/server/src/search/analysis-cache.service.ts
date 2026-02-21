import { createHash } from 'node:crypto'
import { ImageAnalysis } from '../shared/types'

interface AnalysisCacheEntry {
  analysis: ImageAnalysis
  createdAt: number
}

const cache = new Map<string, AnalysisCacheEntry>()
const MAX_CACHE_SIZE = 100

export const analysisCache = {
  get(imageBuffer: Buffer): ImageAnalysis | null {
    const hash = createHash('sha256').update(imageBuffer).digest('hex')
    const item = cache.get(hash)
    if (!item) return null
    cache.delete(hash)
    cache.set(hash, item)
    return item.analysis
  },

  set(imageBuffer: Buffer, analysis: ImageAnalysis): void {
    const hash = createHash('sha256').update(imageBuffer).digest('hex')
    if (cache.size >= MAX_CACHE_SIZE) {
      const oldestKey = cache.keys().next().value
      if (oldestKey) cache.delete(oldestKey)
    }
    cache.set(hash, { analysis, createdAt: Date.now() })
  },

  size(): number {
    return cache.size
  },
}
