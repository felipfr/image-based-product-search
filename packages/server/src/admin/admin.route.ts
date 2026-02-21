import { FastifyPluginAsync } from 'fastify'

import { MongoProductRepository } from '../search/product.repository'
import type { ApiKeyStatus } from '../shared/types'
import {
  clearApiKey,
  getApiKey,
  getConfig,
  resetConfig,
  searchConfigSchema,
  setApiKey,
  updateConfig,
} from './config.service'

const productRepository = new MongoProductRepository()

const adminRoute: FastifyPluginAsync = async (fastify) => {
  fastify.register(
    async (instance) => {
      instance.get('/api/admin/config', async () => {
        return getConfig()
      })

      instance.patch('/api/admin/config', async (request, reply) => {
        const parsed = searchConfigSchema.safeParse(request.body)
        if (!parsed.success) return reply.status(400).send({ error: parsed.error.flatten() })
        return updateConfig(parsed.data)
      })

      instance.post('/api/admin/config/reset', async () => {
        return resetConfig()
      })

      instance.get('/api/admin/categories', async (_request, reply) => {
        try {
          return await productRepository.getDistinctCategories()
        } catch {
          return reply.status(503).send({ error: 'Database unavailable' })
        }
      })

      instance.put('/api/admin/api-key', async (request, reply) => {
        const body = request.body as { apiKey?: unknown }
        if (!body.apiKey || typeof body.apiKey !== 'string' || body.apiKey.trim() === '') {
          return reply.status(400).send({ error: 'apiKey must be a non-empty string' })
        }
        const key = body.apiKey.trim()
        setApiKey(key)
        return { 'is-set': true, 'masked-key': `${key.slice(0, 4)}...${key.slice(-4)}` } satisfies ApiKeyStatus
      })

      instance.delete('/api/admin/api-key', async () => {
        clearApiKey()
        return { 'is-set': false } satisfies ApiKeyStatus
      })

      instance.get('/api/admin/api-key/status', async () => {
        const key = getApiKey()
        if (!key) return { 'is-set': false } satisfies ApiKeyStatus
        return { 'is-set': true, 'masked-key': `${key.slice(0, 4)}...${key.slice(-4)}` } satisfies ApiKeyStatus
      })
    },
    {
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    },
  )
}

export default adminRoute
