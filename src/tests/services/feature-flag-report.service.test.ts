import { describe, expect, it } from 'vitest'
import {
  simulateFlagDistribution,
  summarizeFlagAssignments,
} from '@/services/feature-flag-report.service'
import type {
  FeatureFlag,
  StoredFeatureFlagAssignment,
} from '@/types/feature-flag.types'

function makeFlag(overrides: Partial<FeatureFlag> = {}): FeatureFlag {
  return {
    key: 'product-reviews',
    enabled: true,
    rolloutPercentage: 100,
    ...overrides,
  }
}

function makeAssignment(
  overrides: Partial<StoredFeatureFlagAssignment> = {},
): StoredFeatureFlagAssignment {
  return {
    userId: 'user-1',
    flagKey: 'product-reviews',
    enabled: true,
    reason: 'rollout',
    bucket: 10,
    rolloutPercentage: 100,
    assignedAt: 1,
    ...overrides,
  }
}

describe('summarizeFlagAssignments', () => {
  it('returns zeroed stats when no assignments exist', () => {
    expect(summarizeFlagAssignments([], 'product-reviews')).toEqual({
      totalAssignments: 0,
      includedAssignments: 0,
      excludedAssignments: 0,
      includedPercentage: 0,
      uniqueUsers: 0,
      lastAssignedAt: null,
    })
  })

  it('summarizes included and excluded assignments for one flag', () => {
    const assignments: StoredFeatureFlagAssignment[] = [
      makeAssignment({ userId: 'user-1', assignedAt: 10 }),
      makeAssignment({ userId: 'user-2', assignedAt: 30 }),
      makeAssignment({
        userId: 'user-3',
        enabled: false,
        reason: 'rollout_excluded',
        assignedAt: 20,
      }),
      makeAssignment({ flagKey: 'show-recommendation-banner' }),
    ]

    expect(summarizeFlagAssignments(assignments, 'product-reviews')).toEqual({
      totalAssignments: 3,
      includedAssignments: 2,
      excludedAssignments: 1,
      includedPercentage: 66.7,
      uniqueUsers: 3,
      lastAssignedAt: 30,
    })
  })

  it('counts a user once even if duplicate assignments exist', () => {
    const assignments = [
      makeAssignment({ userId: 'user-1' }),
      makeAssignment({ userId: 'user-1', assignedAt: 5 }),
    ]

    expect(summarizeFlagAssignments(assignments, 'product-reviews')).toMatchObject({
      totalAssignments: 2,
      uniqueUsers: 1,
      includedPercentage: 100,
    })
  })
})

describe('simulateFlagDistribution', () => {
  it('includes nobody when the flag is disabled', () => {
    const result = simulateFlagDistribution(
      makeFlag({ enabled: false, rolloutPercentage: 100 }),
      100,
    )

    expect(result).toMatchObject({
      userCount: 100,
      includedUsers: 0,
      includedPercentage: 0,
    })
    expect(result.reasonCounts.disabled).toBe(100)
  })

  it('includes nobody at 0% rollout', () => {
    const result = simulateFlagDistribution(makeFlag({ rolloutPercentage: 0 }), 100)

    expect(result.includedUsers).toBe(0)
    expect(result.reasonCounts.rollout_excluded).toBe(100)
  })

  it('includes everybody at 100% rollout', () => {
    const result = simulateFlagDistribution(makeFlag({ rolloutPercentage: 100 }), 100)

    expect(result.includedUsers).toBe(100)
    expect(result.reasonCounts.rollout).toBe(100)
  })

  it('keeps a 50% simulation close to half of the users', () => {
    const result = simulateFlagDistribution(makeFlag({ rolloutPercentage: 50 }), 1_000)

    expect(result.includedPercentage).toBeGreaterThan(40)
    expect(result.includedPercentage).toBeLessThan(60)
    expect(result.reasonCounts.rollout + result.reasonCounts.rollout_excluded).toBe(1_000)
  })

  it('lets targeted users bypass the rollout', () => {
    const result = simulateFlagDistribution(
      makeFlag({
        rolloutPercentage: 0,
        targeting: { userIds: ['simulated-user-0'] },
      }),
      10,
    )

    expect(result.reasonCounts.targeted).toBe(1)
    expect(result.includedUsers).toBe(1)
  })

  it('handles an empty simulation', () => {
    expect(simulateFlagDistribution(makeFlag(), 0)).toEqual({
      userCount: 0,
      includedUsers: 0,
      includedPercentage: 0,
      reasonCounts: {
        not_found: 0,
        disabled: 0,
        targeted: 0,
        rollout: 0,
        rollout_excluded: 0,
      },
    })
  })
})
