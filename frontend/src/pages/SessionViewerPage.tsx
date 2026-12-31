import TackBarBrand from '../components/TackBarBrand'
import FleetAnalysisSection from '../components/FleetAnalysisSection'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import { useParams } from 'react-router-dom'
import {
  ActivityManeuverAnalyticsNotFoundError,
  ActivityTrackNotFoundError,
  createTemporarySessionShare,
  getActivityManeuversForAccess,
  getActivityTrackForAccess,
  getSessionForAccess,
  getSessionCoursesForAccess,
  getSessionRaceTimerEventsForAccess,
  SessionNotFoundError,
  TemporaryAccessExpiredError,
  TemporaryAccessNotFoundError,
  TemporaryAccessUnavailableError,
} from '../api/tackbarApi'
import ActivitySelector from '../components/ActivitySelector'
import AnalysisWindow, {
  type AnalysisWindowReplay,
} from '../components/AnalysisWindow'
import {
  buildAnalysisWindowShortcuts,
  sameAnalysisWindow,
  useAnalysisWindowShortcut,
  type AnalysisWindowShortcut,
} from '../components/AnalysisWindowShortcuts'
import ComparisonTable from '../components/ComparisonTable'
import IndividualAnalysis from '../components/IndividualAnalysis'
import MetricChart from '../components/MetricChart'
import MetricSelector, {
  DEFAULT_VIEWER_METRIC_VIEW,
  type ViewerMetricView,
} from '../components/MetricSelector'
import VsDistributionView from '../components/VsDistributionView'
import ManeuverEventTable, {
  type ManeuverPresentationStatus,
} from '../components/ManeuverEventTable'
import ManeuverProfiles from '../components/ManeuverProfiles'
import SelectedManeuvers from '../components/SelectedManeuvers'
import StartAnalysisSection from '../components/StartAnalysisSection'
import WindContextSection from '../components/WindContextSection'
import TrackMap, {
  type ContextualMapActivity,
  createMapFitContextKey,
  type MapFocusRequest,
} from '../components/TrackMap'
import {
  SessionSharePanel,
  SessionSummaryHeading,
  SessionViewerHeader,
} from '../components/SessionShare'
import type {
  SessionAccess,
  SessionActivity,
  SessionDetail,
  SessionRaceTimerEvents,
  SharedSessionDetail,
  TemporarySessionDetail,
  TemporarySessionShare,
} from '../types/session'
import { initialPrimaryActivityId } from '../utils/initialPrimaryActivity'
import type { ActivityTrack, TrackSample } from '../types/track'
import type { ActivityManeuverAnalytics } from '../types/maneuver'
import {
  commitSessionTimelineWindow,
  createFullAnalysisWindow,
  filterSamplesByAnalysisWindow,
  intersectAnalysisWindowRanges,
  reconcileAnalysisWindow,
  type AnalysisWindowRange,
} from '../utils/analysisWindow'
import {
  advancePlaybackTime,
  clampPlaybackTime,
  selectReplayTime,
  timestampToMilliseconds,
  type PlaybackSpeed,
} from '../utils/replay'
import {
  resolveReplayPresentation,
} from '../utils/metricPresentation'
import { calculateSummaryMetrics, type SummaryMetrics } from '../utils/summaryMetrics'
import { buildActivityDisplayLabels, formatActivityIdentity, formatActivityLabel } from '../utils/activityLabel'
import {
  formatSessionDuration,
  formatSessionIdentity,
  formatSessionRange,
} from '../utils/sessionPresentation'
import { selectHistoricalConditionsSample } from '../utils/historicalConditions'
import { createTwdTimeResolver, resolveTwdReference } from '../utils/twdReference'
import { resolveTwdPresentation, stepViewerTwd } from '../utils/twdPresentation'
import { resolveTwsPresentation, resolveTwsReference, stepViewerTws } from '../utils/twsReference'
import { calculateWindContext, resolveEffectiveTwd } from '../utils/windContext'
import { calculateWindProgress } from '../utils/windProgress'
import { findTrackGaps } from '../utils/trackGaps'
import { classifySegmentInterval, createSegmentTwdAtTime, detectWindSegments } from '../utils/windSegments'
import {
  deriveDisplayManeuvers,
  maneuverSelectionKey,
  retainDisplayedManeuverSelection,
  type DisplayManeuver,
} from '../utils/maneuverEvents'
import { deriveManeuverWindSectors } from '../utils/maneuverWindSector'
import { prepareSogManeuverPopulation } from '../utils/typicalSogProfile'
import { createSelectedManeuverHighlights } from '../utils/selectedManeuverGeometry'
import { inferSessionStarts } from '../utils/sessionStarts'
import { buildSessionRaceContexts, inferSessionRaces } from '../utils/sessionRaces'
import { contextualSegmentOverlapsScope, projectWindSegments } from '../utils/contextualWindSegments'
import { matchLegAfterTwdChange } from '../utils/legSelection'
import { visibleDeduplicatedSessionStartLines } from '../utils/sessionStartLines'
import { mergeSessionStarts } from '../utils/courseStarts'
import { deriveStartAnalysisRows } from '../utils/startAnalysis'
import { buildStartIntervals, windowWithinStart, type StartInterval } from '../utils/startIntervals'
import { prefersReducedMotion, revealMapIfNeeded } from '../utils/mapReveal'
import type { PublicCourseContext } from '../types/course'

function useSessionRaceTimerEvents(access: SessionAccess, onAccessError: (error: unknown) => void) {
  const accessKey = `${access.kind}:${access.token}`
  const [state, setState] = useState<{
    accessKey: string
    status: 'loading' | 'ready' | 'error'
    data: SessionRaceTimerEvents | null
  }>({ accessKey, status: 'loading', data: null })

  useEffect(() => {
    const controller = new AbortController()
    let current = true
    setState({ accessKey, status: 'loading', data: null })
    getSessionRaceTimerEventsForAccess(access, controller.signal).then((data) => {
      if (current) setState({ accessKey, status: 'ready', data })
    }).catch((error: unknown) => {
      if (current && !(error instanceof DOMException && error.name === 'AbortError')) {
        onAccessError(error)
        setState({ accessKey, status: 'error', data: null })
      }
    })
    return () => {
      current = false
      controller.abort()
    }
  }, [access.kind, access.token, accessKey, onAccessError])

  return state.accessKey === accessKey && state.status === 'ready' ? state.data : null
}

const NO_SESSION_COURSES: PublicCourseContext[] = []

/** Session course contexts (#242); any failure leaves the Viewer without courses. */
function useSessionCourses(access: SessionAccess, onAccessError: (error: unknown) => void): PublicCourseContext[] {
  const accessKey = `${access.kind}:${access.token}`
  const [state, setState] = useState<{ accessKey: string, courses: PublicCourseContext[] }>({ accessKey, courses: NO_SESSION_COURSES })

  useEffect(() => {
    const controller = new AbortController()
    let current = true
    setState({ accessKey, courses: NO_SESSION_COURSES })
    getSessionCoursesForAccess(access, controller.signal).then((data) => {
      if (current) setState({ accessKey, courses: data.courses })
    }).catch((error: unknown) => {
      if (current) { onAccessError(error); setState({ accessKey, courses: NO_SESSION_COURSES }) }
    })
    return () => {
      current = false
      controller.abort()
    }
  }, [access.kind, access.token, accessKey, onAccessError])

  return state.accessKey === accessKey ? state.courses : NO_SESSION_COURSES
}

type TrackLoadStatus = 'idle' | 'loading' | 'ready' | 'not-found' | 'error'

interface TrackLoadState {
  activityId: string | null
  status: TrackLoadStatus
  track: ActivityTrack | null
}

function useActivityTrack(
  access: SessionAccess,
  activityId: string | null,
  cache: Map<string, ActivityTrack>,
  onAccessError: (error: unknown) => void,
): TrackLoadState {
  const [state, setState] = useState<TrackLoadState>({
    activityId: null,
    status: 'idle',
    track: null,
  })

  useEffect(() => {
    if (activityId === null) {
      setState({ activityId: null, status: 'idle', track: null })
      return
    }

    const cachedTrack = cache.get(activityId)
    if (cachedTrack) {
      setState({ activityId, status: 'ready', track: cachedTrack })
      return
    }

    const controller = new AbortController()
    let isCurrent = true
    setState({ activityId, status: 'loading', track: null })

    getActivityTrackForAccess(access, activityId, controller.signal).then((track) => {
      if (!isCurrent) return
      if (track.activity_id !== activityId) {
        setState({ activityId, status: 'error', track: null })
        return
      }
      cache.set(activityId, track)
      setState({ activityId, status: 'ready', track })
    }).catch((error: unknown) => {
      if (!isCurrent || (error instanceof DOMException && error.name === 'AbortError')) return
      onAccessError(error)
      setState({
        activityId,
        status: error instanceof ActivityTrackNotFoundError ? 'not-found' : 'error',
        track: null,
      })
    })

    return () => {
      isCurrent = false
      controller.abort()
    }
  }, [access.kind, access.token, activityId, cache, onAccessError])

  return state
}

function useContextualActivityTracks(
  access: SessionAccess,
  activityIds: string[],
  cache: Map<string, ActivityTrack>,
  onAccessError: (error: unknown) => void,
) {
  const activityIdsKey = activityIds.join('\u0000')
  const [tracks, setTracks] = useState<Map<string, ActivityTrack>>(new Map())
  const [unavailable, setUnavailable] = useState<Map<string, 'not-found' | 'error'>>(new Map())

  useEffect(() => {
    const controllers: AbortController[] = []
    let isCurrent = true
    const requestedIds = activityIdsKey === '' ? [] : activityIdsKey.split('\u0000')
    const cachedTracks = new Map<string, ActivityTrack>()

    requestedIds.forEach((activityId) => {
      const cachedTrack = cache.get(activityId)
      if (cachedTrack) cachedTracks.set(activityId, cachedTrack)
    })
    setTracks(cachedTracks)
    setUnavailable(new Map())

    requestedIds.forEach((activityId) => {
      if (cachedTracks.has(activityId)) return
      const controller = new AbortController()
      controllers.push(controller)
      getActivityTrackForAccess(access, activityId, controller.signal).then((track) => {
        if (!isCurrent) return
        if (track.activity_id !== activityId) {
          setUnavailable((current) => new Map(current).set(activityId, 'error'))
          return
        }
        cache.set(activityId, track)
        setTracks((current) => new Map(current).set(activityId, track))
      }).catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        if (isCurrent) {
          onAccessError(error)
          setUnavailable((current) => new Map(current).set(activityId, error instanceof ActivityTrackNotFoundError ? 'not-found' : 'error'))
        }
        // Fleet context is optional; an unavailable track must not break the debrief.
      })
    })

    return () => {
      isCurrent = false
      controllers.forEach((controller) => controller.abort())
    }
  }, [access.kind, access.token, activityIdsKey, cache, onAccessError])

  return { tracks, unavailable }
}

export function promoteContextualActivityToComparison(
  primaryActivityId: string,
  contextualActivityId: string,
) {
  return contextualActivityId === primaryActivityId ? null : contextualActivityId
}

interface ContextualReplayMapActivity extends ContextualMapActivity {
  replaySamples: TrackSample[]
}

export function createContextualMapActivities(
  activities: SessionActivity[],
  primaryActivityId: string,
  comparisonActivityId: string | null,
  tracks: Map<string, ActivityTrack>,
  analysisWindow: AnalysisWindowRange | null,
): ContextualReplayMapActivity[] {
  if (analysisWindow === null) return []

  return activities.flatMap((activity) => {
    if (
      activity.id === primaryActivityId
      || activity.id === comparisonActivityId
    ) return []

    const track = tracks.get(activity.id)
    if (!track) return []
    if (track.samples.length === 0) return []
    const firstTime = timestampToMilliseconds(track.samples[0].utc)
    const lastTime = timestampToMilliseconds(
      track.samples[track.samples.length - 1].utc,
    )
    if (
      lastTime < analysisWindow.start
      || firstTime > analysisWindow.end
    ) return []
    const visibleSamples = filterSamplesByAnalysisWindow(
      track.samples,
      analysisWindow.start,
      analysisWindow.end,
    )

    return [{
      id: activity.id,
      identity: formatActivityLabel(activity),
      visibleSamples,
      replaySamples: track.samples,
      boatPosition: null,
      cog: null,
    }]
  })
}

export function synchronizeContextualMapActivities(
  activities: ContextualReplayMapActivity[],
  analysisWindow: AnalysisWindowRange,
  playbackTime: number,
): ContextualMapActivity[] {
  return activities.map((activity) => {
    if (
      playbackTime < analysisWindow.start
      || playbackTime > analysisWindow.end
    ) {
      return {
        id: activity.id,
        identity: activity.identity,
        visibleSamples: activity.visibleSamples,
        boatPosition: null,
        cog: null,
      }
    }

    const replayPresentation = resolveReplayPresentation(
      activity.replaySamples,
      playbackTime,
    )
    const { noGpsData } = replayPresentation
    return {
      id: activity.id,
      identity: activity.identity,
      visibleSamples: activity.visibleSamples,
      boatPosition: noGpsData === null
        ? replayPresentation.position
        : noGpsData.position,
      cog: noGpsData === null ? replayPresentation.cog : noGpsData.lastRecordedCog,
      noGpsData: noGpsData !== null,
    }
  })
}

type ManeuverLoadStatus = 'idle' | 'loading' | 'ready' | 'not-found' | 'error'

interface ManeuverLoadState {
  activityId: string | null
  status: ManeuverLoadStatus
  analytics: ActivityManeuverAnalytics | null
}

export function resolveSelectedManeuverAnalytics(
  state: ManeuverLoadState,
  selectedActivityId: string | null,
) {
  return selectedActivityId !== null
    && state.activityId === selectedActivityId
    && state.status === 'ready'
    ? state.analytics
    : null
}

export function createAnalysisWindowReplay(
  canReplay: boolean,
  playbackTime: number,
  isPlaying: boolean,
  speed: PlaybackSpeed,
  onTogglePlayback: () => void,
  onSpeedChange: (speed: PlaybackSpeed) => void,
): AnalysisWindowReplay | null {
  if (!canReplay) return null
  return {
    playbackTime,
    isPlaying,
    speed,
    onTogglePlayback,
    onSpeedChange,
  }
}

export function createAnalysisWindowSummaryMetrics(
  primaryMetrics: SummaryMetrics | null,
  hasComparison: boolean,
  comparisonMetrics: SummaryMetrics | null,
) {
  return {
    primaryMetrics,
    comparisonMetrics: hasComparison ? comparisonMetrics : null,
  }
}

export function createAnalysisWindowManeuverCounts(
  primaryAnalytics: ActivityManeuverAnalytics | null,
  comparisonAnalytics: ActivityManeuverAnalytics | null,
  windowEvents: DisplayManeuver[],
) {
  return {
    primaryManeuverCount: primaryAnalytics?.status === 'available'
      ? windowEvents.filter((event) => event.activityRole === 'primary').length
      : null,
    comparisonManeuverCount: comparisonAnalytics?.status === 'available'
      ? windowEvents.filter((event) => event.activityRole === 'comparison').length
      : null,
  }
}

export function createTimelineManeuverNavigation(
  event: DisplayManeuver,
  requestId: number,
): { playbackTime: number, focusRequest: MapFocusRequest } {
  return {
    playbackTime: event.centerTimeMs,
    focusRequest: {
      activityRole: event.activityRole,
      requestId,
    },
  }
}

export function createSessionStartNavigation(
  startTime: number,
  requestId: number,
): { playbackTime: number, focusRequest: MapFocusRequest } {
  return {
    playbackTime: startTime,
    focusRequest: { activityRole: 'primary', requestId },
  }
}

export function resolveSelectedDisplayManeuver(
  selectedManeuverKey: string | null,
  displayManeuvers: DisplayManeuver[],
) {
  if (selectedManeuverKey === null) return null
  return displayManeuvers.find(
    (event) => maneuverSelectionKey(event) === selectedManeuverKey,
  ) ?? null
}

export type ManeuverSelectionHistory = [string | null, string | null]

export function advanceManeuverSelection(
  history: ManeuverSelectionHistory,
  event: DisplayManeuver,
): ManeuverSelectionHistory {
  const key = maneuverSelectionKey(event)
  return key === history[0] ? history : [key, history[0]]
}

function useActivityManeuvers(
  access: SessionAccess,
  activityId: string | null,
  cache: Map<string, ActivityManeuverAnalytics>,
  onAccessError: (error: unknown) => void,
): ManeuverLoadState {
  const [state, setState] = useState<ManeuverLoadState>({
    activityId: null,
    status: 'idle',
    analytics: null,
  })

  useEffect(() => {
    if (activityId === null) {
      setState({ activityId: null, status: 'idle', analytics: null })
      return
    }

    const cachedAnalytics = cache.get(activityId)
    if (cachedAnalytics) {
      setState({ activityId, status: 'ready', analytics: cachedAnalytics })
      return
    }

    const controller = new AbortController()
    let isCurrent = true
    setState({ activityId, status: 'loading', analytics: null })

    getActivityManeuversForAccess(access, activityId, controller.signal).then((analytics) => {
      if (!isCurrent) return
      if (analytics.activity_id !== activityId) {
        setState({ activityId, status: 'error', analytics: null })
        return
      }
      cache.set(activityId, analytics)
      setState({ activityId, status: 'ready', analytics })
    }).catch((error: unknown) => {
      if (!isCurrent || (error instanceof DOMException && error.name === 'AbortError')) return
      onAccessError(error)
      setState({
        activityId,
        status: error instanceof ActivityManeuverAnalyticsNotFoundError
          ? 'not-found'
          : 'error',
        analytics: null,
      })
    })

    return () => {
      isCurrent = false
      controller.abort()
    }
  }, [access.kind, access.token, activityId, cache, onAccessError])

  return state
}

function maneuverPresentationStatus(
  state: ManeuverLoadState,
  selectedActivityId: string | null,
): ManeuverPresentationStatus {
  if (
    selectedActivityId !== null
    && (
      state.activityId !== selectedActivityId
      || state.status === 'loading'
      || state.status === 'idle'
    )
  ) return 'loading'

  if (state.status !== 'ready' || state.analytics === null) return 'error'
  return state.analytics.status
}

function activityTrackRange(track: ActivityTrack | null) {
  if (!track || track.samples.length === 0) return null
  return createFullAnalysisWindow(
    timestampToMilliseconds(track.samples[0].utc),
    timestampToMilliseconds(track.samples[track.samples.length - 1].utc),
  )
}

/** Inputs of the last Activity/available-range reconciliation and the state it produced. */
interface AnalysisWindowReconciliation {
  availableRange: AnalysisWindowRange | null
  comparisonActivityId: string | null
  primaryActivityId: string
  analysisWindow: AnalysisWindowRange | null
  playbackTime: number
  maneuverSelectionHistory: ManeuverSelectionHistory
  maneuverSectorFilterResetToken: number
}

/** Same trigger as an effect over these values: the first render and any identity change. */
function needsAnalysisWindowReconciliation(
  last: AnalysisWindowReconciliation | null,
  availableRange: AnalysisWindowRange | null,
  comparisonActivityId: string | null,
  primaryActivityId: string,
) {
  return last === null
    || !Object.is(last.availableRange, availableRange)
    || !Object.is(last.comparisonActivityId, comparisonActivityId)
    || !Object.is(last.primaryActivityId, primaryActivityId)
}

function reconcileViewerAnalysisWindow(
  availableRange: AnalysisWindowRange | null,
  comparisonActivityId: string | null,
  primaryActivityId: string,
  currentWindow: AnalysisWindowRange | null,
  currentPlaybackTime: number,
  currentResetToken: number,
  focusedStart: StartInterval | null,
): AnalysisWindowReconciliation {
  const reconciledWindow = availableRange === null
    ? null
    : reconcileAnalysisWindow(currentWindow, availableRange)
  // If P/C reconciliation moves the window away from a still-available Start, keep
  // that explicit Start on its newly clipped interval (#284 D7).
  const analysisWindow = focusedStart !== null && !windowWithinStart(reconciledWindow, focusedStart)
    ? { start: focusedStart.start, end: focusedStart.end }
    : reconciledWindow
  return {
    availableRange,
    comparisonActivityId,
    primaryActivityId,
    analysisWindow,
    playbackTime: analysisWindow === null
      ? 0
      : clampPlaybackTime(currentPlaybackTime, analysisWindow.start, analysisWindow.end),
    maneuverSelectionHistory: [null, null],
    maneuverSectorFilterResetToken: currentResetToken + 1,
  }
}

const ignoreAccessError = (_error: unknown) => {}

export function SessionViewer({
  access,
  session,
  onAccessError = ignoreAccessError,
}: {
  access: SessionAccess
  session: SessionDetail
  onAccessError?: (error: unknown) => void
}) {
  const [primaryActivityId, setPrimaryActivityId] = useState(
    () => initialPrimaryActivityId(session.activities),
  )
  const [comparisonActivityId, setComparisonActivityId] = useState<string | null>(null)
  const [selectedMetric, setSelectedMetric] = useState<ViewerMetricView>(
    DEFAULT_VIEWER_METRIC_VIEW,
  )
  const [openAnalysisPanel, setOpenAnalysisPanel] = useState<'start' | 'maneuvers' | 'points' | 'fleet' | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [manualTwdDegrees, setManualTwdDegrees] = useState<number | null>(null)
  const [manualTwsKnots, setManualTwsKnots] = useState<string | null>(null)
  const [speed, setSpeed] = useState<PlaybackSpeed>(5)
  const trackCache = useRef(new Map<string, ActivityTrack>()).current
  const maneuverCache = useRef(new Map<string, ActivityManeuverAnalytics>()).current
  const sessionRaceTimerEvents = useSessionRaceTimerEvents(access, onAccessError)
  const sessionCourses = useSessionCourses(access, onAccessError)
  // Session Starts and lines from VKX inference (#153), replaced by the course gun and start
  // line within a course time range (#242 D3) and labelled over the merged list.
  const { starts: sessionStarts, lines: sessionStartLines } = useMemo(() => {
    const activities = sessionRaceTimerEvents?.activities ?? []
    return mergeSessionStarts(inferSessionStarts(activities), activities, sessionCourses)
  }, [sessionCourses, sessionRaceTimerEvents])
  // Recorded end evidence retains its existing Start Analysis short-timing meaning.
  const sessionRaces = useMemo(
    () => inferSessionRaces(sessionStarts, sessionRaceTimerEvents?.activities ?? []),
    [sessionRaceTimerEvents, sessionStarts],
  )
  const [sharePanelOpen, setSharePanelOpen] = useState(false)
  const [shareStatus, setShareStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [temporaryShare, setTemporaryShare] = useState<TemporarySessionShare | null>(null)
  const contextualActivityIds = useMemo(
    () => session.activities
      .filter((activity) => (
        activity.id !== primaryActivityId
        && activity.id !== comparisonActivityId
      ))
      .map((activity) => activity.id),
    [comparisonActivityId, primaryActivityId, session.activities],
  )
  const contextualTrackState = useContextualActivityTracks(
    access,
    contextualActivityIds,
    trackCache,
    onAccessError,
  )
  const contextualTracks = contextualTrackState.tracks

  const primaryActivity = session.activities.find(
    (activity) => activity.id === primaryActivityId,
  ) ?? session.activities[0]
  const comparisonActivity = session.activities.find(
    (activity) => activity.id === comparisonActivityId,
  )
  const comparisonOptions = session.activities.filter(
    (activity) => activity.id !== primaryActivityId,
  )
  const { selectorLabels, summaryLabels } = useMemo(
    () => buildActivityDisplayLabels(session.activities),
    [session.activities],
  )
  const primaryTrackState = useActivityTrack(access, primaryActivityId || null, trackCache, onAccessError)
  const comparisonTrackState = useActivityTrack(access, comparisonActivityId, trackCache, onAccessError)
  const primaryManeuverState = useActivityManeuvers(
    access,
    primaryActivityId || null,
    maneuverCache,
    onAccessError,
  )
  const comparisonManeuverState = useActivityManeuvers(
    access,
    comparisonActivityId,
    maneuverCache,
    onAccessError,
  )
  const primaryTrack = primaryTrackState.activityId === primaryActivityId
    && primaryTrackState.status === 'ready'
    ? primaryTrackState.track
    : null
  const comparisonTrack = comparisonTrackState.activityId === comparisonActivityId
    && comparisonTrackState.status === 'ready'
    ? comparisonTrackState.track
    : null
  const primaryRange = useMemo(
    () => activityTrackRange(primaryTrack),
    [primaryTrack],
  )
  const comparisonRange = useMemo(
    () => activityTrackRange(comparisonTrack),
    [comparisonTrack],
  )
  const availableRange = useMemo(() => {
    if (primaryRange === null) return null
    if (comparisonActivityId === null) return primaryRange
    if (comparisonRange === null) return primaryRange
    return intersectAnalysisWindowRanges(primaryRange, comparisonRange)
  }, [comparisonActivityId, comparisonRange, primaryRange])
  const [analysisWindowState, setAnalysisWindow] = useState<AnalysisWindowRange | null>(
    primaryRange,
  )
  // Presentation scope follows external window commits, but segment navigation changes only
  // the analytical window (#291 D4).
  const [windSegmentListScopeState, setWindSegmentListScope] = useState<AnalysisWindowRange | null>(primaryRange)
  const [selectedStart, setSelectedStart] = useState<{ label: string, time: number } | null>(null)
  const [windSegmentFilterResetToken, setWindSegmentFilterResetToken] = useState(0)
  // Bumped on every Analysis Window commit and Activity/available-range reconciliation (#211.1).
  const [maneuverSectorFilterResetTokenState, setManeuverSectorFilterResetToken] = useState(0)
  const [playbackTimeState, setPlaybackTime] = useState(analysisWindowState?.start ?? 0)
  const [maneuverSelectionHistoryState, setManeuverSelectionHistory] = useState<ManeuverSelectionHistory>([null, null])
  const [mapFocusRequest, setMapFocusRequest] = useState<MapFocusRequest | null>(null)
  // Activity/available-range reconciliation (#236): adjusted during render, before any window-
  // dependent computation, so no commit shows the new selection with the previous window.
  const [lastReconciliation, setLastReconciliation] = useState<AnalysisWindowReconciliation | null>(null)
  const primaryPending = primaryTrackState.activityId !== primaryActivityId
    || primaryTrackState.status === 'loading' || primaryTrackState.status === 'idle'
  const comparisonPending = comparisonActivityId !== null && (
    comparisonTrackState.activityId !== comparisonActivityId
    || comparisonTrackState.status === 'loading' || comparisonTrackState.status === 'idle'
  )
  const coveragePending = primaryPending || comparisonPending
  const pendingReconciliation = (lastReconciliation === null || !primaryPending) && needsAnalysisWindowReconciliation(
    lastReconciliation,
    availableRange,
    comparisonActivityId,
    primaryActivityId,
  )
    ? reconcileViewerAnalysisWindow(
        availableRange,
        comparisonActivityId,
        primaryActivityId,
        analysisWindowState,
        playbackTimeState,
        maneuverSectorFilterResetTokenState,
        selectedStart === null ? null : buildStartIntervals(sessionStarts, availableRange).find(
          (start) => start.label === selectedStart.label && start.time === selectedStart.time,
        ) ?? null,
      )
    : null
  if (pendingReconciliation !== null) {
    // Absolute values derived from this render's state keep the update idempotent when
    // StrictMode renders twice: one trigger always advances the token by exactly one.
    setLastReconciliation(pendingReconciliation)
    setIsPlaying(false)
    setMapFocusRequest(null)
    setManeuverSelectionHistory(pendingReconciliation.maneuverSelectionHistory)
    setManeuverSectorFilterResetToken(pendingReconciliation.maneuverSectorFilterResetToken)
    setAnalysisWindow(pendingReconciliation.analysisWindow)
    setWindSegmentListScope(pendingReconciliation.analysisWindow)
    setPlaybackTime(pendingReconciliation.playbackTime)
  }
  // The rest of this pass already reads the reconciled values, so memoized results computed
  // here are reused unchanged by React's immediate re-render.
  const analysisWindow = pendingReconciliation === null
    ? analysisWindowState
    : pendingReconciliation.analysisWindow
  const windSegmentListScope = pendingReconciliation === null
    ? windSegmentListScopeState
    : pendingReconciliation.analysisWindow
  const playbackTime = pendingReconciliation === null
    ? playbackTimeState
    : pendingReconciliation.playbackTime
  const maneuverSelectionHistory = pendingReconciliation === null
    ? maneuverSelectionHistoryState
    : pendingReconciliation.maneuverSelectionHistory
  const maneuverSectorFilterResetToken = pendingReconciliation === null
    ? maneuverSectorFilterResetTokenState
    : pendingReconciliation.maneuverSectorFilterResetToken
  const windowStart = analysisWindow?.start ?? null
  const windowEnd = analysisWindow?.end ?? null
  // Gaps of the full canonical tracks, so a window boundary inside a gap still sees it (#218 D4).
  const primaryTrackGaps = useMemo(
    () => primaryTrack ? findTrackGaps(primaryTrack.samples) : [],
    [primaryTrack],
  )
  const comparisonTrackGaps = useMemo(
    () => comparisonTrack ? findTrackGaps(comparisonTrack.samples) : [],
    [comparisonTrack],
  )
  const primaryAvailableSamples = useMemo(
    () => primaryTrack && availableRange
      ? filterSamplesByAnalysisWindow(
          primaryTrack.samples,
          availableRange.start,
          availableRange.end,
        )
      : [],
    [availableRange, primaryTrack],
  )
  const comparisonAvailableSamples = useMemo(
    () => comparisonTrack && availableRange
      ? filterSamplesByAnalysisWindow(
          comparisonTrack.samples,
          availableRange.start,
          availableRange.end,
        )
      : [],
    [availableRange, comparisonTrack],
  )
  const primaryWindowSamples = useMemo(
    () => primaryTrack && analysisWindow
      ? filterSamplesByAnalysisWindow(
          primaryTrack.samples,
          analysisWindow.start,
          analysisWindow.end,
        )
      : [],
    [analysisWindow, primaryTrack],
  )
  const comparisonWindowSamples = useMemo(
    () => comparisonTrack && analysisWindow
      ? filterSamplesByAnalysisWindow(
          comparisonTrack.samples,
          analysisWindow.start,
          analysisWindow.end,
        )
      : [],
    [analysisWindow, comparisonTrack],
  )
  const primarySummaryMetrics = useMemo(
    () => primaryWindowSamples.length > 0 && primaryTrack && analysisWindow
      ? calculateSummaryMetrics(primaryTrack.samples, analysisWindow)
      : null,
    [analysisWindow, primaryTrack, primaryWindowSamples],
  )
  const comparisonSummaryMetrics = useMemo(
    () => comparisonWindowSamples.length > 0 && comparisonTrack && analysisWindow
      ? calculateSummaryMetrics(comparisonTrack.samples, analysisWindow)
      : null,
    [analysisWindow, comparisonTrack, comparisonWindowSamples],
  )
  const playbackTimeRef = useRef(playbackTime)
  const mapFocusRequestIdRef = useRef(0)
  const mapPanelRef = useRef<HTMLElement>(null)
  const analysisWindowRef = useRef(analysisWindow)
  const speedRef = useRef(speed)
  // Refs follow a reconciliation in its own commit, before replay frames or handlers read them.
  useLayoutEffect(() => {
    if (lastReconciliation === null) return
    analysisWindowRef.current = lastReconciliation.analysisWindow
    playbackTimeRef.current = lastReconciliation.playbackTime
  }, [lastReconciliation])
  const primaryReplayPresentation = useMemo(
    () => resolveReplayPresentation(
      primaryWindowSamples,
      playbackTime,
      primaryTrack?.samples,
    ),
    [playbackTime, primaryTrack, primaryWindowSamples],
  )
  const comparisonReplayPresentation = useMemo(
    () => resolveReplayPresentation(
      comparisonWindowSamples,
      playbackTime,
      comparisonTrack?.samples,
    ),
    [comparisonTrack, comparisonWindowSamples, playbackTime],
  )
  const contextualWindowActivities = useMemo(
    () => createContextualMapActivities(
      session.activities,
      primaryActivityId,
      comparisonActivityId,
      contextualTracks,
      analysisWindow,
    ),
    [
      analysisWindow,
      comparisonActivityId,
      contextualTracks,
      primaryActivityId,
      session.activities,
    ],
  )
  const contextualMapActivities = useMemo(
    () => analysisWindow === null
      ? []
      : synchronizeContextualMapActivities(
          contextualWindowActivities,
          analysisWindow,
          playbackTime,
        ),
    [analysisWindow, contextualWindowActivities, playbackTime],
  )
  const primaryManeuverAnalytics = resolveSelectedManeuverAnalytics(
    primaryManeuverState,
    primaryActivityId || null,
  )
  const comparisonManeuverAnalytics = resolveSelectedManeuverAnalytics(
    comparisonManeuverState,
    comparisonActivityId,
  )
  const displayManeuvers = useMemo(
    () => analysisWindow === null
      ? []
      : deriveDisplayManeuvers(
          primaryManeuverAnalytics,
          comparisonManeuverAnalytics,
          analysisWindow,
        ),
    [analysisWindow, comparisonManeuverAnalytics, primaryManeuverAnalytics],
  )
  const timelineManeuvers = useMemo(
    () => availableRange === null
      ? []
      : deriveDisplayManeuvers(
          primaryManeuverAnalytics,
          comparisonManeuverAnalytics,
          availableRange,
        ),
    [availableRange, comparisonManeuverAnalytics, primaryManeuverAnalytics],
  )
  const primaryProfilePopulation = useMemo(
    () => analysisWindow && primaryTrack && primaryManeuverAnalytics?.status === 'available'
      ? prepareSogManeuverPopulation(primaryManeuverAnalytics.maneuvers, primaryTrack.samples, analysisWindow)
      : null,
    [analysisWindow, primaryTrack, primaryManeuverAnalytics],
  )
  const comparisonProfilePopulation = useMemo(
    () => analysisWindow && comparisonTrack && comparisonManeuverAnalytics?.status === 'available'
      ? prepareSogManeuverPopulation(comparisonManeuverAnalytics.maneuvers, comparisonTrack.samples, analysisWindow)
      : null,
    [analysisWindow, comparisonTrack, comparisonManeuverAnalytics],
  )
  const selectedManeuver = resolveSelectedDisplayManeuver(
    maneuverSelectionHistory[0],
    displayManeuvers,
  )
  const previousManeuver = resolveSelectedDisplayManeuver(
    maneuverSelectionHistory[1],
    displayManeuvers,
  )
  const selectedManeuverHighlights = useMemo(
    () => createSelectedManeuverHighlights(
      selectedManeuver,
      previousManeuver,
      primaryTrack,
      comparisonTrack,
      analysisWindow,
    ),
    [selectedManeuver, previousManeuver, primaryTrack, comparisonTrack, analysisWindow],
  )
  const historicalConditionsSample = useMemo(
    () => selectHistoricalConditionsSample(
      session.historical_conditions?.hourly ?? [],
      analysisWindow,
    ),
    [analysisWindow, session.historical_conditions],
  )
  const twdReference = useMemo(
    () => resolveTwdReference(
      analysisWindow === null
        ? Number.NaN
        : analysisWindow.start + (analysisWindow.end - analysisWindow.start) / 2,
      session.historical_conditions,
    ),
    [analysisWindow, session.historical_conditions],
  )
  const twdPresentation = resolveTwdPresentation(twdReference, manualTwdDegrees)
  const effectiveTwd = useMemo(
    () => resolveEffectiveTwd(twdReference, manualTwdDegrees),
    [manualTwdDegrees, twdReference],
  )
  useEffect(() => {
    if (analysisWindow === null
      || (openAnalysisPanel === 'start' && sessionStarts.length === 0)
      || (openAnalysisPanel === 'points' && (effectiveTwd === null || twdPresentation.displayDegrees === null))) {
      setOpenAnalysisPanel(null)
    }
  }, [analysisWindow, effectiveTwd, openAnalysisPanel, sessionStarts.length, twdPresentation.displayDegrees])
  // START ANALYSIS (#38.1–#38.3): every inferred Start over the full canonical P/C tracks; the
  // Windward P–C row and the line bias use the same effective TWD as Points of Sail (#38 D19, D20).
  const startAnalysisRows = useMemo(
    () => deriveStartAnalysisRows(
      sessionStarts,
      sessionStartLines,
      sessionRaces,
      primaryTrack?.samples ?? null,
      comparisonActivityId === null ? undefined : comparisonTrack?.samples ?? null,
      effectiveTwd,
    ),
    [comparisonActivityId, comparisonTrack, effectiveTwd, primaryTrack, sessionRaces, sessionStartLines, sessionStarts],
  )
  const availableStarts = useMemo(
    () => buildStartIntervals(sessionStarts, availableRange),
    [sessionStarts, availableRange],
  )
  const selectedStartInterval = selectedStart === null ? null : availableStarts.find(
    (start) => start.label === selectedStart.label && start.time === selectedStart.time,
  ) ?? null
  const activeStart = selectedStartInterval !== null && windowWithinStart(analysisWindow, selectedStartInterval)
    ? selectedStart : null
  useEffect(() => {
    if (!coveragePending && selectedStart !== null && activeStart === null) setSelectedStart(null)
  }, [coveragePending, selectedStart, activeStart])
  const startFleetTracks = useMemo(() => {
    const tracks = new Map(contextualTracks)
    // Selected tracks use the same ready-state evidence as the P/C summary.
    tracks.delete(primaryActivityId)
    if (comparisonActivityId) tracks.delete(comparisonActivityId)
    if (primaryTrack) tracks.set(primaryActivityId, primaryTrack)
    if (comparisonTrack && comparisonActivityId) tracks.set(comparisonActivityId, comparisonTrack)
    return tracks
  }, [comparisonActivityId, comparisonTrack, contextualTracks, primaryActivityId, primaryTrack])
  const fleetTracks = useMemo(() => {
    const tracks = new Map<string, ActivityTrack>()
    for (const { id } of session.activities) {
      const track = contextualTracks.get(id) ?? trackCache.get(id)
      if (track) tracks.set(id, track)
    }
    return tracks
  }, [contextualTracks, session.activities, primaryTrack, comparisonTrack, trackCache])
  // Full canonical tracks (as Summary uses) let the last in-window sample represent
  // its real interval to the next sample, clipped at the window end.
  const primaryWindContext = useMemo(
    () => calculateWindContext(primaryTrack?.samples ?? [], analysisWindow, effectiveTwd),
    [analysisWindow, effectiveTwd, primaryTrack],
  )
  const comparisonWindContext = useMemo(
    () => calculateWindContext(comparisonTrack?.samples ?? [], analysisWindow, effectiveTwd),
    [analysisWindow, comparisonTrack, effectiveTwd],
  )
  const primaryWindProgress = useMemo(
    () => calculateWindProgress(
      primaryTrack?.samples ?? [],
      analysisWindow,
      effectiveTwd,
      primaryWindContext.classification,
      primarySummaryMetrics?.distanceMeters ?? null,
    ),
    [analysisWindow, effectiveTwd, primarySummaryMetrics, primaryTrack, primaryWindContext],
  )
  const comparisonWindProgress = useMemo(
    () => calculateWindProgress(
      comparisonTrack?.samples ?? [],
      analysisWindow,
      effectiveTwd,
      comparisonWindContext.classification,
      comparisonSummaryMetrics?.distanceMeters ?? null,
    ),
    [analysisWindow, comparisonSummaryMetrics, comparisonTrack, comparisonWindContext, effectiveTwd],
  )
  // Segments use a window-independent per-sample wind reference (nearest modelled sample to
  // each sample's UTC time, or the manual value), so selecting a segment cannot re-segment.
  const modelledTwdAtTime = useMemo(
    () => createTwdTimeResolver(session.historical_conditions),
    [session.historical_conditions],
  )
  const segmentTwdAtTime = useMemo(
    () => createSegmentTwdAtTime(modelledTwdAtTime, manualTwdDegrees),
    [manualTwdDegrees, modelledTwdAtTime],
  )
  // Source detection stays window-independent; explicit TWD Leg continuity is handled below.
  const windSegments = useMemo(
    () => detectWindSegments(
      primaryTrack?.samples ?? [],
      availableRange,
      segmentTwdAtTime,
    ),
    [availableRange, primaryTrack, segmentTwdAtTime],
  )
  const shortcutRange = primaryPending && lastReconciliation !== null
    ? lastReconciliation.availableRange : availableRange
  const sessionRaceContexts = useMemo(
    () => buildSessionRaceContexts(sessionStarts, sessionRaces, shortcutRange),
    [sessionStarts, sessionRaces, shortcutRange],
  )
  const contextualWindSegments = useMemo(
    () => projectWindSegments(windSegments, sessionRaceContexts, primaryTrackGaps),
    [windSegments, sessionRaceContexts, primaryTrackGaps],
  )
  const analysisWindowShortcuts = useMemo(
    () => buildAnalysisWindowShortcuts(sessionStarts, sessionRaceContexts, contextualWindSegments, shortcutRange, primaryActivityId),
    [sessionStarts, sessionRaceContexts, contextualWindSegments, shortcutRange, primaryActivityId],
  )
  const pendingTwdLeg = useRef<{
    selected: Extract<AnalysisWindowShortcut, { kind: 'leg' }>
    window: AnalysisWindowRange
    primaryId: string
    comparisonId: string | null
  } | null>(null)
  // Defer ordinary invalidation until the pending TWD action has reconciled the old explicit Leg.
  const shortcut = useAnalysisWindowShortcut(
    analysisWindowShortcuts, analysisWindow, coveragePending || pendingTwdLeg.current !== null,
  )
  useLayoutEffect(() => {
    const pending = pendingTwdLeg.current
    if (pending === null) return
    pendingTwdLeg.current = null
    if (coveragePending || pending.primaryId !== primaryActivityId || pending.comparisonId !== comparisonActivityId
      || !sameAnalysisWindow(pending.window, analysisWindow)) return
    const match = matchLegAfterTwdChange(pending.selected.segment, contextualWindSegments)
    const option = match === null ? null : analysisWindowShortcuts.find(
      (candidate) => candidate.kind === 'leg' && candidate.segment === match,
    ) ?? null
    if (option !== null) selectAnalysisWindowShortcut(option)
    else if (analysisWindow !== null) shortcut.selectCustom(analysisWindow)
  }, [manualTwdDegrees, analysisWindowShortcuts, contextualWindSegments, analysisWindow, coveragePending, primaryActivityId, comparisonActivityId])
  const scopedWindSegments = useMemo(
    () => contextualWindSegments.filter((segment) => contextualSegmentOverlapsScope(segment, windSegmentListScope)),
    [windSegmentListScope, contextualWindSegments],
  )
  // Isolated C column (#192.3 option C): remove this memo and its prop to drop the column.
  const comparisonSegmentClassifications = useMemo(
    () => comparisonActivityId === null
      ? undefined
      : scopedWindSegments.map((segment) => classifySegmentInterval(
          comparisonTrack?.samples ?? [],
          segment,
          segmentTwdAtTime,
        )),
    [comparisonActivityId, comparisonTrack, scopedWindSegments, segmentTwdAtTime],
  )
  // Per-maneuver wind sector context (#211.1): entry/exit course references of each maneuver's
  // own track against the segment TWD reference at its center time; null without a TWD reference.
  const maneuverWindSectors = useMemo(
    () => deriveManeuverWindSectors(
      displayManeuvers,
      { primary: primaryTrack?.samples ?? [], comparison: comparisonTrack?.samples ?? [] },
      analysisWindow,
      segmentTwdAtTime,
    ),
    [analysisWindow, comparisonTrack, displayManeuvers, primaryTrack, segmentTwdAtTime],
  )
  const twsReference = useMemo(
    () => resolveTwsReference(
      analysisWindow === null
        ? Number.NaN
        : analysisWindow.start + (analysisWindow.end - analysisWindow.start) / 2,
      session.historical_conditions,
    ),
    [analysisWindow, session.historical_conditions],
  )
  const twsPresentation = resolveTwsPresentation(twsReference, manualTwsKnots)
  useEffect(() => {
    speedRef.current = speed
  }, [speed])

  useEffect(() => {
    setManeuverSelectionHistory(([current, previous]) => {
      const retainedCurrent = retainDisplayedManeuverSelection(current, displayManeuvers)
      if (retainedCurrent === null) return [null, null]
      return [
        retainedCurrent,
        retainDisplayedManeuverSelection(previous, displayManeuvers),
      ]
    })
  }, [displayManeuvers])

  useEffect(() => {
    if (primaryTrackState.status === 'loading') {
      setIsPlaying(false)
    }
  }, [primaryTrackState.status])

  useEffect(() => {
    if (!isPlaying || windowStart === null || windowEnd === null) return

    let animationFrame = 0
    let previousFrameTime = performance.now()
    const updatePlayback = (frameTime: number) => {
      const nextPlaybackTime = advancePlaybackTime(
        playbackTimeRef.current,
        frameTime - previousFrameTime,
        speedRef.current,
        windowStart,
        windowEnd,
      )
      previousFrameTime = frameTime
      playbackTimeRef.current = nextPlaybackTime
      setPlaybackTime(nextPlaybackTime)

      if (nextPlaybackTime >= windowEnd) {
        setIsPlaying(false)
        return
      }
      animationFrame = requestAnimationFrame(updatePlayback)
    }

    animationFrame = requestAnimationFrame(updatePlayback)
    return () => cancelAnimationFrame(animationFrame)
  }, [isPlaying, windowEnd, windowStart])

  function changePrimary(activityId: string | null) {
    if (!activityId) return
    setIsPlaying(false)
    setMapFocusRequest(null)
    setManeuverSelectionHistory([null, null])
    setPrimaryActivityId(activityId)
    if (activityId === comparisonActivityId) {
      setComparisonActivityId(null)
    }
  }

  function changeComparison(activityId: string | null) {
    setIsPlaying(false)
    setMapFocusRequest(null)
    setManeuverSelectionHistory([null, null])
    setComparisonActivityId(
      activityId === primaryActivityId ? null : activityId,
    )
  }

  function compareContextualActivity(activityId: string) {
    changeComparison(promoteContextualActivityToComparison(
      primaryActivityId,
      activityId,
    ))
  }

  function togglePlayback() {
    if (windowStart === null || windowEnd === null) return
    if (isPlaying) {
      setIsPlaying(false)
      return
    }

    if (playbackTimeRef.current >= windowEnd) {
      playbackTimeRef.current = windowStart
      setPlaybackTime(windowStart)
    }
    setIsPlaying(true)
  }

  function scrubTo(nextPlaybackTime: number, range: AnalysisWindowRange | null = analysisWindow) {
    if (range === null) return
    const nextReplay = selectReplayTime(
      nextPlaybackTime,
      range.start,
      range.end,
    )
    setIsPlaying(nextReplay.isPlaying)
    playbackTimeRef.current = nextReplay.playbackTime
    setPlaybackTime(nextReplay.playbackTime)
  }

  function selectManeuver(event: DisplayManeuver) {
    setManeuverSelectionHistory((current) => advanceManeuverSelection(current, event))
    scrubTo(event.centerTimeMs)
    mapFocusRequestIdRef.current += 1
    const navigation = createTimelineManeuverNavigation(
      event,
      mapFocusRequestIdRef.current,
    )
    setMapFocusRequest(navigation.focusRequest)
  }

  // Table rows only (#211.4): same selection as the timeline, plus bringing the map into view.
  function selectManeuverFromTable(event: DisplayManeuver) {
    selectManeuver(event)
    revealMapIfNeeded(mapPanelRef.current, { reducedMotion: prefersReducedMotion() })
  }

  // `seekWindow` is the window being committed in the same event, when it differs from the
  // rendered one (race selection, #239).
  function selectSessionStart(start: { time: number }, seekWindow = analysisWindow) {
    scrubTo(start.time, seekWindow)
    mapFocusRequestIdRef.current += 1
    const navigation = createSessionStartNavigation(start.time, mapFocusRequestIdRef.current)
    setMapFocusRequest(navigation.focusRequest)
  }

  // Shared by the map TWD control and the Wind section TWD controls (#192.3.2).
  function rememberSelectedLegForTwdChange() {
    pendingTwdLeg.current = shortcut.selected?.kind === 'leg' && analysisWindow !== null
      ? { selected: shortcut.selected, window: analysisWindow, primaryId: primaryActivityId, comparisonId: comparisonActivityId }
      : null
  }

  function stepTwd(step: -5 | 5) {
    rememberSelectedLegForTwdChange()
    setManualTwdDegrees((current) => stepViewerTwd(current ?? twdPresentation.automaticDegrees, step))
  }

  function resetTwd() {
    if (manualTwdDegrees === null) return
    rememberSelectedLegForTwdChange()
    setManualTwdDegrees(null)
  }

  function changeTwd(degrees: number) {
    if (manualTwdDegrees === degrees) return
    rememberSelectedLegForTwdChange()
    setManualTwdDegrees(degrees)
  }

  function commitAnalysisWindowRange(requestedRange: AnalysisWindowRange): AnalysisWindowRange | null {
    if (availableRange === null) return null
    const nextTimeline = commitSessionTimelineWindow(
      requestedRange,
      availableRange,
      playbackTimeRef.current,
    )
    if (nextTimeline === null) return null

    pendingTwdLeg.current = null
    shortcut.select(null)

    if (selectedStartInterval !== null && !windowWithinStart(nextTimeline.analysisWindow, selectedStartInterval)) {
      setSelectedStart(null)
    }

    setIsPlaying(nextTimeline.isPlaying)
    setMapFocusRequest(null)
    setManeuverSelectionHistory([null, null])
    setManeuverSectorFilterResetToken((token) => token + 1)
    setAnalysisWindow(nextTimeline.analysisWindow)
    analysisWindowRef.current = nextTimeline.analysisWindow
    playbackTimeRef.current = nextTimeline.playbackTime
    setPlaybackTime(nextTimeline.playbackTime)
    return nextTimeline.analysisWindow
  }

  // Window changes from outside the Wind segment list (timeline drag/selection and the
  // Analysis Window Reset) also reset the segment filter to All.
  function commitExternalAnalysisWindowRange(requestedRange: AnalysisWindowRange) {
    const committedRange = commitAnalysisWindowRange(requestedRange)
    if (committedRange === null) return
    setWindSegmentListScope(committedRange)
    setWindSegmentFilterResetToken((token) => token + 1)
  }

  function selectStartFromSummary(start: { label: string, time: number }) {
    const interval = availableStarts.find((candidate) => candidate.label === start.label && candidate.time === start.time)
    if (interval === undefined) return
    commitExternalAnalysisWindowRange({ start: interval.start, end: interval.end })
    setSelectedStart(start)
    shortcut.select(analysisWindowShortcuts.find((option) => option.kind === 'start'
      && option.start.label === start.label && option.start.time === start.time) ?? null)
    selectSessionStart(start, interval)
  }

  function selectAnalysisWindowShortcut(option: AnalysisWindowShortcut) {
    if (option.kind === 'start') {
      selectStartFromSummary(option.start)
      return
    }
    commitExternalAnalysisWindowRange(option.kind === 'race' ? option.race.window! : option.window)
    shortcut.select(option)
    if (option.kind === 'race') selectSessionStart({ time: option.race.startTime }, option.window)
  }

  function selectWindSegmentFromList(range: AnalysisWindowRange, segmentId?: string) {
    const committed = commitAnalysisWindowRange(range)
    if (committed === null) return
    shortcut.select(analysisWindowShortcuts.find((option) => (option.kind === 'windSegment' || option.kind === 'leg')
      && sameAnalysisWindow(option.window, committed)
      && (option.kind !== 'leg' || option.segment.id === segmentId)) ?? null)
  }

  function openSharePanel() {
    if (access.kind !== 'original') return
    setSharePanelOpen(true)
    setShareStatus('loading')
    createTemporarySessionShare(access.token).then((share) => {
      setTemporaryShare(share)
      setShareStatus('ready')
    }).catch((error: unknown) => {
      onAccessError(error)
      setShareStatus('error')
    })
  }

  const lastMap = useRef<ReactElement | null>(null)

  if (!primaryActivity) {
    return <p className="empty-state">This Session has no Activities.</p>
  }

  const hasNoTemporalOverlap = primaryTrack !== null
    && primaryRange !== null
    && comparisonTrack !== null
    && comparisonRange !== null
    && intersectAnalysisWindowRanges(primaryRange, comparisonRange) === null
  const canReplay = primaryTrack !== null
    && analysisWindow !== null
    && windowStart !== null
    && windowEnd !== null
    && primaryWindowSamples.length > 0
  const primaryTrackLoading = primaryActivityId !== ''
    && (
      primaryTrackState.activityId !== primaryActivityId
      || primaryTrackState.status === 'loading'
    )
  const comparisonTrackLoading = comparisonActivityId !== null
    && (
      comparisonTrackState.activityId !== comparisonActivityId
      || comparisonTrackState.status === 'loading'
    )
  const comparisonTrackUnavailable = comparisonActivityId !== null
    && comparisonTrackState.activityId === comparisonActivityId
    && (
      comparisonTrackState.status === 'not-found'
      || comparisonTrackState.status === 'error'
      || (comparisonTrackState.status === 'ready' && comparisonRange === null)
    )

  const uniqueSailorCount = session.sailor_count

  return (
    <main className="page-shell viewer-page">
      <SessionViewerHeader />
      {sharePanelOpen && access.kind === 'original' && (
        <SessionSharePanel
          share={temporaryShare}
          status={shareStatus}
          onClose={() => setSharePanelOpen(false)}
          origin={window.location.origin}
        />
      )}

      <section className="session-summary" aria-labelledby="session-summary-heading">
        <SessionSummaryHeading
          access={access}
          identity={formatSessionIdentity(
            session.location_label,
            session.location_country,
            session.start_time,
          )}
          expiresAt={access.kind === 'temporary'
            ? access.expiresAt
            : (session as SharedSessionDetail).session_access_expires_at}
          onShare={openSharePanel}
        />
        <p>{formatSessionRange(session.start_time, session.end_time)}</p>
        <p>{formatSessionDuration(session.start_time, session.end_time)} · {uniqueSailorCount} {uniqueSailorCount === 1 ? 'sailor' : 'sailors'}</p>
      </section>

      <section className="selector-panel" aria-label="Activity selection">
        <ActivitySelector
          label="My track"
          activities={session.activities}
          labels={selectorLabels}
          selectedId={primaryActivityId}
          onChange={changePrimary}
        />
        <ActivitySelector
          label="Compare"
          activities={comparisonOptions}
          labels={selectorLabels}
          selectedId={comparisonActivityId}
          onChange={changeComparison}
          optional
        />
      </section>

      {comparisonTrackLoading && (
        <p className="track-load-message" aria-live="polite">
          Loading comparison track…
        </p>
      )}
      {comparisonTrackUnavailable && (
        <p className="track-load-message" role="alert">
          Comparison track unavailable.
        </p>
      )}

      {primaryTrackLoading && lastMap.current ? lastMap.current : primaryTrackLoading ? (
        <section className="track-unavailable" aria-live="polite">
          <strong>Loading track…</strong>
        </section>
      ) : canReplay && primaryTrack ? (
        (lastMap.current = <TrackMap
          panelRef={mapPanelRef}
          primaryVisibleSamples={primaryWindowSamples}
          comparisonVisibleSamples={comparisonWindowSamples}
          contextualActivities={contextualMapActivities}
          // A course start line is drawn by the course layer, never again as a Session start line.
          sessionStartLines={analysisWindow ? visibleDeduplicatedSessionStartLines(
            sessionStartLines.filter((line) => line.source === 'vkx'), analysisWindow,
          ) : []}
          courses={sessionCourses}
          fitContextKey={createMapFitContextKey(
            primaryTrack.activity_id,
            comparisonTrack?.activity_id ?? null,
            windowStart,
            windowEnd,
          )}
          focusRequest={mapFocusRequest}
          selectedManeuverHighlights={selectedManeuverHighlights}
          primaryActivityIdentity={formatActivityIdentity(primaryActivity)}
          comparisonActivityIdentity={comparisonActivity
            ? formatActivityIdentity(comparisonActivity)
            : null}
          primaryBoatPosition={primaryReplayPresentation.position}
          comparisonBoatPosition={comparisonReplayPresentation.position}
          primaryNoGpsData={primaryReplayPresentation.noGpsData}
          comparisonNoGpsData={comparisonReplayPresentation.noGpsData}
          hasComparison={comparisonTrack !== null}
          playbackTime={playbackTime}
          primarySog={primaryReplayPresentation.sog}
          primaryCog={primaryReplayPresentation.cog}
          primaryHeel={primaryReplayPresentation.heel}
          primaryTrim={primaryReplayPresentation.trim}
          comparisonSog={comparisonReplayPresentation.sog}
          comparisonCog={comparisonReplayPresentation.cog}
          comparisonHeel={comparisonReplayPresentation.heel}
          comparisonTrim={comparisonReplayPresentation.trim}
          onCompareContextualActivity={compareContextualActivity}
          historicalConditionsSample={historicalConditionsSample}
          historicalConditionsWeatherProvider={session.historical_conditions?.weather_source?.provider ?? null}
          historicalConditionsMarineProvider={session.historical_conditions?.marine_source?.provider ?? null}
          twdReference={twdReference}
          twdPresentation={twdPresentation}
          onTwdStep={stepTwd}
          onTwdAutomatic={resetTwd}
          onTwdGestureCommit={changeTwd}
          twsReference={twsReference}
          twsPresentation={twsPresentation}
          onTwsStep={(step) => setManualTwsKnots((current) => stepViewerTws(
            current ?? twsPresentation.speedKnots,
            step,
          ))}
          onTwsReset={() => setManualTwsKnots(null)}
        />)
      ) : (
        <section className="track-unavailable" aria-live="polite">
          <strong>
            {hasNoTemporalOverlap ? 'No comparable GPS/UTC interval' : 'Track unavailable'}
          </strong>
          <span>
            {hasNoTemporalOverlap
              ? 'The selected Activities do not overlap in GPS/UTC time.'
              : 'Track unavailable.'}
          </span>
        </section>
      )}

      <SelectedManeuvers current={selectedManeuver} previous={previousManeuver} />
      <AnalysisWindow
        availableRange={primaryPending && lastReconciliation !== null
          ? lastReconciliation.availableRange
          : availableRange}
        analysisWindow={analysisWindow}
        primarySamples={primaryAvailableSamples}
        comparisonSamples={comparisonAvailableSamples}
        fleetSogActivities={contextualWindowActivities}
        primaryGaps={primaryTrackGaps}
        comparisonGaps={comparisonTrackGaps}
        maneuvers={timelineManeuvers}
        sessionStarts={canReplay && availableRange !== null ? sessionStarts : []}
        startGunTime={activeStart?.time ?? null}
        fleetContextSelected={selectedStart !== null}
        onSessionStartSelect={selectSessionStart}
        shortcuts={analysisWindowShortcuts}
        selectedShortcut={shortcut.selected}
        isCustomShortcut={shortcut.isCustom}
        onShortcutSelect={selectAnalysisWindowShortcut}
        hasComparison={comparisonActivityId !== null}
        {...createAnalysisWindowSummaryMetrics(
          primarySummaryMetrics,
          comparisonActivityId !== null,
          comparisonSummaryMetrics,
        )}
        {...createAnalysisWindowManeuverCounts(
          primaryManeuverAnalytics,
          comparisonManeuverAnalytics,
          displayManeuvers,
        )}
        replay={createAnalysisWindowReplay(
          canReplay,
          playbackTime,
          isPlaying,
          speed,
          togglePlayback,
          setSpeed,
        )}
        onRangeChange={commitExternalAnalysisWindowRange}
        onLeaveStartContext={() => setSelectedStart(null)}
        hasStartContext={activeStart !== null}
        onManeuverSelect={selectManeuver}
        // A plain timeline tap seeks and focuses the Primary boat like a Start tap (#247).
        onTimelineTap={(time) => selectSessionStart({ time })}
      />
      {analysisWindow !== null && (
        <div className="content-section analysis-panel-selector" role="group" aria-label="Analysis sections">
          {([
            ...(sessionStarts.length > 0 ? [{ key: 'start' as const, label: 'Start' }] : []),
            { key: 'maneuvers' as const, label: 'Maneuvers' },
            ...(effectiveTwd !== null && twdPresentation.displayDegrees !== null
              ? [{ key: 'points' as const, label: 'Points of Sail' }] : []),
            { key: 'fleet' as const, label: 'Fleet' },
          ]).map(({ key, label }) => (
            <button key={key} id={`analysis-${key}-button`} type="button"
              className={openAnalysisPanel === key ? 'is-active' : ''}
              aria-pressed={openAnalysisPanel === key}
              aria-expanded={openAnalysisPanel === key}
              aria-controls={`analysis-${key}-panel`}
              onClick={() => setOpenAnalysisPanel((current) => current === key ? null : key)}>
              {label}
            </button>
          ))}
        </div>
      )}
      {analysisWindow !== null && sessionStarts.length > 0 && (
        <StartAnalysisSection rows={startAnalysisRows} analysisWindow={analysisWindow}
          availableStarts={availableStarts} selectedStart={activeStart} onSelect={selectStartFromSummary}
          fleet={{ activities: session.activities, tracks: startFleetTracks, lines: sessionStartLines,
            primaryId: primaryActivityId, comparisonId: comparisonActivityId, onCompare: compareContextualActivity }}
          panel={{ expanded: openAnalysisPanel === 'start', id: 'analysis-start-panel', labelId: 'analysis-start-button' }} />
      )}
      {analysisWindow !== null && (
        <ManeuverEventTable
          panel={{ expanded: openAnalysisPanel === 'maneuvers', id: 'analysis-maneuvers-panel', labelId: 'analysis-maneuvers-button' }}
          events={displayManeuvers}
          primaryDetectorMode={primaryManeuverAnalytics?.detector_mode}
          comparisonDetectorMode={comparisonManeuverAnalytics?.detector_mode}
          primaryStatus={maneuverPresentationStatus(
            primaryManeuverState,
            primaryActivityId || null,
          )}
          comparisonStatus={comparisonActivityId === null
            ? undefined
            : maneuverPresentationStatus(
                comparisonManeuverState,
                comparisonActivityId,
              )}
          selectedManeuverKey={maneuverSelectionHistory[0]}
          onSelect={selectManeuverFromTable}
          windSectors={maneuverWindSectors}
          sectorFilterResetKey={`${primaryActivityId}:${comparisonActivityId ?? ''}:${maneuverSectorFilterResetToken}`}
        />
      )}
      {analysisWindow !== null && effectiveTwd !== null && twdPresentation.displayDegrees !== null && (
        <WindContextSection
          panel={{ expanded: openAnalysisPanel === 'points', id: 'analysis-points-panel', labelId: 'analysis-points-button' }}
          effectiveTwd={effectiveTwd}
          displayDegrees={twdPresentation.displayDegrees}
          primary={primaryWindContext}
          comparison={comparisonActivityId === null ? undefined : comparisonWindContext}
          primaryProgress={primaryWindProgress}
          comparisonProgress={comparisonActivityId === null ? undefined : comparisonWindProgress}
          segments={scopedWindSegments}
          analysisWindow={analysisWindow}
          isCustomWindow={shortcut.isCustom}
          availableRange={availableRange}
          onSegmentSelect={selectWindSegmentFromList}
          filterResetKey={`${primaryActivityId}:${windSegmentFilterResetToken}`}
          comparisonSegmentClassifications={comparisonSegmentClassifications}
          onTwdStep={stepTwd}
          onTwdReset={resetTwd}
          twdReference={twdReference}
          twdPresentation={twdPresentation}
        />
      )}
      {analysisWindow !== null && <FleetAnalysisSection
        expanded={openAnalysisPanel === 'fleet'} activities={session.activities} tracks={fleetTracks}
        unavailable={contextualTrackState.unavailable} primaryId={primaryActivityId} comparisonId={comparisonActivityId}
        primaryStatus={fleetTracks.has(primaryActivityId) ? 'ready' : primaryTrackState.activityId === primaryActivityId ? primaryTrackState.status : 'loading'}
        comparisonStatus={comparisonActivityId && fleetTracks.has(comparisonActivityId) ? 'ready' : comparisonTrackState.activityId === comparisonActivityId ? comparisonTrackState.status : 'loading'}
        window={analysisWindow} availableRange={availableRange} playbackTime={playbackTime} playing={isPlaying}
        coveragePending={coveragePending}
        effectiveTwd={effectiveTwd} twdReference={twdReference} twdPresentation={twdPresentation}
        onTwdStep={stepTwd} onTwdReset={resetTwd} onCompare={compareContextualActivity} />}
      <ComparisonTable
        primaryLabel={summaryLabels.get(primaryActivity.id) ?? ''}
        primaryMetrics={primarySummaryMetrics}
        comparisonLabel={
          comparisonActivity
            ? summaryLabels.get(comparisonActivity.id)
            : undefined
        }
        comparisonMetrics={comparisonSummaryMetrics}
      />
      <MetricSelector
        selectedMetric={selectedMetric}
        onChange={setSelectedMetric}
      />
      {selectedMetric === 'VS'
        ? analysisWindow && primaryTrack && (
            <VsDistributionView
              primarySamples={primaryTrack.samples}
              comparisonSamples={comparisonTrack?.samples}
              analysisWindow={analysisWindow}
            />
          )
        : (
            <MetricChart
              metric={selectedMetric}
              primarySamples={canReplay ? primaryWindowSamples : null}
              comparisonSamples={comparisonActivity ? comparisonWindowSamples : undefined}
              playbackTime={canReplay ? playbackTime : null}
              primaryLabel={formatActivityIdentity(primaryActivity)}
              comparisonLabel={
                comparisonActivity
                  ? formatActivityIdentity(comparisonActivity)
                  : undefined
              }
              startTimeReference={activeStart && analysisWindow
                ? { gunTime: activeStart.time, range: analysisWindow }
                : undefined}
            />
          )}
      {analysisWindow !== null && (
        <ManeuverProfiles
          primary={primaryProfilePopulation}
          comparison={comparisonActivityId === null ? undefined : comparisonProfilePopulation}
        />
      )}
      <IndividualAnalysis
        primaryActivity={{
          id: primaryActivity.id,
          label: formatActivityIdentity(primaryActivity),
          samples: canReplay ? primaryWindowSamples : null,
          canonicalSamples: primaryTrack?.samples ?? null,
          colorRole: 'primary',
        }}
        comparisonActivity={comparisonActivity && comparisonTrack
          ? {
              id: comparisonActivity.id,
              label: formatActivityIdentity(comparisonActivity),
              samples: comparisonWindowSamples,
              canonicalSamples: comparisonTrack.samples,
              colorRole: 'comparison',
            }
          : undefined}
        playbackTime={canReplay ? playbackTime : null}
        analysisWindow={analysisWindow}
      />
    </main>
  )
}

type PageStatus =
  | 'loading'
  | 'ready'
  | 'not-found'
  | 'temporary-expired'
  | 'temporary-unavailable'
  | 'error'

export default function SessionViewerPage({
  accessKind = 'original',
}: {
  accessKind?: 'original' | 'temporary'
}) {
  const { token } = useParams()
  const [session, setSession] = useState<SessionDetail | null>(null)
  const [access, setAccess] = useState<SessionAccess | null>(null)
  const [status, setStatus] = useState<PageStatus>('loading')
  const onAccessError = useCallback((error: unknown) => {
    if (error instanceof TemporaryAccessExpiredError) setStatus('temporary-expired')
    else if (error instanceof TemporaryAccessUnavailableError) setStatus('temporary-unavailable')
    else if (error instanceof SessionNotFoundError || error instanceof TemporaryAccessNotFoundError) setStatus('not-found')
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    let isCurrent = true

    setSession(null)
    setAccess(null)
    setStatus('loading')

    if (!token) {
      setStatus('not-found')
      return () => {
        isCurrent = false
        controller.abort()
      }
    }

    const requestedAccess: SessionAccess = accessKind === 'original'
      ? { kind: 'original', token }
      : { kind: 'temporary', token, expiresAt: '' }
    getSessionForAccess(requestedAccess, controller.signal).then((loadedSession) => {
      if (!isCurrent) return
      setSession(loadedSession)
      setAccess(accessKind === 'original'
        ? requestedAccess
        : {
            kind: 'temporary',
            token,
            expiresAt: (loadedSession as TemporarySessionDetail).temporary_access_expires_at,
          })
      setStatus('ready')
    }).catch((error: unknown) => {
      if (!isCurrent || (error instanceof DOMException && error.name === 'AbortError')) return
      if (error instanceof TemporaryAccessExpiredError) {
        setStatus('temporary-expired')
      } else if (error instanceof TemporaryAccessUnavailableError) {
        setStatus('temporary-unavailable')
      } else if (
        error instanceof SessionNotFoundError
        || error instanceof TemporaryAccessNotFoundError
      ) {
        setStatus('not-found')
      } else {
        setStatus('error')
      }
    })

    return () => {
      isCurrent = false
      controller.abort()
    }
  }, [accessKind, token])

  if (status === 'loading') {
    return (
      <main className="page-shell not-found-page" aria-live="polite">
        <TackBarBrand />
        <h1>Loading Session…</h1>
      </main>
    )
  }

  if (status === 'not-found') {
    return accessKind === 'temporary'
      ? <TemporaryAccessUnavailable state="not-found" />
      : <SharedSessionUnavailable />
  }

  if (status === 'temporary-expired') {
    return <TemporaryAccessUnavailable state="expired" />
  }

  if (status === 'temporary-unavailable') {
    return <TemporaryAccessUnavailable state="unavailable" />
  }

  if (status === 'error' || !session || !access) {
    return (
      <main className="page-shell not-found-page" role="alert">
        <TackBarBrand />
        <h1>Unable to load Session.</h1>
        <p>Please try the shared link again later.</p>
      </main>
    )
  }

  return <SessionViewer key={`${accessKind}:${token}`} access={access} session={session} onAccessError={onAccessError} />
}

export function SharedSessionUnavailable() {
  return (
    <main className="page-shell not-found-page">
      <TackBarBrand />
      <h1>Session not found</h1>
      <p>This shared link is unavailable.</p>
    </main>
  )
}

export function TemporaryAccessUnavailable({
  state,
}: {
  state: 'not-found' | 'expired' | 'unavailable'
}) {
  const heading = state === 'expired'
    ? 'Temporary access expired'
    : state === 'unavailable'
      ? 'Temporary access no longer available'
      : 'Session not found'
  const detail = state === 'expired'
    ? 'This temporary shared access has reached its expiry time.'
    : state === 'unavailable'
      ? 'This temporary shared access is no longer valid.'
      : 'This temporary shared link is not recognized.'
  return (
    <main className="page-shell not-found-page">
      <TackBarBrand />
      <h1>{heading}</h1>
      <p>{detail}</p>
    </main>
  )
}
