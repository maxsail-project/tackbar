import { useLayoutEffect, useRef, type CSSProperties } from 'react'
import { ACTIVITY_COLORS } from '../config/activityColors'
import { PLOT_WIDTH, chartTicks, plotPosition, segmentGeometry, type FleetChartModel } from '../utils/fleetPresentation'

/**
 * Native SVG/CSS horizontal bars. Bar geometry and axis ticks come from the same pure transform
 * (`plotPosition`) over the same plot region: each row's plot cell and the axis cell share one grid
 * template, so a tick at N% sits exactly under a bar edge at N%. Rows keep the table order.
 */
export default function FleetChart({ model }: { model: FleetChartModel }) {
  const { domain } = model
  const ticks = chartTicks(model)
  const zero = plotPosition(domain, 0)
  const anyPartial = model.rows.some((row) => row.partial)
  const hasReference = model.rows.some((row) => row.state === 'reference')
  const zeroVisible = domain.min <= 0 && domain.max >= 0
  const axisRef = useRef<HTMLDivElement>(null)
  // Measure actual text rather than assuming a percentage gap will fit every font/plot width.
  // Only vertical label lanes change; ticks, bars and zero retain their numeric coordinates.
  useLayoutEffect(() => {
    const axis = axisRef.current
    if (!axis) return
    let active = true
    const layout = () => {
      if (!active || axis.getBoundingClientRect().width === 0) return
      const laneEnds: number[] = []
      let bottom = 0
      axis.querySelectorAll<HTMLElement>('.fleet-chart__tick-label').forEach((label) => {
        const bounds = label.getBoundingClientRect()
        let lane = laneEnds.findIndex((right) => right + 6 <= bounds.left)
        if (lane === -1) lane = laneEnds.length
        laneEnds[lane] = bounds.right
        const top = 4 + lane * (bounds.height + 3)
        label.style.top = `${top}px`
        bottom = Math.max(bottom, top + bounds.height + 4)
      })
      axis.style.height = `${bottom}px`
    }
    layout()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(layout)
    observer?.observe(axis)
    void document.fonts?.ready.then(layout)
    return () => { active = false; observer?.disconnect() }
  }, [model.kind, domain.min, domain.max])
  return <figure className="fleet-chart" data-fleet-chart={model.kind} aria-label={model.title}>
    {(model.legend.length > 0 || anyPartial || hasReference) && <ul className="fleet-chart__legend" aria-label="Legend">
      {model.legend.map((item) => <li key={item.part}><svg width="14" height="10" aria-hidden="true"><rect width="14" height="10" className={`fleet-chart__seg fleet-chart__seg--${item.part}`} /></svg> {item.label}</li>)}
      {model.kind === 'progress' && <li><svg width="14" height="10" aria-hidden="true"><line x1="7" x2="7" y1="0" y2="10" className="fleet-chart__total" /></svg> Total</li>}
      {anyPartial && <li><svg width="14" height="10" aria-hidden="true"><rect width="14" height="10" className="fleet-chart__seg fleet-chart__seg--partial" style={{ fill: 'transparent' }} /></svg> Partial<span className="fleet-analysis__sr-only">: observed part only</span></li>}
      {hasReference && <li><svg width="14" height="10" aria-hidden="true"><line x1="7" x2="7" y1="0" y2="10" className="fleet-chart__reference" /></svg> P reference (0)</li>}
    </ul>}
    <ul className="fleet-chart__rows">
      {model.rows.map((row) => <li key={row.id} data-fleet-chart-row={row.id} data-state={row.state} style={{ '--fleet-color': ACTIVITY_COLORS[row.role] } as CSSProperties}>
        <span className="fleet-chart__label"><span className="start-fleet__role" aria-hidden="true" style={{ color: ACTIVITY_COLORS[row.role] }}>{row.role === 'primary' ? 'P' : row.role === 'comparison' ? 'C' : '●'}</span> {row.label}</span>
        <svg className={`fleet-chart__plot${row.state === 'missing' ? ' fleet-chart__plot--missing' : ''}`} viewBox={`0 0 ${PLOT_WIDTH} 10`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
          {row.state !== 'missing' && zeroVisible && <line className="fleet-chart__zero" x1={zero} x2={zero} y1="0" y2="10" />}
          {row.segments.map((segment) => {
            if (segment.from === segment.to) {
              // A real zero contribution: a short marker at zero; the two families use the two halves.
              const x = plotPosition(domain, segment.from)
              const y1 = segment.part === 'downwind' ? 5 : 1
              const y2 = segment.part === 'upwind' ? 5 : 9
              return <line key={segment.part} className={`fleet-chart__tick fleet-chart__tick--${segment.part}${row.partial ? ' fleet-chart__tick--partial' : ''}`} x1={x} x2={x} y1={y1} y2={y2} />
            }
            const { x, width } = segmentGeometry(domain, segment)
            return <rect key={segment.part} className={`fleet-chart__seg fleet-chart__seg--${segment.part}${row.partial ? ' fleet-chart__seg--partial' : ''}`} x={x} width={width} y="2" height="6" />
          })}
          {row.total !== null && <line className="fleet-chart__total" x1={plotPosition(domain, row.total)} x2={plotPosition(domain, row.total)} y1="0.5" y2="9.5" />}
          {row.state === 'reference' && <line className="fleet-chart__reference" x1={zero} x2={zero} y1="0.5" y2="9.5" />}
        </svg>
        <span className="fleet-chart__value">
          {row.valueText}
          {row.partial && <small>Partial</small>}
          {row.state === 'missing' && row.note && <small>{row.note}</small>}
          {row.detailText && <span className="fleet-analysis__sr-only">{`${row.detailText}${row.partial ? ' (observed part only)' : ''}`}</span>}
        </span>
      </li>)}
    </ul>
    <div className="fleet-chart__axis" aria-hidden="true">
      <div className="fleet-chart__axis-plot" ref={axisRef}>
        {ticks.map((tick) => <span key={tick.value}><span className="fleet-chart__tick-mark" style={{ left: `${tick.position}%` }} /><span className={`fleet-chart__tick-label fleet-chart__tick-label--${tick.anchor}`} style={{ left: `${tick.position}%` }}>{tick.label}</span></span>)}
      </div>
    </div>
  </figure>
}
