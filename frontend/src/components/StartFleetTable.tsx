import { useMemo, useState } from 'react'
import { ACTIVITY_COLORS } from '../config/activityColors'
import type { SessionActivity } from '../types/session'
import type { ActivityTrack } from '../types/track'
import { formatActivityIdentity, formatActivitySelectorIdentity } from '../utils/activityLabel'
import { createStartLineFrame, deriveStartActivityMetrics, deriveStartSpeedMetrics, prepareStartSamples, UNAVAILABLE_START_METRICS, UNAVAILABLE_START_SPEED_METRICS, type StartAnalysisRow, type StartSpeedMetrics } from '../utils/startAnalysis'
import type { SessionStartLine } from '../utils/sessionStartLines'
import { ContextualActivityAffordance } from './ContextualActivityAffordance'
import { formatSignedOneDecimal, startSummaryCells } from '../utils/startSummaryFormat'
import { formatFixed, formatSog } from '../utils/numberFormat'

export interface StartFleetContext {
  activities: SessionActivity[]
  tracks: ReadonlyMap<string, ActivityTrack>
  lines: readonly SessionStartLine[]
  primaryId: string
  comparisonId: string | null
  onCompare: (activityId: string) => void
}

/** The bounded #250 fleet reading retains the #38 line metrics and adds D9 recorded speed readings. */
export function deriveStartFleetRows(start: Pick<StartAnalysisRow, 'label' | 'time'>, context: Pick<StartFleetContext, 'activities' | 'tracks' | 'lines' | 'primaryId' | 'comparisonId'>) {
  const frame = createStartLineFrame(context.lines.find((line) => line.label === start.label && line.time === start.time))
  const rows = context.activities.map((activity) => {
    const track = context.tracks.get(activity.id)
    const samples = track ? prepareStartSamples(track.samples) : null
    return {
      activity,
      label: formatActivitySelectorIdentity(activity),
      metrics: samples ? deriveStartActivityMetrics(samples, frame, start.time) : { ...UNAVAILABLE_START_METRICS },
      speed: samples ? deriveStartSpeedMetrics(samples, start.time) : { ...UNAVAILABLE_START_SPEED_METRICS },
    }
  }).filter(({ activity, metrics, speed }) => activity.id === context.primaryId || activity.id === context.comparisonId
    || speed.sogGunKnots !== null || speed.deltaSog15sKnots !== null
    || metrics.crossSeconds !== null || metrics.distanceAtGunMeters !== null || metrics.linePercent !== null)
    .sort((a, b) => a.label.localeCompare(b.label) || Date.parse(a.activity.start_time) - Date.parse(b.activity.start_time)
      || a.activity.id.localeCompare(b.activity.id))
  const counts = new Map<string, number>()
  const indices = new Map<string, number>()
  for (const { label } of rows) counts.set(label, (counts.get(label) ?? 0) + 1)
  const labeledRows = rows.map((row) => {
    if (counts.get(row.label) === 1) return row
    const index = (indices.get(row.label) ?? 0) + 1
    indices.set(row.label, index)
    return { ...row, label: `${row.label} #${index}` }
  })
  const roleOrder = (activityId: string) => {
    if (activityId === context.primaryId) return 0
    return activityId === context.comparisonId ? 1 : 2
  }
  // Stable sorting keeps the fleet's alphabetical order and the suffixes assigned above.
  return labeledRows.sort((a, b) => roleOrder(a.activity.id) - roleOrder(b.activity.id))
}

function speedCells(speed: StartSpeedMetrics) {
  const { sogGunKnots, deltaSog15sKnots } = speed
  return [
    { key: 'delta-sog', text: deltaSog15sKnots === null ? '—' : `${formatSignedOneDecimal(deltaSog15sKnots)} kt`,
      ariaLabel: `SOG change from 15 seconds before gun to gun ${deltaSog15sKnots === null ? 'unavailable' : `${formatSignedOneDecimal(deltaSog15sKnots)} knots`}` },
    { key: 'sog-gun', text: formatSog(sogGunKnots), ariaLabel: `SOG at gun ${sogGunKnots === null ? 'unavailable' : `${formatFixed(sogGunKnots, 1)} knots`}` },
  ]
}

export default function StartFleetTable({ start, ...context }: StartFleetContext & { start?: StartAnalysisRow }) {
  const [expanded, setExpanded] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const { activities, tracks, lines, primaryId, comparisonId } = context
  const startLabel = start?.label
  const startTime = start?.time
  const rows = useMemo(() => startLabel !== undefined && startTime !== undefined
    ? deriveStartFleetRows({ label: startLabel, time: startTime }, { activities, tracks, lines, primaryId, comparisonId }) : [],
  [startLabel, startTime, activities, tracks, lines, primaryId, comparisonId])
  const hasLine = useMemo(() => startLabel !== undefined && startTime !== undefined
    && createStartLineFrame(lines.find((line) => line.label === startLabel && line.time === startTime)) !== null,
  [startLabel, startTime, lines])
  const selected = rows.find(({ activity }) => activity.id === selectedId && activity.id !== primaryId && activity.id !== comparisonId)?.activity
  const visibleRows = expanded ? rows : rows.filter(({ activity }) => activity.id === primaryId || activity.id === comparisonId)
  return <div className="start-fleet">
    {start ? <>
      <div className="start-fleet__controls" role="group" aria-label="Start metrics scope">
        <button type="button" className="maneuver-section__collapse" aria-pressed={!expanded} onClick={() => setExpanded(false)}>P/C</button>
        <button type="button" className="maneuver-section__collapse" aria-pressed={expanded} onClick={() => setExpanded(true)}>Fleet ({rows.length})</button>
      </div>
      <table className="start-analysis-table start-fleet__table" aria-label={`${start.label} Start metrics`}>
        <colgroup><col className="start-fleet__boat-column" /><col /><col />{hasLine && <><col /><col /><col /></>}</colgroup>
        <thead><tr><th scope="col">Boat</th><th scope="col" aria-label="SOG change from 15 seconds before gun to gun in knots">ΔSOG 15s</th><th scope="col" aria-label="SOG at gun in knots">SOG Gun</th>{hasLine && <><th scope="col">Cross</th><th scope="col">Dist</th><th scope="col">Line</th></>}</tr></thead>
        <tbody>{visibleRows.map(({ activity, label, metrics, speed }) => {
          const role = activity.id === context.primaryId ? 'primary' : activity.id === context.comparisonId ? 'comparison' : null
          const roleLabel = role === 'primary' ? 'Primary' : role === 'comparison' ? 'Comparison' : 'fleet boat'
          return <tr key={activity.id} data-start-fleet-activity={activity.id} aria-label={`${label}, ${roleLabel}`} onClick={role ? undefined : () => setSelectedId(activity.id)}>
            <th scope="row" className="start-fleet__boat">
              <span className="start-fleet__identity">
                <span className="start-fleet__role" aria-hidden="true" style={{ color: ACTIVITY_COLORS[role ?? 'contextual'] }}>{role === 'primary' ? 'P' : role === 'comparison' ? 'C' : '●'}</span>
                {role ? <span className="start-fleet__label" title={label} aria-label={label}>{label}</span> :
                  <button type="button" className="start-fleet__label" title={label} aria-label={label} aria-expanded={selectedId === activity.id}>{label}</button>}
              </span>
            </th>
            {speedCells(speed).map((cell) => <td key={cell.key} aria-label={cell.ariaLabel}>{cell.text}</td>)}
            {hasLine && startSummaryCells(metrics).map((cell) => <td key={cell.key} aria-label={cell.ariaLabel}>{cell.text}</td>)}
          </tr>
        })}</tbody>
      </table>
      {expanded && selected && <ContextualActivityAffordance identity={formatActivityIdentity(selected)} onCompare={() => { context.onCompare(selected.id); setSelectedId(null) }} />}
    </> : <p className="wind-context__note">Select a Start to view the fleet.</p>}
  </div>
}
