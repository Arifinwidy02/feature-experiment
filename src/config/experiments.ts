import type { Experiment } from '@/types/experiment.types'

export const DEFAULT_EXPERIMENTS: Experiment[] = [
  {
    key: 'checkout-cta-copy',
    name: 'Checkout CTA copy',
    status: 'running',
    variants: [
      {
        key: 'control',
        name: 'Place order',
        weight: 50,
      },
      {
        key: 'treatment',
        name: 'Complete secure order',
        weight: 50,
      },
    ],
  },
]

export function getExperimentConfig(key: string): Experiment | undefined {
  return DEFAULT_EXPERIMENTS.find((experiment) => experiment.key === key)
}

export function getAllExperiments(): Experiment[] {
  return [...DEFAULT_EXPERIMENTS]
}
