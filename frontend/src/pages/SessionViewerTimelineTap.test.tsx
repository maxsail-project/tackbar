// @vitest-environment jsdom
// A plain SOG timeline tap seeks and focuses the Primary boat (#247), through the real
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
  props: null as null | ComponentProps<typeof TrackMapComponent>,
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
      map.props = props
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
// The timeline is stubbed 900 px wide: 1 px per second over the full range.
const WIDTH = 900
const GUN = 400
const MANEUVER = 600

/** Recorded seconds of the Primary, 1 Hz. */
let recorded: (second: number) => boolean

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
  recorded = () => true
  map.easeTo.mockClear()
  map.props = null
  vi.mocked(api.getActivityTrackForAccess).mockImplementation(async (_access, activityId) => ({
    activity_id: activityId,
    samples: Array.from({ length: 901 }, (_, second) => second)
      .filter((second) => activityId !== 'a' || recorded(second))
      .map((second) => ({
        utc: new Date(at(second)).toISOString(), lat: 0, lon: longitude(second),
        dist: 0, sog: 5, cog: 90, hdg: 90, heel: null, trim: null,
      })),
  }))
  vi.mocked(api.getActivityManeuversForAccess).mockImplementation(async (_access, activityId) => ({
    activity_id: activityId, status: 'available', detector_mode: 'HIGH', signal_basis: ['hdg'],
    maneuvers: [{
      start_time: new Date(at(MANEUVER - 5)).toISOString(),
      center_time: new Date(at(MANEUVER)).toISOString(),
      end_time: new Date(at(MANEUVER + 5)).toISOString(),
      heading_change_deg: 90, course_change_deg: null,
      peak_turn_rate_deg_s: null, peak_turn_rate_time: null, duration_s: 10,
    }],
  }))
  vi.mocked(api.getSessionCoursesForAccess).mockResolvedValue({ courses: [] })
  vi.mocked(api.getSessionRaceTimerEventsForAccess).mockResolvedValue({ activities: ['a', 'b'].map((id) => ({
    activity_id: id,
    race_timer_events: ([[GUN, 3], [800, 4]] as const)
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

async function mountViewer() {
  await act(async () => root.render(
    <SessionViewer access={{ kind: 'original', token: 'test' }} session={session} />,
  ))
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

/** A pointer gesture on the timeline itself, from the first to the last x position. */
async function gesture(fromX: number, toX = fromX) {
  const timeline = container.querySelector<HTMLDivElement>('.analysis-window__timeline')!
  const captured = new Set<number>()
  Object.assign(timeline, {
    getBoundingClientRect: () => ({ left: 0, right: WIDTH, width: WIDTH }),
    setPointerCapture: (id: number) => captured.add(id),
    hasPointerCapture: (id: number) => captured.has(id),
  })
  for (const [type, clientX] of [['pointerdown', fromX], ['pointerup', toX]] as const) {
    const event = new Event(type, { bubbles: true })
    Object.assign(event, { isPrimary: true, pointerType: 'touch', button: 0, pointerId: 1, clientX })
    await act(async () => { timeline.dispatchEvent(event) })
  }
}

const raceValue = () => container.querySelector<HTMLSelectElement>('select[aria-label="Analysis window shortcut"]')!.value
const playButton = () => container.querySelector<HTMLButtonElement>('.analysis-window__play-button')!
const windowSummary = () => container.querySelector('.analysis-window__summary-row')!.textContent
const selectedRecords = () => container.querySelector('.selected-maneuvers')!.textContent
const focusedLongitudes = () => map.easeTo.mock.calls.map(([options]) => options.center[0])

describe('SOG timeline tap on the Viewer (#247)', () => {
  it('stops replay, seeks and focuses the Primary boat, again on a repeated tap', async () => {
    await mountViewer()
    await act(async () => playButton().click())
    expect(playButton().getAttribute('aria-pressed')).toBe('true')
    map.easeTo.mockClear()

    await gesture(200)
    expect(map.props!.playbackTime).toBe(at(200))
    expect(playButton().getAttribute('aria-pressed')).toBe('false')
    expect(focusedLongitudes()).toEqual([longitude(200)])

    await gesture(200)
    expect(focusedLongitudes()).toEqual([longitude(200), longitude(200)])
  })

  it('keeps the Analysis Window, Race selection and selected maneuver records', async () => {
    await mountViewer()
    await choose('Analysis window shortcut', 'R1')
    // R1 is [100 s, 800 s]; select its maneuver through the marker first.
    await act(async () => container.querySelector<HTMLButtonElement>('.analysis-window__maneuver-marker')!.click())
    const windowBefore = windowSummary()
    const recordsBefore = selectedRecords()
    expect(recordsBefore).toContain('10:10:00')
    map.easeTo.mockClear()

    await gesture((100 / 700) * WIDTH)
    expect(map.props!.playbackTime).toBeCloseTo(at(200), 0)
    expect(focusedLongitudes()[0]).toBeCloseTo(longitude(200), 8)
    expect(windowSummary()).toBe(windowBefore)
    expect(raceValue()).toBe('R1')
    expect(selectedRecords()).toBe(recordsBefore)
  })

  it('acts as the Start and maneuver markers within their zones', async () => {
    await mountViewer()
    const recordsBefore = selectedRecords()
    map.easeTo.mockClear()

    await gesture(GUN + 10)
    expect(map.props!.playbackTime).toBe(at(GUN))
    expect(selectedRecords()).toBe(recordsBefore)

    await gesture(MANEUVER - 10)
    expect(map.props!.playbackTime).toBe(at(MANEUVER))
    expect(selectedRecords()).toContain('10:10:00')
    expect(focusedLongitudes()).toEqual([longitude(GUN), longitude(MANEUVER)])
  })

  it('leaves a drag to the Analysis Window selection', async () => {
    await mountViewer()
    map.easeTo.mockClear()

    await gesture(100, 300)
    expect(windowSummary()).toContain('10:01:40')
    expect(windowSummary()).toContain('10:05:00')
    expect(map.props!.playbackTime).toBe(at(100))
    expect(map.easeTo).not.toHaveBeenCalled()
  })

  it('seeks into a Primary gap, shows the last recorded sample and does not move the map', async () => {
    recorded = (second) => second < 150 || second > 250
    await mountViewer()
    map.easeTo.mockClear()

    await gesture(200)
    expect(map.props!.playbackTime).toBe(at(200))
    expect(map.props!.primaryBoatPosition).toBeNull()
    expect(map.props!.primaryNoGpsData?.position).toEqual({ lat: 0, lon: longitude(149) })
    expect(map.easeTo).not.toHaveBeenCalled()
  })

  it('seeks without focusing when the Primary has no position in the window', async () => {
    recorded = (second) => second < 150 || second > 250
    await mountViewer()
    // A window entirely inside the gap: no Primary position, and no map.
    await gesture(160, 240)
    map.easeTo.mockClear()

    await gesture(WIDTH / 2)
    expect(map.easeTo).not.toHaveBeenCalled()
    await act(async () => [...container.querySelectorAll('button')]
      .find((button) => button.textContent === 'Reset')!.click())
    expect(map.props!.playbackTime).toBe(at(200))
    expect(map.easeTo).not.toHaveBeenCalled()
  })
})
