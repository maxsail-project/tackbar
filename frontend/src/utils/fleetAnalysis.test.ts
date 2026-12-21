import { describe, expect, it } from 'vitest'
import type { TrackSample } from '../types/track'
import {
  calculateFleetActivity,
  calculateFleetAnalysis,
  deriveFleetProgressDeltas,
  evaluateFleetAnalysisBounds,
  evaluateFleetWind,
  type FleetActivityInput,
  type FleetActivityResult,
} from './fleetAnalysis'
import { calculateSummaryMetrics } from './summaryMetrics'
import type { EffectiveTwd } from './windContext'
import { calculateWindProgress } from './windProgress'

const origin = Date.UTC(2026, 5, 21, 11, 0, 0)
const EARTH_RADIUS = 6_371_000
const LAT0 = 40
const LON0 = 1
const radians = (degrees: number) => degrees * Math.PI / 180

function at(seconds: number) {
  return new Date(origin + seconds * 1_000).toISOString()
}

function coordinates(north: number, east: number) {
  return {
    lat: LAT0 + (north / EARTH_RADIUS) * 180 / Math.PI,
    lon: LON0 + (east / (EARTH_RADIUS * Math.cos(radians(LAT0)))) * 180 / Math.PI,
  }
}

function sample(seconds: number, north: number, east: number, overrides: Partial<TrackSample> = {}): TrackSample {
  return {
    utc: at(seconds), ...coordinates(north, east),
    dist: 0, sog: 5, cog: 0, hdg: null, heel: null, trim: null,
    ...overrides,
  }
}

interface Leg {
  /** Geodesic course of the leg; also the COG of its samples unless `cog` is given. */
  bearing: number
  meters: number
  seconds: number
  cog?: number | null
  sog?: number | null
  /** Sampling cadence in seconds (default 10 = exactly the gap threshold, not a gap). */
  step?: number
}

/** Consecutive legs from (0,0) at t=0; each leg's end sample is the next leg's start sample. */
function path(legs: Leg[], startSeconds = 0): TrackSample[] {
  const samples: TrackSample[] = []
  let north = 0
  let east = 0
  let time = startSeconds
  legs.forEach((leg, legIndex) => {
    const step = leg.step ?? 10
    const count = Math.round(leg.seconds / step)
    const dNorth = Math.cos(radians(leg.bearing)) * leg.meters
    const dEast = Math.sin(radians(leg.bearing)) * leg.meters
    const options = (): Partial<TrackSample> => ({
      cog: leg.cog === undefined ? leg.bearing : leg.cog,
      sog: leg.sog === undefined ? 5 : leg.sog,
      dist: leg.meters / count,
    })
    for (let index = 0; index < count; index += 1) {
      const fraction = index / count
      samples.push(sample(time + index * step, north + dNorth * fraction, east + dEast * fraction, options()))
    }
    north += dNorth
    east += dEast
    time += leg.seconds
    if (legIndex === legs.length - 1) samples.push(sample(time, north, east, options()))
  })
  return samples
}

const bounds = (startSeconds: number, endSeconds: number) => ({
  start: origin + startSeconds * 1_000,
  end: origin + endSeconds * 1_000,
})
const manual = (degrees: number): EffectiveTwd => ({ degrees, source: 'manual' })
const modelled = (degrees: number, sourceTimeMs: number): EffectiveTwd => ({
  degrees, source: 'modelled', sourceTimeUtc: new Date(sourceTimeMs).toISOString(),
})
const input = (id: string, samples: TrackSample[] | null): FleetActivityInput => ({ activity_id: id, samples })

function run(samples: TrackSample[], window: { start: number, end: number }, twd: EffectiveTwd | null = manual(105)) {
  const analysis = calculateFleetAnalysis([input('a', samples)], window, twd)
  expect(analysis.status).toBe('ready')
  return analysis.activities[0]
}

describe('bounds eligibility', () => {
  it('requires at least 120 s of actual analysed time (119 s fails, 120 s passes)', () => {
    expect(evaluateFleetAnalysisBounds(bounds(0, 119))).toBe('insufficient-duration')
    expect(evaluateFleetAnalysisBounds(bounds(0, 119.999))).toBe('insufficient-duration')
    expect(evaluateFleetAnalysisBounds(bounds(0, 120))).toBe('ready')
  })

  it('rejects missing, non-finite and non-increasing bounds', () => {
    expect(evaluateFleetAnalysisBounds(null)).toBe('invalid-bounds')
    expect(evaluateFleetAnalysisBounds({ start: Number.NaN, end: 1 })).toBe('invalid-bounds')
    expect(evaluateFleetAnalysisBounds({ start: 5, end: 5 })).toBe('invalid-bounds')
    expect(evaluateFleetAnalysisBounds({ start: 6, end: 5 })).toBe('invalid-bounds')
  })

  it('has a configurable minimum', () => {
    expect(evaluateFleetAnalysisBounds(bounds(0, 60), { minAnalysisSeconds: 60 })).toBe('ready')
    expect(evaluateFleetAnalysisBounds(bounds(0, 119), { minAnalysisSeconds: 180 })).toBe('insufficient-duration')
  })

  it('returns every Activity unavailable, in order, below the minimum and for invalid bounds', () => {
    const samples = path([{ bearing: 105, meters: 100, seconds: 100 }])
    const short = calculateFleetAnalysis([input('b', samples), input('a', null)], bounds(0, 100), manual(105), 'a')
    expect(short.status).toBe('insufficient-duration')
    expect(short.durationSeconds).toBe(100)
    expect(short.minAnalysisSeconds).toBe(120)
    expect(short.activities.map((activity) => activity.activityId)).toEqual(['b', 'a'])
    for (const activity of short.activities) {
      expect(activity.totalProgressMeters).toEqual({ status: 'unavailable', value: null, reason: 'insufficient-duration' })
      expect(activity.distanceMeters.reason).toBe('insufficient-duration')
    }
    const invalid = calculateFleetAnalysis([input('a', samples)], null, manual(105))
    expect(invalid.status).toBe('invalid-bounds')
    expect(invalid.bounds).toBeNull()
    expect(invalid.activities[0].avgSogKnots.reason).toBe('invalid-bounds')
  })
})

describe('known-answer progress along the wind axis', () => {
  const window370 = bounds(0, 370)

  it('matches the existing 893 m sailed / 609 m projected anchor for matching endpoints and axis', () => {
    const samples = path([{ bearing: 105, meters: 609, seconds: 370 }]).map((item, index) => (
      { ...item, dist: index === 0 ? 0 : 893 / 37 }
    ))
    const result = run(samples, window370)
    const existing = calculateWindProgress(samples, window370, manual(105), 'upwind', 893)
    expect(existing.status).toBe('available')
    const existingProgress = (existing as { progressMeters: number }).progressMeters
    expect(result.upwindProgressMeters).toEqual({ status: 'comparable', value: expect.any(Number), reason: null })
    expect(result.upwindProgressMeters.value).toBeCloseTo(609, 0)
    // Same endpoints, same axis and the same geodesic helpers: identical, not merely close.
    expect(result.upwindProgressMeters.value).toBeCloseTo(existingProgress, 9)
    expect(result.downwindProgressMeters.value).toBe(0)
    expect(result.totalProgressMeters.value).toBeCloseTo(existingProgress, 9)
    expect(result.distanceMeters.value).toBeCloseTo(893, 6)
  })

  it('credits continuous downwind progress on TWD + 180°', () => {
    const result = run(path([{ bearing: 285, meters: 400, seconds: 200 }]), bounds(0, 200))
    expect(result.downwindProgressMeters.value).toBeCloseTo(400, 0)
    expect(result.upwindProgressMeters.value).toBe(0)
    expect(result.totalProgressMeters.value).toBeCloseTo(400, 0)
    expect(result.totalProgressMeters.status).toBe('comparable')
  })

  it('sums signed upwind and downwind laps even when net displacement is near zero', () => {
    const samples = path([
      { bearing: 105, meters: 300, seconds: 60 },
      { bearing: 285, meters: 300, seconds: 60 },
    ])
    const result = run(samples, bounds(0, 120))
    expect(result.upwindProgressMeters.value).toBeCloseTo(300, 0)
    expect(result.downwindProgressMeters.value).toBeCloseTo(300, 0)
    // The shared transition sample is counted once: 600, not 0 (net) and not 1200 (double count).
    expect(result.totalProgressMeters.value).toBeCloseTo(600, 0)
  })

  it('projects a whole same-family run from endpoint to endpoint across tacks', () => {
    // Port and starboard upwind legs at ±45° of the wind: each contributes 100·cos 45°.
    const result = run(path([
      { bearing: 60, meters: 100, seconds: 60 },
      { bearing: 150, meters: 100, seconds: 60 },
    ]), bounds(0, 120))
    expect(result.upwindProgressMeters.value).toBeCloseTo(2 * 100 * Math.cos(radians(45)), 0)
  })

  it.each([
    // [COG, signed offset from the downwind axis 285°, projection factor]
    [205, 80, Math.cos(radians(80))],
    [195, 90, 0],
    [175, 110, Math.cos(radians(110))],
  ])('maps Reaching (COG %i°, %i° off the axis) into Downwind with a signed projection', (cog, _offset, factor) => {
    const result = run(path([{ bearing: cog, meters: 300, seconds: 150 }]), bounds(0, 150))
    expect(result.upwindProgressMeters.value).toBe(0)
    expect(result.downwindProgressMeters.value).toBeCloseTo(300 * factor, 1)
    expect(result.totalProgressMeters.value).toBeCloseTo(300 * factor, 1)
  })

  it('lets opposite-direction movement reduce progress (negative) and perpendicular add none', () => {
    const negative = run(path([{ bearing: 175, meters: 300, seconds: 150 }]), bounds(0, 150))
    expect(negative.downwindProgressMeters.value!).toBeLessThan(0)
    expect(negative.totalProgressMeters.status).toBe('comparable')
  })

  it('classifies with the existing 70°/120° sector limits', () => {
    // TWA exactly 70° is Reaching (→ Downwind family); 69° is Upwind. TWD 105°.
    const reaching = run(path([{ bearing: 35, meters: 200, seconds: 120 }]), bounds(0, 120))
    expect(reaching.upwindProgressMeters.value).toBe(0)
    expect(reaching.downwindProgressMeters.value!).toBeCloseTo(200 * Math.cos(radians(110)), 0)
    const upwind = run(path([{ bearing: 36, meters: 200, seconds: 120 }]), bounds(0, 120))
    expect(upwind.upwindProgressMeters.value).toBeCloseTo(200 * Math.cos(radians(69)), 0)
    expect(upwind.downwindProgressMeters.value).toBe(0)
  })

  it('stays circular across the 0°/360° boundary', () => {
    const a = run(path([{ bearing: 350, meters: 200, seconds: 120 }]), bounds(0, 120), manual(350))
    expect(a.upwindProgressMeters.value).toBeCloseTo(200, 0)
    const b = run(path([{ bearing: 355, meters: 200, seconds: 120 }]), bounds(0, 120), manual(10))
    expect(b.upwindProgressMeters.value).toBeCloseTo(200 * Math.cos(radians(15)), 0)
    const c = run(path([{ bearing: 185, meters: 200, seconds: 120 }]), bounds(0, 120), manual(5))
    expect(c.downwindProgressMeters.value).toBeCloseTo(200, 0)
    const d = run(path([{ bearing: 170, meters: 200, seconds: 120 }]), bounds(0, 120), manual(350))
    expect(d.downwindProgressMeters.value).toBeCloseTo(200, 0)
    // TWD outside [0, 360) normalises identically.
    const e = run(path([{ bearing: 350, meters: 200, seconds: 120 }]), bounds(0, 120), manual(-10))
    expect(e.upwindProgressMeters.value).toBeCloseTo(200, 0)
  })

  it('counts a short contributing run inside an eligible interval (no minimum run length)', () => {
    const result = run(path([
      { bearing: 285, meters: 300, seconds: 120 },
      { bearing: 105, meters: 20, seconds: 10 },
      { bearing: 285, meters: 300, seconds: 120 },
    ]), bounds(0, 250))
    expect(result.upwindProgressMeters.value).toBeCloseTo(20, 0)
    expect(result.downwindProgressMeters.value).toBeCloseTo(600, 0)
  })

  it('is independent of the Activity sample cadence', () => {
    const legs = (step: number): Leg[] => [
      { bearing: 105, meters: 250, seconds: 100, step },
      { bearing: 285, meters: 150, seconds: 100, step },
    ]
    const fast = run(path(legs(1)), bounds(0, 200)).totalProgressMeters.value!
    const slow = run(path(legs(10)), bounds(0, 200)).totalProgressMeters.value!
    const rapid = run(path(legs(0.1)), bounds(0, 200)).totalProgressMeters.value!
    expect(fast).toBeCloseTo(400, 0)
    expect(slow).toBeCloseTo(fast, 6)
    expect(rapid).toBeCloseTo(fast, 6)
  })

  it('keeps unrounded values', () => {
    const value = run(path([{ bearing: 100, meters: 123.456, seconds: 120 }]), bounds(0, 120)).totalProgressMeters.value!
    expect(value).not.toBe(Math.round(value))
    expect(value).toBeCloseTo(123.456 * Math.cos(radians(5)), 2)
  })
})

describe('analysed bounds', () => {
  it('uses only samples inside the bounds and never invents endpoints', () => {
    // Straight upwind at 2 m/s for 600 s; analyse 100–300 s only.
    const samples = path([{ bearing: 105, meters: 1_200, seconds: 600 }])
    const result = run(samples, bounds(100, 300))
    expect(result.upwindProgressMeters.value).toBeCloseTo(400, 0)
    expect(result.upwindProgressMeters.status).toBe('comparable')
    expect(result.evidence.firstSampleMs).toBe(origin + 100_000)
    expect(result.evidence.lastSampleMs).toBe(origin + 300_000)
    expect(result.evidence.samplesInBounds).toBe(21)
  })

  it('accepts a start/end shortfall of exactly 10 s and flags more as partial', () => {
    const track = path([{ bearing: 105, meters: 400, seconds: 200 }], 10)
    const near = run(track, bounds(0, 210))
    expect(near.evidence.startShortfallSeconds).toBe(10)
    expect(near.evidence.endShortfallSeconds).toBe(0)
    expect(near.totalProgressMeters.status).toBe('comparable')

    const trailing = path([{ bearing: 105, meters: 400, seconds: 200 }])
    expect(run(trailing, bounds(0, 210)).totalProgressMeters.status).toBe('comparable')
    const wide = run(trailing, bounds(0, 210.001))
    expect(wide.totalProgressMeters.status).toBe('partial')
    expect(wide.totalProgressMeters.value).toBeCloseTo(400, 0)
    expect(wide.evidence.endShortfallSeconds).toBeCloseTo(10.001, 6)

    const early = run(path([{ bearing: 105, meters: 400, seconds: 200 }], 10.5), bounds(0, 220))
    expect(early.evidence.startShortfallSeconds).toBeCloseTo(10.5, 6)
    expect(early.totalProgressMeters.status).toBe('partial')
  })

  it('reports no data (not zero) for a track entirely outside the bounds or empty', () => {
    const outside = run(path([{ bearing: 105, meters: 400, seconds: 200 }], 1_000), bounds(0, 300))
    expect(outside.totalProgressMeters).toEqual({ status: 'unavailable', value: null, reason: 'no-samples' })
    expect(outside.distanceMeters.status).toBe('unavailable')
    expect(run([], bounds(0, 300)).totalProgressMeters.reason).toBe('no-samples')
  })

  it('treats a single in-bounds sample as not comparable and not zero', () => {
    const result = run([sample(50, 0, 0)], bounds(0, 300))
    expect(result.evidence.samplesInBounds).toBe(1)
    expect(result.totalProgressMeters).toEqual({ status: 'unavailable', value: null, reason: 'no-supported-evidence' })
    expect(result.distanceMeters.value).toBeNull()
  })
})

describe('continuity: gaps, timestamps and missing evidence', () => {
  /** 120 s of northbound sailing, a gap, then 120 s more; TWD 0° so both runs are upwind. */
  function gapTrack(gapSeconds: number) {
    const before = Array.from({ length: 13 }, (_, i) => sample(i * 10, i * 10, 0, { cog: 0, dist: 10 }))
    const jump = 500
    const afterStart = 120 + gapSeconds
    const after = Array.from({ length: 13 }, (_, i) => sample(afterStart + i * 10, 120 + jump + i * 10, 0, { cog: 0, dist: i === 0 ? jump : 10 }))
    return { samples: [...before, ...after], end: afterStart + 120 }
  }

  it('keeps a gap of exactly 10 s continuous and comparable', () => {
    const { samples, end } = gapTrack(10)
    // 10 s cadence everywhere except the jump interval (also exactly 10 s): continuous.
    const result = run(samples, bounds(0, end), manual(0))
    expect(result.evidence.gapCount).toBe(0)
    expect(result.totalProgressMeters.status).toBe('comparable')
    // The 500 m jump is one ordinary supported interval here: 240 + 500.
    expect(result.totalProgressMeters.value).toBeCloseTo(240 + 500, 0)
  })

  it('splits at a gap longer than 10 s: no chord, partial, observed values only', () => {
    const { samples, end } = gapTrack(10.001)
    const result = run(samples, bounds(0, end), manual(0))
    expect(result.evidence.gapCount).toBe(1)
    expect(result.upwindProgressMeters.status).toBe('partial')
    // Two runs of 120 m; the 500 m jump across the gap is not bridged.
    expect(result.totalProgressMeters.value).toBeCloseTo(240, 0)
    expect(result.evidence.supportedSeconds).toBeCloseTo(240, 6)
    expect(result.evidence.coverageShare).toBeCloseTo(240 / (end), 3)
    // Existing Points of Sail progress spans the chord; the Fleet engine intentionally does not.
    const existing = calculateWindProgress(samples, bounds(0, end), manual(0), 'upwind', null)
    expect((existing as { progressMeters: number }).progressMeters).toBeCloseTo(740, 0)
  })

  it('reuses Summary for Distance and Avg SOG, which excludes the cross-gap increment', () => {
    const { samples, end } = gapTrack(30)
    const window = bounds(0, end)
    const summary = calculateSummaryMetrics(samples, window)
    const result = run(samples, window, manual(0))
    expect(result.distanceMeters.status).toBe('partial')
    expect(result.distanceMeters.value).toBe(summary.distanceMeters)
    expect(result.avgSogKnots.value).toBe(summary.avgSogKnots)
    expect(summary.distanceMeters).toBeCloseTo(240, 6)
  })

  it('matches Summary exactly for a continuous identical window', () => {
    const samples = path([{ bearing: 105, meters: 700, seconds: 200 }, { bearing: 285, meters: 300, seconds: 100 }])
    const window = bounds(0, 300)
    const summary = calculateSummaryMetrics(samples, window)
    const result = run(samples, window)
    expect(result.distanceMeters).toEqual({ status: 'comparable', value: summary.distanceMeters, reason: null })
    expect(result.avgSogKnots).toEqual({ status: 'comparable', value: summary.avgSogKnots, reason: null })
  })

  it('breaks support at unparseable and non-increasing timestamps', () => {
    const track = path([{ bearing: 105, meters: 400, seconds: 200 }])
    const broken = [...track]
    broken[10] = { ...broken[10], utc: 'not-a-date' }
    const invalid = run(broken, bounds(0, 200))
    expect(invalid.evidence.timestampBreakCount).toBeGreaterThan(0)
    expect(invalid.totalProgressMeters.status).toBe('partial')
    expect(invalid.distanceMeters).toEqual({ status: 'unavailable', value: null, reason: 'invalid-timestamps' })
    expect(invalid.avgSogKnots.status).toBe('unavailable')

    const duplicate = [...track]
    duplicate[10] = { ...duplicate[10], utc: duplicate[9].utc }
    const same = run(duplicate, bounds(0, 200))
    expect(same.evidence.timestampBreakCount).toBeGreaterThan(0)
    expect(same.totalProgressMeters.status).toBe('partial')

    const backwards = [...track]
    backwards[10] = { ...backwards[10], utc: at(40) }
    const reversed = run(backwards, bounds(0, 200))
    expect(reversed.evidence.timestampBreakCount).toBeGreaterThan(0)
    expect(reversed.totalProgressMeters.status).toBe('partial')
  })

  it('distinguishes valid stationary evidence (zero, observed) from missing evidence (a break)', () => {
    const moving = (seconds: number, north: number, extra: Partial<TrackSample> = {}) => sample(seconds, north, 0, { cog: 0, ...extra })
    // 0–60 s: 100 m north. 60–120 s: stationary. 120–180 s: 100 m north.
    const stationary = [
      ...Array.from({ length: 6 }, (_, i) => moving(i * 10, i * (100 / 6))),
      ...Array.from({ length: 6 }, (_, i) => moving(60 + i * 10, 100, { sog: 0.4, cog: null })),
      ...Array.from({ length: 7 }, (_, i) => moving(120 + i * 10, 100 + i * (100 / 6))),
    ]
    const still = run(stationary, bounds(0, 180), manual(0))
    expect(still.totalProgressMeters.status).toBe('comparable')
    expect(still.totalProgressMeters.value).toBeCloseTo(200, 0)
    expect(still.evidence.stationarySeconds).toBeCloseTo(60, 6)
    expect(still.evidence.movingSeconds).toBeCloseTo(120, 6)
    expect(still.evidence.coverageShare).toBeCloseTo(1, 9)

    // Same positions, but the middle minute lacks SOG: not stationary, not zero — a break.
    const missingSog = stationary.map((item, i) => (i >= 6 && i < 12 ? { ...item, sog: null } : item))
    const sogBroken = run(missingSog, bounds(0, 180), manual(0))
    expect(sogBroken.totalProgressMeters.status).toBe('partial')
    expect(sogBroken.evidence.missingEvidenceBreakCount).toBe(6)
    expect(sogBroken.evidence.stationarySeconds).toBe(0)
    expect(sogBroken.evidence.coverageShare).toBeCloseTo(120 / 180, 9)
  })

  it('treats a moving interval without COG as unsupported, and excludes its displacement', () => {
    const track = path([{ bearing: 105, meters: 300, seconds: 150 }]).map((item, i) => (
      i >= 5 && i < 10 ? { ...item, cog: null } : item
    ))
    const result = run(track, bounds(0, 150))
    expect(result.totalProgressMeters.status).toBe('partial')
    expect(result.evidence.missingEvidenceBreakCount).toBe(5)
    // 15 intervals total, 5 unsupported: 10/15 of 300 m is supported.
    expect(result.totalProgressMeters.value).toBeCloseTo(200, 0)
    // Distance does not depend on COG: still comparable.
    expect(result.distanceMeters.status).toBe('comparable')
  })

  it('breaks support at invalid positions', () => {
    const track = path([{ bearing: 105, meters: 300, seconds: 150 }])
    track[7] = { ...track[7], lat: Number.NaN }
    track[12] = { ...track[12], lon: 400 }
    const result = run(track, bounds(0, 150))
    expect(result.totalProgressMeters.status).toBe('partial')
    expect(result.evidence.missingEvidenceBreakCount).toBe(4)
  })

  it('evaluates Distance/Avg SOG evidence separately from progress evidence', () => {
    const track = path([{ bearing: 105, meters: 300, seconds: 150, sog: null }])
    const result = run(track, bounds(0, 150))
    expect(result.totalProgressMeters).toEqual({ status: 'unavailable', value: null, reason: 'no-supported-evidence' })
    expect(result.distanceMeters.status).toBe('comparable')
    expect(result.distanceMeters.value).toBeCloseTo(300, 6)
    expect(result.avgSogKnots.status).toBe('comparable')
  })

  describe('partial Avg SOG with missing distance evidence', () => {
    const twoIntervals = (second: number) => [
      sample(0, 0, 0, { dist: 0 }),
      sample(10, 100, 0, { dist: 100 }),
      sample(20, 200, 0, { dist: second }),
    ]
    const KNOTS_PER_MPS = 3_600 / 1_852
    // Short known-answer tracks: lower the configurable 120 s minimum for these cases only.
    const runShort = (samples: TrackSample[], window: { start: number, end: number }, twd: EffectiveTwd) =>
      calculateFleetAnalysis([input('a', samples)], window, twd, null, { minAnalysisSeconds: 10 }).activities[0]

    it('excludes an interval without dist from the time denominator (100 m in 10 s ≈ 19.44 kt)', () => {
      const result = runShort(twoIntervals(Number.NaN), bounds(0, 20), manual(0))
      expect(result.distanceMeters).toEqual({ status: 'partial', value: 100, reason: null })
      expect(result.avgSogKnots.status).toBe('partial')
      expect(result.avgSogKnots.value).toBeCloseTo(10 * KNOTS_PER_MPS, 6)
      expect(result.avgSogKnots.value).toBeCloseTo(19.44, 2)
      // Not Summary's 9.72 kt, which treats the missing interval as zero distance.
      expect(calculateSummaryMetrics(twoIntervals(Number.NaN), bounds(0, 20)).avgSogKnots).toBeCloseTo(9.72, 2)
    })

    it('counts valid zero-distance intervals in the denominator', () => {
      const result = runShort(twoIntervals(0), bounds(0, 20), manual(0))
      expect(result.evidence.missingDistanceCount).toBe(0)
      expect(result.avgSogKnots.status).toBe('comparable')
      expect(result.avgSogKnots.value).toBeCloseTo(9.72, 2)
      expect(result.avgSogKnots.value).toBe(calculateSummaryMetrics(twoIntervals(0), bounds(0, 20)).avgSogKnots)
    })

    it('mixes valid zero and missing distance: only the valid intervals form the denominator', () => {
      const track = [
        sample(0, 0, 0, { dist: 0 }),
        sample(10, 0, 0, { dist: 0 }),
        sample(20, 100, 0, { dist: Number.NaN }),
        sample(30, 200, 0, { dist: 100 }),
      ]
      const result = runShort(track, bounds(0, 30), manual(0))
      expect(result.avgSogKnots.status).toBe('partial')
      // 100 m over the two valid intervals (zero-distance 10 s + 100 m 10 s) = 20 s.
      expect(result.avgSogKnots.value).toBeCloseTo(100 * KNOTS_PER_MPS / 20, 6)
    })

    it('is unavailable, not zero, when distance is missing throughout', () => {
      const track = twoIntervals(Number.NaN).map((item) => ({ ...item, dist: Number.NaN }))
      const result = runShort(track, bounds(0, 20), manual(0))
      expect(result.distanceMeters).toEqual({ status: 'unavailable', value: null, reason: 'no-supported-evidence' })
      expect(result.avgSogKnots).toEqual({ status: 'unavailable', value: null, reason: 'no-supported-evidence' })
    })

    it('stays partial, so it is excluded from comparable evidence', () => {
      const result = runShort(twoIntervals(Number.NaN), bounds(0, 20), manual(0))
      expect(result.avgSogKnots.status).not.toBe('comparable')
      expect(result.distanceMeters.status).not.toBe('comparable')
    })
  })

  it('marks Distance partial when a continuous interval lacks a finite dist', () => {
    const track = path([{ bearing: 105, meters: 300, seconds: 150 }])
    track[4] = { ...track[4], dist: Number.NaN }
    const result = run(track, bounds(0, 150))
    expect(result.evidence.missingDistanceCount).toBe(1)
    expect(result.distanceMeters.status).toBe('partial')
    expect(result.totalProgressMeters.status).toBe('comparable')
  })
})

describe('shared wind', () => {
  const window = bounds(0, 370)
  const midpoint = origin + 185_000
  const track = path([{ bearing: 105, meters: 609, seconds: 370 }])

  it('keeps Distance and Avg SOG when wind is unavailable, with progress null', () => {
    const result = run(track, window, null)
    for (const reading of [result.upwindProgressMeters, result.downwindProgressMeters, result.totalProgressMeters]) {
      expect(reading).toEqual({ status: 'unavailable', value: null, reason: 'wind-unavailable' })
    }
    expect(result.distanceMeters.status).toBe('comparable')
    expect(result.avgSogKnots.status).toBe('comparable')
    const analysis = calculateFleetAnalysis([input('a', track)], window, null)
    expect(analysis.wind).toEqual({ status: 'unavailable', reason: 'no-wind' })
    expect(calculateFleetAnalysis([input('a', track)], window, manual(Number.NaN)).wind)
      .toEqual({ status: 'unavailable', reason: 'invalid-wind' })
  })

  it('accepts a modelled reference exactly 60 min from the analysed midpoint, rejects beyond', () => {
    const sixtyMinutes = 60 * 60_000
    for (const offset of [sixtyMinutes, -sixtyMinutes]) {
      const analysis = calculateFleetAnalysis([input('a', track)], window, modelled(105, midpoint + offset))
      expect(analysis.wind.status).toBe('available')
      expect(analysis.activities[0].totalProgressMeters.status).toBe('comparable')
    }
    for (const offset of [sixtyMinutes + 1, -sixtyMinutes - 1]) {
      const analysis = calculateFleetAnalysis([input('a', track)], window, modelled(105, midpoint + offset))
      expect(analysis.wind).toEqual({ status: 'unavailable', reason: 'wind-reference-age' })
      expect(analysis.activities[0].totalProgressMeters.reason).toBe('wind-unavailable')
      expect(analysis.activities[0].distanceMeters.status).toBe('comparable')
    }
    expect(evaluateFleetWind({ degrees: 105, source: 'modelled', sourceTimeUtc: 'not-a-date' }, window).status)
      .toBe('unavailable')
    expect(evaluateFleetWind({ degrees: 105, source: 'modelled' }, window).status).toBe('unavailable')
  })

  it('measures the modelled age against the actual analysed interval midpoint', () => {
    const shifted = bounds(3_600, 3_970)
    const sourceTime = origin + 3_785_000 + 60 * 60_000
    expect(evaluateFleetWind(modelled(105, sourceTime), shifted).status).toBe('available')
    expect(evaluateFleetWind(modelled(105, sourceTime + 1), shifted).status).toBe('unavailable')
  })

  it('applies a manual reference with no age limit and no sourceTime', () => {
    expect(evaluateFleetWind(manual(105), window).status).toBe('available')
    const farAway = calculateFleetAnalysis([input('a', track)], window, { degrees: 105, source: 'manual', sourceTimeUtc: '1999-01-01T00:00:00Z' })
    expect(farAway.wind.status).toBe('available')
  })

  it('uses one common reference for every Activity of a calculation', () => {
    const analysis = calculateFleetAnalysis([input('a', track), input('b', track)], window, manual(105))
    expect(analysis.activities[0].totalProgressMeters.value).toBe(analysis.activities[1].totalProgressMeters.value)
  })
})

describe('fleet rows and deltas', () => {
  const window = bounds(0, 200)
  const strong = path([{ bearing: 105, meters: 600, seconds: 200 }])
  const weak = path([{ bearing: 105, meters: 400, seconds: 200 }])
  const gappy = path([{ bearing: 105, meters: 500, seconds: 200 }]).filter((_, i) => i < 8 || i > 12)

  it('retains identity, order and entries with no data', () => {
    const analysis = calculateFleetAnalysis(
      [input('p', strong), input('loading', null), input('empty', []), input('c', weak)],
      window,
      manual(105),
      'p',
    )
    expect(analysis.activities.map((activity) => activity.activityId)).toEqual(['p', 'loading', 'empty', 'c'])
    expect(analysis.activities[1].totalProgressMeters).toEqual({ status: 'unavailable', value: null, reason: 'no-samples' })
    expect(analysis.activities[2].evidence.samplesInBounds).toBe(0)
    expect(analysis.deltas).toEqual([
      { status: 'reference' },
      { status: 'unavailable', reason: 'row-not-comparable' },
      { status: 'unavailable', reason: 'row-not-comparable' },
      { status: 'comparable', meters: expect.any(Number) },
    ])
    const delta = analysis.deltas[3]
    expect(delta.status === 'comparable' && delta.meters).toBeCloseTo(-200, 0)
  })

  it('derives row minus P Total Progress; positive means more accumulated progress', () => {
    const analysis = calculateFleetAnalysis([input('p', weak), input('c', strong)], window, manual(105), 'p')
    const delta = analysis.deltas[1]
    expect(delta.status === 'comparable' && delta.meters).toBeCloseTo(200, 0)
  })

  it('gives no delta from a partial row or when P is not comparable', () => {
    const rowPartial = calculateFleetAnalysis([input('p', strong), input('g', gappy)], window, manual(105), 'p')
    expect(rowPartial.activities[1].totalProgressMeters.status).toBe('partial')
    expect(rowPartial.deltas[1]).toEqual({ status: 'unavailable', reason: 'row-not-comparable' })

    const primaryPartial = calculateFleetAnalysis([input('p', gappy), input('c', strong)], window, manual(105), 'p')
    expect(primaryPartial.deltas[0]).toEqual({ status: 'reference' })
    expect(primaryPartial.deltas[1]).toEqual({ status: 'unavailable', reason: 'reference-not-comparable' })

    const primaryMissing = calculateFleetAnalysis([input('p', null), input('c', strong)], window, manual(105), 'p')
    expect(primaryMissing.deltas[1]).toEqual({ status: 'unavailable', reason: 'reference-not-comparable' })

    const noPrimary = calculateFleetAnalysis([input('c', strong)], window, manual(105), null)
    expect(noPrimary.deltas[0]).toEqual({ status: 'unavailable', reason: 'no-reference' })
  })

  it('gives no delta without wind, even with otherwise comparable Activities', () => {
    const analysis = calculateFleetAnalysis([input('p', strong), input('c', weak)], window, null, 'p')
    expect(analysis.deltas[1]).toEqual({ status: 'unavailable', reason: 'reference-not-comparable' })
  })

  it('derives deltas from reusable per-Activity results and never ranks', () => {
    const analysis = calculateFleetAnalysis([input('a', strong), input('b', weak)], window, manual(105))
    const [first, second] = analysis.activities
    const switched = deriveFleetProgressDeltas(analysis.activities, 'b')
    expect(switched[0].status === 'comparable' && switched[0].meters).toBeCloseTo(200, 0)
    expect(switched[1]).toEqual({ status: 'reference' })
    // Results are unchanged by the choice of P (identity-stable inputs can be memoised).
    expect(analysis.activities[0]).toBe(first)
    expect(analysis.activities[1]).toBe(second)
    for (const activity of analysis.activities) {
      expect(Object.keys(activity).some((key) => /rank/i.test(key))).toBe(false)
    }
    expect(analysis.activities.map((activity) => activity.activityId)).toEqual(['a', 'b'])
  })

  it('computes each Activity independently of the others', () => {
    const lone = calculateFleetActivity(input('x', weak), window, evaluateFleetWind(manual(105), window))
    const together = calculateFleetAnalysis([input('p', strong), input('x', weak)], window, manual(105), 'p')
    expect(together.activities[1]).toEqual({ ...lone })
  })

  it('handles Activities with different cadences in one analysis', () => {
    const analysis = calculateFleetAnalysis([
      input('slow', path([{ bearing: 105, meters: 600, seconds: 200, step: 10 }])),
      input('fast', path([{ bearing: 105, meters: 600, seconds: 200, step: 0.5 }])),
    ], window, manual(105))
    const [slow, fast] = analysis.activities as [FleetActivityResult, FleetActivityResult]
    expect(slow.totalProgressMeters.value).toBeCloseTo(fast.totalProgressMeters.value!, 6)
    expect(slow.totalProgressMeters.status).toBe('comparable')
    expect(fast.totalProgressMeters.status).toBe('comparable')
  })
})
