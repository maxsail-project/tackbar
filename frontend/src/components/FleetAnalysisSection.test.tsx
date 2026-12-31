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
const scopeButton = (container: HTMLElement, which: 'window' | 'pause') => container.querySelector(`[aria-label="Fleet analysis interval"] button:${which === 'window' ? 'first' : 'last'}-child`) as HTMLButtonElement
const base = { expanded: true, activities: [activity('a', 'Same'), activity('b', 'Same'), activity('c', 'Zulu')], tracks, unavailable: new Map([['c', 'not-found' as const]]), primaryId: 'a', comparisonId: null, primaryStatus: 'ready' as const, comparisonStatus: 'idle' as const, window: { start, end: start + 240_000 }, availableRange: { start, end: start + 300_000 }, playbackTime: start + 120_000, playing: false, effectiveTwd: { degrees: 0, source: 'manual' as const }, twdReference: { status: 'unavailable' as const }, twdPresentation: { bearing: 0, displayDegrees: 0, automaticDegrees: null, manual: true }, onTwdStep: vi.fn(), onTwdReset: vi.fn(), onCompare: vi.fn() }

describe('Fleet panel', () => {
  it('gates calculations and reuses activity results across scope, roles and playback', async () => {
    const container = document.createElement('div')
    const root = createRoot(container)
    const render = async (changes: Partial<typeof base> = {}) => act(async () => root.render(<FleetAnalysisSection {...base} {...changes} />))
    vi.mocked(engine.calculateFleetAnalysis).mockClear()
    await render({ expanded: false })
    expect(engine.calculateFleetAnalysis).not.toHaveBeenCalled()
    await render({ playbackTime: start + 10_000 })
    expect(container.textContent).toContain('00:00:00–00:04:00 UTC')
    expect(engine.calculateFleetAnalysis).toHaveBeenCalledTimes(3)
    await render()
    expect(engine.calculateFleetAnalysis).toHaveBeenCalledTimes(3)
    await render({ playbackTime: start + 119_000 })
    expect(engine.calculateFleetAnalysis).toHaveBeenCalledTimes(3)
    await act(async () => scopeButton(container, 'pause').click())
    expect(container.textContent).toContain('Insufficient analysis time')
    expect(engine.calculateFleetAnalysis).toHaveBeenCalledTimes(3)
    await render()
    expect(engine.calculateFleetAnalysis).toHaveBeenCalledTimes(6)
    expect([...container.querySelectorAll('[data-fleet-activity]')].map((row) => row.getAttribute('data-fleet-activity'))).toEqual(['a', 'b', 'c'])
    expect(container.textContent).toContain('Same #1')
    expect(container.textContent).toContain('Same #2')
    expect(container.textContent).toContain('Reference')
    expect(container.querySelector('[data-fleet-activity="c"]')?.textContent).toContain('—')
    await render({ primaryId: 'b' })
    expect(engine.calculateFleetAnalysis).toHaveBeenCalledTimes(6)
    await render({ primaryId: 'b', playing: true, playbackTime: start + 200_000 })
    expect(container.textContent).toContain('Replay is playing')
    expect(container.querySelector('table')).not.toBeNull()
    expect(engine.calculateFleetAnalysis).toHaveBeenCalledTimes(6)
    await render({ primaryId: 'b', playing: false, playbackTime: start + 120_000 })
    expect(engine.calculateFleetAnalysis).toHaveBeenCalledTimes(6)
    await act(async () => scopeButton(container, 'window').click())
    expect(engine.calculateFleetAnalysis).toHaveBeenCalledTimes(9)
    await render({ primaryId: 'b', playbackTime: start + 150_000 })
    expect(engine.calculateFleetAnalysis).toHaveBeenCalledTimes(9)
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
    expect(container.querySelector('[data-fleet-performance="a"]')!.textContent).toContain('1.9')
    await act(async () => (missing.querySelector('button') as HTMLButtonElement).click())
    expect(base.onCompare).not.toHaveBeenCalled()
    await act(async () => (container.querySelector('.contextual-activity-affordance button') as HTMLButtonElement).click())
    expect(base.onCompare).toHaveBeenCalledWith('c')
    await act(async () => scopeButton(container, 'pause').click())
    await act(async () => root.render(<FleetAnalysisSection {...base} expanded={false} />))
    await act(async () => root.render(<FleetAnalysisSection {...base} />))
    expect(scopeButton(container, 'pause').getAttribute('aria-pressed')).toBe('true')
    expect(scopeButton(container, 'window').getAttribute('aria-pressed')).toBe('false')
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
    expect(container.querySelector('[data-fleet-activity="b"]')!.textContent).toContain('Partial')
    expect(container.querySelector('[data-fleet-activity="c"]')!.textContent).toContain('Error')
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

  type PanelProps = Parameters<typeof FleetAnalysisSection>[0]
  const harness = () => {
    const container = document.createElement('div')
    const root = createRoot(container)
    const render = (changes: Partial<PanelProps> = {}) => act(async () => root.render(<FleetAnalysisSection {...base} {...changes} />))
    const text = () => container.querySelector('[data-fleet-snapshot]')?.textContent ?? null
    return { container, root, render, text }
  }
  const calls = () => vi.mocked(engine.calculateFleetAnalysis).mock.calls.length

  it('keeps one frozen paused snapshot during Play, shared by table, chart and Insights, with no calculation', async () => {
    const { container, root, render, text } = harness()
    await render()
    await act(async () => scopeButton(container, 'pause').click())
    vi.mocked(engine.calculateFleetAnalysis).mockClear()
    const frozen = text()
    expect(frozen).toContain('00:00:00–00:02:00 UTC')
    const before = container.querySelector('table')!.textContent
    const insights = container.querySelector('.fleet-insights')!.textContent
    const n = calls()
    await render({ playing: true, playbackTime: start + 200_000 })
    await render({ playing: true, playbackTime: start + 210_000 })
    expect(calls()).toBe(n)
    expect(container.querySelector('[data-fleet-snapshot]')!.getAttribute('data-fleet-snapshot')).toBe('frozen')
    expect(text()).toContain('00:00:00–00:02:00 UTC')
    expect(text()).not.toContain('00:03:30')
    expect(container.querySelector('table')!.textContent).toBe(before)
    expect(container.querySelector('.fleet-insights')!.textContent).toBe(insights)
    expect(container.querySelectorAll('[data-fleet-chart-row]').length).toBe(3)
    await render({ playbackTime: start + 150_000 })
    expect(calls()).toBe(n + 3)
    expect(text()).toContain('00:00:00–00:02:30 UTC')
    expect(container.querySelector('[data-fleet-snapshot]')!.getAttribute('data-fleet-snapshot')).toBe('live')
    await act(async () => root.unmount())
  })

  it('retains a Window snapshot during Play and never calculates while playing', async () => {
    const { root, render, text } = harness()
    await render()
    expect(text()).toContain('00:00:00–00:04:00 UTC')
    vi.mocked(engine.calculateFleetAnalysis).mockClear()
    await render({ playing: true, playbackTime: start + 10_000 })
    expect(text()).toContain('Snapshot of Window')
    expect(calls()).toBe(0)
    await act(async () => root.unmount())
  })

  it('suppresses the retained snapshot when any dependency changes, and after Reset', async () => {
    const changes: [string, Partial<PanelProps>][] = [
      ['TWD', { effectiveTwd: { degrees: 5, source: 'manual' as const } }],
      ['window start', { window: { start: start + 10_000, end: start + 240_000 } }],
      ['window end', { window: { start, end: start + 250_000 } }],
      ['primary', { primaryId: 'b' }],
      ['comparison', { comparisonId: 'b' }],
      ['track evidence', { tracks: new Map([...tracks, ['c', { activity_id: 'c', samples }]]) }],
      ['track samples', { tracks: new Map([['a', { activity_id: 'a', samples: [...samples] }], ['b', tracks.get('b')!]]) }],
      ['display identity', { activities: [activity('a', 'Renamed'), activity('b', 'Same'), activity('c', 'Zulu')] }],
      ['population', { activities: [activity('a', 'Same'), activity('b', 'Same')] }],
      ['reference status', { primaryStatus: 'loading' as const }],
      ['Reset to full range', { window: { start, end: start + 300_000 } }],
    ]
    for (const [name, change] of changes) {
      const { container, root, render } = harness()
      await render()
      expect(container.querySelector('table'), name).not.toBeNull()
      await render({ playing: true, ...change })
      expect(container.querySelector('table'), name).toBeNull()
      expect(container.textContent, name).toContain('Pause replay')
      await act(async () => root.unmount())
    }
  })

  it('suppresses a snapshot when the scope changes during Play and when no eligible snapshot exists', async () => {
    const { container, root, render } = harness()
    await render({ playing: true })
    expect(container.querySelector('table')).toBeNull()
    await render()
    await render({ playing: true })
    expect(container.querySelector('table')).not.toBeNull()
    await act(async () => scopeButton(container, 'pause').click())
    expect(container.querySelector('table')).toBeNull()
    await render({ playing: false, playbackTime: start + 60_000 })
    expect(container.textContent).toContain('Select at least 2 minutes')
    expect(container.querySelector('table')).toBeNull()
    await act(async () => root.unmount())
  })

  it('handles a cursor at the window start, two boats only and duplicate identities', async () => {
    const { container, root, render } = harness()
    await render({ playbackTime: start, activities: [activity('b', 'Same'), activity('a', 'Same')], unavailable: new Map() })
    await act(async () => scopeButton(container, 'pause').click())
    vi.mocked(engine.calculateFleetAnalysis).mockClear()
    expect(container.textContent).toContain('Insufficient analysis time')
    expect(calls()).toBe(0)
    await render({ activities: [activity('b', 'Same'), activity('a', 'Same')], unavailable: new Map() })
    expect([...container.querySelectorAll('[data-fleet-activity]')].map((r) => r.getAttribute('data-fleet-activity'))).toEqual(['a', 'b'])
    expect(container.querySelector('[data-fleet-activity="a"]')!.textContent).toContain('Same #1')
    expect(container.querySelector('[data-fleet-activity="b"]')!.textContent).toContain('Same #2')
    expect(container.querySelector('.fleet-analysis__notes')).toBeNull()
    await act(async () => root.unmount())
  })

  it('recalculates only the changed Activity when a sample set changes while paused', async () => {
    const { root, render } = harness()
    await render()
    vi.mocked(engine.calculateFleetAnalysis).mockClear()
    await render({ tracks: new Map([['a', { activity_id: 'a', samples: [...samples] }], ['b', tracks.get('b')!]]) })
    expect(calls()).toBe(1)
    await render({ effectiveTwd: { degrees: 10, source: 'manual' as const } })
    expect(calls()).toBe(4)
    await act(async () => root.unmount())
  })

  it('switches charts without recalculation, keeping rows, identities and one common table', async () => {
    const { container, root, render } = harness()
    await render({ comparisonId: 'b' })
    vi.mocked(engine.calculateFleetAnalysis).mockClear()
    const order = () => [...container.querySelectorAll('[data-fleet-chart-row]')].map((r) => r.getAttribute('data-fleet-chart-row'))
    expect(container.querySelector('[data-fleet-chart]')!.getAttribute('data-fleet-chart')).toBe('progress')
    expect(order()).toEqual(['a', 'b', 'c'])
    const group = container.querySelector('[aria-label="Fleet chart"]')!
    for (const [i, kind] of ['progress', 'delta', 'distance', 'sog'].entries()) {
      await act(async () => (group.querySelectorAll('button')[i] as HTMLButtonElement).click())
      expect(container.querySelector('[data-fleet-chart]')!.getAttribute('data-fleet-chart')).toBe(kind)
      expect(order()).toEqual(['a', 'b', 'c'])
      expect(group.querySelectorAll('button')[i].getAttribute('aria-pressed')).toBe('true')
    }
    expect(container.querySelector('[data-fleet-chart-row="a"]')!.getAttribute('data-state')).toBe('bars')
    expect(container.querySelector('[data-fleet-chart-row="c"]')!.textContent).toContain('Track not available')
    expect(container.querySelector('[data-fleet-chart-row="c"] rect')).toBeNull()
    expect(calls()).toBe(0)
    await act(async () => root.unmount())
  })

  it('shows quality by exception with accessible reasons and preserves table semantics', async () => {
    const { container, root, render } = harness()
    const partialTracks = new Map(tracks)
    partialTracks.set('b', { activity_id: 'b', samples: samples.slice(20) })
    await render({ tracks: partialTracks })
    expect(container.querySelector('table')!.textContent!.toLowerCase()).not.toContain('comparable coverage')
    expect(container.querySelector('table')!.textContent).not.toMatch(/comparable$/m)
    expect(container.querySelector('[data-fleet-activity="a"]')!.textContent!.toLowerCase()).not.toContain('comparable')
    expect(container.querySelector('[data-fleet-chart]')!.textContent!.toLowerCase()).not.toContain('comparable')
    const a = container.querySelector('[data-fleet-activity="a"]')!
    expect(a.textContent).not.toContain('Partial')
    expect(a.querySelector('td[data-label="Upwind"] .fleet-analysis__sr-only')).toBeNull()
    const b = container.querySelector('[data-fleet-activity="b"]')!
    expect(b.querySelector('td[data-label="Upwind"] .fleet-analysis__sr-only')!.textContent).toBe('Upwind: Partial: observed part of the interval only')
    expect(container.querySelector('[data-fleet-performance="c"] td[data-label="Avg SOG"] .fleet-analysis__sr-only')!.textContent).toBe('Avg SOG: Track not available')
    expect(container.querySelector('details.fleet-analysis__notes summary')!.textContent).toContain('Data notes')
    const tables = container.querySelectorAll('table')
    expect(tables.length).toBe(2)
    for (const [i, table] of [...tables].entries()) {
      expect(table.getAttribute('role')).toBe('table')
      expect(table.querySelector('caption')).not.toBeNull()
      expect([...table.querySelectorAll('thead th')].every((th) => th.getAttribute('scope') === 'col' && th.getAttribute('role') === 'columnheader')).toBe(true)
      expect([...table.querySelectorAll('tbody th')].every((th) => th.getAttribute('scope') === 'row' && th.getAttribute('role') === 'rowheader')).toBe(true)
      expect(table.querySelectorAll('tbody td[role="cell"]').length).toBe(i === 0 ? 12 : 6)
    }
    await act(async () => root.unmount())
  })

  it('opens on Window, shows persistent selected state and groups Progress apart from Distance sailed', async () => {
    const { container, root, render } = harness()
    await render()
    expect(scopeButton(container, 'window').getAttribute('aria-pressed')).toBe('true')
    expect(scopeButton(container, 'pause').getAttribute('aria-pressed')).toBe('false')
    expect(container.querySelector('[aria-label="Fleet chart"] button')!.getAttribute('aria-pressed')).toBe('true')
    expect(container.querySelectorAll('[aria-label="Fleet chart"] button[aria-pressed="true"]').length).toBe(1)
    expect(container.querySelector('.fleet-analysis__controls button')!.classList.contains('start-analysis-selector__button')).toBe(true)
    const [progress, performance] = [...container.querySelectorAll('table')]
    expect([...progress.querySelectorAll('thead th')].map((th) => th.textContent)).toEqual(['Boat', 'Upwind (m)', 'Downwind incl. Reach (m)', 'Total (m)', 'Δ vs P (m)'])
    expect(progress.querySelector('caption')!.textContent).toBe('Progress (m)')
    expect([...performance.querySelectorAll('thead th')].map((th) => th.textContent)).toEqual(['Boat', 'Distance sailed (m)', 'Avg SOG (kt)'])
    expect(container.querySelector('.fleet-analysis__explain')!.textContent).toBe('Progress measures effective advance on the wind axis; Distance sailed is the real track distance.')
    expect(container.querySelector('[aria-label="Fleet analysis interval"]')!.previousElementSibling).toBeNull()
    expect([...container.querySelectorAll('[aria-label="Fleet chart"] > [role="group"]')].map((group) => group.getAttribute('aria-label'))).toEqual(['Progress charts', 'Sailing charts'])
    expect(performance.querySelector('caption')!.textContent).toBe('Sailing')
    expect(container.querySelectorAll('tbody .start-fleet__identity').length).toBe(0)
    // Same boats, same P/C/contextual order in both matrices; Compare lives in the first matrix only.
    const order = (table: Element) => [...table.querySelectorAll('tbody tr')].map((r) => r.querySelector('th')!.textContent)
    expect(order(performance)).toEqual(order(progress))
    expect(progress.querySelectorAll('button').length).toBe(2)
    expect(performance.querySelectorAll('button').length).toBe(0)
    await act(async () => root.unmount())
  })

  it('announces each chart row once and keeps the progress breakdown for assistive technology', async () => {
    const { container, root, render } = harness()
    await render()
    const chart = container.querySelector('[data-fleet-chart]')!
    expect(chart.querySelectorAll('[role="img"]').length).toBe(0)
    expect([...chart.querySelectorAll('svg.fleet-chart__plot')].every((svg) => svg.getAttribute('aria-hidden') === 'true')).toBe(true)
    const row = chart.querySelector('[data-fleet-chart-row="a"]')!
    expect(row.querySelectorAll('.fleet-analysis__sr-only').length).toBe(1)
    expect(row.querySelector('.fleet-analysis__sr-only')!.textContent).toMatch(/^Upwind .* · Downwind incl\. Reach /)
    expect(row.querySelector('.fleet-chart__value')!.firstChild!.textContent).toMatch(/^Total /)
    await act(async () => root.unmount())
  })
})
