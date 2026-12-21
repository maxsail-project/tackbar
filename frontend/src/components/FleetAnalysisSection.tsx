import { useEffect, useMemo, useRef, useState } from 'react'
import { ACTIVITY_COLORS } from '../config/activityColors'
import { FLEET_ANALYSIS_CONFIG } from '../config/fleetAnalysis'
import type { SessionActivity } from '../types/session'
import type { ActivityTrack } from '../types/track'
import { formatActivityIdentity, formatActivitySelectorIdentity } from '../utils/activityLabel'
import type { AnalysisWindowRange } from '../utils/analysisWindow'
import { calculateFleetAnalysis, deriveFleetProgressDeltas, evaluateFleetWind, type FleetActivityResult, type FleetReading } from '../utils/fleetAnalysis'
import { formatRounded, formatSog } from '../utils/numberFormat'
import { formatGpsTime } from '../utils/replay'
import type { TwdReference } from '../utils/twdReference'
import { formatTwdDegrees, type TwdPresentation } from '../utils/twdPresentation'
import { formatTwdSource, type EffectiveTwd } from '../utils/windContext'
import { ContextualActivityAffordance } from './ContextualActivityAffordance'
import { TwdDetail, TwdStepper } from './TwdControl'

type LoadStatus = 'idle' | 'loading' | 'ready' | 'not-found' | 'error'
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
  const cache = useRef(new Map<string, CacheEntry>())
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
  const results = useMemo(() => {
    if (!eligible) return []
    return ordered.map(({ activity }) => {
      const samples = props.tracks.get(activity.id)?.samples ?? null
      const prior = cache.current.get(activity.id)
      if (prior && prior.samples === samples && prior.start === props.window.start && prior.end === end && prior.windKey === windKey) return prior.result
      const result = calculateFleetAnalysis([{ activity_id: activity.id, samples }], { start: props.window.start, end }, props.effectiveTwd).activities[0]
      cache.current.set(activity.id, { samples, start: props.window.start, end, windKey, result })
      return result
    })
  }, [eligible, ordered, props.tracks, props.window.start, end, windKey, props.effectiveTwd])
  const deltas = useMemo(() => deriveFleetProgressDeltas(results, props.primaryId), [results, props.primaryId])
  const selected = ordered.find(({ activity }) => activity.id === selectedId && activity.id !== props.primaryId && activity.id !== props.comparisonId)
  const value = props.twdPresentation.displayDegrees === null ? '—' : formatTwdDegrees(props.twdPresentation.displayDegrees)
  const reading = (item: FleetReading, format: (n: number) => string, load: string) => {
    const quality = load !== 'ready' ? load : item.status === 'comparable' ? 'Comparable coverage' : item.status === 'partial' ? 'Partial data' : `Unavailable: ${item.reason?.replaceAll('-', ' ') ?? 'no evidence'}`
    return <span aria-label={`${item.value === null ? quality : format(item.value)}; ${quality}`} title={quality}>{load === 'loading' ? 'Loading' : item.value === null ? '—' : format(item.value)}{load === 'error' && <small>error</small>}{load === 'ready' && item.value !== null && <small>{item.status === 'partial' ? 'partial' : 'comparable'}</small>}</span>
  }
  const signed = (n: number) => `${n > 0 && Math.round(n) !== 0 ? '+' : ''}${formatRounded(n)} m`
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
      {props.playing ? <p>Pause replay to view Fleet analysis.</p> : props.coveragePending ? <p>Loading selected Activity tracks.</p> : !restricted ? <p>Select an Analysis Window to view Fleet analysis.</p> : duration < FLEET_ANALYSIS_CONFIG.minAnalysisSeconds ? <p>Insufficient analysis time. Select at least 2 minutes.</p> : !props.expanded ? null : <>
        <p>Analysed: {formatGpsTime(props.window.start)}–{formatGpsTime(end)} UTC · {Math.floor(duration / 60)} min {Math.floor(duration % 60)} s</p>
        {evaluateFleetWind(props.effectiveTwd, { start: props.window.start, end }).status === 'unavailable' && <p>Wind reference unavailable for this interval; progress and delta are unavailable.</p>}
        <p className="wind-context__note">Progress is accumulated along the wind axis; delta is relative to P, not race position. Quality describes coverage and availability.</p>
        <table className="start-analysis-table fleet-analysis__table" aria-label="Fleet analysis"><thead><tr><th>Boat</th><th>Upwind</th><th>Downwind incl Reach</th><th>Total</th><th>Delta vs P</th><th>Distance</th><th>Avg SOG</th></tr></thead><tbody>
          {ordered.map(({ activity, label }, index) => {
            const role = activity.id === props.primaryId ? 'primary' : activity.id === props.comparisonId ? 'comparison' : null
            const status = role === 'primary' ? props.primaryStatus : role === 'comparison' ? props.comparisonStatus : props.tracks.has(activity.id) ? 'ready' : props.unavailable.get(activity.id) ?? 'loading'
            const load = status === 'ready' ? 'ready' : status === 'loading' || status === 'idle' ? 'loading' : status === 'error' ? 'error' : 'unavailable'
            const result = results[index]
            const delta = deltas[index]
            return <tr key={activity.id} data-fleet-activity={activity.id}><th scope="row" data-label="Boat"><span className="start-fleet__identity"><span className="start-fleet__role" aria-label={role === 'primary' ? 'Primary' : role === 'comparison' ? 'Comparison' : 'Contextual Activity'} style={{ color: ACTIVITY_COLORS[role ?? 'contextual'] }}>{role === 'primary' ? 'P' : role === 'comparison' ? 'C' : '●'}</span> {role ? <span className="start-fleet__label" title={label}>{label}</span> : <button type="button" className="start-fleet__label" title={label} aria-label={label} aria-expanded={selectedId === activity.id} onClick={() => setSelectedId(selectedId === activity.id ? null : activity.id)}>{label}</button>}</span></th>
              <td data-label="Upwind">{reading(result.upwindProgressMeters, signed, load)}</td><td data-label="Downwind incl Reach">{reading(result.downwindProgressMeters, signed, load)}</td><td data-label="Total">{reading(result.totalProgressMeters, signed, load)}</td>
              <td data-label="Delta vs P" aria-label={delta.status === 'reference' ? 'Primary reference' : delta.status === 'comparable' ? `${signed(delta.meters)}; comparable coverage` : 'Unavailable comparison'}>{delta.status === 'reference' ? 'Reference' : delta.status === 'comparable' ? <>{signed(delta.meters)}<small>comparable</small></> : '—'}</td>
              <td data-label="Distance">{reading(result.distanceMeters, (n) => `${formatRounded(n)} m`, load)}</td><td data-label="Avg SOG">{reading(result.avgSogKnots, formatSog, load)}</td></tr>
          })}
        </tbody></table>
        {selected && <ContextualActivityAffordance identity={formatActivityIdentity(selected.activity)} onCompare={() => { props.onCompare(selected.activity.id); setSelectedId(null) }} />}
      </>}
    </div>
  </section>
}
