import {
  applyDevFeatureFlagOverride,
  clearDevFeatureFlagOverrides,
  getDevFeatureFlagOverrides,
  removeDevFeatureFlagOverride,
} from '@/config/feature-flags'
import type { FeatureFlag } from '@/types/feature-flag.types'

export const DEV_FEATURE_FLAG_OVERRIDES_KEY =
  'experiment-lab:dev-feature-flags:v1'

function isFeatureFlag(value: unknown): value is FeatureFlag {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const candidate = value as {
    key?: unknown
    enabled?: unknown
    rolloutPercentage?: unknown
    targeting?: unknown
  }

  if (typeof candidate.key !== 'string' || candidate.key.trim().length === 0) {
    return false
  }

  if (typeof candidate.enabled !== 'boolean') {
    return false
  }

  if (
    typeof candidate.rolloutPercentage !== 'number' ||
    !Number.isFinite(candidate.rolloutPercentage) ||
    candidate.rolloutPercentage < 0 ||
    candidate.rolloutPercentage > 100
  ) {
    return false
  }

  if (candidate.targeting !== undefined) {
    if (
      typeof candidate.targeting !== 'object' ||
      candidate.targeting === null
    ) {
      return false
    }

    const targeting = candidate.targeting as { userIds?: unknown }

    if (targeting.userIds !== undefined) {
      if (!Array.isArray(targeting.userIds)) {
        return false
      }

      if (
        !targeting.userIds.every(
          (userId) => typeof userId === 'string' && userId.trim().length > 0,
        )
      ) {
        return false
      }
    }
  }

  return true
}

function normalizeFeatureFlag(flag: FeatureFlag): FeatureFlag {
  const userIds = Array.from(
    new Set(
      (flag.targeting?.userIds ?? [])
        .map((userId) => userId.trim())
        .filter(Boolean),
    ),
  )

  return {
    key: flag.key.trim(),
    enabled: flag.enabled,
    rolloutPercentage: flag.rolloutPercentage,
    ...(userIds.length > 0 ? { targeting: { userIds } } : {}),
  }
}

function persistDevFeatureFlagOverrides(): void {
  if (typeof localStorage === 'undefined') {
    return
  }

  const overrides = getDevFeatureFlagOverrides()

  try {
    if (overrides.length === 0) {
      localStorage.removeItem(DEV_FEATURE_FLAG_OVERRIDES_KEY)
      return
    }

    localStorage.setItem(
      DEV_FEATURE_FLAG_OVERRIDES_KEY,
      JSON.stringify(overrides),
    )
  } catch {
    // Dev tooling must not break the storefront when storage is unavailable.
  }
}

export function loadDevFeatureFlagOverrides(): void {
  clearDevFeatureFlagOverrides()

  if (typeof localStorage === 'undefined') {
    return
  }

  let storedOverrides: string | null

  try {
    storedOverrides = localStorage.getItem(DEV_FEATURE_FLAG_OVERRIDES_KEY)
  } catch {
    return
  }

  if (!storedOverrides) {
    return
  }

  try {
    const parsedOverrides: unknown = JSON.parse(storedOverrides)

    if (!Array.isArray(parsedOverrides)) {
      localStorage.removeItem(DEV_FEATURE_FLAG_OVERRIDES_KEY)
      return
    }

    const validOverrides = new Map<string, FeatureFlag>()

    for (const override of parsedOverrides) {
      if (!isFeatureFlag(override)) {
        continue
      }

      const normalizedOverride = normalizeFeatureFlag(override)
      validOverrides.set(normalizedOverride.key, normalizedOverride)
    }

    if (validOverrides.size === 0) {
      localStorage.removeItem(DEV_FEATURE_FLAG_OVERRIDES_KEY)
      return
    }

    for (const override of validOverrides.values()) {
      applyDevFeatureFlagOverride(override)
    }

    if (validOverrides.size !== parsedOverrides.length) {
      localStorage.setItem(
        DEV_FEATURE_FLAG_OVERRIDES_KEY,
        JSON.stringify(Array.from(validOverrides.values())),
      )
    }
  } catch {
    localStorage.removeItem(DEV_FEATURE_FLAG_OVERRIDES_KEY)
  }
}

export function saveDevFeatureFlagOverride(flag: FeatureFlag): void {
  const normalizedFlag = normalizeFeatureFlag(flag)

  if (!isFeatureFlag(normalizedFlag)) {
    throw new Error('Invalid dev feature flag override')
  }

  applyDevFeatureFlagOverride(normalizedFlag)
  persistDevFeatureFlagOverrides()
}

export function resetDevFeatureFlagOverride(key: string): void {
  removeDevFeatureFlagOverride(key)
  persistDevFeatureFlagOverrides()
}

export function resetDevFeatureFlagOverrides(): void {
  clearDevFeatureFlagOverrides()

  if (typeof localStorage === 'undefined') {
    return
  }

  try {
    localStorage.removeItem(DEV_FEATURE_FLAG_OVERRIDES_KEY)
  } catch {
    // Ignore storage failures in the dev tool.
  }
}
