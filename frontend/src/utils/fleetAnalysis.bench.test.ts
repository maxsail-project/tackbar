/// <reference types="node" />
import os from 'node:os'
import { describe, expect, it } from 'vitest'
import type { TrackSample } from '../types/track'
import { calculateFleetAnalysis, type FleetActivityInput } from './fleetAnalysis'

const origin = Date.parse('2026-10-25T12:00:00Z')
const HZ = 10
const MINUTES = 45
const SAMPLE_COUNT = MINUTES * 60 * HZ + 1

/** Zig-zag upwind/downwind synthetic track: alternating 60 s legs, 10 Hz, 5 kt, no gaps. */
function syntheticTrack(offsetMeters: number): TrackSample[] {
  const samples: TrackSample[] = new Array(SAMPLE_COUNT)
  const stepMeters = 5 * 0.514444 / HZ
  let north = 0
  let east = offsetMeters
  for (let index = 0; index < SAMPLE_COUNT; index += 1) {
    const leg = Math.floor(index / (60 * HZ))
    const cog = [60, 150, 240, 330][leg % 4]
    samples[index] = {
      utc: new Date(origin + index * (1_000 / HZ)).toISOString(),
      lat: 40 + north / 111_320,
      lon: 1 + east / (111_320 * Math.cos(40 * Math.PI / 180)),
      dist: stepMeters, sog: 5, cog, hdg: null, heel: null, trim: null,
    }
    north += Math.cos(cog * Math.PI / 180) * stepMeters
    east += Math.sin(cog * Math.PI / 180) * stepMeters
  }
  return samples
}

function medianMilliseconds(action: () => void) {
  action()
  const durations = Array.from({ length: 5 }, () => {
    const start = performance.now()
    action()
    return performance.now() - start
  })
  return durations.sort((a, b) => a - b)[2]
}

/** Run with `FLEET_BENCH=1 npx vitest run src/utils/fleetAnalysis.bench.test.ts` (no timing assertion). */
describe.skipIf(process.env.FLEET_BENCH !== '1')('fleet analysis benchmark', () => {
  it('5 Activities × 45 min at 10 Hz', () => {
    const activities: FleetActivityInput[] = [0, 50, 100, 150, 200].map((offset, index) => ({
      activity_id: `a${index}`, samples: syntheticTrack(offset),
    }))
    const bounds = { start: origin, end: origin + (SAMPLE_COUNT - 1) * (1_000 / HZ) }
    const twd = { degrees: 105, source: 'manual' as const }
    let analysis = calculateFleetAnalysis(activities, bounds, twd, 'a0')
    const median = medianMilliseconds(() => { analysis = calculateFleetAnalysis(activities, bounds, twd, 'a0') })
    const total = activities.reduce((sum, activity) => sum + activity.samples!.length, 0)
    console.info(
      `fleet analysis: ${total} samples, median ${median.toFixed(1)} ms (5 runs), `
      + `${os.cpus()[0]?.model.trim()} × ${os.cpus().length}, node ${process.version}, ${process.platform}`,
    )
    expect(analysis.status).toBe('ready')
    expect(analysis.activities.every((activity) => activity.totalProgressMeters.status === 'comparable')).toBe(true)
  })
})
