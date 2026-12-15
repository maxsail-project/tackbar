import type { InferredSessionRace } from './sessionRaces'
import type { WindSegment } from './windSegments'

/** A segment has a race reference only when one existing shortcut contains it unambiguously. */
export function windSegmentRaceLabel(segment: WindSegment, races: InferredSessionRace[]): string | null {
  const overlapping = races.filter(({ window }) => (
    segment.start < window.end && segment.end > window.start
  ))
  if (overlapping.length !== 1) return null
  const race = overlapping[0]
  return segment.start >= race.window.start && segment.end <= race.window.end
    ? race.label
    : null
}
