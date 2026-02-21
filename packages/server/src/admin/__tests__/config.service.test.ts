import { beforeEach, describe, expect, it } from 'vitest'

import {
  clearApiKey,
  defaultConfig,
  getApiKey,
  getConfig,
  resetConfig,
  searchConfigSchema,
  setApiKey,
  updateConfig,
} from '../config.service'

describe('Admin Config Service', () => {
  beforeEach(() => {
    resetConfig()
    clearApiKey()
  })

  describe('Configuration State', () => {
    it('returns the default config initially', () => {
      expect(getConfig()).toEqual(defaultConfig)
    })

    it('updates specific attributes correctly retaining unmodified defaults', () => {
      const updated = updateConfig({ 'max-results': 25, 'category-filter': ['Chairs'] })
      expect(updated['max-results']).toBe(25)
      expect(updated['category-filter']).toEqual(['Chairs'])
      expect(updated['max-candidates']).toBe(defaultConfig['max-candidates'])
      expect(getConfig()).toEqual(updated)
    })

    it('resets to default config upon request', () => {
      updateConfig({ 'max-candidates': 99 })
      expect(getConfig()['max-candidates']).toBe(99)
      resetConfig()
      expect(getConfig()).toEqual(defaultConfig)
    })

    it('validates schema correctness perfectly via Zod', () => {
      expect(searchConfigSchema.safeParse({ 'max-results': 50 }).success).toBe(true)
      expect(searchConfigSchema.safeParse({ 'max-results': 51 }).success).toBe(false)
      expect(searchConfigSchema.safeParse({ 'max-candidates': 101 }).success).toBe(false)
      expect(searchConfigSchema.safeParse({ 'category-filter': 'String-Instead-of-Array' }).success).toBe(false)
    })
  })

  describe('API Key State', () => {
    it('returns null initially for API key', () => {
      expect(getApiKey()).toBeNull()
    })

    it('sets and retrieves an in-memory API key', () => {
      setApiKey('AIza-test-key-mock')
      expect(getApiKey()).toBe('AIza-test-key-mock')
    })

    it('clears API key successfully', () => {
      setApiKey('123')
      clearApiKey()
      expect(getApiKey()).toBeNull()
    })
  })
})
