import { describe, expect, it } from 'vitest'

import type { Product } from '../../shared/types'
import { extractMaxPrice, filterByPrice } from '../price-filter.service'

describe('Price Filter Service', () => {
  describe('extractMaxPrice', () => {
    it('returns null on empty query', () => {
      expect(extractMaxPrice(undefined)).toBeNull()
      expect(extractMaxPrice('')).toBeNull()
    })

    it('extracts correct dollar amounts with generic patterns', () => {
      expect(extractMaxPrice('under $500')).toBe(500)
      expect(extractMaxPrice('below 300')).toBe(300)
      expect(extractMaxPrice('less than $1000')).toBe(1000)
      expect(extractMaxPrice('max $200')).toBe(200)
      expect(extractMaxPrice('< 500')).toBe(500)
      expect(extractMaxPrice('under 500 dollars')).toBe(500)
      expect(extractMaxPrice('< $50')).toBe(50)
      expect(extractMaxPrice('Under USD 650')).toBe(650)
    })

    it('ignores queries containing foreign currencies intentionally', () => {
      expect(extractMaxPrice('under 500 euros')).toBeNull()
      expect(extractMaxPrice('below 300 gbp')).toBeNull()
      expect(extractMaxPrice('max 200 pounds')).toBeNull()
    })

    it('handles natural padding and casing variations', () => {
      expect(extractMaxPrice('I am looking for a desk UnDeR     $900 please.')).toBe(900)
    })

    it('returns null when no price pattern is matched', () => {
      expect(extractMaxPrice('looking for a nice wooden table')).toBeNull()
      expect(extractMaxPrice('max space 200 cm')).toBeNull()
    })
  })

  describe('filterByPrice', () => {
    it('filters candidates array correctly by max threshold', () => {
      const candidates = [{ price: 100 }, { price: 500 }, { price: 501 }, { price: 1000 }] as Product[]
      const filtered = filterByPrice(candidates, 500)
      expect(filtered.length).toBe(2)
      expect(filtered[0].price).toBe(100)
      expect(filtered[1].price).toBe(500)
    })
  })
})
