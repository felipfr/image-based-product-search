import multipart from '@fastify/multipart'
import Fastify from 'fastify'
import FormData from 'form-data'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import searchRoute from '../search.route'

vi.mock('../../admin/config.service', () => ({
  getApiKey: vi.fn().mockReturnValue('fake-global-key'),
  getConfig: vi.fn().mockReturnValue({
    'max-results': 10,
    'max-candidates': 30,
    'category-filter': [],
    'search-prompt': 'test-s',
    'ranking-prompt': 'test-r',
  }),
}))

vi.mock('../shared/retry', () => ({
  withRetry: vi.fn().mockImplementation(async (fn) => fn()),
}))

vi.mock('../image-resize.service', () => ({
  resizeImage: vi.fn().mockResolvedValue({
    buffer: Buffer.from('mocked-buffer'),
    mimeType: 'image/jpeg',
    resized: false,
    originalDims: [100, 100],
    finalDims: [100, 100],
  }),
}))

vi.mock('../analysis-cache.service', () => ({
  analysisCache: {
    get: vi.fn().mockReturnValue(null),
    set: vi.fn(),
  },
}))

vi.mock('../image-analysis.service', () => ({
  analyzeImage: vi.fn().mockResolvedValue({
    'is-furniture': true,
    category: 'Table',
    type: 'Desk',
    style: 'Modern',
    material: 'Wood',
    color: 'Black',
    features: ['Drawer'],
    'search-terms': ['black wooden desk'],
    'user-constraints': {},
  }),
}))

vi.mock('../product-search.service', () => ({
  searchProducts: vi.fn().mockResolvedValue([{ _id: '1', title: 'Table', price: 100 }]),
}))

vi.mock('../ranking.service', () => ({
  rankProducts: vi
    .fn()
    .mockImplementation(
      async (
        _imageBuffer: Buffer,
        _mimeType: string,
        _analysis: unknown,
        candidates: { _id: string; title: string; price: number }[],
        _prompt: string,
        _userQuery: string | undefined,
        _apiKey: string,
        onChunk?: (chunk: { product: (typeof candidates)[0]; score: number; explanation: string }[]) => void,
      ) => {
        const chunk = [{ product: candidates[0]!, score: 99, explanation: 'Test match' }]
        if (onChunk) onChunk(chunk)
        return chunk
      },
    ),
}))

vi.mock('../product.repository', () => {
  return { MongoProductRepository: class {} }
})

describe('Search Route Orchestrator', () => {
  let app: ReturnType<typeof Fastify>

  beforeEach(async () => {
    vi.clearAllMocks()
    app = Fastify()
    await app.register(multipart)
    await app.register(searchRoute)
  })

  it('rejects completely missing multipart image payloads', async () => {
    const form = new FormData()
    form.append('query', 'find this')
    const res = await app.inject({ method: 'POST', url: '/api/search', headers: form.getHeaders(), payload: form })
    expect(res.statusCode).toBe(400)
    expect(res.json().error).toBe('Image file is required')
  })

  it('processes image analysis and streams SSE correctly down the pipeline', async () => {
    const form = new FormData()
    form.append('image', Buffer.from('fake'), { filename: 'test.jpg', contentType: 'image/jpeg' })
    form.append('query', 'wooden desk')
    const res = await app.inject({ method: 'POST', url: '/api/search', headers: form.getHeaders(), payload: form })
    expect(res.statusCode).toBe(200)
    expect(res.headers['content-type']).toBe('text/event-stream')
    const body = res.payload
    expect(body).toContain('event: results-chunk')
    expect(body).toContain('event: done')
    expect(body).toContain('wooden desk')
  })
})
