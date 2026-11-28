import { useState } from 'react'
import { ACTIVITY_COLORS } from '../config/activityColors'
import type { SessionActivity } from '../types/session'
import type { ActivityTrack } from '../types/track'
import { buildActivityDisplayLabels, formatActivityIdentity } from '../utils/activityLabel'
import { createStartLineFrame, deriveStartActivityMetrics, prepareStartSamples, UNAVAILABLE_START_METRICS, type StartAnalysisRow } from '../utils/startAnalysis'
import type { SessionStartLine } from '../utils/sessionStartLines'
import { ContextualActivityAffordance } from './ContextualActivityAffordance'
import { startSummaryCells } from '../utils/startSummaryFormat'
import { formatGpsTime } from '../utils/replay'

export interface StartFleetContext {
  activities: SessionActivity[]
  tracks: ReadonlyMap<string, ActivityTrack>
  lines: readonly SessionStartLine[]
  primaryId: string
  comparisonId: string | null
  onCompare: (activityId: string) => void
}

/** The bounded #250 fleet reading uses exactly the #38 summary calculation. */
export function deriveStartFleetRows(start: Pick<StartAnalysisRow, 'label' | 'time'>, context: Pick<StartFleetContext, 'activities' | 'tracks' | 'lines'>) {
  const labels = buildActivityDisplayLabels(context.activities).summaryLabels
  const frame = createStartLineFrame(context.lines.find((line) => line.label === start.label && line.time === start.time))
  return context.activities.map((activity) => {
    const track = context.tracks.get(activity.id)
    return {
      activity,
      label: labels.get(activity.id)!,
      metrics: track ? deriveStartActivityMetrics(prepareStartSamples(track.samples), frame, start.time) : { ...UNAVAILABLE_START_METRICS },
    }
  }).sort((a, b) => a.label.localeCompare(b.label) || a.activity.id.localeCompare(b.activity.id))
}

export default function StartFleetTable({ start, ...context }: StartFleetContext & { start?: StartAnalysisRow }) {
  const [expanded, setExpanded] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = context.activities.find((activity) => activity.id === selectedId && activity.id !== context.primaryId && activity.id !== context.comparisonId)
  return <div className="start-fleet">
    <button type="button" className="maneuver-section__collapse" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      Fleet ({context.activities.length} boats){start && ` · ${start.label} ${formatGpsTime(start.time)} UTC`}
    </button>
    {expanded && (start ? <>
      <p className="wind-context__note">{start.label} · Fleet</p>
      <table className="start-analysis-table start-fleet__table" aria-label={`${start.label} fleet at the gun`}>
        <colgroup><col className="start-fleet__boat-column" /><col /><col /><col /></colgroup>
        <thead><tr><th scope="col">Boat</th><th scope="col">Cross</th><th scope="col">Dist</th><th scope="col">Line</th></tr></thead>
        <tbody>{deriveStartFleetRows(start, context).map(({ activity, label, metrics }) => {
          const role = activity.id === context.primaryId ? 'primary' : activity.id === context.comparisonId ? 'comparison' : null
          return <tr key={activity.id} data-start-fleet-activity={activity.id} onClick={role ? undefined : () => setSelectedId(activity.id)}>
            <th scope="row" className="start-fleet__boat">
              {role && <span style={{ color: ACTIVITY_COLORS[role] }}>{role === 'primary' ? 'P' : 'C'} </span>}
              {role ? <span className="start-fleet__label" title={label} aria-label={label}>{label}</span> :
                <button type="button" className="start-fleet__label" title={label} aria-label={label} aria-expanded={selectedId === activity.id}>{label}</button>}
            </th>
            {startSummaryCells(metrics).map((cell) => <td key={cell.key} aria-label={cell.ariaLabel}>{cell.text}</td>)}
          </tr>
        })}</tbody>
      </table>
      {selected && <ContextualActivityAffordance identity={formatActivityIdentity(selected)} onCompare={() => { context.onCompare(selected.id); setSelectedId(null) }} />}
    </> : <p className="wind-context__note">Select a Start to view the fleet.</p>)}
  </div>
}
