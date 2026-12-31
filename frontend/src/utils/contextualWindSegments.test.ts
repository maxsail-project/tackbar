import { describe, expect, it } from 'vitest'
import { buildSessionRaceContexts, recordedRaceContext } from './sessionRaces'
import { findTrackGaps, type TrackGap } from './trackGaps'
import { detectWindSegments, type WindSegment } from './windSegments'
import {
  approximateSegmentMinutes, contextualSegmentOverlapsScope, projectWindSegments,
} from './contextualWindSegments'

const source = (start: number, end: number, kind: WindSegment['kind'] = 'upwind'): WindSegment => ({ start, end, kind })
const race = (start: number, end: number, label = 'R1') => recordedRaceContext({
  label, startTime: start, endTime: end, window: { start: start - 300_000, end },
})
const gap = (startMs: number, endMs: number): TrackGap => ({ startMs, endMs, beforeIndex: 0, afterIndex: 1 })

describe('single contextual Wind Segment projection (#39 D2–D5)', () => {
  it('clips both boundaries, inherits short classifications and keeps original source provenance', () => {
    const sources = [Object.freeze(source(0, 300_000))]
    const rows = projectWindSegments(sources, [race(100_000, 101_000)], [])
    expect(rows.map(({ start, end, legNumber, race }) => [start, end, race?.label ?? null, legNumber]))
      .toEqual([[0, 100_000, null, null], [100_000, 101_000, 'R1', 1], [101_000, 300_000, null, null]])
    expect(rows[1].fragments[0].source).toBe(sources[0])
    expect(rows[1].contextualClipped).toBe(true)
    expect(sources).toEqual([source(0, 300_000)])
  })

  it('numbers per Race before scope/type filtering, skipping Unclassified and uncovered gaps', () => {
    const sources = [source(0, 100), source(100, 150, 'unclassified'), source(150, 200, 'downwind'), source(220, 400)]
    const rows = projectWindSegments(sources, [race(0, 200), race(220, 400, 'R2')], [gap(200, 220)])
    expect(rows.map(({ race, legNumber }) => [race?.label, legNumber]))
      .toEqual([['R1', 1], ['R1', null], ['R1', 2], ['R2', 1]])
    expect(rows.filter((row) => contextualSegmentOverlapsScope(row, { start: 160, end: 170 })).map((row) => row.legNumber))
      .toEqual([2])
    expect(rows.filter((row) => row.kind === 'downwind')[0].legNumber).toBe(2)
  })

  it('groups same-sector fragments only across a real canonical gap and retains each fragment and the gap', () => {
    const sources = [source(0, 100), source(200, 300), source(400, 500, 'downwind')]
    const gaps = [gap(100, 200), gap(300, 400)]
    const rows = projectWindSegments(sources, [race(0, 500)], gaps)
    expect(rows.map(({ start, end, legNumber }) => [start, end, legNumber])).toEqual([[0, 300, 1], [400, 500, 2]])
    expect(rows[0].fragments.map((fragment) => fragment.source)).toEqual(sources.slice(0, 2))
    expect(rows[0].gaps).toEqual([gaps[0]])
    expect(rows[0].gaps[0]).toBe(gaps[0])
    expect(projectWindSegments(sources, [race(0, 500)], [])).toHaveLength(3)
    expect(contextualSegmentOverlapsScope(rows[0], { start: 120, end: 180 })).toBe(false)
    expect(contextualSegmentOverlapsScope(rows[0], { start: 100, end: 200 })).toBe(false)
    expect(contextualSegmentOverlapsScope(rows[0], { start: 250, end: 260 })).toBe(true)
    expect(contextualSegmentOverlapsScope(rows[0], { start: 250, end: 250 })).toBe(false)
    expect(rows[0]).toMatchObject({ start: 0, end: 300, legNumber: 1 })
  })

  it('does not group across Unclassified, another sector, or a Race boundary', () => {
    const sources = [source(0, 100), source(100, 120, 'unclassified'), source(200, 300), source(400, 500)]
    const rows = projectWindSegments(sources, [race(0, 350), race(350, 500, 'R2')], [gap(120, 200), gap(300, 400)])
    expect(rows.map(({ legNumber, race }) => [race?.label, legNumber])).toEqual([['R1', 1], ['R1', null], ['R1', 2], ['R2', 1]])
  })

  it('uses provisional bounds without a timer end and fabricates no Leg without positive available overlap', () => {
    const starts = [{ label: 'S1', time: 100 }, { label: 'S2', time: 600 }]
    const contexts = buildSessionRaceContexts(starts, [], { start: 0, end: 900 })
    const rows = projectWindSegments([source(0, 900)], contexts, [])
    expect(rows.map(({ start, end, race }) => [start, end, race?.label ?? null]))
      .toEqual([[0, 100, null], [100, 600, 'R1'], [600, 900, 'R2']])
    expect(rows[1].race?.provisional).toBe(true)
    const unavailable = buildSessionRaceContexts([{ label: 'S1', time: 1_000 }], [], { start: 0, end: 900 })
    expect(projectWindSegments([source(0, 900)], unavailable, []).every((row) => row.race === null)).toBe(true)
  })

  it('does not trim delayed recorded ends or re-detect source segments', () => {
    const samples = Array.from({ length: 401 }, (_, second) => ({
      utc: new Date(second * 1_000).toISOString(), lat: 0, lon: 0, cog: 0, sog: 5,
      dist: 0, hdg: null, heel: null, trim: null,
    })).filter((_, index) => index < 150 || index > 170)
    const range = { start: 0, end: 400_000 }
    const sources = detectWindSegments(samples, range, () => 0)
    const before = structuredClone(sources)
    const projected = projectWindSegments(sources, [race(100_000, 400_000)], findTrackGaps(samples))
    expect(projected.find((row) => row.legNumber === 1)).toMatchObject({ start: 100_000, end: 400_000 })
    expect(sources).toEqual(before)
    expect(detectWindSegments(samples, range, () => 0)).toEqual(before)
  })

  it('retains Race-specific identity when Admin contexts overlap, without duplicating outside fragments', () => {
    const contexts = [race(100, 700), race(500, 900, 'R2')]
    const rows = projectWindSegments([source(0, 1_000)], contexts, [])
    expect(rows.map(({ start, end, race }) => [start, end, race?.label ?? null]))
      .toEqual([[0, 100, null], [100, 700, 'R1'], [500, 900, 'R2'], [900, 1_000, null]])
    expect(rows[1].id).not.toBe(rows[2].id)
    expect(rows[1].legNumber).toBe(1)
    expect(rows[2].legNumber).toBe(1)
  })

  it.each([[59_999, ''], [60_000, ' ≈1m'], [89_999, ' ≈1m'], [90_000, ' ≈2m'], [150_000, ' ≈3m']])
    ('formats %i milliseconds using the documented minute convention', (end, expected) => {
      expect(approximateSegmentMinutes({ start: 0, end: Number(end) })).toBe(expected)
    })
})
