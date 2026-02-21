import * as aiModule from 'ai'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { ImageAnalysis, Product } from '../../shared/types'
import { rankProducts } from '../ranking.service'

vi.mock('ai', () => ({
  generateText: vi.fn(),
  Output: { object: vi.fn().mockImplementation((opts) => opts.schema) },
}))

vi.mock('@ai-sdk/google', () => ({
  createGoogleGenerativeAI: vi.fn().mockReturnValue(() => 'mocked-model'),
}))

describe('Ranking Service', () => {
  const mockBuffer = Buffer.from('fake')
  const mockAnalysis: ImageAnalysis = {
    'is-furniture': true,
    category: 'Table',
    type: 'Dining Table',
    style: 'Modern',
    material: 'Wood',
    color: 'Oak',
    features: [],
    'search-terms': [],
  }

  const mockCandidates: Product[] = [
    {
      _id: 'prod-A',
      title: 'Table A',
      category: 'Table',
      type: 'Dining',
      price: 100,
      width: 0,
      depth: 0,
      height: 0,
      description: '',
    },
    {
      _id: 'prod-B',
      title: 'Table B',
      category: 'Table',
      type: 'Dining',
      price: 200,
      width: 0,
      depth: 0,
      height: 0,
      description: '',
    },
    {
      _id: 'prod-C',
      title: 'Table C',
      category: 'Table',
      type: 'Dining',
      price: 300,
      width: 0,
      depth: 0,
      height: 0,
      description: '',
    },
  ]

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('bounces entirely if candidate pool is empty', async () => {
    const generateTextMock = vi.mocked(aiModule.generateText)
    const result = await rankProducts(mockBuffer, 'image/jpeg', mockAnalysis, [], '', undefined, '')
    expect(generateTextMock).not.toHaveBeenCalled()
    expect(result).toEqual([])
  })

  it('ranks items in batches with mocked generator', async () => {
    const generateTextMock = vi.mocked(aiModule.generateText)
    generateTextMock.mockResolvedValue({
      output: {
        rankings: [
          { 'product-id': 'prod-B', score: 95, explanation: 'Perfect match' },
          { 'product-id': 'prod-A', score: 35, explanation: 'Okay match' },
          { 'product-id': 'prod-C', score: 10, explanation: 'Poor match' },
        ],
      },
    } as unknown as Awaited<ReturnType<typeof aiModule.generateText>>)

    const onChunkMock = vi.fn()
    const result = await rankProducts(
      mockBuffer,
      'image/jpeg',
      mockAnalysis,
      mockCandidates,
      'Prompt',
      undefined,
      'key',
      onChunkMock,
    )

    expect(result.length).toBe(2)
    expect(result[0].score).toBe(95)
    expect(result[0].product._id).toBe('prod-B')
    expect(result[1].score).toBe(35)
    expect(result[1].product._id).toBe('prod-A')
    expect(onChunkMock).toHaveBeenCalledTimes(1)
    expect(onChunkMock).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ score: 95 }), expect.objectContaining({ score: 35 })]),
    )
  })

  it('gracefully handles generateText thrown batch rejection maintaining overall fallback empty arrays', async () => {
    const generateTextMock = vi.mocked(aiModule.generateText)
    generateTextMock.mockRejectedValue(new Error('AI Service Offline'))
    const result = await rankProducts(mockBuffer, 'image/png', mockAnalysis, mockCandidates, '', undefined, '')
    expect(result).toEqual([])
  })
})
