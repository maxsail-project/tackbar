import type { FleetActivityResult, FleetProgressDelta, FleetReading, FleetReadingReason } from './fleetAnalysis'
import { formatRounded, formatSog } from './numberFormat'
export { formatSogNumber } from './numberFormat'

/**
 * Pure presentation helpers for the Fleet Analysis panel (Issue #307.3): row model, per-reading
 * quality, chart scales, deterministic factual Insights and snapshot validity. Everything here
 * consumes already calculated engine results; nothing recalculates, ranks or infers tactics.
 */

export type FleetRole = 'primary' | 'comparison' | 'contextual'
export type FleetLoad = 'ready' | 'loading' | 'error' | 'unavailable'
export type FleetChartKind = 'progress' | 'delta' | 'sog' | 'distance'

export interface FleetRow {
  id: string
  label: string
  role: FleetRole
  load: FleetLoad
  result: FleetActivityResult
  delta: FleetProgressDelta
}

export function formatSignedMeters(value: number) {
  return `${value > 0 && Math.round(value) !== 0 ? '+' : ''}${formatRounded(value)} m`
}
export const formatMeters = (value: number) => `${formatRounded(value)} m`
/** Signed metres without unit, for matrix cells whose column header carries the unit. */
export const formatSignedNumber = (value: number) => `${value > 0 && Math.round(value) !== 0 ? '+' : ''}${formatRounded(value)}`

const REASONS: Record<FleetReadingReason, string> = {
  'insufficient-duration': 'Interval too short',
  'invalid-bounds': 'Invalid interval',
  'wind-unavailable': 'Wind reference unavailable',
  'no-samples': 'No track samples in the interval',
  'no-supported-evidence': 'No supported track evidence',
  'invalid-timestamps': 'Invalid timestamps',
}
const LOAD_REASONS: Record<Exclude<FleetLoad, 'ready'>, string> = {
  loading: 'Track loading',
  error: 'Track could not be loaded',
  unavailable: 'Track not available',
}
const DELTA_REASONS = {
  'no-reference': 'No Primary reference',
  'reference-not-comparable': 'Primary Total progress is not fully comparable',
  'row-not-comparable': 'Total progress is not fully comparable',
} as const

export interface ReadingQuality { state: 'value' | 'partial' | 'loading' | 'error' | 'unavailable', reason: string | null }

/** Quality by exception: `value` is a normal comparable reading and carries no reason. */
export function describeReading(reading: FleetReading, load: FleetLoad): ReadingQuality {
  if (load !== 'ready') return { state: load, reason: LOAD_REASONS[load] }
  if (reading.value === null) return { state: 'unavailable', reason: REASONS[reading.reason ?? 'no-supported-evidence'] }
  if (reading.status === 'partial') return { state: 'partial', reason: 'Partial: observed part of the interval only' }
  return { state: 'value', reason: null }
}

export function describeDelta(delta: FleetProgressDelta, load: FleetLoad): ReadingQuality | { state: 'reference', reason: null } {
  if (delta.status === 'reference') return { state: 'reference', reason: null }
  if (load !== 'ready') return { state: load, reason: LOAD_REASONS[load] }
  if (delta.status === 'unavailable') return { state: 'unavailable', reason: DELTA_REASONS[delta.reason] }
  return { state: 'value', reason: null }
}

const comparable = (reading: FleetReading, row: FleetRow) => row.load === 'ready' && reading.status === 'comparable' && reading.value !== null

// ---- Chart model ---------------------------------------------------------------------------

export type ChartPart = 'upwind' | 'downwind' | 'value'
export interface ChartSegment { part: ChartPart, from: number, to: number }
export interface ChartRow {
  id: string
  label: string
  role: FleetRole
  state: 'bars' | 'reference' | 'missing'
  segments: ChartSegment[]
  partial: boolean
  /** Concise visible value (Progress shows the net Total). */
  valueText: string
  /** Full breakdown for assistive technology (Progress Upwind / Downwind); null when valueText is complete. */
  detailText: string | null
  /** Net Total for the Progress marker; null when unavailable. */
  total: number | null
  note: string | null
}
export interface FleetChartModel {
  kind: FleetChartKind
  title: string
  unit: string
  domain: { min: number, max: number }
  legend: { part: ChartPart, label: string }[]
  rows: ChartRow[]
}

const CHART_TITLES: Record<FleetChartKind, { title: string, unit: string }> = {
  progress: { title: 'Progress along the wind axis (m): Upwind and Downwind incl. Reach', unit: 'm' },
  delta: { title: 'Total progress delta vs P (m, not race position)', unit: 'm' },
  sog: { title: 'Average SOG (kt)', unit: 'kt' },
  distance: { title: 'Distance sailed (m)', unit: 'm' },
}

function base(row: FleetRow, note: string | null, valueText = '—'): ChartRow {
  return { id: row.id, label: row.label, role: row.role, state: 'missing', segments: [], partial: false, valueText, detailText: null, total: null, note }
}

function finishDomain(min: number, max: number) {
  return max === min ? { min, max: min + 1 } : { min, max }
}

/** Rows keep the table order and identity; values only determine bar geometry, never order. */
export function buildFleetChart(kind: FleetChartKind, rows: readonly FleetRow[]): FleetChartModel {
  const meta = CHART_TITLES[kind]
  let min = 0
  let max = 0
  const out = rows.map((row): ChartRow => {
    const { result } = row
    if (kind === 'progress') {
      const up = describeReading(result.upwindProgressMeters, row.load)
      const down = describeReading(result.downwindProgressMeters, row.load)
      const parts = [
        { part: 'upwind' as const, reading: result.upwindProgressMeters, quality: up },
        { part: 'downwind' as const, reading: result.downwindProgressMeters, quality: down },
      ].filter((p) => p.reading.value !== null && row.load === 'ready')
      if (parts.length === 0) return base(row, up.reason ?? down.reason)
      let pos = 0
      let neg = 0
      const segments = parts.map(({ part, reading }): ChartSegment => {
        const v = reading.value!
        if (v >= 0) { const s = { part, from: pos, to: pos + v }; pos += v; return s }
        const s = { part, from: neg + v, to: neg }
        neg += v
        return s
      })
      min = Math.min(min, neg)
      max = Math.max(max, pos)
      const part = (label: string, reading: FleetReading) => `${label} ${reading.value === null ? '—' : formatSignedMeters(reading.value)}`
      const total = result.totalProgressMeters.value
      const partial = parts.length < 2 || parts.some((p) => p.reading.status === 'partial')
      return {
        ...base(row, partial ? 'Partial: observed part of the interval only' : null),
        state: 'bars', segments, partial, total,
        valueText: `Total ${total === null ? '—' : formatSignedMeters(total)}`,
        detailText: `${part('Upwind', result.upwindProgressMeters)} · ${part('Downwind incl. Reach', result.downwindProgressMeters)}`,
      }
    }
    if (kind === 'delta') {
      const q = describeDelta(row.delta, row.load)
      if (q.state === 'reference') return { ...base(row, null, 'P reference'), state: 'reference' }
      if (row.delta.status !== 'comparable' || row.load !== 'ready') return base(row, q.reason)
      const v = row.delta.meters
      min = Math.min(min, v)
      max = Math.max(max, v)
      return { ...base(row, null, formatSignedMeters(v)), state: 'bars', segments: [{ part: 'value', from: Math.min(0, v), to: Math.max(0, v) }] }
    }
    const reading = kind === 'sog' ? result.avgSogKnots : result.distanceMeters
    const q = describeReading(reading, row.load)
    if (reading.value === null || row.load !== 'ready') return base(row, q.reason)
    max = Math.max(max, reading.value)
    return {
      ...base(row, q.reason, kind === 'sog' ? formatSog(reading.value) : formatMeters(reading.value)),
      state: 'bars', segments: [{ part: 'value', from: 0, to: reading.value }], partial: q.state === 'partial',
    }
  })
  if (kind === 'delta') {
    // Zero-centred and symmetric about the P reference, so equal gains and losses look equal.
    const extent = Math.max(Math.abs(min), Math.abs(max)) || 1
    min = -extent
    max = extent
  }
  return {
    kind, ...meta, domain: finishDomain(min, max), rows: out,
    legend: kind === 'progress' ? [{ part: 'upwind', label: 'Upwind' }, { part: 'downwind', label: 'Downwind incl. Reach' }] : [],
  }
}

// ---- Plot geometry -------------------------------------------------------------------------

/** Width of the shared plot region in plot units; bars and axis ticks both use this 0–100 scale. */
export const PLOT_WIDTH = 100

/** The one numeric transform from a chart value to a plot position (0 = domain min, PLOT_WIDTH = domain max). */
export function plotPosition(domain: { min: number, max: number }, value: number) {
  const span = domain.max - domain.min
  if (span <= 0) return 0
  return Math.min(PLOT_WIDTH, Math.max(0, ((value - domain.min) / span) * PLOT_WIDTH))
}

export function segmentGeometry(domain: { min: number, max: number }, segment: ChartSegment) {
  const x = plotPosition(domain, segment.from)
  return { x, width: plotPosition(domain, segment.to) - x }
}

export interface ChartTick { value: number, position: number, label: string, anchor: 'start' | 'middle' | 'end' }

const NEAR_ZERO_PERCENT = 16
const EDGE_PERCENT = 10

function tickLabel(kind: FleetChartKind, value: number) {
  if (kind === 'sog') return formatSog(value)
  if (kind === 'distance') return formatMeters(value)
  if (value === 0) return kind === 'delta' ? 'P · 0 m' : '0 m'
  return formatSignedMeters(value)
}

/** Axis ticks (domain ends and, when inside the domain, zero) positioned by the bars' own transform. */
export function chartTicks(model: Pick<FleetChartModel, 'kind' | 'domain'>): ChartTick[] {
  const { kind, domain } = model
  const values = [domain.min]
  if (domain.min < 0 && domain.max > 0) values.push(0)
  values.push(domain.max)
  const ticks = values.map((value): ChartTick => {
    const position = plotPosition(domain, value)
    return { value, position, label: tickLabel(kind, value), anchor: position < EDGE_PERCENT ? 'start' : position > PLOT_WIDTH - EDGE_PERCENT ? 'end' : 'middle' }
  })
  const zero = domain.min < 0 && domain.max > 0 ? ticks[1] : null
  // An end label too close to the zero label would overprint it: the zero label wins.
  return ticks.filter((tick) => !zero || tick === zero || Math.abs(tick.position - zero.position) >= NEAR_ZERO_PERCENT)
}

// ---- Insights ------------------------------------------------------------------------------

export interface FleetInsight { key: string, text: string }

const identity = (row: FleetRow) => row.role === 'primary' ? `P ${row.label}` : row.role === 'comparison' ? `C ${row.label}` : row.label
function joinNames(names: string[]) {
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/** Rows whose displayed value equals the extreme's displayed value (ties at display precision). */
function extremeGroup(items: { row: FleetRow, value: number }[], format: (n: number) => string, highest: boolean) {
  const target = items.reduce((best, item) => (highest ? item.value > best : item.value < best) ? item.value : best, items[0].value)
  return { text: format(target), rows: items.filter((item) => format(item.value) === format(target)).map((item) => item.row) }
}

/** Deterministic factual statements about one snapshot; per-metric eligibility, no ranking. */
export function deriveFleetInsights(rows: readonly FleetRow[]): FleetInsight[] {
  const insights: FleetInsight[] = []
  const total = rows.filter((row) => comparable(row.result.totalProgressMeters, row))
    .map((row) => ({ row, value: row.result.totalProgressMeters.value! }))
  if (total.length < 2) {
    insights.push({ key: 'total', text: 'Total progress: not enough comparable Activities to compare.' })
  } else {
    const top = extremeGroup(total, formatSignedMeters, true)
    if (top.rows.length === total.length) {
      insights.push({ key: 'total', text: `Total progress is level across ${total.length} comparable Activities (${top.text}).` })
    } else if (top.rows.length > 1) {
      insights.push({ key: 'total', text: `Most accumulated progress is level between ${joinNames(top.rows.map(identity))} (${top.text}).` })
    } else {
      const [row] = top.rows
      const { upwindProgressMeters: up, downwindProgressMeters: down } = row.result
      const split = up.value !== null && down.value !== null ? `; Upwind ${formatSignedMeters(up.value)}, Downwind incl. Reach ${formatSignedMeters(down.value)}` : ''
      insights.push({ key: 'total', text: `Most accumulated progress: ${identity(row)}, ${top.text}${split}.` })
    }
  }
  const deltas = rows.flatMap((row) => row.delta.status === 'comparable' && row.load === 'ready' ? [{ row, meters: row.delta.meters }] : [])
  if (deltas.length === 0) {
    insights.push({ key: 'delta', text: 'Versus P: no comparable Total progress delta available.' })
  } else {
    const entry = ({ row, meters }: { row: FleetRow, meters: number }) => `${identity(row)} (${formatSignedMeters(meters)})`
    const gains = deltas.filter((d) => Math.round(d.meters) > 0)
    const losses = deltas.filter((d) => Math.round(d.meters) < 0)
    const level = deltas.filter((d) => Math.round(d.meters) === 0)
    if (gains.length) insights.push({ key: 'gains', text: `Gains versus P: ${joinNames(gains.map(entry))}.` })
    if (losses.length) insights.push({ key: 'losses', text: `Losses versus P: ${joinNames(losses.map(entry))}.` })
    if (level.length) insights.push({ key: 'level', text: `Level with P at displayed precision: ${joinNames(level.map(({ row }) => identity(row)))}.` })
  }
  const sog = rows.filter((row) => comparable(row.result.avgSogKnots, row)).map((row) => ({ row, value: row.result.avgSogKnots.value! }))
  if (sog.length < 2) {
    insights.push({ key: 'sog', text: 'Average SOG: not enough comparable Activities to compare.' })
  } else {
    const top = extremeGroup(sog, formatSog, true)
    insights.push({
      key: 'sog',
      text: top.rows.length === sog.length ? `Average SOG is level across ${sog.length} comparable Activities (${top.text}).`
        : `Highest average SOG${top.rows.length > 1 ? ' is level between' : ':'} ${joinNames(top.rows.map(identity))} (${top.text}).`,
    })
  }
  const distance = rows.filter((row) => comparable(row.result.distanceMeters, row)).map((row) => ({ row, value: row.result.distanceMeters.value! }))
  if (distance.length < 2) {
    insights.push({ key: 'distance', text: 'Distance: not enough comparable Activities to compare.' })
  } else {
    const longest = extremeGroup(distance, formatMeters, true)
    const shortest = extremeGroup(distance, formatMeters, false)
    insights.push({
      key: 'distance',
      text: longest.text === shortest.text ? `Distance is level across ${distance.length} comparable Activities (${longest.text}).`
        : `Longest distance: ${joinNames(longest.rows.map(identity))} (${longest.text}). Shortest distance: ${joinNames(shortest.rows.map(identity))} (${shortest.text}).`,
    })
  }
  return insights
}

// ---- Snapshot validity ---------------------------------------------------------------------

/** Everything a retained paused snapshot depends on; any change suppresses it during Play. */
export interface FleetSnapshotInputs {
  scope: 'window' | 'pause'
  start: number
  windowEnd: number
  windKey: string
  primaryId: string
  comparisonId: string | null
  ids: readonly string[]
  /** Displayed identities (with duplicate suffixes); a change suppresses a retained snapshot. */
  labels: readonly string[]
  loads: readonly string[]
  samples: readonly unknown[]
}

const sameList = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((item, i) => item === b[i])

export function isFleetSnapshotValid(snapshot: FleetSnapshotInputs, current: FleetSnapshotInputs) {
  return snapshot.scope === current.scope && snapshot.start === current.start && snapshot.windowEnd === current.windowEnd
    && snapshot.windKey === current.windKey && snapshot.primaryId === current.primaryId && snapshot.comparisonId === current.comparisonId
    && sameList(snapshot.ids, current.ids) && sameList(snapshot.labels, current.labels) && sameList(snapshot.loads, current.loads) && sameList(snapshot.samples, current.samples)
}
