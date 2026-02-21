import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { generateText, Output } from 'ai'
import { z } from 'zod'

import type { ImageAnalysis } from '../shared/types'

const imageAnalysisSchema = z.object({
  'is-furniture': z.boolean().describe('Whether the image contains a furniture item'),
  category: z.string().describe("Broad furniture category, e.g. 'Tables'"),
  type: z.string().describe("Specific furniture type, e.g. 'Dining Table'"),
  style: z.string().describe("Design style, e.g. 'Mid-Century Modern', 'Scandinavian'"),
  material: z.string().describe("Primary material, e.g. 'Wood', 'Metal', 'Leather'"),
  color: z.string().describe('Primary color or finish'),
  features: z.array(z.string()).describe('Notable features or characteristics'),
  'search-terms': z
    .array(z.string())
    .describe('4-8 keywords/phrases for MongoDB $text search to find similar products'),
  'user-query-interpretation': z
    .string()
    .optional()
    .describe('How the user text query influenced attribute extraction'),
  'user-constraints': z
    .object({
      'max-price': z.number().optional().describe("Maximum price in USD if specified. E.g. 'under 500 dollars' -> 500"),
      'required-materials': z
        .array(z.string())
        .optional()
        .describe('Specific materials explicitly required by the user'),
      'required-colors': z.array(z.string()).optional().describe('Specific colors explicitly required by the user'),
    })
    .optional()
    .describe('Hard constraints explicitly required by the user in their text query'),
})

export async function analyzeImage(
  imageBuffer: Buffer,
  mimeType: string,
  prompt: string,
  userQuery: string | undefined,
  apiKey: string,
): Promise<ImageAnalysis> {
  const google = createGoogleGenerativeAI({ apiKey })
  const userText = userQuery ? `${prompt}\n\nUser query (incorporate into your analysis): "${userQuery}"` : prompt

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
          { type: 'text', text: userText },
        ],
      },
    ],
    output: Output.object({ schema: imageAnalysisSchema }),
  })

  if (!result.output) {
    throw new Error(
      'Gemini did not return structured output for image analysis. Try a different image or check the API key.',
    )
  }

  return result.output
}
