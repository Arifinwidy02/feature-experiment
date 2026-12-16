import { describe, expect, it } from 'vitest'
import {
  DEFAULT_EXPERIMENTS,
  getAllExperiments,
  getExperimentConfig,
} from '@/config/experiments'

const EXPERIMENT_STATUSES = ['draft', 'running', 'paused', 'completed'] as const

describe('experiment config', () => {
  it('defines unique experiment keys', () => {
    const keys = DEFAULT_EXPERIMENTS.map((experiment) => experiment.key)

    expect(new Set(keys).size).toBe(keys.length)
  })

  it('uses a valid lifecycle status', () => {
    for (const experiment of DEFAULT_EXPERIMENTS) {
      expect(EXPERIMENT_STATUSES).toContain(experiment.status)
    }
  })

  it('defines one control and at least one treatment', () => {
    for (const experiment of DEFAULT_EXPERIMENTS) {
      const controlVariants = experiment.variants.filter(
        (variant) => variant.key === 'control',
      )

      expect(controlVariants).toHaveLength(1)
      expect(
        experiment.variants.some((variant) => variant.key !== 'control'),
      ).toBe(true)
    }
  })

  it('uses unique variant keys within each experiment', () => {
    for (const experiment of DEFAULT_EXPERIMENTS) {
      const variantKeys = experiment.variants.map((variant) => variant.key)

      expect(new Set(variantKeys).size).toBe(variantKeys.length)
    }
  })

  it('allocates 100% traffic using positive integer weights', () => {
    for (const experiment of DEFAULT_EXPERIMENTS) {
      for (const variant of experiment.variants) {
        expect(Number.isInteger(variant.weight)).toBe(true)
        expect(variant.weight).toBeGreaterThan(0)
      }

      const totalWeight = experiment.variants.reduce(
        (total, variant) => total + variant.weight,
        0,
      )

      expect(totalWeight).toBe(100)
    }
  })

  it('looks up experiments by key', () => {
    const experiment = DEFAULT_EXPERIMENTS[0]

    expect(getExperimentConfig(experiment.key)).toEqual(experiment)
    expect(getAllExperiments()).toEqual(DEFAULT_EXPERIMENTS)
    expect(getExperimentConfig('missing-experiment')).toBeUndefined()
  })
})
