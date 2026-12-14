import { getFeatureFlagConfig } from '@/config/feature-flags'
import type {
  FeatureFlag,
  FeatureFlagEvaluation,
} from '@/types/feature-flag.types'
import {
  getRolloutBucket,
  normalizeRolloutPercentage,
} from '@/utils/rollout.util'

/**
 * Evaluation order:
 * 1. Missing flag: disabled (not_found)
 * 2. Disabled flag: disabled
 * 3. Targeted user: enabled, bypassing rollout
 * 4. Bucket below rollout percentage: enabled
 * 5. Otherwise: disabled (rollout_excluded)
 */
export function evaluateFeatureFlag(
  key: string,
  userId: string,
  flag: FeatureFlag | undefined = getFeatureFlagConfig(key),
): FeatureFlagEvaluation {
  if (!flag) {
    return {
      key,
      enabled: false,
      reason: 'not_found',
    }
  }

  const bucket = getRolloutBucket(userId, key)

  if (!flag.enabled) {
    return {
      key,
      enabled: false,
      reason: 'disabled',
      bucket,
    }
  }

  if (flag.targeting?.userIds?.includes(userId)) {
    return {
      key,
      enabled: true,
      reason: 'targeted',
      bucket,
    }
  }

  if (bucket < normalizeRolloutPercentage(flag.rolloutPercentage)) {
    return {
      key,
      enabled: true,
      reason: 'rollout',
      bucket,
    }
  }

  return {
    key,
    enabled: false,
    reason: 'rollout_excluded',
    bucket,
  }
}
