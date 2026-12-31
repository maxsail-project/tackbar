import { useState } from 'react'
import { ACTIVITY_COLORS } from '../config/activityColors'
import { commitSessionTimelineWindow, type AnalysisWindowRange } from '../utils/analysisWindow'
import { formatGpsTime } from '../utils/replay'
import { raceEndDescription } from '../utils/sessionRaces'
import { formatWindClassification, type WindWindowClassification } from '../utils/windContext'
import {
  compactWindSegmentKind, contextualSegmentDescription, isContextualWindSegment,
  type ContextualWindSegment,
} from '../utils/contextualWindSegments'
import {
  formatWindSegmentKind,
  type WindSegment,
  type WindSegmentKind,
} from '../utils/windSegments'
import { formatAnalysisWindowDuration } from './AnalysisWindow'

interface WindSegmentsListProps {
  /** One caller-owned contextual projection in the retained external list scope. */
  segments: WindSegment[]
  /** Actual shared Analysis Window; marks selected and partial rows independently of list scope. */
  analysisWindow: AnalysisWindowRange | null
  /** Explicit TWD no-match fallback must not infer a selected row from equal bounds. */
  isCustomWindow?: boolean
  availableRange?: AnalysisWindowRange | null
  /** Receives the bounds of the activated wind segment. */
  onSegmentSelect: (range: AnalysisWindowRange, segmentId?: string) => void
  /** Changing this (the Primary Activity) resets the type filter to All. */
  filterResetKey: string
  /**
   * Isolated C column: C's classification over each P segment interval, index-aligned with
   * `segments`. Omit to remove the column.
   */
  comparisonSegmentClassifications?: WindWindowClassification[]
}

interface WindSegmentRow {
  key: string
  type: WindSegmentKind
  range: AnalysisWindowRange
  comparison?: WindWindowClassification
  race: string | null
  context?: ContextualWindSegment
}

export type WindSegmentFilter = 'all' | WindSegmentKind

const FILTERS: WindSegmentFilter[] = ['all', 'upwind', 'reaching', 'downwind', 'unclassified']

const FILTER_SHORT_LABELS: Record<WindSegmentFilter, string> = {
  all: 'All',
  upwind: 'Up',
  reaching: 'Reach',
  downwind: 'Down',
  unclassified: 'Other',
}

function filterFullLabel(filter: WindSegmentFilter) {
  if (filter === 'all') return 'All'
  return formatWindSegmentKind(filter)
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
  analysisWindow,
  isCustomWindow = false,
  availableRange = null,
  onSegmentSelect,
  filterResetKey,
  comparisonSegmentClassifications,
}: WindSegmentsListProps) {
  // Ephemeral filter, tied to the Primary it was chosen for; a new Primary falls back to All.
  const [filterState, setFilterState] = useState<{ key: string, value: WindSegmentFilter }>({ key: filterResetKey, value: 'all' })

  // The caller supplies the externally scoped population; the actual window only marks rows.
  const windRows: WindSegmentRow[] = segments.map((segment, index) => ({
    key: isContextualWindSegment(segment) ? segment.id : `${segment.start}:${segment.end}`,
    type: segment.kind,
    range: segment,
    comparison: comparisonSegmentClassifications?.[index],
    context: isContextualWindSegment(segment) ? segment : undefined,
    race: isContextualWindSegment(segment) && segment.race !== null
      ? `${segment.race.label}${segment.legNumber === null ? '' : ` · L${segment.legNumber}`}` : null,
  }))
  const listed = windRows
  const counts = new Map<WindSegmentFilter, number>(FILTERS.map((filter) => [
    filter,
    filter === 'all' ? listed.length : listed.filter((row) => row.type === filter).length,
  ]))
  const filters = FILTERS
  const selectedFilter: WindSegmentFilter = filterState.key === filterResetKey ? filterState.value : 'all'
  const activeFilter = filters.includes(selectedFilter) ? selectedFilter : 'all'
  const visible = activeFilter === 'all' ? listed : listed.filter((row) => row.type === activeFilter)
  const races = [...new Map(listed.flatMap(({ context }) => context?.race
    ? [[context.race.label, context.race] as const] : [])).values()]

  return (
    <div className="wind-segments">
      {listed.length === 0 ? (
        <p className="wind-context__note">No segments for P.</p>
      ) : (
        <>
          {races.length > 0 && <p className="wind-context__note" data-estimated-legs-note>
            Estimated Legs follow wind sectors, not confirmed marks or official finishes.
            {' '}{races.map((race) => `${race.label}: ${raceEndDescription(race)}.`).join(' ')}
          </p>}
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
                <th scope="col" className="wind-segments__race-column">Race / Leg</th>
                {comparisonSegmentClassifications !== undefined && <th scope="col" aria-label="C segment">C</th>}
              </tr></thead>
              <tbody>
                {visible.map(({ key, type, range, comparison, race, context }) => {
                  const committedRange = availableRange === null ? range
                    : commitSessionTimelineWindow(range, availableRange, availableRange.start)?.analysisWindow ?? null
                  const current = !isCustomWindow && committedRange !== null && matchesWindow(committedRange, analysisWindow)
                  const partial = isPartlyOutsideWindow(range, analysisWindow)
                  const label = filterFullLabel(type)
                  const time = `${formatGpsTime(range.start)}–${formatGpsTime(range.end)}`
                  const description = context ? contextualSegmentDescription(context) : `${label} segment`
                  const select = () => {
                    if (current) return
                    if (context) onSegmentSelect(range, context.id)
                    else onSegmentSelect(range)
                  }
                  return (
                    <tr
                      key={key}
                      className={`wind-segments__row${type === 'unclassified' ? ' wind-segments__row--secondary' : ''}${current ? ' wind-segments__row--current' : ''}`}
                      data-wind-segment={type}
                      data-wind-segment-partial={partial || undefined}
                      data-estimated-leg={context?.legNumber ?? undefined}
                      onClick={select}
                    >
                      <td className="wind-segments__segment-column">
                        <button
                          type="button"
                          className={`wind-segments__button${type === 'unclassified' ? ' wind-segments__label--muted' : ''}`}
                          style={{ color: ACTIVITY_COLORS.primary }}
                          aria-pressed={current}
                          aria-label={`Set Analysis Window to ${description} ${time} UTC${partial ? ', partly outside the current window' : ''}${context?.contextualClipped ? ', clipped from source Wind Segment' : ''}${context?.gaps.length ? ', includes GPS gap' : ''}${context?.race ? `; ${raceEndDescription(context.race)}` : ''}`}
                        >
                          {compactWindSegmentKind(type)}
                          {partial && <span className="wind-segments__partial">partial</span>}
                          {!!context?.gaps.length && <span className="wind-segments__provenance">gap</span>}
                        </button>
                      </td>
                      <td>{time}</td>
                      <td>{formatAnalysisWindowDuration(range.end - range.start)}</td>
                      <td className="wind-segments__race-column" title={context?.race ? raceEndDescription(context.race) : undefined}>{race ?? '—'}</td>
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
