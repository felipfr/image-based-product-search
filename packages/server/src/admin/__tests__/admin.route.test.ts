import Fastify from 'fastify'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import adminRoute from '../admin.route'
import { clearApiKey, getConfig, resetConfig } from '../config.service'

vi.mock('../../search/product.repository', () => {
  return {
    MongoProductRepository: class {
      getDistinctCategories = vi.fn().mockResolvedValue(['Chairs', 'Tables'])
    },
  }
})

describe('Admin Route Plugin', () => {
  let app: ReturnType<typeof Fastify>

  beforeEach(async () => {
    resetConfig()
    clearApiKey()
    app = Fastify()
    await app.register(adminRoute)
  })

  describe('GET /api/admin/config', () => {
    it('returns the current config', async () => {
      const response = await app.inject({ method: 'GET', url: '/api/admin/config' })
      expect(response.statusCode).toBe(200)
      expect(JSON.parse(response.payload)).toEqual(getConfig())
    })
  })

  describe('PATCH /api/admin/config', () => {
    it('updates config when payload is structurally valid', async () => {
      const response = await app.inject({ method: 'PATCH', url: '/api/admin/config', payload: { 'max-results': 20 } })
      expect(response.statusCode).toBe(200)
      expect(JSON.parse(response.payload)['max-results']).toBe(20)
      expect(getConfig()['max-results']).toBe(20)
    })

    it('returns 400 when sending invalid payload bounds', async () => {
      const response = await app.inject({ method: 'PATCH', url: '/api/admin/config', payload: { 'max-results': 200 } })
      expect(response.statusCode).toBe(400)
    })
  })

  describe('POST /api/admin/config/reset', () => {
    it('resets config effectively', async () => {
      await app.inject({ method: 'PATCH', url: '/api/admin/config', payload: { 'max-results': 5 } })
      const resetRes = await app.inject({ method: 'POST', url: '/api/admin/config/reset' })
      expect(JSON.parse(resetRes.payload)['max-results']).toBe(10) // Standard
    })
  })

  describe('GET /api/admin/categories', () => {
    it('returns distinct categories from stubbed DB', async () => {
      const response = await app.inject({ method: 'GET', url: '/api/admin/categories' })
      expect(response.statusCode).toBe(200)
      expect(JSON.parse(response.payload)).toEqual(['Chairs', 'Tables'])
    })
  })

  describe('API Key Handlers', () => {
    it('returns not set initially', async () => {
      const response = await app.inject({ method: 'GET', url: '/api/admin/api-key/status' })
      expect(JSON.parse(response.payload)).toEqual({ 'is-set': false })
    })

    it('sets the API key properly masking response', async () => {
      const response = await app.inject({
        method: 'PUT',
        url: '/api/admin/api-key',
        payload: { apiKey: 'AIzaSy1234567890TestKey' },
      })
      expect(response.statusCode).toBe(200)
      expect(JSON.parse(response.payload)).toEqual({ 'is-set': true, 'masked-key': 'AIza...tKey' })
    })

    it('returns 400 when missing key or empty format', async () => {
      const response = await app.inject({ method: 'PUT', url: '/api/admin/api-key', payload: { apiKey: '   ' } })
      expect(response.statusCode).toBe(400)
    })

    it('removes API key correctly', async () => {
      await app.inject({ method: 'PUT', url: '/api/admin/api-key', payload: { apiKey: 'test' } })
      const removeResponse = await app.inject({ method: 'DELETE', url: '/api/admin/api-key' })
      expect(JSON.parse(removeResponse.payload)).toEqual({ 'is-set': false })
    })
  })
})
