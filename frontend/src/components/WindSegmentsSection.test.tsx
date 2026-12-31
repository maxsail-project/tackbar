// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { AnalysisWindowRange } from '../utils/analysisWindow'
import { projectWindSegments } from '../utils/contextualWindSegments'
import { recordedRaceContext } from '../utils/sessionRaces'
import type { WindSegment } from '../utils/windSegments'
import WindSegmentsList, { formatWindSegmentCount } from './WindSegmentsSection'

const t0 = Date.UTC(2025, 5, 21, 11, 30)
const segments: WindSegment[] = [
  { kind: 'unclassified', start: t0, end: t0 + 300_000 },
  { kind: 'upwind', start: t0 + 300_000, end: t0 + 670_000 },
  { kind: 'unclassified', start: t0 + 670_000, end: t0 + 715_000 },
  { kind: 'reaching', start: t0 + 715_000, end: t0 + 820_000 },
]

function text(markup: string) {
  return markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
}

describe('WindSegmentsList', () => {
  it('formats segment counts', () => {
    expect(formatWindSegmentCount(1)).toBe('1 segment')
    expect(formatWindSegmentCount(0)).toBe('0 segments')
  })

  it('lists P, Time, Duration and Race in page flow, with secondary Unclassified rows and the current window highlighted', () => {
    const markup = renderToStaticMarkup(<WindSegmentsList
      segments={segments} analysisWindow={{ start: t0, end: t0 + 820_000 }} onSegmentSelect={vi.fn()} filterResetKey="a"
    />)
    const content = text(markup)
    expect(content).toContain('P Time (UTC) Duration Race / Leg')
    expect(content).toContain('Other 11:30:00–11:35:00 5m00s')
    expect(content).toContain('Up 11:35:00–11:41:10 6m10s')
    expect(content).toContain('Reach 11:41:55–11:43:40 1m45s')
    // Compact visible types retain full names in the row buttons.
    expect(text(markup.slice(markup.indexOf('<table')))).not.toMatch(/Pre-start|partial/)
    expect(markup.match(/wind-segments__row--secondary/g)).toHaveLength(2)
    const highlighted = renderToStaticMarkup(<WindSegmentsList
      segments={segments} analysisWindow={{ start: t0 + 300_000, end: t0 + 670_000 }} onSegmentSelect={vi.fn()} filterResetKey="a"
    />)
    expect(highlighted.slice(highlighted.indexOf('<table')).match(/aria-pressed="true"/g)).toHaveLength(1)
    expect(highlighted).toContain('aria-pressed="true" aria-label="Set Analysis Window to Upwind segment 11:35:00–11:41:10 UTC"')
    expect(markup).toContain('<th scope="col" class="wind-segments__segment-column" aria-label="P segment">P</th>')
    expect(markup).not.toContain('wind-context-table-wrap')
    expect(markup).not.toContain('data-wind-segment-comparison')
  })

  it('shows the isolated C column only when classifications are provided', () => {
    const markup = renderToStaticMarkup(<WindSegmentsList
      segments={segments} analysisWindow={null} onSegmentSelect={vi.fn()} filterResetKey="a"
      comparisonSegmentClassifications={['unavailable', 'upwind', 'mixed', 'reaching']}
    />)
    const content = text(markup)
    expect(content).toContain('P Time (UTC) Duration Race / Leg C')
    expect(content).toContain('Other 11:30:00–11:35:00 5m00s — Unavailable')
    expect(content).toContain('Up 11:35:00–11:41:10 6m10s — Upwind')
    expect(content).toContain('Other 11:41:10–11:41:55 45s — Mixed')
    expect(markup.match(/data-wind-segment-comparison/g)).toHaveLength(4)
  })

  it('colours the P column with the Primary colour and mutes Unclassified (P) and unclassified C values consistently', () => {
    const markup = renderToStaticMarkup(<WindSegmentsList
      segments={segments} analysisWindow={null} onSegmentSelect={vi.fn()} filterResetKey="a"
      comparisonSegmentClassifications={['unavailable', 'upwind', 'mixed', 'reaching']}
    />)
    expect(markup).toContain('aria-label="P segment">P</th>')
    expect(markup).toContain('aria-label="C segment">C</th>')
    const buttons = [...markup.matchAll(/<button type="button" class="([^"]*)" style="color:([^"]+)" aria-pressed="[a-z]+" aria-label="([^"]+)"/g)]
    expect(buttons).toHaveLength(4)
    for (const [, , color] of buttons) expect(color).toBe('#168097')
    expect(buttons.map((match) => match[1].includes('wind-segments__label--muted'))).toEqual([true, false, true, false])
    expect(buttons[1][3]).toBe('Set Analysis Window to Upwind segment 11:35:00–11:41:10 UTC')
    const cells = [...markup.matchAll(/<td data-wind-segment-comparison="true"(?: class="([^"]*)")? style="color:([^"]+)"/g)]
    expect(cells).toHaveLength(4)
    expect(cells.map((match) => match[1] === 'wind-segments__label--muted')).toEqual([true, false, true, false])
  })

  it('shows an empty state', () => {
    const markup = renderToStaticMarkup(<WindSegmentsList segments={[]} analysisWindow={null} onSegmentSelect={vi.fn()} filterResetKey="a" />)
    expect(text(markup)).toContain('No segments for P.')
    expect(markup).not.toContain('Analysis Window')
  })

  it('shows stable race references and the missing-value dash regardless of the actual window', () => {
    const races = [{ label: 'R2', startTime: t0 + 300_000, endTime: t0 + 715_000,
      window: { start: t0, end: t0 + 715_000 } }]
    const render = (window: AnalysisWindowRange) => renderToStaticMarkup(<WindSegmentsList
      segments={projectWindSegments(segments, races.map((race) => recordedRaceContext(race)), [])} analysisWindow={window}
      onSegmentSelect={vi.fn()} filterResetKey="a"
    />)
    for (const window of [{ start: t0, end: t0 + 820_000 }, { start: t0 + 300_000, end: t0 + 670_000 }]) {
      const markup = render(window)
      expect(markup).toContain('>Race / Leg</th>')
      expect(text(markup)).toContain('Other 11:30:00–11:35:00 5m00s —')
      expect(text(markup)).toContain('Up 11:35:00–11:41:10 6m10s R2 · L1')
      expect(text(markup)).toContain('Reach 11:41:55–11:43:40 1m45s —')
    }
  })

  it('distinguishes contextual clipping from partial and highlights the shared minimum-duration commit', () => {
    const source = [{ kind: 'upwind' as const, start: t0, end: t0 + 300_000 }]
    const race = recordedRaceContext({ label: 'R1', startTime: t0 + 100_000, endTime: t0 + 100_500,
      window: { start: t0 - 200_000, end: t0 + 100_500 } })
    const projected = projectWindSegments(source, [race], [])
    const markup = renderToStaticMarkup(<WindSegmentsList
      segments={projected.filter((segment) => segment.legNumber === 1)}
      availableRange={{ start: t0, end: t0 + 300_000 }}
      analysisWindow={{ start: t0 + 100_000, end: t0 + 101_000 }}
      onSegmentSelect={vi.fn()} filterResetKey="p"
    />)
    expect(markup).toContain('aria-pressed="true"')
    expect(markup).toContain('R1 estimated Leg 1, Upwind')
    expect(markup).toContain('clipped from source Wind Segment')
    expect(markup).not.toContain('partly outside the current window')
    expect(markup).not.toContain('wind-segments__partial')
  })

  it('selects a segment from its row button', async () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
    const onSegmentSelect = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    await act(async () => root.render(<WindSegmentsList segments={segments} analysisWindow={null} onSegmentSelect={onSegmentSelect} filterResetKey="a" />))
    await act(async () => container.querySelectorAll<HTMLButtonElement>('.wind-segments__button')[1].click())
    expect(onSegmentSelect).toHaveBeenCalledTimes(1)
    expect(onSegmentSelect).toHaveBeenCalledWith(segments[1])
    await act(async () => root.unmount())
    container.remove()
  })

  it('marks partial only against the actual window and selects full segment bounds within a retained list', async () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
    const onSegmentSelect = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    // Window 11:36:00–11:42:00: Unclassified (outside), Upwind (partial), Unclassified (inside), Reaching (partial).
    const window = { start: t0 + 360_000, end: t0 + 720_000 }
    await act(async () => root.render(<WindSegmentsList segments={segments} analysisWindow={window} onSegmentSelect={onSegmentSelect} filterResetKey="a" />))
    const rows = () => [...container.querySelectorAll<HTMLTableRowElement>('[data-wind-segment]')]
    expect(rows().map((row) => row.dataset.windSegment)).toEqual(['unclassified', 'upwind', 'unclassified', 'reaching'])
    expect(rows().map((row) => row.dataset.windSegmentPartial ?? 'no')).toEqual(['no', 'true', 'no', 'true'])
    expect([...container.querySelectorAll('.wind-segments__filter-option')].map((button) => button.textContent))
      .toEqual(['All 4', 'Up 1', 'Reach 1', 'Down 0', 'Other 2'])
    expect(rows()[0].querySelector('.wind-segments__partial')).toBeNull()
    expect(rows()[0].querySelector('button')!.getAttribute('aria-label')).toBe('Set Analysis Window to Unclassified segment 11:30:00–11:35:00 UTC')
    expect(rows()[1].querySelector('.wind-segments__partial')!.textContent).toBe('partial')
    expect(rows()[1].querySelector('button')!.getAttribute('aria-label')).toBe('Set Analysis Window to Upwind segment 11:35:00–11:41:10 UTC, partly outside the current window')
    await act(async () => rows()[1].querySelector('button')!.click())
    expect(onSegmentSelect).toHaveBeenCalledWith(segments[1])
    // Neighbours that only touch the window's ends are outside it, not partial.
    await act(async () => root.render(<WindSegmentsList segments={segments} analysisWindow={{ start: segments[1].start, end: segments[1].end }} onSegmentSelect={onSegmentSelect} filterResetKey="a" />))
    expect(rows()).toHaveLength(4)
    expect(container.querySelector('[data-wind-segment-partial]')).toBeNull()
    expect(container.innerHTML).not.toContain('partly outside')
    await act(async () => root.unmount())
    container.remove()
  })

  it('filters by type with counts, disables empty types, shows — for a missing C value and resets to All on a new Primary', async () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    const render = (key: string, comparison?: ('upwind' | 'mixed')[]) => act(async () => root.render(<WindSegmentsList
      segments={segments} analysisWindow={null} onSegmentSelect={vi.fn()} filterResetKey={key}
      comparisonSegmentClassifications={comparison}
    />))
    await render('a', ['upwind', 'mixed'])
    const option = (filter: string) => container.querySelector<HTMLButtonElement>(`[data-wind-segment-filter="${filter}"]`)!
    const kinds = () => [...container.querySelectorAll<HTMLTableRowElement>('[data-wind-segment]')].map((row) => row.dataset.windSegment)
    expect(['all', 'upwind', 'reaching', 'downwind', 'unclassified'].map((filter) => option(filter).textContent))
      .toEqual(['All 4', 'Up 1', 'Reach 1', 'Down 0', 'Other 2'])
    expect(['all', 'upwind', 'reaching', 'downwind', 'unclassified'].map((filter) => option(filter).getAttribute('aria-label')))
      .toEqual(['All, 4 segments', 'Upwind, 1 segment', 'Reaching, 1 segment', 'Downwind, 0 segments', 'Unclassified, 2 segments'])
    expect(option('downwind').disabled).toBe(true)
    expect(option('upwind').disabled).toBe(false)
    expect(option('all').getAttribute('aria-pressed')).toBe('true')
    expect([...container.querySelectorAll('[data-wind-segment-comparison]')].map((cell) => cell.textContent)).toEqual(['Upwind', 'Mixed', '—', '—'])
    await act(async () => option('unclassified').click())
    expect(kinds()).toEqual(['unclassified', 'unclassified'])
    expect(option('unclassified').getAttribute('aria-pressed')).toBe('true')
    await render('a')
    expect(kinds()).toEqual(['unclassified', 'unclassified'])
    expect(container.querySelector('[data-wind-segment-comparison]')).toBeNull()
    await render('b')
    expect(option('all').getAttribute('aria-pressed')).toBe('true')
    expect(kinds()).toEqual(['unclassified', 'upwind', 'unclassified', 'reaching'])
    await act(async () => root.unmount())
    container.remove()
  })

  it('uses normal weight for classified rows and keeps the muted style only for Unclassified', () => {
    const markup = renderToStaticMarkup(<WindSegmentsList segments={segments} analysisWindow={null} onSegmentSelect={vi.fn()} filterResetKey="a" />)
    const rowClasses = [...markup.matchAll(/<tr class="([^"]+)" data-wind-segment="([a-z]+)"/g)].map((match) => [match[2], match[1]])
    expect(rowClasses).toEqual([
      ['unclassified', 'wind-segments__row wind-segments__row--secondary'],
      ['upwind', 'wind-segments__row'],
      ['unclassified', 'wind-segments__row wind-segments__row--secondary'],
      ['reaching', 'wind-segments__row'],
    ])
  })

  it('keeps a selected type with no segments selected and shows its empty state', async () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    const render = (listed: WindSegment[]) => act(async () => root.render(<WindSegmentsList
      segments={listed} analysisWindow={null} onSegmentSelect={vi.fn()} filterResetKey="a"
    />))
    await render(segments)
    const option = (filter: string) => container.querySelector<HTMLButtonElement>(`[data-wind-segment-filter="${filter}"]`)!
    await act(async () => option('upwind').click())
    // Recomputed segments (for example after a TWD change) without any Upwind one.
    await render([segments[3]])
    expect(option('upwind').textContent).toBe('Up 0')
    expect(option('upwind').getAttribute('aria-pressed')).toBe('true')
    expect(option('upwind').disabled).toBe(false)
    expect(option('downwind').disabled).toBe(true)
    expect(container.querySelector('[data-wind-segments-empty]')!.textContent).toBe('No Upwind segments for P')
    expect(container.querySelector('[data-wind-segment]')).toBeNull()
    await act(async () => option('all').click())
    expect([...container.querySelectorAll<HTMLTableRowElement>('[data-wind-segment]')].map((row) => row.dataset.windSegment)).toEqual(['reaching'])
    await act(async () => root.unmount())
    container.remove()
  })

  describe('as a selector (#280.1)', () => {
    const narrow = { start: t0 + 300_000, end: t0 + 670_000 }

    // The parent applies each committed segment as the Analysis Window, as the Viewer does.
    async function mount(initialWindow: { start: number, end: number }) {
      Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
      const container = document.createElement('div')
      document.body.append(container)
      const root = createRoot(container)
      let analysisWindow = initialWindow
      const onSegmentSelect = vi.fn((segment: AnalysisWindowRange) => {
        analysisWindow = { start: segment.start, end: segment.end }
      })
      const render = () => act(async () => root.render(<WindSegmentsList
        segments={segments} analysisWindow={analysisWindow} onSegmentSelect={onSegmentSelect} filterResetKey="a"
      />))
      await render()
      const filter = (kind: string) => container.querySelector<HTMLButtonElement>(`[data-wind-segment-filter="${kind}"]`)!
      const rows = () => [...container.querySelectorAll<HTMLTableRowElement>('[data-wind-segment]')]
      const buttons = () => [...container.querySelectorAll<HTMLButtonElement>('.wind-segments__filter-option')]
        .map((button) => [button.textContent, button.getAttribute('aria-label'), button.getAttribute('aria-pressed'), button.disabled])
      const times = () => rows().map((row) => row.querySelector('td:nth-child(2)')!.textContent)
      const pressed = () => rows().map((row) => row.querySelector('button')!.getAttribute('aria-pressed'))
      const select = async (index: number) => {
        await act(async () => rows()[index].querySelector('button')!.click())
        await render()
      }
      const dispose = async () => { await act(async () => root.unmount()); container.remove() }
      return { container, render, filter, rows, buttons, times, pressed, select, dispose, onSegmentSelect }
    }

    it('keeps the list, counts and type buttons when a row is selected, and commits the segment once', async () => {
      const view = await mount({ start: t0, end: t0 + 820_000 })
      await act(async () => view.filter('unclassified').click())
      const buttons = view.buttons()
      const times = view.times()
      expect(times).toHaveLength(2)
      await view.select(0)
      expect(view.onSegmentSelect).toHaveBeenCalledTimes(1)
      expect(view.onSegmentSelect).toHaveBeenCalledWith(segments[0])
      expect(view.buttons()).toEqual(buttons)
      expect(view.times()).toEqual(times)
      expect(view.pressed()).toEqual(['true', 'false'])
      // The next segment of the type is one action away.
      await view.select(1)
      expect(view.onSegmentSelect).toHaveBeenCalledTimes(2)
      expect(view.onSegmentSelect).toHaveBeenLastCalledWith(segments[2])
      expect(view.buttons()).toEqual(buttons)
      expect(view.pressed()).toEqual(['false', 'true'])
      await view.dispose()
    })

    it('always offers All and never a Reset, whatever the filter or window', async () => {
      const view = await mount(narrow)
      const first = () => view.container.querySelector<HTMLButtonElement>('.wind-segments__filter-option')!
      const expectAllFirst = () => {
        expect(first().textContent).toBe('All 4')
        expect(first().getAttribute('aria-label')).toBe('All, 4 segments')
        expect(view.container.querySelector('[data-wind-segments-reset]')).toBeNull()
        expect(view.container.textContent).not.toContain('Reset')
      }
      expectAllFirst()
      await act(async () => view.filter('reaching').click())
      expectAllFirst()
      await view.select(0)
      expectAllFirst()
      // All only changes the shown type; it never commits a window.
      await act(async () => first().click())
      expect(view.rows()).toHaveLength(4)
      expect(view.onSegmentSelect).toHaveBeenCalledTimes(1)
      await view.dispose()
    })

    it('does nothing when the already selected row is activated again', async () => {
      const view = await mount(narrow)
      expect(view.pressed()).toEqual(['false', 'true', 'false', 'false'])
      expect(view.rows()[1].classList.contains('wind-segments__row--current')).toBe(true)
      await view.select(1)
      await act(async () => view.rows()[1].querySelector<HTMLTableCellElement>('td:nth-child(2)')!.click())
      expect(view.onSegmentSelect).not.toHaveBeenCalled()
      await view.select(3)
      await view.select(3)
      expect(view.onSegmentSelect).toHaveBeenCalledTimes(1)
      await view.dispose()
    })
  })
})
