import {
  FlaskConical,
  RefreshCw,
  RotateCcw,
  Trash2,
  UserRound,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { getAllFeatureFlags, isDevFeatureFlagOverridden } from '@/config/feature-flags'
import { FlagControlCard } from '@/features/dev-tools/components/FlagControlCard'
import { evaluateFeatureFlag } from '@/services/feature-flag-evaluator.service'
import {
  simulateFlagDistribution,
  summarizeFlagAssignments,
} from '@/services/feature-flag-report.service'
import {
  loadDevFeatureFlagOverrides,
  resetDevFeatureFlagOverride,
  resetDevFeatureFlagOverrides,
  saveDevFeatureFlagOverride,
} from '@/services/dev-feature-flag.service'
import {
  getFeatureFlag,
  getStoredFeatureFlagAssignments,
  resetFeatureFlagAssignments,
} from '@/services/feature-flag.service'
import type {
  FeatureFlag,
  FeatureFlagEvaluation,
  StoredFeatureFlagAssignment,
} from '@/types/feature-flag.types'
import { getUserId, resetUserId } from '@/utils/user-identity'

export default function DevFlagsPage() {
  const [flags, setFlags] = useState<FeatureFlag[]>(() => getAllFeatureFlags())
  const [assignments, setAssignments] = useState<StoredFeatureFlagAssignment[]>(
    () => getStoredFeatureFlagAssignments(),
  )
  const [currentUserId, setCurrentUserId] = useState(() => getUserId())
  const [lastEvaluations, setLastEvaluations] = useState<
    Record<string, FeatureFlagEvaluation>
  >({})
  const [status, setStatus] = useState(
    'Ready. Changes are stored in this browser only.',
  )

  const overriddenCount = flags.filter((flag) =>
    isDevFeatureFlagOverridden(flag.key),
  ).length
  const uniqueUsers = new Set(
    assignments.map((assignment) => assignment.userId),
  ).size

  const reportsByFlag = useMemo(
    () =>
      new Map(
        flags.map((flag) => [
          flag.key,
          {
            summary: summarizeFlagAssignments(assignments, flag.key),
            simulation: simulateFlagDistribution(flag),
          },
        ]),
      ),
    [assignments, flags],
  )

  const evaluationsByFlag = useMemo(
    () =>
      new Map(
        flags.map((flag) => [
          flag.key,
          evaluateFeatureFlag(flag.key, currentUserId, flag),
        ]),
      ),
    [currentUserId, flags],
  )

  const clearLastEvaluation = (key: string) => {
    setLastEvaluations((current) => {
      if (!(key in current)) {
        return current
      }

      const next = { ...current }
      delete next[key]
      return next
    })
  }

  const applyFlag = (flag: FeatureFlag, message: string) => {
    saveDevFeatureFlagOverride(flag)
    setFlags(getAllFeatureFlags())
    clearLastEvaluation(flag.key)
    setStatus(message)
  }

  const handleToggleEnabled = (flag: FeatureFlag) => {
    const nextFlag = { ...flag, enabled: !flag.enabled }

    applyFlag(
      nextFlag,
      `${flag.key} is now ${nextFlag.enabled ? 'enabled' : 'disabled'}.`,
    )
  }

  const handleRolloutChange = (flag: FeatureFlag, value: number) => {
    const rolloutPercentage = Math.min(100, Math.max(0, Math.round(value)))

    if (rolloutPercentage === flag.rolloutPercentage) {
      return
    }

    applyFlag(
      { ...flag, rolloutPercentage },
      `Rollout for ${flag.key} set to ${rolloutPercentage}%.`,
    )
  }

  const handleTargetingSave = (flag: FeatureFlag, userIds: string[]) => {
    const nextFlag: FeatureFlag = {
      key: flag.key,
      enabled: flag.enabled,
      rolloutPercentage: flag.rolloutPercentage,
      ...(userIds.length > 0 ? { targeting: { userIds } } : {}),
    }

    applyFlag(
      nextFlag,
      userIds.length > 0
        ? `${flag.key} now targets ${userIds.length} user(s).`
        : `${flag.key} targeting cleared.`,
    )
  }

  const handleResetFlag = (key: string) => {
    resetDevFeatureFlagOverride(key)
    setFlags(getAllFeatureFlags())
    clearLastEvaluation(key)
    setStatus(`Override for ${key} removed.`)
  }

  const handleResetAll = () => {
    resetDevFeatureFlagOverrides()
    setFlags(getAllFeatureFlags())
    setLastEvaluations({})
    setStatus('All flag overrides removed. Defaults are active again.')
  }

  const handleResetAssignments = () => {
    resetFeatureFlagAssignments()
    setAssignments([])
    setLastEvaluations({})
    setStatus('Stored rollout assignments cleared for this browser.')
  }

  const handleNewUser = () => {
    resetUserId()
    setCurrentUserId(getUserId())
    setAssignments(getStoredFeatureFlagAssignments())
    setLastEvaluations({})
    setStatus('Started a new user identity. Assignments will be recalculated.')
  }

  const handleTestEvaluation = (flag: FeatureFlag) => {
    const evaluation = getFeatureFlag(flag.key, { userId: currentUserId })

    setLastEvaluations((current) => ({
      ...current,
      [flag.key]: evaluation,
    }))
    setAssignments(getStoredFeatureFlagAssignments())
    setStatus(
      `Evaluated ${flag.key}: ${evaluation.enabled ? 'enabled' : 'disabled'} (${evaluation.reason}).`,
    )
  }

  const handleRefreshData = () => {
    loadDevFeatureFlagOverrides()
    setFlags(getAllFeatureFlags())
    setAssignments(getStoredFeatureFlagAssignments())
    setCurrentUserId(getUserId())
    setLastEvaluations({})
    setStatus('Reloaded flags and assignments from localStorage.')
  }

  return (
    <div>
      <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-amber-800">
            <FlaskConical aria-hidden className="size-3.5" />
            Dev tool
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink">
            Feature Flag Control Room
          </h1>
          <p className="mt-2 max-w-2xl text-slate-600">
            Toggle flags, tune rollout percentages, and inspect assignments
            without touching code. Everything here is scoped to this browser.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={handleRefreshData}>
            <RefreshCw aria-hidden className="size-4" />
            Refresh data
          </Button>
          <ButtonLink to="/products" variant="secondary">
            Back to storefront
          </ButtonLink>
        </div>
      </header>

      <div className="mb-6 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
        <p>
          <strong>How to test:</strong> change a flag here, then open its
          preview surface. Products shows the recommendation banner and review
          ratings; Checkout shows the express experience (add an item first).
          The storefront reads the latest override when the page is mounted. If
          a page is already open in another tab, reload that tab.
        </p>
      </div>

      <section
        aria-label="Flag summary"
        className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Flags
          </p>
          <p className="mt-1 text-2xl font-semibold text-ink">{flags.length}</p>
          <p className="mt-1 text-xs text-slate-500">Configured in total</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Overrides
          </p>
          <p className="mt-1 text-2xl font-semibold text-ink">
            {overriddenCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Active in this browser</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Assignments
          </p>
          <p className="mt-1 text-2xl font-semibold text-ink">
            {assignments.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Stored rollout decisions
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Users
          </p>
          <p className="mt-1 text-2xl font-semibold text-ink">{uniqueUsers}</p>
          <p className="mt-1 text-xs text-slate-500">
            Unique users in assignments
          </p>
        </div>
      </section>

      <section className="mb-6 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-ink">Browser state</h2>
            <p className="mt-1 text-xs text-slate-500">
              Current user ID:{' '}
              <span className="break-all font-mono">{currentUserId}</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={handleNewUser}>
              <UserRound aria-hidden className="size-4" />
              New user
            </Button>
            <Button variant="secondary" onClick={handleResetAssignments}>
              <Trash2 aria-hidden className="size-4" />
              Reset assignments
            </Button>
            <Button variant="secondary" onClick={handleResetAll}>
              <RotateCcw aria-hidden className="size-4" />
              Reset all overrides
            </Button>
          </div>
        </div>
      </section>

      <p
        role="status"
        aria-live="polite"
        className="mb-4 min-h-5 text-sm text-slate-600"
      >
        {status}
      </p>

      <section aria-label="Feature flags" className="space-y-4">
        {flags.map((flag) => {
          const report = reportsByFlag.get(flag.key)
          const currentEvaluation = evaluationsByFlag.get(flag.key)

          if (!report || !currentEvaluation) {
            return null
          }

          return (
            <FlagControlCard
              key={flag.key}
              flag={flag}
              isOverridden={isDevFeatureFlagOverridden(flag.key)}
              currentUserId={currentUserId}
              currentEvaluation={currentEvaluation}
              assignmentSummary={report.summary}
              simulation={report.simulation}
              lastEvaluation={lastEvaluations[flag.key]}
              onToggleEnabled={() => handleToggleEnabled(flag)}
              onRolloutChange={(value) => handleRolloutChange(flag, value)}
              onTargetingSave={(userIds) =>
                handleTargetingSave(flag, userIds)
              }
              onTestEvaluation={() => handleTestEvaluation(flag)}
              onReset={() => handleResetFlag(flag.key)}
            />
          )
        })}
      </section>

      <footer className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white p-4 text-xs text-slate-600">
        <p className="font-semibold text-slate-700">Storage keys</p>
        <ul className="mt-2 space-y-1 font-mono">
          <li>experiment-lab:dev-feature-flags:v1 — overrides</li>
          <li>experiment-lab:feature-flags:v1 — rollout assignments</li>
          <li>experiment-lab:user-id — current user</li>
        </ul>
        <p className="mt-3">
          This route is only registered in dev. It is not available in a
          production build.
        </p>
      </footer>
    </div>
  )
}
