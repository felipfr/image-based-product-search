import * as aiModule from 'ai'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { analyzeImage } from '../image-analysis.service'

vi.mock('ai', () => ({
  generateText: vi.fn(),
  Output: { object: vi.fn().mockImplementation((opts) => opts.schema) },
}))

vi.mock('@ai-sdk/google', () => ({
  createGoogleGenerativeAI: vi.fn().mockReturnValue(() => 'mocked-model'),
}))

describe('Image Analysis Service', () => {
  const mockBuffer = Buffer.from('fake-image')

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('calls Gemini output correctly and parses schema', async () => {
    const mockAnalysisPayload = {
      'is-furniture': true,
      category: 'Seating',
      type: 'Armchair',
      style: 'Modern',
      material: 'Leather',
      color: 'Brown',
      features: ['Tufted'],
      'search-terms': ['brown armchair'],
    }

    const generateTextMock = vi.mocked(aiModule.generateText)
    generateTextMock.mockResolvedValue({
      output: mockAnalysisPayload,
    } as unknown as Awaited<ReturnType<typeof aiModule.generateText>>)
    const result = await analyzeImage(mockBuffer, 'image/jpeg', 'Test prompt', undefined, 'mockKey')
    expect(generateTextMock).toHaveBeenCalledTimes(1)
    const callArgs = generateTextMock.mock.calls[0][0]
    expect(callArgs.messages![0].content![1]).toEqual({ type: 'text', text: 'Test prompt' })
    expect(result).toEqual(mockAnalysisPayload)
  })

  it('incorporates user query context properly', async () => {
    const generateTextMock = vi.mocked(aiModule.generateText)
    generateTextMock.mockResolvedValue({
      output: {
        'is-furniture': false,
        category: '',
        type: '',
        style: '',
        material: '',
        color: '',
        features: [],
        'search-terms': [],
      },
    } as unknown as Awaited<ReturnType<typeof aiModule.generateText>>)

    await analyzeImage(mockBuffer, 'image/jpeg', 'Prompt', 'find a green one', 'mockKey')
    const callArgs = generateTextMock.mock.calls[0][0]
    const textContent = (callArgs.messages![0].content![1] as { text: string }).text
    expect(textContent).toContain('find a green one')
  })

  it('throws an error if structured output is completely missing', async () => {
    const generateTextMock = vi.mocked(aiModule.generateText)
    generateTextMock.mockResolvedValue({} as unknown as Awaited<ReturnType<typeof aiModule.generateText>>)
    await expect(analyzeImage(mockBuffer, 'image/jpeg', '', undefined, '')).rejects.toThrow(
      'Gemini did not return structured output',
    )
  })
})
