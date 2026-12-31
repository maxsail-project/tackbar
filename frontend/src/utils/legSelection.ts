import type { ContextualWindSegment } from './contextualWindSegments'
import { raceContextIdentity } from './sessionRaces'

/** TWD navigation continuity uses elapsed bounds, including gaps, rather than list-scope coverage. */
export function matchLegAfterTwdChange(
  previous: ContextualWindSegment,
  candidates: readonly ContextualWindSegment[],
): ContextualWindSegment | null {
  if (previous.race === null || previous.legNumber === null) return null
  const raceId = raceContextIdentity(previous.race)
  let best: ContextualWindSegment | null = null
  let bestOverlap = 0
  for (const candidate of candidates) {
    if (candidate.race === null || candidate.legNumber === null
      || raceContextIdentity(candidate.race) !== raceId) continue
    const overlap = Math.min(previous.end, candidate.end) - Math.max(previous.start, candidate.start)
    if (overlap > bestOverlap
      || (overlap > 0 && overlap === bestOverlap && best !== null && candidate.start < best.start)) {
      best = candidate
      bestOverlap = overlap
    }
  }
  return best
}
