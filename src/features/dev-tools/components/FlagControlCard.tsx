import { Activity, RotateCcw } from 'lucide-react'
import { useRef } from 'react'
import { Button } from '@/components/ui/Button'
import type {
  FlagAssignmentSummary,
  FlagDistributionSimulation,
} from '@/services/feature-flag-report.service'
import type {
  FeatureFlag,
  FeatureFlagEvaluation,
  FeatureFlagReason,
} from '@/types/feature-flag.types'
import { cn } from '@/utils/cn'

interface FlagControlCardProps {
  flag: FeatureFlag
  isOverridden: boolean
  currentUserId: string
  currentEvaluation: FeatureFlagEvaluation
  assignmentSummary: FlagAssignmentSummary
  simulation: FlagDistributionSimulation
  lastEvaluation?: FeatureFlagEvaluation
  onToggleEnabled: () => void
  onRolloutChange: (rolloutPercentage: number) => void
  onTargetingSave: (userIds: string[]) => void
  onTestEvaluation: () => void
  onReset: () => void
}

function reasonLabel(reason: FeatureFlagReason): string {
  return reason.replaceAll('_', ' ')
}

export function FlagControlCard({
  flag,
  isOverridden,
  currentUserId,
  currentEvaluation,
  assignmentSummary,
  simulation,
  lastEvaluation,
  onToggleEnabled,
  onRolloutChange,
  onTargetingSave,
  onTestEvaluation,
  onReset,
}: FlagControlCardProps) {
  const targetingValue = (flag.targeting?.userIds ?? []).join(', ')
  const targetingInputRef = useRef<HTMLInputElement>(null)

  const handleTargetingSave = () => {
    const userIds = (targetingInputRef.current?.value ?? '')
      .split(/[,\n]/)
      .map((userId) => userId.trim())
      .filter(Boolean)

    onTargetingSave(Array.from(new Set(userIds)))
  }

  return (
    <article
      aria-labelledby={`flag-title-${flag.key}`}
      className="rounded-xl border border-slate-200 bg-white p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id={`flag-title-${flag.key}`}
              className="font-mono text-sm font-semibold text-ink"
            >
              {flag.key}
            </h2>
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-xs font-semibold',
                flag.enabled
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-slate-200 text-slate-700',
              )}
            >
              {flag.enabled ? 'Enabled' : 'Disabled'}
            </span>
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-xs font-semibold',
                isOverridden
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-slate-100 text-slate-600',
              )}
            >
              {isOverridden ? 'Override' : 'Default'}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Current user: <span className="font-mono">{currentUserId}</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-slate-700">Kill switch</span>
          <button
            type="button"
            role="switch"
            aria-checked={flag.enabled}
            aria-label={`Toggle ${flag.key}`}
            onClick={onToggleEnabled}
            className={cn(
              'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-1 transition-colors',
              flag.enabled ? 'bg-blue-600' : 'bg-slate-300',
            )}
          >
            <span
              className={cn(
                'block size-4 rounded-full bg-white shadow-sm transition-transform',
                flag.enabled ? 'translate-x-5' : 'translate-x-0',
              )}
            />
          </button>
        </div>
      </div>

      <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label
            htmlFor={`rollout-${flag.key}`}
            className="text-sm font-medium text-slate-700"
          >
            Rollout percentage
          </label>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={0}
              max={100}
              step={1}
              value={flag.rolloutPercentage}
              onChange={(event) => {
                const nextValue = Number(event.target.value)

                if (Number.isFinite(nextValue)) {
                  onRolloutChange(nextValue)
                }
              }}
              aria-label={`${flag.key} rollout percentage`}
              className="min-h-9 w-20 rounded-lg border border-slate-300 bg-white px-2 text-right text-sm text-ink"
            />
            <span className="text-sm text-slate-600">%</span>
          </div>
        </div>
        <input
          id={`rollout-${flag.key}`}
          type="range"
          min={0}
          max={100}
          step={1}
          value={flag.rolloutPercentage}
          onChange={(event) => onRolloutChange(Number(event.target.value))}
          className="mt-3 h-2 w-full cursor-pointer accent-blue-600"
        />
      </div>

      <div className="mt-4">
        <label
          htmlFor={`targeting-${flag.key}`}
          className="text-sm font-medium text-slate-700"
        >
          Targeted users
        </label>
        <p className="mt-0.5 text-xs text-slate-500">
          Comma-separated user IDs. Targeted users bypass rollout but not the
          kill switch.
        </p>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input
            key={targetingValue}
            ref={targetingInputRef}
            id={`targeting-${flag.key}`}
            type="text"
            defaultValue={targetingValue}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                handleTargetingSave()
              }
            }}
            placeholder="user-1, user-2"
            className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-ink placeholder:text-slate-400"
          />
          <Button variant="secondary" onClick={handleTargetingSave}>
            Save targeting
          </Button>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 p-3">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Current user
          </p>
          <p
            className={cn(
              'mt-1 text-sm font-semibold',
              currentEvaluation.enabled ? 'text-emerald-700' : 'text-slate-700',
            )}
          >
            {currentEvaluation.enabled ? 'Included' : 'Excluded'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            bucket {currentEvaluation.bucket ?? '—'} ·{' '}
            {reasonLabel(currentEvaluation.reason)}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 p-3">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Simulation
          </p>
          <p className="mt-1 text-sm font-semibold text-slate-700">
            {simulation.includedPercentage}% included
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {simulation.includedUsers.toLocaleString()} /{' '}
            {simulation.userCount.toLocaleString()} simulated users
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {simulation.reasonCounts.rollout} rollout ·{' '}
            {simulation.reasonCounts.rollout_excluded} excluded
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 p-3">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Stored assignments
          </p>
          <p className="mt-1 text-sm font-semibold text-slate-700">
            {assignmentSummary.totalAssignments} in this browser
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {assignmentSummary.includedPercentage}% included ·{' '}
            {assignmentSummary.uniqueUsers} unique users
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {assignmentSummary.includedAssignments} rollout ·{' '}
            {assignmentSummary.excludedAssignments} excluded
          </p>
        </div>
      </div>

      {lastEvaluation && (
        <p
          className="mt-3 rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-800"
          role="status"
        >
          Last saved evaluation: {lastEvaluation.enabled ? 'enabled' : 'disabled'}{' '}
          ({reasonLabel(lastEvaluation.reason)}) · bucket{' '}
          {lastEvaluation.bucket ?? '—'}
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={onTestEvaluation}>
          <Activity aria-hidden className="size-4" />
          Evaluate &amp; persist
        </Button>
        <Button variant="ghost" onClick={onReset}>
          <RotateCcw aria-hidden className="size-4" />
          Reset to default
        </Button>
      </div>
    </article>
  )
}
