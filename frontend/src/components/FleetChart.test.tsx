// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import type { FleetActivityResult, FleetProgressDelta, FleetReading } from '../utils/fleetAnalysis'
import { buildFleetChart, type FleetLoad, type FleetRole, type FleetRow } from '../utils/fleetPresentation'
import FleetChart from './FleetChart'

const ok = (value: number): FleetReading => ({ status: 'comparable', value, reason: null })
const partial = (value: number): FleetReading => ({ status: 'partial', value, reason: null })
const none: FleetReading = { status: 'unavailable', value: null, reason: 'no-samples' }
const row = (id: string, role: FleetRole, up: FleetReading, down: FleetReading, delta: FleetProgressDelta = { status: 'unavailable', reason: 'row-not-comparable' }, load: FleetLoad = 'ready'): FleetRow => ({
  id, label: id.toUpperCase(), role, load, delta,
  result: { activityId: id, upwindProgressMeters: up, downwindProgressMeters: down, totalProgressMeters: up.value !== null && down.value !== null ? ok(up.value + down.value) : none, distanceMeters: none, avgSogKnots: none, evidence: {} as FleetActivityResult['evidence'] },
})
const mount = async (model: ReturnType<typeof buildFleetChart>) => {
  const container = document.createElement('div')
  const root = createRoot(container)
  await act(async () => root.render(<FleetChart model={model} />))
  return { container, unmount: () => act(async () => root.unmount()) }
}

describe('FleetChart', () => {
  it('stagger labels that collide on a narrow plot and removes staggering after resize', async () => {
    let width = 120
    let resize: (() => void) | undefined
    const bounds = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const position = parseFloat(this.style.left) || 0
      const labelWidth = this.classList.contains('fleet-chart__tick-label--middle') ? 32 : 60
      const left = this.classList.contains('fleet-chart__tick-label')
        ? width * position / 100 - (this.classList.contains('fleet-chart__tick-label--end') ? labelWidth : this.classList.contains('fleet-chart__tick-label--middle') ? labelWidth / 2 : 0)
        : 0
      return { left, right: left + labelWidth, width: this.classList.contains('fleet-chart__axis-plot') ? width : labelWidth, height: 10 } as DOMRect
    })
    const disconnect = vi.fn()
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: () => void) { resize = callback }
      observe() { /* the initial measurement runs on mount */ }
      disconnect = disconnect
    })
    try {
      const { container, unmount } = await mount(buildFleetChart('progress', [row('a', 'primary', ok(9000), ok(-3000))]))
      const labels = [...container.querySelectorAll<HTMLElement>('.fleet-chart__tick-label')]
      const positions = labels.map((label) => label.style.left)
      expect(labels.map((label) => label.style.top)).toEqual(['4px', '17px', '17px'])
      expect(container.querySelector<HTMLElement>('.fleet-chart__axis-plot')!.style.height).toBe('31px')
      width = 600
      resize!()
      expect(labels.map((label) => label.style.top)).toEqual(['4px', '4px', '4px'])
      expect(labels.map((label) => label.style.left)).toEqual(positions)
      expect(container.querySelector<HTMLElement>('.fleet-chart__axis-plot')!.style.height).toBe('18px')
      await unmount()
      expect(disconnect).toHaveBeenCalledOnce()
    } finally {
      bounds.mockRestore()
      vi.unstubAllGlobals()
    }
  })
  it('positions axis ticks and bar edges with the same coordinates, including negative contributions', async () => {
    const { container, unmount } = await mount(buildFleetChart('progress', [row('a', 'primary', ok(100), ok(-30)), row('b', 'comparison', ok(40), ok(20))]))
    const rects = [...container.querySelectorAll('[data-fleet-chart-row="a"] rect')]
    const [up, down] = ['fleet-chart__seg--upwind', 'fleet-chart__seg--downwind'].map((name) => rects.find((r) => r.classList.contains(name))!)
    const x = (el: Element) => Number(el.getAttribute('x'))
    const w = (el: Element) => Number(el.getAttribute('width'))
    const left = (el: Element) => parseFloat((el as HTMLElement).style.left)
    const labelled = Object.fromEntries([...container.querySelectorAll('.fleet-chart__tick-label')].map((el) => [el.textContent, left(el)]))
    expect(x(down)).toBeCloseTo(labelled['−30 m'], 6)
    expect(x(down) + w(down)).toBeCloseTo(labelled['0 m'], 6)
    expect(x(up)).toBeCloseTo(labelled['0 m'], 6)
    expect(x(up) + w(up)).toBeCloseTo(labelled['+100 m'], 6)
    // Net Total marker for row a (+70 m) lies at its own transformed value.
    const total = container.querySelector('[data-fleet-chart-row="a"] .fleet-chart__total')!
    expect(Number(total.getAttribute('x1'))).toBeCloseTo((70 + 30) / 130 * 100, 6)
    // The axis cell lives in the same grid template as the rows (one shared plot region).
    expect(container.querySelectorAll('.fleet-chart__tick-mark').length).toBe(3)
    await unmount()
  })

  it('keeps both families distinguishable when partial and styles partial zero ticks', async () => {
    const { container, unmount } = await mount(buildFleetChart('progress', [
      row('a', 'primary', partial(50), partial(-10)),
      row('b', 'contextual', partial(0), partial(0)),
      row('c', 'contextual', none, none),
    ]))
    const rects = [...container.querySelectorAll('[data-fleet-chart-row="a"] rect')]
    expect(rects.map((r) => [...r.classList].filter((c) => /--(upwind|downwind|partial)$/.test(c)).sort())).toEqual([
      ['fleet-chart__seg--partial', 'fleet-chart__seg--upwind'],
      ['fleet-chart__seg--downwind', 'fleet-chart__seg--partial'],
    ])
    const ticks = [...container.querySelectorAll('[data-fleet-chart-row="b"] line.fleet-chart__tick')]
    expect(ticks.length).toBe(2)
    expect(ticks.every((t) => t.classList.contains('fleet-chart__tick--partial'))).toBe(true)
    expect(ticks.map((t) => t.getAttribute('class')).join(' ')).toContain('fleet-chart__tick--downwind')
    const missing = container.querySelector('[data-fleet-chart-row="c"]')!
    expect(missing.querySelector('rect, line')).toBeNull()
    expect(missing.querySelector('svg')!.classList.contains('fleet-chart__plot--missing')).toBe(true)
    expect(container.querySelector('.fleet-chart__legend')!.textContent).toContain('Partial')
    await unmount()
  })

  it('marks the P reference and a real zero differently from missing in Delta vs P', async () => {
    const { container, unmount } = await mount(buildFleetChart('delta', [
      row('a', 'primary', ok(1), ok(1), { status: 'reference' }),
      row('b', 'contextual', ok(1), ok(1), { status: 'comparable', meters: 0 }),
      row('c', 'contextual', none, none),
    ]))
    expect(container.querySelector('[data-fleet-chart-row="a"] .fleet-chart__reference')).not.toBeNull()
    expect(container.querySelector('[data-fleet-chart-row="b"] .fleet-chart__tick')).not.toBeNull()
    expect(container.querySelector('[data-fleet-chart-row="b"] .fleet-chart__reference')).toBeNull()
    expect(container.querySelector('[data-fleet-chart-row="c"] .fleet-chart__tick, [data-fleet-chart-row="c"] .fleet-chart__reference')).toBeNull()
    expect(container.querySelector('.fleet-chart__tick-label')!.textContent).toBe('−1 m')
    await unmount()
  })
})

// jsdom does not load the stylesheet; these guard the cascade defects found in 307.3 acceptance.
describe('Fleet stylesheet', () => {
  const css = readFileSync(resolve(process.cwd(), 'src/styles.css'), 'utf8').replace(/\r\n/g, '\n')
  const rule = (selector: string) => css.split('\n').find((line) => line.startsWith(`${selector} {`)) ?? ''
  it('lets partial bars keep the family fill and styles partial zero ticks', () => {
    expect(rule('.fleet-chart__seg--downwind')).toContain('fill-opacity')
    expect(rule('.fleet-chart__seg--partial')).not.toContain('fill-opacity')
    expect(rule('.fleet-chart__seg--partial')).toContain('stroke-dasharray')
    expect(rule('.fleet-chart__tick--partial')).toContain('stroke-dasharray')
  })
  it('shares one column template between chart rows and the axis and wraps long identities', () => {
    expect(rule('.fleet-chart__axis')).toContain('var(--fleet-chart-cols)')
    expect(rule('.fleet-chart__rows li')).toContain('var(--fleet-chart-cols)')
    for (const selector of ['.fleet-analysis__label', '.fleet-analysis__notes li, .fleet-insights li', '.fleet-chart__label, .fleet-chart__value']) {
      expect(rule(selector), selector).toContain('overflow-wrap: anywhere')
    }
  })
})
