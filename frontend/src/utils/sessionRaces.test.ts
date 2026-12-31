import { describe, expect, it } from 'vitest'
import { buildSessionRaceContexts, inferSessionRaces, SESSION_RACE_SETTINGS } from './sessionRaces'
import {
  MINUTE_MS,
  PAIRED_RACE_ACTIVITIES,
  raceFixtureTime,
  raceTimerActivity,
} from './sessionRaceTestFixtures'
import { inferSessionStarts, type SessionTimerActivity } from './sessionStarts'

/** `[label, window start, window end]` in fixture minutes. */
function races(activities: SessionTimerActivity[], settings?: Parameters<typeof inferSessionRaces>[2]) {
  return inferSessionRaces(inferSessionStarts(activities), activities, settings).map(({ label, window }) => [
    label,
    (window.start - raceFixtureTime(0)) / MINUTE_MS,
    (window.end - raceFixtureTime(0)) / MINUTE_MS,
  ])
}

describe('Session race shortcuts (#220)', () => {
  it('pairs each Start with the latest RACE_END of any visible Activity before the next Start', () => {
    expect(SESSION_RACE_SETTINGS.preStartMarginSeconds).toBe(300)
    expect(races(PAIRED_RACE_ACTIVITIES)).toEqual([['R1', -5, 41], ['R2', 50, 82]])
    const [first] = inferSessionRaces(inferSessionStarts(PAIRED_RACE_ACTIVITIES), PAIRED_RACE_ACTIVITIES)
    expect([first.startTime, first.endTime]).toEqual([raceFixtureTime(0), raceFixtureTime(41)])
  })

  it('never makes a race from countdowns without RACE_START or from ends before the first Start', () => {
    expect(races([raceTimerActivity('a', [[-10, 1], [-8, 2], [-6, 0], [-4, 4], [-2, 1]])])).toEqual([])
    expect(races([raceTimerActivity('a', [[-10, 1], [-7, 4], [-5, 1], [0, 3], [30, 4]])])).toEqual([['R1', -5, 30]])
  })

  it('gives no race to a Start without RACE_END and keeps the Start number', () => {
    expect(races([
      raceTimerActivity('a', [[0, 3], [30, 3], [50, 4]]),
      raceTimerActivity('b', [[0, 3], [30, 3]]),
    ])).toEqual([['R2', 25, 50]])
  })

  it('ignores an end after the next Start or exactly at a Start for the earlier race', () => {
    expect(races([raceTimerActivity('a', [[0, 3], [10, 4], [30, 3], [35, 4]]), raceTimerActivity('b', [[0, 3], [30, 3], [31, 4]])]))
      .toEqual([['R1', -5, 10], ['R2', 25, 35]])
    expect(races([raceTimerActivity('a', [[0, 3], [0, 4], [30, 4], [30, 3]])])).toEqual([])
  })

  it('takes the latest end without an upper bound for the last Start', () => {
    expect(races([raceTimerActivity('a', [[0, 3], [20, 4], [400, 4]]), raceTimerActivity('b', [[0, 3], [21, 4]])]))
      .toEqual([['R1', -5, 400]])
  })

  it('uses the code-configurable pre-start margin and skips invalid end timestamps', () => {
    expect(races(PAIRED_RACE_ACTIVITIES, { preStartMarginSeconds: 60 })).toEqual([['R1', -1, 41], ['R2', 54, 82]])
    const invalidEnd = raceTimerActivity('a', [[0, 3], [20, 4]])
    invalidEnd.race_timer_events.push({ timestamp: 'invalid', event_type: 4 })
    expect(races([invalidEnd])).toEqual([['R1', -5, 20]])
  })

  it('leaves Session Start inference unchanged when RACE_END observations are present', () => {
    const withoutEnds = PAIRED_RACE_ACTIVITIES.map((activity) => ({
      ...activity,
      race_timer_events: activity.race_timer_events.filter((event) => event.event_type !== 4),
    }))
    expect(inferSessionStarts(PAIRED_RACE_ACTIVITIES)).toEqual(inferSessionStarts(withoutEnds))
    expect(inferSessionStarts(PAIRED_RACE_ACTIVITIES).map(({ label, time }) => [label, time]))
      .toEqual([['S1', raceFixtureTime(0)], ['S2', raceFixtureTime(55)]])
    expect(inferSessionRaces([], PAIRED_RACE_ACTIVITIES)).toEqual([])
  })
})

describe('Start-based Race contexts (#39/#303 latest decision)', () => {
  const available = { start: 0, end: 5_000_000 }
  const start = (time: number, label = 'S1') => ({ time, label, activityIds: [] })

  it.each([599_000, 600_000, 601_000, 1_800_000])('uses the approved missing-end bound with next Start at %i ms', (next) => {
    const contexts = buildSessionRaceContexts([start(0), start(next, 'S2')], [], available)
    expect(contexts).toHaveLength(2)
    expect(contexts[0]).toMatchObject({
      label: 'R1', startTime: 0, endTime: next > 600_000 ? next - 600_000 : next,
      provisional: true, endSource: next > 600_000 ? 'next-start-minus-ten' : 'next-start',
    })
    expect(contexts[1]).toMatchObject({ label: 'R2', endTime: available.end, endSource: 'available-range', provisional: true })
  })

  it('gives an eligible short recorded or Admin end precedence over provisional bounds', () => {
    for (const courseEndTime of [undefined, 500]) {
      const starts = [{ ...start(0), courseEndTime }, start(1_800_000, 'S2')]
      const activities = [{ activity_id: 'p', race_timer_events: [{ event_type: 4, timestamp: new Date(1_000).toISOString() }] }]
      const contexts = buildSessionRaceContexts(starts, inferSessionRaces(starts, activities), available)
      expect(contexts[0]).toMatchObject({ endTime: courseEndTime ?? 1_000,
        endSource: courseEndTime === undefined ? 'timer' : 'course', provisional: false })
    }
  })

  it('retains the last Start identity without inventing evidence or an end when range is unknown', () => {
    expect(buildSessionRaceContexts([start(10_000)], [], null)[0])
      .toMatchObject({ label: 'R1', endTime: null, window: null, provisional: true })
    expect(buildSessionRaceContexts([start(10_000)], [], { start: 0, end: 5_000 })[0])
      .toMatchObject({ label: 'R1', startTime: 10_000, endTime: 5_000 })
  })

  it('preserves the five-minute pre-start margin and permits overlapping navigation windows', () => {
    const [first, second] = buildSessionRaceContexts([start(0), start(600_000, 'S2')], [], available)
    expect(first.window).toEqual({ start: -300_000, end: 600_000 })
    expect(second.window!.start).toBe(300_000)
    expect(second.window!.start).toBeLessThan(first.window!.end)
  })
})
