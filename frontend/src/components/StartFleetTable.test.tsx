// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { SessionActivity } from '../types/session'
import { deriveStartAnalysisRows, UNAVAILABLE_START_METRICS } from '../utils/startAnalysis'
import { START_FIXTURE_GUN as time, START_FIXTURE_LINE, startApproachSamples, startFixtureSamples } from '../utils/startAnalysisTestFixtures'
import StartAnalysisSection from './StartAnalysisSection'
import StartFleetTable, { deriveStartFleetRows, type StartFleetContext } from './StartFleetTable'

const activity = (id: string, sail: string | null): SessionActivity => ({ id, device_name: '', start_time: new Date(time).toISOString(), end_time: new Date(time + 60_000).toISOString(), sample_count: 5, sailor: { name: null, display_label: 'Sailor fallback' }, boat: { name: null, sail_number: sail, sailing_class: null } })
const activities = [activity('p', 'Zulu'), activity('c', 'Alpha'), activity('n', 'A very long boat label to truncate on a phone'), activity('m', null)]
const lines = [{ label: 'S1', time, ...START_FIXTURE_LINE }]
const primary = startApproachSamples({ behindAtGun: 5 })
const comparison = startApproachSamples({ behindAtGun: -4.5 })
const rows = deriveStartAnalysisRows([{ label: 'S1', time, activityIds: [] }], lines, [], primary, comparison)
const context: StartFleetContext = { activities, lines, primaryId: 'p', comparisonId: 'c', onCompare: vi.fn(), tracks: new Map([
  ['p', { activity_id: 'p', samples: primary }], ['c', { activity_id: 'c', samples: comparison }],
]) }

describe('bounded Start fleet (#250)', () => {
  it('matches P/C values, retains unavailable Activities and orders by the shared identity labels', () => {
    const fleet = deriveStartFleetRows(rows[0], context)
    expect(fleet.map((row) => row.activity.id)).toEqual(['n', 'c', 'm', 'p'])
    expect(fleet.find((row) => row.activity.id === 'p')!.metrics).toEqual(rows[0].primary)
    expect(fleet.find((row) => row.activity.id === 'c')!.metrics).toEqual(rows[0].comparison)
    expect(fleet.find((row) => row.activity.id === 'm')!).toMatchObject({ label: 'Sailor fallback', metrics: UNAVAILABLE_START_METRICS })
    expect(deriveStartFleetRows(rows[0], { ...context, lines: [] }).every((row) => row.metrics.crossSeconds === null && row.metrics.linePercent === null)).toBe(true)
  })

  it('preserves no-crossing and gap results from the existing calculation', () => {
    for (const samples of [startFixtureSamples([[0, 5, 100], [20, -5, 100]]), startFixtureSamples([[0, 5, 100], [1, 4, 100]])]) {
      const fleet = deriveStartFleetRows(rows[0], { ...context, tracks: new Map([['p', { activity_id: 'p', samples }]]) })
      const metrics = fleet.find((row) => row.activity.id === 'p')!.metrics
      expect(metrics.crossSeconds).toBeNull()
      expect(metrics).toEqual(deriveStartAnalysisRows([{ label: 'S1', time, activityIds: [] }], lines, [], samples)[0].primary)
    }
  })

  it('defaults collapsed, appears only with a visible Start and leaves the P/C summary identical', () => {
    const plain = document.createElement('div')
    plain.innerHTML = renderToStaticMarkup(<StartAnalysisSection rows={rows} analysisWindow={{ start: time, end: time + 1 }} onSelect={vi.fn()} />)
    const withFleet = document.createElement('div')
    withFleet.innerHTML = renderToStaticMarkup(<StartAnalysisSection rows={rows} analysisWindow={{ start: time, end: time + 1 }} onSelect={vi.fn()} fleet={context} />)
    expect(withFleet.querySelector('[aria-label="Start summary"]')!.outerHTML).toBe(plain.querySelector('[aria-label="Start summary"]')!.outerHTML)
    expect(withFleet.querySelector('.start-fleet button')!.getAttribute('aria-expanded')).toBe('false')
    expect(withFleet.querySelector('.start-fleet table')).toBeNull()
    expect(renderToStaticMarkup(<StartAnalysisSection rows={rows} analysisWindow={{ start: time + 1, end: time + 2 }} onSelect={vi.fn()} fleet={context} />)).not.toContain('Fleet (')
  })

  it('uses a selection prompt, full accessible labels and explicit Compare after row activation', async () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
    const container = document.createElement('div')
    const root = createRoot(container)
    const onCompare = vi.fn()
    await act(async () => root.render(<StartFleetTable {...context} onCompare={onCompare} />))
    const click = async (selector: string) => act(async () => (container.querySelector(selector) as HTMLElement).click())
    await click('button')
    expect(container.textContent).toContain('Select a Start')
    await act(async () => root.render(<StartFleetTable {...context} onCompare={onCompare} start={rows[0]} />))
    expect(container.querySelector('.start-fleet > button')!.textContent).toBe('Fleet (4 boats) · S1 10:00:00 UTC')
    const button = container.querySelector('[data-start-fleet-activity="n"] button')!
    expect(button.getAttribute('title')).toBe(activities[2].boat!.sail_number)
    expect(button.getAttribute('aria-label')).toBe(button.getAttribute('title'))
    expect([...container.querySelectorAll('thead th')].map((cell) => cell.textContent)).toEqual(['Boat', 'Cross', 'Dist', 'Line'])
    await click('[data-start-fleet-activity="n"] button')
    expect(onCompare).not.toHaveBeenCalled()
    expect(container.querySelector('.contextual-activity-affordance strong')!.textContent).toBe(activities[2].boat!.sail_number)
    await click('.contextual-activity-affordance button')
    expect(onCompare).toHaveBeenCalledExactlyOnceWith('n')
    await act(async () => root.unmount())
  })
})
