export interface ProductReviewSummary {
  rating: number
  count: number
}

const REVIEW_SUMMARIES: Record<string, ProductReviewSummary> = {
  'studio-headphones': { rating: 4.8, count: 214 },
  'slate-14-laptop': { rating: 4.6, count: 96 },
  'trail-runner': { rating: 4.7, count: 178 },
  'halo-watch': { rating: 4.5, count: 143 },
  'wayfarer-sunglasses': { rating: 4.4, count: 87 },
  'canvas-tablet': { rating: 4.6, count: 64 },
  'reference-wired': { rating: 4.9, count: 302 },
  'night-run-sneaker': { rating: 4.7, count: 156 },
  'glide-mouse': { rating: 4.3, count: 121 },
  'steel-bottle': { rating: 4.8, count: 245 },
}

export function getProductReviewSummary(
  productId: string,
): ProductReviewSummary | undefined {
  return REVIEW_SUMMARIES[productId]
}
