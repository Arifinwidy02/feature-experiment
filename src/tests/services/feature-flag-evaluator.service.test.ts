import { describe, expect, it } from 'vitest'
import { evaluateFeatureFlag } from '@/services/feature-flag-evaluator.service'
import type { FeatureFlag } from '@/types/feature-flag.types'
import { getRolloutBucket } from '@/utils/rollout.util'

const FLAG_KEY = 'custom-flag'

function makeFlag(overrides: Partial<FeatureFlag> = {}): FeatureFlag {
  return {
    key: FLAG_KEY,
    enabled: true,
    rolloutPercentage: 100,
    ...overrides,
  }
}

describe('evaluateFeatureFlag', () => {
  it('returns not_found when the flag does not exist', () => {
    const evaluation = evaluateFeatureFlag('missing-flag', 'user-1')

    expect(evaluation).toEqual({
      key: 'missing-flag',
      enabled: false,
      reason: 'not_found',
    })
  })

  it('returns disabled even when the user is targeted', () => {
    const flag = makeFlag({
      enabled: false,
      targeting: { userIds: ['targeted-user'] },
    })

    const evaluation = evaluateFeatureFlag(
      FLAG_KEY,
      'targeted-user',
      flag,
    )

    expect(evaluation).toMatchObject({
      key: FLAG_KEY,
      enabled: false,
      reason: 'disabled',
    })
    expect(evaluation.bucket).toBeTypeOf('number')
  })

  it('enables targeted users even when rollout is 0%', () => {
    const flag = makeFlag({
      rolloutPercentage: 0,
      targeting: { userIds: ['targeted-user'] },
    })

    const evaluation = evaluateFeatureFlag(
      FLAG_KEY,
      'targeted-user',
      flag,
    )

    expect(evaluation).toMatchObject({
      enabled: true,
      reason: 'targeted',
    })
  })

  it('keeps non-targeted users out of a 0% rollout', () => {
    const flag = makeFlag({
      rolloutPercentage: 0,
      targeting: { userIds: ['another-user'] },
    })

    const evaluation = evaluateFeatureFlag(FLAG_KEY, 'user-1', flag)

    expect(evaluation).toMatchObject({
      enabled: false,
      reason: 'rollout_excluded',
    })
  })

  it('enables every user at 100% rollout', () => {
    const evaluation = evaluateFeatureFlag(
      FLAG_KEY,
      'user-1',
      makeFlag({ rolloutPercentage: 100 }),
    )

    expect(evaluation).toMatchObject({
      enabled: true,
      reason: 'rollout',
    })
  })

  it('uses the bucket boundary for a 50% rollout', () => {
    const userId = 'user-1'
    const bucket = getRolloutBucket(userId, FLAG_KEY)

    const atBoundary = evaluateFeatureFlag(
      FLAG_KEY,
      userId,
      makeFlag({ rolloutPercentage: bucket }),
    )
    const belowBoundary = evaluateFeatureFlag(
      FLAG_KEY,
      userId,
      makeFlag({ rolloutPercentage: bucket + 1 }),
    )

    expect(atBoundary).toMatchObject({
      enabled: false,
      reason: 'rollout_excluded',
      bucket,
    })
    expect(belowBoundary).toMatchObject({
      enabled: true,
      reason: 'rollout',
      bucket,
    })
  })

  it('clamps invalid rollout percentages before comparing buckets', () => {
    const belowZero = evaluateFeatureFlag(
      FLAG_KEY,
      'user-1',
      makeFlag({ rolloutPercentage: -50 }),
    )
    const aboveHundred = evaluateFeatureFlag(
      FLAG_KEY,
      'user-1',
      makeFlag({ rolloutPercentage: 150 }),
    )

    expect(belowZero.reason).toBe('rollout_excluded')
    expect(aboveHundred.reason).toBe('rollout')
  })

  it('evaluates flags from the default config when no override is given', () => {
    const evaluation = evaluateFeatureFlag(
      'new-checkout-experience',
      'user-1',
    )

    expect(evaluation).toMatchObject({
      key: 'new-checkout-experience',
      enabled: false,
      reason: 'disabled',
    })
  })
})
