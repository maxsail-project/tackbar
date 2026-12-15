import { describe, expect, it } from 'vitest'
import type { InferredSessionRace } from './sessionRaces'
import type { WindSegment } from './windSegments'
import { windSegmentRaceLabel } from './windSegmentRaces'

const minute = 60_000
const race = (label: string, start: number, end: number): InferredSessionRace => ({
  label,
  startTime: start + 5 * minute,
  endTime: end,
  window: { start, end },
})
const segment = (start: number, end: number): WindSegment => ({ kind: 'upwind', start, end })

describe('windSegmentRaceLabel', () => {
  const r1 = race('R1', 0, 20 * minute)

  it('uses the entire margin-inclusive shortcut interval', () => {
    expect(windSegmentRaceLabel(segment(0, 3 * minute), [r1])).toBe('R1')
    expect(windSegmentRaceLabel(segment(3 * minute, 7 * minute), [r1])).toBe('R1')
    expect(windSegmentRaceLabel(segment(7 * minute, 20 * minute), [r1])).toBe('R1')
  })

  it('rejects segments outside or crossing a race interval', () => {
    expect(windSegmentRaceLabel(segment(-2 * minute, 0), [r1])).toBeNull()
    expect(windSegmentRaceLabel(segment(-minute, minute), [r1])).toBeNull()
    expect(windSegmentRaceLabel(segment(19 * minute, 21 * minute), [r1])).toBeNull()
    expect(windSegmentRaceLabel(segment(0, 3 * minute), [])).toBeNull()
  })

  it('rejects overlapping race contexts but ignores endpoint-only contact', () => {
    const r2 = race('R2', 18 * minute, 30 * minute)
    expect(windSegmentRaceLabel(segment(17 * minute, 19 * minute), [r1, r2])).toBeNull()
    expect(windSegmentRaceLabel(segment(19 * minute, 22 * minute), [r1, r2])).toBeNull()
    expect(windSegmentRaceLabel(segment(20 * minute, 24 * minute), [r1, r2])).toBe('R2')
  })
})
