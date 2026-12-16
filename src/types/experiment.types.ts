export type ExperimentStatus = 'draft' | 'running' | 'paused' | 'completed'

export interface ExperimentVariant {
  key: string
  name: string
  /** Traffic share in percentage points; all variants must total 100. */
  weight: number
}

export interface Experiment {
  key: string
  name: string
  status: ExperimentStatus
  variants: ExperimentVariant[]
}

export type ExperimentEvaluationReason =
  | 'not_found'
  | 'invalid_config'
  | 'storage_unavailable'
  | 'draft'
  | 'running'
  | 'paused'
  | 'completed'

export interface ExperimentEvaluation {
  experimentKey: string
  variantKey: string | null
  reason: ExperimentEvaluationReason
  bucket?: number
}

export interface StoredExperimentAssignment {
  userId: string
  experimentKey: string
  variantKey: string
  bucket: number
  assignedAt: number
}
