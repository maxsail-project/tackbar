import type { AnalysisWindowRange } from './analysisWindow'
import { raceContextIdentity, type SessionRaceContext } from './sessionRaces'
import type { TrackGap } from './trackGaps'
import { formatWindSegmentKind, type WindSegment, type WindSegmentKind } from './windSegments'

export interface WindSegmentFragment extends AnalysisWindowRange {
  source: WindSegment
  sourceIndex: number
}

/** Projection only: original fragments and canonical gaps remain individually traceable. */
export interface ContextualWindSegment extends WindSegment {
  id: string
  race: SessionRaceContext | null
  legNumber: number | null
  fragments: WindSegmentFragment[]
  gaps: TrackGap[]
  contextualClipped: boolean
}

export function isContextualWindSegment(segment: WindSegment): segment is ContextualWindSegment {
  return 'fragments' in segment
}

function projectedSegment(fragment: WindSegmentFragment, race: SessionRaceContext | null): ContextualWindSegment {
  return {
    kind: fragment.source.kind, start: fragment.start, end: fragment.end,
    id: '', race, legNumber: null, fragments: [fragment], gaps: [],
    contextualClipped: fragment.start !== fragment.source.start || fragment.end !== fragment.source.end,
  }
}

/** One projection before scope/type filtering. Detection and all metric-specific gap rules stay unchanged. */
export function projectWindSegments(
  sources: WindSegment[], races: SessionRaceContext[], gaps: TrackGap[],
): ContextualWindSegment[] {
  const intervals = races.filter((race) => race.endTime !== null && race.endTime > race.startTime)
  const result: ContextualWindSegment[] = []
  for (const race of intervals) {
    const rows: ContextualWindSegment[] = []
    sources.forEach((source, sourceIndex) => {
      const start = Math.max(source.start, race.startTime)
      const end = Math.min(source.end, race.endTime!)
      if (end <= start) return
      const fragment = { source, sourceIndex, start, end }
      const previous = rows.at(-1)
      const gap = previous && previous.end < start
        ? gaps.find((candidate) => candidate.startMs <= previous.end && candidate.endMs >= start) : undefined
      if (previous && source.kind !== 'unclassified' && previous.kind === source.kind && gap) {
        previous.end = end
        previous.fragments.push(fragment)
        previous.gaps.push(gap)
        previous.contextualClipped ||= start !== source.start || end !== source.end
      } else rows.push(projectedSegment(fragment, race))
    })
    let number = 0
    for (const row of rows) {
      if (row.kind !== 'unclassified') row.legNumber = ++number
      result.push(row)
    }
  }
  // Subtract the union of actual context intervals; pre-start margins never assign a Leg.
  const orderedIntervals = [...intervals].sort((a, b) => a.startTime - b.startTime)
  sources.forEach((source, sourceIndex) => {
    let cursor = source.start
    for (const race of orderedIntervals) {
      if (race.endTime! <= cursor || race.startTime >= source.end) continue
      if (race.startTime > cursor) result.push(projectedSegment({ source, sourceIndex, start: cursor, end: race.startTime }, null))
      cursor = Math.max(cursor, Math.min(source.end, race.endTime!))
    }
    if (cursor < source.end) result.push(projectedSegment({ source, sourceIndex, start: cursor, end: source.end }, null))
  })
  for (const row of result) {
    row.id = `${row.race ? raceContextIdentity(row.race) : 'outside'}:${row.kind}:`
      + row.fragments.map(({ source, start, end }) => `${source.start}:${source.end}:${start}:${end}`).join('|')
  }
  return result.sort((a, b) => a.start - b.start || (a.race?.startTime ?? -Infinity) - (b.race?.startTime ?? -Infinity)
    || a.end - b.end)
}

/** D5: a gap-only or endpoint-only external scope does not expose a grouped Leg. */
export function contextualSegmentOverlapsScope(segment: ContextualWindSegment, scope: AnalysisWindowRange | null) {
  return scope !== null && scope.end > scope.start
    && segment.fragments.some((fragment) => fragment.start < scope.end && fragment.end > scope.start)
}

export function compactWindSegmentKind(kind: WindSegmentKind) {
  return { upwind: 'Up', reaching: 'Reach', downwind: 'Down', unclassified: 'Other' }[kind]
}

/** Formatting convention approved for implementation: nearest minute, halves upward, >=60s only. */
export function approximateSegmentMinutes(range: AnalysisWindowRange) {
  const milliseconds = range.end - range.start
  return milliseconds < 60_000 ? '' : ` ≈${Math.floor(milliseconds / 60_000 + 0.5)}m`
}

export function contextualSegmentDescription(segment: ContextualWindSegment) {
  const sector = formatWindSegmentKind(segment.kind)
  return segment.legNumber === null ? `${sector} segment${segment.race ? ` in ${segment.race.label}` : ''}`
    : `${segment.race!.label} estimated Leg ${segment.legNumber}, ${sector}`
}
