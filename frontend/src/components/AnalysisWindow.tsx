import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { ACTIVITY_COLORS } from '../config/activityColors'
import type { TrackSample } from '../types/track'
import type { SummaryMetrics } from '../utils/summaryMetrics'
import type { AnalysisWindowRange } from '../utils/analysisWindow'
import {
  commitSessionTimelineWindow,
  resolveAnalysisWindowBrushRange,
} from '../utils/analysisWindow'
import {
  resolveTemporalPointerTimestamp,
  startTemporalPointerSelection,
  updateTemporalPointerSelection,
  type TemporalPointerSelection,
} from '../utils/metricChartZoom'
import {
  formatGpsTime,
  parsePlaybackSpeed,
  PLAYBACK_SPEEDS,
  type PlaybackSpeed,
} from '../utils/replay'
import {
  buildSogTimelinePath,
  prepareSogTimelinePoints,
  reduceSogTimelinePoints,
} from '../utils/sogTimeline'
import type { DisplayManeuver } from '../utils/maneuverEvents'
import { sessionStartsInWindow, type InferredSessionStart } from '../utils/sessionStarts'
import type { InferredSessionRace } from '../utils/sessionRaces'
import { buildStartTimelineTicks, startTimelineLabelOffsets } from '../utils/startTimeline'
import { formatAverageSog } from '../utils/metricPresentation'
import { formatSog } from '../utils/numberFormat'
import {
  trackGapOverlapMilliseconds,
  trackGapWindowOverlap,
  type TrackGap,
  type TrackGapWindowOverlap,
} from '../utils/trackGaps'

const TIMELINE_POINT_BUDGET = 240
const ANALYSIS_WINDOW_DRAG_THRESHOLD_PX = 6
/** Horizontal tolerance around a Start guide or maneuver marker for a timeline tap (#247). */
export const ANALYSIS_WINDOW_TAP_ZONE_PX = 12
// Absorbs floating-point noise in pixel distances (zone boundary and ties).
const TAP_DISTANCE_EPSILON_PX = 1e-6
export const ANALYSIS_WINDOW_SOG_PLOT_BAND = { top: 32, bottom: 94 } as const
const SINGLE_ACTIVITY_TIMELINE_HEIGHT = 106
const COMPARISON_TIMELINE_HEIGHT = 132

export interface AnalysisWindowReplay {
  playbackTime: number
  isPlaying: boolean
  speed: PlaybackSpeed
  onTogglePlayback: () => void
  onSpeedChange: (speed: PlaybackSpeed) => void
}

interface AnalysisWindowProps {
  availableRange: AnalysisWindowRange | null
  analysisWindow: AnalysisWindowRange | null
  primarySamples: TrackSample[]
  comparisonSamples?: TrackSample[]
  /** Already authorized, non-P/C contextual Activities in the displayed window. */
  fleetSogActivities?: { id: string, visibleSamples: TrackSample[] }[]
  maneuvers?: DisplayManeuver[]
  sessionStarts?: InferredSessionStart[]
  /** Original gun time only while an explicit Start context is active (#284.2). */
  startGunTime?: number | null
  /** Retain the Fleet preference while a selected Start awaits range reconciliation. */
  fleetContextSelected?: boolean
  /** Ephemeral race shortcuts for the header Race control (#220). */
  sessionRaces?: InferredSessionRace[]
  hasComparison?: boolean
  primaryMetrics?: SummaryMetrics | null
  comparisonMetrics?: SummaryMetrics | null
  primaryManeuverCount?: number | null
  comparisonManeuverCount?: number | null
  replay?: AnalysisWindowReplay | null
  /** Gaps of the full Primary/Comparison canonical tracks (#218 D4). */
  primaryGaps?: TrackGap[]
  comparisonGaps?: TrackGap[]
  onRangeChange: (requestedRange: AnalysisWindowRange) => void
  /** Reset and Race All leave an explicit Start context. */
  onLeaveStartContext?: () => void
  hasStartContext?: boolean
  onManeuverSelect?: (event: DisplayManeuver) => void
  onSessionStartSelect?: (start: InferredSessionStart) => void
  /** Plain timeline tap away from every Start and maneuver, at a UTC time in the window (#247). */
  onTimelineTap?: (time: number) => void
  /** Seek to a selected race's Start, after its window was requested (#239). */
  onRaceStartSelect?: (start: { time: number }, raceWindow: AnalysisWindowRange) => void
}

export function formatAnalysisWindowDuration(durationMilliseconds: number) {
  const totalSeconds = Math.max(0, Math.round(durationMilliseconds / 1_000))
  const hours = Math.floor(totalSeconds / 3_600)
  const minutes = Math.floor((totalSeconds % 3_600) / 60)
  const seconds = totalSeconds % 60

  if (hours > 0) {
    return `${hours}h${String(minutes).padStart(2, '0')}m${String(seconds).padStart(2, '0')}s`
  }
  if (minutes > 0) {
    return `${minutes}m${String(seconds).padStart(2, '0')}s`
  }
  return `${seconds}s`
}

export function AnalysisWindowCompactSummary({
  activityRole,
  metrics,
  maneuverCount,
}: {
  activityRole: 'primary' | 'comparison'
  metrics: SummaryMetrics | null
  maneuverCount: number | null
}) {
  const roleLabel = activityRole === 'primary' ? 'P' : 'C'
  const averageSog = metrics === null ? '—' : formatAverageSog(metrics.avgSogKnots)
  const maximumSog = formatSog(metrics?.maxSogKnots)
  const distance = metrics === null ? '—' : `${Math.round(metrics.distanceMeters)} m`
  const dominantCog = metrics?.dominantCogDegrees === null
    || metrics?.dominantCogDegrees === undefined
    ? '—'
    : `${metrics.dominantCogDegrees.toFixed(0)}°`
  return (
    <tr>
      <th scope="row" style={{ color: ACTIVITY_COLORS[activityRole] }} aria-label={activityRole === 'primary' ? 'Primary Activity' : 'Comparison Activity'}>{roleLabel}</th>
      <td>{averageSog}</td>
      <td>{maximumSog}</td>
      <td>{distance}</td>
      <td>{dominantCog}</td>
      <td>{maneuverCount ?? '—'}</td>
    </tr>
  )
}

function positionPercent(value: number, availableRange: AnalysisWindowRange) {
  const duration = availableRange.end - availableRange.start
  if (duration <= 0) return 0
  return Math.min(Math.max(
    ((value - availableRange.start) / duration) * 100,
    0,
  ), 100)
}

export function playbackCursorPositionPercent(
  playbackTime: number,
  analysisWindow: AnalysisWindowRange,
) {
  return positionPercent(playbackTime, analysisWindow)
}

export function isAnalysisWindowDrag(startClientX: number, endClientX: number) {
  return Number.isFinite(startClientX)
    && Number.isFinite(endClientX)
    && Math.abs(endClientX - startClientX) >= ANALYSIS_WINDOW_DRAG_THRESHOLD_PX
}

export function shouldCaptureAnalysisWindowPointer(
  startedOnMarker: boolean,
  startClientX: number,
  currentClientX: number,
) {
  return !startedOnMarker
    || isAnalysisWindowDrag(startClientX, currentClientX)
}

export function completeAnalysisWindowGesture(
  selection: TemporalPointerSelection | null,
  startClientX: number | null,
  endClientX: number,
  onRangeChange: (requestedRange: AnalysisWindowRange) => void,
) {
  if (
    selection === null
    || startClientX === null
    || !isAnalysisWindowDrag(startClientX, endClientX)
  ) return

  const requestedRange = resolveAnalysisWindowBrushRange(
    selection.start,
    selection.end,
  )
  if (requestedRange !== null) onRangeChange(requestedRange)
}

export type AnalysisWindowTapTarget =
  | { kind: 'start', start: InferredSessionStart }
  | { kind: 'maneuver', event: DisplayManeuver }
  | { kind: 'time', time: number }

/**
 * What a plain timeline tap means (#247 D3): a Start within the zone, else a maneuver within
 * the zone, else the tapped time. Starts and maneuvers must be the visible ones.
 */
export function resolveAnalysisWindowTapTarget(
  displayRange: AnalysisWindowRange,
  clientX: number,
  bounds: Pick<DOMRect, 'left' | 'right'>,
  visibleStarts: InferredSessionStart[],
  visibleManeuvers: DisplayManeuver[],
): AnalysisWindowTapTarget | null {
  const time = resolveAnalysisWindowPointerTimestamp(displayRange, clientX, bounds)
  if (time === null) return null
  const width = bounds.right - bounds.left
  const tapX = clientX - bounds.left

  // Nearest within the zone; on a tie the earlier time, then Primary, whatever the array order.
  function nearest<T>(items: T[], timeOf: (item: T) => number, rankOf: (item: T) => number) {
    const inZone = items
      .map((item) => ({
        item,
        distance: Math.abs((positionPercent(timeOf(item), displayRange) / 100) * width - tapX),
      }))
      .filter(({ distance }) => distance <= ANALYSIS_WINDOW_TAP_ZONE_PX + TAP_DISTANCE_EPSILON_PX)
    const minimum = Math.min(...inZone.map(({ distance }) => distance))
    return inZone
      .filter(({ distance }) => distance <= minimum + TAP_DISTANCE_EPSILON_PX)
      .map(({ item }) => item)
      .sort((first, second) => timeOf(first) - timeOf(second) || rankOf(first) - rankOf(second))
      .at(0)
  }

  const start = nearest(visibleStarts, (item) => item.time, () => 0)
  if (start !== undefined) return { kind: 'start', start }
  const event = nearest(
    visibleManeuvers,
    (item) => item.centerTimeMs,
    (item) => item.activityRole === 'primary' ? 0 : 1,
  )
  if (event !== undefined) return { kind: 'maneuver', event }
  return { kind: 'time', time }
}

export function selectManeuverAfterPointerGesture(
  event: DisplayManeuver,
  pointerGestureWasDrag: boolean,
  onSelect: (event: DisplayManeuver) => void,
) {
  if (!pointerGestureWasDrag) onSelect(event)
}

export function resolveAnalysisWindowPointerTimestamp(
  displayRange: AnalysisWindowRange,
  clientX: number,
  bounds: Pick<DOMRect, 'left' | 'right'>,
) {
  return resolveTemporalPointerTimestamp(displayRange, clientX, bounds)
}

export function requestAnalysisWindowReset(
  availableRange: AnalysisWindowRange,
  onRangeChange: (requestedRange: AnalysisWindowRange) => void,
) {
  onRangeChange(availableRange)
}

export interface AnalysisWindowRaceOption {
  race: InferredSessionRace
  /** Race window after the existing window-change clamping to the available range. */
  window: AnalysisWindowRange
}

/** Races whose window, clamped by the existing window-change path, is selectable here. */
export function resolveAnalysisWindowRaceOptions(
  races: InferredSessionRace[],
  availableRange: AnalysisWindowRange | null,
): AnalysisWindowRaceOption[] {
  if (availableRange === null) return []
  return races.flatMap((race) => {
    // Playback time does not affect the clamped bounds.
    const committed = commitSessionTimelineWindow(race.window, availableRange, availableRange.start)
    return committed === null ? [] : [{ race, window: committed.analysisWindow }]
  })
}

const ALL_RACES_VALUE = 'all'

/**
 * Compact native Race select (#220 D4-rev): `All`, `R1`…`RN`, no visible label. It shows a
 * race only while the Analysis Window equals that race's clamped bounds.
 */
export function AnalysisWindowRaceSelect({
  options,
  selectedLabel,
  onSelectRace,
  onSelectAll,
}: {
  options: AnalysisWindowRaceOption[]
  selectedLabel: string | null
  onSelectRace: (option: AnalysisWindowRaceOption) => void
  onSelectAll: () => void
}) {
  if (options.length === 0) return null
  return (
    <select
      className="playback-speed-select analysis-window__race"
      value={selectedLabel ?? ALL_RACES_VALUE}
      onChange={(event) => {
        const option = options.find(({ race }) => race.label === event.target.value)
        if (option === undefined) onSelectAll()
        else onSelectRace(option)
      }}
      aria-label="Race"
    >
      <option value={ALL_RACES_VALUE}>All</option>
      {options.map(({ race }) => (
        <option key={race.label} value={race.label}>{race.label}</option>
      ))}
    </select>
  )
}

function maneuversInWindow(maneuvers: DisplayManeuver[], range: AnalysisWindowRange) {
  return maneuvers.filter((event) => event.centerTimeMs >= range.start
    && event.centerTimeMs <= range.end)
}

function sameAnalysisWindow(first: AnalysisWindowRange, second: AnalysisWindowRange | null) {
  return second !== null && first.start === second.start && first.end === second.end
}

export function AnalysisWindowManeuverMarker({
  event,
  position,
  onSelect,
}: {
  event: DisplayManeuver
  position: number
  onSelect: (event: DisplayManeuver) => void
}) {
  const roleLabel = event.activityRole === 'primary' ? 'P' : 'C'
  const className = [
    'analysis-window__maneuver-marker',
    `analysis-window__maneuver-marker--${event.activityRole}`,
    'analysis-window__maneuver-marker--active',
  ].join(' ')
  const style = {
    left: `${position}%`,
    color: ACTIVITY_COLORS[event.activityRole],
  }

  return (
    <div
      className={`analysis-window__maneuver-annotation analysis-window__maneuver-annotation--${event.activityRole}`}
      style={style}
    >
      <span className="analysis-window__maneuver-guide" aria-hidden="true" />
      <button
        type="button"
        className={className}
        onClick={(clickEvent) => {
          clickEvent.stopPropagation()
          onSelect(event)
        }}
        aria-label={`Move replay to ${formatGpsTime(event.centerTimeMs)} UTC, Activity ${roleLabel}`}
      />
    </div>
  )
}

export function AnalysisWindowSessionStartMarker({
  start,
  position,
  controlOffsetPx = null,
  lane = 0,
  onSelect,
}: {
  start: InferredSessionStart
  position: number
  controlOffsetPx?: number | null
  lane?: 0 | 1
  onSelect: (start: InferredSessionStart) => void
}) {
  const wholeMilliseconds = Math.floor(start.time)
  const fractionalMilliseconds = start.time - wholeMilliseconds
  const accessibleTime = new Date(wholeMilliseconds).toISOString().replace(
    /Z$/,
    `${fractionalMilliseconds ? String(fractionalMilliseconds).slice(2) : ''} UTC`,
  )
  const edgeTransform = controlOffsetPx === null
    ? position === 0 ? 'translateX(0)' : position === 100 ? 'translateX(-100%)' : undefined
    : undefined
  const select = (event: ReactMouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    onSelect(start)
  }
  return <div className="analysis-window__session-start" style={{ left: `${position}%` }}>
    <span className="analysis-window__session-start-guide" aria-hidden="true" />
    {(['top', 'bottom'] as const).map((end) => <button
      key={end}
      type="button"
      className={`analysis-window__session-start-control analysis-window__session-start-control--${end} analysis-window__session-start-control--lane-${lane}`}
      style={controlOffsetPx === null
        ? edgeTransform ? { transform: edgeTransform } : undefined
        : { left: `${controlOffsetPx}px` }}
      aria-label={`${start.label} Start at ${accessibleTime}, move replay`}
      onClick={select}
    ><span>{start.label}</span></button>)}
  </div>
}

export function sessionStartControlOffsets(
  starts: InferredSessionStart[],
  range: AnalysisWindowRange,
  width: number,
) {
  const controlHalfWidth = 18
  const controlSpacing = 38
  if (width <= 0 || starts.length === 0) return starts.map(() => null)
  const desired = starts.map((start) => positionPercent(start.time, range) * width / 100)
  const centers = desired.map((position) => Math.min(Math.max(position, controlHalfWidth), width - controlHalfWidth))
  if ((starts.length - 1) * controlSpacing <= width - 2 * controlHalfWidth) {
    for (let index = 1; index < centers.length; index += 1) {
      centers[index] = Math.max(centers[index], centers[index - 1] + controlSpacing)
    }
    if (centers[centers.length - 1] > width - controlHalfWidth) {
      centers[centers.length - 1] = width - controlHalfWidth
      for (let index = centers.length - 2; index >= 0; index -= 1) {
        centers[index] = Math.min(centers[index], centers[index + 1] - controlSpacing)
      }
    }
  }
  return centers.map((center, index) => center - desired[index])
}

export function sessionStartControlLayout(
  starts: InferredSessionStart[],
  range: AnalysisWindowRange,
  width: number,
) {
  const dense = width > 0 && starts.length * 38 > width
  const placements: { offsetPx: number | null, lane: 0 | 1 }[] = starts.map((_, index) => ({
    offsetPx: null,
    lane: dense ? index % 2 as 0 | 1 : 0,
  }))
  for (const lane of ([0, 1] as const)) {
    const indices = starts.flatMap((_, index) => placements[index].lane === lane ? [index] : [])
    const offsets = sessionStartControlOffsets(indices.map((index) => starts[index]), range, width)
    indices.forEach((index, position) => { placements[index].offsetPx = offsets[position] })
  }
  return { dense, placements }
}

type GapRole = 'primary' | 'comparison'

/** Unavailable-evidence bands on the SOG timeline for gaps overlapping the window (#218 D4). */
export function AnalysisWindowGapBands({
  activityRole,
  gaps,
  analysisWindow,
}: {
  activityRole: GapRole
  gaps: TrackGap[]
  analysisWindow: AnalysisWindowRange
}) {
  return <>
    {gaps.filter((gap) => trackGapOverlapMilliseconds(gap, analysisWindow) > 0).map((gap) => {
      const left = positionPercent(gap.startMs, analysisWindow)
      const right = positionPercent(gap.endMs, analysisWindow)
      return <div
        key={`${activityRole}:${gap.startMs}`}
        className={`analysis-window__gap-band analysis-window__gap-band--${activityRole}`}
        style={{ left: `${left}%`, width: `${right - left}%`, borderColor: ACTIVITY_COLORS[activityRole] }}
        aria-hidden="true"
      />
    })}
  </>
}

/**
 * Compact notice, only when the window overlaps a gap of the selected Primary and/or Comparison
 * Activity by a positive duration: role and missing GPS time inside the window (#218 D4).
 */
export function AnalysisWindowGapNotice({
  primary,
  comparison = null,
}: {
  primary: TrackGapWindowOverlap
  comparison?: TrackGapWindowOverlap | null
}) {
  const entries: [GapRole, TrackGapWindowOverlap][] = []
  if (primary.overlapMilliseconds > 0) entries.push(['primary', primary])
  if (comparison !== null && comparison.overlapMilliseconds > 0) entries.push(['comparison', comparison])
  if (entries.length === 0) return null
  return (
    <p className="analysis-window__gap-notice" role="note">
      {entries.map(([activityRole, overlap]) => (
        <span key={activityRole} className="analysis-window__gap-notice-entry">
          <strong
            style={{ color: ACTIVITY_COLORS[activityRole] }}
            aria-label={activityRole === 'primary' ? 'Primary Activity' : 'Comparison Activity'}
          >{activityRole === 'primary' ? 'P' : 'C'}</strong>
          {` · No GPS data for ${formatAnalysisWindowDuration(overlap.overlapMilliseconds)} in this window`}
          {overlap.count > 1 ? ` (${overlap.count} gaps)` : ''}
        </span>
      ))}
    </p>
  )
}

export function AnalysisWindowResetButton({
  disabled,
  onReset,
}: {
  disabled: boolean
  onReset: () => void
}) {
  return (
    <button
      type="button"
      className="analysis-window__reset"
      disabled={disabled}
      onClick={onReset}
    >
      Reset
    </button>
  )
}

export default function AnalysisWindow({
  availableRange,
  analysisWindow,
  primarySamples,
  comparisonSamples = [],
  fleetSogActivities,
  maneuvers = [],
  sessionStarts = [],
  startGunTime = null,
  fleetContextSelected = startGunTime !== null,
  sessionRaces = [],
  hasComparison,
  primaryMetrics = null,
  comparisonMetrics = null,
  primaryManeuverCount = null,
  comparisonManeuverCount = null,
  replay = null,
  primaryGaps = [],
  comparisonGaps = [],
  onRangeChange,
  onLeaveStartContext = () => undefined,
  hasStartContext = false,
  onManeuverSelect = () => undefined,
  onSessionStartSelect = () => undefined,
  onTimelineTap = () => undefined,
  onRaceStartSelect = () => undefined,
}: AnalysisWindowProps) {
  const [pointerSelection, setPointerSelection] = useState<TemporalPointerSelection | null>(null)
  const [fleetEnabled, setFleetEnabled] = useState(false)
  const timelineRef = useRef<HTMLDivElement>(null)
  const [timelineWidth, setTimelineWidth] = useState(0)
  const pointerSelectionRef = useRef<TemporalPointerSelection | null>(null)
  const pointerStartClientXRef = useRef<number | null>(null)
  const pointerStartedOnMarkerRef = useRef(false)
  const completedGestureWasDragRef = useRef(false)
  // False once a gesture cannot be a timeline tap: marker or Start control, other button, or drag.
  const pointerCanTapRef = useRef(false)
  const [selectedRace, setSelectedRace] = useState<Pick<InferredSessionRace, 'label' | 'startTime' | 'endTime'> | null>(null)
  const raceOptions = useMemo(
    () => resolveAnalysisWindowRaceOptions(sessionRaces, availableRange),
    [availableRange, sessionRaces],
  )
  // Revalidate the chosen race itself, not just its label: Starts can be renumbered when
  // visible Activities or courses change. A changed window also invalidates the choice.
  const activeRaceLabel = raceOptions.find(({ race, window: raceWindow }) => race.label === selectedRace?.label
    && race.startTime === selectedRace.startTime
    && race.endTime === selectedRace.endTime
    && sameAnalysisWindow(raceWindow, analysisWindow))?.race.label ?? null
  useEffect(() => {
    if (selectedRace !== null && activeRaceLabel === null) setSelectedRace(null)
  }, [activeRaceLabel, selectedRace])
  const displayRange = analysisWindow
  const showFleetSog = fleetEnabled && startGunTime !== null
  useEffect(() => {
    if (!fleetContextSelected) setFleetEnabled(false)
  }, [fleetContextSelected])
  const primaryPoints = useMemo(
    () => displayRange === null ? [] : reduceSogTimelinePoints(
      prepareSogTimelinePoints(primarySamples, displayRange),
      TIMELINE_POINT_BUDGET,
    ),
    [displayRange, primarySamples],
  )
  const comparisonPoints = useMemo(
    () => displayRange === null ? [] : reduceSogTimelinePoints(
      prepareSogTimelinePoints(comparisonSamples, displayRange),
      TIMELINE_POINT_BUDGET,
    ),
    [comparisonSamples, displayRange],
  )
  const fleetPoints = useMemo(
    () => !showFleetSog || displayRange === null ? [] : (fleetSogActivities ?? []).flatMap((activity) => {
      const prepared = prepareSogTimelinePoints(activity.visibleSamples, displayRange)
      return prepared.some((point) => point.sog !== null)
        ? [{ id: activity.id, points: reduceSogTimelinePoints(prepared, TIMELINE_POINT_BUDGET) }]
        : []
    }),
    [displayRange, fleetSogActivities, showFleetSog],
  )
  const maximumSog = Math.max(
    1,
    ...primaryPoints.map((point) => point.sog ?? 0),
    ...comparisonPoints.map((point) => point.sog ?? 0),
    ...fleetPoints.flatMap(({ points }) => points.map((point) => point.sog ?? 0)),
  )

  useEffect(() => {
    pointerSelectionRef.current = null
    pointerStartClientXRef.current = null
    pointerStartedOnMarkerRef.current = false
    setPointerSelection(null)
  }, [displayRange?.end, displayRange?.start])

  useEffect(() => {
    const timeline = timelineRef.current
    if (!timeline) return
    const measure = () => setTimelineWidth(timeline.getBoundingClientRect().width)
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(timeline)
    return () => observer.disconnect()
  }, [availableRange, analysisWindow])

  // Drag, Reset and `All` leave the selected race even when the window bounds coincide.
  function changeRangeClearingRace(requestedRange: AnalysisWindowRange) {
    setSelectedRace(null)
    onRangeChange(requestedRange)
  }

  function updatePointerSelection(nextSelection: TemporalPointerSelection | null) {
    pointerSelectionRef.current = nextSelection
    setPointerSelection(nextSelection)
  }

  function pointerTimestamp(event: ReactPointerEvent<HTMLDivElement>) {
    if (displayRange === null) return null
    const bounds = event.currentTarget.getBoundingClientRect()
    return resolveAnalysisWindowPointerTimestamp(displayRange, event.clientX, bounds)
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return
    const nextSelection = startTemporalPointerSelection(event.pointerId, pointerTimestamp(event))
    if (nextSelection === null) return

    const startedOnMarker = event.target instanceof Element
      && event.target.closest('.analysis-window__maneuver-marker, .analysis-window__session-start-control') !== null
    if (!startedOnMarker) {
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    pointerStartClientXRef.current = event.clientX
    pointerStartedOnMarkerRef.current = startedOnMarker
    pointerCanTapRef.current = !startedOnMarker && event.button === 0
    completedGestureWasDragRef.current = false
    updatePointerSelection(nextSelection)
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (pointerSelectionRef.current?.pointerId !== event.pointerId) return
    // Crossing the threshold once rules out a tap, even if the pointer then returns.
    if (
      pointerStartClientXRef.current !== null
      && isAnalysisWindowDrag(pointerStartClientXRef.current, event.clientX)
    ) pointerCanTapRef.current = false
    if (
      pointerStartClientXRef.current !== null
      && !event.currentTarget.hasPointerCapture(event.pointerId)
      && shouldCaptureAnalysisWindowPointer(
        pointerStartedOnMarkerRef.current,
        pointerStartClientXRef.current,
        event.clientX,
      )
    ) {
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    updatePointerSelection(updateTemporalPointerSelection(
      pointerSelectionRef.current,
      event.pointerId,
      pointerTimestamp(event),
    ))
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (pointerSelectionRef.current?.pointerId !== event.pointerId) return
    const completed = updateTemporalPointerSelection(
      pointerSelectionRef.current,
      event.pointerId,
      pointerTimestamp(event),
    )
    updatePointerSelection(null)
    const gestureWasDrag = pointerStartClientXRef.current !== null
      && isAnalysisWindowDrag(pointerStartClientXRef.current, event.clientX)
    completedGestureWasDragRef.current = gestureWasDrag
    const isTap = pointerCanTapRef.current && !gestureWasDrag
    completeAnalysisWindowGesture(
      completed,
      pointerStartClientXRef.current,
      event.clientX,
      changeRangeClearingRace,
    )
    pointerStartClientXRef.current = null
    pointerStartedOnMarkerRef.current = false
    if (isTap) handleTimelineTap(event)
  }

  function handleTimelineTap(event: ReactPointerEvent<HTMLDivElement>) {
    if (displayRange === null) return
    const target = resolveAnalysisWindowTapTarget(
      displayRange,
      event.clientX,
      event.currentTarget.getBoundingClientRect(),
      sessionStartsInWindow(sessionStarts, displayRange),
      maneuversInWindow(maneuvers, displayRange),
    )
    if (target?.kind === 'start') onSessionStartSelect(target.start)
    else if (target?.kind === 'maneuver') onManeuverSelect(target.event)
    else if (target?.kind === 'time') onTimelineTap(target.time)
  }

  function cancelPointerSelection(event: ReactPointerEvent<HTMLDivElement>) {
    if (pointerSelectionRef.current?.pointerId === event.pointerId) {
      pointerStartClientXRef.current = null
      pointerStartedOnMarkerRef.current = false
      updatePointerSelection(null)
    }
  }

  if (availableRange === null || analysisWindow === null) {
    return (
      <section className="content-section" aria-labelledby="analysis-window-title">
        <div className="section-heading">
          <div>
            <p className="section-kicker" id="analysis-window-title">Analysis window</p>
            <p className="section-description">Shared absolute GPS/UTC interval</p>
          </div>
        </div>
        <div className="window-placeholder">No Analysis Window for these Activities.</div>
      </section>
    )
  }

  const selectedRange = pointerSelection === null
    ? analysisWindow
    : {
        start: Math.min(pointerSelection.start, pointerSelection.end),
        end: Math.max(pointerSelection.start, pointerSelection.end),
      }
  const windowStartPercent = positionPercent(selectedRange.start, analysisWindow)
  const windowEndPercent = positionPercent(selectedRange.end, analysisWindow)
  const showsComparisonLane = hasComparison ?? (
    comparisonPoints.length > 0
    || maneuvers.some((event) => event.activityRole === 'comparison')
  )
  const visibleComparisonGaps = showsComparisonLane ? comparisonGaps : []
  const visibleSessionStarts = sessionStartsInWindow(sessionStarts, analysisWindow)
  const sessionStartLayout = sessionStartControlLayout(visibleSessionStarts, analysisWindow, timelineWidth)
  const timelineHeight = (showsComparisonLane
    ? COMPARISON_TIMELINE_HEIGHT
    : SINGLE_ACTIVITY_TIMELINE_HEIGHT) + (sessionStartLayout.dense ? 40 : 0)
  const plotBand = sessionStartLayout.dense
    ? { top: 60, bottom: timelineHeight - 60 }
    : ANALYSIS_WINDOW_SOG_PLOT_BAND
  const comparisonPath = buildSogTimelinePath(
    comparisonPoints,
    analysisWindow,
    maximumSog,
    plotBand,
  )
  const centralPrimaryPath = buildSogTimelinePath(
    primaryPoints,
    analysisWindow,
    maximumSog,
    plotBand,
  )
  const isFullRange = analysisWindow.start === availableRange.start
    && analysisWindow.end === availableRange.end
  const playbackCursorPosition = replay === null
    ? null
    : playbackCursorPositionPercent(replay.playbackTime, analysisWindow)
  const startTicks = startGunTime === null ? [] : buildStartTimelineTicks(startGunTime, analysisWindow)
  const visibleStartLabels = startTimelineLabelOffsets(startTicks, timelineWidth || 320)

  return (
    <section className="content-section analysis-window" aria-labelledby="analysis-window-title">
      <div className={`section-heading${raceOptions.length > 0 ? ' analysis-window__heading--race' : ''}${startGunTime !== null ? ' analysis-window__heading--fleet' : ''}`}>
        <div className="analysis-window__heading-copy">
          <p className="section-kicker" id="analysis-window-title">Analysis window</p>
          <span className="section-description">Drag SOG to select interval</span>
        </div>
        <div className="analysis-window__header-actions">
          {startGunTime !== null && (
            <button type="button" className="analysis-window__fleet-toggle"
              aria-label="Show Fleet SOG curves" aria-pressed={showFleetSog}
              onClick={() => setFleetEnabled((current) => !current)}>
              Fleet
            </button>
          )}
          <AnalysisWindowRaceSelect
            options={raceOptions}
            selectedLabel={activeRaceLabel}
            onSelectRace={({ race, window: raceWindow }) => {
              setSelectedRace({ label: race.label, startTime: race.startTime, endTime: race.endTime })
              onRangeChange(race.window)
              onRaceStartSelect({ time: race.startTime }, raceWindow)
            }}
            onSelectAll={() => { onLeaveStartContext(); requestAnalysisWindowReset(availableRange, changeRangeClearingRace) }}
          />
          {replay && (
            <select
              className="playback-speed-select analysis-window__speed"
              value={replay.speed}
              onChange={(event) => {
                const nextSpeed = parsePlaybackSpeed(event.target.value)
                if (nextSpeed !== null) replay.onSpeedChange(nextSpeed)
              }}
              aria-label="Playback speed"
            >
              {PLAYBACK_SPEEDS.map((option) => (
                <option key={option} value={option}>x{option}</option>
              ))}
            </select>
          )}
          <AnalysisWindowResetButton
            disabled={isFullRange && !hasStartContext}
            onReset={() => { onLeaveStartContext(); requestAnalysisWindowReset(availableRange, changeRangeClearingRace) }}
          />
        </div>
      </div>

      <div className={`analysis-window__replay-row${replay === null ? ' analysis-window__replay-row--timeline-only' : ''}`}>
        {replay && (
          <button
            type="button"
            className="play-button analysis-window__play-button"
            onClick={replay.onTogglePlayback}
            aria-pressed={replay.isPlaying}
            aria-label={replay.isPlaying ? 'Pause replay' : 'Play replay'}
          >
            {replay.isPlaying ? '❚❚' : '▶'}
          </button>
        )}
        <div className="analysis-window__timeline-stack">
          <div
            ref={timelineRef}
            className={`analysis-window__timeline${showsComparisonLane ? ' analysis-window__timeline--comparison' : ''}${sessionStartLayout.dense ? ' analysis-window__timeline--dense' : ''}`}
            style={sessionStartLayout.dense ? { height: `${timelineHeight}px` } : undefined}
            aria-label="SOG timeline; drag horizontally to select the Analysis Window"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={cancelPointerSelection}
            onPointerLeave={(event) => {
              if (!event.currentTarget.hasPointerCapture(event.pointerId)) cancelPointerSelection(event)
            }}
            onLostPointerCapture={cancelPointerSelection}
            onKeyDownCapture={(event) => {
              if (event.key === 'Enter' || event.key === ' ') completedGestureWasDragRef.current = false
            }}
          >
            <AnalysisWindowGapBands activityRole="primary" gaps={primaryGaps} analysisWindow={analysisWindow} />
            <AnalysisWindowGapBands activityRole="comparison" gaps={visibleComparisonGaps} analysisWindow={analysisWindow} />
            <svg viewBox={`0 0 1000 ${timelineHeight}`} preserveAspectRatio="none" aria-hidden="true">
              {fleetPoints.map(({ id, points }) => {
                const path = buildSogTimelinePath(points, analysisWindow, maximumSog, plotBand)
                return path ? <path key={id} className="analysis-window__fleet-sog-line" data-fleet-sog-activity={id} d={path} /> : null
              })}
              {centralPrimaryPath && <path className="analysis-window__sog-line" d={centralPrimaryPath} style={{ stroke: ACTIVITY_COLORS.primary }} />}
              {comparisonPath && <path className="analysis-window__sog-line" d={comparisonPath} style={{ stroke: ACTIVITY_COLORS.comparison }} />}
            </svg>
            {playbackCursorPosition !== null && (
              <div
                className="analysis-window__playback-cursor"
                style={{ left: `${playbackCursorPosition}%` }}
                aria-hidden="true"
              />
            )}
            <div className="analysis-window__maneuver-markers">
              {maneuversInWindow(maneuvers, analysisWindow)
                .map((event) => (
                  <AnalysisWindowManeuverMarker
                    key={`${event.activityRole}:${event.maneuver.start_time}:${event.maneuver.center_time}:${event.maneuver.end_time}`}
                    event={event}
                    position={positionPercent(event.centerTimeMs, analysisWindow)}
                    onSelect={(selectedEvent) => {
                      selectManeuverAfterPointerGesture(
                        selectedEvent,
                        completedGestureWasDragRef.current,
                        onManeuverSelect,
                      )
                      completedGestureWasDragRef.current = false
                    }}
                  />
                ))}
            </div>
            <div className="analysis-window__session-starts">
              {visibleSessionStarts
                .map((start, index) => <AnalysisWindowSessionStartMarker
                  key={start.label}
                  start={start}
                  position={positionPercent(start.time, analysisWindow)}
                  controlOffsetPx={sessionStartLayout.placements[index].offsetPx}
                  lane={sessionStartLayout.placements[index].lane}
                  onSelect={(selectedStart) => {
                    if (!completedGestureWasDragRef.current) onSessionStartSelect(selectedStart)
                    completedGestureWasDragRef.current = false
                  }}
                />)}
            </div>
            {pointerSelection && (
              <div
                className="analysis-window__brush analysis-window__brush--provisional"
                style={{ left: `${windowStartPercent}%`, width: `${windowEndPercent - windowStartPercent}%` }}
                aria-hidden="true"
              />
            )}
          </div>
          {startGunTime !== null && (
            <div className="analysis-window__relative-scale" role="img" aria-label="Time relative to selected Start gun">
              {startTicks.map((tick) => (
                <span key={tick.offsetMs}
                  className={`analysis-window__relative-tick${tick.offsetMs === 0 ? ' analysis-window__relative-tick--gun' : ''}`}
                  style={{ left: `${tick.positionPercent}%` }} aria-hidden="true">
                  {visibleStartLabels.has(tick.offsetMs) && (
                    <span className="analysis-window__relative-label"
                      style={{ transform: tick.positionPercent <= 5 ? 'translateX(0)' : tick.positionPercent >= 95 ? 'translateX(-100%)' : undefined }}>
                      {tick.label}
                    </span>
                  )}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="analysis-window__summary-row" aria-live="polite">
        <span className="analysis-window__start-time">{formatGpsTime(selectedRange.start)}</span>
        <span className="analysis-window__duration">
          {formatAnalysisWindowDuration(selectedRange.end - selectedRange.start)}
        </span>
        <span className="analysis-window__end-time">{formatGpsTime(selectedRange.end)}</span>
      </div>
      <table className="analysis-window__summary-table" aria-label="Analysis Window Activity comparison" aria-live="polite">
        <thead><tr>
          <th scope="col" aria-label="Activity">P/C</th>
          <th scope="col">Avg SOG</th>
          <th scope="col">Max SOG</th>
          <th scope="col">Distance</th>
          <th scope="col">Dom COG</th>
          <th scope="col">Maneuvers</th>
        </tr></thead>
        <tbody>
          <AnalysisWindowCompactSummary activityRole="primary" metrics={primaryMetrics} maneuverCount={primaryManeuverCount} />
          {showsComparisonLane && <AnalysisWindowCompactSummary activityRole="comparison" metrics={comparisonMetrics} maneuverCount={comparisonManeuverCount} />}
        </tbody>
      </table>
      <AnalysisWindowGapNotice
        primary={trackGapWindowOverlap(primaryGaps, analysisWindow)}
        comparison={showsComparisonLane ? trackGapWindowOverlap(visibleComparisonGaps, analysisWindow) : null}
      />
    </section>
  )
}
