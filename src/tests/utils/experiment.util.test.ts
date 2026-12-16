import { describe, expect, it } from 'vitest'
import type { Experiment } from '@/types/experiment.types'
import {
  getExperimentBucket,
  isValidExperimentConfig,
  selectExperimentVariant,
} from '@/utils/experiment.util'

function makeExperiment(overrides: Partial<Experiment> = {}): Experiment {
  return {
    key: 'checkout-cta-copy',
    name: 'Checkout CTA copy',
    status: 'running',
    variants: [
      { key: 'control', name: 'Place order', weight: 50 },
      { key: 'treatment', name: 'Complete secure order', weight: 50 },
    ],
    ...overrides,
  }
}

describe('experiment allocation', () => {
  it('maps 50/50 boundary buckets to the right variant', () => {
    const experiment = makeExperiment()

    expect(selectExperimentVariant(experiment, 0)?.key).toBe('control')
    expect(selectExperimentVariant(experiment, 49)?.key).toBe('control')
    expect(selectExperimentVariant(experiment, 50)?.key).toBe('treatment')
    expect(selectExperimentVariant(experiment, 99)?.key).toBe('treatment')
  })

  it('supports weighted allocations larger than two variants', () => {
    const experiment = makeExperiment({
      variants: [
        { key: 'control', name: 'Control', weight: 40 },
        { key: 'treatment-a', name: 'Treatment A', weight: 30 },
        { key: 'treatment-b', name: 'Treatment B', weight: 30 },
      ],
    })

    expect(selectExperimentVariant(experiment, 39)?.key).toBe('control')
    expect(selectExperimentVariant(experiment, 40)?.key).toBe('treatment-a')
    expect(selectExperimentVariant(experiment, 69)?.key).toBe('treatment-a')
    expect(selectExperimentVariant(experiment, 70)?.key).toBe('treatment-b')
  })

  it('rejects configs whose weights do not total 100', () => {
    const experiment = makeExperiment({
      variants: [
        { key: 'control', name: 'Place order', weight: 40 },
        { key: 'treatment', name: 'Complete secure order', weight: 40 },
      ],
    })

    expect(isValidExperimentConfig(experiment)).toBe(false)
    expect(selectExperimentVariant(experiment, 0)).toBeUndefined()
  })

  it('rejects duplicate, non-positive, and missing-control variants', () => {
    expect(
      isValidExperimentConfig(
        makeExperiment({
          variants: [
            { key: 'control', name: 'Control', weight: 50 },
            { key: 'control', name: 'Duplicate', weight: 50 },
          ],
        }),
      ),
    ).toBe(false)

    expect(
      isValidExperimentConfig(
        makeExperiment({
          variants: [
            { key: 'control', name: 'Control', weight: 50 },
            { key: 'treatment', name: 'Treatment', weight: 0 },
          ],
        }),
      ),
    ).toBe(false)

    expect(
      isValidExperimentConfig(
        makeExperiment({
          variants: [
            { key: 'variant-a', name: 'A', weight: 50 },
            { key: 'variant-b', name: 'B', weight: 50 },
          ],
        }),
      ),
    ).toBe(false)
  })

  it('rejects out-of-range and fractional buckets', () => {
    const experiment = makeExperiment()

    expect(selectExperimentVariant(experiment, -1)).toBeUndefined()
    expect(selectExperimentVariant(experiment, 100)).toBeUndefined()
    expect(selectExperimentVariant(experiment, 49.5)).toBeUndefined()
  })

  it('creates a stable bucket in the 0-99 range', () => {
    const first = getExperimentBucket('user-1', 'checkout-cta-copy')
    const second = getExperimentBucket('user-1', 'checkout-cta-copy')

    expect(first).toBe(second)
    expect(first).toBeGreaterThanOrEqual(0)
    expect(first).toBeLessThanOrEqual(99)
  })

  it('keeps ambiguous key/user separators distinct', () => {
    expect(getExperimentBucket('c', 'a:b')).not.toBe(
      getExperimentBucket('b:c', 'a'),
    )
  })
})
