import { useState } from 'react'
import { getFeatureFlag } from '@/services/feature-flag.service'
import type { FeatureFlagEvaluation } from '@/types/feature-flag.types'

/**
 * Evaluates a flag once per mount.
 *
 * The service records rollout assignments, so remounting a page keeps the same
 * variant. Pages should be reloaded after changing a flag in the dev panel.
 */
export function useFeatureFlag(key: string): FeatureFlagEvaluation {
  const [evaluation] = useState(() => getFeatureFlag(key))

  return evaluation
}
