import { ArrowDown, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/Button'

interface RecommendationBannerProps {
  onBrowse: () => void
}

export function RecommendationBanner({ onBrowse }: RecommendationBannerProps) {
  return (
    <section
      aria-labelledby="recommendation-banner-title"
      className="mb-8 flex flex-col gap-4 rounded-xl border border-blue-200 bg-blue-50 p-5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white"
        >
          <Sparkles className="size-5" />
        </span>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
            Recommended
          </p>
          <h2
            id="recommendation-banner-title"
            className="mt-1 text-lg font-semibold text-ink"
          >
            Picked for your setup
          </h2>
          <p className="mt-1 max-w-xl text-sm text-slate-600">
            A handpicked mix of audio, wearables, and everyday carry from the
            catalog.
          </p>
        </div>
      </div>

      <Button variant="secondary" onClick={onBrowse} className="shrink-0">
        <ArrowDown aria-hidden className="size-4" />
        Browse picks
      </Button>
    </section>
  )
}
