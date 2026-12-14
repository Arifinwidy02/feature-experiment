import { describe, expect, it } from 'vitest'
import { products } from '@/features/products/data/products'
import { getProductReviewSummary } from '@/features/products/data/reviews'

describe('product review summaries', () => {
  it('covers every product with a plausible rating and review count', () => {
    for (const product of products) {
      const summary = getProductReviewSummary(product.id)

      if (!summary) {
        throw new Error(`Missing review summary for ${product.id}`)
      }

      expect(summary.rating).toBeGreaterThanOrEqual(4)
      expect(summary.rating).toBeLessThanOrEqual(5)
      expect(summary.count).toBeGreaterThan(0)
    }
  })

  it('returns undefined for an unknown product', () => {
    expect(getProductReviewSummary('missing-product')).toBeUndefined()
  })
})
