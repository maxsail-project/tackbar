// @vitest-environment jsdom
import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '../api/tackbarApi'
import type { ActivityManeuverAnalytics, Maneuver } from '../types/maneuver'
import type { HistoricalConditionsSample, SharedSessionDetail } from '../types/session'
import type { ActivityTrack } from '../types/track'
import type { DisplayManeuver } from '../utils/maneuverEvents'
import type { SelectedManeuverHighlight } from '../utils/selectedManeuverGeometry'
import type { AnalysisWindowShortcut } from '../components/AnalysisWindowShortcuts'
import type { TwdReference } from '../utils/twdReference'
import type { TwdPresentation } from '../utils/twdPresentation'
import type { TwsPresentation, TwsReference } from '../utils/twsReference'
import { PLAYBACK_SPEEDS, type PlaybackSpeed } from '../utils/replay'
import { calculateSummaryMetrics } from '../utils/summaryMetrics'
import { startApproachSamples, startTimerActivity, START_FIXTURE_BOAT, START_FIXTURE_PIN } from '../utils/startAnalysisTestFixtures'
import SessionViewerPage, { SessionViewer } from './SessionViewerPage'

vi.mock('../api/tackbarApi', () => ({
  getActivityTrackForAccess: vi.fn(),
  getActivityManeuversForAccess: vi.fn(),
  getSessionForAccess: vi.fn(),
  getSessionRaceTimerEventsForAccess: vi.fn(),
  getSessionCoursesForAccess: vi.fn(),
  createTemporarySessionShare: vi.fn(),
  ActivityTrackNotFoundError: class extends Error {},
  ActivityManeuverAnalyticsNotFoundError: class extends Error {},
  SessionNotFoundError: class extends Error {},
  TemporaryAccessExpiredError: class extends Error {},
  TemporaryAccessNotFoundError: class extends Error {},
  TemporaryAccessUnavailableError: class extends Error {},
}))
vi.mock('../utils/summaryMetrics', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../utils/summaryMetrics')>()
  return { ...actual, calculateSummaryMetrics: vi.fn(actual.calculateSummaryMetrics) }
})
let latestHighlights: SelectedManeuverHighlight[] | null = null
// Every Analysis Window render, to prove no commit pairs the Comparison with a stale window (#236).
const analysisWindowRenders: {
  analysisWindow: { start: number, end: number } | null
  availableRange: { start: number, end: number } | null
  comparisonSampleCount: number
}[] = []
vi.mock('../components/TrackMap', () => ({
  default: ({ courses = [], selectedManeuverHighlights, playbackTime, focusRequest, historicalConditionsSample, twdReference, twdPresentation, onTwdStep, onTwdAutomatic, onTwdGestureCommit, twsReference, twsPresentation, onTwsStep, onTwsReset, panelRef }: {
    panelRef?: { current: HTMLDivElement | null },
    courses?: { course_id: string }[],
    selectedManeuverHighlights: SelectedManeuverHighlight[], playbackTime: number,
    focusRequest: { activityRole: string, requestId: number } | null,
    historicalConditionsSample: HistoricalConditionsSample | null,
    twdReference: TwdReference, twdPresentation: TwdPresentation,
    onTwdStep: (step: -5 | 5) => void, onTwdAutomatic: () => void,
    onTwdGestureCommit: (degrees: number) => void,
    twsReference: TwsReference, twsPresentation: TwsPresentation, onTwsStep: (step: -1 | 1) => void, onTwsReset: () => void,
  }) => {
    latestHighlights = selectedManeuverHighlights
    return (
    <div ref={panelRef} data-map-courses={courses.map((course) => course.course_id).join(',')} data-map-playback-time={playbackTime} data-focus-role={focusRequest?.activityRole ?? ''} data-focus-request={focusRequest?.requestId ?? ''} data-weather-time={historicalConditionsSample?.time ?? ''} data-twd={twdPresentation.displayDegrees ?? 'unavailable'} data-twd-bearing={twdPresentation.bearing} data-twd-manual={twdPresentation.manual} data-twd-original={twdReference.status === 'available' ? twdReference.directionDegrees : 'unavailable'} data-tws={twsPresentation.speedKnots ?? 'unavailable'} data-tws-manual={twsPresentation.manual} data-tws-original={twsReference.status === 'available' ? twsReference.speedKnots : 'unavailable'}>
      <button data-twd-minus onClick={() => onTwdStep(-5)}>−5</button><button data-twd-plus onClick={() => onTwdStep(5)}>+5</button><button data-twd-auto onClick={onTwdAutomatic}>Auto</button><button data-twd-gesture onClick={() => onTwdGestureCommit(355)}>Gesture</button>
      <button data-tws-minus onClick={() => onTwsStep(-1)}>−1 kt</button><button data-tws-plus onClick={() => onTwsStep(1)}>+1 kt</button><button data-tws-reset onClick={onTwsReset}>Reset TWS</button>
      {selectedManeuverHighlights.map((highlight) =>
      <span key={highlight.selectionIndex} data-map-highlight={highlight.selectionIndex} data-role={highlight.activityRole} data-geometry={JSON.stringify(highlight.geoJson.geometry.coordinates)} />
    )}</div>)
  },
  createMapFitContextKey: () => 'test-map',
}))
vi.mock('../components/SessionShare', () => ({
  SessionViewerHeader: () => <header data-viewer-section="header" />,
  SessionSummaryHeading: () => null,
  SessionSharePanel: () => null,
}))
vi.mock('../components/VsDistributionView', () => ({ default: () => <section data-viewer-section="vs" /> }))
vi.mock('../components/MetricChart', () => ({ default: () => null }))
vi.mock('../components/IndividualAnalysis', () => ({ default: () => <section data-viewer-section="individual-analysis" /> }))
vi.mock('../components/MetricSelector', () => ({ default: () => <section data-viewer-section="track-analysis" />, DEFAULT_VIEWER_METRIC_VIEW: 'VS' }))
vi.mock('../components/ManeuverEventTable', () => ({
  default: ({ panel, events, onSelect, windSectors, sectorFilterResetKey }: {
    panel?: { expanded: boolean, id: string, labelId: string },
    events: DisplayManeuver[], onSelect: (event: DisplayManeuver) => void,
    windSectors?: ReadonlyMap<string, unknown> | null, sectorFilterResetKey?: string,
  }) =>
    <section data-viewer-section="maneuver-analysis" aria-labelledby={panel?.labelId} data-sector-available={windSectors !== null && windSectors !== undefined} data-sector-reset-key={sectorFilterResetKey}>
      <div id={panel?.id} hidden={!panel?.expanded}>{events.map((event) => <button key={`${event.activityRole}:${event.centerTimeMs}`} type="button" data-table-event={event.centerTimeMs} onClick={() => onSelect(event)}>Table event</button>)}</div>
    </section>,
}))
vi.mock('../components/AnalysisWindow', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../components/AnalysisWindow')>()),
  default: ({ maneuvers, sessionStarts, shortcuts = [], onShortcutSelect, analysisWindow, availableRange, comparisonSamples = [], fleetSogActivities = [], onManeuverSelect, onSessionStartSelect, onRangeChange, replay }: {
    maneuvers: DisplayManeuver[]
    comparisonSamples?: unknown[]
    fleetSogActivities?: { id: string, visibleSamples: unknown[] }[]
    sessionStarts: { label: string, time: number, activityIds: string[] }[]
    shortcuts?: AnalysisWindowShortcut[]
    onShortcutSelect: (option: AnalysisWindowShortcut) => void
    analysisWindow: { start: number, end: number } | null
    availableRange: { start: number, end: number } | null
    onManeuverSelect: (event: DisplayManeuver) => void
    onSessionStartSelect: (start: { label: string, time: number, activityIds: string[] }) => void
    onRangeChange: (range: { start: number, end: number }) => void
    replay: { playbackTime: number, isPlaying: boolean, speed: PlaybackSpeed, onSpeedChange: (speed: PlaybackSpeed) => void, onTogglePlayback: () => void } | null
  }) => (analysisWindowRenders.push({ analysisWindow, availableRange, comparisonSampleCount: comparisonSamples.length }),
  <section aria-label="Analysis Window test controls" data-window={analysisWindow ? `${analysisWindow.start}:${analysisWindow.end}` : ''} data-playing={replay?.isPlaying} data-fleet-ids={fleetSogActivities.map((activity) => activity.id).join(',')}>
    {maneuvers.map((event) => <button key={`${event.activityRole}:${event.centerTimeMs}`} type="button" data-marker={event.centerTimeMs} onClick={() => onManeuverSelect(event)}>Timeline event</button>)}
    {sessionStarts.filter((start) => analysisWindow && start.time >= analysisWindow.start && start.time <= analysisWindow.end)
      .map((start) => <button key={start.label} type="button" data-start={start.label} data-start-time={start.time} onClick={() => onSessionStartSelect(start)}>{start.label}</button>)}
    {shortcuts.filter((option) => option.kind === 'race').map((option) => <button key={option.id} type="button" data-race={option.label} onClick={() => onShortcutSelect(option)}>{option.label}</button>)}
    <button type="button" data-change-window onClick={() => onRangeChange({ start: start + 1_000, end: start + 9_000 })}>Change window</button>
    <button type="button" data-narrow-window onClick={() => onRangeChange({ start: start + 7_000, end: start + 10_000 })}>Narrow window</button>
    <button type="button" data-boundary-window onClick={() => onRangeChange({ start: start + 201_000, end: start + 400_000 })}>Boundary window</button>
    <button type="button" data-empty-window onClick={() => onRangeChange({ start: start + 180_000, end: start + 190_000 })}>Empty window</button>
    <button type="button" data-reset-window onClick={() => availableRange && onRangeChange(availableRange)}>Reset window</button>
    <button type="button" data-play-replay onClick={replay?.onTogglePlayback}>Play replay</button>
    <select aria-label="Playback speed test" value={replay?.speed} onChange={(event) => replay?.onSpeedChange(Number(event.target.value) as PlaybackSpeed)}>
      {PLAYBACK_SPEEDS.map((speed) => <option key={speed} value={speed}>x{speed}</option>)}
    </select>
    <output data-playback-time={replay?.playbackTime} />
  </section>),
}))

const start = Date.UTC(2031, 0, 1, 10)
const session: SharedSessionDetail = {
  start_time: new Date(start).toISOString(),
  end_time: new Date(start + 10_000).toISOString(),
  session_access_expires_at: new Date(start + 86_400_000).toISOString(),
  location_label: null,
  location_country: null,
  historical_conditions: null,
  sailor_count: 3,
  activities: ['a', 'b', 'c'].map((id) => ({
    id,
    device_name: 'Test device',
    start_time: new Date(start).toISOString(),
    end_time: new Date(start + 10_000).toISOString(),
    sample_count: 11,
    sailor: { name: id.toUpperCase(), display_label: `${id}@` },
    boat: null,
  })),
}

const windSession: SharedSessionDetail = {
  ...session,
  historical_conditions: {
    weather_source: { provider: 'open-meteo' }, marine_source: null,
    hourly: [4, 9].map((seconds, index) => ({
      time: new Date(start + seconds * 1_000).toISOString(),
      wind_direction_10m_deg: index === 0 ? 91.6 : 180,
      air_temperature_c: null, wind_speed_10m_kn: null, wind_gusts_10m_kn: null,
      cloud_cover_pct: null, wave_height_m: null, wave_direction_deg: null, wave_period_s: null,
    })),
  },
}

const speedSession: SharedSessionDetail = {
  ...windSession,
  historical_conditions: {
    ...windSession.historical_conditions!,
    hourly: windSession.historical_conditions!.hourly.map((sample, index) => ({
      ...sample, wind_speed_10m_kn: index === 0 ? 12.5 : 20.5,
      wind_gusts_10m_kn: index === 0 ? 18 : 27,
    })),
  },
}

function track(activityId: string): ActivityTrack {
  return {
    activity_id: activityId,
    samples: Array.from({ length: 11 }, (_, seconds) => ({
      utc: new Date(start + seconds * 1_000).toISOString(),
      lat: 0,
      lon: seconds / 1_000,
      dist: 0,
      sog: 5,
      cog: 90,
      hdg: 90,
      heel: null,
      trim: null,
    })),
  }
}

function maneuver(seconds: number): Maneuver {
  const time = new Date(start + seconds * 1_000).toISOString()
  return {
    start_time: time,
    center_time: time,
    end_time: time,
    heading_change_deg: 75,
    course_change_deg: null,
    peak_turn_rate_deg_s: null,
    peak_turn_rate_time: null,
    duration_s: 2,
    sog_entry_kn: 5,
    sog_min_kn: 4,
    sog_exit_kn: 5,
  }
}

function analytics(activityId: string): ActivityManeuverAnalytics {
  return {
    activity_id: activityId,
    status: 'available',
    detector_mode: 'HIGH',
    signal_basis: ['hdg'],
    maneuvers: (activityId === 'a' ? [2, 4] : activityId === 'b' ? [6] : [8]).map(maneuver),
  }
}

let container: HTMLDivElement
let root: Root
let nextFrame: FrameRequestCallback | null

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  vi.mocked(api.getActivityTrackForAccess).mockImplementation(async (_access, activityId) => track(activityId))
  vi.mocked(api.getActivityManeuversForAccess).mockImplementation(async (_access, activityId) => analytics(activityId))
  vi.mocked(api.getSessionCoursesForAccess).mockResolvedValue({ courses: [] })
  vi.mocked(api.getSessionRaceTimerEventsForAccess).mockResolvedValue({ activities: [
    { activity_id: 'a', race_timer_events: [{ timestamp: new Date(start + 5_000).toISOString(), event_type: 3 }], line_positions: [] },
    { activity_id: 'b', race_timer_events: [{ timestamp: new Date(start + 5_500).toISOString(), event_type: 3 }], line_positions: [] },
    { activity_id: 'c', race_timer_events: [], line_positions: [] },
  ] })
  nextFrame = null
  vi.stubGlobal('requestAnimationFrame', vi.fn((callback: FrameRequestCallback) => {
    nextFrame = callback
    return 1
  }))
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

describe('mid-session access failures', () => {
  it.each([
    [api.TemporaryAccessExpiredError, 'Temporary access expired'],
    [api.TemporaryAccessUnavailableError, 'Temporary access no longer available'],
  ])('shows the specific state after a later track request fails', async (ErrorType, heading) => {
    vi.mocked(api.getSessionForAccess).mockResolvedValue({ ...session, temporary_access_expires_at: new Date(start + 86_400_000).toISOString() })
    const rejectRequests: ((reason: Error) => void)[] = []
    vi.mocked(api.getActivityTrackForAccess).mockImplementation((_access, id) => id === 'b'
      ? new Promise((_resolve, reject) => { rejectRequests.push(reject) }) : Promise.resolve(track(id)))
    await act(async () => root.render(<MemoryRouter initialEntries={['/q/test']}><Routes><Route path="/q/:token" element={<SessionViewerPage accessKind="temporary" />} /></Routes></MemoryRouter>))
    await choose('My track', 'b')
    await act(async () => rejectRequests.forEach((reject) => reject(new ErrorType())))
    expect(container.querySelector('h1')?.textContent).toBe(heading)
  })
})

describe('Primary loading transition', () => {
  it('keeps the map and narrowed window while a new Primary loads', async () => {
    let resolveTrack!: (value: ActivityTrack) => void
    vi.mocked(api.getActivityTrackForAccess).mockImplementation((_access, id) => id === 'b'
      ? new Promise((resolve) => { resolveTrack = resolve }) : Promise.resolve(track(id)))
    await mountViewer()
    await click('[data-change-window]')
    const originalMap = container.querySelector('[data-twd]')
    await choose('My track', 'b')
    expect(container.querySelector('[data-twd]')).toBe(originalMap)
    expect(container.querySelector('[data-window]')?.getAttribute('data-window')).toBe(`${start + 1000}:${start + 9000}`)
    await act(async () => resolveTrack(track('b')))
    expect(container.querySelector('[data-twd]')).toBe(originalMap)
    expect(container.querySelector('[data-window]')?.getAttribute('data-window')).toBe(`${start + 1000}:${start + 9000}`)
  })
})

describe('Viewer TWD state', () => {
  it('starts a gesture correction from unavailable North-up and restores unavailable on Reset', async () => {
    await mountViewer('original', session)
    const mapState = () => container.querySelector('[data-twd]')!
    await click('[data-twd-gesture]')
    expect(mapState().getAttribute('data-twd')).toBe('355')
    expect(mapState().getAttribute('data-twd-bearing')).toBe('355')
    expect(mapState().getAttribute('data-twd-manual')).toBe('true')
    expect(mapState().getAttribute('data-twd-original')).toBe('unavailable')
    await click('[data-twd-auto]')
    expect(mapState().getAttribute('data-twd')).toBe('unavailable')
    expect(mapState().getAttribute('data-twd-bearing')).toBe('0')
  })

  it.each(['original', 'temporary'] as const)('uses the existing manual TWD state for gesture commits on %s access', async (accessKind) => {
    await mountViewer(accessKind, windSession)
    const mapState = () => container.querySelector('[data-twd]')!
    await click('[data-twd-gesture]')
    expect(mapState().getAttribute('data-twd')).toBe('355')
    expect(mapState().getAttribute('data-twd-bearing')).toBe('355')
    expect(mapState().getAttribute('data-twd-manual')).toBe('true')
    expect(mapState().getAttribute('data-twd-original')).toBe('91.6')
    await click('[data-twd-plus]')
    expect(mapState().getAttribute('data-twd')).toBe('0')
    await click('[data-narrow-window]')
    expect(mapState().getAttribute('data-twd')).toBe('0')
    await click('[data-twd-auto]')
    expect(mapState().getAttribute('data-twd')).toBe('180')
    expect(mapState().getAttribute('data-twd-manual')).toBe('false')
  })

  it.each(['original', 'temporary'] as const)('resolves current-window wind and preserves a manual correction on %s access', async (accessKind) => {
    await mountViewer(accessKind, windSession)
    const mapState = () => container.querySelector('[data-twd]')!
    expect(mapState().getAttribute('data-twd')).toBe('90')
    expect(mapState().getAttribute('data-twd-original')).toBe('91.6')
    await click('[data-twd-plus]')
    expect(mapState().getAttribute('data-twd')).toBe('95')
    expect(mapState().getAttribute('data-twd-manual')).toBe('true')
    await click('[data-narrow-window]')
    expect(mapState().getAttribute('data-twd-original')).toBe('180')
    expect(mapState().getAttribute('data-twd')).toBe('95')
    await click('[data-twd-auto]')
    expect(mapState().getAttribute('data-twd')).toBe('180')
    expect(mapState().getAttribute('data-twd-manual')).toBe('false')
    await click('[data-reset-window]')
    expect(mapState().getAttribute('data-twd')).toBe('90')
    await click('[data-play-replay]')
    await act(async () => nextFrame!(performance.now() + 500))
    expect(mapState().getAttribute('data-twd')).toBe('90')
  })

  it.each(['original', 'temporary'] as const)('keeps manual TWS through Analysis Window changes without persistence on %s access', async (accessKind) => {
    await mountViewer(accessKind, windSession)
    const mapState = () => container.querySelector('[data-tws]')!
    expect(mapState().getAttribute('data-tws')).toBe('unavailable')
    await click('[data-tws-minus]')
    expect(mapState().getAttribute('data-tws')).toBe('0')
    await click('[data-tws-minus]')
    expect(mapState().getAttribute('data-tws')).toBe('0')
    await click('[data-tws-plus]')
    expect(mapState().getAttribute('data-tws')).toBe('1')
    expect(mapState().getAttribute('data-tws-manual')).toBe('true')
    await click('[data-change-window]')
    expect(mapState().getAttribute('data-tws')).toBe('1')
    await click('[data-tws-reset]')
    expect(mapState().getAttribute('data-tws')).toBe('unavailable')
    expect(mapState().getAttribute('data-tws-manual')).toBe('false')
    await click('[data-tws-plus]')
    expect(mapState().getAttribute('data-tws')).toBe('1')
    expect(vi.mocked(api.createTemporarySessionShare)).not.toHaveBeenCalled()
  })

  it.each(['original', 'temporary'] as const)('resolves automatic TWS and restores current-window speed after manual adjustment on %s access', async (accessKind) => {
    await mountViewer(accessKind, speedSession)
    const mapState = () => container.querySelector('[data-tws]')!
    expect(mapState().getAttribute('data-tws')).toBe('13')
    expect(mapState().getAttribute('data-tws-original')).toBe('12.5')
    expect(mapState().getAttribute('data-twd')).toBe('90')
    await click('[data-tws-plus]')
    expect(mapState().getAttribute('data-tws')).toBe('14')
    expect(mapState().getAttribute('data-tws-manual')).toBe('true')
    await click('[data-narrow-window]')
    expect(mapState().getAttribute('data-tws-original')).toBe('20.5')
    expect(mapState().getAttribute('data-tws')).toBe('14')
    await click('[data-tws-reset]')
    expect(mapState().getAttribute('data-tws')).toBe('21')
    expect(mapState().getAttribute('data-tws-manual')).toBe('false')
    await click('[data-tws-minus]')
    expect(mapState().getAttribute('data-tws')).toBe('20')
    await click('[data-tws-reset]')
    await click('[data-reset-window]')
    expect(mapState().getAttribute('data-tws')).toBe('13')
    await click('[data-play-replay]')
    await act(async () => nextFrame!(performance.now() + 500))
    expect(mapState().getAttribute('data-tws')).toBe('13')
    expect(vi.mocked(api.createTemporarySessionShare)).not.toHaveBeenCalled()
  })

  it.each(['original', 'temporary'] as const)('retains the Weather sample selection across window and replay changes on %s access', async (accessKind) => {
    await mountViewer(accessKind, windSession)
    const weatherTime = () => container.querySelector('[data-weather-time]')!.getAttribute('data-weather-time')
    expect(weatherTime()).toBe(new Date(start + 4_000).toISOString())
    await click('[data-narrow-window]')
    expect(weatherTime()).toBe(new Date(start + 9_000).toISOString())
    await click('[data-play-replay]')
    await act(async () => nextFrame!(performance.now() + 500))
    expect(weatherTime()).toBe(new Date(start + 9_000).toISOString())
  })

  it.each(['original', 'temporary'] as const)('uses one exclusive analysis button row and retains panel state on %s access', async (accessKind) => {
    await mountViewer(accessKind, windSession)
    const selector = container.querySelector<HTMLElement>('.analysis-panel-selector')!
    const buttons = () => [...selector.querySelectorAll<HTMLButtonElement>('button')]
    expect(buttons().map((button) => button.textContent)).toEqual(['Start', 'Maneuvers', 'Points of Sail', 'Fleet'])
    expect(buttons().map((button) => button.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'false', 'false'])
    expect(buttons().map((button) => button.getAttribute('aria-expanded'))).toEqual(['false', 'false', 'false', 'false'])
    expect(buttons().every((button) => container.querySelector(`#${button.getAttribute('aria-controls')}`))).toBe(true)
    expect(container.querySelectorAll('.start-analysis-section .maneuver-section__header, .wind-context-section .maneuver-section__header')).toHaveLength(0)

    await click('#analysis-start-button')
    expect(buttons().map((button) => button.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false', 'false'])
    await click('[data-start-analysis-row="S1"]')
    expect(container.querySelector('[data-start-analysis-row="S1"]')!.getAttribute('aria-pressed')).toBe('true')
    await click('#analysis-points-button')
    expect(buttons().map((button) => button.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'true', 'false'])
    expect(container.querySelector('#analysis-start-panel')!.hasAttribute('hidden')).toBe(true)
    expect(container.querySelector('#analysis-points-panel')!.hasAttribute('hidden')).toBe(false)
    expect(container.querySelector('#analysis-points-panel')!.firstElementChild?.textContent).toBe('2 segments · TWD 090° · Upwind')
    await click('#analysis-start-button')
    expect(container.querySelector('[data-start-analysis-row="S1"]')!.getAttribute('aria-pressed')).toBe('true') // #251 passive display
    await click('#analysis-start-button')
    expect(buttons().map((button) => button.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'false', 'false'])
  })

  it.each(['original', 'temporary'] as const)('keeps explicit Start context, window and replay through panel navigation on %s access (D13)', async (accessKind) => {
    await mountViewer(accessKind, windSession)
    await click('#analysis-start-button')
    await click('[data-start-analysis-row="S1"]')
    await click('[data-narrow-window]') // Gun at +5s is outside this +7s…+10s brush.
    const selected = () => container.querySelector('[data-start-analysis-row="S1"]')!.getAttribute('aria-pressed')
    const window = () => container.querySelector('[data-window]')!.getAttribute('data-window')
    const playback = () => container.querySelector('[data-playback-time]')!.getAttribute('data-playback-time')
    expect(selected()).toBe('true')
    const before = [window(), playback()]
    await click('#analysis-start-button')
    expect([selected(), window(), playback()]).toEqual(['true', ...before])
    await click('#analysis-maneuvers-button')
    expect([selected(), window(), playback()]).toEqual(['true', ...before])
    await click('#analysis-points-button')
    expect([selected(), window(), playback()]).toEqual(['true', ...before])
    await click('#analysis-start-button')
    expect([selected(), window(), playback()]).toEqual(['true', ...before])
  })

  it('omits unavailable analysis buttons and adds Points of Sail with a manual TWD', async () => {
    vi.mocked(api.getSessionRaceTimerEventsForAccess).mockResolvedValue({ activities: [] })
    await mountViewer('original', session)
    const labels = () => [...container.querySelectorAll('.analysis-panel-selector button')].map((button) => button.textContent)
    expect(labels()).toEqual(['Maneuvers', 'Fleet'])
    await click('[data-twd-gesture]')
    expect(labels()).toEqual(['Maneuvers', 'Points of Sail', 'Fleet'])
    await click('#analysis-points-button')
    expect(container.querySelector('#analysis-points-button')!.getAttribute('aria-pressed')).toBe('true')
    await click('[data-twd-auto]')
    expect(labels()).toEqual(['Maneuvers', 'Fleet'])
    await click('[data-twd-gesture]')
    expect(container.querySelector('#analysis-points-button')!.getAttribute('aria-pressed')).toBe('false')
  })

  it.each(['original', 'temporary'] as const)('places one collapsed Points of Sail panel after Maneuvers and recomputes from effective TWD on %s access', async (accessKind) => {
    await mountViewer(accessKind, windSession)
    const section = () => container.querySelector('.wind-context-section')
    expect(section()).not.toBeNull()
    expect(container.querySelectorAll('.wind-context-section')).toHaveLength(1)
    expect(container.querySelector('.wind-segments-section')).toBeNull()
    expect(container.querySelector('#analysis-points-button')!.textContent).toBe('Points of Sail')
    const order = [
      container.querySelector('.start-analysis-section')!,
      container.querySelector('[data-viewer-section="maneuver-analysis"]')!,
      section()!,
      container.querySelector('[aria-labelledby="comparison-title"]')!,
    ]
    for (let index = 1; index < order.length; index += 1) {
      expect(order[index - 1].compareDocumentPosition(order[index])).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    }
    expect(container.querySelector('#analysis-points-button')?.getAttribute('aria-expanded')).toBe('false')
    expect(section()!.querySelector('[hidden]')).not.toBeNull()
    // Segment filter and list come before the window reading inside the body.
    const body = section()!.querySelector('[hidden]')!
    expect(body.querySelector('.wind-segments__filter')!.compareDocumentPosition(body.querySelector('.wind-context__info-row')!))
      .toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    const bodyOrder = ['.wind-context__info-row', '[data-wind-conclusion]', '[aria-label="Wind metrics"]', '[aria-label="Sector breakdown"]']
      .map((selector) => body.querySelector(selector)!)
    for (let index = 1; index < bodyOrder.length; index += 1) {
      expect(bodyOrder[index - 1].compareDocumentPosition(bodyOrder[index])).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    }
    // #243: no disclosure; only the collapsed panel body itself hides the breakdown.
    expect([...body.querySelectorAll('button')].map((button) => button.textContent)).not.toContain('Sector breakdown')
    expect(body.querySelector('[aria-label="Sector breakdown"]')!.closest('[hidden]')).toBe(body)
    expect(section()!.querySelector('[data-wind-context-summary]')!.textContent).toBe('2 segments · TWD 090° · Upwind')
    const reference = () => `${section()!.querySelector('[data-wind-twd-value]')!.textContent} · ${section()!.querySelector('[data-wind-twd-source]')!.textContent}`
    const primaryRow = () => `${section()!.querySelector('[data-wind-role="primary"]')!.textContent} ${section()!.querySelector('[data-wind-conclusion-title]')!.textContent}`
    const metricText = (key: string, role = 'primary') => section()!.querySelector(`[data-wind-metric="${key}"] [data-wind-metric-role="${role}"]`)?.textContent
    // COG 090° vs original modelled 91.6° → upwind, tack indeterminate.
    expect(reference()).toBe('TWD090° · Modelled')
    expect(primaryRow()).toBe('P100%0%0% UPWIND')
    expect(metricText('time-starboard')).toBe('0%')
    expect(metricText('time-port')).toBe('0%')
    expect(metricText('time-tack-unclear')).toBe('100%')
    expect(metricText('tack-check')).toBe('COG only')
    expect(metricText('twa-starboard')).toBeUndefined()
    expect(section()!.querySelector('[data-wind-role="comparison"]')).toBeNull()
    await click('[data-twd-gesture]')
    // Manual 355° → |TWA| 95° → reaching; no tack split.
    expect(reference()).toBe('TWD355° · Manual · Viewer')
    expect(primaryRow()).toBe('P0%100%0% REACHING')
    expect(section()!.querySelector('[data-wind-metric="tack-check"]')).toBeNull()
    await click('[data-twd-auto]')
    expect(reference()).toBe('TWD090° · Modelled')
    expect(primaryRow()).toBe('P100%0%0% UPWIND')
    await choose('Compare', 'b')
    expect(section()!.querySelector('[data-wind-role="comparison"]')!.textContent).toBe('C100%0%0%')
    await click('[data-narrow-window]')
    // Window midpoint now nearest the 180° sample: COG 090° → |TWA| 90° reaching.
    expect(reference()).toBe('TWD180° · Modelled')
    expect(primaryRow()).toBe('P0%100%0% REACHING')
    expect(vi.mocked(api.createTemporarySessionShare)).not.toHaveBeenCalled()
  })

  it.each(['original', 'temporary'] as const)('shows wind-axis progress and recomputes it on manual TWD change and Reset on %s access', async (accessKind) => {
    await mountViewer(accessKind, windSession)
    const section = () => container.querySelector('.wind-context-section')!
    const progressRow = (role: string) => section().querySelector(`[data-wind-metric="progress"] [data-wind-metric-role="${role}"]`)?.textContent
    // Due-east track (≈1112 m net) against modelled TWD 91.6° → upwind, 1.6° off axis; Summary distance is 0 m.
    expect(progressRow('primary')).toBe('1112 m')
    expect(section().querySelector('[data-wind-progress-own]')!.textContent).toBe('1112 m to windward')
    expect(progressRow('comparison')).toBeUndefined()
    expect(section().querySelector('[data-wind-progress-difference]')).toBeNull()
    await click('[data-twd-gesture]')
    expect(progressRow('primary')).toBeUndefined()
    expect(section().querySelector('[data-wind-progress-reason]')!.textContent).toBe('Reaching window')
    await click('[data-twd-auto]')
    expect(progressRow('primary')).toBe('1112 m')
    await click('[data-twd-minus]')
    // Manual 085°: 5° off axis.
    expect(progressRow('primary')).toBe('1108 m')
    await choose('Compare', 'b')
    expect(progressRow('comparison')).toBe('1108 m')
    expect(section().querySelector('[data-wind-progress-difference]')!.textContent).toBe('P and C made similar progress to windward (within 5s).')
    expect(section().querySelector('[data-wind-progress-gaps]')!.textContent)
      .toMatch(/^At \d\d:\d\d:\d\d P level with C → at \d\d:\d\d:\d\d level with C$/)
    expect(section().querySelector('[data-wind-metric="depth"]')).toBeNull()
    expect(section().querySelector('[data-wind-lateral-caution]')).toBeNull()
    expect(vi.mocked(api.createTemporarySessionShare)).not.toHaveBeenCalled()
  })

  it.each(['original', 'temporary'] as const)('projects unnumbered Unclassified at an inferred Start without changing classification on %s access', async (accessKind) => {
    await mountViewer(accessKind, windSession)
    // S1 at +5.25 s contextualizes the source; both short fragments inherit Unclassified.
    expect(container.querySelector('[data-start="S1"]')).not.toBeNull()
    const rows = [...container.querySelectorAll<HTMLTableRowElement>('.wind-context-section [data-wind-segment]')]
    expect(rows.map((row) => row.dataset.windSegment)).toEqual(['unclassified', 'unclassified'])
    expect(rows.map((row) => row.textContent)).toEqual(['Other10:00:00–10:00:055s—', 'Other10:00:05–10:00:105sR1'])
    expect(container.querySelector('.wind-context-section [data-wind-segment-comparison]')).toBeNull()
    expect(container.querySelector('.wind-context-section .wind-segments__table + .wind-context-table-wrap')).toBeNull()
  })

  it('syncs the Points of Sail notes popover state with its native toggle', async () => {
    await mountViewer('original', windSession)
    const section = container.querySelector('.wind-context-section')!
    const info = section.querySelector<HTMLButtonElement>('button[aria-label="About points of sail"]')!
    const notes = section.querySelector<HTMLElement>('[data-wind-notes]')!
    expect(info.getAttribute('popovertarget')).toBe(notes.id)
    expect(notes.getAttribute('popover')).toBe('auto')
    expect(info.getAttribute('aria-expanded')).toBe('false')
    const toggle = async (newState: 'open' | 'closed') => act(async () => {
      notes.dispatchEvent(Object.assign(new Event('toggle'), { newState, oldState: newState === 'open' ? 'closed' : 'open' }))
    })
    await toggle('open')
    expect(info.getAttribute('aria-expanded')).toBe('true')
    await toggle('closed')
    expect(info.getAttribute('aria-expanded')).toBe('false')
  })

  describe('with a long track across two modelled wind samples', () => {
    // COG 000° for 400 s; modelled TWD 000° at +0 s and 090° at +400 s, no inferred Starts.
    const longTrack = (activityId: string): ActivityTrack => ({
      activity_id: activityId,
      samples: Array.from({ length: 401 }, (_, seconds) => ({
        utc: new Date(start + seconds * 1_000).toISOString(),
        lat: seconds / 100_000, lon: 0, dist: 1, sog: 5, cog: 0, hdg: null, heel: null, trim: null,
      })),
    })
    const longWindSession: SharedSessionDetail = {
      ...windSession,
      historical_conditions: {
        ...windSession.historical_conditions!,
        hourly: [[0, 0], [400, 90]].map(([seconds, direction]) => ({
          ...windSession.historical_conditions!.hourly[0],
          time: new Date(start + seconds * 1_000).toISOString(),
          wind_direction_10m_deg: direction,
        })),
      },
    }
    const section = () => container.querySelector('.wind-context-section')!
    const segmentsSection = () => container.querySelector('.wind-context-section')!
    const rows = () => [...segmentsSection().querySelectorAll<HTMLTableRowElement>('[data-wind-segment]')]
    const analysisExpanded = () => container.querySelector('#analysis-points-button')!.getAttribute('aria-expanded')
    const kinds = () => rows().map((row) => row.dataset.windSegment)
    const pressed = () => rows().map((row) => row.querySelector('button')!.getAttribute('aria-pressed'))
    const playbackTime = () => container.querySelector('[data-playback-time]')!.getAttribute('data-playback-time')

    beforeEach(() => {
      vi.mocked(api.getActivityTrackForAccess).mockImplementation(async (_access, activityId) => longTrack(activityId))
      vi.mocked(api.getSessionRaceTimerEventsForAccess).mockResolvedValue({ activities: [] })
    })

    it.each(['original', 'temporary'] as const)('integrates Fleet with the shared window, replay, wind and Compare on %s access', async (accessKind) => {
      await mountViewer(accessKind, longWindSession)
      const panel = () => container.querySelector('#analysis-fleet-panel')!
      const window = () => container.querySelector('[data-window]')!.getAttribute('data-window')
      const cursor = () => container.querySelector('[data-playback-time]')!.getAttribute('data-playback-time')
      expect(panel().hasAttribute('hidden')).toBe(true)
      await click('#analysis-fleet-button')
      expect(panel().textContent).toContain('Select an Analysis Window')
      await click('[data-boundary-window]')
      expect(panel().querySelector('[aria-label="Fleet analysis interval"] button:first-child')!.getAttribute('aria-pressed')).toBe('true')
      expect(panel().textContent).toContain('10:03:21–10:06:40 UTC')
      await click('#analysis-fleet-panel [aria-label="Fleet analysis interval"] button:last-child')
      expect(panel().textContent).toContain('Insufficient analysis time')
      await click('#analysis-fleet-panel [aria-label="Fleet analysis interval"] button:first-child')
      expect(panel().textContent).toContain('10:03:21–10:06:40 UTC')
      expect([...panel().querySelectorAll('[data-fleet-activity]')].map((row) => row.getAttribute('data-fleet-activity'))).toEqual(['a', 'b', 'c'])
      const before = [window(), cursor()]
      await click('#analysis-fleet-panel [aria-label="Increase TWD by 5°"]')
      expect(container.querySelector('[data-twd]')!.getAttribute('data-twd')).toBe('95')
      await click('#analysis-points-button')
      expect(container.querySelector('[data-wind-twd-value]')!.textContent).toBe('TWD095°')
      await click('#analysis-fleet-button')
      expect(panel().querySelector('[aria-label="Fleet analysis interval"] button:first-child')!.getAttribute('aria-pressed')).toBe('true')
      await click('[data-fleet-activity="c"] button')
      expect(container.querySelector<HTMLSelectElement>('select[aria-label="Compare"]')!.value).toBe('')
      await click('#analysis-fleet-panel .contextual-activity-affordance button')
      expect(container.querySelector<HTMLSelectElement>('select[aria-label="My track"]')!.value).toBe('a')
      expect(container.querySelector<HTMLSelectElement>('select[aria-label="Compare"]')!.value).toBe('c')
      expect([window(), cursor()]).toEqual(before)
      await click('[data-play-replay]')
      expect(panel().textContent).toContain('last paused snapshot')
      expect(panel().querySelector('[data-fleet-snapshot]')!.getAttribute('data-fleet-snapshot')).toBe('frozen')
      expect(panel().querySelector('table')).not.toBeNull()
      await click('[data-play-replay]')
      expect(panel().querySelector('[data-fleet-snapshot]')!.getAttribute('data-fleet-snapshot')).toBe('live')
      expect(panel().querySelector('table')).not.toBeNull()
      await click('[data-reset-window]')
      expect(panel().textContent).toContain('Select an Analysis Window')
      expect(panel().querySelector('table')).toBeNull()
      expect(vi.mocked(api.getActivityTrackForAccess).mock.calls.every(([access]) => access.kind === accessKind)).toBe(true)
    })

    it.each(['original', 'temporary'] as const)('keeps the segment list and highlight when a selection changes the window TWD on %s access', async (accessKind) => {
      await mountViewer(accessKind, longWindSession)
      // Per-sample: 000° through the equal-distance tie at +200 s, then 090°.
      expect(kinds()).toEqual(['upwind', 'reaching'])
      expect(rows().map((row) => row.querySelector('td:nth-child(2)')!.textContent)).toEqual(['10:00:00–10:03:21', '10:03:21–10:06:40'])
      expect([section().querySelector('[data-wind-twd-value]')!.textContent, section().querySelector('[data-wind-twd-source]')!.textContent].join(' · ')).toBe('TWD000° · Modelled')
      expect(pressed()).toEqual(['false', 'false'])
      expect(section().querySelector('[data-wind-context-summary]')!.textContent).toMatch(/^2 segments · /)
      expect(section().querySelector('[data-wind-context-summary]')!.textContent).toBe('2 segments · TWD 000° · Upwind')
      await act(async () => rows()[1].querySelector('button')!.click())
      // Selection does not auto-expand the Wind section.
      expect(analysisExpanded()).toBe('false')
      expect(section().querySelector('[data-wind-context-summary]')!.textContent).toBe('2 segments · TWD 090° · Reaching')
      // The window result TWD follows the new midpoint; segment bounds do not. The list keeps
      // every segment, with the selected one highlighted and neither neighbour partial.
      expect(section().querySelector('[data-wind-twd-value]')!.textContent).toBe('TWD090°')
      expect(kinds()).toEqual(['upwind', 'reaching'])
      expect(pressed()).toEqual(['false', 'true'])
      expect(section().querySelector('.wind-segments__partial')).toBeNull()
      expect(playbackTime()).toBe(String(start + 201_000))
      expect(container.querySelector<HTMLSelectElement>('select[aria-label="My track"]')?.value).toBe('a')
      expect(container.querySelector<HTMLSelectElement>('select[aria-label="Playback speed test"]')?.value).toBe('5')

      // Manual TWD applies to all samples and re-segments without moving the window.
      await click('[data-twd-minus]')
      expect(section().querySelector('[data-wind-twd-value]')!.textContent).toBe('TWD085°')
      expect(section().querySelector('[data-wind-context-summary]')!.textContent).toBe('1 segment · TWD 085° Manual · Reaching')
      // The whole-track Reaching segment overlaps the window and extends beyond it: partial.
      expect(kinds()).toEqual(['reaching'])
      expect(rows()[0].dataset.windSegmentPartial).toBe('true')
      expect(rows()[0].querySelector('.wind-segments__partial')!.textContent).toBe('partial')
      expect(pressed()).toEqual(['false'])
      expect(playbackTime()).toBe(String(start + 201_000))
      // Reset returns to per-sample modelled; the unchanged window matches its row again.
      await click('[data-twd-auto]')
      expect(kinds()).toEqual(['upwind', 'reaching'])
      expect(section().querySelector('[data-wind-segment-partial]')).toBeNull()
      expect(pressed()).toEqual(['false', 'true'])
      // Window Reset restores the full window; the list is unchanged.
      await click('[data-reset-window]')
      expect(kinds()).toEqual(['upwind', 'reaching'])
      expect(rows().map((row) => row.querySelector('td:nth-child(2)')!.textContent)).toEqual(['10:00:00–10:03:21', '10:03:21–10:06:40'])
      expect(pressed()).toEqual(['false', 'false'])
      expect(vi.mocked(api.createTemporarySessionShare)).not.toHaveBeenCalled()
    })

    it('classifies C over each P segment with the per-sample rule and keeps it through selection', async () => {
      await mountViewer('original', longWindSession)
      await choose('Compare', 'b')
      const comparisonCells = () => [...segmentsSection().querySelectorAll('[data-wind-segment-comparison]')].map((cell) => cell.textContent)
      expect(comparisonCells()).toEqual(['Upwind', 'Reaching'])
      // An expanded Wind section stays expanded through selection.
      await click('#analysis-points-button')
      expect(analysisExpanded()).toBe('true')
      await act(async () => rows()[0].querySelector('button')!.click())
      expect(analysisExpanded()).toBe('true')
      expect(pressed()).toEqual(['true', 'false'])
      expect(comparisonCells()).toEqual(['Upwind', 'Reaching'])
      expect(container.querySelector<HTMLSelectElement>('select[aria-label="Compare"]')?.value).toBe('b')
      // The shared window now covers the Upwind segment for both Activities.
      expect(section().querySelector('[data-wind-role="primary"]')!.textContent).toBe('P100%0%0%')
      expect(section().querySelector('[data-wind-role="comparison"]')!.textContent).toBe('C100%0%0%')
      expect(section().querySelector('[data-wind-conclusion-title]')!.textContent).toBe('UPWIND')
    })

    it('filters segments by type and resets the filter to All when Primary changes', async () => {
      await mountViewer('original', longWindSession)
      const option = (filter: string) => segmentsSection().querySelector<HTMLButtonElement>(`[data-wind-segment-filter="${filter}"]`)!
      expect(['all', 'upwind', 'reaching', 'downwind', 'unclassified'].map((filter) => option(filter).textContent))
        .toEqual(['All 2', 'Up 1', 'Reach 1', 'Down 0', 'Other 0'])
      expect(option('downwind').disabled).toBe(true)
      expect(option('unclassified').disabled).toBe(true)
      expect(option('all').getAttribute('aria-pressed')).toBe('true')
      await act(async () => option('reaching').click())
      expect(option('reaching').getAttribute('aria-pressed')).toBe('true')
      expect(kinds()).toEqual(['reaching'])
      // The header counts all of P's segments, independently of the filter.
      expect(section().querySelector('[data-wind-context-summary]')!.textContent).toMatch(/^2 segments · /)
      await choose('My track', 'b')
      expect(option('all').getAttribute('aria-pressed')).toBe('true')
      expect(kinds()).toEqual(['upwind', 'reaching'])
    })

    it('browses segments in one action each while the list and counts stay, with no section Reset', async () => {
      await mountViewer('original', longWindSession)
      const option = (filter: string) => segmentsSection().querySelector<HTMLButtonElement>(`[data-wind-segment-filter="${filter}"]`)!
      const counts = () => ['all', 'upwind', 'reaching', 'downwind', 'unclassified'].map((filter) => option(filter).textContent)
      const initialCounts = ['All 2', 'Up 1', 'Reach 1', 'Down 0', 'Other 0']
      await act(async () => option('reaching').click())
      await act(async () => rows()[0].querySelector('button')!.click())
      expect(option('reaching').getAttribute('aria-pressed')).toBe('true')
      expect(kinds()).toEqual(['reaching'])
      expect(pressed()).toEqual(['true'])
      expect(counts()).toEqual(initialCounts)
      // The other type and its segment are directly reachable from the narrowed window.
      await act(async () => option('upwind').click())
      await act(async () => rows()[0].querySelector('button')!.click())
      expect(pressed()).toEqual(['true'])
      expect(section().querySelector('[data-wind-conclusion-title]')!.textContent).toBe('UPWIND')
      await act(async () => option('all').click())
      expect(kinds()).toEqual(['upwind', 'reaching'])
      expect(pressed()).toEqual(['true', 'false'])
      expect(counts()).toEqual(initialCounts)
      expect(section().querySelector('[data-wind-context-summary]')!.textContent).toMatch(/^2 segments · /)
      expect(segmentsSection().querySelector('[data-wind-segments-reset]')).toBeNull()
      expect(segmentsSection().querySelector('[aria-label="Reset wind segments and Analysis Window"]')).toBeNull()
    })

    it.each(['original', 'temporary'] as const)('retains the R2 list scope during successive segment navigation on %s access', async (accessKind) => {
      vi.mocked(api.getSessionRaceTimerEventsForAccess).mockResolvedValue({ activities: [{
        activity_id: 'a',
        race_timer_events: [
          { timestamp: new Date(start + 20_000).toISOString(), event_type: 3 },
          { timestamp: new Date(start + 90_000).toISOString(), event_type: 4 },
          { timestamp: new Date(start + 330_000).toISOString(), event_type: 3 },
          { timestamp: new Date(start + 380_000).toISOString(), event_type: 4 },
        ],
        line_positions: [],
      }] })
      await mountViewer(accessKind, longWindSession)
      const option = (filter: string) => segmentsSection().querySelector<HTMLButtonElement>(`[data-wind-segment-filter="${filter}"]`)!
      const counts = () => ['all', 'upwind', 'reaching'].map((filter) => option(filter).textContent)
      const window = () => container.querySelector('[data-window]')!.getAttribute('data-window')
      const summary = () => section().querySelector('[data-wind-context-summary]')!.textContent
      expect([...container.querySelectorAll('[data-race]')].map((button) => button.textContent)).toEqual(['R1', 'R2'])
      await click('[data-race="R2"]')
      expect(window()).toBe(`${start + 30_000}:${start + 380_000}`)
      expect(kinds()).toEqual(['upwind', 'upwind', 'reaching', 'reaching'])
      expect(counts()).toEqual(['All 4', 'Up 2', 'Reach 2'])
      await act(async () => option('reaching').click())
      await act(async () => rows()[0].querySelector('button')!.click())
      expect(window()).toBe(`${start + 201_000}:${start + 330_000}`)
      expect(counts()).toEqual(['All 4', 'Up 2', 'Reach 2'])
      expect(option('reaching').getAttribute('aria-pressed')).toBe('true')
      expect(summary()).toMatch(/^4 segments · TWD 090° · Reaching/)
      await act(async () => option('upwind').click())
      await act(async () => rows()[0].querySelector('button')!.click())
      expect(window()).toBe(`${start + 20_000}:${start + 90_000}`)
      expect(kinds()).toEqual(['upwind', 'upwind'])
      expect(counts()).toEqual(['All 4', 'Up 2', 'Reach 2'])
      expect(summary()).toMatch(/^4 segments · /)
      await click('[data-race="R2"]')
      expect(window()).toBe(`${start + 30_000}:${start + 380_000}`)
      expect(option('all').getAttribute('aria-pressed')).toBe('true')
      await click('[data-race="R1"]')
      expect(window()).toBe(`${start}:${start + 90_000}`)
      expect(counts()).toEqual(['All 2', 'Up 2', 'Reach 0'])
      expect(kinds()).toEqual(['upwind', 'upwind'])
      await click('[data-reset-window]')
      expect(window()).toBe(`${start}:${start + 400_000}`)
      expect(counts()).toEqual(['All 6', 'Up 3', 'Reach 3'])
      await click('[data-change-window]')
      expect(counts()).toEqual(['All 1', 'Up 1', 'Reach 0'])
      expect(kinds()).toEqual(['upwind'])
    })

    it('reconciles an externally scoped list when Comparison changes the available range', async () => {
      vi.mocked(api.getActivityTrackForAccess).mockImplementation(async (_access, id) => ({
        ...longTrack(id),
        samples: longTrack(id).samples.filter((sample) => id !== 'b' || Date.parse(sample.utc) >= start + 250_000),
      }))
      await mountViewer('original', longWindSession)
      await click('[data-reset-window]')
      expect(kinds()).toEqual(['upwind', 'reaching'])
      await choose('Compare', 'b')
      expect(container.querySelector('[data-window]')!.getAttribute('data-window')).toBe(`${start + 250_000}:${start + 400_000}`)
      expect(kinds()).toEqual(['reaching'])
      expect(section().querySelector('[data-wind-context-summary]')!.textContent).toMatch(/^1 segment · /)
      expect([...segmentsSection().querySelectorAll('[data-wind-segment-comparison]')].map((cell) => cell.textContent)).toEqual(['Reaching'])
    })

    it('excludes endpoint-only contact and shows an empty population inside a track gap', async () => {
      vi.mocked(api.getActivityTrackForAccess).mockImplementation(async (_access, id) => ({
        ...longTrack(id),
        samples: longTrack(id).samples.filter((_, second) => id !== 'b' || second <= 100 || second >= 300),
      }))
      await mountViewer('original', longWindSession)
      await click('[data-boundary-window]')
      expect(kinds()).toEqual(['reaching'])
      expect(section().querySelector('[data-wind-context-summary]')!.textContent).toMatch(/^1 segment · /)
      expect(rows()[0].querySelector('td:nth-child(2)')!.textContent).toBe('10:03:21–10:06:40')
      expect(rows()[0].querySelector('td:nth-child(3)')!.textContent).toBe('3m19s')
      await choose('My track', 'b')
      await click('[data-empty-window]')
      expect(kinds()).toEqual([])
      expect(section().querySelector('[data-wind-context-summary]')!.textContent).toMatch(/^0 segments · /)
      expect(segmentsSection().textContent).toContain('No segments for P.')
    })

    it('drops a stale retained scope when Primary and its available range change', async () => {
      vi.mocked(api.getActivityTrackForAccess).mockImplementation(async (_access, id) => ({
        ...longTrack(id),
        samples: longTrack(id).samples.filter((sample) => id !== 'b' || Date.parse(sample.utc) >= start + 250_000),
      }))
      await mountViewer('original', longWindSession)
      await click('[data-change-window]')
      expect(kinds()).toEqual(['upwind'])
      await choose('My track', 'b')
      expect(container.querySelector('[data-window]')!.getAttribute('data-window')).toBe(`${start + 250_000}:${start + 400_000}`)
      expect(kinds()).toEqual(['reaching'])
      expect(section().querySelector('[data-wind-context-summary]')!.textContent).toMatch(/^1 segment · /)
    })

    it('resets the segment filter to All on external window changes but not on segment selection', async () => {
      await mountViewer('original', longWindSession)
      const pressed = (filter: string) => segmentsSection().querySelector(`[data-wind-segment-filter="${filter}"]`)!.getAttribute('aria-pressed')
      const setUp = () => act(async () => segmentsSection().querySelector<HTMLButtonElement>('[data-wind-segment-filter="upwind"]')!.click())
      await setUp()
      expect(pressed('upwind')).toBe('true')
      // Timeline window change resets the filter.
      await click('[data-change-window]')
      expect(pressed('upwind')).toBe('false')
      // Analysis Window Reset resets the filter.
      await setUp()
      expect(pressed('upwind')).toBe('true')
      await click('[data-reset-window]')
      expect(pressed('upwind')).toBe('false')
      expect(pressed('all')).toBe('true')
      // Segment selection keeps the filter.
      await setUp()
      await act(async () => rows()[0].querySelector('button')!.click())
      expect(pressed('upwind')).toBe('true')
      // Primary change resets the filter.
      await choose('My track', 'b')
      expect(pressed('upwind')).toBe('false')
    })

    it('contextualizes a homogeneous source at the gun without re-detecting it', async () => {
      vi.mocked(api.getSessionRaceTimerEventsForAccess).mockResolvedValue({ activities: [
        { activity_id: 'a', race_timer_events: [{ timestamp: new Date(start + 100_000).toISOString(), event_type: 3 }], line_positions: [] },
        { activity_id: 'b', race_timer_events: [{ timestamp: new Date(start + 100_500).toISOString(), event_type: 3 }], line_positions: [] },
      ] })
      await mountViewer('original', longWindSession)
      expect(container.querySelector('[data-start="S1"]')).not.toBeNull()
      expect(kinds()).toEqual(['upwind', 'upwind', 'reaching'])
      expect(rows().map((row) => row.querySelector('td:nth-child(2)')!.textContent)).toEqual(['10:00:00–10:01:40', '10:01:40–10:03:21', '10:03:21–10:06:40'])
    })

    it.each(['original', 'temporary'] as const)('selects a Start from its summary without a wind entry on %s access', async (accessKind) => {
      vi.mocked(api.getSessionRaceTimerEventsForAccess).mockResolvedValue({ activities: [
        { activity_id: 'a', race_timer_events: [{ timestamp: new Date(start + 320_000).toISOString(), event_type: 3 }], line_positions: [] },
      ] })
      await mountViewer(accessKind, longWindSession)
      await choose('Compare', 'b')
      const option = (filter: string) => segmentsSection().querySelector<HTMLButtonElement>(`[data-wind-segment-filter="${filter}"]`)!
      const summary = () => section().querySelector('[data-wind-context-summary]')!.textContent
      expect(option('all').textContent).toBe('All 3')
      expect(option('start')).toBeNull()
      expect(summary()).toMatch(/^3 segments · /)
      expect(kinds()).toEqual(['upwind', 'reaching', 'reaching'])
      // Gun at +320 s: from +20 s, clipped at the +400 s end of the track.
      await act(async () => container.querySelector<HTMLButtonElement>('[data-start-analysis-row="S1"]')!.click())
      expect(playbackTime()).toBe(String(start + 320_000))
      expect(container.querySelector('[data-start-analysis-row="S1"]')!.getAttribute('aria-pressed')).toBe('true')
      expect(summary()).toMatch(/^3 segments · /)
      await choose('My track', 'c')
      expect(option('all').getAttribute('aria-pressed')).toBe('true')
    })
  })

  it.each(['original', 'temporary'] as const)('adjusts TWD from the Wind section in sync with the map on %s access', async (accessKind) => {
    await mountViewer(accessKind, windSession)
    const section = () => container.querySelector('.wind-context-section')!
    const button = (name: string) => section().querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)!
    const mapTwd = () => container.querySelector('[data-twd]')!.getAttribute('data-twd')
    const reference = () => `${section().querySelector('[data-wind-twd-value]')!.textContent} · ${section().querySelector('[data-wind-twd-source]')!.textContent}`
    const primaryRow = () => `${section().querySelector('[data-wind-role="primary"]')!.textContent} ${section().querySelector('[data-wind-conclusion-title]')!.textContent}`
    const detail = () => section().querySelector('.map-twd__detail')
    const valueButton = () => section().querySelector<HTMLButtonElement>('button[data-wind-twd-value]')!
    // The controls live in the body line (inside the collapsible content), never in the header.
    expect(section().querySelector('.maneuver-section__header button[aria-label$="TWD by 5°"]')).toBeNull()
    expect(section().querySelector('[hidden] [data-wind-twd-source]')).not.toBeNull()
    expect(section().querySelector('[hidden] .wind-context__twd-stepper')).not.toBeNull()
    expect(container.querySelector('#analysis-points-button')!.getAttribute('aria-expanded')).toBe('false')
    expect(button('Decrease TWD by 5°').querySelector('svg')).not.toBeNull()
    expect(button('Increase TWD by 5°').querySelector('svg')).not.toBeNull()
    expect(section().querySelector('[aria-label="Reset TWD to modelled"]')).toBeNull()
    expect(mapTwd()).toBe('90')
    expect(primaryRow()).toBe('P100%0%0% UPWIND')
    expect(detail()).toBeNull()
    expect(valueButton().getAttribute('aria-expanded')).toBe('false')
    // +5° from the section: 95° (|TWA| 5° off still upwind), map and reference follow.
    await act(async () => button('Increase TWD by 5°').click())
    expect(reference()).toBe('TWD095° · Manual · Viewer')
    expect(mapTwd()).toBe('95')
    expect(container.querySelector('[data-twd-manual]')!.getAttribute('data-twd-manual')).toBe('true')
    expect(section().querySelector('[aria-label="Reset TWD to modelled"]')).toBeNull()
    await act(async () => button('Decrease TWD by 5°').click())
    await act(async () => button('Decrease TWD by 5°').click())
    expect(reference()).toBe('TWD085° · Manual · Viewer')
    expect(mapTwd()).toBe('85')
    expect(section().querySelector('[data-wind-context-summary]')!.textContent).toMatch(/TWD 085° Manual · /)
    // A change from the map is reflected in the section.
    await click('[data-twd-plus]')
    expect(reference()).toBe('TWD090° · Manual · Viewer')
    expect(mapTwd()).toBe('90')
    // The value opens the shared TWD detail; its Automatic reset returns to modelled in sync with the map.
    await act(async () => valueButton().click())
    expect(valueButton().getAttribute('aria-expanded')).toBe('true')
    expect(detail()).not.toBeNull()
    expect(detail()!.id).toBe(valueButton().getAttribute('aria-controls'))
    expect(detail()!.textContent).toContain('Viewer correction: 090°')
    // An outside press dismisses the detail, like the map's.
    await act(async () => { container.dispatchEvent(new Event('pointerdown', { bubbles: true })) })
    expect(detail()).toBeNull()
    await act(async () => valueButton().click())
    expect(detail()).not.toBeNull()
    await act(async () => detail()!.querySelector<HTMLButtonElement>('button[aria-label="Reset TWD to automatic"]')!.click())
    expect(reference()).toBe('TWD090° · Modelled')
    expect(mapTwd()).toBe('90')
    expect(detail()).toBeNull()
    expect(container.querySelector('[data-twd-manual]')!.getAttribute('data-twd-manual')).toBe('false')
    expect(section().querySelector('[aria-label="Reset TWD to modelled"]')).toBeNull()
    expect(section().querySelector('[aria-label="Reset TWD to automatic"]')).toBeNull()
    expect(vi.mocked(api.createTemporarySessionShare)).not.toHaveBeenCalled()
  })

  it('hides the wind section without effective TWD and shows it for a manual-only correction', async () => {
    await mountViewer('original', session)
    expect(container.querySelector('.wind-context-section')).toBeNull()
    await click('[data-twd-minus]')
    expect(container.querySelector('.wind-context-section [data-wind-twd-value]')!.textContent).toBe('TWD355°')
    expect(container.querySelector('.wind-context-section [data-wind-twd-source]')!.textContent).toBe('Manual · Viewer')
    expect(container.querySelector('.wind-context-section .wind-segments__filter')).not.toBeNull()
    await click('[data-twd-auto]')
    expect(container.querySelector('.wind-context-section')).toBeNull()
  })

  it('keeps unavailable North-up distinct from manual-only ±5° and returns to unavailable', async () => {
    await mountViewer('original', session)
    const mapState = () => container.querySelector('[data-twd]')!
    expect(mapState().getAttribute('data-twd')).toBe('unavailable')
    expect(mapState().getAttribute('data-twd-bearing')).toBe('0')
    await click('[data-twd-minus]')
    expect(mapState().getAttribute('data-twd')).toBe('355')
    await click('[data-twd-auto]')
    expect(mapState().getAttribute('data-twd')).toBe('unavailable')
    await click('[data-twd-plus]')
    expect(mapState().getAttribute('data-twd')).toBe('5')
  })
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

async function mountViewer(accessKind: 'original' | 'temporary' = 'original', visibleSession: SharedSessionDetail = session) {
  await act(async () => {
    const access = accessKind === 'original'
      ? { kind: 'original' as const, token: 'test' }
      : { kind: 'temporary' as const, token: 'test', expiresAt: new Date(Date.now() + 60_000).toISOString() }
    root.render(<SessionViewer access={access} session={visibleSession} />)
  })
  expect(container.querySelector('[data-marker]')).not.toBeNull()
}

async function click(selector: string) {
  const button = container.querySelector<HTMLButtonElement>(selector)
  expect(button).not.toBeNull()
  await act(async () => button!.click())
}

async function choose(label: string, activityId: string) {
  const selector = container.querySelector<HTMLSelectElement>(`select[aria-label="${label}"]`)
  expect(selector).not.toBeNull()
  await act(async () => {
    selector!.value = activityId
    selector!.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

describe('Start fleet comparison (#250)', () => {
  it('passes only currently authorized non-P/C contextual tracks to the timeline', async () => {
    await mountViewer('original', session)
    const ids = () => container.querySelector('[data-fleet-ids]')?.getAttribute('data-fleet-ids')
    expect(ids()).toBe('b,c')
    await choose('Compare', 'b')
    expect(ids()).toBe('c')
    await choose('Compare', 'c')
    expect(ids()).toBe('b')
    await choose('Compare', 'b')
    await act(async () => root.render(<SessionViewer access={{ kind: 'original', token: 'test' }}
      session={{ ...session, activities: session.activities.slice(0, 2) }} />))
    expect(ids()).toBe('')
  })

  it('omits an unavailable contextual track without disrupting selected Activities', async () => {
    vi.mocked(api.getActivityTrackForAccess).mockImplementation(async (_access, id) => {
      if (id === 'c') throw new api.ActivityTrackNotFoundError()
      return track(id)
    })
    await mountViewer('original', session)
    await choose('Compare', 'b')
    expect(container.querySelector('[data-fleet-ids]')?.getAttribute('data-fleet-ids')).toBe('')
    expect(container.querySelector<HTMLSelectElement>('select[aria-label="My track"]')?.value).toBe('a')
    expect(container.querySelector<HTMLSelectElement>('select[aria-label="Compare"]')?.value).toBe('b')
  })

  it.each(['original', 'temporary'] as const)('keeps P/C until explicit Compare, then replaces only C on %s access', async (accessKind) => {
    vi.mocked(api.getSessionRaceTimerEventsForAccess).mockResolvedValue({ activities: [startTimerActivity('a', start + 5_000)] })
    vi.mocked(api.getActivityTrackForAccess).mockImplementation(async (_access, activityId) => ({
      activity_id: activityId, samples: startApproachSamples({ behindAtGun: 5, gun: start + 5_000 }),
    }))
    await mountViewer(accessKind)
    await choose('Compare', 'b')
    const selected = () => [...container.querySelectorAll<HTMLSelectElement>('select')].map((select) => [select.getAttribute('aria-label'), select.value])
    const before = selected()
    await click('#analysis-start-button')
    await click('[data-start-analysis-row="S1"]')
    await click('.start-fleet__controls button:last-child')
    expect(container.querySelectorAll('[data-start-fleet-activity]')).toHaveLength(3)
    await click('[data-start-fleet-activity="c"] button')
    expect(selected()).toEqual(before)
    await click('.start-fleet .contextual-activity-affordance button')
    expect(container.querySelector<HTMLSelectElement>('select[aria-label="Compare"]')!.value).toBe('c')
    expect(container.querySelector<HTMLSelectElement>('select[aria-label="My track"]')!.value).toBe('a')
  })
})

async function chooseSpeed(speed: PlaybackSpeed) {
  const selector = container.querySelector<HTMLSelectElement>('select[aria-label="Playback speed test"]')
  expect(selector).not.toBeNull()
  await act(async () => {
    selector!.value = String(speed)
    selector!.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

function selectedTimes() {
  return Array.from(container.querySelectorAll('.selected-maneuvers__table tbody tr'))
    .map((row) => row.querySelector('td')?.textContent)
}

function mapHighlightData() {
  return Array.from(container.querySelectorAll<HTMLElement>('[data-map-highlight]'))
    .map((highlight) => ({
      index: highlight.dataset.mapHighlight,
      role: highlight.dataset.role,
      geometry: highlight.dataset.geometry,
    }))
}

function mapHighlights() {
  return mapHighlightData().map(({ index, role }) => ({ index, role }))
}

const marker = (seconds: number) => `[data-marker="${start + seconds * 1_000}"]`

describe('Viewer selected maneuver interactions', () => {
  it.each(['original', 'temporary'] as const)('selects ranked initial P and empty C with %s access', async (accessKind) => {
    const visibleSession = { ...session, activities: session.activities.map((activity) => ({
      ...activity,
      start_time: new Date(start + (activity.id === 'c' ? 12_000 : 0)).toISOString(),
      end_time: new Date(start + (activity.id === 'b' || activity.id === 'c' ? 20_000 : 10_000)).toISOString(),
    })) }
    await mountViewer(accessKind, visibleSession)
    expect(container.textContent).toContain('3 sailors')
    expect(container.querySelector<HTMLSelectElement>('select[aria-label="My track"]')?.value).toBe('b')
    expect(container.querySelector<HTMLSelectElement>('select[aria-label="Compare"]')?.value).toBe('')
    expect([...container.querySelectorAll<HTMLOptionElement>('select[aria-label="My track"] option')].map((option) => option.value)).toEqual(['a', 'b', 'c'])
    expect(vi.mocked(api.getActivityTrackForAccess).mock.calls.some(([access, activityId]) => access.kind === accessKind && activityId === 'b')).toBe(true)
  })

  it('keeps manual P/C through metadata refresh and ordinary rerender', async () => {
    await mountViewer()
    await choose('My track', 'c')
    await choose('Compare', 'b')
    const refreshed = { ...session, activities: session.activities.map((activity) => ({
      ...activity,
      end_time: new Date(start + (activity.id === 'a' ? 100_000 : 10_000)).toISOString(),
    })) }
    await act(async () => root.render(<SessionViewer access={{ kind: 'original', token: 'test' }} session={refreshed} />))
    expect(container.querySelector<HTMLSelectElement>('select[aria-label="My track"]')?.value).toBe('c')
    expect(container.querySelector<HTMLSelectElement>('select[aria-label="Compare"]')?.value).toBe('b')
    await click('[data-reset-window]')
    expect(container.querySelector<HTMLSelectElement>('select[aria-label="My track"]')?.value).toBe('c')
    expect(container.querySelector<HTMLSelectElement>('select[aria-label="Compare"]')?.value).toBe('b')
  })

  it.each(['original', 'temporary'] as const)('infers Starts from every visible Activity regardless of P/C with %s access', async (accessKind) => {
    await mountViewer(accessKind)
    expect(container.querySelector('[data-start="S1"]')).not.toBeNull()
    await choose('My track', 'c')
    await choose('Compare', 'a')
    expect(container.querySelector('[data-start="S1"]')).not.toBeNull()
    expect(api.getSessionRaceTimerEventsForAccess).toHaveBeenCalledTimes(1)
    expect(vi.mocked(api.getSessionRaceTimerEventsForAccess).mock.calls[0][0].kind).toBe(accessKind)
  })

  it.each(['original', 'temporary'] as const)('passes Session courses read with %s access to the map', async (accessKind) => {
    vi.mocked(api.getSessionCoursesForAccess).mockResolvedValue({ courses: [{ course_id: 'course-1', race: { gun_utc: null, end_utc: null }, elements: [] }] } as never)
    await mountViewer(accessKind)
    expect(api.getSessionCoursesForAccess).toHaveBeenCalledTimes(1)
    expect(vi.mocked(api.getSessionCoursesForAccess).mock.calls[0][0].kind).toBe(accessKind)
    expect(document.querySelector('[data-map-courses]')?.getAttribute('data-map-courses')).toBe('course-1')
  })

  it('keeps inferred S1 controls when a course time range covers that Start (map-only hiding)', async () => {
    vi.mocked(api.getSessionCoursesForAccess).mockResolvedValue({ courses: [{
      course_id: 'course-1', start_line: { boat: 'rc', pin: 'pin' }, finish_line: null, elements: [],
      race: { gun_utc: null, end_utc: null },
      time_range: { from: new Date(start).toISOString(), to: new Date(start + 60_000).toISOString() },
    }] } as never)
    await mountViewer()
    expect(document.querySelector('[data-map-courses]')?.getAttribute('data-map-courses')).toBe('course-1')
    expect(container.querySelector('[data-start="S1"]')).not.toBeNull()
  })

  it('keeps the Viewer usable without courses when the course read fails', async () => {
    vi.mocked(api.getSessionCoursesForAccess).mockRejectedValue(new Error('unavailable'))
    await mountViewer()
    expect(document.querySelector('[data-map-courses]')?.getAttribute('data-map-courses')).toBe('')
    expect(container.querySelector('[data-start="S1"]')).not.toBeNull()
  })

  it('filters stable Sxx labels by window, restores them on Reset, and seeks without changing selection or window', async () => {
    await mountViewer()
    expect(container.querySelector('[data-start="S1"]')).not.toBeNull()
    await click('[data-narrow-window]')
    expect(container.querySelector('[data-start="S1"]')).toBeNull()
    await click('[data-reset-window]')
    expect(container.querySelector('[data-start="S1"]')).not.toBeNull()
    await choose('Compare', 'c')
    await click('[data-play-replay]')
    await click('[data-start="S1"]')
    expect(Number(container.querySelector('output')?.getAttribute('data-playback-time'))).toBe(start + 5_250)
    expect(container.querySelector('[data-start="S1"]')).not.toBeNull()
    expect(container.querySelector<HTMLSelectElement>('select[aria-label="Compare"]')?.value).toBe('c')
    expect(mapHighlights()).toEqual([])
    expect(document.querySelector('[data-focus-role]')?.getAttribute('data-focus-role')).toBe('primary')
    const firstFocusId = Number(document.querySelector('[data-focus-request]')?.getAttribute('data-focus-request'))
    await click('[data-start="S1"]')
    expect(Number(document.querySelector('output')?.getAttribute('data-playback-time'))).toBe(start + 5_250)
    expect(Number(document.querySelector('[data-focus-request]')?.getAttribute('data-focus-request'))).toBeGreaterThan(firstFocusId)
    expect(nextFrame).not.toBeNull()
    expect(vi.mocked(globalThis.cancelAnimationFrame)).toHaveBeenCalled()
  })

  it.each(['original', 'temporary'] as const)('sets the shared window from a VKX race shortcut with %s access (#220)', async (accessKind) => {
    vi.mocked(api.getSessionRaceTimerEventsForAccess).mockResolvedValue({ activities: [
      { activity_id: 'a', race_timer_events: [2_000, 8_000].map((offset, index) => ({ timestamp: new Date(start + offset).toISOString(), event_type: index === 0 ? 3 as const : 4 as const })), line_positions: [] },
      { activity_id: 'b', race_timer_events: [2_200, 8_500].map((offset, index) => ({ timestamp: new Date(start + offset).toISOString(), event_type: index === 0 ? 3 as const : 4 as const })), line_positions: [] },
    ] })
    await mountViewer(accessKind)
    await choose('Compare', 'c')
    const windowState = () => container.querySelector('[data-window]')!
    expect(container.querySelector('[data-start="S1"]')?.getAttribute('data-start-time')).toBe(String(start + 2_100))
    expect([...container.querySelectorAll('[data-race]')].map((button) => button.textContent)).toEqual(['R1'])
    await click(marker(4))
    await click('[data-play-replay]')
    expect(windowState().getAttribute('data-playing')).toBe('true')
    await click('[data-race="R1"]')
    // [S1 − 5 min, latest RACE_END], clamped to the available range; playback stops, records clear.
    expect(windowState().getAttribute('data-window')).toBe(`${start}:${start + 8_500}`)
    expect(windowState().getAttribute('data-playing')).toBe('false')
    expect(selectedTimes()).toEqual(['No latest selection', 'No previous selection'])
    expect(container.querySelector<HTMLSelectElement>('select[aria-label="Compare"]')?.value).toBe('c')
    expect(container.querySelector<HTMLSelectElement>('select[aria-label="My track"]')?.value).toBe('a')
  })

  it('does not show Session Starts when selected Activities have no comparable GPS overlap', async () => {
    vi.mocked(api.getActivityTrackForAccess).mockImplementation(async (_access, activityId) => {
      const result = track(activityId)
      if (activityId === 'b') result.samples = result.samples.map((sample) => ({
        ...sample, utc: new Date(Date.parse(sample.utc) + 20_000).toISOString(),
      }))
      return result
    })
    await mountViewer()
    await choose('Compare', 'b')
    expect(container.textContent).toContain('No comparable GPS/UTC interval')
    expect(container.querySelector('[data-start="S1"]')).toBeNull()
  })

  describe('START ANALYSIS section (#38.1)', () => {
    const gun = start + 30_000
    const section = () => container.querySelector('.start-analysis-section')
    const metricRows = () => section()!.querySelectorAll('.start-fleet tbody tr')

    beforeEach(() => {
      // P (a, c) behind the line at the gun; b beyond it. Tracks span gun − 30 s … gun + 130 s.
      vi.mocked(api.getActivityTrackForAccess).mockImplementation(async (_access, activityId) => ({
        activity_id: activityId,
        samples: activityId === 'b'
          ? startApproachSamples({ behindAtGun: -4.5, metersPerSecond: 3, alongMeters: 20, gun })
          : startApproachSamples({ behindAtGun: 5, gun }),
      }))
      vi.mocked(api.getSessionRaceTimerEventsForAccess).mockResolvedValue({ activities: [
        startTimerActivity('a', gun, 84), startTimerActivity('b', gun, 84),
      ] })
    })

    it.each(['original', 'temporary'] as const)('is placed first, collapsed, with P and C rows on %s access', async (accessKind) => {
      await mountViewer(accessKind)
      expect(container.querySelectorAll('.start-analysis-section')).toHaveLength(1)
      expect(section()!.compareDocumentPosition(container.querySelector('[data-viewer-section="maneuver-analysis"]')!))
        .toBe(Node.DOCUMENT_POSITION_FOLLOWING)
      expect(container.querySelector('[aria-label="Analysis Window test controls"]')!.compareDocumentPosition(section()!))
        .toBe(Node.DOCUMENT_POSITION_FOLLOWING)
      expect(container.querySelector('#analysis-start-button')!.getAttribute('aria-expanded')).toBe('false')
      expect(section()!.querySelector('.start-analysis-selector')!.closest('[hidden]')).not.toBeNull()
      expect(section()!.querySelectorAll('table')).toHaveLength(1)
      expect(metricRows()).toHaveLength(1)
      expect(section()!.querySelector('[data-start-selected-header]')!.textContent).toContain('⚠ Ends +1m24s')
      await choose('Compare', 'b')
      expect(metricRows()).toHaveLength(2)
      await choose('Compare', '')
      expect(metricRows()).toHaveLength(1)
    })

    it.each(['original', 'temporary'] as const)('seeks to the gun and focuses the map from a selected row on %s access', async (accessKind) => {
      await mountViewer(accessKind)
      await choose('Compare', 'b')
      await click('[data-play-replay]')
      const focusRequest = () => Number(container.querySelector('[data-focus-request]')!.getAttribute('data-focus-request'))
      const before = focusRequest()
      await click('[data-start-analysis-row="S1"]')
      expect(Number(container.querySelector('output')!.getAttribute('data-playback-time'))).toBe(gun)
      expect(container.querySelector('[data-focus-role]')!.getAttribute('data-focus-role')).toBe('primary')
      expect(focusRequest()).toBeGreaterThan(before)
      expect(container.querySelector('[data-window]')!.getAttribute('data-playing')).toBe('false')
      expect(section()!.querySelector('[data-start-analysis-row="S1"]')!.getAttribute('aria-pressed')).toBe('true')
      expect(container.querySelector<HTMLSelectElement>('select[aria-label="Compare"]')!.value).toBe('b')
      // #38.2/D21: the detailed table has P and C rows per indicator and one Upwind lead row.
      await click('.start-analysis-detail-disclosure > button')
      const detail = section()!.querySelector('table[aria-label="S1 details around the gun"]')!
      const detailCells = (selector: string) => [...detail.querySelector(selector)!.children].map((cell) => cell.textContent)
      expect(detailCells('[data-start-detail-indicator="distance"] [data-start-detail-role="primary"]'))
        .toEqual(['Dist (m)', 'P', '+35.0', '+15.0', '+5.0', '−5.0', '−25.0'])
      // #38 D18: no selected Activity records HDG, so the row is omitted.
      expect(detail.querySelector('[data-start-detail-indicator="hdg"]')).toBeNull()
      // #38 D19: with the manual TWD 355°, P (80 m east of C, 9.5 + t m further south) is to leeward.
      await click('[data-twd-gesture]')
      const windward = () => [...section()!.querySelector('table[aria-label="S1 details around the gun"] [data-start-detail-role="pair"]')!.children]
        .map((cell) => cell.textContent)
      expect(windward()).toEqual(['Lead (m)', '', 'C 1', 'C 11', 'C 16', 'C 21', 'C 31'])
      // #38 D20/D23: the 200 m line, backed 5° from square, favours PIN; Fav names that end.
      expect(section()!.querySelector('[data-start-selected-header] h3')!.textContent)
        .toBe('S1 10:00:30 UTC · Line 200 m · PIN +5° (17 m) · TWD Manual · Viewer')
    })

    it.each(['original', 'temporary'] as const)('follows the Analysis Window and clears a Start leaving it on %s access (#38 D15)', async (accessKind) => {
      await mountViewer(accessKind)
      await click('[data-start-analysis-row="S1"]')
      expect(section()!.querySelector('[data-start-selected-header]')).not.toBeNull()
      await click('[data-change-window]')
      expect(section()!.querySelector('.start-analysis-selector')).not.toBeNull()
      // The one gun in the new window remains passively displayed (#251).
      expect(section()!.querySelector('[data-start-analysis-row="S1"]')!.getAttribute('aria-pressed')).toBe('true')
      await click('[data-reset-window]')
      expect(section()!.querySelector('[data-start-analysis-row="S1"]')!.getAttribute('aria-pressed')).toBe('true')
      expect(section()!.querySelector('[data-start-selected-header]')).not.toBeNull()
    })

    const sharedCourse = (race: { gun_utc: string | null, end_utc: string | null }) => {
      const range = { from: new Date(gun - 30_000).toISOString(), to: new Date(gun + 120_000).toISOString() }
      const element = (id: string, role: string, point: { latitude: number, longitude: number }) => ({
        id, role, gate: null, label: id, positions: [{ ...range, lat: point.latitude, lon: point.longitude }],
      })
      return { courses: [{
        course_id: 'course-1', race, time_range: range, start_line: { boat: 'rc', pin: 'pin' }, finish_line: null,
        elements: [element('rc', 'committee_boat', START_FIXTURE_BOAT), element('pin', 'start_pin', START_FIXTURE_PIN)],
      }] } as never
    }

    it.each(['original', 'temporary'] as const)('takes the Start of a GPX-only Session from the course on %s access (#242)', async (accessKind) => {
      vi.mocked(api.getSessionRaceTimerEventsForAccess).mockResolvedValue({ activities: [] })
      vi.mocked(api.getSessionCoursesForAccess).mockResolvedValue(sharedCourse({
        gun_utc: new Date(gun).toISOString(), end_utc: new Date(gun + 100_000).toISOString(),
      }))
      await mountViewer(accessKind)
      expect(section()!.querySelector('[data-start-selected-header]')!.textContent).toContain('Course · Admin')
      expect(section()!.querySelector('[data-start-selected-header]')!.textContent).toContain('⚠ Ends +1m40s')
      expect(metricRows()).toHaveLength(1)
      expect(container.querySelector('[data-start="S1"]')!.getAttribute('data-start-time')).toBe(String(gun))
      expect([...container.querySelectorAll('[data-race]')].map((button) => button.textContent)).toEqual(['R1'])
    })

    it('replaces the inferred Start inside the course range, and keeps it without a course gun (#242 D3)', async () => {
      // The timer zero is 2 s after the course gun, inside the course range.
      vi.mocked(api.getSessionRaceTimerEventsForAccess).mockResolvedValue({ activities: [
        startTimerActivity('a', gun + 2_000), startTimerActivity('b', gun + 2_000),
      ] })
      vi.mocked(api.getSessionCoursesForAccess).mockResolvedValue(sharedCourse({ gun_utc: new Date(gun).toISOString(), end_utc: null }))
      await mountViewer()
      const startTimes = () => [...container.querySelectorAll('[data-start]')].map((button) => button.getAttribute('data-start-time'))
      expect(startTimes()).toEqual([String(gun)])
      expect(section()!.querySelectorAll('[data-start-analysis-row]')).toHaveLength(1)
      expect(container.querySelector('[data-race]')!.textContent).toContain('R1')

      await act(async () => root.unmount())
      root = createRoot(container)
      vi.mocked(api.getSessionCoursesForAccess).mockResolvedValue(sharedCourse({ gun_utc: null, end_utc: null }))
      await mountViewer()
      expect(startTimes()).toEqual([String(gun + 2_000)])
      expect(section()!.textContent).not.toContain('Course · Admin')
    })

    it.each(['original', 'temporary'] as const)('is absent without inferred Starts on %s access', async (accessKind) => {
      vi.mocked(api.getSessionRaceTimerEventsForAccess).mockResolvedValue({ activities: [] })
      await mountViewer(accessKind)
      expect(section()).toBeNull()
    })
  })

  it('discards a previous capability response after access changes', async () => {
    let resolveOriginal!: (value: { activities: { activity_id: string, race_timer_events: { timestamp: string, event_type: 3 }[], line_positions: [] }[] }) => void
    vi.mocked(api.getSessionRaceTimerEventsForAccess).mockImplementation((access) => access.token === 'old'
      ? new Promise((resolve) => { resolveOriginal = resolve })
      : Promise.resolve({ activities: [{ activity_id: 'a', race_timer_events: [
        { timestamp: new Date(start + 7_000).toISOString(), event_type: 3 },
      ], line_positions: [] }] }))
    await act(async () => root.render(<SessionViewer access={{ kind: 'original', token: 'old' }} session={session} />))
    await act(async () => root.render(<SessionViewer access={{ kind: 'original', token: 'new' }} session={session} />))
    expect(container.querySelector('[data-start-time]')?.getAttribute('data-start-time')).toBe(String(start + 7_000))
    await act(async () => resolveOriginal({ activities: [{ activity_id: 'a', race_timer_events: [
      { timestamp: new Date(start + 2_000).toISOString(), event_type: 3 },
    ], line_positions: [] }] }))
    expect(container.querySelector('[data-start-time]')?.getAttribute('data-start-time')).toBe(String(start + 7_000))
  })
  it.each(['original', 'temporary'] as const)('keeps duplicate selector labels tied to Activity IDs across roles with %s access', async (accessKind) => {
    const commonBoat = { id: 'boat-1', name: 'Shared boat', sailing_class: null, sail_number: '123' }
    const visibleSession = {
      ...session,
      activities: [...session.activities].reverse().map((activity) => ({ ...activity, boat: commonBoat })),
    }
    await mountViewer(accessKind, visibleSession)
    const options = (label: string) => [...container.querySelectorAll<HTMLOptionElement>(`select[aria-label="${label}"] option`)]
      .filter((option) => option.value)
      .map((option) => [option.value, option.textContent])
    const summaryLabels = () => [...container.querySelectorAll('.comparison-table thead th')]
      .slice(1).map((header) => header.textContent?.trim())
    const expected = [
      ['c', '123 · 10:00–10:00 #3'],
      ['b', '123 · 10:00–10:00 #2'],
      ['a', '123 · 10:00–10:00 #1'],
    ]
    expect(options('My track')).toEqual(expected)
    expect(options('Compare')).toEqual(expected.filter(([id]) => id !== 'a'))
    expect(summaryLabels()).toEqual(['123 #1'])
    await choose('Compare', 'c')
    expect(options('Compare')).toEqual(expected.filter(([id]) => id !== 'a'))
    expect(summaryLabels()).toEqual(['123 #1', '123 #3'])
    await choose('My track', 'c')
    expect(options('My track')).toEqual(expected)
    expect(options('Compare')).toEqual(expected.filter(([id]) => id !== 'c'))
    expect(summaryLabels()).toEqual(['123 #3'])
    await choose('Compare', 'a')
    expect(options('Compare').find(([id]) => id === 'a')?.[1]).toBe('123 · 10:00–10:00 #1')
    expect(container.querySelector<HTMLSelectElement>('select[aria-label="Compare"]')?.value).toBe('a')
    expect(summaryLabels()).toEqual(['123 #3', '123 #1'])
  })

  it('shows Boat, Device and Sailor identities without hours in Summary', async () => {
    const visibleSession = { ...session, activities: session.activities.map((activity) => {
      if (activity.id === 'a') return { ...activity, boat: { name: null, sailing_class: 'ILCA 7', sail_number: null } }
      if (activity.id === 'b') return { ...activity, boat: null, device_label: 'Bow watch' }
      return { ...activity, boat: null, device_name: ' ', device_label: ' ' }
    }) }
    await mountViewer('original', visibleSession)
    const summaryLabels = () => [...container.querySelectorAll('.comparison-table thead th')]
      .slice(1).map((header) => header.textContent?.trim())
    expect(summaryLabels()).toEqual(['ILCA 7'])
    expect(container.querySelector<HTMLSelectElement>('select[aria-label="My track"]')?.selectedOptions[0].textContent).toBe('ILCA 7 · 10:00–10:00')
    await choose('Compare', 'b')
    expect(summaryLabels()).toEqual(['ILCA 7', 'Bow watch'])
    await choose('My track', 'c')
    expect(summaryLabels()).toEqual(['C', 'Bow watch'])
    expect(container.querySelector<HTMLSelectElement>('select[aria-label="My track"]')?.selectedOptions[0].textContent).toBe('C · 10:00–10:00')
  })

  it('does not number Summary identities when TRACK labels differ by time', async () => {
    const commonBoat = { id: 'boat', name: null, sailing_class: null, sail_number: '123' }
    const visibleSession = { ...session, activities: session.activities.slice(0, 2).map((activity, index) => ({
      ...activity, boat: commonBoat,
      start_time: new Date(start + index * 60_000).toISOString(),
      end_time: new Date(start + index * 60_000 + 10_000).toISOString(),
    })) }
    await mountViewer('original', visibleSession)
    await choose('Compare', 'b')
    expect([...container.querySelectorAll('.comparison-table thead th')].slice(1).map((header) => header.textContent?.trim())).toEqual(['123', '123'])
    expect([...container.querySelectorAll<HTMLOptionElement>('select[aria-label="My track"] option')].map((option) => option.textContent)).toEqual([
      '123 · 10:00–10:00', '123 · 10:01–10:01',
    ])
  })

  it.each(['original', 'temporary'] as const)('places the independent profile section after Track Analysis and before Individual Analysis with %s access', async (accessKind) => {
    await mountViewer(accessKind)
    const selectors = [
      '[data-viewer-section="header"]',
      '[aria-label="Activity selection"]',
      '[data-map-playback-time]',
      '.selected-maneuvers',
      '[aria-label="Analysis Window test controls"]',
      '.start-analysis-section',
      '[data-viewer-section="maneuver-analysis"]',
      '[aria-labelledby="comparison-title"]',
      '[data-viewer-section="track-analysis"]',
      '[data-viewer-section="vs"]',
      '.maneuver-profiles-section',
      '[data-viewer-section="individual-analysis"]',
    ]
    const sections = selectors.map((selector) => container.querySelector(selector))
    expect(sections.every((section) => section !== null)).toBe(true)
    for (let index = 1; index < sections.length; index += 1) {
      expect(sections[index - 1]!.compareDocumentPosition(sections[index]!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    }
    expect(container.querySelector('.maneuver-profiles-section .maneuver-section__collapse')?.getAttribute('aria-expanded')).toBe('true')
  })

  it('starts replay at x5 and retains the chosen alternative through selections and context changes', async () => {
    await mountViewer()
    const speedSelect = () => container.querySelector<HTMLSelectElement>('select[aria-label="Playback speed test"]')
    expect(speedSelect()?.value).toBe('5')
    expect(Array.from(speedSelect()!.options).map((option) => option.value)).toEqual(['1', '2', '5', '10'])

    await chooseSpeed(2)
    await click(marker(2))
    expect(speedSelect()?.value).toBe('2')
    await click('[data-change-window]')
    expect(speedSelect()?.value).toBe('2')
    await choose('My track', 'c')
    expect(speedSelect()?.value).toBe('2')
    await choose('Compare', 'b')
    expect(speedSelect()?.value).toBe('2')
    await chooseSpeed(10)
    expect(speedSelect()?.value).toBe('10')
    await chooseSpeed(1)
    expect(speedSelect()?.value).toBe('1')
  })

  it('keeps two distinct events and leaves history unchanged on repeated selection', async () => {
    await mountViewer()
    expect(mapHighlights()).toEqual([])
    await click(marker(2))
    expect(mapHighlights()).toEqual([{ index: '1', role: 'primary' }])
    await click(marker(4))
    expect(selectedTimes()).toEqual(['10:00:04', '10:00:02'])
    expect(mapHighlights()).toEqual([{ index: '1', role: 'primary' }, { index: '2', role: 'primary' }])
    await click(marker(4))
    expect(selectedTimes()).toEqual(['10:00:04', '10:00:02'])
    expect(mapHighlights()).toEqual([{ index: '1', role: 'primary' }, { index: '2', role: 'primary' }])
    await click('[data-table-event="' + (start + 2_000) + '"]')
    expect(selectedTimes()).toEqual(['10:00:02', '10:00:04'])
    expect(mapHighlights()).toEqual([{ index: '1', role: 'primary' }, { index: '2', role: 'primary' }])
  })

  it.each(['original', 'temporary'] as const)('focuses the owning boat from table and timeline on %s access, including repeat selection', async (accessKind) => {
    await mountViewer(accessKind)
    await choose('Compare', 'b')
    const focus = () => container.querySelector('[data-focus-request]')!
    const playbackTime = () => Number(container.querySelector('output')?.getAttribute('data-playback-time'))

    await click('[data-table-event="' + (start + 2_000) + '"]')
    expect(playbackTime()).toBe(start + 2_000)
    expect(focus().getAttribute('data-focus-role')).toBe('primary')
    const firstRequest = Number(focus().getAttribute('data-focus-request'))
    expect(selectedTimes()[0]).toBe('10:00:02')
    expect(mapHighlights()[0].role).toBe('primary')

    await click('[data-table-event="' + (start + 2_000) + '"]')
    expect(Number(focus().getAttribute('data-focus-request'))).toBeGreaterThan(firstRequest)
    expect(selectedTimes()[1]).toBe('No previous selection')
    const repeatedTableRequest = Number(focus().getAttribute('data-focus-request'))

    await click(marker(6))
    expect(playbackTime()).toBe(start + 6_000)
    expect(focus().getAttribute('data-focus-role')).toBe('comparison')
    expect(Number(focus().getAttribute('data-focus-request'))).toBeGreaterThan(repeatedTableRequest)
    expect(selectedTimes()).toEqual(['10:00:06', '10:00:02'])
    expect(mapHighlights()).toEqual([{ index: '1', role: 'comparison' }, { index: '2', role: 'primary' }])
    const markerRequest = Number(focus().getAttribute('data-focus-request'))

    await click('[data-table-event="' + (start + 6_000) + '"]')
    expect(playbackTime()).toBe(start + 6_000)
    expect(focus().getAttribute('data-focus-role')).toBe('comparison')
    expect(Number(focus().getAttribute('data-focus-request'))).toBeGreaterThan(markerRequest)
    expect(selectedTimes()).toEqual(['10:00:06', '10:00:02'])
  })

  it('brings the map into view only from table rows, respecting visibility and reduced motion (#211.4)', async () => {
    await mountViewer()
    const map = container.querySelector<HTMLElement>('[data-map-playback-time]')!
    let mapTop = -900
    map.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: mapTop, width: 360, height: 400 })
    const scrollIntoView = vi.fn()
    map.scrollIntoView = scrollIntoView
    const playbackTime = () => Number(container.querySelector('output')?.getAttribute('data-playback-time'))

    await click(marker(4))
    await click('[data-start="S1"]')
    await click('[data-change-window]')
    await click('[data-reset-window]')
    expect(scrollIntoView).not.toHaveBeenCalled()

    await click('#analysis-maneuvers-button')
    const row = container.querySelector<HTMLButtonElement>('[data-table-event="' + (start + 2_000) + '"]')!
    row.focus()
    await click('[data-table-event="' + (start + 2_000) + '"]')
    expect(scrollIntoView).toHaveBeenCalledTimes(1)
    expect(scrollIntoView).toHaveBeenLastCalledWith({ behavior: 'smooth', block: 'start', inline: 'nearest' })
    expect(document.activeElement).toBe(row)
    expect(playbackTime()).toBe(start + 2_000)
    expect(selectedTimes()[0]).toBe('10:00:02')

    window.matchMedia = vi.fn(() => ({ matches: true })) as unknown as typeof window.matchMedia
    try {
      await click('[data-table-event="' + (start + 4_000) + '"]')
    } finally {
      Reflect.deleteProperty(window, 'matchMedia')
    }
    expect(scrollIntoView).toHaveBeenLastCalledWith({ behavior: 'auto', block: 'start', inline: 'nearest' })

    mapTop = 100
    await click('[data-table-event="' + (start + 2_000) + '"]')
    expect(scrollIntoView).toHaveBeenCalledTimes(2)
    expect(selectedTimes()).toEqual(['10:00:02', '10:00:04'])
  })

  it('clears both records when the Analysis Window changes while both events stay eligible', async () => {
    await mountViewer()
    await click(marker(2))
    await click(marker(4))
    await click('[data-change-window]')
    expect(selectedTimes()).toEqual(['No latest selection', 'No previous selection'])
    expect(mapHighlights()).toEqual([])
  })

  it('clears both records when Primary changes', async () => {
    await mountViewer()
    await choose('Compare', 'b')
    await click(marker(2))
    await click(marker(6))
    expect(selectedTimes()).toEqual(['10:00:06', '10:00:02'])
    expect(mapHighlights()).toEqual([{ index: '1', role: 'comparison' }, { index: '2', role: 'primary' }])
    await choose('My track', 'c')
    expect(selectedTimes()).toEqual(['No latest selection', 'No previous selection'])
    expect(mapHighlights()).toEqual([])
  })

  it('clears both records when Comparison changes', async () => {
    await mountViewer()
    await choose('Compare', 'b')
    await click(marker(2))
    await click(marker(6))
    expect(selectedTimes()).toEqual(['10:00:06', '10:00:02'])
    await choose('Compare', 'c')
    expect(selectedTimes()).toEqual(['No latest selection', 'No previous selection'])
    expect(mapHighlights()).toEqual([])
  })

  it('keeps both records during ordinary replay movement', async () => {
    await mountViewer()
    await click(marker(2))
    await click(marker(4))
    const highlightsBeforeReplay = mapHighlightData()
    const before = Number(container.querySelector('output')?.getAttribute('data-playback-time'))
    await click('[data-play-replay]')
    expect(nextFrame).not.toBeNull()
    await act(async () => nextFrame!(performance.now() + 500))
    const after = Number(container.querySelector('output')?.getAttribute('data-playback-time'))
    expect(after).toBeGreaterThan(before)
    expect(selectedTimes()).toEqual(['10:00:04', '10:00:02'])
    expect(mapHighlightData()).toEqual(highlightsBeforeReplay)
  })

  it('retains the same highlight geometry reference during playback-only updates', async () => {
    await mountViewer()
    await click(marker(2))
    await click(marker(4))
    const beforeReplay = latestHighlights
    expect(beforeReplay).toHaveLength(2)
    const before = Number(container.querySelector('output')?.getAttribute('data-playback-time'))
    await click('[data-play-replay]')
    await act(async () => nextFrame!(performance.now() + 500))
    expect(Number(container.querySelector('output')?.getAttribute('data-playback-time'))).toBeGreaterThan(before)
    expect(latestHighlights).toBe(beforeReplay)
    expect(latestHighlights![0].geoJson).toBe(beforeReplay![0].geoJson)
  })

  it('recomputes highlight geometry when the selected maneuvers change', async () => {
    await mountViewer()
    await click(marker(2))
    const one = latestHighlights
    expect(one).toHaveLength(1)
    await click(marker(4))
    const two = latestHighlights
    expect(two).not.toBe(one)
    expect(two).toHaveLength(2)
    expect(two![0].geoJson).not.toBe(one![0].geoJson)
  })

  it('provides maneuver wind sectors only with a TWD reference, including a manual-only correction (#211.1)', async () => {
    await mountViewer('original', session)
    const table = () => container.querySelector<HTMLElement>('[data-viewer-section="maneuver-analysis"]')!
    expect(table().dataset.sectorAvailable).toBe('false')
    await click('[data-twd-gesture]')
    expect(table().dataset.sectorAvailable).toBe('true')
    await click('[data-twd-auto]')
    expect(table().dataset.sectorAvailable).toBe('false')
  })

  it.each(['original', 'temporary'] as const)('changes the sector filter reset key on every Analysis Window and Activity change on %s access (#211.1)', async (accessKind) => {
    await mountViewer(accessKind, windSession)
    const table = () => container.querySelector<HTMLElement>('[data-viewer-section="maneuver-analysis"]')!
    expect(table().dataset.sectorAvailable).toBe('true')
    const keys = [table().dataset.sectorResetKey]
    const expectNewKey = () => {
      const key = table().dataset.sectorResetKey
      expect(key).toBeDefined()
      expect(keys).not.toContain(key)
      keys.push(key)
    }
    await click('[data-change-window]')
    expectNewKey()
    await click('[data-narrow-window]')
    expectNewKey()
    await click('[data-reset-window]')
    expectNewKey()
    await choose('Compare', 'b')
    expectNewKey()
    await choose('Compare', '')
    expectNewKey()
    await choose('My track', 'c')
    expectNewKey()
    await choose('My track', 'a')
    expectNewKey()
  })

  it('recomputes highlight geometry when Primary, Comparison or the Analysis Window change', async () => {
    await mountViewer()
    const initial = latestHighlights
    await choose('Compare', 'b')
    const afterComparison = latestHighlights
    expect(afterComparison).not.toBe(initial)
    await choose('My track', 'c')
    const afterPrimary = latestHighlights
    expect(afterPrimary).not.toBe(afterComparison)
    await click('[data-change-window]')
    expect(latestHighlights).not.toBe(afterPrimary)
  })
})

describe('Single-pass Analysis Window reconciliation (#236)', () => {
  // C (b) spans +3 s … +13 s, so P∩C is +3 s … +10 s, narrower than P's +0 s … +10 s.
  const comparisonStart = start + 3_000
  const sharedRange = { start: comparisonStart, end: start + 10_000 }
  const windowValue = () => container.querySelector('[data-window]')!.getAttribute('data-window')
  const playing = () => container.querySelector('[data-window]')!.getAttribute('data-playing')
  const playbackTime = () => Number(container.querySelector('output[data-playback-time]')!.getAttribute('data-playback-time'))
  const focusRole = () => container.querySelector('[data-focus-role]')!.getAttribute('data-focus-role')
  const resetKey = () => container.querySelector<HTMLElement>('[data-viewer-section="maneuver-analysis"]')!.dataset.sectorResetKey

  beforeEach(() => {
    analysisWindowRenders.length = 0
    vi.mocked(api.getActivityTrackForAccess).mockImplementation(async (_access, activityId) => {
      const result = track(activityId)
      if (activityId === 'b') result.samples = result.samples.map((sample) => ({
        ...sample, utc: new Date(Date.parse(sample.utc) + 3_000).toISOString(),
      }))
      return result
    })
  })

  async function mountStrictViewer() {
    await act(async () => root.render(
      <StrictMode>
        <SessionViewer access={{ kind: 'original', token: 'test' }} session={session} />
      </StrictMode>,
    ))
    expect(container.querySelector('[data-marker]')).not.toBeNull()
  }

  it('never renders the Comparison with an Analysis Window beyond the shared range', async () => {
    await mountViewer()
    expect(windowValue()).toBe(`${start}:${start + 10_000}`)
    // Without StrictMode: the mount trigger plus the arrival of P's range.
    expect(resetKey()).toBe('a::2')
    analysisWindowRenders.length = 0
    await choose('Compare', 'b')
    const withComparison = analysisWindowRenders.filter(({ comparisonSampleCount }) => comparisonSampleCount > 0)
    expect(withComparison.length).toBeGreaterThan(0)
    for (const { analysisWindow, availableRange } of withComparison) {
      expect(availableRange).toEqual(sharedRange)
      expect(analysisWindow!.start).toBeGreaterThanOrEqual(sharedRange.start)
      expect(analysisWindow!.end).toBeLessThanOrEqual(sharedRange.end)
    }
    expect(windowValue()).toBe(`${sharedRange.start}:${sharedRange.end}`)
  })

  it('computes Summary metrics only for the reconciled window on Comparison selection', async () => {
    await mountViewer()
    vi.mocked(calculateSummaryMetrics).mockClear()
    await choose('Compare', 'b')
    const calls = vi.mocked(calculateSummaryMetrics).mock.calls
    expect(calls.some(([samples]) => samples[0].utc === new Date(comparisonStart).toISOString())).toBe(true)
    for (const [, analysisWindow] of calls) expect(analysisWindow).toEqual(sharedRange)
  })

  it('keeps the reconciliation transitions with one reset-token step per trigger under StrictMode', async () => {
    await mountStrictViewer()
    // Two triggers, as without StrictMode: the mount and the arrival of P's range.
    expect(resetKey()).toBe('a::2')
    await click('[data-change-window]')
    expect(windowValue()).toBe(`${start + 1_000}:${start + 9_000}`)
    expect(resetKey()).toBe('a::3')
    await click(marker(4))
    await click(marker(2))
    expect(selectedTimes()).toEqual(['10:00:02', '10:00:04'])
    expect(playbackTime()).toBe(start + 2_000)
    expect(focusRole()).toBe('primary')
    await click('[data-play-replay]')
    expect(playing()).toBe('true')

    // Two triggers: the Comparison ID while its track loads, then the arrival of P∩C.
    await choose('Compare', 'b')
    // The narrowed window is intersected with P∩C and playback is clamped into it.
    expect(windowValue()).toBe(`${comparisonStart}:${start + 9_000}`)
    expect(playbackTime()).toBe(comparisonStart)
    expect(playing()).toBe('false')
    expect(selectedTimes()).toEqual(['No latest selection', 'No previous selection'])
    expect(mapHighlights()).toEqual([])
    expect(focusRole()).toBe('')
    expect(resetKey()).toBe('a:b:5')

    // Clearing the Comparison is one trigger; the window inside P is preserved.
    await choose('Compare', '')
    expect(windowValue()).toBe(`${comparisonStart}:${start + 9_000}`)
    expect(playbackTime()).toBe(comparisonStart)
    expect(resetKey()).toBe('a::6')
  })

  it('preserves a narrowed window already inside the shared range under StrictMode', async () => {
    await mountStrictViewer()
    await click('[data-narrow-window]')
    expect(windowValue()).toBe(`${start + 7_000}:${start + 10_000}`)
    expect(playbackTime()).toBe(start + 7_000)
    const before = resetKey()
    expect(before).toBe('a::3')
    await choose('Compare', 'b')
    expect(windowValue()).toBe(`${start + 7_000}:${start + 10_000}`)
    expect(playbackTime()).toBe(start + 7_000)
    expect(playing()).toBe('false')
    expect(resetKey()).toBe('a:b:5')
    expect(analysisWindowRenders.every(({ analysisWindow, availableRange, comparisonSampleCount }) => comparisonSampleCount === 0
      || (analysisWindow!.start >= availableRange!.start && analysisWindow!.end <= availableRange!.end))).toBe(true)
  })
})
