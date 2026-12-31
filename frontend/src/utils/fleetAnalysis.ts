import { FLEET_ANALYSIS_CONFIG } from '../config/fleetAnalysis'
import { WIND_CONTEXT_CONFIG } from '../config/windContext'
import type { TrackSample } from '../types/track'
import type { AnalysisWindowRange } from './analysisWindow'
import { bearing, distanceMeters } from './sessionStartLines'
import { calculateSummaryMetrics } from './summaryMetrics'
import { isTrackGapInterval } from './trackGaps'
import {
  classifyWindSector,
  signedTwaDegrees,
  type EffectiveTwd,
} from './windContext'

/**
 * Pure Fleet Analysis engine (Issue #307.1). Per-Activity accumulated, signed progress along the
 * wind axis (Upwind, Downwind including Reaching, Total), Distance and Avg SOG over explicit
 * actual analysed UTC bounds, with metric-specific availability and comparability.
 *
 * Independent of React, replay and UI state. Nothing here ranks Activities or infers race
 * standing; numeric results stay unrounded.
 */

const METERS_PER_NAUTICAL_MILE = 1_852

type WindContextConfig = typeof WIND_CONTEXT_CONFIG
type FleetAnalysisConfig = { readonly minAnalysisSeconds: number }

export type FleetAnalysisStatus = 'ready' | 'insufficient-duration' | 'invalid-bounds'

export type FleetWindUnavailableReason =
  | 'no-wind'
  | 'invalid-wind'
  | 'wind-reference-age'
  | 'not-evaluated'

export type FleetWind =
  | { status: 'available', twd: EffectiveTwd, axes: { upwindDegrees: number, downwindDegrees: number } }
  | { status: 'unavailable', reason: FleetWindUnavailableReason }

export type FleetReadingStatus = 'comparable' | 'partial' | 'unavailable'

export type FleetReadingReason =
  | 'insufficient-duration'
  | 'invalid-bounds'
  | 'wind-unavailable'
  | 'no-samples'
  | 'no-supported-evidence'
  | 'invalid-timestamps'

/**
 * One metric reading. `comparable` readings cover the whole analysed interval within the
 * near-boundary tolerance with no unsupported interval; `partial` readings are observed
 * values over the supported part only (never extrapolated); `unavailable` has `value: null`
 * (missing, not zero).
 */
export interface FleetReading {
  status: FleetReadingStatus
  value: number | null
  reason: FleetReadingReason | null
}

export interface FleetEvidence {
  /** Canonical samples with a valid UTC time inside the analysed bounds (inclusive). */
  samplesInBounds: number
  firstSampleMs: number | null
  lastSampleMs: number | null
  /** First in-bounds sample minus bounds start; null without in-bounds samples. */
  startShortfallSeconds: number | null
  /** Bounds end minus last in-bounds sample; null without in-bounds samples. */
  endShortfallSeconds: number | null
  /** Observed time of supported adjacent intervals for progress (moving plus valid stationary). */
  supportedSeconds: number
  movingSeconds: number
  stationarySeconds: number
  /** `supportedSeconds` ÷ analysed duration; observed time, not moving time. */
  coverageShare: number
  /** In-bounds adjacent intervals longer than the gap threshold. */
  gapCount: number
  /** Unparseable or non-increasing timestamps touching in-bounds samples. */
  timestampBreakCount: number
  /** Invalid positions or missing SOG/COG-while-moving on otherwise continuous intervals. */
  missingEvidenceBreakCount: number
  /** Continuous intervals without a finite `dist` (Distance/Avg SOG evidence only). */
  missingDistanceCount: number
}

export interface FleetActivityResult {
  activityId: string
  upwindProgressMeters: FleetReading
  downwindProgressMeters: FleetReading
  totalProgressMeters: FleetReading
  distanceMeters: FleetReading
  avgSogKnots: FleetReading
  evidence: FleetEvidence
}

export type FleetDeltaUnavailableReason =
  | 'no-reference'
  | 'reference-not-comparable'
  | 'row-not-comparable'

/** Row minus P Total Progress. Positive means more accumulated progress, not a race lead. */
export type FleetProgressDelta =
  | { status: 'comparable', meters: number }
  | { status: 'reference' }
  | { status: 'unavailable', reason: FleetDeltaUnavailableReason }

export interface FleetActivityInput {
  activity_id: string
  /** Canonical samples, or null while the track is loading/unavailable (entry kept, no data). */
  samples: readonly TrackSample[] | null
}

export interface FleetAnalysis {
  status: FleetAnalysisStatus
  bounds: AnalysisWindowRange | null
  durationSeconds: number | null
  minAnalysisSeconds: number
  wind: FleetWind
  /** Same order and length as the input; identity retained even without data. */
  activities: FleetActivityResult[]
  /** Aligned with `activities`; row minus P Total Progress. */
  deltas: FleetProgressDelta[]
}

function isFiniteNumber(value: number | null | undefined): value is number {
  return value !== null && value !== undefined && Number.isFinite(value)
}

function isValidPosition(sample: TrackSample) {
  return Number.isFinite(sample.lat) && Number.isFinite(sample.lon)
    && Math.abs(sample.lat) <= 90 && Math.abs(sample.lon) <= 180
}

function position(sample: TrackSample) {
  return { latitude: sample.lat, longitude: sample.lon }
}

/** Pure eligibility of the actual analysed bounds, including the configurable minimum duration. */
export function evaluateFleetAnalysisBounds(
  bounds: AnalysisWindowRange | null,
  config: FleetAnalysisConfig = FLEET_ANALYSIS_CONFIG,
): FleetAnalysisStatus {
  if (
    bounds === null
    || !Number.isFinite(bounds.start)
    || !Number.isFinite(bounds.end)
    || !(bounds.start < bounds.end)
  ) return 'invalid-bounds'
  return (bounds.end - bounds.start) / 1_000 < config.minAnalysisSeconds ? 'insufficient-duration' : 'ready'
}

/**
 * Shared wind eligibility: one common effective TWD per calculation. A modelled value must lie
 * within the configured age (inclusive) of the actual analysed interval midpoint; a manual
 * value has no age limit.
 */
export function evaluateFleetWind(
  effectiveTwd: EffectiveTwd | null,
  bounds: AnalysisWindowRange,
  windConfig: WindContextConfig = WIND_CONTEXT_CONFIG,
): FleetWind {
  if (effectiveTwd === null) return { status: 'unavailable', reason: 'no-wind' }
  if (!Number.isFinite(effectiveTwd.degrees)) return { status: 'unavailable', reason: 'invalid-wind' }
  if (effectiveTwd.source === 'modelled') {
    const sourceTime = effectiveTwd.sourceTimeUtc === undefined ? Number.NaN : Date.parse(effectiveTwd.sourceTimeUtc)
    const midpoint = bounds.start + (bounds.end - bounds.start) / 2
    if (
      !Number.isFinite(sourceTime)
      || Math.abs(sourceTime - midpoint) > windConfig.progressMaxModelledTwdAgeMinutes * 60_000
    ) return { status: 'unavailable', reason: 'wind-reference-age' }
  }
  const upwindDegrees = ((effectiveTwd.degrees % 360) + 360) % 360
  return {
    status: 'available',
    twd: effectiveTwd,
    axes: { upwindDegrees, downwindDegrees: (upwindDegrees + 180) % 360 },
  }
}

const unavailableReading = (reason: FleetReadingReason): FleetReading => ({
  status: 'unavailable', value: null, reason,
})

const EMPTY_EVIDENCE: FleetEvidence = {
  samplesInBounds: 0,
  firstSampleMs: null,
  lastSampleMs: null,
  startShortfallSeconds: null,
  endShortfallSeconds: null,
  supportedSeconds: 0,
  movingSeconds: 0,
  stationarySeconds: 0,
  coverageShare: 0,
  gapCount: 0,
  timestampBreakCount: 0,
  missingEvidenceBreakCount: 0,
  missingDistanceCount: 0,
}

function unavailableActivity(activityId: string, reason: FleetReadingReason): FleetActivityResult {
  const reading = unavailableReading(reason)
  return {
    activityId,
    upwindProgressMeters: reading,
    downwindProgressMeters: reading,
    totalProgressMeters: reading,
    distanceMeters: reading,
    avgSogKnots: reading,
    evidence: EMPTY_EVIDENCE,
  }
}

type Family = 'upwind' | 'downwind'

/**
 * One Activity over explicit bounds, in a single linear pass over its canonical samples.
 *
 * Only samples inside the bounds take part; no endpoint is invented or extrapolated. Each
 * adjacent in-bounds interval is supported when its UTC times increase, it is not a gap
 * (> gap threshold), both positions are valid and SOG is finite (and COG finite when moving).
 * A supported moving interval belongs to the family of its start sample (Upwind, or Downwind
 * with Reaching mapped into it); contiguous same-family intervals form a run whose signed
 * endpoint displacement is projected on that family's axis. Valid stationary intervals add zero
 * and end a run; anything unsupported breaks continuity, so no run ever spans a break.
 */
export function calculateFleetActivity(
  input: FleetActivityInput,
  bounds: AnalysisWindowRange,
  wind: FleetWind,
  windConfig: WindContextConfig = WIND_CONTEXT_CONFIG,
  config: FleetAnalysisConfig = FLEET_ANALYSIS_CONFIG,
): FleetActivityResult {
  const activityId = input.activity_id
  const status = evaluateFleetAnalysisBounds(bounds, config)
  if (status !== 'ready') return unavailableActivity(activityId, status)
  const samples = input.samples
  if (samples === null || samples.length === 0) return unavailableActivity(activityId, 'no-samples')

  const count = samples.length
  const times = new Float64Array(count)
  const inBoundsSamples: TrackSample[] = []
  let firstMs = Number.POSITIVE_INFINITY
  let lastMs = Number.NEGATIVE_INFINITY
  for (let index = 0; index < count; index += 1) {
    const time = Date.parse(samples[index].utc)
    times[index] = time
    if (time >= bounds.start && time <= bounds.end) {
      inBoundsSamples.push(samples[index])
      if (time < firstMs) firstMs = time
      if (time > lastMs) lastMs = time
    }
  }
  const samplesInBounds = inBoundsSamples.length
  if (samplesInBounds === 0) return unavailableActivity(activityId, 'no-samples')

  const inBounds = (time: number) => time >= bounds.start && time <= bounds.end
  const windAvailable = wind.status === 'available'
  const twdDegrees = wind.status === 'available' ? wind.twd.degrees : Number.NaN
  const progress = { upwind: 0, downwind: 0 }
  let run: { family: Family, from: TrackSample, to: TrackSample, endIndex: number } | null = null

  const flushRun = () => {
    if (run === null || wind.status !== 'available') {
      run = null
      return
    }
    const from = position(run.from)
    const to = position(run.to)
    const meters = distanceMeters(from, to)
    if (meters > 0) {
      const axis = run.family === 'upwind' ? wind.axes.upwindDegrees : wind.axes.downwindDegrees
      progress[run.family] += meters * Math.cos((bearing(from, to) - axis) * Math.PI / 180)
    }
    run = null
  }

  let gapCount = 0
  let timestampBreakCount = 0
  let missingEvidenceBreakCount = 0
  let missingDistanceCount = 0
  let supportedSeconds = 0
  let movingSeconds = 0
  let stationarySeconds = 0
  let supportedIntervals = 0
  let distanceSupportedIntervals = 0
  let distanceSupportedSeconds = 0

  for (let index = 0; index + 1 < count; index += 1) {
    const startMs = times[index]
    const endMs = times[index + 1]
    const startFinite = Number.isFinite(startMs)
    const endFinite = Number.isFinite(endMs)

    if (!startFinite || !endFinite) {
      // An unparseable timestamp next to an in-bounds sample breaks support (conservative).
      if ((startFinite && inBounds(startMs)) || (endFinite && inBounds(endMs))) timestampBreakCount += 1
      flushRun()
      continue
    }
    const startIn = inBounds(startMs)
    const endIn = inBounds(endMs)
    if (!(endMs > startMs)) {
      if (startIn || endIn) timestampBreakCount += 1
      flushRun()
      continue
    }
    if (!startIn || !endIn) {
      flushRun()
      continue
    }
    if (isTrackGapInterval(startMs, endMs)) {
      gapCount += 1
      flushRun()
      continue
    }

    const seconds = (endMs - startMs) / 1_000
    const sample = samples[index]
    const next = samples[index + 1]

    if (Number.isFinite(next.dist)) {
      distanceSupportedIntervals += 1
      distanceSupportedSeconds += seconds
    } else {
      missingDistanceCount += 1
    }

    const moving = isFiniteNumber(sample.sog) && sample.sog >= windConfig.movingMinSogKnots
    const supported = isValidPosition(sample) && isValidPosition(next)
      && isFiniteNumber(sample.sog) && (!moving || isFiniteNumber(sample.cog))
    if (!supported) {
      missingEvidenceBreakCount += 1
      flushRun()
      continue
    }

    supportedIntervals += 1
    supportedSeconds += seconds
    if (!moving) {
      stationarySeconds += seconds
      flushRun()
      continue
    }
    movingSeconds += seconds
    if (!windAvailable) continue

    const twa = signedTwaDegrees(twdDegrees, sample.cog)!
    // Reaching is mapped into Downwind before runs are formed.
    const family: Family = classifyWindSector(twa, windConfig) === 'upwind' ? 'upwind' : 'downwind'
    if (run !== null && run.family === family && run.endIndex === index) {
      run.to = next
      run.endIndex = index + 1
    } else {
      flushRun()
      run = { family, from: sample, to: next, endIndex: index + 1 }
    }
  }
  flushRun()

  const durationSeconds = (bounds.end - bounds.start) / 1_000
  const startShortfallSeconds = (firstMs - bounds.start) / 1_000
  const endShortfallSeconds = (bounds.end - lastMs) / 1_000
  const tolerance = windConfig.sameInstantMaxSeconds
  const nearBoundaries = startShortfallSeconds <= tolerance && endShortfallSeconds <= tolerance
  const evidence: FleetEvidence = {
    samplesInBounds,
    firstSampleMs: firstMs,
    lastSampleMs: lastMs,
    startShortfallSeconds,
    endShortfallSeconds,
    supportedSeconds,
    movingSeconds,
    stationarySeconds,
    coverageShare: supportedSeconds / durationSeconds,
    gapCount,
    timestampBreakCount,
    missingEvidenceBreakCount,
    missingDistanceCount,
  }

  const reading = (
    available: boolean,
    comparable: boolean,
    value: () => number | null,
    reason: FleetReadingReason,
  ): FleetReading => {
    if (!available) return unavailableReading(reason)
    const resolved = value()
    if (resolved === null) return unavailableReading('no-supported-evidence')
    return { status: comparable ? 'comparable' : 'partial', value: resolved, reason: null }
  }

  // Progress: needs eligible wind and at least one supported interval.
  const progressComparable = samplesInBounds >= 2 && gapCount === 0 && timestampBreakCount === 0
    && missingEvidenceBreakCount === 0 && nearBoundaries
  const progressAvailable = windAvailable && supportedIntervals > 0
  const progressReason: FleetReadingReason = windAvailable ? 'no-supported-evidence' : 'wind-unavailable'
  const upwind = reading(progressAvailable, progressComparable, () => progress.upwind, progressReason)
  const downwind = reading(progressAvailable, progressComparable, () => progress.downwind, progressReason)
  const total = reading(progressAvailable, progressComparable, () => progress.upwind + progress.downwind, progressReason)

  // Distance and Avg SOG: reuse Summary over the in-bounds samples, independent of wind.
  const distanceAvailable = timestampBreakCount === 0 && samplesInBounds >= 2 && distanceSupportedIntervals > 0
  const distanceComparable = gapCount === 0 && timestampBreakCount === 0 && missingDistanceCount === 0
    && samplesInBounds >= 2 && nearBoundaries
  const distanceReason: FleetReadingReason = timestampBreakCount > 0 ? 'invalid-timestamps' : 'no-supported-evidence'
  const summary = distanceAvailable ? calculateSummaryMetrics(inBoundsSamples, bounds) : null
  const distance = reading(distanceAvailable, distanceComparable, () => summary!.distanceMeters, distanceReason)
  // Summary's denominator spans every non-gap interval, so with intervals lacking `dist` it would
  // dilute the speed (missing is not zero distance): use only the time that carries distance.
  // Complete evidence keeps Summary's own value.
  const avgSogValue = () => {
    if (missingDistanceCount === 0) return summary!.avgSogKnots
    return distanceSupportedSeconds > 0
      ? summary!.distanceMeters / METERS_PER_NAUTICAL_MILE / (distanceSupportedSeconds / 3_600)
      : null
  }
  const avgSog = reading(distanceAvailable, distanceComparable, avgSogValue, distanceReason)

  return {
    activityId,
    upwindProgressMeters: upwind,
    downwindProgressMeters: downwind,
    totalProgressMeters: total,
    distanceMeters: distance,
    avgSogKnots: avgSog,
    evidence,
  }
}

/**
 * Row-minus-P Total Progress, derived separately from the per-Activity results so unchanged
 * calculations can be reused when only the Primary changes. Only comparable operands produce a
 * delta; the Primary row itself is the reference.
 */
export function deriveFleetProgressDeltas(
  activities: readonly FleetActivityResult[],
  primaryActivityId: string | null,
): FleetProgressDelta[] {
  const primary = primaryActivityId === null
    ? undefined
    : activities.find((activity) => activity.activityId === primaryActivityId)
  return activities.map((row): FleetProgressDelta => {
    if (primary === undefined) return { status: 'unavailable', reason: 'no-reference' }
    if (row === primary) return { status: 'reference' }
    if (primary.totalProgressMeters.status !== 'comparable') {
      return { status: 'unavailable', reason: 'reference-not-comparable' }
    }
    if (row.totalProgressMeters.status !== 'comparable') {
      return { status: 'unavailable', reason: 'row-not-comparable' }
    }
    return { status: 'comparable', meters: row.totalProgressMeters.value! - primary.totalProgressMeters.value! }
  })
}

/**
 * Fleet Analysis over explicit actual analysed bounds and one shared effective TWD. The same
 * bounds serve both temporal scopes (whole window, or window start to the paused time).
 */
export function calculateFleetAnalysis(
  activities: readonly FleetActivityInput[],
  bounds: AnalysisWindowRange | null,
  effectiveTwd: EffectiveTwd | null,
  primaryActivityId: string | null = null,
  config: FleetAnalysisConfig = FLEET_ANALYSIS_CONFIG,
  windConfig: WindContextConfig = WIND_CONTEXT_CONFIG,
): FleetAnalysis {
  const status = evaluateFleetAnalysisBounds(bounds, config)
  if (status !== 'ready' || bounds === null) {
    const results = activities.map((activity) => unavailableActivity(
      activity.activity_id,
      status === 'ready' ? 'invalid-bounds' : status,
    ))
    const shortBounds = status === 'insufficient-duration' ? bounds : null
    return {
      status: status === 'ready' ? 'invalid-bounds' : status,
      bounds: shortBounds,
      durationSeconds: shortBounds === null ? null : (shortBounds.end - shortBounds.start) / 1_000,
      minAnalysisSeconds: config.minAnalysisSeconds,
      wind: { status: 'unavailable', reason: 'not-evaluated' },
      activities: results,
      deltas: deriveFleetProgressDeltas(results, primaryActivityId),
    }
  }

  const wind = evaluateFleetWind(effectiveTwd, bounds, windConfig)
  const results = activities.map((activity) => calculateFleetActivity(activity, bounds, wind, windConfig, config))
  return {
    status: 'ready',
    bounds,
    durationSeconds: (bounds.end - bounds.start) / 1_000,
    minAnalysisSeconds: config.minAnalysisSeconds,
    wind,
    activities: results,
    deltas: deriveFleetProgressDeltas(results, primaryActivityId),
  }
}
