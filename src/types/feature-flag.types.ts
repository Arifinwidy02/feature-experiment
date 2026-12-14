export interface FeatureFlag {
  key: string
  enabled: boolean
  rolloutPercentage: number
  targeting?: {
    userIds?: string[]
  }
}

export type FeatureFlagReason =
  | 'not_found'
  | 'disabled'
  | 'targeted'
  | 'rollout'
  | 'rollout_excluded'

export type FeatureFlagAssignmentReason = Extract<
  FeatureFlagReason,
  'rollout' | 'rollout_excluded'
>

export interface FeatureFlagEvaluation {
  key: string
  enabled: boolean
  reason: FeatureFlagReason
  bucket?: number
}

export interface StoredFeatureFlagAssignment {
  userId: string
  flagKey: string
  enabled: boolean
  reason: FeatureFlagAssignmentReason
  bucket: number
  rolloutPercentage: number
  assignedAt: number
}
