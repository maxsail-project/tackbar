import { describe, expect, it } from 'vitest'
import { type ContextualWindSegment, projectWindSegments } from './contextualWindSegments'
import { matchLegAfterTwdChange } from './legSelection'
import { recordedRaceContext } from './sessionRaces'
import type { WindSegment } from './windSegments'

const race = recordedRaceContext({ label: 'R1', startTime: 0, endTime: 1_000,
  window: { start: -300_000, end: 1_000 } })
function leg(start: number, end: number, number: number | null, kind: WindSegment['kind'] = 'upwind', context = race): ContextualWindSegment {
  const source = { start, end, kind }
  return { ...source, id: `${number}:${start}:${end}`, race: context, legNumber: number,
    fragments: [{ ...source, source, sourceIndex: 0 }], gaps: [], contextualClipped: false }
}

describe('selected Leg after a Viewer TWD change', () => {
  it('uses the largest positive overlap regardless of sector, number and candidate order', () => {
    const previous = leg(200, 600, 2)
    const replacement = leg(180, 500, 7, 'downwind')
    expect(matchLegAfterTwdChange(previous, [leg(500, 800, 2), replacement])).toBe(replacement)
  })

  it('matches a merge and a split by elapsed overlap rather than retained number', () => {
    const merged = leg(0, 900, 1, 'reaching')
    expect(matchLegAfterTwdChange(leg(400, 900, 2), [merged])).toBe(merged)
    const largestSplit = leg(400, 900, 2)
    expect(matchLegAfterTwdChange(merged, [leg(0, 400, 1), largestSplit])).toBe(largestSplit)
  })

  it('chooses the earliest chronological Leg for an exact positive-overlap tie', () => {
    const earlier = leg(0, 400, 8, 'reaching')
    const later = leg(400, 800, 1)
    expect(matchLegAfterTwdChange(leg(200, 600, 3), [later, earlier])).toBe(earlier)
  })

  it('rejects zero/endpoint-only overlap, Unclassified, outside fragments and another Race', () => {
    const previous = leg(200, 600, 2)
    const anotherRace = { ...race, label: 'R2' }
    const anotherGun = { ...race, startTime: 1 }
    expect(matchLegAfterTwdChange(previous, [
      leg(0, 200, 1), leg(600, 900, 3), leg(200, 600, null, 'unclassified'),
      { ...leg(200, 600, 1), race: null }, leg(200, 600, 2, 'upwind', anotherRace),
      leg(200, 600, 2, 'upwind', anotherGun),
    ])).toBeNull()
    expect(matchLegAfterTwdChange(leg(200, 600, null), [previous])).toBeNull()
    expect(matchLegAfterTwdChange({ ...previous, race: null }, [previous])).toBeNull()
    expect(matchLegAfterTwdChange(previous, [])).toBeNull()
  })

  it('counts elapsed UTC including canonical gaps, independently of fragment-only list scope', () => {
    const gap = { startMs: 110, endMs: 240, beforeIndex: 0, afterIndex: 1 }
    const previous = projectWindSegments([
      { start: 100, end: 110, kind: 'upwind' }, { start: 240, end: 300, kind: 'upwind' },
    ], [race], [gap])[0]
    const projected = projectWindSegments([
      { start: 0, end: 110, kind: 'upwind' }, { start: 240, end: 250, kind: 'upwind' },
      { start: 250, end: 330, kind: 'downwind' },
    ], [race], [gap])
    // First Leg: 150 ms elapsed overlap but only 20 ms observed; second: 50 ms observed/elapsed.
    expect(matchLegAfterTwdChange(previous, projected)).toBe(projected[0])
    expect(projected[0].gaps).toEqual([gap])
  })
})
