import { useEffect, useState } from 'react'
import { commitSessionTimelineWindow, type AnalysisWindowRange } from '../utils/analysisWindow'
import { raceContextIdentity, raceEndDescription, type SessionRaceContext } from '../utils/sessionRaces'
import {
  approximateSegmentMinutes, compactWindSegmentKind, contextualSegmentDescription,
  isContextualWindSegment, type ContextualWindSegment,
} from '../utils/contextualWindSegments'
import { buildStartIntervals, type StartInterval } from '../utils/startIntervals'
import { formatWindSegmentKind, type WindSegment } from '../utils/windSegments'

interface ShortcutBounds {
  /** Source identity, independent of clipping and presentation numbering. */
  id: string
  label: string
  /** Stable native option value; compact display text can include approximate minutes. */
  value: string
  accessibleLabel: string
  window: AnalysisWindowRange
}

export type AnalysisWindowShortcut = ShortcutBounds & (
  | { kind: 'start', start: StartInterval }
  | { kind: 'race', race: SessionRaceContext }
  | { kind: 'windSegment', segment: WindSegment }
  | { kind: 'leg', segment: ContextualWindSegment }
)

export function resolveAnalysisWindowRaceOptions(
  races: SessionRaceContext[],
  availableRange: AnalysisWindowRange | null,
) {
  if (availableRange === null) return []
  return races.flatMap((race) => {
    if (race.window === null) return []
    const committed = commitSessionTimelineWindow(race.window, availableRange, availableRange.start)
    return committed === null ? [] : [{ race, window: committed.analysisWindow }]
  })
}

/** Full-range evidence only: neither the actual window nor panel/list filters are inputs. */
export function buildAnalysisWindowShortcuts(
  starts: readonly { label: string, time: number }[],
  races: SessionRaceContext[],
  segments: WindSegment[],
  availableRange: AnalysisWindowRange | null,
  primaryId: string,
): AnalysisWindowShortcut[] {
  const raceOptions = resolveAnalysisWindowRaceOptions(races, availableRange)
  const options: AnalysisWindowShortcut[] = buildStartIntervals(starts, availableRange).map((start) => ({
    kind: 'start', id: `start:${start.label}:${start.time}`, label: start.label,
    value: start.label, accessibleLabel: `${start.label} Start`,
    window: { start: start.start, end: start.end }, start,
  }))
  for (const { race, window } of raceOptions) {
    options.push({
      kind: 'race', id: `race:${raceContextIdentity(race)}`,
      label: race.provisional ? `${race.label} · provisional` : race.label,
      value: race.label, accessibleLabel: `${race.label} Race; ${raceEndDescription(race)}`, window, race,
    })
    for (const segment of segments) {
      if (!isContextualWindSegment(segment) || segment.legNumber === null
        || segment.race === null || raceContextIdentity(segment.race) !== raceContextIdentity(race)) continue
      const committed = commitSessionTimelineWindow(segment, availableRange!, availableRange!.start)
      if (committed === null) continue
      const value = `${race.label} - Leg ${segment.legNumber}`
      options.push({
        kind: 'leg', id: `leg:${primaryId}:${segment.id}`, value,
        label: `${value} · ${compactWindSegmentKind(segment.kind)}${approximateSegmentMinutes(segment)}${race.provisional ? ' · provisional' : ''}`,
        accessibleLabel: `${contextualSegmentDescription(segment)}; ${raceEndDescription(race)}`,
        window: committed.analysisWindow, segment,
      })
    }
  }
  // Source segments already cover the available range; never re-detect or contextualize here.
  if (starts.length === 0 && availableRange !== null) {
    const chronological = [...segments].sort((a, b) => a.start - b.start || a.end - b.end)
    chronological.forEach((segment, index) => {
      const committed = commitSessionTimelineWindow(segment, availableRange, availableRange.start)
      if (committed === null) return
      options.push({
        kind: 'windSegment',
        id: `windSegment:${primaryId}:${segment.kind}:${segment.start}:${segment.end}`,
        value: `WS${index + 1} - ${formatWindSegmentKind(segment.kind)}`,
        label: `WS${index + 1} - ${compactWindSegmentKind(segment.kind)}${approximateSegmentMinutes(segment)}`,
        accessibleLabel: `WS${index + 1}, ${formatWindSegmentKind(segment.kind)} Wind Segment`,
        window: committed.analysisWindow, segment,
      })
    })
  }
  const time = (option: AnalysisWindowShortcut) => option.kind === 'start' ? option.start.time
    : option.kind === 'race' ? option.race.startTime
      : option.kind === 'leg' ? option.segment.race!.startTime : option.segment.start
  const order = (option: AnalysisWindowShortcut) => option.kind === 'start' ? 0
    : option.kind === 'race' ? 1 : option.kind === 'leg' ? 1 + option.segment.legNumber! : 0
  return options.sort((a, b) => time(a) - time(b)
    || order(a) - order(b))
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
  const [selection, setSelection] = useState<
    { kind: 'shortcut', id: string } | { kind: 'custom', window: AnalysisWindowRange } | null
  >(null)
  const selected = options.find((option) => selection?.kind === 'shortcut' && option.id === selection.id
    && sameAnalysisWindow(option.window, analysisWindow)) ?? null
  const isCustom = selection?.kind === 'custom' && sameAnalysisWindow(selection.window, analysisWindow)
  useEffect(() => {
    if (!coveragePending && selection !== null && selected === null && !isCustom) setSelection(null)
  }, [coveragePending, selection, selected, isCustom])
  return {
    selected, isCustom,
    select: (option: AnalysisWindowShortcut | null) => setSelection(option === null ? null : { kind: 'shortcut', id: option.id }),
    selectCustom: (window: AnalysisWindowRange) => setSelection({ kind: 'custom', window }),
  }
}

export function AnalysisWindowShortcutSelect({
  options, selected, isFullRange, isCustom = false, onSelect, onSelectAll,
}: {
  options: AnalysisWindowShortcut[]
  selected: AnalysisWindowShortcut | null
  isFullRange: boolean
  isCustom?: boolean
  onSelect: (option: AnalysisWindowShortcut) => void
  onSelectAll: () => void
}) {
  if (options.length === 0) return null
  return <select className="playback-speed-select analysis-window__shortcut"
    aria-label="Analysis window shortcut"
    value={selected?.value ?? (isFullRange && !isCustom ? 'all' : 'custom')}
    onChange={(event) => {
      if (event.target.value === 'all') onSelectAll()
      else {
        const option = options.find((candidate) => candidate.value === event.target.value)
        if (option) onSelect(option)
      }
    }}>
    <option value="all">All</option>
    {(!isFullRange || isCustom) && selected === null && <option value="custom" disabled>Custom</option>}
    {options.map((option) => <option key={option.id} value={option.value}
      aria-label={option.accessibleLabel}>
      {option.label}
    </option>)}
  </select>
}
