import { describe, expect, it } from 'vitest'
import { buildAnalysisWindowShortcuts } from './AnalysisWindowShortcuts'
import type { WindSegment } from '../utils/windSegments'
import { projectWindSegments } from '../utils/contextualWindSegments'
import { buildSessionRaceContexts } from '../utils/sessionRaces'

const available = { start: 0, end: 900_000 }
const starts = [{ label: 'S1', time: 100_000 }, { label: 'S2', time: 500_000 }]
const races = [{ label: 'R2', startTime: 500_000, endTime: 800_000,
  endSource: 'timer' as const, provisional: false,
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

  it('uses chronological source WS including Unclassified without a Start, preserving gaps', () => {
    const options = buildAnalysisWindowShortcuts([], [], [...segments].reverse(), available, 'p')
    expect(options.map((option) => option.label)).toEqual([
      'WS1 - Up ≈3m', 'WS2 - Down ≈10m', 'WS3 - Other ≈2m',
    ])
    expect(options.filter((option) => option.kind === 'windSegment').map((option) => option.window))
      .toEqual(segments.map(({ start, end }) => ({ start, end })))
    expect(buildAnalysisWindowShortcuts(starts, races, segments, available, 'p')
      .some((option) => option.kind === 'windSegment')).toBe(false)
  })

  it('does not fall back merely because every Race is outside the available range', () => {
    const outside = [{ ...races[0], window: { start: 1_000_000, end: 1_100_000 } }]
    expect(buildAnalysisWindowShortcuts(starts, outside, segments, available, 'p')
      .filter((option) => option.kind === 'windSegment')).toHaveLength(0)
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

  it('uses the single projected population for ordered Legs, preserving short clips and excluding Unclassified options', () => {
    const contexts = buildSessionRaceContexts(starts, races, available)
    const projected = projectWindSegments(segments, contexts, [])
    const options = buildAnalysisWindowShortcuts(starts, contexts, projected, available, 'p')
    expect(options.map((option) => option.value)).toEqual([
      'S1', 'R1', 'R1 - Leg 1', 'R1 - Leg 2', 'S2', 'R2', 'R2 - Leg 1',
    ])
    for (const option of options) {
      if (option.kind === 'leg') expect(projected).toContain(option.segment)
    }
    expect(options.filter((option) => option.kind === 'leg').map((option) => option.label))
      .toEqual(['R1 - Leg 1 · Up ≈2m · provisional', 'R1 - Leg 2 · Down ≈5m · provisional', 'R2 - Leg 1 · Down ≈5m'])
    expect(options.find((option) => option.value === 'R1')?.label).toContain('provisional')
    expect(options.find((option) => option.value === 'R1 - Leg 1')?.accessibleLabel).toContain('estimated Leg 1, Upwind')
  })

  it('does not expose fabricated Legs for a Start after all available evidence', () => {
    const later = [{ label: 'S1', time: 2_000_000 }]
    const contexts = buildSessionRaceContexts(later, [], available)
    const projected = projectWindSegments(segments, contexts, [])
    expect(contexts).toHaveLength(1)
    expect(projected.every((segment) => segment.race === null)).toBe(true)
    expect(buildAnalysisWindowShortcuts(later, contexts, projected, available, 'p')).toEqual([])
  })
})
