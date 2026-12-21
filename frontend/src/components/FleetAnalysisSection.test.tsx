// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import type { SessionActivity } from '../types/session'
import type { ActivityTrack } from '../types/track'
import * as engine from '../utils/fleetAnalysis'
import FleetAnalysisSection from './FleetAnalysisSection'

vi.mock('../utils/fleetAnalysis', async (original) => {
  const actual = await original<typeof import('../utils/fleetAnalysis')>()
  return { ...actual, calculateFleetAnalysis: vi.fn(actual.calculateFleetAnalysis) }
})
const start = Date.UTC(2031, 0, 1)
const activity = (id: string, name: string): SessionActivity => ({ id, device_name: '', start_time: new Date(start).toISOString(), end_time: new Date(start + 300_000).toISOString(), sample_count: 301, sailor: { name, display_label: name }, boat: null })
const samples = Array.from({ length: 301 }, (_, i) => ({ utc: new Date(start + i * 1000).toISOString(), lat: 40 + i / 100000, lon: 2, dist: i === 0 ? 0 : 1, sog: 4, cog: 0, hdg: null, heel: null, trim: null }))
const tracks = new Map<string, ActivityTrack>(['a', 'b'].map((id) => [id, { activity_id: id, samples }]))
const base = { expanded: true, activities: [activity('a', 'Same'), activity('b', 'Same'), activity('c', 'Zulu')], tracks, unavailable: new Map([['c', 'not-found' as const]]), primaryId: 'a', comparisonId: null, primaryStatus: 'ready' as const, comparisonStatus: 'idle' as const, window: { start, end: start + 240_000 }, availableRange: { start, end: start + 300_000 }, playbackTime: start + 120_000, playing: false, effectiveTwd: { degrees: 0, source: 'manual' as const }, twdReference: { status: 'unavailable' as const }, twdPresentation: { bearing: 0, displayDegrees: 0, automaticDegrees: null, manual: true }, onTwdStep: vi.fn(), onTwdReset: vi.fn(), onCompare: vi.fn() }

describe('Fleet panel', () => {
  it('gates calculations and reuses activity results across scope, roles and playback', async () => {
    const container = document.createElement('div')
    const root = createRoot(container)
    const render = async (changes: Partial<typeof base> = {}) => act(async () => root.render(<FleetAnalysisSection {...base} {...changes} />))
    vi.mocked(engine.calculateFleetAnalysis).mockClear()
    await render({ expanded: false })
    expect(engine.calculateFleetAnalysis).not.toHaveBeenCalled()
    await render({ playbackTime: start + 119_000 })
    expect(container.textContent).toContain('Insufficient analysis time')
    expect(engine.calculateFleetAnalysis).not.toHaveBeenCalled()
    await render()
    expect(engine.calculateFleetAnalysis).toHaveBeenCalledTimes(3)
    expect([...container.querySelectorAll('[data-fleet-activity]')].map((row) => row.getAttribute('data-fleet-activity'))).toEqual(['a', 'b', 'c'])
    expect(container.textContent).toContain('Same #1')
    expect(container.textContent).toContain('Same #2')
    expect(container.textContent).toContain('Reference')
    expect(container.querySelector('[data-fleet-activity="c"]')?.textContent).toContain('—')
    await render({ primaryId: 'b' })
    expect(engine.calculateFleetAnalysis).toHaveBeenCalledTimes(3)
    await render({ primaryId: 'b', playing: true, playbackTime: start + 200_000 })
    expect(container.textContent).toContain('Pause replay')
    expect(container.querySelector('table')).toBeNull()
    expect(engine.calculateFleetAnalysis).toHaveBeenCalledTimes(3)
    await render({ primaryId: 'b', playing: false, playbackTime: start + 120_000 })
    expect(engine.calculateFleetAnalysis).toHaveBeenCalledTimes(3)
    await act(async () => (container.querySelector('[aria-label="Fleet analysis interval"] button:first-child') as HTMLButtonElement).click())
    expect(engine.calculateFleetAnalysis).toHaveBeenCalledTimes(6)
    await render({ primaryId: 'b', playbackTime: start + 150_000 })
    expect(engine.calculateFleetAnalysis).toHaveBeenCalledTimes(6)
    await render({ availableRange: base.window })
    expect(container.textContent).toContain('Select an Analysis Window')
    expect(container.querySelector('table')).toBeNull()
    await act(async () => root.unmount())
  })

  it('retains missing entries, supports explicit Compare and preserves the chosen scope', async () => {
    const container = document.createElement('div')
    const root = createRoot(container)
    base.onCompare.mockClear()
    await act(async () => root.render(<FleetAnalysisSection {...base} effectiveTwd={null} unavailable={new Map()} />))
    const missing = container.querySelector('[data-fleet-activity="c"]')!
    expect(missing.textContent).toContain('Loading')
    expect(container.textContent).toContain('Wind reference unavailable')
    expect(container.querySelector('[data-fleet-activity="a"]')!.textContent).toContain('1.9 kt')
    await act(async () => (missing.querySelector('button') as HTMLButtonElement).click())
    expect(base.onCompare).not.toHaveBeenCalled()
    await act(async () => (container.querySelector('.contextual-activity-affordance button') as HTMLButtonElement).click())
    expect(base.onCompare).toHaveBeenCalledWith('c')
    await act(async () => (container.querySelector('[aria-label="Fleet analysis interval"] button:first-child') as HTMLButtonElement).click())
    await act(async () => root.render(<FleetAnalysisSection {...base} expanded={false} />))
    await act(async () => root.render(<FleetAnalysisSection {...base} />))
    expect(container.querySelector('[aria-label="Fleet analysis interval"] button:first-child')!.getAttribute('aria-pressed')).toBe('true')
    await act(async () => root.unmount())
  })

  it('distinguishes partial, loading and error and forwards shared wind controls', async () => {
    const container = document.createElement('div')
    const root = createRoot(container)
    const partialTracks = new Map(tracks)
    partialTracks.set('b', { activity_id: 'b', samples: samples.slice(20) })
    base.onTwdStep.mockClear()
    base.onTwdReset.mockClear()
    await act(async () => root.render(<FleetAnalysisSection {...base} tracks={partialTracks} unavailable={new Map([['c', 'error']])} />))
    expect(container.querySelector('[data-fleet-activity="b"]')!.textContent).toContain('partial')
    expect(container.querySelector('[data-fleet-activity="c"]')!.textContent).toContain('error')
    await act(async () => (container.querySelector('[aria-label="Increase TWD by 5°"]') as HTMLButtonElement).click())
    expect(base.onTwdStep).toHaveBeenCalledWith(5)
    await act(async () => (container.querySelector('[aria-controls="fleet-twd-detail"]') as HTMLButtonElement).click())
    await act(async () => (container.querySelector('[aria-label="Reset TWD to automatic"]') as HTMLButtonElement).click())
    expect(base.onTwdReset).toHaveBeenCalledOnce()
    await act(async () => root.render(<FleetAnalysisSection {...base} coveragePending />))
    expect(container.querySelector('table')).toBeNull()
    expect(container.textContent).toContain('Loading selected Activity tracks')
    await act(async () => root.unmount())
  })
})
