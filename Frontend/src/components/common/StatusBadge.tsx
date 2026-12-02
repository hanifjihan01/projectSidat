import type { AnalysisState } from '../../types/analysis'

export function StatusBadge({ state }: { state: AnalysisState }) {
  return <span className={`status-badge ${state.toLowerCase()}`}><span />{state}</span>
}
