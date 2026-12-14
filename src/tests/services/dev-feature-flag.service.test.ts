import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getFeatureFlagConfig,
  getAllFeatureFlags,
  isDevFeatureFlagOverridden,
} from '@/config/feature-flags'
import {
  DEV_FEATURE_FLAG_OVERRIDES_KEY,
  loadDevFeatureFlagOverrides,
  resetDevFeatureFlagOverride,
  resetDevFeatureFlagOverrides,
  saveDevFeatureFlagOverride,
} from '@/services/dev-feature-flag.service'
import { createLocalStorageMock } from '@/tests/fixtures/local-storage'
import type { FeatureFlag } from '@/types/feature-flag.types'

let storage: Storage

beforeEach(() => {
  storage = createLocalStorageMock()
  vi.stubGlobal('localStorage', storage)
  resetDevFeatureFlagOverrides()
})

afterEach(() => {
  resetDevFeatureFlagOverrides()
  vi.unstubAllGlobals()
})

function makeOverride(overrides: Partial<FeatureFlag> = {}): FeatureFlag {
  return {
    key: 'product-reviews',
    enabled: false,
    rolloutPercentage: 0,
    ...overrides,
  }
}

describe('loadDevFeatureFlagOverrides', () => {
  it('applies valid overrides from storage', () => {
    const override = makeOverride({
      targeting: { userIds: ['user-1'] },
    })

    storage.setItem(
      DEV_FEATURE_FLAG_OVERRIDES_KEY,
      JSON.stringify([override]),
    )

    loadDevFeatureFlagOverrides()

    expect(getFeatureFlagConfig('product-reviews')).toEqual(override)
    expect(isDevFeatureFlagOverridden('product-reviews')).toBe(true)
  })

  it('ignores malformed JSON and keeps the default config', () => {
    storage.setItem(DEV_FEATURE_FLAG_OVERRIDES_KEY, '{not-json')

    loadDevFeatureFlagOverrides()

    expect(getFeatureFlagConfig('product-reviews')).toMatchObject({
      enabled: true,
      rolloutPercentage: 50,
    })
    expect(storage.getItem(DEV_FEATURE_FLAG_OVERRIDES_KEY)).toBeNull()
  })

  it('drops malformed entries but keeps valid overrides', () => {
    const validOverride = makeOverride({ enabled: true, rolloutPercentage: 25 })

    storage.setItem(
      DEV_FEATURE_FLAG_OVERRIDES_KEY,
      JSON.stringify([
        validOverride,
        null,
        makeOverride({ key: '' }),
        makeOverride({ rolloutPercentage: 150 }),
        { ...makeOverride(), enabled: 'yes' },
      ]),
    )

    loadDevFeatureFlagOverrides()

    expect(getFeatureFlagConfig('product-reviews')).toEqual(validOverride)
    expect(JSON.parse(storage.getItem(DEV_FEATURE_FLAG_OVERRIDES_KEY) ?? '[]')).toEqual([
      validOverride,
    ])
  })

  it('removes storage when the payload is not an array', () => {
    storage.setItem(
      DEV_FEATURE_FLAG_OVERRIDES_KEY,
      JSON.stringify({ key: 'product-reviews' }),
    )

    loadDevFeatureFlagOverrides()

    expect(storage.getItem(DEV_FEATURE_FLAG_OVERRIDES_KEY)).toBeNull()
    expect(getAllFeatureFlags()).toHaveLength(3)
  })
})

describe('saveDevFeatureFlagOverride', () => {
  it('applies and persists an override', () => {
    saveDevFeatureFlagOverride(
      makeOverride({ key: 'new-checkout-experience', enabled: true, rolloutPercentage: 100 }),
    )

    expect(getFeatureFlagConfig('new-checkout-experience')).toMatchObject({
      enabled: true,
      rolloutPercentage: 100,
    })
    expect(isDevFeatureFlagOverridden('new-checkout-experience')).toBe(true)
    expect(JSON.parse(storage.getItem(DEV_FEATURE_FLAG_OVERRIDES_KEY) ?? '[]')).toHaveLength(1)
  })

  it('normalizes targeting while saving', () => {
    saveDevFeatureFlagOverride(
      makeOverride({
        targeting: { userIds: [' user-1 ', 'user-2', 'user-1', ''] },
      }),
    )

    expect(getFeatureFlagConfig('product-reviews')).toMatchObject({
      targeting: { userIds: ['user-1', 'user-2'] },
    })
  })

  it('rejects invalid overrides', () => {
    expect(() =>
      saveDevFeatureFlagOverride(makeOverride({ rolloutPercentage: 101 })),
    ).toThrow('Invalid dev feature flag override')
  })
})

describe('resetDevFeatureFlagOverride', () => {
  it('removes a single override and falls back to the default config', () => {
    saveDevFeatureFlagOverride(makeOverride())

    resetDevFeatureFlagOverride('product-reviews')

    expect(getFeatureFlagConfig('product-reviews')).toMatchObject({
      enabled: true,
      rolloutPercentage: 50,
    })
    expect(isDevFeatureFlagOverridden('product-reviews')).toBe(false)
    expect(storage.getItem(DEV_FEATURE_FLAG_OVERRIDES_KEY)).toBeNull()
  })
})

describe('resetDevFeatureFlagOverrides', () => {
  it('removes every override and the storage key', () => {
    saveDevFeatureFlagOverride(makeOverride())
    saveDevFeatureFlagOverride(makeOverride({ key: 'new-checkout-experience' }))

    resetDevFeatureFlagOverrides()

    expect(getAllFeatureFlags()).toEqual([
      expect.objectContaining({ key: 'show-recommendation-banner' }),
      expect.objectContaining({ key: 'new-checkout-experience' }),
      expect.objectContaining({ key: 'product-reviews' }),
    ])
    expect(storage.getItem(DEV_FEATURE_FLAG_OVERRIDES_KEY)).toBeNull()
  })
})
