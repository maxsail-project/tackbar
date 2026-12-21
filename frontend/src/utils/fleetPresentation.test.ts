import { describe, expect, it } from 'vitest'
import type { FleetActivityResult, FleetProgressDelta, FleetReading } from './fleetAnalysis'
import { buildFleetChart, chartTicks, deriveFleetInsights, describeDelta, describeReading, isFleetSnapshotValid, plotPosition, segmentGeometry, type FleetLoad, type FleetRole, type FleetRow, type FleetSnapshotInputs } from './fleetPresentation'

const ok = (value: number): FleetReading => ({ status: 'comparable', value, reason: null })
const partial = (value: number): FleetReading => ({ status: 'partial', value, reason: null })
const missing: FleetReading = { status: 'unavailable', value: null, reason: 'no-samples' }
const evidence = {} as FleetActivityResult['evidence']
function row(id: string, role: FleetRole, v: { up?: FleetReading, down?: FleetReading, total?: FleetReading, dist?: FleetReading, sog?: FleetReading, delta?: FleetProgressDelta, load?: FleetLoad }): FleetRow {
  const up = v.up ?? missing
  const down = v.down ?? missing
  const total = v.total ?? (up.value !== null && down.value !== null ? ok(up.value + down.value) : missing)
  return {
    id, label: id.toUpperCase(), role, load: v.load ?? 'ready',
    result: { activityId: id, upwindProgressMeters: up, downwindProgressMeters: down, totalProgressMeters: total, distanceMeters: v.dist ?? missing, avgSogKnots: v.sog ?? missing, evidence },
    delta: v.delta ?? { status: 'unavailable', reason: 'row-not-comparable' },
  }
}

describe('fleet chart model', () => {
  const rows = [
    row('a', 'primary', { up: ok(100), down: ok(-30), delta: { status: 'reference' } }),
    row('b', 'comparison', { up: ok(-20), down: ok(50), delta: { status: 'comparable', meters: -40.4 } }),
    row('c', 'contextual', { up: ok(0), down: ok(0), delta: { status: 'comparable', meters: 0 } }),
    row('d', 'contextual', { up: partial(10), down: missing }),
    row('e', 'contextual', { load: 'loading' }),
  ]
  it('stacks signed progress on both sides of zero with one common metre scale and table order', () => {
    const chart = buildFleetChart('progress', rows)
    expect(chart.rows.map((r) => r.id)).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(chart.domain).toEqual({ min: -30, max: 100 })
    expect(chart.rows[0].segments).toEqual([{ part: 'upwind', from: 0, to: 100 }, { part: 'downwind', from: -30, to: 0 }])
    expect(chart.rows[1].segments).toEqual([{ part: 'upwind', from: -20, to: 0 }, { part: 'downwind', from: 0, to: 50 }])
    expect(chart.rows[0]).toMatchObject({ valueText: 'Total +70 m', detailText: 'Upwind +100 m · Downwind incl. Reach −30 m', total: 70 })
    expect(chart.rows[2].segments.every((s) => s.from === 0 && s.to === 0)).toBe(true)
    expect(chart.rows[2].state).toBe('bars')
    expect(chart.rows[3]).toMatchObject({ state: 'bars', partial: true })
    expect(chart.rows[4]).toMatchObject({ state: 'missing', segments: [], note: 'Track loading' })
    expect(chart.legend.map((l) => l.part)).toEqual(['upwind', 'downwind'])
  })
  it('draws delta diverging about zero, marks P as reference and leaves unavailable bar-less', () => {
    const chart = buildFleetChart('delta', rows)
    expect(chart.rows[0]).toMatchObject({ state: 'reference', segments: [], valueText: 'P reference' })
    expect(chart.rows[1].segments).toEqual([{ part: 'value', from: -40.4, to: 0 }])
    expect(chart.rows[2].segments).toEqual([{ part: 'value', from: 0, to: 0 }])
    expect(chart.rows[3]).toMatchObject({ state: 'missing', note: 'Total progress is not fully comparable' })
    expect(chart.domain).toEqual({ min: -40.4, max: 40.4 })
  })
  it('scales SOG and Distance from zero, distinguishing real zero, partial and missing', () => {
    const data = [
      row('a', 'primary', { sog: ok(5.25), dist: ok(0) }),
      row('b', 'contextual', { sog: partial(4), dist: partial(300) }),
      row('c', 'contextual', { sog: missing, dist: missing }),
    ]
    const sog = buildFleetChart('sog', data)
    expect(sog.domain).toEqual({ min: 0, max: 5.25 })
    expect(sog.rows.map((r) => r.valueText)).toEqual(['5.3 kt', '4.0 kt', '—'])
    expect(sog.rows[1].partial).toBe(true)
    expect(sog.rows[2]).toMatchObject({ state: 'missing', note: 'No track samples in the interval' })
    const dist = buildFleetChart('distance', data)
    expect(dist.domain).toEqual({ min: 0, max: 300 })
    expect(dist.rows[0]).toMatchObject({ state: 'bars', valueText: '0 m', segments: [{ part: 'value', from: 0, to: 0 }] })
    expect(dist.rows[2].segments).toEqual([])
  })
})

describe('fleet chart geometry', () => {
  const asymmetric = { kind: 'progress' as const, domain: { min: -30, max: 100 } }
  it('uses one numeric transform for bars and axis ticks over the same 0–100 plot region', () => {
    expect(plotPosition(asymmetric.domain, -30)).toBe(0)
    expect(plotPosition(asymmetric.domain, 100)).toBe(100)
    expect(plotPosition(asymmetric.domain, 0)).toBeCloseTo(23.0769, 3)
    expect(plotPosition(asymmetric.domain, 1000)).toBe(100)
    const ticks = chartTicks(asymmetric)
    expect(ticks.map((t) => [t.label, t.anchor])).toEqual([['−30 m', 'start'], ['0 m', 'middle'], ['+100 m', 'end']])
    const up = segmentGeometry(asymmetric.domain, { part: 'upwind', from: 0, to: 100 })
    const down = segmentGeometry(asymmetric.domain, { part: 'downwind', from: -30, to: 0 })
    expect(ticks[1].position).toBe(up.x)
    expect(ticks[1].position).toBe(down.x + down.width)
    expect(ticks[2].position).toBe(up.x + up.width)
    expect(ticks[0].position).toBe(down.x)
  })
  it('puts the zero tick label first when an end label would overprint it', () => {
    expect(chartTicks({ kind: 'progress', domain: { min: -5, max: 100 } }).map((t) => t.label)).toEqual(['0 m', '+100 m'])
    expect(chartTicks({ kind: 'progress', domain: { min: 0, max: 100 } }).map((t) => t.label)).toEqual(['0 m', '+100 m'])
  })
  it('builds a symmetric zero-centred Delta vs P domain and zero-based non-negative scales', () => {
    const delta = buildFleetChart('delta', [
      row('a', 'primary', { delta: { status: 'reference' } }),
      row('b', 'contextual', { delta: { status: 'comparable', meters: -40 } }),
      row('c', 'contextual', { delta: { status: 'comparable', meters: 10 } }),
      row('d', 'contextual', { load: 'error' }),
    ])
    expect(delta.domain).toEqual({ min: -40, max: 40 })
    expect(chartTicks(delta).map((t) => [t.label, t.position])).toEqual([['−40 m', 0], ['P · 0 m', 50], ['+40 m', 100]])
    expect(plotPosition(delta.domain, 0)).toBe(50)
    expect(buildFleetChart('delta', [row('a', 'primary', { delta: { status: 'reference' } })]).domain).toEqual({ min: -1, max: 1 })
    const sog = buildFleetChart('sog', [row('a', 'primary', { sog: ok(5) }), row('b', 'contextual', { sog: ok(2.5) })])
    expect(chartTicks(sog).map((t) => [t.label, t.position])).toEqual([['0.0 kt', 0], ['5.0 kt', 100]])
    const dist = buildFleetChart('distance', [row('a', 'primary', { dist: ok(800) })])
    expect(chartTicks(dist).map((t) => t.label)).toEqual(['0 m', '800 m'])
    expect(segmentGeometry(dist.domain, dist.rows[0].segments[0])).toEqual({ x: 0, width: 100 })
  })
  it('carries the net Total marker and distinguishes missing, reference and real zero', () => {
    const chart = buildFleetChart('progress', [
      row('a', 'primary', { up: ok(60), down: ok(-20) }),
      row('b', 'contextual', { up: ok(0), down: ok(0) }),
      row('c', 'contextual', {}),
    ])
    expect(chart.rows.map((r) => r.total)).toEqual([40, 0, null])
    expect(chart.rows.map((r) => r.state)).toEqual(['bars', 'bars', 'missing'])
    expect(chart.rows[2].segments).toEqual([])
  })
})

describe('fleet quality by exception', () => {
  it('reports no reason for normal values and metric-specific reasons otherwise', () => {
    expect(describeReading(ok(1), 'ready')).toEqual({ state: 'value', reason: null })
    expect(describeReading(partial(1), 'ready').state).toBe('partial')
    expect(describeReading(missing, 'ready')).toEqual({ state: 'unavailable', reason: 'No track samples in the interval' })
    expect(describeReading(ok(1), 'error')).toEqual({ state: 'error', reason: 'Track could not be loaded' })
    expect(describeDelta({ status: 'reference' }, 'ready').state).toBe('reference')
    expect(describeDelta({ status: 'unavailable', reason: 'no-reference' }, 'ready').reason).toBe('No Primary reference')
  })
})

describe('fleet insights', () => {
  it('names the most accumulated Total with its split, deltas, SOG and distance extremes', () => {
    const rows = [
      row('a', 'primary', { up: ok(100), down: ok(0), delta: { status: 'reference' }, sog: ok(5), dist: ok(1000) }),
      row('b', 'comparison', { up: ok(150), down: ok(-20), delta: { status: 'comparable', meters: 30 }, sog: ok(5.4), dist: ok(900) }),
      row('c', 'contextual', { up: ok(60), down: ok(0), delta: { status: 'comparable', meters: -40 }, sog: partial(9), dist: partial(5000) }),
      row('d', 'contextual', { up: ok(100.2), down: ok(0), delta: { status: 'comparable', meters: 0.2 }, sog: ok(4.2), dist: ok(1100) }),
    ]
    expect(deriveFleetInsights(rows).map((i) => i.text)).toEqual([
      'Most accumulated progress: C B, +130 m; Upwind +150 m, Downwind incl. Reach −20 m.',
      'Gains versus P: C B (+30 m).',
      'Losses versus P: C (−40 m).',
      'Level with P at displayed precision: D.',
      'Highest average SOG: C B (5.4 kt).',
      'Longest distance: D (1100 m). Shortest distance: C B (900 m).',
    ])
  })
  it('discloses ties and insufficient evidence without false extrema or self-comparison', () => {
    const tied = [
      row('a', 'primary', { up: ok(50), down: ok(0), delta: { status: 'reference' }, sog: ok(5.01), dist: ok(100.2) }),
      row('b', 'contextual', { up: ok(50.3), down: ok(0), delta: { status: 'comparable', meters: 0.3 }, sog: ok(5.04), dist: ok(99.8) }),
    ]
    const text = deriveFleetInsights(tied).map((i) => i.text)
    expect(text[0]).toBe('Total progress is level across 2 comparable Activities (+50 m).')
    expect(text).toContain('Average SOG is level across 2 comparable Activities (5.0 kt).')
    expect(text).toContain('Distance is level across 2 comparable Activities (100 m).')
    const single = deriveFleetInsights([row('a', 'primary', { up: ok(1), down: ok(1), delta: { status: 'reference' }, sog: ok(5), dist: ok(9) }), row('b', 'contextual', { load: 'error' })]).map((i) => i.text)
    expect(single).toEqual([
      'Total progress: not enough comparable Activities to compare.',
      'Versus P: no comparable Total progress delta available.',
      'Average SOG: not enough comparable Activities to compare.',
      'Distance: not enough comparable Activities to compare.',
    ])
  })
  it('excludes partial and unavailable readings per metric', () => {
    const rows = [
      row('a', 'primary', { up: ok(1), down: ok(1), total: partial(2), delta: { status: 'reference' }, sog: ok(5), dist: ok(9) }),
      row('b', 'contextual', { up: ok(1), down: ok(1), sog: partial(8), dist: ok(10) }),
      row('c', 'contextual', { up: ok(1), down: ok(2), sog: ok(6), dist: ok(11) }),
    ]
    const text = deriveFleetInsights(rows).map((i) => i.text)
    expect(text[0]).toBe('Most accumulated progress: C, +3 m; Upwind +1 m, Downwind incl. Reach +2 m.')
    expect(text[1]).toBe('Versus P: no comparable Total progress delta available.')
    expect(text).toContain('Highest average SOG: C (6.0 kt).')
    expect(text).toContain('Longest distance: C (11 m). Shortest distance: P A (9 m).')
  })
})

describe('fleet snapshot validity', () => {
  const samples = [{}]
  const inputs: FleetSnapshotInputs = { scope: 'pause', start: 1, windowEnd: 9, windKey: 'w', primaryId: 'a', comparisonId: null, ids: ['a', 'b'], labels: ['A', 'B'], loads: ['primary:ready', 'contextual:ready'], samples: [samples, samples] }
  it('stays valid only while every input is identical', () => {
    expect(isFleetSnapshotValid(inputs, { ...inputs })).toBe(true)
    const changes: Partial<FleetSnapshotInputs>[] = [
      { scope: 'window' }, { start: 2 }, { windowEnd: 8 }, { windKey: 'x' }, { primaryId: 'b' }, { comparisonId: 'b' },
      { ids: ['a'] }, { labels: ['A', 'B #2'] }, { labels: ['A2', 'B'] }, { loads: ['primary:ready', 'contextual:error'] }, { samples: [samples, [{}]] },
    ]
    for (const change of changes) expect(isFleetSnapshotValid(inputs, { ...inputs, ...change })).toBe(false)
  })
})
