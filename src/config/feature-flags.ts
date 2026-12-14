import type { FeatureFlag } from '@/types/feature-flag.types'

export const DEFAULT_FEATURE_FLAGS: FeatureFlag[] = [
  {
    key: 'show-recommendation-banner',
    enabled: true,
    rolloutPercentage: 100,
  },
  {
    key: 'new-checkout-experience',
    enabled: false,
    rolloutPercentage: 100,
  },
  {
    key: 'product-reviews',
    enabled: true,
    rolloutPercentage: 50,
  },
]

const devFeatureFlagOverrides = new Map<string, FeatureFlag>()

export function getFeatureFlagConfig(key: string): FeatureFlag | undefined {
  return (
    devFeatureFlagOverrides.get(key) ??
    DEFAULT_FEATURE_FLAGS.find((flag) => flag.key === key)
  )
}

export function getDefaultFeatureFlagConfig(
  key: string,
): FeatureFlag | undefined {
  return DEFAULT_FEATURE_FLAGS.find((flag) => flag.key === key)
}

export function getAllFeatureFlags(): FeatureFlag[] {
  return DEFAULT_FEATURE_FLAGS.map(
    (flag) => devFeatureFlagOverrides.get(flag.key) ?? flag,
  )
}

export function applyDevFeatureFlagOverride(flag: FeatureFlag): void {
  devFeatureFlagOverrides.set(flag.key, flag)
}

export function removeDevFeatureFlagOverride(key: string): void {
  devFeatureFlagOverrides.delete(key)
}

export function clearDevFeatureFlagOverrides(): void {
  devFeatureFlagOverrides.clear()
}

export function getDevFeatureFlagOverrides(): FeatureFlag[] {
  return Array.from(devFeatureFlagOverrides.values())
}

export function isDevFeatureFlagOverridden(key: string): boolean {
  return devFeatureFlagOverrides.has(key)
}
