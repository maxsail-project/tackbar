// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { START_SEGMENT_AFTER_MS, START_SEGMENT_BEFORE_MS } from '../config/windContext'
import type { AnalysisWindowRange } from '../utils/analysisWindow'
import type { WindSegment } from '../utils/windSegments'
import WindSegmentsList, { buildStartSegments, formatWindSegmentCount } from './WindSegmentsSection'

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

  it('lists Segment, Time and Duration in page flow, with secondary Unclassified rows and the current window highlighted', () => {
    const markup = renderToStaticMarkup(<WindSegmentsList
      segments={segments} analysisWindow={{ start: t0, end: t0 + 820_000 }} onSegmentSelect={vi.fn()} filterResetKey="a"
    />)
    const content = text(markup)
    expect(content).toContain('P Time (UTC) Duration')
    expect(content).toContain('Unclassified 11:30:00–11:35:00 5m00s')
    expect(content).toContain('Upwind 11:35:00–11:41:10 6m10s')
    expect(content).toContain('Reaching 11:41:55–11:43:40 1m45s')
    // Table labels keep the full type names; the compact filter labels are separate.
    expect(text(markup.slice(markup.indexOf('<table')))).not.toMatch(/Pre-start|Reach |Other|partial/)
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
    expect(content).toContain('P Time (UTC) Duration C')
    expect(content).toContain('Unclassified 11:30:00–11:35:00 5m00s Unavailable')
    expect(content).toContain('Upwind 11:35:00–11:41:10 6m10s Upwind')
    expect(content).toContain('Unclassified 11:41:10–11:41:55 45s Mixed')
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

  it('lists all segments whatever the window, marks partial only overlapping ones and selects full segment bounds', async () => {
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

describe('WindSegmentsList Start entries (#280.2)', () => {
  const range = { start: t0, end: t0 + 820_000 }
  const gun = (label: string, seconds: number) => ({ label, time: t0 + seconds * 1_000 })
  // S1 covers 11:31:00–11:38:00; S2 covers 11:35:00–11:42:00 and starts with the Upwind segment.
  const starts = [gun('S1', 360), gun('S2', 600)]

  async function mount(initial: Partial<Parameters<typeof WindSegmentsList>[0]> = {}) {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    let props: Parameters<typeof WindSegmentsList>[0] = {
      segments, sessionStarts: starts, availableRange: range, analysisWindow: range, filterResetKey: 'a',
      onSegmentSelect: () => undefined, ...initial,
    }
    // The parent applies each committed range as the Analysis Window, as the Viewer does.
    const onSegmentSelect = vi.fn((selected: AnalysisWindowRange) => {
      props = { ...props, analysisWindow: { start: selected.start, end: selected.end } }
    })
    const render = async (next: Partial<Parameters<typeof WindSegmentsList>[0]> = {}) => {
      props = { ...props, ...next }
      await act(async () => root.render(<WindSegmentsList {...props} onSegmentSelect={onSegmentSelect} />))
    }
    await render()
    const rows = () => [...container.querySelectorAll<HTMLTableRowElement>('[data-wind-segment]')]
    const kinds = () => rows().map((row) => row.dataset.windSegment)
    const cell = (row: HTMLTableRowElement, column: number) => row.querySelector(`td:nth-child(${column})`)!.textContent
    const options = () => [...container.querySelectorAll<HTMLButtonElement>('.wind-segments__filter-option')]
    const option = (filter: string) => container.querySelector<HTMLButtonElement>(`[data-wind-segment-filter="${filter}"]`)!
    const pressed = () => rows().map((row) => row.querySelector('button')!.getAttribute('aria-pressed'))
    const click = async (element: HTMLElement) => { await act(async () => element.click()); await render() }
    const dispose = async () => { await act(async () => root.unmount()); container.remove() }
    return { container, render, rows, kinds, cell, options, option, pressed, click, dispose, onSegmentSelect }
  }

  it('builds one entry per Session Start from five minutes before to two minutes after the gun', () => {
    expect(START_SEGMENT_BEFORE_MS).toBe(300_000)
    expect(START_SEGMENT_AFTER_MS).toBe(120_000)
    expect(buildStartSegments(starts, range)).toEqual([
      { label: 'S1', start: t0 + 60_000, end: t0 + 480_000, clipped: false },
      { label: 'S2', start: t0 + 300_000, end: t0 + 720_000, clipped: false },
    ])
    expect(buildStartSegments(starts, null)).toEqual([])
    expect(buildStartSegments([], range)).toEqual([])
  })

  it('clips an entry to the available range and drops a Start with no time inside it', () => {
    expect(buildStartSegments([gun('before', 100), gun('after', 800), gun('exact', 300), gun('exact-end', 700)], range)).toEqual([
      { label: 'before', start: t0, end: t0 + 220_000, clipped: true },
      { label: 'after', start: t0 + 500_000, end: t0 + 820_000, clipped: true },
      { label: 'exact', start: t0, end: t0 + 420_000, clipped: false },
      { label: 'exact-end', start: t0 + 400_000, end: t0 + 820_000, clipped: false },
    ])
    // Entirely outside, including intervals that only touch an end of the range.
    expect(buildStartSegments([gun('a', -120), gun('b', -1_000), gun('c', 1_120), gun('d', 2_000)], range)).toEqual([])
  })

  it('marks a clipped entry partial with the existing hint and accessible-name suffix', async () => {
    const view = await mount({ sessionStarts: [gun('S1', 100), gun('S2', 2_000)] })
    expect(view.kinds().filter((kind) => kind === 'start')).toHaveLength(1)
    const row = view.rows()[0]
    expect(row.dataset.windSegmentPartial).toBe('true')
    expect(row.querySelector('.wind-segments__partial')!.textContent).toBe('partial')
    expect(row.querySelector('button')!.getAttribute('aria-label'))
      .toBe('Set Analysis Window to Start segment 11:30:00–11:33:40 UTC, partly outside the current window')
    await view.click(row.querySelector('button')!)
    expect(view.onSegmentSelect).toHaveBeenCalledWith({ start: t0, end: t0 + 220_000 })
    // Still clipped while it is the selected window.
    expect(view.rows()[0].dataset.windSegmentPartial).toBe('true')
    expect(view.pressed()[0]).toBe('true')
    await view.dispose()
  })

  it('applies the overlap rule for partial to an unclipped entry too', async () => {
    const view = await mount()
    const startRow = () => view.rows().filter((row) => row.dataset.windSegment === 'start')[0]
    expect(startRow().dataset.windSegmentPartial).toBeUndefined()
    await view.render({ analysisWindow: { start: t0 + 400_000, end: t0 + 700_000 } })
    expect(startRow().dataset.windSegmentPartial).toBe('true')
    await view.render({ analysisWindow: { start: t0 + 750_000, end: t0 + 800_000 } })
    expect(startRow().dataset.windSegmentPartial).toBeUndefined()
    await view.dispose()
  })

  it('adds Start rows sorted by start time without changing the wind segments', async () => {
    const original = structuredClone(segments)
    const view = await mount()
    expect(view.kinds()).toEqual(['unclassified', 'start', 'start', 'upwind', 'unclassified', 'reaching'])
    expect(view.rows().map((row) => view.cell(row, 2))).toEqual([
      '11:30:00–11:35:00', '11:31:00–11:38:00', '11:35:00–11:42:00',
      '11:35:00–11:41:10', '11:41:10–11:41:55', '11:41:55–11:43:40',
    ])
    expect(view.cell(view.rows()[1], 1)).toBe('Start')
    expect(view.cell(view.rows()[1], 3)).toBe('7m00s')
    const button = view.rows()[1].querySelector('button')!
    expect(button.getAttribute('aria-label')).toBe('Set Analysis Window to Start segment 11:31:00–11:38:00 UTC')
    expect(button.classList.contains('wind-segments__label--muted')).toBe(false)
    expect(view.rows()[1].classList.contains('wind-segments__row--secondary')).toBe(false)
    expect(segments).toEqual(original)
    await view.dispose()
  })

  it('offers Start right after All only with Start entries, counting them in All', async () => {
    const view = await mount()
    expect(view.options().map((button) => button.textContent))
      .toEqual(['All 6', 'Start 2', 'Up 1', 'Reach 1', 'Down 0', 'Other 2'])
    expect(view.option('all').getAttribute('aria-label')).toBe('All, 6 segments')
    expect(view.option('start').getAttribute('aria-label')).toBe('Start, 2 segments')
    expect(view.option('start').getAttribute('aria-pressed')).toBe('false')
    await view.click(view.option('start'))
    expect(view.option('start').getAttribute('aria-pressed')).toBe('true')
    expect(view.kinds()).toEqual(['start', 'start'])
    await view.click(view.option('upwind'))
    expect(view.kinds()).toEqual(['upwind'])
    await view.render({ sessionStarts: [starts[0]] })
    expect(view.option('start').textContent).toBe('Start 1')
    expect(view.option('start').getAttribute('aria-label')).toBe('Start, 1 segment')
    await view.render({ sessionStarts: [] })
    expect(view.option('start')).toBeNull()
    expect(view.option('all').textContent).toBe('All 4')
    await view.dispose()
  })

  it('resets the Start selection to All on a new Primary and when no Start entry remains', async () => {
    const view = await mount()
    await view.click(view.option('start'))
    await view.render({ filterResetKey: 'b' })
    expect(view.option('all').getAttribute('aria-pressed')).toBe('true')
    expect(view.rows()).toHaveLength(6)
    await view.click(view.option('start'))
    await view.render({ availableRange: { start: t0 + 800_000, end: t0 + 820_000 }, sessionStarts: [gun('S1', 360)] })
    expect(view.option('start')).toBeNull()
    expect(view.option('all').getAttribute('aria-pressed')).toBe('true')
    expect(view.rows()).toHaveLength(4)
    expect(view.container.querySelector('[data-wind-segments-empty]')).toBeNull()
    await view.dispose()
  })

  it('shows — in the C column for Start rows and keeps wind classifications aligned', async () => {
    const view = await mount({ comparisonSegmentClassifications: ['unavailable', 'upwind', 'mixed', 'reaching'] })
    expect(view.rows().map((row) => view.cell(row, 4))).toEqual(['Unavailable', '—', '—', 'Upwind', 'Mixed', 'Reaching'])
    await view.click(view.option('start'))
    expect(view.rows().map((row) => view.cell(row, 4))).toEqual(['—', '—'])
    await view.click(view.option('unclassified'))
    expect(view.rows().map((row) => view.cell(row, 4))).toEqual(['Unavailable', 'Mixed'])
    await view.dispose()
  })

  it('commits a Start row once, highlights it and ignores re-activation', async () => {
    const view = await mount()
    await view.click(view.option('start'))
    const buttons = view.options().map((button) => button.textContent)
    await view.click(view.rows()[0].querySelector('button')!)
    expect(view.onSegmentSelect).toHaveBeenCalledTimes(1)
    expect(view.onSegmentSelect).toHaveBeenCalledWith({ start: t0 + 60_000, end: t0 + 480_000 })
    expect(view.pressed()).toEqual(['true', 'false'])
    expect(view.rows()[0].classList.contains('wind-segments__row--current')).toBe(true)
    expect(view.options().map((button) => button.textContent)).toEqual(buttons)
    await view.click(view.rows()[0].querySelector('button')!)
    await view.click(view.rows()[0].querySelector<HTMLTableCellElement>('td:nth-child(2)')!)
    expect(view.onSegmentSelect).toHaveBeenCalledTimes(1)
    await view.click(view.rows()[1].querySelector('button')!)
    expect(view.onSegmentSelect).toHaveBeenCalledTimes(2)
    expect(view.pressed()).toEqual(['false', 'true'])
    await view.dispose()
  })

  it('renders exactly the wind segment list without a Start entry', () => {
    const render = (props: Partial<Parameters<typeof WindSegmentsList>[0]>) => renderToStaticMarkup(<WindSegmentsList
      segments={segments} analysisWindow={range} onSegmentSelect={vi.fn()} filterResetKey="a"
      comparisonSegmentClassifications={['unavailable', 'upwind', 'mixed', 'reaching']} {...props}
    />)
    const baseline = render({})
    expect(baseline).not.toContain('data-wind-segment-filter="start"')
    expect(render({ sessionStarts: [], availableRange: range })).toBe(baseline)
    expect(render({ sessionStarts: [gun('S1', 2_000)], availableRange: range })).toBe(baseline)
  })
})
