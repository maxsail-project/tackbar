import type { AnalysisWindowRange } from './analysisWindow'
import type { InferredSessionStart, SessionTimerActivity } from './sessionStarts'

/** VKX `RACE_END` timer observation type (#220 D3, D7). */
export const RACE_END_EVENT_TYPE = 4

export interface SessionRaceSettings {
  /** Pre-start margin before the inferred Session Start (#220 D2). */
  preStartMarginSeconds: number
}

export const SESSION_RACE_SETTINGS: Readonly<SessionRaceSettings> = {
  preStartMarginSeconds: 300,
}

/** Ephemeral Viewer race shortcut; not a persisted or official Race (#220 D5). */
export interface InferredSessionRace {
  /** `R<n>`, reusing the number of its Session Start `S<n>` (#220 D8). */
  label: string
  startTime: number
  endTime: number
  /** Requested Analysis Window `[start − margin, end]`, before clamping. */
  window: AnalysisWindowRange
}

function raceEndTimes(activities: SessionTimerActivity[]): number[] {
  return activities.flatMap((activity) => activity.race_timer_events
    .filter((event) => event.event_type === RACE_END_EVENT_TYPE)
    .map((event) => Date.parse(event.timestamp))
    .filter(Number.isFinite))
}

/**
 * Anchor each Session Start `Sn` on its race end. A course Start with a course `end_utc` ends
 * there (#242 D10); otherwise the latest valid `RACE_END` of any visible Activity strictly
 * after `Sn` and before `Sn+1` (no upper bound for the last Start). A Start without such an
 * end yields no race (#220 D3).
 */
export function inferSessionRaces(
  starts: (InferredSessionStart & { courseEndTime?: number | null })[],
  activities: SessionTimerActivity[],
  settings: Partial<SessionRaceSettings> = {},
): InferredSessionRace[] {
  const { preStartMarginSeconds } = { ...SESSION_RACE_SETTINGS, ...settings }
  const ends = raceEndTimes(activities)
  const orderedStarts = [...starts].sort((a, b) => a.time - b.time)
  return orderedStarts.flatMap((start, index) => {
    const nextStartTime = orderedStarts[index + 1]?.time ?? Number.POSITIVE_INFINITY
    const candidates = ends.filter((time) => time > start.time && time < nextStartTime)
    const endTime = start.courseEndTime ?? (candidates.length === 0 ? null : Math.max(...candidates))
    if (endTime === null) return []
    return [{
      label: start.label.replace(/^S/, 'R'),
      startTime: start.time,
      endTime,
      window: { start: start.time - preStartMarginSeconds * 1_000, end: endTime },
    }]
  })
}

export type RaceEndSource = 'timer' | 'course' | 'next-start-minus-ten' | 'next-start' | 'available-range'

/** Start-based analytical context (#39/#303); an upper bound is never an asserted finish. */
export interface SessionRaceContext {
  label: string
  startTime: number
  endTime: number | null
  endSource: RaceEndSource
  provisional: boolean
  window: AnalysisWindowRange | null
}

export function recordedRaceContext(race: InferredSessionRace, endSource: 'timer' | 'course' = 'timer'): SessionRaceContext {
  return { ...race, endSource, provisional: false }
}

/** Reuse the existing recorded/Admin pairing; add only the approved missing-end fallback. */
export function buildSessionRaceContexts(
  starts: readonly { label: string, time: number, courseEndTime?: number | null }[],
  recordedRaces: readonly InferredSessionRace[],
  availableRange: AnalysisWindowRange | null,
): SessionRaceContext[] {
  const ordered = [...starts].sort((a, b) => a.time - b.time)
  return ordered.map((start, index) => {
    const recorded = recordedRaces.find((race) => race.startTime === start.time)
    if (recorded) return recordedRaceContext(recorded, start.courseEndTime != null ? 'course' : 'timer')
    const next = ordered[index + 1]
    const longInterval = next !== undefined && next.time - start.time > 600_000
    const endTime = next === undefined ? availableRange?.end ?? null
      : next.time - (longInterval ? 600_000 : 0)
    return {
      label: start.label.replace(/^S/, 'R'), startTime: start.time, endTime,
      endSource: next === undefined ? 'available-range' : longInterval ? 'next-start-minus-ten' : 'next-start',
      provisional: true,
      window: endTime === null ? null : {
        start: start.time - SESSION_RACE_SETTINGS.preStartMarginSeconds * 1_000, end: endTime,
      },
    }
  })
}

export function raceContextIdentity(race: SessionRaceContext) {
  return `${race.label}:${race.startTime}:${race.endTime}:${race.endSource}`
}

export function raceEndDescription(race: SessionRaceContext) {
  switch (race.endSource) {
    case 'timer': return 'recorded timer end is approximate, not a verified finish'
    case 'course': return 'Admin Race End, not a verified finish'
    case 'next-start-minus-ten': return 'provisional end at next Start minus 10 minutes, finish unknown'
    case 'next-start': return 'provisional end at next Start, finish unknown'
    case 'available-range': return 'provisional end at available P/C range end, finish unknown'
  }
}
