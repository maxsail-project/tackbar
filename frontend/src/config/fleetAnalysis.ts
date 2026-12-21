/**
 * Fleet Analysis calculation constants (Issue #307). Movement threshold, sector limits, gap
 * threshold and near-boundary tolerance are reused from the existing wind and gap configuration.
 */
export const FLEET_ANALYSIS_CONFIG = {
  /** Minimum actual analysed interval; shorter intervals are `insufficient-duration` (#307 D7.11). */
  minAnalysisSeconds: 120,
} as const
