import type { Experiment, ExperimentVariant } from '@/types/experiment.types'
import { getStableBucket } from './rollout.util'

export function isValidExperimentConfig(experiment: Experiment): boolean {
  if (experiment.key.length === 0 || experiment.variants.length < 2) {
    return false
  }

  const variantKeys = new Set<string>()
  let controlCount = 0
  let totalWeight = 0

  for (const variant of experiment.variants) {
    if (variant.key.length === 0 || variantKeys.has(variant.key)) {
      return false
    }

    if (!Number.isInteger(variant.weight) || variant.weight <= 0) {
      return false
    }

    variantKeys.add(variant.key)
    if (variant.key === 'control') {
      controlCount += 1
    }
    totalWeight += variant.weight
  }

  return controlCount === 1 && totalWeight === 100
}

export function selectExperimentVariant(
  experiment: Experiment,
  bucket: number,
): ExperimentVariant | undefined {
  if (!isValidExperimentConfig(experiment)) {
    return undefined
  }

  if (!Number.isInteger(bucket) || bucket < 0 || bucket > 99) {
    return undefined
  }

  let cumulativeWeight = 0
  for (const variant of experiment.variants) {
    cumulativeWeight += variant.weight
    if (bucket < cumulativeWeight) {
      return variant
    }
  }

  return undefined
}

export function getExperimentBucket(
  userId: string,
  experimentKey: string,
): number {
  return getStableBucket(userId, experimentKey)
}
