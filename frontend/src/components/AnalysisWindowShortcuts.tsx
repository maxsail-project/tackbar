import { useEffect, useState } from 'react'
import { commitSessionTimelineWindow, type AnalysisWindowRange } from '../utils/analysisWindow'
import type { InferredSessionRace } from '../utils/sessionRaces'
import { buildStartIntervals, type StartInterval } from '../utils/startIntervals'
import { formatWindSegmentKind, type WindSegment } from '../utils/windSegments'

interface ShortcutBounds {
  /** Source identity, independent of clipping and presentation numbering. */
  id: string
  label: string
  window: AnalysisWindowRange
}

export type AnalysisWindowShortcut = ShortcutBounds & (
  | { kind: 'start', start: StartInterval }
  | { kind: 'race', race: InferredSessionRace }
  | { kind: 'windSegment', segment: WindSegment }
)

export function resolveAnalysisWindowRaceOptions(
  races: InferredSessionRace[],
  availableRange: AnalysisWindowRange | null,
) {
  if (availableRange === null) return []
  return races.flatMap((race) => {
    const committed = commitSessionTimelineWindow(race.window, availableRange, availableRange.start)
    return committed === null ? [] : [{ race, window: committed.analysisWindow }]
  })
}

/** Full-range evidence only: neither the actual window nor panel/list filters are inputs. */
export function buildAnalysisWindowShortcuts(
  starts: readonly { label: string, time: number }[],
  races: InferredSessionRace[],
  segments: WindSegment[],
  availableRange: AnalysisWindowRange | null,
  primaryId: string,
): AnalysisWindowShortcut[] {
  const raceOptions = resolveAnalysisWindowRaceOptions(races, availableRange)
  const options: AnalysisWindowShortcut[] = buildStartIntervals(starts, availableRange).map((start) => ({
    kind: 'start', id: `start:${start.label}:${start.time}`, label: start.label,
    window: { start: start.start, end: start.end }, start,
  }))
  for (const { race, window } of raceOptions) {
    options.push({
      kind: 'race', id: `race:${race.label}:${race.startTime}:${race.endTime}`,
      label: race.label, window, race,
    })
  }
  // Source segments already cover the available range; never re-detect or contextualize here.
  if (raceOptions.length === 0 && availableRange !== null) {
    const chronological = [...segments].sort((a, b) => a.start - b.start || a.end - b.end)
    chronological.forEach((segment, index) => {
      const committed = commitSessionTimelineWindow(segment, availableRange, availableRange.start)
      if (committed === null) return
      options.push({
        kind: 'windSegment',
        id: `windSegment:${primaryId}:${segment.kind}:${segment.start}:${segment.end}`,
        label: `WS${index + 1} - ${formatWindSegmentKind(segment.kind)}`,
        window: committed.analysisWindow, segment,
      })
    })
  }
  const time = (option: AnalysisWindowShortcut) => option.kind === 'start' ? option.start.time
    : option.kind === 'race' ? option.race.startTime : option.segment.start
  return options.sort((a, b) => time(a) - time(b)
    || Number(b.kind === 'start') - Number(a.kind === 'start'))
}

export function sameAnalysisWindow(first: AnalysisWindowRange | null, second: AnalysisWindowRange | null) {
  return first !== null && second !== null && first.start === second.start && first.end === second.end
}

/** One explicit navigation choice, shared by header and panel actions; never inferred by brushing. */
export function useAnalysisWindowShortcut(
  options: AnalysisWindowShortcut[],
  analysisWindow: AnalysisWindowRange | null,
  coveragePending = false,
) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = options.find((option) => option.id === selectedId
    && sameAnalysisWindow(option.window, analysisWindow)) ?? null
  useEffect(() => {
    if (!coveragePending && selectedId !== null && selected === null) setSelectedId(null)
  }, [coveragePending, selectedId, selected])
  return { selected, select: (option: AnalysisWindowShortcut | null) => setSelectedId(option?.id ?? null) }
}

export function AnalysisWindowShortcutSelect({
  options, selected, isFullRange, onSelect, onSelectAll,
}: {
  options: AnalysisWindowShortcut[]
  selected: AnalysisWindowShortcut | null
  isFullRange: boolean
  onSelect: (option: AnalysisWindowShortcut) => void
  onSelectAll: () => void
}) {
  if (options.length === 0) return null
  return <select className="playback-speed-select analysis-window__shortcut"
    aria-label="Analysis window shortcut"
    value={selected?.label ?? (isFullRange ? 'all' : 'custom')}
    onChange={(event) => {
      if (event.target.value === 'all') onSelectAll()
      else {
        const option = options.find((candidate) => candidate.label === event.target.value)
        if (option) onSelect(option)
      }
    }}>
    <option value="all">All</option>
    {!isFullRange && selected === null && <option value="custom" disabled>Custom</option>}
    {options.map((option) => <option key={option.id} value={option.label}
      aria-label={option.kind === 'start' ? `${option.label} Start`
        : option.kind === 'race' ? `${option.label} Race`
          : `${option.label.replace(' - ', ', ')} Wind Segment`}>
      {option.label}
    </option>)}
  </select>
}
