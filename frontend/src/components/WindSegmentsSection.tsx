import { useState } from 'react'
import { ACTIVITY_COLORS } from '../config/activityColors'
import { START_SEGMENT_AFTER_MS, START_SEGMENT_BEFORE_MS } from '../config/windContext'
import type { AnalysisWindowRange } from '../utils/analysisWindow'
import { formatGpsTime } from '../utils/replay'
import type { InferredSessionStart } from '../utils/sessionStarts'
import { formatWindClassification, type WindWindowClassification } from '../utils/windContext'
import {
  formatWindSegmentKind,
  type WindSegment,
  type WindSegmentKind,
} from '../utils/windSegments'
import { formatAnalysisWindowDuration } from './AnalysisWindow'

interface WindSegmentsListProps {
  /** P-referenced wind segments over P's full track in the available range (#192.3). */
  segments: WindSegment[]
  /** The Viewer's merged Session Starts; each adds one Start entry (#280 D5). */
  sessionStarts?: readonly SessionStartGun[]
  /** The range of the wind segments and the Analysis Window; Start entries are clipped to it (#280 D6). */
  availableRange?: AnalysisWindowRange | null
  /** Marks the selected and partial rows only; it never narrows the list or the counts (#280 D1, D4). */
  analysisWindow: AnalysisWindowRange | null
  /** Receives the bounds of the activated wind segment or Start entry. */
  onSegmentSelect: (range: AnalysisWindowRange) => void
  /** Changing this (the Primary Activity) resets the type filter to All. */
  filterResetKey: string
  /**
   * Isolated C column: C's classification over each P segment interval, index-aligned with
   * `segments`. Omit to remove the column.
   */
  comparisonSegmentClassifications?: WindWindowClassification[]
}

type SessionStartGun = Pick<InferredSessionStart, 'label' | 'time'>

/** Presentation-only list entry around a Session Start gun (#280 D5–D7); not a wind segment. */
export interface StartSegment {
  /** Session Start label, unique within the list. */
  label: string
  start: number
  end: number
  /** The interval was cut at an edge of the available range. */
  clipped: boolean
}

/** One entry per Session Start whose interval around the gun has time inside the available range. */
export function buildStartSegments(
  sessionStarts: readonly SessionStartGun[],
  availableRange: AnalysisWindowRange | null,
): StartSegment[] {
  if (availableRange === null) return []
  return sessionStarts.flatMap(({ label, time }) => {
    const from = time - START_SEGMENT_BEFORE_MS
    const to = time + START_SEGMENT_AFTER_MS
    const start = Math.max(from, availableRange.start)
    const end = Math.min(to, availableRange.end)
    return end > start ? [{ label, start, end, clipped: start > from || end < to }] : []
  })
}

type WindSegmentRowType = 'start' | WindSegmentKind

interface WindSegmentRow {
  key: string
  type: WindSegmentRowType
  range: AnalysisWindowRange
  clipped: boolean
  comparison?: WindWindowClassification
}

export type WindSegmentFilter = 'all' | WindSegmentRowType

const FILTERS: WindSegmentFilter[] = ['all', 'start', 'upwind', 'reaching', 'downwind', 'unclassified']

const FILTER_SHORT_LABELS: Record<WindSegmentFilter, string> = {
  all: 'All',
  start: 'Start',
  upwind: 'Up',
  reaching: 'Reach',
  downwind: 'Down',
  unclassified: 'Other',
}

function filterFullLabel(filter: WindSegmentFilter) {
  if (filter === 'all') return 'All'
  return filter === 'start' ? 'Start' : formatWindSegmentKind(filter)
}

export function formatWindSegmentCount(count: number) {
  return `${count} ${count === 1 ? 'segment' : 'segments'}`
}

/** Overlaps the Analysis Window and extends beyond it; a segment entirely outside is not partial (#280 D4). */
function isPartlyOutsideWindow(segment: AnalysisWindowRange, analysisWindow: AnalysisWindowRange | null) {
  return analysisWindow !== null
    && segment.start < analysisWindow.end && segment.end > analysisWindow.start
    && (segment.start < analysisWindow.start || segment.end > analysisWindow.end)
}

function matchesWindow(range: AnalysisWindowRange, analysisWindow: AnalysisWindowRange | null) {
  return analysisWindow !== null && range.start === analysisWindow.start && range.end === analysisWindow.end
}

export default function WindSegmentsList({
  segments,
  sessionStarts = [],
  availableRange = null,
  analysisWindow,
  onSegmentSelect,
  filterResetKey,
  comparisonSegmentClassifications,
}: WindSegmentsListProps) {
  // Ephemeral filter, tied to the Primary it was chosen for; a new Primary falls back to All.
  const [filterState, setFilterState] = useState<{ key: string, value: WindSegmentFilter }>({ key: filterResetKey, value: 'all' })

  // All of P's segments, whatever the Analysis Window, so selecting a row never shrinks the list (#280 D1).
  const windRows: WindSegmentRow[] = segments.map((segment, index) => ({
    key: `${segment.start}:${segment.end}`,
    type: segment.kind,
    range: segment,
    clipped: false,
    comparison: comparisonSegmentClassifications?.[index],
  }))
  // Start entries overlay the wind segments without changing them and have no C value (#280 D7, D9).
  const startRows: WindSegmentRow[] = buildStartSegments(sessionStarts, availableRange).map(({ label, start, end, clipped }) => ({
    key: `start:${label}`,
    type: 'start',
    range: { start, end },
    clipped,
  }))
  // The stable sort lists a Start entry first when a wind segment begins at the same time.
  const listed = [...startRows, ...windRows].sort((a, b) => a.range.start - b.range.start)
  const counts = new Map<WindSegmentFilter, number>(FILTERS.map((filter) => [
    filter,
    filter === 'all' ? listed.length : listed.filter((row) => row.type === filter).length,
  ]))
  const filters = FILTERS.filter((filter) => filter !== 'start' || startRows.length > 0)
  const selectedFilter: WindSegmentFilter = filterState.key === filterResetKey ? filterState.value : 'all'
  // The Start option exists only with Start entries, so its selection cannot outlive them (#280 D8).
  const activeFilter = filters.includes(selectedFilter) ? selectedFilter : 'all'
  const visible = activeFilter === 'all' ? listed : listed.filter((row) => row.type === activeFilter)

  return (
    <div className="wind-segments">
      {listed.length === 0 ? (
        <p className="wind-context__note">No segments for P.</p>
      ) : (
        <>
          <div className="wind-segments__filter" role="group" aria-label="Filter wind segments by type">
            {filters.map((filter) => {
              const count = counts.get(filter) ?? 0
              return (
                <button
                  key={filter}
                  type="button"
                  className="wind-segments__filter-option"
                  data-wind-segment-filter={filter}
                  aria-pressed={activeFilter === filter}
                  aria-label={`${filterFullLabel(filter)}, ${formatWindSegmentCount(count)}`}
                  disabled={count === 0 && activeFilter !== filter}
                  onClick={() => setFilterState({ key: filterResetKey, value: filter })}
                >
                  {FILTER_SHORT_LABELS[filter]} {count}
                </button>
              )
            })}
          </div>
          {visible.length === 0 ? (
            <p className="wind-context__note" data-wind-segments-empty>
              No {filterFullLabel(activeFilter)} segments for P
            </p>
          ) : (
            <div className="wind-segments__table-wrap">
            <table className="wind-segments__table" aria-label="P wind segments">
              <thead><tr>
                <th scope="col" className="wind-segments__segment-column" aria-label="P segment">P</th>
                <th scope="col">Time (UTC)</th>
                <th scope="col">Duration</th>
                {comparisonSegmentClassifications !== undefined && <th scope="col" aria-label="C segment">C</th>}
              </tr></thead>
              <tbody>
                {visible.map(({ key, type, range, clipped, comparison }) => {
                  const current = matchesWindow(range, analysisWindow)
                  const partial = clipped || isPartlyOutsideWindow(range, analysisWindow)
                  const label = filterFullLabel(type)
                  const time = `${formatGpsTime(range.start)}–${formatGpsTime(range.end)}`
                  return (
                    <tr
                      key={key}
                      className={`wind-segments__row${type === 'unclassified' ? ' wind-segments__row--secondary' : ''}${current ? ' wind-segments__row--current' : ''}`}
                      data-wind-segment={type}
                      data-wind-segment-partial={partial || undefined}
                      onClick={() => { if (!current) onSegmentSelect(range) }}
                    >
                      <td className="wind-segments__segment-column">
                        <button
                          type="button"
                          className={`wind-segments__button${type === 'unclassified' ? ' wind-segments__label--muted' : ''}`}
                          style={{ color: ACTIVITY_COLORS.primary }}
                          aria-pressed={current}
                          aria-label={`Set Analysis Window to ${label} segment ${time} UTC${partial ? ', partly outside the current window' : ''}`}
                        >
                          {label}
                          {partial && <span className="wind-segments__partial">partial</span>}
                        </button>
                      </td>
                      <td>{time}</td>
                      <td>{formatAnalysisWindowDuration(range.end - range.start)}</td>
                      {comparisonSegmentClassifications !== undefined && (
                        <td
                          data-wind-segment-comparison
                          className={comparison === undefined || comparison === 'mixed' || comparison === 'unavailable' ? 'wind-segments__label--muted' : undefined}
                          style={{ color: ACTIVITY_COLORS.comparison }}
                        >
                          {comparison === undefined ? '—' : formatWindClassification(comparison)}
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}
