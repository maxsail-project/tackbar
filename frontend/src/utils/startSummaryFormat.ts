import { formatFixed, formatRounded, formatSog } from './numberFormat'
import type { StartActivityMetrics } from './startAnalysis'

/** Signed one-decimal value (`+2.5`, `−6.0`); a value that displays as zero stays unsigned. */
export function formatSignedOneDecimal(value: number | null) {
  if (value === null) return '—'
  const text = formatFixed(value, 1)
  return value > 0 && text !== '0.0' ? `+${text}` : text
}

/** #38 D16/D26 Cross: compact seconds and crossing SOG, without an end-tolerance marker. */
export function formatStartCross(seconds: number | null, sogKnots: number | null) {
  return seconds === null ? '—' : `${formatSignedOneDecimal(seconds)}s · ${formatSog(sogKnots)}`
}

/** #38 D16 Dist at the gun with its unit (`+15.8 m`). */
export function formatStartDistance(value: number | null) {
  return value === null ? '—' : `${formatSignedOneDecimal(value)} m`
}

/** #38 D16 Line position with its unit (`87%`, may be below 0 or above 100). */
export function formatStartLinePercent(value: number | null) {
  return value === null ? '—' : `${formatRounded(value)}%`
}

/** Summary value cells with accessible names spelling the units (#204). */
export function startSummaryCells(metrics: StartActivityMetrics) {
  const { crossSeconds, sogCrossKnots, distanceAtGunMeters, linePercent } = metrics
  return [
    {
      key: 'cross',
      text: formatStartCross(crossSeconds, sogCrossKnots),
      ariaLabel: crossSeconds === null
        ? 'Cross unavailable'
        : `Cross ${formatSignedOneDecimal(crossSeconds)} seconds, SOG ${sogCrossKnots === null ? 'unavailable' : `${formatFixed(sogCrossKnots, 1)} knots`}`,
    },
    {
      key: 'distance',
      text: formatStartDistance(distanceAtGunMeters),
      ariaLabel: `Distance to the line at the gun ${distanceAtGunMeters === null ? 'unavailable' : `${formatSignedOneDecimal(distanceAtGunMeters)} metres`}`,
    },
    {
      key: 'line',
      text: formatStartLinePercent(linePercent),
      ariaLabel: `Line position at the gun ${linePercent === null ? 'unavailable' : `${formatRounded(linePercent)} percent`}`,
    },
  ]
}

