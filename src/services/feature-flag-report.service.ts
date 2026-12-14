import { evaluateFeatureFlag } from '@/services/feature-flag-evaluator.service'
import type {
  FeatureFlag,
  FeatureFlagReason,
  StoredFeatureFlagAssignment,
} from '@/types/feature-flag.types'

export interface FlagAssignmentSummary {
  totalAssignments: number
  includedAssignments: number
  excludedAssignments: number
  includedPercentage: number
  uniqueUsers: number
  lastAssignedAt: number | null
}

export interface FlagDistributionSimulation {
  userCount: number
  includedUsers: number
  includedPercentage: number
  reasonCounts: Record<FeatureFlagReason, number>
}

function toPercentage(part: number, total: number): number {
  if (total === 0) {
    return 0
  }

  return Math.round((part / total) * 1000) / 10
}

export function summarizeFlagAssignments(
  assignments: StoredFeatureFlagAssignment[],
  flagKey: string,
): FlagAssignmentSummary {
  const flagAssignments = assignments.filter(
    (assignment) => assignment.flagKey === flagKey,
  )
  const includedAssignments = flagAssignments.filter(
    (assignment) => assignment.enabled,
  ).length
  const lastAssignedAt = flagAssignments.reduce(
    (latest, assignment) => Math.max(latest, assignment.assignedAt),
    0,
  )

  return {
    totalAssignments: flagAssignments.length,
    includedAssignments,
    excludedAssignments: flagAssignments.length - includedAssignments,
    includedPercentage: toPercentage(
      includedAssignments,
      flagAssignments.length,
    ),
    uniqueUsers: new Set(
      flagAssignments.map((assignment) => assignment.userId),
    ).size,
    lastAssignedAt: lastAssignedAt > 0 ? lastAssignedAt : null,
  }
}

export function simulateFlagDistribution(
  flag: FeatureFlag,
  userCount = 1_000,
): FlagDistributionSimulation {
  const reasonCounts: Record<FeatureFlagReason, number> = {
    not_found: 0,
    disabled: 0,
    targeted: 0,
    rollout: 0,
    rollout_excluded: 0,
  }

  let includedUsers = 0

  for (let index = 0; index < userCount; index += 1) {
    const evaluation = evaluateFeatureFlag(
      flag.key,
      `simulated-user-${index}`,
      flag,
    )

    reasonCounts[evaluation.reason] += 1

    if (evaluation.enabled) {
      includedUsers += 1
    }
  }

  return {
    userCount,
    includedUsers,
    includedPercentage: toPercentage(includedUsers, userCount),
    reasonCounts,
  }
}
