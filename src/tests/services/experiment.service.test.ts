import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getExperimentEvaluation,
  getStoredExperimentAssignments,
  resetExperimentAssignments,
  resolveExperimentAssignment,
} from '@/services/experiment.service'
import { createLocalStorageMock } from '@/tests/fixtures/local-storage'
import type { Experiment } from '@/types/experiment.types'
import {
  getExperimentBucket,
  selectExperimentVariant,
} from '@/utils/experiment.util'

const ASSIGNMENTS_KEY = 'experiment-lab:experiment-assignments:v1'

let storage: Storage

beforeEach(() => {
  storage = createLocalStorageMock()
  vi.stubGlobal('localStorage', storage)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function makeExperiment(overrides: Partial<Experiment> = {}): Experiment {
  return {
    key: 'checkout-cta-copy',
    name: 'Checkout CTA copy',
    status: 'running',
    variants: [
      { key: 'control', name: 'Place order', weight: 50 },
      { key: 'treatment', name: 'Complete secure order', weight: 50 },
    ],
    ...overrides,
  }
}

function stubBlockedStorage(options: { read?: boolean; write?: boolean } = {}) {
  const blockedStorage = createLocalStorageMock()

  if (options.read) {
    blockedStorage.getItem = () => {
      throw new Error('storage read blocked')
    }
  }

  if (options.write) {
    blockedStorage.setItem = () => {
      throw new Error('storage write blocked')
    }
  }

  vi.stubGlobal('localStorage', blockedStorage)
  return blockedStorage
}

function findUserInBucketRange(
  experimentKey: string,
  minBucket: number,
  maxBucket: number,
): string {
  for (let index = 0; index < 10_000; index += 1) {
    const userId = `user-${index}`
    const bucket = getExperimentBucket(userId, experimentKey)

    if (bucket >= minBucket && bucket <= maxBucket) {
      return userId
    }
  }

  throw new Error('Could not find a user in the requested bucket range')
}

describe('resolveExperimentAssignment', () => {
  it('persists a deterministic assignment for a running experiment', () => {
    const experiment = makeExperiment()
    const userId = 'user-1'
    const bucket = getExperimentBucket(userId, experiment.key)
    const expectedVariant = selectExperimentVariant(experiment, bucket)

    if (!expectedVariant) {
      throw new Error('Expected a variant for a valid experiment')
    }

    const first = resolveExperimentAssignment(experiment, userId)
    const firstAssignments = getStoredExperimentAssignments()

    expect(first).toEqual({
      experimentKey: experiment.key,
      variantKey: expectedVariant.key,
      reason: 'running',
      bucket,
    })
    expect(firstAssignments).toHaveLength(1)
    expect(firstAssignments[0]).toMatchObject({
      userId,
      experimentKey: experiment.key,
      variantKey: expectedVariant.key,
      bucket,
    })
    expect(firstAssignments[0].assignedAt).toBeGreaterThan(0)

    const second = resolveExperimentAssignment(experiment, userId)
    const secondAssignments = getStoredExperimentAssignments()

    expect(second).toEqual(first)
    expect(secondAssignments).toEqual(firstAssignments)
  })

  it.each(['draft', 'paused', 'completed'] as const)(
    'does not expose or persist a variant while status is %s',
    (status) => {
      const experiment = makeExperiment({ status })
      const result = resolveExperimentAssignment(experiment, 'user-1')

      expect(result).toEqual({
        experimentKey: experiment.key,
        variantKey: null,
        reason: status,
      })
      expect(getStoredExperimentAssignments()).toEqual([])
    },
  )

  it.each(['paused', 'completed'] as const)(
    'keeps the stored variant while %s and resumes it consistently',
    (status) => {
      const experiment = makeExperiment()
      const userId = 'user-1'
      const running = resolveExperimentAssignment(experiment, userId)
      const suspended = resolveExperimentAssignment(
        { ...experiment, status },
        userId,
      )

      expect(suspended.variantKey).toBeNull()
      expect(suspended.reason).toBe(status)
      expect(getStoredExperimentAssignments()).toHaveLength(1)

      const resumed = resolveExperimentAssignment(experiment, userId)
      expect(resumed.variantKey).toBe(running.variantKey)
    },
  )

  it('keeps the stored variant when weights change during a running experiment', () => {
    const experiment = makeExperiment()
    const userId = findUserInBucketRange(experiment.key, 50, 98)

    const first = resolveExperimentAssignment(experiment, userId)
    expect(first.variantKey).toBe('treatment')

    const reweighted = makeExperiment({
      variants: [
        { key: 'control', name: 'Place order', weight: 99 },
        { key: 'treatment', name: 'Complete secure order', weight: 1 },
      ],
    })
    const second = resolveExperimentAssignment(reweighted, userId)

    expect(second.variantKey).toBe('treatment')
    expect(getStoredExperimentAssignments()).toHaveLength(1)
  })

  it('returns invalid_config without persisting when weights are invalid', () => {
    const experiment = makeExperiment({
      variants: [
        { key: 'control', name: 'Place order', weight: 40 },
        { key: 'treatment', name: 'Complete secure order', weight: 40 },
      ],
    })

    const result = resolveExperimentAssignment(experiment, 'user-1')

    expect(result).toMatchObject({
      experimentKey: experiment.key,
      variantKey: null,
      reason: 'invalid_config',
    })
    expect(getStoredExperimentAssignments()).toEqual([])
  })

  it('ignores malformed stored assignments and creates a new one', () => {
    storage.setItem(ASSIGNMENTS_KEY, '{not-json')

    const result = resolveExperimentAssignment(makeExperiment(), 'user-1')

    expect(result.variantKey).not.toBeNull()
    expect(getStoredExperimentAssignments()).toHaveLength(1)
  })

  it('returns storage_unavailable when assignments cannot be read', () => {
    stubBlockedStorage({ read: true })

    const result = resolveExperimentAssignment(makeExperiment(), 'user-1')

    expect(result).toEqual({
      experimentKey: 'checkout-cta-copy',
      variantKey: null,
      reason: 'storage_unavailable',
    })
  })

  it('returns storage_unavailable when a new assignment cannot be written', () => {
    stubBlockedStorage({ write: true })

    const result = resolveExperimentAssignment(makeExperiment(), 'user-1')

    expect(result).toMatchObject({
      experimentKey: 'checkout-cta-copy',
      variantKey: null,
      reason: 'storage_unavailable',
    })
    expect(getStoredExperimentAssignments()).toEqual([])
  })

  it('handles an unavailable user identity without throwing', () => {
    stubBlockedStorage({ read: true })

    const result = getExperimentEvaluation('checkout-cta-copy')

    expect(result).toEqual({
      experimentKey: 'checkout-cta-copy',
      variantKey: null,
      reason: 'storage_unavailable',
    })
  })

  it('does not touch storage for non-running experiments', () => {
    stubBlockedStorage({ read: true, write: true })

    const result = resolveExperimentAssignment(
      makeExperiment({ status: 'paused' }),
      'user-1',
    )

    expect(result).toEqual({
      experimentKey: 'checkout-cta-copy',
      variantKey: null,
      reason: 'paused',
    })
  })

  it('resets stored assignments without changing the user id', () => {
    resolveExperimentAssignment(makeExperiment(), 'user-1')
    expect(getStoredExperimentAssignments()).toHaveLength(1)

    resetExperimentAssignments()

    expect(getStoredExperimentAssignments()).toEqual([])
  })
})

describe('getExperimentEvaluation', () => {
  it('returns not_found and does not persist unknown experiments', () => {
    const result = getExperimentEvaluation('missing-experiment', {
      userId: 'user-1',
    })

    expect(result).toEqual({
      experimentKey: 'missing-experiment',
      variantKey: null,
      reason: 'not_found',
    })
    expect(getStoredExperimentAssignments()).toEqual([])
  })

  it('resolves a configured experiment through the service', () => {
    const result = getExperimentEvaluation('checkout-cta-copy', {
      userId: 'user-1',
    })

    expect(result.reason).toBe('running')
    expect(result.variantKey).not.toBeNull()
    expect(getStoredExperimentAssignments()).toHaveLength(1)
  })
})
