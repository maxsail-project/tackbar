// @vitest-environment jsdom
import { act } from 'react'
import { readFileSync } from 'node:fs'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { SessionActivity } from '../types/session'
import { deriveStartAnalysisRows, UNAVAILABLE_START_METRICS } from '../utils/startAnalysis'
import { START_FIXTURE_GUN as time, START_FIXTURE_LINE, startApproachSamples, startFixtureSamples } from '../utils/startAnalysisTestFixtures'
import StartAnalysisSection from './StartAnalysisSection'
import StartFleetTable, { deriveStartFleetRows, type StartFleetContext } from './StartFleetTable'
import * as startAnalysis from '../utils/startAnalysis'
import { ACTIVITY_COLORS } from '../config/activityColors'

const activity = (id: string, sail: string | null): SessionActivity => ({ id, device_name: '', start_time: new Date(time).toISOString(), end_time: new Date(time + 60_000).toISOString(), sample_count: 5, sailor: { name: null, display_label: 'Sailor fallback' }, boat: { name: null, sail_number: sail, sailing_class: null } })
const activities = [activity('p', 'Zulu'), activity('c', 'Alpha'), activity('n', 'A very long boat label to truncate on a phone'), activity('m', null)]
const lines = [{ label: 'S1', time, ...START_FIXTURE_LINE }]
const primary = startApproachSamples({ behindAtGun: 5 })
const comparison = startApproachSamples({ behindAtGun: -4.5 })
const rows = deriveStartAnalysisRows([{ label: 'S1', time, activityIds: [] }], lines, [], primary, comparison)
const context: StartFleetContext = { activities, lines, primaryId: 'p', comparisonId: 'c', onCompare: vi.fn(), tracks: new Map([
  ['p', { activity_id: 'p', samples: primary }], ['c', { activity_id: 'c', samples: comparison }],
  ['n', { activity_id: 'n', samples: primary }],
]) }

describe('bounded Start fleet (#250)', () => {
  it('includes speed-only contextual Activities without line or TWD, retaining unavailable P/C', async () => {
    const speedOnly = { ...context, lines: [], tracks: new Map([['n', { activity_id: 'n', samples: primary }]]) }
    const fleet = deriveStartFleetRows(rows[0], speedOnly)
    expect(fleet.map(({ activity }) => activity.id)).toEqual(['p', 'c', 'n'])
    expect(fleet.find(({ activity }) => activity.id === 'n')!.metrics).toEqual(UNAVAILABLE_START_METRICS)
    expect(fleet.find(({ activity }) => activity.id === 'n')!.speed).toEqual({ sogGunKnots: 5, deltaSog15sKnots: 1.5 })
    expect(fleet.filter(({ activity }) => activity.id === 'p' || activity.id === 'c').every(({ speed }) => speed.sogGunKnots === null)).toBe(true)
    const container = document.createElement('div')
    const root = createRoot(container)
    await act(async () => root.render(<StartFleetTable {...speedOnly} start={rows[0]} />))
    expect([...container.querySelectorAll('thead th')].map((cell) => cell.textContent)).toEqual(['Boat', 'ΔSOG 15s', 'SOG Gun'])
    expect(container.querySelectorAll('colgroup col')).toHaveLength(3)
    expect([...container.querySelectorAll('[data-start-fleet-activity="p"] td')].map((cell) => [cell.textContent, cell.getAttribute('aria-label')])).toEqual([
      ['—', 'SOG change from 15 seconds before gun to gun unavailable'],
      ['—', 'SOG at gun unavailable'],
    ])
    await act(async () => (container.querySelector('.start-fleet__controls button:last-child') as HTMLElement).click())
    expect([...container.querySelectorAll('thead th')].map((cell) => cell.textContent)).toEqual(['Boat', 'ΔSOG 15s', 'SOG Gun'])
    expect([...container.querySelectorAll('[data-start-fleet-activity="n"] td')].map((cell) => [cell.textContent, cell.getAttribute('aria-label')])).toEqual([
      ['+1.5 kt', 'SOG change from 15 seconds before gun to gun +1.5 knots'],
      ['5.0 kt', 'SOG at gun 5.0 knots'],
    ])
    await act(async () => root.unmount())
  })

  it('retains line columns when the line is valid but a selected Activity has no readings', async () => {
    const unavailablePrimary = { ...context, tracks: new Map(context.tracks) }
    unavailablePrimary.tracks.delete('p')
    const container = document.createElement('div')
    const root = createRoot(container)
    await act(async () => root.render(<StartFleetTable {...unavailablePrimary} start={rows[0]} />))
    const headers = [...container.querySelectorAll('thead th')]
    expect(headers.map((cell) => cell.textContent)).toEqual(['Boat', 'ΔSOG 15s', 'SOG Gun', 'Cross', 'Dist', 'Line'])
    expect(headers.slice(1, 3).map((cell) => cell.getAttribute('aria-label'))).toEqual([
      'SOG change from 15 seconds before gun to gun in knots',
      'SOG at gun in knots',
    ])
    expect(container.querySelectorAll('colgroup col')).toHaveLength(6)
    expect([...container.querySelectorAll('[data-start-fleet-activity="p"] td')].map((cell) => cell.textContent)).toEqual(['—', '—', '—', '—', '—'])
    expect([...container.querySelectorAll('[data-start-fleet-activity="c"] td')].slice(0, 2).map((cell) => [cell.textContent, cell.getAttribute('aria-label')])).toEqual([
      ['+1.5 kt', 'SOG change from 15 seconds before gun to gun +1.5 knots'],
      ['5.0 kt', 'SOG at gun 5.0 knots'],
    ])
    await act(async () => root.unmount())
  })

  it('preserves selected metrics and excludes unavailable contextual Activities', () => {
    const fleet = deriveStartFleetRows(rows[0], context)
    expect(fleet.map((row) => row.activity.id)).toEqual(['p', 'c', 'n'])
    expect(fleet.find((row) => row.activity.id === 'p')!.metrics).toEqual(rows[0].primary)
    expect(fleet.find((row) => row.activity.id === 'c')!.metrics).toEqual(rows[0].comparison)
    const noLine = deriveStartFleetRows(rows[0], { ...context, lines: [] })
    expect(noLine.map((row) => row.activity.id)).toEqual(['p', 'c', 'n'])
    expect(noLine.every((row) => JSON.stringify(row.metrics) === JSON.stringify(UNAVAILABLE_START_METRICS))).toBe(true)
    expect(noLine.every((row) => row.speed.sogGunKnots === 5)).toBe(true)
    expect(deriveStartFleetRows(rows[0], { ...context, tracks: new Map() }).map((row) => row.activity.id)).toEqual(['p', 'c'])
    const noCross = deriveStartFleetRows(rows[0], { ...context, tracks: new Map([
      ['n', { activity_id: 'n', samples: startFixtureSamples([[0, 5, 100], [1, 4, 100]]) }],
    ]) }).find(({ activity }) => activity.id === 'n')!
    expect(noCross.metrics.crossSeconds).toBeNull()
    expect(noCross.metrics.distanceAtGunMeters).toBeCloseTo(5)
    expect(noCross.metrics.linePercent).toBeCloseTo(50)
  })

  it('numbers duplicated listed identities by Activity start then ID, ignoring omitted rows', () => {
    const duplicates = ['z', 'b', 'a', 'omitted'].map((id) => activity(id, 'Same'))
    duplicates[0].start_time = new Date(time - 60_000).toISOString()
    const duplicateContext = { ...context, activities: duplicates, tracks: new Map(
      duplicates.filter(({ id }) => id !== 'omitted').map(({ id }) => [id, { activity_id: id, samples: primary }]),
    ) }
    const fleet = deriveStartFleetRows(rows[0], duplicateContext)
    expect(fleet.map(({ activity, label }) => [activity.id, label])).toEqual([['z', 'Same #1'], ['a', 'Same #2'], ['b', 'Same #3']])
    const reordered = deriveStartFleetRows(rows[0], { ...duplicateContext, primaryId: 'b', comparisonId: 'z' })
    expect(reordered.map(({ activity, label }) => [activity.id, label])).toEqual([['b', 'Same #3'], ['z', 'Same #1'], ['a', 'Same #2']])
    const unique = deriveStartFleetRows(rows[0], { ...context, activities: duplicates, tracks: new Map([['a', { activity_id: 'a', samples: primary }]]) })
    expect(unique.map(({ label }) => label)).toEqual(['Same'])
  })

  it('preserves no-crossing and gap results from the existing calculation', () => {
    for (const samples of [startFixtureSamples([[0, 5, 100], [20, -5, 100]]), startFixtureSamples([[0, 5, 100], [1, 4, 100]])]) {
      const fleet = deriveStartFleetRows(rows[0], { ...context, tracks: new Map([['p', { activity_id: 'p', samples }]]) })
      const metrics = fleet.find((row) => row.activity.id === 'p')!.metrics
      expect(metrics.crossSeconds).toBeNull()
      expect(metrics).toEqual(deriveStartAnalysisRows([{ label: 'S1', time, activityIds: [] }], lines, [], samples)[0].primary)
    }
  })

  it('renders one selected-Start metrics table, with P/C visible by default', () => {
    const plain = document.createElement('div')
    plain.innerHTML = renderToStaticMarkup(<StartAnalysisSection rows={rows} analysisWindow={{ start: time, end: time + 1 }} onSelect={vi.fn()} />)
    const withFleet = document.createElement('div')
    withFleet.innerHTML = renderToStaticMarkup(<StartAnalysisSection rows={rows} analysisWindow={{ start: time, end: time + 1 }} onSelect={vi.fn()} fleet={context} />)
    expect(plain.querySelector('table')).toBeNull()
    expect(withFleet.querySelectorAll('table')).toHaveLength(1)
    expect(withFleet.querySelector('.start-fleet__controls button:first-child')!.getAttribute('aria-pressed')).toBe('true')
    expect(withFleet.querySelector('.start-fleet__controls button:last-child')!.textContent).toBe('Fleet (3)')
    expect(withFleet.querySelectorAll('.start-fleet tbody tr')).toHaveLength(2)
    expect(renderToStaticMarkup(<StartAnalysisSection rows={rows} analysisWindow={{ start: time + 1, end: time + 2 }} onSelect={vi.fn()} fleet={context} />)).not.toContain('Fleet (')
  })

  it('keeps the selected roles first in both scopes and the contextual rows alphabetical', async () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
    const container = document.createElement('div')
    const root = createRoot(container)
    const fleetContext = {
      ...context,
      activities: [activity('a', 'Bravo'), ...activities],
      tracks: new Map([...context.tracks, ['a', { activity_id: 'a', samples: primary }]]),
    }
    const render = (primaryId: string, comparisonId: string | null) => act(async () => root.render(
      <StartFleetTable {...fleetContext} primaryId={primaryId} comparisonId={comparisonId} start={rows[0]} />,
    ))
    const visibleIds = () => [...container.querySelectorAll<HTMLTableRowElement>('tbody tr')].map((row) => row.dataset.startFleetActivity)
    const selectScope = (scope: 'first' | 'last') => act(async () => container.querySelector<HTMLButtonElement>(`.start-fleet__controls button:${scope}-child`)!.click())
    try {
      await render('p', 'c')
      expect(visibleIds()).toEqual(['p', 'c'])
      await selectScope('last')
      expect(visibleIds()).toEqual(['p', 'c', 'n', 'a'])
      await render('c', 'p')
      expect(visibleIds()).toEqual(['c', 'p', 'n', 'a'])
      await render('p', null)
      expect(visibleIds()).toEqual(['p', 'n', 'c', 'a'])
      await selectScope('first')
      expect(visibleIds()).toEqual(['p'])
    } finally {
      await act(async () => root.unmount())
    }
  })

  it('uses a selection prompt, full accessible labels and explicit Compare after row activation', async () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
    const container = document.createElement('div')
    const root = createRoot(container)
    const onCompare = vi.fn()
    await act(async () => root.render(<StartFleetTable {...context} onCompare={onCompare} />))
    expect(container.querySelector('.start-fleet__controls')).toBeNull()
    const click = async (selector: string) => act(async () => (container.querySelector(selector) as HTMLElement).click())
    expect(container.textContent).toContain('Select a Start')
    expect(container.querySelector('.start-fleet__controls')).toBeNull()
    await act(async () => root.render(<StartFleetTable {...context} onCompare={onCompare} start={rows[0]} />))
    expect(container.querySelector('.start-fleet__controls button:last-child')!.textContent).toBe('Fleet (3)')
    await click('.start-fleet__controls button:last-child')
    const button = container.querySelector('[data-start-fleet-activity="n"] button')!
    expect(button.getAttribute('title')).toBe(activities[2].boat!.sail_number)
    expect(button.getAttribute('aria-label')).toBe(button.getAttribute('title'))
    expect([...container.querySelectorAll('thead th')].map((cell) => cell.textContent)).toEqual(['Boat', 'ΔSOG 15s', 'SOG Gun', 'Cross', 'Dist', 'Line'])
    expect(container.querySelectorAll('colgroup col')).toHaveLength(6)
    const speedCells = container.querySelectorAll('[data-start-fleet-activity="n"] td')
    expect([speedCells[0].textContent, speedCells[1].textContent]).toEqual(['+1.5 kt', '5.0 kt'])
    expect(speedCells[0].getAttribute('aria-label')).toBe('SOG change from 15 seconds before gun to gun +1.5 knots')
    expect(speedCells[1].getAttribute('aria-label')).toBe('SOG at gun 5.0 knots')
    await click('[data-start-fleet-activity="n"] button')
    expect(onCompare).not.toHaveBeenCalled()
    expect(container.querySelector('.contextual-activity-affordance strong')!.textContent).toBe(activities[2].boat!.sail_number)
    await click('.contextual-activity-affordance button')
    expect(onCompare).toHaveBeenCalledExactlyOnceWith('n')
    await act(async () => root.unmount())
  })

  it('counts filtered rows while collapsed and reuses them until a calculation input changes', async () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
    const derive = vi.spyOn(startAnalysis, 'deriveStartActivityMetrics')
    const deriveSpeed = vi.spyOn(startAnalysis, 'deriveStartSpeedMetrics')
    const container = document.createElement('div')
    const root = createRoot(container)
    let start = rows[0]
    let inputs = context
    const render = () => act(async () => root.render(
      <StartFleetTable {...inputs} start={{ ...start }} onCompare={vi.fn()} />,
    ))
    await render()
    expect(derive).toHaveBeenCalledTimes(3)
    expect(deriveSpeed).toHaveBeenCalledTimes(3)
    expect(container.querySelector('.start-fleet__controls button:last-child')!.textContent).toBe('Fleet (3)')
    expect(container.querySelectorAll('tbody tr')).toHaveLength(2)
    await act(async () => (container.querySelector('.start-fleet__controls button:last-child') as HTMLElement).click())
    expect(derive).toHaveBeenCalledTimes(3)
    expect(deriveSpeed).toHaveBeenCalledTimes(3)
    expect(container.querySelectorAll('tbody tr')).toHaveLength(3)
    await render()
    expect(derive).toHaveBeenCalledTimes(3)
    expect(deriveSpeed).toHaveBeenCalledTimes(3)
    await act(async () => (container.querySelector('.start-fleet__controls button:first-child') as HTMLElement).click())
    expect(derive).toHaveBeenCalledTimes(3)
    expect(deriveSpeed).toHaveBeenCalledTimes(3)
    const expectRecalculation = async (calls: number) => {
      await render()
      expect(derive).toHaveBeenCalledTimes(calls)
      expect(deriveSpeed).toHaveBeenCalledTimes(calls)
      await render()
      expect(derive).toHaveBeenCalledTimes(calls)
      expect(deriveSpeed).toHaveBeenCalledTimes(calls)
    }
    inputs = { ...inputs, tracks: new Map(inputs.tracks) }
    await expectRecalculation(6)
    inputs = { ...inputs, activities: [...inputs.activities] }
    await expectRecalculation(9)
    inputs = { ...inputs, lines: [...inputs.lines] }
    await expectRecalculation(12)
    inputs = { ...inputs, primaryId: 'm' }
    await expectRecalculation(15)
    expect(container.querySelector('.start-fleet__controls button:last-child')!.textContent).toBe('Fleet (4)')
    inputs = { ...inputs, comparisonId: null }
    await expectRecalculation(18)
    start = { ...start, time: time + 1 }
    await expectRecalculation(21)
    expect(container.querySelector('.start-fleet__controls button:last-child')!.textContent).toBe('Fleet (4)')
    start = { ...start, label: 'S2' }
    await expectRecalculation(24)
    expect(container.querySelector('.start-fleet__controls button:last-child')!.textContent).toBe('Fleet (4)')
    await act(async () => root.unmount())
    derive.mockRestore()
    deriveSpeed.mockRestore()
  })

  it('uses duplicate suffixes in text, tooltips and accessible names with inline role slots', async () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
    const container = document.createElement('div')
    const root = createRoot(container)
    await act(async () => root.render(<StartFleetTable {...context} activities={activities.map((value) => ({ ...value, boat: { ...value.boat!, sail_number: 'Same' } }))} start={rows[0]} />))
    await act(async () => (container.querySelector('.start-fleet__controls button:last-child') as HTMLElement).click())
    for (const [id, suffix, marker, role, color] of [
      ['c', '1', 'C', 'Comparison', ACTIVITY_COLORS.comparison],
      ['n', '2', '●', 'fleet boat', ACTIVITY_COLORS.contextual],
      ['p', '3', 'P', 'Primary', ACTIVITY_COLORS.primary],
    ]) {
      const row = container.querySelector(`[data-start-fleet-activity="${id}"]`)!
      const identity = row.querySelector('.start-fleet__identity')!
      const label = identity.querySelector('.start-fleet__label')!
      expect(label.textContent).toBe(`Same #${suffix}`)
      expect(label.getAttribute('title')).toBe(label.textContent)
      expect(label.getAttribute('aria-label')).toBe(label.textContent)
      expect(row.getAttribute('aria-label')).toBe(`Same #${suffix}, ${role}`)
      const slot = identity.querySelector<HTMLElement>('.start-fleet__role')!
      expect(slot.textContent).toBe(marker)
      expect(slot.getAttribute('aria-hidden')).toBe('true')
      const expectedColor = document.createElement('span')
      expectedColor.style.color = color
      expect(slot.style.color).toBe(expectedColor.style.color)
      expect(row.querySelector('button') !== null).toBe(id === 'n')
    }
    await act(async () => root.unmount())
  })

  it('left-aligns span and button labels after the same marker slot in compact 44px rows', async () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
    const style = document.createElement('style')
    style.textContent = readFileSync('src/styles.css', 'utf8')
    document.head.append(style)
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    try {
      await act(async () => root.render(<StartFleetTable {...context} start={rows[0]} />))
      await act(async () => (container.querySelector('.start-fleet__controls button:last-child') as HTMLElement).click())
      for (const id of ['p', 'c', 'n']) {
        const row = container.querySelector(`[data-start-fleet-activity="${id}"]`)!
        const cell = row.querySelector('th')!
        const identity = cell.querySelector('.start-fleet__identity')!
        const marker = identity.querySelector('.start-fleet__role')!
        const label = identity.querySelector('.start-fleet__label')!
        const identityStyle = getComputedStyle(identity)
        const markerStyle = getComputedStyle(marker)
        const labelStyle = getComputedStyle(label)
        expect(label.tagName).toBe(id === 'n' ? 'BUTTON' : 'SPAN')
        expect(getComputedStyle(cell).textAlign).toBe('left')
        expect(labelStyle.textAlign).toBe('left')
        expect(identityStyle.display).toBe('flex')
        expect(identityStyle.alignItems).toBe('center')
        expect(identityStyle.gap).toBe('3px')
        expect(identityStyle.minHeight).toBe('44px')
        expect(markerStyle.flexGrow).toBe('0')
        expect(markerStyle.flexShrink).toBe('0')
        expect(parseFloat(markerStyle.flexBasis)).toBeCloseTo(0.8 * parseFloat(markerStyle.fontSize))
        expect(identity.children[1]).toBe(label)
        expect(parseFloat(labelStyle.minWidth)).toBe(0)
        expect(labelStyle.flexGrow).toBe('1')
        expect(parseFloat(labelStyle.paddingLeft || '0')).toBe(0)
        expect(parseFloat(labelStyle.marginLeft || '0')).toBe(0)
        expect(labelStyle.overflow).toBe('hidden')
        expect(labelStyle.textOverflow).toBe('ellipsis')
        expect(labelStyle.whiteSpace).toBe('nowrap')
        if (id === 'n') expect(labelStyle.minHeight).toBe('44px')
        for (const valueCell of row.querySelectorAll('th, td')) {
          const cellStyle = getComputedStyle(valueCell)
          expect(cellStyle.paddingTop).toBe('0px')
          expect(cellStyle.paddingBottom).toBe('0px')
          expect(cellStyle.paddingLeft).toBe('3px')
        }
      }
    } finally {
      await act(async () => root.unmount())
      container.remove()
      style.remove()
    }
  })
})
