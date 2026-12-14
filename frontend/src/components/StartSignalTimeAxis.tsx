import { useEffect, useMemo, useRef, useState } from 'react'
import type { AnalysisWindowRange } from '../utils/analysisWindow'
import { formatGpsTime } from '../utils/replay'
import { buildStartTimelineTicks, startTimelineLabelOffsets } from '../utils/startTimeline'

export interface StartSignalTimeReference {
  gunTime: number
  range: AnalysisWindowRange
}

/** The D8 graduation, measured against the same plot width as each signal's SVG. */
export default function StartSignalTimeAxis({ gunTime, range }: { gunTime: number, range: AnalysisWindowRange }) {
  const axisRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(320)
  const ticks = useMemo(() => buildStartTimelineTicks(gunTime, range), [gunTime, range.start, range.end])
  const labels = startTimelineLabelOffsets(ticks, width)

  useEffect(() => {
    const element = axisRef.current
    if (!element) return
    const measure = () => { if (element.clientWidth > 0) setWidth(element.clientWidth) }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return <div ref={axisRef} className="start-signal-axis" aria-label="Start-relative time; UTC bounds">
    <div className="start-signal-axis__ticks">
      {ticks.map((tick) => <span key={tick.offsetMs} className={`start-signal-axis__tick${tick.positionPercent === 0 ? ' start-signal-axis__tick--left' : tick.positionPercent === 100 ? ' start-signal-axis__tick--right' : ''}`}
        data-start-signal-tick={tick.label} style={{ left: `${tick.positionPercent}%` }}>
        {labels.has(tick.offsetMs) && <span className="start-signal-axis__tick-label">{tick.label}</span>}
      </span>)}
    </div>
    <div className="start-signal-axis__utc">
      <time dateTime={new Date(range.start).toISOString()}>{formatGpsTime(range.start)} UTC</time>
      <time dateTime={new Date(range.end).toISOString()}>{formatGpsTime(range.end)} UTC</time>
    </div>
  </div>
}
