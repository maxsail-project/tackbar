import { describe, expect, it } from 'vitest'
import { buildStartIntervals, START_AFTER_MS, START_BEFORE_MS, windowWithinStart } from './startIntervals'

describe('Start context intervals (#284.1)', () => {
  const starts = [{ label: 'S1', time: 1_000_000 }, { label: 'S2', time: 1_300_000 }]

  it('uses the fixed interval, original gun and clipping', () => {
    expect([START_BEFORE_MS, START_AFTER_MS]).toEqual([300_000, 120_000])
    expect(buildStartIntervals(starts, { start: 850_000, end: 1_100_000 })).toEqual([
      { label: 'S1', time: 1_000_000, start: 850_000, end: 1_100_000, clipped: true },
      { label: 'S2', time: 1_300_000, start: 1_000_000, end: 1_100_000, clipped: true },
    ])
    expect(buildStartIntervals(starts, { start: 1_120_000, end: 1_180_000 })).toEqual([
      { label: 'S2', time: 1_300_000, start: 1_120_000, end: 1_180_000, clipped: true },
    ])
    expect(buildStartIntervals(starts, null)).toEqual([])
  })

  it('requires at least the shared one-second minimum after clipping without expanding bounds (D12)', () => {
    const firstStart = [starts[0]]
    expect(buildStartIntervals(firstStart, { start: 1_119_000, end: 1_119_999 })).toEqual([])
    expect(buildStartIntervals(firstStart, { start: 1_119_000, end: 1_120_000 })).toEqual([
      { label: 'S1', time: 1_000_000, start: 1_119_000, end: 1_120_000, clipped: true },
    ])
    expect(buildStartIntervals(firstStart, { start: 1_118_999, end: 1_120_000 })).toEqual([
      { label: 'S1', time: 1_000_000, start: 1_118_999, end: 1_120_000, clipped: true },
    ])
  })

  it('retains a brush inside the selected interval even when it excludes the gun', () => {
    const [s1] = buildStartIntervals(starts, { start: 600_000, end: 1_500_000 })
    expect(windowWithinStart({ start: 700_000, end: 800_000 }, s1)).toBe(true)
    expect(windowWithinStart({ start: 700_000, end: 1_120_000 }, s1)).toBe(true)
    expect(windowWithinStart({ start: 700_000, end: 1_120_001 }, s1)).toBe(false)
  })
})
