// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TrackSample } from '../types/track'
import type { AnalysisWindowRange } from '../utils/analysisWindow'
import { prepareSogTimelinePoints, reduceSogTimelinePoints } from '../utils/sogTimeline'
import AnalysisWindow from './AnalysisWindow'

vi.mock('../utils/sogTimeline', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../utils/sogTimeline')>()
  return {
    ...actual,
    prepareSogTimelinePoints: vi.fn(actual.prepareSogTimelinePoints),
    reduceSogTimelinePoints: vi.fn(actual.reduceSogTimelinePoints),
  }
})

const gun = Date.UTC(2031, 0, 1, 10, 5)
const fullRange = { start: gun - 300_000, end: gun + 120_000 }
const sample = (secondsFromGun: number, sog: number | null): TrackSample => ({
  utc: new Date(gun + secondsFromGun * 1_000).toISOString(),
  lat: 0, lon: 0, dist: 0, sog, cog: null, hdg: null, heel: null, trim: null,
})
const primary = [sample(-30, 5), sample(-29, 6)]
const comparison = [sample(-25, 4), sample(-24, 4)]
const fleet = [
  { id: 'fleet-a', visibleSamples: [sample(-20, 12), sample(-19, null), sample(-18, 10), sample(0, 8)] },
  { id: 'fleet-missing-sog', visibleSamples: [sample(-15, null), sample(-14, null)] },
]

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
  vi.clearAllMocks()
})

async function render(window: AnalysisWindowRange = fullRange, startGunTime: number | null = gun, playbackTime = gun, fleetContextSelected = startGunTime !== null) {
  await act(async () => root.render(<AnalysisWindow
    availableRange={fullRange} analysisWindow={window}
    primarySamples={primary} comparisonSamples={comparison}
    fleetSogActivities={fleet} startGunTime={startGunTime} fleetContextSelected={fleetContextSelected}
    replay={{ playbackTime, isPlaying: false, speed: 1, onTogglePlayback: vi.fn(), onSpeedChange: vi.fn() }}
    onRangeChange={vi.fn()} />))
}

function path(selector: string) {
  return container.querySelector<SVGPathElement>(selector)?.getAttribute('d') ?? ''
}

describe('optional Analysis Window Fleet SOG', () => {
  it('is off by default, shares one time and SOG scale, and restores P/C-only scale when off', async () => {
    await render()
    const toggle = container.querySelector<HTMLButtonElement>('.analysis-window__fleet-toggle')!
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
    expect(container.querySelector('[data-fleet-sog-activity]')).toBeNull()
    const primaryBefore = path('.analysis-window__sog-line')
    expect(primaryBefore).toContain('M642.86,42.33')
    await act(async () => toggle.click())
    expect(toggle.getAttribute('aria-pressed')).toBe('true')
    expect(container.querySelectorAll('[data-fleet-sog-activity]')).toHaveLength(1)
    expect(path('[data-fleet-sog-activity="fleet-a"]')).toContain('M666.67,32.00')
    expect(path('.analysis-window__sog-line')).toContain('M642.86,68.17')
    expect(container.querySelectorAll('.analysis-window__relative-tick')).toHaveLength(14)
    expect(container.querySelector('.analysis-window__playback-cursor')?.getAttribute('style')).toContain('71.428')
    expect(container.querySelector('.analysis-window__fleet-gap-band')).toBeNull()
    await act(async () => toggle.click())
    expect(container.querySelector('[data-fleet-sog-activity]')).toBeNull()
    expect(path('.analysis-window__sog-line')).toBe(primaryBefore)
  })

  it('keeps partial UTC coverage and breaks at null SOG and GPS gaps in a narrowed window', async () => {
    await render()
    await act(async () => container.querySelector<HTMLButtonElement>('.analysis-window__fleet-toggle')!.click())
    const fullPath = path('[data-fleet-sog-activity="fleet-a"]')
    expect(fullPath.match(/M/g)).toHaveLength(3)
    expect(fullPath).not.toContain('M0.00')
    const narrowed = { start: gun - 45_000, end: gun - 15_000 }
    await render(narrowed, gun, gun - 20_000)
    expect(path('[data-fleet-sog-activity="fleet-a"]')).toContain('M833.33,32.00')
    expect(container.querySelectorAll('.analysis-window__relative-tick')).toHaveLength(3)
    expect(container.querySelector('.analysis-window__relative-tick--gun')).toBeNull()
    expect(container.querySelector('.analysis-window__playback-cursor')?.getAttribute('style')).toContain('83.333')
  })

  it('offers no Fleet control for passive Start display and clears the preference on context exit', async () => {
    await render(fullRange, null)
    expect(container.querySelector('.analysis-window__fleet-toggle')).toBeNull()
    await render()
    await act(async () => container.querySelector<HTMLButtonElement>('.analysis-window__fleet-toggle')!.click())
    await render(fullRange, null)
    expect(container.querySelector('[data-fleet-sog-activity]')).toBeNull()
    await render()
    expect(container.querySelector('.analysis-window__fleet-toggle')?.getAttribute('aria-pressed')).toBe('false')
  })

  it('does not prepare or reduce contextual curves again on replay-only renders', async () => {
    await render()
    await act(async () => container.querySelector<HTMLButtonElement>('.analysis-window__fleet-toggle')!.click())
    const prepared = vi.mocked(prepareSogTimelinePoints).mock.calls.length
    const reduced = vi.mocked(reduceSogTimelinePoints).mock.calls.length
    await render(fullRange, gun, gun + 10_000)
    expect(vi.mocked(prepareSogTimelinePoints).mock.calls.length).toBe(prepared)
    expect(vi.mocked(reduceSogTimelinePoints).mock.calls.length).toBe(reduced)
  })

  it('retains the preference through transient selected-Start loading without drawing stale curves', async () => {
    await render()
    await act(async () => container.querySelector<HTMLButtonElement>('.analysis-window__fleet-toggle')!.click())
    await render(fullRange, null, gun, true)
    expect(container.querySelector('.analysis-window__fleet-toggle')).toBeNull()
    expect(container.querySelector('[data-fleet-sog-activity]')).toBeNull()
    await render(fullRange, gun, gun, true)
    expect(container.querySelector('.analysis-window__fleet-toggle')?.getAttribute('aria-pressed')).toBe('true')
    expect(container.querySelector('[data-fleet-sog-activity="fleet-a"]')).not.toBeNull()
  })
})
