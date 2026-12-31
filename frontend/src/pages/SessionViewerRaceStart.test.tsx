// @vitest-environment jsdom
// Race selection positions the replay at the race Start (#239), through the real
// page, Analysis Window and map focus wiring; only the MapLibre canvas is replaced.
import { act, StrictMode, type ComponentProps, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '../api/tackbarApi'
import type TrackMapComponent from '../components/TrackMap'
import type { SharedSessionDetail } from '../types/session'
import { SessionViewer } from './SessionViewerPage'

const map = vi.hoisted(() => ({
  easeTo: vi.fn(),
  playbackTime: Number.NaN,
  onTwdGestureCommit: null as ((degrees: number) => void) | null,
}))

vi.mock('react-map-gl/maplibre', async () => {
  const { forwardRef, useImperativeHandle } = await import('react')
  return {
    default: forwardRef(function MockMap(props: { children: ReactNode }, ref) {
      useImperativeHandle(ref, () => ({
        getLayer: () => undefined,
        getBearing: () => 0,
        getContainer: () => ({ clientHeight: 400 }),
        getMap: () => ({
          touchZoomRotate: { disableRotation: vi.fn() },
          keyboard: { disableRotation: vi.fn() },
        }),
        jumpTo: vi.fn(),
        fitBounds: vi.fn(),
        easeTo: map.easeTo,
        stop: vi.fn(),
      }))
      return <div data-map>{props.children}</div>
    }),
    Source: ({ children }: { children: ReactNode }) => <>{children}</>,
    Layer: () => null,
    Marker: ({ children }: { children: ReactNode }) => <>{children}</>,
    Popup: () => null,
  }
})
vi.mock('../components/TrackMap', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../components/TrackMap')>()
  return {
    ...actual,
    default: (props: ComponentProps<typeof TrackMapComponent>) => {
      map.playbackTime = props.playbackTime
      map.onTwdGestureCommit = props.onTwdGestureCommit ?? null
      return <actual.default {...props} />
    },
  }
})
vi.mock('../components/SessionShare', () => ({
  SessionViewerHeader: () => null,
  SessionSummaryHeading: () => null,
  SessionSharePanel: () => null,
}))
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

const origin = Date.UTC(2031, 0, 1, 10)
const at = (seconds: number) => origin + seconds * 1_000
const longitude = (seconds: number) => seconds / 100_000
const GUN_1 = 400
const GUN_2 = 800

/** Recorded seconds per Activity, 1 Hz; `a` is the Primary. */
let recorded: Record<'a' | 'b', (second: number) => boolean>

const session: SharedSessionDetail = {
  start_time: new Date(at(0)).toISOString(),
  end_time: new Date(at(900)).toISOString(),
  session_access_expires_at: new Date(at(86_400)).toISOString(),
  location_label: null,
  location_country: null,
  historical_conditions: null,
  sailor_count: 2,
  activities: ['a', 'b'].map((id) => ({
    id,
    device_name: 'Test device',
    start_time: new Date(at(0)).toISOString(),
    end_time: new Date(at(900)).toISOString(),
    sample_count: 901,
    sailor: { name: id.toUpperCase(), display_label: `${id}@` },
    boat: null,
  })),
}

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  recorded = { a: () => true, b: () => true }
  map.easeTo.mockClear()
  map.playbackTime = Number.NaN
  map.onTwdGestureCommit = null
  vi.mocked(api.getActivityTrackForAccess).mockImplementation(async (_access, activityId) => ({
    activity_id: activityId,
    samples: Array.from({ length: 901 }, (_, second) => second)
      .filter(recorded[activityId as 'a' | 'b'])
      .map((second) => ({
        utc: new Date(at(second)).toISOString(), lat: 0, lon: longitude(second),
        dist: 0, sog: 5, cog: 90, hdg: 90, heel: null, trim: null,
      })),
  }))
  vi.mocked(api.getActivityManeuversForAccess).mockImplementation(async (_access, activityId) => ({
    activity_id: activityId, status: 'available', detector_mode: 'HIGH', signal_basis: ['hdg'], maneuvers: [],
  }))
  vi.mocked(api.getSessionCoursesForAccess).mockResolvedValue({ courses: [] })
  vi.mocked(api.getSessionRaceTimerEventsForAccess).mockResolvedValue({ activities: ['a', 'b'].map((id) => ({
    activity_id: id,
    race_timer_events: ([[GUN_1, 3], [500, 4], [GUN_2, 3], [880, 4]] as const)
      .map(([second, type]) => ({ timestamp: new Date(at(second)).toISOString(), event_type: type })),
    line_positions: [],
  })) })
  vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1))
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

async function mountViewer(accessKind: 'original' | 'temporary' = 'original', visibleSession = session, strict = false) {
  const access = accessKind === 'original'
    ? { kind: 'original' as const, token: 'test' }
    : { kind: 'temporary' as const, token: 'test', expiresAt: new Date(Date.now() + 60_000).toISOString() }
  const viewer = <SessionViewer access={access} session={visibleSession} />
  await act(async () => root.render(strict ? <StrictMode>{viewer}</StrictMode> : viewer))
  await choose('My track', 'a')
  await choose('Compare', '')
}

async function choose(label: string, value: string) {
  const select = container.querySelector<HTMLSelectElement>(`select[aria-label="${label}"]`)!
  expect(select).not.toBeNull()
  await act(async () => {
    select.value = value
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

const raceValue = () => container.querySelector<HTMLSelectElement>('select[aria-label="Analysis window shortcut"]')!.value
const playButton = () => container.querySelector<HTMLButtonElement>('.analysis-window__play-button')!
const focusedLongitudes = () => map.easeTo.mock.calls.map(([options]) => options.center[0])

describe('explicit Leg continuity after Viewer TWD changes (#39/#303)', () => {
  const windSession: SharedSessionDetail = {
    ...session,
    historical_conditions: {
      weather_source: { provider: 'open-meteo' }, marine_source: null,
      hourly: [{
        time: new Date(at(0)).toISOString(), wind_direction_10m_deg: 0,
        air_temperature_c: null, wind_speed_10m_kn: 10, wind_gusts_10m_kn: null,
        cloud_cover_pct: null, wave_height_m: null, wave_direction_deg: null, wave_period_s: null,
      }],
    },
  }
  const click = async (selector: string) => {
    const button = container.querySelector<HTMLButtonElement>(selector)
    expect(button, selector).not.toBeNull()
    await act(async () => button!.click())
  }
  const windowTimes = () => ['start', 'end'].map((edge) => container.querySelector(`.analysis-window__${edge}-time`)!.textContent)
  const gesture = async (degrees: number) => act(async () => map.onTwdGestureCommit!(degrees))
  const resetTwd = async () => {
    await click('[data-wind-twd-value]')
    await click('[aria-label="Reset TWD to automatic"]')
  }
  function tracks(cogAt: (second: number) => number = (second) => second < 200 ? 0 : second < 400 ? 68 : second < 600 ? 73 : 90) {
    vi.mocked(api.getSessionRaceTimerEventsForAccess).mockResolvedValue({ activities: [{
      activity_id: 'a', race_timer_events: [
        { timestamp: new Date(at(0)).toISOString(), event_type: 3 },
        { timestamp: new Date(at(900)).toISOString(), event_type: 4 },
      ], line_positions: [],
    }] })
    vi.mocked(api.getActivityTrackForAccess).mockImplementation(async (_access, activityId) => ({
      activity_id: activityId,
      samples: Array.from({ length: 901 }, (_, second) => ({
        utc: new Date(at(second)).toISOString(), lat: 0, lon: longitude(second),
        dist: 0, sog: 5, cog: cogAt(second), hdg: 90, heel: null, trim: null,
      })),
    }))
  }

  it('uses the common navigation path for step/reset, preserving P/C and speed; TWS does not retarget', async () => {
    tracks()
    vi.mocked(api.getActivityManeuversForAccess).mockImplementation(async (_access, activityId) => ({
      activity_id: activityId, status: 'available', detector_mode: 'HIGH', signal_basis: ['hdg'],
      maneuvers: [{
        start_time: new Date(at(549)).toISOString(), center_time: new Date(at(550)).toISOString(),
        end_time: new Date(at(551)).toISOString(), duration_s: 2, heading_change_deg: 75,
        course_change_deg: null, peak_turn_rate_deg_s: null, peak_turn_rate_time: null,
        sog_entry_kn: 5, sog_min_kn: 4, sog_exit_kn: 5,
      }],
    }))
    await mountViewer('original', windSession, true)
    await choose('Compare', 'b')
    await choose('Playback speed', '10')
    await choose('Analysis window shortcut', 'R1 - Leg 2')
    await click('#analysis-points-button')
    await click('[data-wind-segment-filter="reaching"]')
    await click('.analysis-window__maneuver-marker')
    expect(map.playbackTime).toBe(at(550))
    expect(container.querySelector('.selected-maneuvers')!.textContent).toContain('10:09:10')
    await click('.analysis-window__play-button')
    await click('.map-tws__chip')
    await click('[aria-label="Increase TWS by 1 knot"]')
    expect(raceValue()).toBe('R1 - Leg 2')
    expect(windowTimes()).toEqual(['10:06:40', '10:15:00'])
    expect(playButton().getAttribute('aria-pressed')).toBe('true')

    await click('[aria-label="Adjust TWD 5 degrees clockwise"]')
    expect(raceValue()).toBe('R1 - Leg 2')
    expect(windowTimes()).toEqual(['10:10:00', '10:15:00'])
    expect(map.playbackTime).toBe(at(600))
    expect(playButton().getAttribute('aria-pressed')).toBe('false')
    expect(container.querySelector('.selected-maneuvers')!.textContent).not.toContain('10:09:10')
    expect(container.querySelector('[data-estimated-leg="2"] button')!.getAttribute('aria-pressed')).toBe('true')
    expect(container.querySelector('[data-wind-segment-filter="all"]')!.getAttribute('aria-pressed')).toBe('true')
    expect(container.querySelectorAll('[data-wind-segment]')).toHaveLength(1)
    await resetTwd()
    expect(raceValue()).toBe('R1 - Leg 2')
    expect(windowTimes()).toEqual(['10:06:40', '10:15:00'])
    expect(container.querySelector<HTMLSelectElement>('[aria-label="My track"]')!.value).toBe('a')
    expect(container.querySelector<HTMLSelectElement>('[aria-label="Compare"]')!.value).toBe('b')
    expect(container.querySelector<HTMLSelectElement>('[aria-label="Playback speed"]')!.value).toBe('10')
  })

  it.each(['original', 'temporary'] as const)('retargets across merged/split Legs and sectors on %s access in StrictMode', async (accessKind) => {
    tracks()
    await mountViewer(accessKind, windSession, true)
    await choose('Analysis window shortcut', 'R1 - Leg 2')
    await click('#analysis-points-button')
    await gesture(45)
    expect(raceValue()).toBe('R1 - Leg 1')
    expect(windowTimes()).toEqual(['10:00:00', '10:15:00'])
    expect(container.querySelector('[data-wind-segment="upwind"] button')!.getAttribute('aria-pressed')).toBe('true')
    await resetTwd()
    expect(raceValue()).toBe('R1 - Leg 2')
    expect(windowTimes()).toEqual(['10:06:40', '10:15:00'])
    expect(container.querySelector('[data-wind-segment="reaching"] button')!.getAttribute('aria-pressed')).toBe('true')
  })

  it('breaks equal elapsed overlap by the earliest new Leg', async () => {
    tracks((second) => second < 450 ? 0 : 90)
    await mountViewer('original', windSession, true)
    await gesture(45)
    await choose('Analysis window shortcut', 'R1 - Leg 1')
    await click('#analysis-points-button')
    await resetTwd()
    expect(raceValue()).toBe('R1 - Leg 1')
    expect(windowTimes()).toEqual(['10:00:00', '10:07:30'])
  })

  it('keeps the old full range as Custom when only Unclassified remains, without restoring a Leg later', async () => {
    tracks((second) => Math.floor(second / 60) % 2 === 0 ? 0 : 65)
    await mountViewer('original', windSession, true)
    await choose('Analysis window shortcut', 'R1 - Leg 1')
    await click('#analysis-points-button')
    await gesture(355)
    expect(raceValue()).toBe('custom')
    expect(windowTimes()).toEqual(['10:00:00', '10:15:00'])
    expect(container.querySelectorAll('[data-estimated-leg]')).toHaveLength(0)
    await resetTwd()
    expect(raceValue()).toBe('custom')
    expect(windowTimes()).toEqual(['10:00:00', '10:15:00'])
    expect(container.querySelector('[data-estimated-leg="1"]')).not.toBeNull()
    expect(container.querySelector('[data-estimated-leg="1"] button')!.getAttribute('aria-pressed')).toBe('false')
    expect(container.querySelector<HTMLButtonElement>('.analysis-window__reset')!.disabled).toBe(false)
    await click('.analysis-window__reset')
    expect(raceValue()).toBe('all')
  })
})

describe('unified Analysis Window navigation (#303.1)', () => {
  const click = async (selector: string) => act(async () => container.querySelector<HTMLButtonElement>(selector)!.click())
  const shortcuts = () => container.querySelector<HTMLSelectElement>('select[aria-label="Analysis window shortcut"]')!
  const labels = () => [...shortcuts().options].map((option) => option.textContent)
  const windowTimes = () => ['start', 'end'].map((edge) => container.querySelector(`.analysis-window__${edge}-time`)!.textContent)
  const closedPanels = () => [...container.querySelectorAll('.analysis-panel-selector button')]
    .every((button) => button.getAttribute('aria-expanded') === 'false')

  it.each(['original', 'temporary'] as const)('navigates Start/Race without TWD or opening panels on %s access', async (accessKind) => {
    await mountViewer(accessKind)
    expect(labels()).toEqual(['All', 'S1', 'R1', 'S2', 'R2'])
    expect(closedPanels()).toBe(true)
    await choose('Playback speed', '10')
    await choose('Analysis window shortcut', 'S2')
    expect(windowTimes()).toEqual(['10:08:20', '10:15:00'])
    expect(map.playbackTime).toBe(at(GUN_2))
    expect(container.querySelector('.analysis-window__relative-scale')).not.toBeNull()
    expect(raceValue()).toBe('S2')
    expect(closedPanels()).toBe(true)
    expect(container.querySelector<HTMLSelectElement>('[aria-label="Playback speed"]')!.value).toBe('10')
    await choose('Analysis window shortcut', 'R1')
    expect(windowTimes()).toEqual(['10:01:40', '10:08:20'])
    expect(map.playbackTime).toBe(at(GUN_1))
    expect(raceValue()).toBe('R1')
    expect(closedPanels()).toBe(true)
    await click('.analysis-window__reset')
    expect(windowTimes()).toEqual(['10:00:00', '10:15:00'])
    expect(raceValue()).toBe('all')
    await click('[data-start-analysis-row="S1"]')
    expect(raceValue()).toBe('S1')
    await choose('Analysis window shortcut', 'all')
    expect(container.querySelector('.analysis-window__relative-scale')).toBeNull()
  })

  it.each(['original', 'temporary'] as const)('uses full-range WS fallback and preserves distinct header/list scope on %s access', async (accessKind) => {
    vi.mocked(api.getSessionRaceTimerEventsForAccess).mockResolvedValue({ activities: [] })
    vi.mocked(api.getActivityTrackForAccess).mockImplementation(async (_access, activityId) => ({
      activity_id: activityId,
      samples: Array.from({ length: 901 }, (_, second) => ({
        utc: new Date(at(second)).toISOString(), lat: 0, lon: longitude(second), dist: 1, sog: 5,
        cog: second < 300 ? 0 : second < 600 ? 90 : second < 880 ? 180 : 0,
        hdg: null, heel: null, trim: null,
      })),
    }))
    await mountViewer(accessKind)
    expect(shortcuts()).toBeNull() // No Start and no TWD.
    await click('[aria-label="Adjust TWD 5 degrees clockwise"]')
    const fullLabels = ['All', 'WS1 - Up ≈5m', 'WS2 - Reach ≈5m', 'WS3 - Down ≈5m', 'WS4 - Other']
    expect(labels()).toEqual(fullLabels)
    expect(closedPanels()).toBe(true)
    // Panel row navigation retains the population and filter, and synchronizes the header.
    await click('#analysis-points-button')
    await click('[data-wind-segment-filter="reaching"]')
    await click('[data-wind-segment="reaching"] button')
    expect(raceValue()).toBe('WS2 - Reaching')
    expect(container.querySelectorAll('[data-wind-segment]')).toHaveLength(1)
    expect(container.querySelector('[data-wind-segment-filter="downwind"]')!.textContent).toContain('1')
    expect(container.querySelector('[data-wind-segment-filter="reaching"]')!.getAttribute('aria-pressed')).toBe('true')
    expect(labels()).toEqual(fullLabels)
    // Header activation is external navigation: scope is replaced and type resets to All.
    await choose('Analysis window shortcut', 'WS3 - Downwind')
    expect(windowTimes()).toEqual(['10:10:00', '10:14:40'])
    expect(container.querySelector('[data-wind-segment-filter="all"]')!.getAttribute('aria-pressed')).toBe('true')
    expect(container.querySelectorAll('[data-wind-segment]')).toHaveLength(1)
    expect(raceValue()).toBe('WS3 - Downwind')
    expect(labels()).toEqual(fullLabels)
    await choose('Analysis window shortcut', 'WS4 - Unclassified')
    expect(windowTimes()).toEqual(['10:14:40', '10:15:00'])
    expect(container.querySelector('[data-wind-segment="unclassified"] button')!.getAttribute('aria-pressed')).toBe('true')
    // Losing the reference removes WS evidence, without moving the actual window or restoring a stale choice.
    await click('[data-wind-twd-value]')
    await click('[aria-label="Reset TWD to automatic"]')
    expect(shortcuts()).toBeNull()
    expect(windowTimes()).toEqual(['10:14:40', '10:15:00'])
    await click('[aria-label="Adjust TWD 5 degrees clockwise"]')
    expect(raceValue()).toBe('custom')
    expect(labels()).toContain('WS4 - Other')
  })

  it.each(['original', 'temporary'] as const)('shares provisional Legs between selector and list without a recorded end on %s access', async (accessKind) => {
    vi.mocked(api.getSessionRaceTimerEventsForAccess).mockResolvedValue({ activities: [{
      activity_id: 'a', race_timer_events: [GUN_1, GUN_2].map((second) => ({
        timestamp: new Date(at(second)).toISOString(), event_type: 3,
      })), line_positions: [],
    }] })
    vi.mocked(api.getActivityTrackForAccess).mockImplementation(async (_access, activityId) => ({
      activity_id: activityId,
      samples: Array.from({ length: 901 }, (_, second) => ({
        utc: new Date(at(second)).toISOString(), lat: 0, lon: longitude(second), dist: 1, sog: 5,
        cog: second < 300 ? 0 : second < 600 ? 90 : second < 880 ? 180 : 0,
        hdg: null, heel: null, trim: null,
      })),
    }))
    await mountViewer(accessKind)
    expect(labels()).toEqual(['All', 'S1', 'R1 · provisional', 'S2', 'R2 · provisional'])
    // Missing-end bounds must not become a recorded short-race duration in Start Analysis.
    await choose('Analysis window shortcut', 'S2')
    expect(container.querySelector('[data-start-selected-header]')!.textContent).not.toContain('Ends +')
    await click('[aria-label="Adjust TWD 5 degrees clockwise"]')
    const values = () => [...shortcuts().options].map((option) => option.value)
    expect(values()).toEqual(['all', 'S1', 'R1', 'R1 - Leg 1', 'R1 - Leg 2', 'S2', 'R2', 'R2 - Leg 1'])
    expect(labels()).toContain('R1 - Leg 2 · Down ≈3m · provisional')
    await choose('Playback speed', '10')
    await choose('Analysis window shortcut', 'R1 - Leg 2')
    expect(closedPanels()).toBe(true)
    expect(windowTimes()).toEqual(['10:10:00', '10:13:20'])
    expect(playButton().getAttribute('aria-pressed')).toBe('false')
    expect(map.playbackTime).toBeGreaterThanOrEqual(at(600))
    expect(map.playbackTime).toBeLessThanOrEqual(at(800))
    await choose('Compare', 'b')
    expect(raceValue()).toBe('R1 - Leg 2')
    expect(windowTimes()).toEqual(['10:10:00', '10:13:20'])
    await click('#analysis-points-button')
    expect(container.querySelector('[data-estimated-legs-note]')!.textContent).toContain('provisional end at next Start')
    expect(container.querySelector('[data-estimated-leg="2"] .wind-segments__race-column')!.textContent).toBe('R1 · L2')
    expect(container.querySelector('[data-wind-segment-comparison]')!.textContent).toBe('Downwind')
    await choose('Analysis window shortcut', 'all')
    const fullCount = container.querySelectorAll('[data-wind-segment]').length
    expect(fullCount).toBe(6)
    await click('[data-wind-segment-filter="reaching"]')
    const legRow = [...container.querySelectorAll<HTMLTableRowElement>('[data-estimated-leg="1"]')]
      .find((row) => row.querySelector('.wind-segments__race-column')!.textContent === 'R1 · L1')!
    await act(async () => legRow.querySelector<HTMLButtonElement>('button')!.click())
    expect(raceValue()).toBe('R1 - Leg 1')
    expect(windowTimes()).toEqual(['10:06:40', '10:10:00'])
    expect(container.querySelector('[data-wind-segment-filter="all"]')!.textContent).toBe(`All ${fullCount}`)
    expect(container.querySelector('[data-wind-segment-filter="reaching"]')!.getAttribute('aria-pressed')).toBe('true')
    await click('[data-wind-segment-filter="unclassified"]')
    await click('[data-wind-segment="unclassified"] button')
    expect(raceValue()).toBe('custom') // Unclassified remains unnumbered and selectable in the mixed list.
    expect(windowTimes()).toEqual(['10:14:40', '10:15:00'])
    expect(container.querySelector('[data-wind-segment="unclassified"] .wind-segments__race-column')!.textContent).toBe('R2')
    expect(container.querySelector<HTMLSelectElement>('[aria-label="Playback speed"]')!.value).toBe('10')
  })

  it.each(['original', 'temporary'] as const)('retains a grouped Leg and its GPS gap, excluding gap-only external list scope on %s access', async (accessKind) => {
    recorded.a = recorded.b = (second) => second < 450 || second > 470
    await mountViewer(accessKind)
    await click('[aria-label="Adjust TWD 5 degrees clockwise"]')
    await choose('Analysis window shortcut', 'R1 - Leg 1')
    expect(windowTimes()).toEqual(['10:06:40', '10:08:20'])
    await click('#analysis-points-button')
    expect(container.querySelectorAll('[data-estimated-leg]')).toHaveLength(1)
    expect(container.querySelector('[data-estimated-leg="1"] button')!.getAttribute('aria-label')).toContain('includes GPS gap')
    expect(container.querySelector('.wind-segments__provenance')!.textContent).toBe('gap')
    expect(container.querySelector('.analysis-window__gap-notice')!.textContent).toContain('No GPS data')
    const timeline = container.querySelector<HTMLDivElement>('.analysis-window__timeline')!
    Object.assign(timeline, {
      getBoundingClientRect: () => ({ left: 0, right: 100 }),
      setPointerCapture: vi.fn(), hasPointerCapture: () => true,
    })
    // In the 400–500s Leg, 450–460s lies wholly inside the canonical gap.
    for (const [type, clientX] of [['pointerdown', 50], ['pointermove', 60], ['pointerup', 60]] as const) {
      const event = new Event(type, { bubbles: true })
      Object.assign(event, { isPrimary: true, pointerType: 'touch', button: 0, pointerId: 1, clientX })
      await act(async () => timeline.dispatchEvent(event))
    }
    expect(raceValue()).toBe('custom')
    expect(container.querySelectorAll('[data-wind-segment]')).toHaveLength(0)
    expect(windowTimes()).toEqual(['10:07:30', '10:07:40'])
    await choose('Analysis window shortcut', 'R1 - Leg 1')
    expect(windowTimes()).toEqual(['10:06:40', '10:08:20'])
    expect(container.querySelector('[data-estimated-leg="1"] button')!.getAttribute('aria-pressed')).toBe('true')
  })

  it('omits the selector without shortcut evidence, while Reset remains available', async () => {
    vi.mocked(api.getSessionRaceTimerEventsForAccess).mockResolvedValue({ activities: [] })
    await mountViewer()
    expect(shortcuts()).toBeNull()
    expect(container.querySelector('.analysis-window__reset')).not.toBeNull()
  })

  it('shows Custom after brushing an explicit Start, retaining its compatible gun context', async () => {
    await mountViewer()
    await choose('Analysis window shortcut', 'S1')
    const timeline = container.querySelector<HTMLDivElement>('.analysis-window__timeline')!
    Object.assign(timeline, {
      getBoundingClientRect: () => ({ left: 0, right: 420 }),
      setPointerCapture: vi.fn(), hasPointerCapture: () => true,
    })
    for (const [type, clientX] of [['pointerdown', 100], ['pointermove', 200], ['pointerup', 200]] as const) {
      const event = new Event(type, { bubbles: true })
      Object.assign(event, { isPrimary: true, pointerType: 'touch', button: 0, pointerId: 1, clientX })
      await act(async () => timeline.dispatchEvent(event))
    }
    expect(raceValue()).toBe('custom')
    expect(windowTimes()).toEqual(['10:03:20', '10:05:00'])
    expect(container.querySelector('.analysis-window__relative-scale')).not.toBeNull()
    expect(closedPanels()).toBe(true)
    await click('.analysis-window__reset')
    expect(raceValue()).toBe('all')
    expect(container.querySelector('.analysis-window__relative-scale')).toBeNull()
  })

  it('invalidates a frozen Fleet snapshot when header navigation commits a new window', async () => {
    await mountViewer()
    await choose('Analysis window shortcut', 'S1')
    await click('#analysis-fleet-button')
    const panel = () => container.querySelector('#analysis-fleet-panel')!
    expect(panel().querySelector('[data-fleet-snapshot]')!.getAttribute('data-fleet-snapshot')).toBe('live')
    expect(panel().textContent).toContain('10:01:40–10:08:40 UTC')
    await click('.analysis-window__play-button')
    expect(panel().querySelector('[data-fleet-snapshot]')!.getAttribute('data-fleet-snapshot')).toBe('frozen')
    await choose('Analysis window shortcut', 'R2')
    expect(playButton().getAttribute('aria-pressed')).toBe('false')
    expect(panel().querySelector('[data-fleet-snapshot]')!.getAttribute('data-fleet-snapshot')).toBe('live')
    expect(panel().textContent).toContain('10:08:20–10:14:40 UTC')
    expect(panel().textContent).not.toContain('10:01:40–10:08:40 UTC')
    await choose('Analysis window shortcut', 'all')
    expect(panel().querySelector('[data-fleet-snapshot]')).toBeNull()
    expect(panel().textContent).toContain('Select an Analysis Window')
  })
})

describe('Race selection positions the replay at the race Start (#239)', () => {
  it('adds only contextual SOG after Fleet activation and reconciles Comparison without moving replay', async () => {
    vi.mocked(api.getActivityTrackForAccess).mockImplementation(async (_access, activityId) => ({
      activity_id: activityId,
      samples: Array.from({ length: 901 }, (_, second) => ({
        utc: new Date(at(second)).toISOString(), lat: 0, lon: longitude(second),
        dist: 0, sog: activityId === 'c' ? 12 : 5, cog: 90, hdg: 90, heel: null, trim: null,
      })),
    }))
    await mountViewer('original', { ...session, activities: [
      ...session.activities, { ...session.activities[0], id: 'c', sailor: { name: 'C', display_label: 'c@' } },
    ] })
    await choose('Compare', 'b')
    expect(container.querySelector('.analysis-window__fleet-toggle')).toBeNull()
    await act(async () => container.querySelector<HTMLButtonElement>('[data-start-analysis-row="S1"]')!.click())
    const playback = map.playbackTime
    map.easeTo.mockClear()
    const toggle = container.querySelector<HTMLButtonElement>('.analysis-window__fleet-toggle')!
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
    expect(container.querySelector('[data-fleet-sog-activity]')).toBeNull()
    const fetches = vi.mocked(api.getActivityTrackForAccess).mock.calls.length
    await act(async () => toggle.click())
    expect(container.querySelector('[data-fleet-sog-activity="c"]')).not.toBeNull()
    expect(container.querySelectorAll('[data-fleet-sog-activity]')).toHaveLength(1)
    expect(map.playbackTime).toBe(playback)
    expect(map.easeTo).not.toHaveBeenCalled()
    expect(vi.mocked(api.getActivityTrackForAccess).mock.calls.length).toBe(fetches)
    await choose('Compare', 'c')
    expect(container.querySelector('[data-fleet-sog-activity="b"]')).not.toBeNull()
    expect(container.querySelector('[data-fleet-sog-activity="c"]')).toBeNull()
    expect(container.querySelectorAll('.analysis-window__relative-tick')).toHaveLength(14)
    await act(async () => container.querySelector<HTMLButtonElement>('.analysis-window__reset')!.click())
    expect(container.querySelector('.analysis-window__fleet-toggle')).toBeNull()
    expect(container.querySelector('[data-fleet-sog-activity]')).toBeNull()
  })

  it('shares explicit Start graduation across Track Analysis metrics, panel changes and Reset', async () => {
    await mountViewer()
    const metric = async (label: string) => {
      await act(async () => container.querySelector<HTMLButtonElement>(`.metric-options button[title="${label} time-series metric"]`)!.click())
    }
    await metric('SOG')
    expect(container.querySelector('.start-signal-axis')).toBeNull()
    await act(async () => container.querySelector<HTMLButtonElement>('[data-start-analysis-row="S1"]')!.click())
    expect(container.querySelectorAll('[data-start-signal-tick]')).toHaveLength(14)
    expect(container.querySelector('[data-start-signal-tick="Gun"]')!.getAttribute('style')).toContain('71.428')
    const playback = map.playbackTime
    await metric('COG')
    expect(container.querySelectorAll('[data-start-signal-tick]')).toHaveLength(14)
    await act(async () => container.querySelector<HTMLButtonElement>('#analysis-maneuvers-button')!.click())
    expect(container.querySelector('.start-signal-axis')).not.toBeNull()
    expect(map.playbackTime).toBe(playback)
    await act(async () => container.querySelector<HTMLButtonElement>('.analysis-window__reset')!.click())
    expect(container.querySelector('.start-signal-axis')).toBeNull()
  })

  it.each(['original', 'temporary'] as const)('focuses S1 then S2 directly from Start summary with %s access', async (accessKind) => {
    await mountViewer(accessKind)
    expect(container.querySelector('.analysis-window__start-time')!.textContent).toBe('10:00:00')
    expect(container.querySelectorAll('[data-start-analysis-row]')).toHaveLength(2)
    map.easeTo.mockClear()
    await act(async () => container.querySelector<HTMLButtonElement>('[data-start-analysis-row="S1"]')!.click())
    expect(container.querySelector('.analysis-window__start-time')!.textContent).toBe('10:01:40')
    expect(container.querySelector('.analysis-window__end-time')!.textContent).toBe('10:08:40')
    expect(container.querySelectorAll('.analysis-window__relative-tick')).toHaveLength(14)
    expect(container.querySelector('.analysis-window__relative-tick--gun')!.getAttribute('style')).toContain('71.428')
    expect(map.playbackTime).toBe(at(GUN_1))
    expect(focusedLongitudes()).toEqual([longitude(GUN_1)])
    await act(async () => container.querySelector<HTMLButtonElement>('[data-start-analysis-row="S2"]')!.click())
    expect(container.querySelector('.analysis-window__start-time')!.textContent).toBe('10:08:20')
    expect(container.querySelector('.analysis-window__end-time')!.textContent).toBe('10:15:00')
    expect(container.querySelectorAll('.analysis-window__relative-tick')).toHaveLength(13) // clipped at +100s
    expect(container.querySelector('.analysis-window__relative-tick--gun')!.getAttribute('style')).toContain('75%')
    expect(map.playbackTime).toBe(at(GUN_2))
    expect(focusedLongitudes()).toEqual([longitude(GUN_1), longitude(GUN_2)])
    expect(container.querySelector('[data-start-analysis-row="S2"]')!.getAttribute('aria-pressed')).toBe('true')
  })

  it('keeps the relative scale across panel navigation and removes it on Reset', async () => {
    await mountViewer()
    expect(container.querySelector('.analysis-window__relative-scale')).toBeNull()
    await act(async () => container.querySelector<HTMLButtonElement>('[data-start-analysis-row="S1"]')!.click())
    const scale = container.querySelector('.analysis-window__relative-scale')
    expect(scale).not.toBeNull()
    const window = container.querySelector('.analysis-window__start-time')!.textContent
    const playback = map.playbackTime
    await act(async () => container.querySelector<HTMLButtonElement>('#analysis-maneuvers-button')!.click())
    expect(container.querySelector('.analysis-window__relative-scale')).toBe(scale)
    expect(container.querySelector('.analysis-window__start-time')!.textContent).toBe(window)
    expect(map.playbackTime).toBe(playback)
    await act(async () => container.querySelector<HTMLButtonElement>('.analysis-window__reset')!.click())
    expect(container.querySelector('.analysis-window__relative-scale')).toBeNull()
  })

  it('does not show relative marks for passive single-gun selection', async () => {
    await mountViewer()
    await choose('Analysis window shortcut', 'R1')
    expect(container.querySelector('[data-start-analysis-row="S1"]')!.getAttribute('aria-pressed')).toBe('true')
    expect(container.querySelector('.analysis-window__relative-scale')).toBeNull()
  })

  it('keeps the original gun in the summary while a clipped Start seeks to available time', async () => {
    recorded.b = (second) => second >= GUN_1 + 20
    await mountViewer()
    await choose('Compare', 'b')
    expect(container.querySelector('[data-start-analysis-row="S1"]')!.textContent).toBe('S1 · 10:06:40 UTC')
    await act(async () => container.querySelector<HTMLButtonElement>('[data-start-analysis-row="S1"]')!.click())
    expect(container.querySelector('.analysis-window__start-time')!.textContent).toBe('10:07:00')
    expect(container.querySelectorAll('.analysis-window__relative-tick')).toHaveLength(4)
    expect(map.playbackTime).toBe(at(GUN_1 + 20))
    expect(focusedLongitudes().at(-1)).toBe(longitude(GUN_1 + 20))
  })

  it('retains a compatible explicit Start after P/C range reconciliation', async () => {
    recorded.b = (second) => second >= GUN_1 + 110
    await mountViewer()
    await act(async () => container.querySelector<HTMLButtonElement>('[data-start-analysis-row="S1"]')!.click())
    await choose('Compare', 'b')
    expect(container.querySelector('.analysis-window__start-time')!.textContent).toBe('10:08:30')
    expect(container.querySelector('.analysis-window__end-time')!.textContent).toBe('10:08:40')
    expect(container.querySelector('[data-start-analysis-row="S1"]')!.getAttribute('aria-pressed')).toBe('true')
  })

  it.each(['My track', 'Compare'] as const)('revalidates an explicit Start after a compatible %s track loads', async (selector) => {
    recorded.b = (second) => second >= GUN_1 + 110
    const fetchTrack = vi.mocked(api.getActivityTrackForAccess).getMockImplementation()!
    let resolveTrack!: (value: Awaited<ReturnType<typeof fetchTrack>>) => void
    vi.mocked(api.getActivityTrackForAccess).mockImplementation((access, id) => id === 'b'
      ? new Promise((resolve) => { resolveTrack = resolve }) : fetchTrack(access, id))
    await mountViewer()
    await act(async () => container.querySelector<HTMLButtonElement>('[data-start-analysis-row="S1"]')!.click())
    await choose(selector, 'b')
    expect(container.querySelector('.analysis-window__start-time')!.textContent).toBe('10:01:40')
    await act(async () => resolveTrack(await fetchTrack({ kind: 'original', token: 'test' }, 'b')))
    expect(container.querySelector('.analysis-window__start-time')!.textContent).toBe('10:08:30')
    expect(container.querySelector('.analysis-window__end-time')!.textContent).toBe('10:08:40')
    expect(container.querySelector('[data-start-analysis-row="S1"]')!.getAttribute('aria-pressed')).toBe('true')
  })

  it.each(['My track', 'Compare'] as const)('clears an explicit Start after an incompatible %s track loads', async (selector) => {
    recorded.b = (second) => second >= GUN_1 + 121
    const fetchTrack = vi.mocked(api.getActivityTrackForAccess).getMockImplementation()!
    let resolveTrack!: (value: Awaited<ReturnType<typeof fetchTrack>>) => void
    vi.mocked(api.getActivityTrackForAccess).mockImplementation((access, id) => id === 'b'
      ? new Promise((resolve) => { resolveTrack = resolve }) : fetchTrack(access, id))
    await mountViewer()
    await act(async () => container.querySelector<HTMLButtonElement>('[data-start-analysis-row="S1"]')!.click())
    await choose(selector, 'b')
    await act(async () => resolveTrack(await fetchTrack({ kind: 'original', token: 'test' }, 'b')))
    expect(container.querySelector('[data-start-analysis-row="S1"]')).toBeNull()
    expect(container.querySelector('[data-start-analysis-detail="S1"]')).toBeNull()
  })

  it.each(['original', 'temporary'] as const)('seeks to the Start, focuses the Primary boat and keeps Rn, stopped, with %s access', async (accessKind) => {
    await mountViewer(accessKind)
    expect(container.querySelectorAll('[data-start-analysis-row]')).toHaveLength(2)
    expect(container.querySelector('[data-start-analysis-detail]')).toBeNull()
    await act(async () => playButton().click())
    expect(playButton().getAttribute('aria-pressed')).toBe('true')
    map.easeTo.mockClear()

    await choose('Analysis window shortcut', 'R1')
    expect(container.querySelectorAll('[data-start-analysis-row]')).toHaveLength(2)
    expect(container.querySelector('[data-start-analysis-row="S1"]')!.getAttribute('aria-pressed')).toBe('true')
    expect(container.querySelector('[data-start-selected-header]')).not.toBeNull()
    expect(container.querySelector('[data-start-selected-header]')!.textContent).toContain('S1 10:06:40 UTC')
    expect(map.playbackTime).toBe(at(GUN_1))
    expect(raceValue()).toBe('R1')
    expect(playButton().getAttribute('aria-pressed')).toBe('false')
    expect(focusedLongitudes()).toEqual([longitude(GUN_1)])

    // The second race window starts after the current playback time: the seek must be
    // clamped against the newly committed window, not the previous one.
    await choose('Analysis window shortcut', 'R2')
    expect(map.playbackTime).toBe(at(GUN_2))
    expect(raceValue()).toBe('R2')
    expect(focusedLongitudes()).toEqual([longitude(GUN_1), longitude(GUN_2)])
    expect(container.querySelector<HTMLSelectElement>('select[aria-label="My track"]')!.value).toBe('a')
    expect(container.querySelector<HTMLSelectElement>('select[aria-label="Compare"]')!.value).toBe('')
  })

  it.each([
    ['preserves the window', (_second: number) => true, 'R4'],
    ['reconciles both race and window to the same bounds', (second: number) => second >= 1400, 'R4'],
    ['reconciles the window outside the race', (second: number) => second <= 1250, 'all'],
  ])('keeps R4 through Primary loading and %s', async (_description, includesSecond, expected) => {
    recorded.b = includesSecond
    vi.mocked(api.getSessionRaceTimerEventsForAccess).mockResolvedValue({ activities: ['a', 'b'].map((id) => ({
      activity_id: id,
      race_timer_events: [400, 800, 1200, 1600].flatMap((gun) => ([
        { timestamp: new Date(at(gun)).toISOString(), event_type: 3 as const },
        { timestamp: new Date(at(gun + 80)).toISOString(), event_type: 4 as const },
      ])),
      line_positions: [],
    })) })
    const makeTrack = (id: 'a' | 'b') => ({
      activity_id: id,
      samples: Array.from({ length: 1801 }, (_, second) => second)
        .filter(recorded[id])
        .map((second) => ({
          utc: new Date(at(second)).toISOString(), lat: 0, lon: longitude(second),
          dist: 0, sog: 5, cog: 90, hdg: 90, heel: null, trim: null,
        })),
    })
    const pending: ((track: ReturnType<typeof makeTrack>) => void)[] = []
    vi.mocked(api.getActivityTrackForAccess).mockImplementation((_access, id) => id === 'b'
      ? new Promise((resolve) => pending.push(resolve))
      : Promise.resolve(makeTrack('a')))

    await mountViewer()
    await choose('Analysis window shortcut', 'R4')
    expect(raceValue()).toBe('R4')
    await choose('My track', 'b')
    expect(raceValue()).toBe('R4')
    await act(async () => pending.forEach((resolve) => resolve(makeTrack('b'))))
    expect(raceValue()).toBe(expected)
  })

  it('seeks to the first instant of the clamped window when the available range starts after the Start (D2)', async () => {
    recorded.b = (second) => second >= GUN_1 + 20
    await mountViewer()
    await choose('Compare', 'b')
    // Leave the playback time later than R1 first, so keeping it inside would not pass.
    await choose('Analysis window shortcut', 'R2')
    map.easeTo.mockClear()

    await choose('Analysis window shortcut', 'R1')
    expect(map.playbackTime).toBe(at(GUN_1 + 20))
    expect(raceValue()).toBe('R1')
    expect(focusedLongitudes()).toEqual([longitude(GUN_1 + 20)])
  })

  it('seeks but skips map focus when the Primary position is unavailable at the Start (D1)', async () => {
    recorded.a = (second) => second < 350 || second > 450
    await mountViewer()
    map.easeTo.mockClear()

    await choose('Analysis window shortcut', 'R1')
    expect(map.playbackTime).toBe(at(GUN_1))
    expect(raceValue()).toBe('R1')
    expect(map.easeTo).not.toHaveBeenCalled()
  })

  it('leaves All unchanged: full range, playback time kept, no map focus', async () => {
    await mountViewer()
    await choose('Analysis window shortcut', 'R1')
    map.easeTo.mockClear()

    await choose('Analysis window shortcut', 'all')
    expect(raceValue()).toBe('all')
    expect(map.playbackTime).toBe(at(GUN_1))
    expect(map.easeTo).not.toHaveBeenCalled()
  })
})
