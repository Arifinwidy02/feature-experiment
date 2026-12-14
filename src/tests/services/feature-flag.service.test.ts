import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getFeatureFlagConfig } from '@/config/feature-flags'
import {
  getFeatureFlag,
  getStoredFeatureFlagAssignments,
  resetFeatureFlagAssignments,
} from '@/services/feature-flag.service'
import { createLocalStorageMock } from '@/tests/fixtures/local-storage'
import type { StoredFeatureFlagAssignment } from '@/types/feature-flag.types'
import { getRolloutBucket } from '@/utils/rollout.util'
import { getUserId } from '@/utils/user-identity'

const ASSIGNMENTS_KEY = 'experiment-lab:feature-flags:v1'
const USER_ID_KEY = 'experiment-lab:user-id'

let storage: Storage

beforeEach(() => {
  storage = createLocalStorageMock()
  vi.stubGlobal('localStorage', storage)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function makeStoredAssignment(
  overrides: Partial<StoredFeatureFlagAssignment> = {},
): StoredFeatureFlagAssignment {
  return {
    userId: 'user-1',
    flagKey: 'product-reviews',
    enabled: true,
    reason: 'rollout',
    bucket: 10,
    rolloutPercentage: 50,
    assignedAt: 1,
    ...overrides,
  }
}

describe('getFeatureFlag', () => {
  it('returns and persists a deterministic rollout assignment', () => {
    const key = 'show-recommendation-banner'
    const userId = 'user-1'

    const result = getFeatureFlag(key, { userId })
    const assignments = getStoredFeatureFlagAssignments()

    expect(result).toEqual({
      key,
      enabled: true,
      reason: 'rollout',
      bucket: getRolloutBucket(userId, key),
    })
    expect(assignments).toHaveLength(1)
    expect(assignments[0]).toMatchObject({
      userId,
      flagKey: key,
      enabled: true,
      reason: 'rollout',
      bucket: result.bucket,
      rolloutPercentage: 100,
    })
    expect(assignments[0].assignedAt).toBeGreaterThan(0)
  })

  it('reuses the stored assignment without duplicating it', () => {
    const options = { userId: 'user-1' }
    const firstResult = getFeatureFlag('product-reviews', options)
    const firstAssignments = getStoredFeatureFlagAssignments()

    const secondResult = getFeatureFlag('product-reviews', options)
    const secondAssignments = getStoredFeatureFlagAssignments()

    expect(secondResult).toEqual(firstResult)
    expect(secondAssignments).toEqual(firstAssignments)
  })

  it('re-evaluates stored assignments when rolloutPercentage changes', () => {
    const flag = getFeatureFlagConfig('product-reviews')
    const options = { userId: 'user-1' }

    if (!flag) {
      throw new Error('Expected product-reviews to exist in the config')
    }

    const originalRollout = flag.rolloutPercentage

    try {
      flag.rolloutPercentage = 0
      const excluded = getFeatureFlag('product-reviews', options)

      flag.rolloutPercentage = 100
      const included = getFeatureFlag('product-reviews', options)

      flag.rolloutPercentage = 0
      const excludedAgain = getFeatureFlag('product-reviews', options)
      const assignments = getStoredFeatureFlagAssignments()

      expect(excluded).toMatchObject({
        enabled: false,
        reason: 'rollout_excluded',
      })
      expect(included).toMatchObject({
        enabled: true,
        reason: 'rollout',
      })
      expect(excludedAgain).toMatchObject({
        enabled: false,
        reason: 'rollout_excluded',
      })
      expect(assignments).toHaveLength(1)
      expect(assignments[0]).toMatchObject({
        enabled: false,
        reason: 'rollout_excluded',
        rolloutPercentage: 0,
      })
    } finally {
      flag.rolloutPercentage = originalRollout
    }
  })

  it('returns not_found and does not persist unknown flags', () => {
    const result = getFeatureFlag('missing-flag', { userId: 'user-1' })

    expect(result).toEqual({
      key: 'missing-flag',
      enabled: false,
      reason: 'not_found',
    })
    expect(getStoredFeatureFlagAssignments()).toEqual([])
  })

  it('returns disabled and does not persist disabled flags', () => {
    const result = getFeatureFlag('new-checkout-experience', {
      userId: 'user-1',
    })

    expect(result).toMatchObject({
      key: 'new-checkout-experience',
      enabled: false,
      reason: 'disabled',
    })
    expect(getStoredFeatureFlagAssignments()).toEqual([])
  })

  it('re-evaluates targeted users instead of reusing a stored excluded assignment', () => {
    const userId = 'targeted-user'
    const flag = getFeatureFlagConfig('product-reviews')

    if (!flag) {
      throw new Error('Expected product-reviews to exist in the config')
    }

    const originalRollout = flag.rolloutPercentage
    const originalTargeting = flag.targeting

    try {
      flag.rolloutPercentage = 0

      const firstResult = getFeatureFlag('product-reviews', { userId })
      flag.targeting = { userIds: [userId] }
      const targetedResult = getFeatureFlag('product-reviews', { userId })

      expect(firstResult.reason).toBe('rollout_excluded')
      expect(targetedResult).toMatchObject({
        enabled: true,
        reason: 'targeted',
      })
    } finally {
      flag.rolloutPercentage = originalRollout
      flag.targeting = originalTargeting
    }
  })

  it('lets a disabled config override an existing stored assignment', () => {
    const userId = 'user-1'
    const flagKey = 'new-checkout-experience'

    storage.setItem(
      ASSIGNMENTS_KEY,
      JSON.stringify([
        makeStoredAssignment({
          userId,
          flagKey,
          enabled: true,
          reason: 'rollout',
          bucket: 0,
        }),
      ]),
    )

    const result = getFeatureFlag(flagKey, { userId })

    expect(result).toMatchObject({
      enabled: false,
      reason: 'disabled',
    })
  })

  it('keeps assignments separate per user and flag', () => {
    getFeatureFlag('product-reviews', { userId: 'user-1' })
    getFeatureFlag('show-recommendation-banner', { userId: 'user-1' })
    getFeatureFlag('product-reviews', { userId: 'user-2' })

    const assignments = getStoredFeatureFlagAssignments()
    const assignmentKeys = assignments.map(
      (assignment) => `${assignment.userId}:${assignment.flagKey}`,
    )

    expect(assignments).toHaveLength(3)
    expect(new Set(assignmentKeys).size).toBe(3)
  })

  it('recovers from invalid storage JSON', () => {
    storage.setItem(ASSIGNMENTS_KEY, '{not-json')

    const result = getFeatureFlag('show-recommendation-banner', {
      userId: 'user-1',
    })

    expect(result).toMatchObject({
      enabled: true,
      reason: 'rollout',
    })
    expect(getStoredFeatureFlagAssignments()).toHaveLength(1)
  })
})

describe('getStoredFeatureFlagAssignments', () => {
  it('returns an empty array when nothing is stored', () => {
    expect(getStoredFeatureFlagAssignments()).toEqual([])
  })

  it('returns an empty array when the payload is not an array', () => {
    storage.setItem(ASSIGNMENTS_KEY, JSON.stringify({ userId: 'user-1' }))

    expect(getStoredFeatureFlagAssignments()).toEqual([])
  })

  it('drops malformed assignments', () => {
    const validAssignment = makeStoredAssignment()

    storage.setItem(
      ASSIGNMENTS_KEY,
      JSON.stringify([
        validAssignment,
        null,
        makeStoredAssignment({ userId: 'bad-bucket', bucket: 100 }),
        {
          ...makeStoredAssignment({ userId: 'bad-reason' }),
          reason: 'targeted',
        },
        makeStoredAssignment({ userId: 'bad-enabled', enabled: false }),
        makeStoredAssignment({
          userId: 'bad-rollout',
          rolloutPercentage: 101,
        }),
      ]),
    )

    expect(getStoredFeatureFlagAssignments()).toEqual([validAssignment])
  })
})

describe('resetFeatureFlagAssignments', () => {
  it('removes assignments without removing the user id', () => {
    const userId = getUserId()
    getFeatureFlag('show-recommendation-banner', { userId })

    resetFeatureFlagAssignments()

    expect(getStoredFeatureFlagAssignments()).toEqual([])
    expect(storage.getItem(USER_ID_KEY)).toBe(userId)
  })

  it('does nothing when there are no assignments', () => {
    expect(() => resetFeatureFlagAssignments()).not.toThrow()
  })
})
