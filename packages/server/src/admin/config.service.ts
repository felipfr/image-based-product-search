import { z } from 'zod'

import type { SearchConfig } from '../shared/types'

const DEFAULT_SEARCH_PROMPT = `You are a furniture identification expert. Analyze the uploaded image and extract structured information about the furniture piece shown.

If the image does not contain furniture, set isFurniture to false and fill the other fields with your best description of what you see.

For searchTerms, generate 4-8 keywords and short phrases that would find similar products in a furniture catalog using text search. Focus on type, style, material, color, and distinctive features.

If a user query is provided, incorporate it: use it to influence attribute extraction (e.g., "dark wood" should bias toward dark wood material) and include query-relevant terms in searchTerms.`

const DEFAULT_RANKING_PROMPT = `You are a furniture matching expert. Given an analysis of a furniture image and a list of candidate products from a catalog, rank the products by how well they match the image.

Score each product from 0 to 100:
- 90-100: Near-exact match in type, style, material, and features
- 70-89: Same type and similar style/material
- 50-69: Same category but different style or material
- 30-49: Related category or shared features
- 0-29: Poor match

CRITICAL: If the user query specifies constraints, they are HARD FILTERS:
- Price constraints (e.g., "under $500"): Any product exceeding the price limit MUST score 0.
- Material constraints (e.g., "only dark wood"): Products not matching the material MUST score 0.
- Style constraints (e.g., "modern only"): Products not matching the style MUST score 0.
These constraints override visual similarity. A perfect visual match that violates a user constraint MUST score 0.

Be concise in explanations -- one sentence max per product.
Return only products with score >= 30, ordered by score descending.`

export const defaultConfig: SearchConfig = {
  'max-results': 10,
  'max-candidates': 15,
  'category-filter': [],
  'search-prompt': DEFAULT_SEARCH_PROMPT,
  'ranking-prompt': DEFAULT_RANKING_PROMPT,
}

export const searchConfigSchema = z.object({
  'max-results': z.number().int().min(1).max(50).optional(),
  'max-candidates': z.number().int().min(1).max(100).optional(),
  'category-filter': z.array(z.string()).optional(),
  'search-prompt': z.string().min(1).optional(),
  'ranking-prompt': z.string().min(1).optional(),
})

let currentConfig: SearchConfig = { ...defaultConfig }

export function getConfig(): SearchConfig {
  return { ...currentConfig }
}

export function updateConfig(partial: Partial<SearchConfig>): SearchConfig {
  currentConfig = { ...currentConfig, ...partial }
  return getConfig()
}

export function resetConfig(): SearchConfig {
  currentConfig = { ...defaultConfig }
  return getConfig()
}

let apiKey: string | null = null

export function getApiKey(): string | null {
  return apiKey
}

export function setApiKey(key: string): void {
  apiKey = key
}

export function clearApiKey(): void {
  apiKey = null
}
