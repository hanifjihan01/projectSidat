import type { FishMeasurement } from '../../types/analysis'

export function DataTable({ rows }: { rows: FishMeasurement[] }) {
  return (
    <div className="table-wrap">
      <table className="measurement-table">
        <thead><tr><th>Fish ID</th><th>Species</th><th>Estimated Length (cm)</th><th>Estimated Weight (g)</th><th>Detection Time</th></tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id}><td>{row.id}</td><td><span className="species-dot" />{row.species}</td><td>{row.lengthCm.toFixed(1)}</td><td>{row.weightG}</td><td>{row.detectionTime}</td></tr>)}</tbody>
      </table>
    </div>
  )
}
