import type { AnalysisWindowRange } from './analysisWindow'
import { START_AFTER_MS, START_BEFORE_MS } from './startIntervals'

export interface StartTimelineTick {
  offsetMs: number
  time: number
  positionPercent: number
  label: string
}

const periods = [
  { from: -START_BEFORE_MS, to: -120_000, every: 60_000 },
  { from: -120_000, to: -60_000, every: 30_000 },
  { from: -60_000, to: 0, every: 15_000 },
  { from: 0, to: START_AFTER_MS, every: 30_000 },
] as const

function relativeLabel(offsetMs: number) {
  if (offsetMs === 0) return 'Gun'
  const seconds = Math.abs(offsetMs) / 1_000
  const minutes = Math.floor(seconds / 60)
  const remainder = seconds % 60
  return `${offsetMs < 0 ? '−' : '+'}${minutes > 0 ? `${minutes}m` : ''}${remainder > 0 ? `${remainder}s` : ''}`
}

/** D8: fixed offsets from the original gun, clipped to the current UTC window. */
export function buildStartTimelineTicks(gunTime: number, window: AnalysisWindowRange): StartTimelineTick[] {
  const duration = window.end - window.start
  if (!Number.isFinite(gunTime) || duration <= 0) return []
  const offsets = new Set<number>()
  for (const { from, to, every } of periods) {
    for (let offset = from; offset <= to; offset += every) offsets.add(offset)
  }
  return [...offsets].sort((a, b) => a - b).flatMap((offsetMs) => {
    const time = gunTime + offsetMs
    return time >= window.start && time <= window.end
      ? [{ offsetMs, time, positionPercent: (time - window.start) / duration * 100, label: relativeLabel(offsetMs) }]
      : []
  })
}

/** Keep the ticks; suppress only labels that would collide at the measured timeline width. */
export function startTimelineLabelOffsets(ticks: readonly StartTimelineTick[], widthPx: number): Set<number> {
  if (widthPx <= 0) return new Set()
  const placed: { left: number, right: number }[] = []
  const labels = new Set<number>()
  const priority = [...ticks].sort((a, b) => {
    const rank = (tick: StartTimelineTick) => tick.offsetMs === 0 ? 0 : tick.offsetMs % 60_000 === 0 ? 1 : 2
    return rank(a) - rank(b) || Math.abs(a.offsetMs) - Math.abs(b.offsetMs)
  })
  for (const tick of priority) {
    const x = tick.positionPercent / 100 * widthPx
    const labelWidth = tick.label.length * 6 + 4
    const left = Math.max(0, Math.min(x - labelWidth / 2, widthPx - labelWidth))
    const right = left + labelWidth
    if (placed.some((label) => left < label.right + 4 && right + 4 > label.left)) continue
    placed.push({ left, right })
    labels.add(tick.offsetMs)
  }
  return labels
}
