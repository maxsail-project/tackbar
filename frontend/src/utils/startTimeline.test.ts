import { describe, expect, it } from 'vitest'
import { buildStartTimelineTicks, startTimelineLabelOffsets } from './startTimeline'

const gun = 1_000_000

describe('Start-relative timeline graduation (#284.2 D8)', () => {
  it('builds the complete deduplicated sequence at proportional UTC positions', () => {
    const ticks = buildStartTimelineTicks(gun, { start: gun - 300_000, end: gun + 120_000 })
    expect(ticks.map((tick) => tick.label)).toEqual([
      '−5m', '−4m', '−3m', '−2m', '−1m30s', '−1m', '−45s', '−30s', '−15s', 'Gun', '+30s', '+1m', '+1m30s', '+2m',
    ])
    expect(ticks.map((tick) => tick.offsetMs)).toEqual([
      -300_000, -240_000, -180_000, -120_000, -90_000, -60_000, -45_000, -30_000, -15_000, 0, 30_000, 60_000, 90_000, 120_000,
    ])
    expect(ticks[0].positionPercent).toBe(0)
    expect(ticks[9].positionPercent).toBeCloseTo(300 / 420 * 100)
    expect(ticks[13].positionPercent).toBe(100)
    expect(ticks[8].positionPercent - ticks[7].positionPercent).toBeCloseTo((15 / 420) * 100)
  })

  it('clips ticks without changing the original gun reference, including a subwindow without Gun', () => {
    expect(buildStartTimelineTicks(gun, { start: gun - 75_000, end: gun + 45_000 }).map((tick) => tick.label))
      .toEqual(['−1m', '−45s', '−30s', '−15s', 'Gun', '+30s'])
    const withoutGun = buildStartTimelineTicks(gun, { start: gun - 50_000, end: gun - 20_000 })
    expect(withoutGun.map((tick) => tick.label)).toEqual(['−45s', '−30s'])
    expect(withoutGun[0].positionPercent).toBeCloseTo(50 / 3)
    expect(withoutGun[1].positionPercent).toBeCloseTo(200 / 3)
    expect(buildStartTimelineTicks(gun, { start: gun + 35_000, end: gun + 95_000 }).map((tick) => tick.label))
      .toEqual(['+1m', '+1m30s'])
  })

  it('retains all marks while suppressing colliding labels at phone width', () => {
    const ticks = buildStartTimelineTicks(gun, { start: gun - 300_000, end: gun + 120_000 })
    const phone = startTimelineLabelOffsets(ticks, 260)
    const wide = startTimelineLabelOffsets(ticks, 900)
    expect(phone.has(0)).toBe(true)
    expect(phone.size).toBeLessThan(ticks.length)
    expect(wide.size).toBe(ticks.length)
    const narrow = buildStartTimelineTicks(gun, { start: gun - 50_000, end: gun - 20_000 })
    expect(startTimelineLabelOffsets(narrow, 260).size).toBe(narrow.length)
  })
})
