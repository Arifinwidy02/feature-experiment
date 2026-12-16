import { getExperimentConfig } from '@/config/experiments'
import type {
  Experiment,
  ExperimentEvaluation,
  StoredExperimentAssignment,
} from '@/types/experiment.types'
import {
  getExperimentBucket,
  isValidExperimentConfig,
  selectExperimentVariant,
} from '@/utils/experiment.util'
import { getUserId } from '@/utils/user-identity'

const EXPERIMENT_ASSIGNMENTS_KEY = 'experiment-lab:experiment-assignments:v1'

export interface GetExperimentOptions {
  userId?: string
}

function isStoredExperimentAssignment(
  value: unknown,
): value is StoredExperimentAssignment {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const assignment = value as Partial<StoredExperimentAssignment>

  return (
    typeof assignment.userId === 'string' &&
    assignment.userId.length > 0 &&
    typeof assignment.experimentKey === 'string' &&
    assignment.experimentKey.length > 0 &&
    typeof assignment.variantKey === 'string' &&
    assignment.variantKey.length > 0 &&
    typeof assignment.bucket === 'number' &&
    Number.isInteger(assignment.bucket) &&
    assignment.bucket >= 0 &&
    assignment.bucket <= 99 &&
    typeof assignment.assignedAt === 'number' &&
    Number.isFinite(assignment.assignedAt)
  )
}

function readStoredExperimentAssignments(): StoredExperimentAssignment[] | null {
  let storedAssignments: string | null

  try {
    storedAssignments = localStorage.getItem(EXPERIMENT_ASSIGNMENTS_KEY)
  } catch {
    return null
  }

  if (!storedAssignments) {
    return []
  }

  try {
    const parsedAssignments: unknown = JSON.parse(storedAssignments)

    if (!Array.isArray(parsedAssignments)) {
      return []
    }

    return parsedAssignments.filter(isStoredExperimentAssignment)
  } catch {
    // Corrupted JSON is treated as empty data, not as storage failure.
    return []
  }
}

function writeStoredExperimentAssignments(
  assignments: StoredExperimentAssignment[],
): boolean {
  try {
    localStorage.setItem(
      EXPERIMENT_ASSIGNMENTS_KEY,
      JSON.stringify(assignments),
    )
    return true
  } catch {
    return false
  }
}

function getLifecycleEvaluation(
  experiment: Experiment,
): ExperimentEvaluation | null {
  if (experiment.status === 'running') {
    return null
  }

  return {
    experimentKey: experiment.key,
    variantKey: null,
    reason: experiment.status,
  }
}

export function getStoredExperimentAssignments(): StoredExperimentAssignment[] {
  return readStoredExperimentAssignments() ?? []
}

export function resetExperimentAssignments(): void {
  try {
    localStorage.removeItem(EXPERIMENT_ASSIGNMENTS_KEY)
  } catch {
    // Reset is best-effort; a blocked storage must not crash the app.
  }
}

/**
 * Resolves an experiment for a user.
 *
 * Only `running` experiments expose a variant. Draft, paused, and completed
 * experiments return no variant but keep existing assignments in storage for
 * analysis and for a stable resume.
 */
export function resolveExperimentAssignment(
  experiment: Experiment,
  userId: string,
): ExperimentEvaluation {
  const experimentKey = experiment.key
  const lifecycle = getLifecycleEvaluation(experiment)

  if (lifecycle) {
    return lifecycle
  }

  if (!isValidExperimentConfig(experiment)) {
    return {
      experimentKey,
      variantKey: null,
      reason: 'invalid_config',
    }
  }

  const bucket = getExperimentBucket(userId, experimentKey)
  const assignments = readStoredExperimentAssignments()

  if (assignments === null) {
    return {
      experimentKey,
      variantKey: null,
      reason: 'storage_unavailable',
    }
  }

  const storedAssignment = assignments.find(
    (assignment) =>
      assignment.userId === userId &&
      assignment.experimentKey === experimentKey,
  )

  // Keep the stored variant even if weights change while the experiment runs.
  if (
    storedAssignment &&
    experiment.variants.some(
      (variant) => variant.key === storedAssignment.variantKey,
    )
  ) {
    return {
      experimentKey,
      variantKey: storedAssignment.variantKey,
      reason: 'running',
      bucket: storedAssignment.bucket,
    }
  }

  const variant = selectExperimentVariant(experiment, bucket)

  if (!variant) {
    return {
      experimentKey,
      variantKey: null,
      reason: 'invalid_config',
      bucket,
    }
  }

  const assignment: StoredExperimentAssignment = {
    userId,
    experimentKey,
    variantKey: variant.key,
    bucket,
    assignedAt: Date.now(),
  }

  const updatedAssignments = assignments.filter(
    (stored) =>
      stored.userId !== userId || stored.experimentKey !== experimentKey,
  )
  updatedAssignments.push(assignment)

  if (!writeStoredExperimentAssignments(updatedAssignments)) {
    return {
      experimentKey,
      variantKey: null,
      reason: 'storage_unavailable',
      bucket,
    }
  }

  return {
    experimentKey,
    variantKey: variant.key,
    reason: 'running',
    bucket,
  }
}

export function getExperimentEvaluation(
  experimentKey: string,
  options: GetExperimentOptions = {},
): ExperimentEvaluation {
  const experiment = getExperimentConfig(experimentKey)

  if (!experiment) {
    return {
      experimentKey,
      variantKey: null,
      reason: 'not_found',
    }
  }

  const lifecycle = getLifecycleEvaluation(experiment)

  if (lifecycle) {
    return lifecycle
  }

  let userId = options.userId

  if (!userId) {
    try {
      userId = getUserId()
    } catch {
      return {
        experimentKey,
        variantKey: null,
        reason: 'storage_unavailable',
      }
    }
  }

  return resolveExperimentAssignment(experiment, userId)
}
