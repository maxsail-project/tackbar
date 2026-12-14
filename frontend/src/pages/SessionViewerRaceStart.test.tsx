// @vitest-environment jsdom
// Race selection positions the replay at the race Start (#239), through the real
// page, Analysis Window and map focus wiring; only the MapLibre canvas is replaced.
import { act, type ComponentProps, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '../api/tackbarApi'
import type TrackMapComponent from '../components/TrackMap'
import type { SharedSessionDetail } from '../types/session'
import { SessionViewer } from './SessionViewerPage'

const map = vi.hoisted(() => ({
  easeTo: vi.fn(),
  playbackTime: Number.NaN,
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

async function mountViewer(accessKind: 'original' | 'temporary' = 'original', visibleSession = session) {
  const access = accessKind === 'original'
    ? { kind: 'original' as const, token: 'test' }
    : { kind: 'temporary' as const, token: 'test', expiresAt: new Date(Date.now() + 60_000).toISOString() }
  await act(async () => root.render(<SessionViewer access={access} session={visibleSession} />))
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

const raceValue = () => container.querySelector<HTMLSelectElement>('select[aria-label="Race"]')!.value
const playButton = () => container.querySelector<HTMLButtonElement>('.analysis-window__play-button')!
const focusedLongitudes = () => map.easeTo.mock.calls.map(([options]) => options.center[0])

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
    await choose('Race', 'R1')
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

    await choose('Race', 'R1')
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
    await choose('Race', 'R2')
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
    await choose('Race', 'R4')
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
    await choose('Race', 'R2')
    map.easeTo.mockClear()

    await choose('Race', 'R1')
    expect(map.playbackTime).toBe(at(GUN_1 + 20))
    expect(raceValue()).toBe('R1')
    expect(focusedLongitudes()).toEqual([longitude(GUN_1 + 20)])
  })

  it('seeks but skips map focus when the Primary position is unavailable at the Start (D1)', async () => {
    recorded.a = (second) => second < 350 || second > 450
    await mountViewer()
    map.easeTo.mockClear()

    await choose('Race', 'R1')
    expect(map.playbackTime).toBe(at(GUN_1))
    expect(raceValue()).toBe('R1')
    expect(map.easeTo).not.toHaveBeenCalled()
  })

  it('leaves All unchanged: full range, playback time kept, no map focus', async () => {
    await mountViewer()
    await choose('Race', 'R1')
    map.easeTo.mockClear()

    await choose('Race', 'all')
    expect(raceValue()).toBe('all')
    expect(map.playbackTime).toBe(at(GUN_1))
    expect(map.easeTo).not.toHaveBeenCalled()
  })
})
