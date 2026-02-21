import { describe, expect, it } from 'vitest'

import type { ImageAnalysis } from '../../shared/types'
import { analysisCache } from '../analysis-cache.service'

describe('Analysis Cache Service', () => {
  const createFakeAnalysis = (id: string): ImageAnalysis =>
    ({
      'is-furniture': true,
      'search-terms': [id],
      'user-constraints': {},
      category: 'Sofa',
      type: 'Sectional',
      color: 'Red',
      material: 'Leather',
      style: 'Modern',
      features: ['Comfortable'],
    }) as ImageAnalysis

  it('sets and gets analysis for identical buffers based on sha256', () => {
    const buffer = Buffer.from('test-image-content-1')
    const analysis = createFakeAnalysis('1')
    analysisCache.set(buffer, analysis)
    const identicalBuffer = Buffer.from('test-image-content-1')
    const result = analysisCache.get(identicalBuffer)
    expect(result).toEqual(analysis)
  })

  it('returns null if analysis is not cached', () => {
    const buffer = Buffer.from('non-existent-image')
    expect(analysisCache.get(buffer)).toBeNull()
  })

  it('evicts the oldest item when reaching the 100 cache size limit (LRU)', () => {
    for (let i = 0; i < 100; i++) {
      const buf = Buffer.from(`img-${i}`)
      analysisCache.set(buf, createFakeAnalysis(`${i}`))
    }

    expect(analysisCache.get(Buffer.from('img-0'))).not.toBeNull()
    analysisCache.set(Buffer.from('img-101'), createFakeAnalysis('101'))
    expect(analysisCache.size()).toBe(100)
    expect(analysisCache.get(Buffer.from('img-1'))).toBeNull()
    expect(analysisCache.get(Buffer.from('img-0'))).not.toBeNull()
    expect(analysisCache.get(Buffer.from('img-101'))).not.toBeNull()
  })
})
