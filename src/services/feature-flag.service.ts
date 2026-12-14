import { getFeatureFlagConfig } from '@/config/feature-flags'
import { evaluateFeatureFlag } from '@/services/feature-flag-evaluator.service'
import type {
  FeatureFlagAssignmentReason,
  FeatureFlagEvaluation,
  StoredFeatureFlagAssignment,
} from '@/types/feature-flag.types'
import { normalizeRolloutPercentage } from '@/utils/rollout.util'
import { getUserId } from '@/utils/user-identity'

const FEATURE_FLAG_ASSIGNMENTS_KEY = 'experiment-lab:feature-flags:v1'

export interface GetFeatureFlagOptions {
  userId?: string
}

function isAssignmentReason(
  value: unknown,
): value is FeatureFlagAssignmentReason {
  return value === 'rollout' || value === 'rollout_excluded'
}

function isStoredFeatureFlagAssignment(
  value: unknown,
): value is StoredFeatureFlagAssignment {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const assignment = value as Partial<StoredFeatureFlagAssignment>

  return (
    typeof assignment.userId === 'string' &&
    assignment.userId.length > 0 &&
    typeof assignment.flagKey === 'string' &&
    assignment.flagKey.length > 0 &&
    typeof assignment.enabled === 'boolean' &&
    isAssignmentReason(assignment.reason) &&
    assignment.enabled === (assignment.reason === 'rollout') &&
    typeof assignment.bucket === 'number' &&
    Number.isInteger(assignment.bucket) &&
    assignment.bucket >= 0 &&
    assignment.bucket <= 99 &&
    typeof assignment.rolloutPercentage === 'number' &&
    Number.isFinite(assignment.rolloutPercentage) &&
    assignment.rolloutPercentage >= 0 &&
    assignment.rolloutPercentage <= 100 &&
    typeof assignment.assignedAt === 'number' &&
    Number.isFinite(assignment.assignedAt)
  )
}

export function getStoredFeatureFlagAssignments(): StoredFeatureFlagAssignment[] {
  const storedAssignments = localStorage.getItem(FEATURE_FLAG_ASSIGNMENTS_KEY)

  if (!storedAssignments) {
    return []
  }

  try {
    const parsedAssignments: unknown = JSON.parse(storedAssignments)

    if (!Array.isArray(parsedAssignments)) {
      return []
    }

    return parsedAssignments.filter(isStoredFeatureFlagAssignment)
  } catch {
    return []
  }
}

export function getFeatureFlag(
  key: string,
  options: GetFeatureFlagOptions = {},
): FeatureFlagEvaluation {
  const userId = options.userId ?? getUserId()
  const flag = getFeatureFlagConfig(key)
  const evaluation = evaluateFeatureFlag(key, userId, flag)

  if (
    evaluation.reason !== 'rollout' &&
    evaluation.reason !== 'rollout_excluded'
  ) {
    return evaluation
  }

  if (!flag) {
    return evaluation
  }

  const rolloutPercentage = normalizeRolloutPercentage(
    flag.rolloutPercentage,
  )
  const assignments = getStoredFeatureFlagAssignments()
  const storedAssignment = assignments.find(
    (assignment) =>
      assignment.userId === userId &&
      assignment.flagKey === key &&
      assignment.rolloutPercentage === rolloutPercentage,
  )

  // Rollout decisions stay sticky while rolloutPercentage is unchanged.
  // Changing the rollout re-buckets users; disabled and targeted states are
  // always re-evaluated from the current config.
  if (storedAssignment) {
    return {
      key,
      enabled: storedAssignment.enabled,
      reason: storedAssignment.reason,
      bucket: storedAssignment.bucket,
    }
  }

  if (evaluation.bucket === undefined) {
    return evaluation
  }

  const assignment: StoredFeatureFlagAssignment = {
    userId,
    flagKey: key,
    enabled: evaluation.enabled,
    reason: evaluation.reason,
    bucket: evaluation.bucket,
    rolloutPercentage,
    assignedAt: Date.now(),
  }

  const updatedAssignments = assignments.filter(
    (stored) => stored.userId !== userId || stored.flagKey !== key,
  )

  updatedAssignments.push(assignment)
  localStorage.setItem(
    FEATURE_FLAG_ASSIGNMENTS_KEY,
    JSON.stringify(updatedAssignments),
  )

  return evaluation
}

export function resetFeatureFlagAssignments(): void {
  localStorage.removeItem(FEATURE_FLAG_ASSIGNMENTS_KEY)
}
