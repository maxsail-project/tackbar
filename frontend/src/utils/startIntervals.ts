import { ANALYSIS_WINDOW_STEP_MS, type AnalysisWindowRange } from './analysisWindow'

/** Fixed Start context approved in #280 and reused by #284.1. */
export const START_BEFORE_MS = 5 * 60_000
export const START_AFTER_MS = 2 * 60_000

export interface StartInterval {
  label: string
  time: number
  start: number
  end: number
  clipped: boolean
}

/** D12: a clipped Start must support the shared minimum Analysis Window duration. */
export function buildStartIntervals(
  starts: readonly { label: string, time: number }[],
  availableRange: AnalysisWindowRange | null,
): StartInterval[] {
  if (availableRange === null) return []
  return starts.flatMap(({ label, time }) => {
    const from = time - START_BEFORE_MS
    const to = time + START_AFTER_MS
    const start = Math.max(from, availableRange.start)
    const end = Math.min(to, availableRange.end)
    return end - start >= ANALYSIS_WINDOW_STEP_MS
      ? [{ label, time, start, end, clipped: start > from || end < to }]
      : []
  })
}

export function windowWithinStart(window: AnalysisWindowRange | null, interval: StartInterval) {
  return window !== null && window.start >= interval.start && window.end <= interval.end
}
