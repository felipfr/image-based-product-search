import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { generateText, Output } from 'ai'
import { z } from 'zod'

import type { ImageAnalysis, Product, RankedResult } from '../shared/types'

const rankingSchema = z.object({
  rankings: z.array(
    z.object({
      'product-id': z.string().describe('Product _id'),
      score: z.number().min(0).max(100).describe('Match score 0-100'),
      explanation: z.string().describe('One sentence explaining the match quality'),
    }),
  ),
})

export async function rankProducts(
  imageBuffer: Buffer,
  mimeType: string,
  analysis: ImageAnalysis,
  candidates: Product[],
  prompt: string,
  userQuery: string | undefined,
  apiKey: string,
  onChunk?: (chunk: RankedResult[]) => void,
): Promise<RankedResult[]> {
  if (candidates.length === 0) return []

  const google = createGoogleGenerativeAI({ apiKey })

  const analysisCompact = JSON.stringify({
    category: analysis.category,
    type: analysis.type,
    style: analysis.style,
    material: analysis.material,
    color: analysis.color,
    features: analysis.features,
  })

  const baseParts = [
    prompt,
    ...(userQuery ? [`\nUser query (factor into scoring): "${userQuery}"`] : []),
    `\n## Analysis\n${analysisCompact}`,
  ]

  const BATCH_SIZE = 6
  const batches: Product[][] = []

  for (let i = 0; i < candidates.length; i += BATCH_SIZE) {
    batches.push(candidates.slice(i, i + BATCH_SIZE))
  }

  const candidateMap = new Map<string, Product>(candidates.map((p) => [p._id, p]))

  const batchPromises = batches.map(async (batch) => {
    const candidateList = batch.map((p) => ({
      id: p._id,
      title: p.title,
      category: p.category,
      type: p.type,
      price: p.price,
      dims: `${p.width}x${p.height}x${p.depth}`,
    }))

    const batchParts = [...baseParts, `\n## Candidates (${candidateList.length})\n${JSON.stringify(candidateList)}`]

    try {
      const result = await generateText({
        model: google('gemini-3-flash-preview'),
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                image: imageBuffer,
                mediaType: mimeType as 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif',
              },
              { type: 'text', text: batchParts.join('') },
            ],
          },
        ],
        output: Output.object({ schema: rankingSchema }),
      })

      const partialRankings = result.output?.rankings || []
      const formattedChunk = partialRankings
        .filter((r) => r.score >= 30 && candidateMap.has(r['product-id']))
        .map((r) => ({
          product: candidateMap.get(r['product-id'])!,
          score: r.score,
          explanation: r.explanation,
        }))

      if (formattedChunk.length > 0 && onChunk) onChunk(formattedChunk)
      return formattedChunk
    } catch (err) {
      console.error('Batch ranking failed:', err)
      // Failsafe: if one batch errors, return empty subset rather than crashing the whole process
      return []
    }
  })

  const allResults = await Promise.all(batchPromises)
  const flattenedRankings = allResults.flat()
  return flattenedRankings.sort((a, b) => b.score - a.score)
}
