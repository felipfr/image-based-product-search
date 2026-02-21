import { FastifyPluginAsync } from 'fastify'

import { getApiKey, getConfig } from '../admin/config.service'
import { withRetry } from '../shared/retry'
import type { ImageAnalysis, Product, SearchConfig } from '../shared/types'
import { analysisCache } from './analysis-cache.service'
import { analyzeImage } from './image-analysis.service'
import { resizeImage } from './image-resize.service'
import { filterByPrice } from './price-filter.service'
import { searchProducts } from './product-search.service'
import { MongoProductRepository } from './product.repository'
import { rankProducts } from './ranking.service'

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

const ERROR_PATTERNS: [test: (msg: string) => boolean, response: string][] = [
  [(msg) => msg.includes('API_KEY_INVALID') || msg.includes('401'), 'Invalid API key -- please check and try again'],
  [(msg) => msg.includes('429') || msg.includes('quota'), 'Too many requests, try again shortly'],
  [(msg) => msg.includes('ECONNREFUSED') || msg.includes('topology'), 'Database unavailable'],
]

const productRepository = new MongoProductRepository()

const searchRoute: FastifyPluginAsync = async (fastify) => {
  fastify.post(
    '/api/search',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const totalStart = Date.now()
      const config = getConfig()
      const log = request.log
      const reqId = request.id

      const {
        imageBuffer: originalImageBuffer,
        mimeType: originalMimeType,
        userQuery,
        perRequestApiKey,
      } = await parseMultipartPayload(
        request.parts() as AsyncIterable<{
          type: string
          fieldname: string
          mimetype?: string
          value?: unknown
          toBuffer?: () => Promise<Buffer>
        }>,
      )

      if (!originalImageBuffer) return reply.status(400).send({ error: 'Image file is required' })
      if (!ALLOWED_MIME_TYPES.has(originalMimeType))
        return reply.status(400).send({ error: 'Please upload an image file (JPEG, PNG, WebP)' })

      const apiKey = perRequestApiKey ?? getApiKey()

      if (!apiKey) {
        return reply.status(401).send({
          error: 'API key required -- set it in the admin panel or provide it with the request',
        })
      }

      log.info(
        {
          mimeType: originalMimeType,
          imageSizeKb: Math.round(originalImageBuffer.length / 1024),
          userQuery: userQuery ?? '(none)',
          keySource: perRequestApiKey ? 'per-request' : 'server',
        },
        'Search pipeline started',
      )

      reply.raw.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      })

      const send = (event: string, data: Record<string, unknown>) => {
        reply.raw.write(sseEvent(event, reqId, data))
      }

      try {
        const {
          buffer: imageBuffer,
          mimeType,
          resized,
          originalDims,
          finalDims,
        } = await resizeImage(originalImageBuffer, originalMimeType)

        if (resized) {
          log.info(
            { originalDims, finalDims, newSizeKb: Math.round(imageBuffer.length / 1024) },
            'Image resized before analysis',
          )
        }

        let analysis: ImageAnalysis | null = null
        let analysisMs = 0

        const cachedAnalysis = analysisCache.get(imageBuffer)

        if (cachedAnalysis) {
          analysis = cachedAnalysis
          log.info('Step 1/3 - Cache hit, bypassing Gemini image analysis')
          send('step', { step: 'analyzing', message: 'Loaded image analysis from cache...' })
        } else {
          send('step', { step: 'analyzing', message: 'Analyzing image with AI...' })

          const analysisStart = Date.now()
          analysis = await withRetry(
            () => analyzeImage(imageBuffer, mimeType, config['search-prompt'], userQuery, apiKey),
            {
              onRetry: (attempt) => {
                send('step', { step: 'analyzing', message: `Analyzing image (retry ${attempt}/3)...` })
                log.warn({ attempt }, 'Retrying analyzeImage API call')
              },
            },
          )

          analysisMs = Date.now() - analysisStart
          analysisCache.set(imageBuffer, analysis)

          log.info(
            { analysisMs, isFurniture: analysis['is-furniture'], category: analysis.category, type: analysis.type },
            'Step 1/3 - Image analysis complete',
          )
        }

        send('analysis', { analysis, timing: { analysisMs } })

        if (!analysis['is-furniture']) {
          const totalMs = Date.now() - totalStart
          log.info({ totalMs }, 'Pipeline stopped -- not furniture')
          send(
            'done',
            buildDonePayload({
              results: [],
              analysis,
              userQuery,
              searchQuery: '',
              candidateCount: 0,
              timing: { analysisMs, searchMs: 0, rankingMs: 0, totalMs },
              config,
            }),
          )
          reply.raw.end()
          return reply
        }

        const maxPriceLimit = analysis['user-constraints']?.['max-price'] ?? null

        send('step', { step: 'searching', message: 'Searching product catalog...' })

        const searchStart = Date.now()
        let candidates = await searchProducts(analysis, config, productRepository)
        const searchMs = Date.now() - searchStart
        const searchQuery = analysis['search-terms'].join(' ')

        log.info({ searchMs, candidates: candidates.length, query: searchQuery }, 'Step 2/3 - Catalog search complete')

        candidates = applyUserConstraints(candidates, analysis['user-constraints'], log)

        send('candidates', { count: candidates.length, searchQuery, priceLimit: maxPriceLimit, timing: { searchMs } })

        if (candidates.length === 0) {
          const totalMs = Date.now() - totalStart
          log.info({ totalMs }, 'Pipeline stopped -- no candidates found after constraints')
          send(
            'done',
            buildDonePayload({
              results: [],
              analysis,
              userQuery,
              searchQuery,
              candidateCount: 0,
              timing: { analysisMs, searchMs, rankingMs: 0, totalMs },
              config,
            }),
          )
          reply.raw.end()
          return reply
        }

        send('step', { step: 'ranking', message: 'Ranking results with AI...' })

        const rankingStart = Date.now()
        const results = await withRetry(
          () =>
            rankProducts(
              imageBuffer,
              mimeType,
              analysis as ImageAnalysis,
              candidates,
              config['ranking-prompt'],
              userQuery,
              apiKey,
              (chunk) => {
                send('results-chunk', { chunk })
              },
            ),
          {
            onRetry: (attempt) => {
              send('step', { step: 'ranking', message: `Ranking results (retry ${attempt}/3)...` })
              log.warn({ attempt }, 'Retrying rankProducts API call')
            },
          },
        )

        const rankingMs = Date.now() - rankingStart
        const totalMs = Date.now() - totalStart

        const rankedResults = results.slice(0, config['max-results'])

        log.info(
          { rankingMs, ranked: results.length, returned: rankedResults.length, topScore: rankedResults[0]?.score ?? 0 },
          'Step 3/3 - Re-ranking complete',
        )

        log.info(
          { totalMs, analysisMs, searchMs, rankingMs, returned: rankedResults.length },
          'Pipeline finished in %dms',
          totalMs,
        )

        send(
          'done',
          buildDonePayload({
            results: rankedResults,
            analysis,
            userQuery,
            searchQuery,
            candidateCount: candidates.length,
            timing: { analysisMs, searchMs, rankingMs, totalMs },
            config,
            priceLimitApplied: maxPriceLimit,
          }),
        )

        reply.raw.end()
        return reply
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        const totalMs = Date.now() - totalStart

        log.error(
          { totalMs, errorType: err instanceof Error ? err.constructor.name : 'Unknown' },
          'Pipeline failed: %s',
          message,
        )

        send('error', { message: mapErrorMessage(message) })
        reply.raw.end()
        return reply
      }
    },
  )
}

// Helpers

interface MultipartPayload {
  imageBuffer: Buffer | null
  mimeType: string
  userQuery: string | undefined
  perRequestApiKey: string | undefined
}

async function parseMultipartPayload(
  parts: AsyncIterable<{
    type: string
    fieldname: string
    mimetype?: string
    value?: unknown
    toBuffer?: () => Promise<Buffer>
  }>,
): Promise<MultipartPayload> {
  const payload: MultipartPayload = {
    imageBuffer: null,
    mimeType: '',
    userQuery: undefined,
    perRequestApiKey: undefined,
  }

  for await (const part of parts) {
    if (part.type === 'file' && part.fieldname === 'image') {
      payload.mimeType = part.mimetype!
      payload.imageBuffer = await part.toBuffer!()
      continue
    }

    if (part.type !== 'field' || !part.value) continue

    switch (part.fieldname) {
      case 'query':
        payload.userQuery = String(part.value)
        break
      case 'apiKey':
        payload.perRequestApiKey = String(part.value).trim()
        break
    }
  }

  return payload
}

function applyUserConstraints(
  candidates: Product[],
  constraints: ImageAnalysis['user-constraints'],
  log: { info: (...args: unknown[]) => void },
): Product[] {
  let filtered = candidates

  const maxPrice = constraints?.['max-price']
  if (maxPrice) {
    const beforeCount = filtered.length
    filtered = filterByPrice(filtered, maxPrice)
    log.info(
      { before: beforeCount, after: filtered.length, limit: maxPrice },
      'Filtered candidates by user extracted maxPrice',
    )
  }

  const requiredColors = constraints?.['required-colors']
  if (requiredColors && requiredColors.length > 0) {
    const normalized = requiredColors.map((c: string) => c.toLowerCase())
    filtered = filtered.filter((c) => {
      const text = `${c.title} ${c.description}`.toLowerCase()
      return normalized.some((color: string) => text.includes(color))
    })
  }

  const requiredMaterials = constraints?.['required-materials']
  if (requiredMaterials && requiredMaterials.length > 0) {
    const normalized = requiredMaterials.map((m: string) => m.toLowerCase())
    filtered = filtered.filter((c) => {
      const text = `${c.title} ${c.description} ${c.category}`.toLowerCase()
      return normalized.some((mat: string) => text.includes(mat))
    })
  }

  return filtered
}

function mapErrorMessage(message: string): string {
  const matched = ERROR_PATTERNS.find(([test]) => test(message))
  return matched ? matched[1] : `Search failed: ${message}`
}

interface DonePayloadOptions {
  results: unknown[]
  analysis: ImageAnalysis
  userQuery: string | undefined
  searchQuery: string
  candidateCount: number
  timing: { analysisMs: number; searchMs: number; rankingMs: number; totalMs: number }
  config: SearchConfig
  priceLimitApplied?: number | null
}

function buildDonePayload({
  results,
  analysis,
  userQuery,
  searchQuery,
  candidateCount,
  timing,
  config,
  priceLimitApplied,
}: DonePayloadOptions) {
  const base: Record<string, unknown> = {
    results,
    analysis,
    debug: {
      'user-query': userQuery,
      'search-query': searchQuery,
      'candidate-count': candidateCount,
      timing: {
        'analysis-ms': timing.analysisMs,
        'search-ms': timing.searchMs,
        'ranking-ms': timing.rankingMs,
        'total-ms': timing.totalMs,
      },
      'config-used': config,
    },
  }

  if (priceLimitApplied !== undefined) {
    ;(base.debug as Record<string, unknown>)['price-limit-applied'] = priceLimitApplied
  }

  return base
}

function sseEvent(event: string, reqId: string, data: Record<string, unknown>): string {
  return `event: ${event}\ndata: ${JSON.stringify({ reqId, ...data })}\n\n`
}

export default searchRoute
