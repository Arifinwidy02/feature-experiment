import { describe, expect, it } from 'vitest'
import {
  getRolloutBucket,
  isInRollout,
  normalizeRolloutPercentage,
} from '@/utils/rollout.util'

describe('getRolloutBucket', () => {
  it('returns the same bucket for the same user and flag', () => {
    const first = getRolloutBucket('user-1', 'product-reviews')
    const second = getRolloutBucket('user-1', 'product-reviews')

    expect(second).toBe(first)
  })

  it('keeps buckets within 0-99', () => {
    const buckets = Array.from({ length: 500 }, (_, index) =>
      getRolloutBucket(`user-${index}`, 'product-reviews'),
    )

    for (const bucket of buckets) {
      expect(bucket).toBeGreaterThanOrEqual(0)
      expect(bucket).toBeLessThan(100)
    }
  })

  it('includes the flag key in the bucket seed', () => {
    const firstFlagBucket = getRolloutBucket('user-1', 'flag-a')
    const secondFlagBucket = getRolloutBucket('user-1', 'flag-b')

    expect(secondFlagBucket).not.toBe(firstFlagBucket)
  })
})

describe('isInRollout', () => {
  it('excludes every user at 0%', () => {
    const users = Array.from({ length: 100 }, (_, index) => `user-${index}`)

    for (const userId of users) {
      expect(isInRollout(userId, 'product-reviews', 0)).toBe(false)
    }
  })

  it('includes every user at 100%', () => {
    const users = Array.from({ length: 100 }, (_, index) => `user-${index}`)

    for (const userId of users) {
      expect(isInRollout(userId, 'product-reviews', 100)).toBe(true)
    }
  })

  it('matches the bucket comparison for a 50% rollout', () => {
    const users = Array.from({ length: 100 }, (_, index) => `user-${index}`)

    for (const userId of users) {
      const expected = getRolloutBucket(userId, 'product-reviews') < 50

      expect(isInRollout(userId, 'product-reviews', 50)).toBe(expected)
    }
  })

  it('keeps a deterministic distribution close to the requested percentage', () => {
    const users = Array.from({ length: 2_000 }, (_, index) => `user-${index}`)
    const includedUsers = users.filter((userId) =>
      isInRollout(userId, 'product-reviews', 50),
    )

    expect(includedUsers.length).toBeGreaterThan(900)
    expect(includedUsers.length).toBeLessThan(1_100)
  })
})

describe('normalizeRolloutPercentage', () => {
  it('keeps values inside the 0-100 range unchanged', () => {
    expect(normalizeRolloutPercentage(0)).toBe(0)
    expect(normalizeRolloutPercentage(50)).toBe(50)
    expect(normalizeRolloutPercentage(100)).toBe(100)
  })

  it('clamps values outside the range', () => {
    expect(normalizeRolloutPercentage(-10)).toBe(0)
    expect(normalizeRolloutPercentage(150)).toBe(100)
  })

  it('treats non-finite values as 0%', () => {
    expect(normalizeRolloutPercentage(Number.NaN)).toBe(0)
    expect(normalizeRolloutPercentage(Number.POSITIVE_INFINITY)).toBe(0)
  })
})
