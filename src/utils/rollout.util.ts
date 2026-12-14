const FNV_OFFSET_BASIS = 0x811c9dc5
const FNV_PRIME = 0x01000193
const BUCKET_COUNT = 100

export function normalizeRolloutPercentage(rolloutPercentage: number): number {
  if (!Number.isFinite(rolloutPercentage)) {
    return 0
  }

  return Math.min(100, Math.max(0, rolloutPercentage))
}

function stableHash(value: string): number {
  let hash = FNV_OFFSET_BASIS

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, FNV_PRIME)
  }

  return hash >>> 0
}

export function getRolloutBucket(userId: string, flagKey: string): number {
  // Include the flag key so different flags do not share identical buckets.
  return stableHash(`${flagKey}:${userId}`) % BUCKET_COUNT
}

export function isInRollout(
  userId: string,
  flagKey: string,
  rolloutPercentage: number,
): boolean {
  return (
    getRolloutBucket(userId, flagKey) <
    normalizeRolloutPercentage(rolloutPercentage)
  )
}
