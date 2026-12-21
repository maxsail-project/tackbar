import type { CSSProperties } from 'react'
import { ACTIVITY_COLORS } from '../config/activityColors'
import { formatSignedMeters, type FleetChartModel } from '../utils/fleetPresentation'
import { formatSog } from '../utils/numberFormat'

const VIEW_WIDTH = 100

/** Native SVG/CSS horizontal bars; one shared scale per chart, rows in table order. */
export default function FleetChart({ model }: { model: FleetChartModel }) {
  const { min, max } = model.domain
  const x = (value: number) => ((value - min) / (max - min)) * VIEW_WIDTH
  const scaleLabel = (value: number) => model.kind === 'sog' ? formatSog(value) : model.kind === 'distance' ? `${Math.round(value)} m` : value === 0 ? '0 m' : formatSignedMeters(value)
  return <figure className="fleet-chart" data-fleet-chart={model.kind}>
    <figcaption>{model.title}</figcaption>
    {model.legend.length > 0 && <ul className="fleet-chart__legend" aria-label="Legend">
      {model.legend.map((item) => <li key={item.part}><svg width="14" height="10" aria-hidden="true"><rect width="14" height="10" className={`fleet-chart__seg fleet-chart__seg--${item.part}`} style={{ fill: '#68777b' }} /></svg> {item.label}</li>)}
      <li><svg width="14" height="10" aria-hidden="true"><rect width="14" height="10" className="fleet-chart__seg fleet-chart__seg--partial" style={{ fill: 'transparent' }} /></svg> Dashed outline: observed part only</li>
    </ul>}
    <ul className="fleet-chart__rows">
      {model.rows.map((row) => <li key={row.id} data-fleet-chart-row={row.id} data-state={row.state} style={{ '--fleet-color': ACTIVITY_COLORS[row.role] } as CSSProperties}>
        <span className="fleet-chart__label"><span className="start-fleet__role" aria-hidden="true" style={{ color: ACTIVITY_COLORS[row.role] }}>{row.role === 'primary' ? 'P' : row.role === 'comparison' ? 'C' : '●'}</span> {row.label}</span>
        <svg className="fleet-chart__plot" viewBox={`0 0 ${VIEW_WIDTH} 10`} preserveAspectRatio="none" role="img" aria-label={`${row.label}: ${row.valueText}${row.partial ? ' (observed part only)' : ''}`}>
          {row.segments.map((segment) => segment.from === segment.to
            ? <line key={segment.part} className="fleet-chart__tick" x1={x(segment.from)} x2={x(segment.from)} y1="1" y2="9" />
            : <rect key={segment.part} className={`fleet-chart__seg fleet-chart__seg--${segment.part}${row.partial ? ' fleet-chart__seg--partial' : ''}`} x={x(segment.from)} width={x(segment.to) - x(segment.from)} y="2" height="6" />)}
          <line className="fleet-chart__zero" x1={x(0)} x2={x(0)} y1="0" y2="10" />
          {row.state === 'reference' && <line className="fleet-chart__reference" x1={x(0)} x2={x(0)} y1="1" y2="9" />}
        </svg>
        <span className="fleet-chart__value">{row.valueText}{row.partial && ' · observed only'}{row.state === 'missing' && row.note ? ` · ${row.note}` : ''}</span>
      </li>)}
    </ul>
    <div className="fleet-chart__scale" aria-hidden="true"><span>{scaleLabel(min)}</span>{min < 0 && max > 0 && <span>{scaleLabel(0)}</span>}<span>{scaleLabel(max)}</span></div>
  </figure>
}
