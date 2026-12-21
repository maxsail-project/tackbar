import { useEffect, useMemo, useRef, useState } from 'react'
import { ACTIVITY_COLORS } from '../config/activityColors'
import { FLEET_ANALYSIS_CONFIG } from '../config/fleetAnalysis'
import type { SessionActivity } from '../types/session'
import type { ActivityTrack } from '../types/track'
import { formatActivityIdentity, formatActivitySelectorIdentity } from '../utils/activityLabel'
import type { AnalysisWindowRange } from '../utils/analysisWindow'
import { calculateFleetAnalysis, deriveFleetProgressDeltas, evaluateFleetWind, type FleetActivityResult } from '../utils/fleetAnalysis'
import {
  buildFleetChart, deriveFleetInsights, describeDelta, describeReading, formatMeters, formatSignedMeters, isFleetSnapshotValid,
  type FleetChartKind, type FleetInsight, type FleetLoad, type FleetRole, type FleetRow, type FleetSnapshotInputs, type ReadingQuality,
} from '../utils/fleetPresentation'
import { formatSog } from '../utils/numberFormat'
import { formatGpsTime } from '../utils/replay'
import type { TwdReference } from '../utils/twdReference'
import { formatTwdDegrees, type TwdPresentation } from '../utils/twdPresentation'
import { formatTwdSource, type EffectiveTwd } from '../utils/windContext'
import FleetChart from './FleetChart'
import { ContextualActivityAffordance } from './ContextualActivityAffordance'
import { TwdDetail, TwdStepper } from './TwdControl'

type LoadStatus = 'idle' | 'loading' | 'ready' | 'not-found' | 'error'
interface Snapshot { inputs: FleetSnapshotInputs, start: number, end: number, scope: 'window' | 'pause', rows: FleetRow[], insights: FleetInsight[], windUnavailable: boolean }
const CHARTS: { kind: FleetChartKind, label: string }[] = [{ kind: 'progress', label: 'Progress' }, { kind: 'delta', label: 'Delta vs P' }, { kind: 'sog', label: 'Avg SOG' }, { kind: 'distance', label: 'Distance' }]
type CacheEntry = { samples: ActivityTrack['samples'] | null, start: number, end: number, windKey: string, result: FleetActivityResult }

export default function FleetAnalysisSection(props: {
  expanded: boolean, activities: SessionActivity[], tracks: ReadonlyMap<string, ActivityTrack>, unavailable: ReadonlyMap<string, 'not-found' | 'error'>
  primaryId: string, comparisonId: string | null, primaryStatus: LoadStatus, comparisonStatus: LoadStatus
  window: AnalysisWindowRange, availableRange: AnalysisWindowRange | null, playbackTime: number, playing: boolean, coveragePending?: boolean
  effectiveTwd: EffectiveTwd | null, twdReference: TwdReference, twdPresentation: TwdPresentation
  onTwdStep: (step: -5 | 5) => void, onTwdReset: () => void, onCompare: (id: string) => void
}) {
  const [scope, setScope] = useState<'window' | 'pause'>('pause')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState(false)
  const detailRef = useRef<HTMLDivElement>(null)
  const [chart, setChart] = useState<FleetChartKind>('progress')
  const cache = useRef(new Map<string, CacheEntry>())
  const snapshot = useRef<Snapshot | null>(null)
  useEffect(() => {
    if (!detail) return
    const dismiss = (event: Event) => { if (event.target instanceof Node && !detailRef.current?.contains(event.target)) setDetail(false) }
    document.addEventListener('pointerdown', dismiss, true)
    document.addEventListener('click', dismiss, true)
    return () => { document.removeEventListener('pointerdown', dismiss, true); document.removeEventListener('click', dismiss, true) }
  }, [detail])
  useEffect(() => { if (!props.expanded) setDetail(false) }, [props.expanded])
  const ordered = useMemo(() => {
    const rows = props.activities.map((activity) => ({ activity, label: formatActivitySelectorIdentity(activity) }))
      .sort((a, b) => a.label.localeCompare(b.label) || Date.parse(a.activity.start_time) - Date.parse(b.activity.start_time) || a.activity.id.localeCompare(b.activity.id))
    const counts = new Map<string, number>()
    const indices = new Map<string, number>()
    rows.forEach(({ label }) => counts.set(label, (counts.get(label) ?? 0) + 1))
    const labeled = rows.map((row) => {
      if (counts.get(row.label) === 1) return row
      const index = (indices.get(row.label) ?? 0) + 1
      indices.set(row.label, index)
      return { ...row, label: `${row.label} #${index}` }
    })
    const role = (id: string) => id === props.primaryId ? 0 : id === props.comparisonId ? 1 : 2
    return labeled.sort((a, b) => role(a.activity.id) - role(b.activity.id))
  }, [props.activities, props.primaryId, props.comparisonId])
  const restricted = props.availableRange !== null && (props.window.start > props.availableRange.start || props.window.end < props.availableRange.end)
  const end = scope === 'window' ? props.window.end : props.playbackTime
  const duration = (end - props.window.start) / 1000
  const eligible = props.expanded && !props.playing && !props.coveragePending && restricted && duration >= FLEET_ANALYSIS_CONFIG.minAnalysisSeconds
  const windKey = JSON.stringify(props.effectiveTwd)
  const rowInfo = ordered.map(({ activity, label }) => {
    const role: FleetRole = activity.id === props.primaryId ? 'primary' : activity.id === props.comparisonId ? 'comparison' : 'contextual'
    const status = role === 'primary' ? props.primaryStatus : role === 'comparison' ? props.comparisonStatus : props.tracks.has(activity.id) ? 'ready' : props.unavailable.get(activity.id) ?? 'loading'
    const load: FleetLoad = status === 'ready' ? 'ready' : status === 'loading' || status === 'idle' ? 'loading' : status === 'error' ? 'error' : 'unavailable'
    return { id: activity.id, label, role, load, samples: props.tracks.get(activity.id)?.samples ?? null }
  })
  const inputs: FleetSnapshotInputs = {
    scope, start: props.window.start, windowEnd: props.window.end, windKey, primaryId: props.primaryId, comparisonId: props.comparisonId,
    ids: rowInfo.map((row) => row.id), loads: rowInfo.map((row) => `${row.role}:${row.load}`), samples: rowInfo.map((row) => row.samples),
  }
  // Calculations run only for an open, paused, eligible interval. That result is the snapshot every
  // presentation reads; while playing it is kept only if every input is unchanged.
  const live = useMemo<Snapshot | null>(() => {
    if (!eligible) return null
    const results = rowInfo.map(({ id, samples }) => {
      const prior = cache.current.get(id)
      if (prior && prior.samples === samples && prior.start === props.window.start && prior.end === end && prior.windKey === windKey) return prior.result
      const result = calculateFleetAnalysis([{ activity_id: id, samples }], { start: props.window.start, end }, props.effectiveTwd).activities[0]
      cache.current.set(id, { samples, start: props.window.start, end, windKey, result })
      return result
    })
    const deltas = deriveFleetProgressDeltas(results, props.primaryId)
    const rows = rowInfo.map(({ id, label, role, load }, index): FleetRow => ({ id, label, role, load, result: results[index], delta: deltas[index] }))
    return {
      inputs, start: props.window.start, end, scope, rows, insights: deriveFleetInsights(rows),
      windUnavailable: evaluateFleetWind(props.effectiveTwd, { start: props.window.start, end }).status === 'unavailable',
    }
  }, [eligible, ordered, props.tracks, props.unavailable, props.primaryId, props.comparisonId, props.primaryStatus, props.comparisonStatus, scope, props.window.start, props.window.end, end, windKey, props.effectiveTwd])
  if (!props.playing) snapshot.current = live
  else if (snapshot.current && !(restricted && isFleetSnapshotValid(snapshot.current.inputs, inputs))) snapshot.current = null
  const shown = snapshot.current
  const chartModel = useMemo(() => shown ? buildFleetChart(chart, shown.rows) : null, [shown, chart])
  const selected = ordered.find(({ activity }) => activity.id === selectedId && activity.id !== props.primaryId && activity.id !== props.comparisonId)
  const value = props.twdPresentation.displayDegrees === null ? '—' : formatTwdDegrees(props.twdPresentation.displayDegrees)
  const cell = (quality: ReadingQuality, text: string, label: string) => <>
    {quality.state === 'loading' ? 'Loading' : quality.state === 'error' ? 'Error' : quality.state === 'unavailable' ? '—' : text}
    {quality.state === 'partial' && <small>Partial</small>}
    {quality.reason && <span className="fleet-analysis__sr-only">{`${label}: ${quality.reason}`}</span>}
  </>
  const notes = shown ? shown.rows.flatMap((row) => {
    const entries: [string, ReadingQuality][] = [['Upwind', describeReading(row.result.upwindProgressMeters, row.load)], ['Downwind incl Reach', describeReading(row.result.downwindProgressMeters, row.load)], ['Total', describeReading(row.result.totalProgressMeters, row.load)], ['Delta vs P', describeDelta(row.delta, row.load) as ReadingQuality], ['Distance', describeReading(row.result.distanceMeters, row.load)], ['Avg SOG', describeReading(row.result.avgSogKnots, row.load)]]
    return entries.filter(([, q]) => q.reason).map(([metric, q]) => `${row.label} · ${metric}: ${q.reason}`)
  }) : []
  const interval = shown ? `${formatGpsTime(shown.start)}–${formatGpsTime(shown.end)} UTC · ${Math.floor((shown.end - shown.start) / 60000)} min ${Math.floor(((shown.end - shown.start) / 1000) % 60)} s` : ''
  return <section className="content-section fleet-analysis" data-analysis-panel="fleet" aria-labelledby="analysis-fleet-button">
    <div id="analysis-fleet-panel" hidden={!props.expanded}>
      <div className="start-fleet__controls" role="group" aria-label="Fleet analysis interval">
        <button type="button" className="maneuver-section__collapse" aria-pressed={scope === 'window'} onClick={() => setScope('window')}>Window</button>
        <button type="button" className="maneuver-section__collapse" aria-pressed={scope === 'pause'} onClick={() => setScope('pause')}>To pause</button>
      </div>
      <div className="wind-context__twd" ref={detailRef}>
        <div className="map-navigation-group wind-context__twd-stepper" role="group" aria-label="Adjust TWD">
          <TwdStepper onStep={props.onTwdStep} decreaseLabel="Decrease TWD by 5°" increaseLabel="Increase TWD by 5°" value={<button type="button" className="map-bearing__value" aria-label={`TWD ${value}. Show wind reference details`} aria-expanded={detail} aria-controls="fleet-twd-detail" onClick={() => setDetail(!detail)}><span>TWD</span><strong>{value}</strong></button>} />
        </div>
        <span className="wind-context__reference">{props.effectiveTwd ? formatTwdSource(props.effectiveTwd.source) : 'Unavailable'}</span>
        {detail && <TwdDetail id="fleet-twd-detail" className="wind-context__twd-detail" reference={props.twdReference} presentation={props.twdPresentation} onAutomatic={() => { props.onTwdReset(); setDetail(false) }} />}
      </div>
      {!shown && (props.playing ? <p>Pause replay to view Fleet analysis.</p> : props.coveragePending ? <p>Loading selected Activity tracks.</p> : !restricted ? <p>Select an Analysis Window to view Fleet analysis.</p> : duration < FLEET_ANALYSIS_CONFIG.minAnalysisSeconds ? <p>Insufficient analysis time. Select at least 2 minutes.</p> : null)}
      {shown && props.expanded && <>
        <p data-fleet-snapshot={props.playing ? 'frozen' : 'live'}>{shown.scope === 'pause' ? 'Snapshot to pause' : 'Snapshot of Window'}: {interval}</p>
        {props.playing && <p>Replay is playing. Showing the last paused snapshot; it refreshes at Pause.</p>}
        {shown.windUnavailable && <p>Wind reference unavailable for this interval; progress and delta are unavailable.</p>}
        <p className="wind-context__note">Progress is accumulated along the wind axis; delta is relative to P, not race position. Partial marks observed-only values; — is unavailable.</p>
        <section className="fleet-insights" aria-label="Fleet insights"><h3>Insights</h3><ul>{shown.insights.map((insight) => <li key={insight.key}>{insight.text}</li>)}</ul></section>
        <div className="start-fleet__controls" role="group" aria-label="Fleet chart">
          {CHARTS.map(({ kind, label }) => <button key={kind} type="button" className="maneuver-section__collapse" aria-pressed={chart === kind} onClick={() => setChart(kind)}>{label}</button>)}
        </div>
        {chartModel && <FleetChart model={chartModel} />}
        <table className="start-analysis-table fleet-analysis__table" aria-label="Fleet analysis" role="table"><thead role="rowgroup"><tr role="row">{['Boat', 'Upwind', 'Downwind incl Reach', 'Total', 'Delta vs P', 'Distance', 'Avg SOG'].map((name) => <th key={name} scope="col" role="columnheader">{name}</th>)}</tr></thead><tbody role="rowgroup">
          {shown.rows.map((row) => {
            const { role, label, result, delta, load } = row
            const roleName = role === 'primary' ? 'Primary' : role === 'comparison' ? 'Comparison' : 'Contextual Activity'
            const deltaQuality = describeDelta(delta, load)
            return <tr role="row" key={row.id} data-fleet-activity={row.id}><th scope="row" role="rowheader" data-label="Boat"><span className="start-fleet__identity"><span className="start-fleet__role" aria-label={roleName} style={{ color: ACTIVITY_COLORS[role] }}>{role === 'primary' ? 'P' : role === 'comparison' ? 'C' : '●'}</span> {role !== 'contextual' ? <span className="start-fleet__label" title={label}>{label}</span> : <button type="button" className="start-fleet__label" title={label} aria-label={label} aria-expanded={selectedId === row.id} onClick={() => setSelectedId(selectedId === row.id ? null : row.id)}>{label}</button>}</span></th>
              {([['Upwind', result.upwindProgressMeters, formatSignedMeters], ['Downwind incl Reach', result.downwindProgressMeters, formatSignedMeters], ['Total', result.totalProgressMeters, formatSignedMeters]] as const).map(([name, reading, format]) => {
                const quality = describeReading(reading, load)
                return <td role="cell" key={name} data-label={name}>{cell(quality, reading.value === null ? '—' : format(reading.value), name)}</td>
              })}
              <td role="cell" data-label="Delta vs P">{deltaQuality.state === 'reference' ? 'Reference' : cell(deltaQuality as ReadingQuality, delta.status === 'comparable' ? formatSignedMeters(delta.meters) : '—', 'Delta vs P')}</td>
              <td role="cell" data-label="Distance">{cell(describeReading(result.distanceMeters, load), result.distanceMeters.value === null ? '—' : formatMeters(result.distanceMeters.value), 'Distance')}</td>
              <td role="cell" data-label="Avg SOG">{cell(describeReading(result.avgSogKnots, load), result.avgSogKnots.value === null ? '—' : formatSog(result.avgSogKnots.value), 'Avg SOG')}</td></tr>
          })}
        </tbody></table>
        {notes.length > 0 && <details className="fleet-analysis__notes"><summary>Data notes ({notes.length})</summary><ul>{notes.map((note) => <li key={note}>{note}</li>)}</ul></details>}
        {selected && <ContextualActivityAffordance identity={formatActivityIdentity(selected.activity)} onCompare={() => { props.onCompare(selected.activity.id); setSelectedId(null) }} />}
      </>}
    </div>
  </section>
}
