import { describe, expect, it } from 'vitest'
import { buildAnalysisWindowShortcuts } from './AnalysisWindowShortcuts'
import type { WindSegment } from '../utils/windSegments'

const available = { start: 0, end: 900_000 }
const starts = [{ label: 'S1', time: 100_000 }, { label: 'S2', time: 500_000 }]
const races = [{ label: 'R2', startTime: 500_000, endTime: 800_000,
  window: { start: 200_000, end: 800_000 } }]
const segments: WindSegment[] = [
  { kind: 'upwind', start: 0, end: 200_000 },
  { kind: 'downwind', start: 220_000, end: 800_000 },
  { kind: 'unclassified', start: 800_000, end: 900_000 },
]

describe('full-range Analysis Window shortcuts (#303.1)', () => {
  it('orders Starts and eligible Races together, keeping skipped race numbers without TWD', () => {
    const options = buildAnalysisWindowShortcuts(starts, races, [], available, 'p')
    expect(options.map((option) => option.label)).toEqual(['S1', 'S2', 'R2'])
    expect(options[0].window).toEqual({ start: 0, end: 220_000 })
    expect(options[2].window).toEqual(races[0].window)
    expect(options.some((option) => option.label.includes('Leg'))).toBe(false)
  })

  it('uses chronological source WS including Unclassified when no Race qualifies, preserving gaps', () => {
    const options = buildAnalysisWindowShortcuts(starts, [], [...segments].reverse(), available, 'p')
    expect(options.map((option) => option.label)).toEqual([
      'WS1 - Upwind', 'S1', 'WS2 - Downwind', 'S2', 'WS3 - Unclassified',
    ])
    expect(options.filter((option) => option.kind === 'windSegment').map((option) => option.window))
      .toEqual(segments.map(({ start, end }) => ({ start, end })))
    expect(buildAnalysisWindowShortcuts(starts, races, segments, available, 'p')
      .some((option) => option.kind === 'windSegment')).toBe(false)
  })

  it('falls back when every Race is outside the available range; no end does not fabricate a Race', () => {
    const outside = [{ ...races[0], window: { start: 1_000_000, end: 1_100_000 } }]
    expect(buildAnalysisWindowShortcuts(starts, outside, segments, available, 'p')
      .filter((option) => option.kind === 'windSegment')).toHaveLength(3)
    expect(buildAnalysisWindowShortcuts(starts, [], [], available, 'p').map((option) => option.label))
      .toEqual(['S1', 'S2'])
  })

  it('omits empty evidence and ineligible Starts, including an interval shorter than the minimum', () => {
    expect(buildAnalysisWindowShortcuts(starts, races, segments, null, 'p')).toEqual([])
    expect(buildAnalysisWindowShortcuts([], [], [], available, 'p')).toEqual([])
    expect(buildAnalysisWindowShortcuts([{ label: 'S1', time: -119_500 }], [], [], available, 'p')).toEqual([])
  })

  it('revalidates source identities across Primary, TWD classification and race evidence changes', () => {
    const build = (population = segments, primary = 'p') => buildAnalysisWindowShortcuts([], [], population, available, primary)
    const first = build()[0]
    expect(build()[0].id).toBe(first.id)
    expect(build(segments, 'c')[0].id).not.toBe(first.id)
    expect(build([{ ...segments[0], kind: 'reaching' }])[0].id).not.toBe(first.id)
    const before = buildAnalysisWindowShortcuts(starts, races, [], available, 'p').at(-1)!
    const changed = buildAnalysisWindowShortcuts(starts, [{ ...races[0], startTime: 501_000 }], [], available, 'p').at(-1)!
    expect(changed.label).toBe(before.label)
    expect(changed.id).not.toBe(before.id)
  })
})
