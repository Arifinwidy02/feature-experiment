import { SearchX } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { useFeatureFlag } from '@/hooks/useFeatureFlag'
import { track } from '@/services/analytics.service'
import { useCartActions } from '@/features/cart/hooks/useCart'
import { ProductCard } from '../components/ProductCard'
import { ProductFilters } from '../components/ProductFilters'
import { RecommendationBanner } from '../components/RecommendationBanner'
import { products } from '../data/products'
import { queryProducts } from '../lib/filterProducts'
import type { CategoryFilter, Product, SortOption } from '../types/product'

export default function ProductListingPage() {
  const { addItem } = useCartActions()
  const showRecommendationBanner = useFeatureFlag(
    'show-recommendation-banner',
  ).enabled
  const showProductReviews = useFeatureFlag('product-reviews').enabled
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<CategoryFilter>('all')
  const [sort, setSort] = useState<SortOption>('featured')
  const viewedProductIds = useRef(new Set<string>())

  const visibleProducts = useMemo(
    () => queryProducts(products, { search, category, sort }),
    [search, category, sort],
  )

  // Track each product the first time it appears in this listing visit.
  useEffect(() => {
    for (const product of visibleProducts) {
      if (viewedProductIds.current.has(product.id)) continue

      viewedProductIds.current.add(product.id)
      track('product_viewed', {
        productId: product.id,
        productName: product.name,
        category: product.category,
        price: product.price,
      })
    }
  }, [visibleProducts])

  // Stable reference so memoized cards do not re-render on every keystroke.
  const handleAddToCart = useCallback(
    (product: Product) => {
      track('add_to_cart', {
        productId: product.id,
        productName: product.name,
        price: product.price,
        quantity: 1,
      })
      addItem(product)
    },
    [addItem],
  )

  const resetFilters = () => {
    setSearch('')
    setCategory('all')
    setSort('featured')
  }

  return (
    <div>
      <header className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">Products</h1>
        <p className="mt-2 text-slate-600">Browse the full catalog, then add what you need to your cart.</p>
      </header>

      {showRecommendationBanner && (
        <RecommendationBanner
          onBrowse={() =>
            document
              .getElementById('product-catalog')
              ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }
        />
      )}

      <section
        id="product-catalog"
        aria-label="Product catalog"
        className="scroll-mt-24"
      >
        <ProductFilters
          search={search}
          category={category}
          sort={sort}
          onSearchChange={setSearch}
          onCategoryChange={setCategory}
          onSortChange={setSort}
        />

        <p className="mt-6 text-sm text-slate-600" aria-live="polite">
          {visibleProducts.length} {visibleProducts.length === 1 ? 'product' : 'products'}
        </p>

        {visibleProducts.length > 0 ? (
          <ul className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleProducts.map((product) => (
              <li key={product.id} className="flex">
                <ProductCard
                  product={product}
                  onAddToCart={handleAddToCart}
                  showReviews={showProductReviews}
                />
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-4">
            <EmptyState
              icon={<SearchX aria-hidden className="size-6" />}
              title="No products match your search"
              description="Try a different name or category, or clear the filters to see everything."
              action={<Button onClick={resetFilters}>Clear filters</Button>}
            />
          </div>
        )}
      </section>
    </div>
  )
}
