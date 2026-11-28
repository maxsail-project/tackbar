// @vitest-environment jsdom
// Plain taps on the SOG timeline and their D3 precedence (#247).
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DisplayManeuver } from '../utils/maneuverEvents'
import type { InferredSessionStart } from '../utils/sessionStarts'
import AnalysisWindow, {
  ANALYSIS_WINDOW_TAP_ZONE_PX,
  resolveAnalysisWindowTapTarget,
} from './AnalysisWindow'

const origin = Date.UTC(2031, 0, 1, 10)
const at = (seconds: number) => origin + seconds * 1_000
const range = { start: at(0), end: at(100) }
// 200 px for 100 s: 2 px per second.
const bounds = { left: 0, right: 200 }

const start = (label: string, seconds: number): InferredSessionStart => (
  { label, time: at(seconds), activityIds: ['a'] }
)
const maneuver = (seconds: number, activityRole: 'primary' | 'comparison' = 'primary'): DisplayManeuver => {
  const timestamp = new Date(at(seconds)).toISOString()
  return {
    activityRole,
    centerTimeMs: at(seconds),
    maneuver: { start_time: timestamp, center_time: timestamp, end_time: timestamp } as never,
  }
}

const resolve = (clientX: number, starts: InferredSessionStart[], maneuvers: DisplayManeuver[]) => (
  resolveAnalysisWindowTapTarget(range, clientX, bounds, starts, maneuvers)
)

describe('timeline tap target (#247 D3)', () => {
  it('prefers a Start over a nearer maneuver in the same zone', () => {
    expect(resolve(100, [start('S1', 55)], [maneuver(50)]))
      .toEqual({ kind: 'start', start: start('S1', 55) })
  })

  it('selects a maneuver when no Start is in the zone', () => {
    expect(resolve(104, [start('S1', 10)], [maneuver(50)]))
      .toEqual({ kind: 'maneuver', event: maneuver(50) })
  })

  it('selects the nearest of several candidates of the same kind', () => {
    expect(resolve(106, [start('S1', 49), start('S2', 54)], []))
      .toEqual({ kind: 'start', start: start('S2', 54) })
    expect(resolve(100, [], [maneuver(46), maneuver(52), maneuver(55)]))
      .toEqual({ kind: 'maneuver', event: maneuver(52) })
  })

  it('selects the earlier of two equidistant candidates, whatever their order', () => {
    // 0.1 s steps give pixel distances that differ only by floating-point noise.
    const starts = [start('S1', 49.9), start('S2', 50.1)]
    const maneuvers = [maneuver(47), maneuver(53)]
    for (const ordered of [starts, [...starts].reverse()]) {
      expect(resolve(100, ordered, [])).toEqual({ kind: 'start', start: starts[0] })
    }
    for (const ordered of [maneuvers, [...maneuvers].reverse()]) {
      expect(resolve(100, [], ordered)).toEqual({ kind: 'maneuver', event: maneuvers[0] })
    }
  })

  it('selects the Primary of two maneuvers at the same time, whatever their order', () => {
    const both = [maneuver(50, 'comparison'), maneuver(50, 'primary')]
    for (const ordered of [both, [...both].reverse()]) {
      expect(resolve(100, [], ordered)).toEqual({ kind: 'maneuver', event: maneuver(50, 'primary') })
    }
  })

  it('includes the zone boundary and excludes anything beyond it', () => {
    expect(ANALYSIS_WINDOW_TAP_ZONE_PX).toBe(12)
    for (const clientX of [88, 112]) {
      expect(resolve(clientX, [start('S1', 50)], [])?.kind).toBe('start')
      expect(resolve(clientX, [], [maneuver(50)])?.kind).toBe('maneuver')
    }
    for (const clientX of [87.9, 112.1]) {
      expect(resolve(clientX, [start('S1', 50)], [maneuver(50)])?.kind).toBe('time')
    }
  })

  it('converts a tap outside every zone to UTC and clamps it to the window', () => {
    expect(resolve(40, [start('S1', 50)], [maneuver(80)])).toEqual({ kind: 'time', time: at(20) })
    expect(resolve(-30, [], [])).toEqual({ kind: 'time', time: at(0) })
    expect(resolve(260, [], [])).toEqual({ kind: 'time', time: at(100) })
    expect(resolveAnalysisWindowTapTarget(range, 40, { left: 10, right: 210 }, [], []))
      .toEqual({ kind: 'time', time: at(15) })
  })
})

describe('Analysis Window timeline tap gesture (#247)', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
    container = document.body.appendChild(document.createElement('div'))
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
  })

  async function renderWindow() {
    const handlers = {
      onStart: vi.fn(), onManeuver: vi.fn(), onTap: vi.fn(), onRangeChange: vi.fn(),
    }
    await act(async () => root.render(<AnalysisWindow
      availableRange={{ start: at(-100), end: at(200) }}
      analysisWindow={range}
      primarySamples={[]}
      // The items outside the window must never attract a tap at an edge.
      maneuvers={[maneuver(80), maneuver(-1)]}
      sessionStarts={[start('S1', 50), start('S2', 101)]}
      onRangeChange={handlers.onRangeChange}
      onManeuverSelect={handlers.onManeuver}
      onSessionStartSelect={handlers.onStart}
      onTimelineTap={handlers.onTap}
    />))
    const timeline = container.querySelector<HTMLDivElement>('.analysis-window__timeline')!
    const captured = new Set<number>()
    Object.assign(timeline, {
      getBoundingClientRect: () => bounds,
      setPointerCapture: (id: number) => captured.add(id),
      hasPointerCapture: (id: number) => captured.has(id),
    })
    return { timeline, ...handlers }
  }

  async function pointer(target: Element, type: string, clientX: number, overrides: object = {}) {
    const event = new Event(type, { bubbles: true })
    Object.assign(event, {
      isPrimary: true, pointerType: 'mouse', button: 0, pointerId: 1, clientX, ...overrides,
    })
    await act(async () => { target.dispatchEvent(event) })
  }

  async function gesture(target: Element, path: number[], overrides: object = {}) {
    await pointer(target, 'pointerdown', path[0], overrides)
    for (const clientX of path.slice(1, -1)) await pointer(target, 'pointermove', clientX, overrides)
    await pointer(target, 'pointerup', path[path.length - 1], overrides)
  }

  it.each(['mouse', 'touch', 'pen'])('reports the tapped time for a %s tap', async (pointerType) => {
    const { timeline, onTap, onStart, onManeuver, onRangeChange } = await renderWindow()
    await gesture(timeline, [40, 40], { pointerType })
    expect(onTap).toHaveBeenCalledExactlyOnceWith(at(20))
    expect(onStart).not.toHaveBeenCalled()
    expect(onManeuver).not.toHaveBeenCalled()
    expect(onRangeChange).not.toHaveBeenCalled()
  })

  it('calls the Start and maneuver handlers for taps within their zones', async () => {
    const { timeline, onTap, onStart, onManeuver } = await renderWindow()
    await gesture(timeline, [110, 110])
    expect(onStart).toHaveBeenCalledExactlyOnceWith(start('S1', 50))
    expect(onManeuver).not.toHaveBeenCalled()
    await gesture(timeline, [150, 150])
    expect(onManeuver).toHaveBeenCalledExactlyOnceWith(maneuver(80))
    expect(onStart).toHaveBeenCalledOnce()
    expect(onTap).not.toHaveBeenCalled()
  })

  it('ignores Starts and maneuvers outside the window', async () => {
    const { timeline, onTap, onStart, onManeuver } = await renderWindow()
    await gesture(timeline, [2, 2])
    await gesture(timeline, [198, 198])
    expect(onTap.mock.calls).toEqual([[at(1)], [at(99)]])
    expect(onStart).not.toHaveBeenCalled()
    expect(onManeuver).not.toHaveBeenCalled()
  })

  it('treats movement below the drag threshold as a tap and at it as a drag', async () => {
    const { timeline, onTap, onRangeChange } = await renderWindow()
    await gesture(timeline, [35, 40])
    expect(onTap).toHaveBeenCalledExactlyOnceWith(at(20))
    expect(onRangeChange).not.toHaveBeenCalled()

    await gesture(timeline, [34, 40])
    expect(onRangeChange).toHaveBeenCalledExactlyOnceWith({ start: at(17), end: at(20) })
    expect(onTap).toHaveBeenCalledOnce()
  })

  it('does nothing for a drag that returns near its start', async () => {
    const { timeline, onTap, onStart, onManeuver, onRangeChange } = await renderWindow()
    await gesture(timeline, [40, 90, 41])
    expect(onTap).not.toHaveBeenCalled()
    expect(onStart).not.toHaveBeenCalled()
    expect(onManeuver).not.toHaveBeenCalled()
    expect(onRangeChange).not.toHaveBeenCalled()
  })

  it('does nothing for cancelled, non-primary-button or non-primary pointers', async () => {
    const { timeline, onTap, onStart, onManeuver, onRangeChange } = await renderWindow()
    await pointer(timeline, 'pointerdown', 40, { pointerType: 'touch' })
    await pointer(timeline, 'pointercancel', 40, { pointerType: 'touch' })
    await pointer(timeline, 'pointerup', 40, { pointerType: 'touch' })
    await gesture(timeline, [40, 40], { button: 2 })
    await gesture(timeline, [40, 40], { pointerType: 'pen', button: 2 })
    await gesture(timeline, [40, 40], { isPrimary: false })
    expect(onTap).not.toHaveBeenCalled()
    expect(onStart).not.toHaveBeenCalled()
    expect(onManeuver).not.toHaveBeenCalled()
    expect(onRangeChange).not.toHaveBeenCalled()
  })

  it.each([
    ['maneuver marker', '.analysis-window__maneuver-marker', 160],
    ['Start control', '.analysis-window__session-start-control--top', 100],
  ])('leaves a tap on a %s to that control, without double firing', async (_name, selector, clientX) => {
    const { onTap, onStart, onManeuver } = await renderWindow()
    const control = container.querySelector<HTMLButtonElement>(selector)!
    await gesture(control, [clientX, clientX])
    expect(onStart).not.toHaveBeenCalled()
    expect(onManeuver).not.toHaveBeenCalled()
    await act(async () => control.click())
    expect(onStart.mock.calls.length + onManeuver.mock.calls.length).toBe(1)
    expect(onTap).not.toHaveBeenCalled()
  })
})
