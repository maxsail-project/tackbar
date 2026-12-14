// @vitest-environment jsdom
import { act } from 'react'
import { readFileSync } from 'node:fs'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { START_ANALYSIS_CONFIG } from '../config/startAnalysis'
import type { AnalysisWindowRange } from '../utils/analysisWindow'
import { UNAVAILABLE_START_METRICS, type StartAnalysisRow, type StartDetailTable } from '../utils/startAnalysis'
import { START_FIXTURE_GUN } from '../utils/startAnalysisTestFixtures'
import { buildStartIntervals } from '../utils/startIntervals'
import StartAnalysisSection, {
  formatStartCross,
  formatStartDetailHeading,
  formatStartDetailValue,
  formatStartDistance,
  formatStartFavoured,
  formatStartLinePercent,
  formatStartOffset,
  formatStartTimingNote,
  formatStartUpwindLead,
} from './StartAnalysisSection'

const offsetsSeconds = START_ANALYSIS_CONFIG.detailOffsetsSeconds
const [sog, distance, hdg, cog, heel, windwardGap] = START_ANALYSIS_CONFIG.detailIndicators
const series = (value: number | null) => offsetsSeconds.map(() => value)

/** S1 detail with a Comparison: HDG not recorded for P, directions around north, signed Heel. */
const s1Detail: StartDetailTable = {
  offsetsSeconds,
  rows: [
    { indicator: sog, role: 'primary', values: [3, 4.5, 5, 6.04, null] },
    { indicator: sog, role: 'comparison', values: series(4) },
    { indicator: distance, role: 'primary', values: [45, 15, -5, 0.04, null] },
    { indicator: distance, role: 'comparison', values: series(-4.5) },
    { indicator: hdg, role: 'primary', values: series(null) },
    { indicator: hdg, role: 'comparison', values: series(359.6) },
    { indicator: cog, role: 'primary', values: series(359.4) },
    { indicator: cog, role: 'comparison', values: series(0.4) },
    { indicator: heel, role: 'primary', values: series(-12.6) },
    { indicator: heel, role: 'comparison', values: series(8.4) },
    { indicator: windwardGap, role: 'pair', values: [12.4, -3.6, 0.3, -0.4, null] },
  ],
}

const rows: StartAnalysisRow[] = [
  {
    label: 'S1',
    time: START_FIXTURE_GUN,
    shortTimingMs: 84_000,
    primary: { crossSeconds: 2.5, distanceAtGunMeters: 5, linePercent: 50.4, sogCrossKnots: 5.3 },
    comparison: { crossSeconds: -1.5, distanceAtGunMeters: -4.5, linePercent: -15.4, sogCrossKnots: null },
    detail: s1Detail,
    line: { lengthMeters: 200.4, wind: { source: 'modelled', biasDegrees: 5.4, favouredEnd: 'boat', advantageMeters: 18.8 } },
  },
  {
    label: 'S2',
    time: START_FIXTURE_GUN + 600_000,
    shortTimingMs: null,
    primary: { ...UNAVAILABLE_START_METRICS },
    comparison: { crossSeconds: null, distanceAtGunMeters: 73.66, linePercent: 130, sogCrossKnots: null },
    detail: { offsetsSeconds, rows: s1Detail.rows.map((row) => ({ ...row, values: series(null) })) },
    line: null,
  },
]

function withoutComparison(row: StartAnalysisRow): StartAnalysisRow {
  return { ...row, comparison: null, detail: { ...row.detail, rows: row.detail.rows.filter((detailRow) => detailRow.role === 'primary') } }
}

/** S1 at its start and S2 at its end: both endpoints are inside (#38 D15). */
const fullWindow = { start: START_FIXTURE_GUN, end: START_FIXTURE_GUN + 600_000 }

async function mount(sectionRows: StartAnalysisRow[], onSelect = vi.fn(), analysisWindow: AnalysisWindowRange | null = fullWindow) {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  const render = (range: AnalysisWindowRange | null) => act(async () => root.render(
    <StartAnalysisSection rows={sectionRows} analysisWindow={range} onSelect={onSelect} />,
  ))
  await render(analysisWindow)
  return { container, onSelect, render, unmount: async () => { await act(async () => root.unmount()); container.remove() } }
}

describe('START ANALYSIS formatting (#38.1, D16)', () => {
  it('formats Cross as signed compact seconds with SOG, Dist and Line with units, and states the short-timing fact', () => {
    expect([[7.44, 4.6], [-1.5, null], [0.04, 5], [-0.04, 5], [null, 4.6]].map(([seconds, knots]) => formatStartCross(seconds, knots)))
      .toEqual(['+7.4s · 4.6 kt', '−1.5s · —', '0.0s · 5.0 kt', '0.0s · 5.0 kt', '—'])
    expect([15.8, 73.66, -2.3, null].map(formatStartDistance)).toEqual(['+15.8 m', '+73.7 m', '−2.3 m', '—'])
    expect([87.4, -15.4, 130, null].map(formatStartLinePercent)).toEqual(['87%', '−15%', '130%', '—'])
    expect([84_000, 36_000, null].map(formatStartTimingNote)).toEqual(['⚠ Ends +1m24s', '⚠ Ends +36s', ''])
  })
})

describe('START ANALYSIS line bias presentation (#38 D20)', () => {
  const wind = (favouredEnd: 'pin' | 'boat' | 'square', source: 'modelled' | 'manual' = 'modelled') => ({
    lengthMeters: 286.6, wind: { source, biasDegrees: favouredEnd === 'pin' ? -7.6 : 0.2, favouredEnd, advantageMeters: 37.9 },
  })

  it('shows the favoured end by name, Square, or `—` without line or TWD', () => {
    expect([wind('pin'), wind('boat'), wind('square'), { lengthMeters: 286.6, wind: null }, null].map((line) => formatStartFavoured(line).text))
      .toEqual(['PIN', 'BOAT', 'Square', '—', '—'])
    expect(formatStartFavoured(wind('pin')).ariaLabel).toBe('Favoured end PIN')
  })

  it('extends the detailed heading with the line length, bias and wind source when available', () => {
    const heading = (line: StartAnalysisRow['line']) => formatStartDetailHeading({ label: 'S2', time: START_FIXTURE_GUN, line })
    expect(heading(wind('pin'))).toBe('S2 10:00:00 UTC · Line 287 m · PIN +8° (38 m) · TWD Modelled')
    expect(heading(wind('square', 'manual'))).toBe('S2 10:00:00 UTC · Line 287 m · Square · TWD Manual · Viewer')
    expect(heading({ lengthMeters: 286.6, wind: null })).toBe('S2 10:00:00 UTC · Line 287 m')
    expect(heading(null)).toBe('S2 10:00:00 UTC')
  })
})

describe('START ANALYSIS upwind lead (#38 D21)', () => {
  it('uses the unrounded gap for Level and names the leader at the 1 m boundary', () => {
    expect([-8.4, -1, -0.99, 0, 0.99, 1, 8.4, null].map((gap) => formatStartUpwindLead(gap).text))
      .toEqual(['C 8', 'C 1', 'Level', 'Level', 'Level', 'P 1', 'P 8', '—'])
  })
})

describe('START ANALYSIS table alignment (#38 D22)', () => {
  it('centres only Start table headers and values, with detailed indicator labels left aligned', () => {
    const css = readFileSync('src/styles.css', 'utf8')
    const startRules = css.slice(css.indexOf('/* #38 START ANALYSIS:'), css.indexOf('.wind-metric-table {'))
    expect(startRules).toMatch(/\.start-analysis-table th,\s*\.start-analysis-table td\s*\{[^}]*text-align: center/s)
    expect(startRules).toMatch(/\.start-analysis-table--detail th\.start-analysis-table__indicator\s*\{[^}]*text-align: left/s)
    expect(startRules).not.toMatch(/start-analysis-table__number\s*\{\s*text-align: right/)
  })
})

describe('compact Start panel (#284 D14)', () => {
  const courseRow = { ...rows[1], source: 'course' as const }

  it('retains the configured offset and value formatting', () => {
    expect(offsetsSeconds.map(formatStartOffset)).toEqual(['−15s', '−5s', 'Gun', '+5s', '+15s'])
    expect([5.04, null].map((value) => formatStartDetailValue(value, 'fixed1'))).toEqual(['5.0', '—'])
    expect([0.04, -2.46].map((value) => formatStartDetailValue(value, 'signed1'))).toEqual(['0.0', '−2.5'])
    expect([359.6, 359.4, 0.4].map((value) => formatStartDetailValue(value, 'direction'))).toEqual(['0', '359', '0'])
  })

  it('keeps source captions and shows all eligible Starts in chronological selector order', () => {
    const availableStarts = buildStartIntervals(rows, { start: START_FIXTURE_GUN - 300_000, end: START_FIXTURE_GUN + 720_000 })
    const container = document.createElement('div')
    container.innerHTML = renderToStaticMarkup(<StartAnalysisSection rows={[rows[0], courseRow]}
      analysisWindow={{ start: START_FIXTURE_GUN - 200_000, end: START_FIXTURE_GUN - 100_000 }}
      availableStarts={availableStarts} selectedStart={{ label: 'S1', time: START_FIXTURE_GUN }} onSelect={vi.fn()} />)
    expect(container.querySelector('[data-start-analysis-caption]')!.textContent).toBe('Starts from course and race timer · times UTC')
    const buttons = [...container.querySelectorAll<HTMLButtonElement>('.start-analysis-selector__button')]
    expect(buttons.map((button) => button.textContent)).toEqual(['S1 · 10:00:00 UTC', 'S2 · 10:10:00 UTC'])
    expect(buttons.map((button) => button.getAttribute('aria-pressed'))).toEqual(['true', 'false'])
    expect(buttons[1].getAttribute('aria-label')).toContain('Course · Admin')
    expect(container.querySelector('[data-start-selected-header]')!.textContent).toContain('Line 200 m · BOAT +5° (19 m) · TWD Modelled')
    expect(container.querySelector('[data-start-selected-header]')!.textContent).toContain('⚠ Ends +1m24s')
    expect(container.querySelector('[data-start-analysis-detail]')).toBeNull()
    expect(container.querySelector('table[aria-label="Start summary"]')).toBeNull()
  })

  it('retains the passive single Start without navigation, with Detail collapsed', async () => {
    const onSelect = vi.fn()
    const mounted = await mount([rows[0]], onSelect)
    await act(async () => mounted.container.querySelector<HTMLButtonElement>('.maneuver-section__collapse')!.click())
    expect(mounted.container.querySelector('[data-start-analysis-row="S1"]')!.getAttribute('aria-pressed')).toBe('true')
    expect(mounted.container.querySelector('[data-start-selected-header]')).not.toBeNull()
    expect(mounted.container.querySelector('[data-start-analysis-detail]')).toBeNull()
    expect(onSelect).not.toHaveBeenCalled()
    await mounted.unmount()
  })

  it('activates and switches Starts with native keyboard buttons', async () => {
    const mounted = await mount(rows)
    await act(async () => mounted.container.querySelector<HTMLButtonElement>('.maneuver-section__collapse')!.click())
    const select = (label: string) => mounted.container.querySelector<HTMLButtonElement>('[data-start-analysis-row="' + label + '"]')!
    expect(select('S1').getAttribute('aria-pressed')).toBe('false')
    await act(async () => select('S2').click())
    expect(mounted.onSelect).toHaveBeenLastCalledWith({ label: 'S2', time: START_FIXTURE_GUN + 600_000 })
    expect(select('S2').getAttribute('aria-pressed')).toBe('true')
    await act(async () => select('S1').click())
    expect(mounted.onSelect).toHaveBeenLastCalledWith({ label: 'S1', time: START_FIXTURE_GUN })
    expect(select('S1').getAttribute('aria-pressed')).toBe('true')
    await mounted.unmount()
  })

  it('returns to P/C scope when another Start is selected', async () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
    const container = document.createElement('div')
    const root = createRoot(container)
    await act(async () => root.render(<StartAnalysisSection rows={rows} analysisWindow={fullWindow} onSelect={vi.fn()}
      fleet={{ activities: [], tracks: new Map(), lines: [], primaryId: 'p', comparisonId: null, onCompare: vi.fn() }} />))
    await act(async () => container.querySelector<HTMLButtonElement>('.maneuver-section__collapse')!.click())
    await act(async () => container.querySelector<HTMLButtonElement>('[data-start-analysis-row="S1"]')!.click())
    await act(async () => container.querySelector<HTMLButtonElement>('.start-fleet__controls button:last-child')!.click())
    expect(container.querySelector('.start-fleet__controls button:last-child')!.getAttribute('aria-pressed')).toBe('true')
    await act(async () => container.querySelector<HTMLButtonElement>('[data-start-analysis-row="S2"]')!.click())
    expect(container.querySelector('.start-fleet__controls button:first-child')!.getAttribute('aria-pressed')).toBe('true')
    await act(async () => root.unmount())
  })

  it('keeps empty availability and no-Start states', () => {
    const unavailable = document.createElement('div')
    unavailable.innerHTML = renderToStaticMarkup(<StartAnalysisSection rows={rows} analysisWindow={fullWindow} availableStarts={[]} onSelect={vi.fn()} />)
    expect(unavailable.textContent).toContain('No available Start')
    expect(unavailable.querySelector('.start-analysis-selector__button')).toBeNull()
    expect(renderToStaticMarkup(<StartAnalysisSection rows={[]} analysisWindow={fullWindow} onSelect={vi.fn()} />)).toBe('')
  })

  it('shows Detail on demand with unchanged offsets and hides only all-null groups', async () => {
    const modified = { ...rows[0], detail: { ...s1Detail, rows: s1Detail.rows.map((row) => row.indicator.id === 'heel' || row.indicator.id === 'windwardGap'
      ? { ...row, values: series(null) } : row) } }
    const mounted = await mount([modified])
    await act(async () => mounted.container.querySelector<HTMLButtonElement>('.maneuver-section__collapse')!.click())
    const detailButton = mounted.container.querySelector<HTMLButtonElement>('.start-analysis-detail-disclosure > button')!
    expect(detailButton.getAttribute('aria-expanded')).toBe('false')
    await act(async () => detailButton.click())
    const table = mounted.container.querySelector('[data-start-analysis-detail] table')!
    expect([...table.querySelectorAll('thead th')].map((cell) => cell.textContent)).toEqual(['Indicator', 'Activity', '−15s', '−5s', 'Gun', '+5s', '+15s'])
    expect([...table.querySelectorAll('tbody')].map((group) => group.getAttribute('data-start-detail-indicator'))).toEqual(['sog', 'distance', 'hdg', 'cog'])
    expect(table.querySelectorAll('[data-start-detail-indicator="hdg"] tr')).toHaveLength(2)
    expect(table.querySelector('[data-start-detail-indicator="distance"]')!.textContent).toContain('0.0')
    expect(table.querySelector('h3')).toBeNull()
    await mounted.unmount()
  })

  it('shows pair-only Lead only with an available value, and retains P rows without Comparison', async () => {
    const mounted = await mount([rows[0]])
    await act(async () => mounted.container.querySelector<HTMLButtonElement>('.maneuver-section__collapse')!.click())
    await act(async () => mounted.container.querySelector<HTMLButtonElement>('.start-analysis-detail-disclosure > button')!.click())
    expect(mounted.container.querySelector('[data-start-detail-indicator="windwardGap"]')).not.toBeNull()
    await mounted.unmount()
    const solo = await mount([withoutComparison(rows[0])])
    await act(async () => solo.container.querySelector<HTMLButtonElement>('.maneuver-section__collapse')!.click())
    await act(async () => solo.container.querySelector<HTMLButtonElement>('.start-analysis-detail-disclosure > button')!.click())
    expect(solo.container.querySelector('[data-start-detail-indicator="windwardGap"]')).toBeNull()
    expect(solo.container.querySelectorAll('[data-start-detail-indicator="sog"] tr')).toHaveLength(1)
    await solo.unmount()
  })
})
