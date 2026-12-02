import { Activity, ArrowUpRight, Fish, Ruler, Scale } from 'lucide-react'
import { Bar, BarChart, ResponsiveContainer } from 'recharts'
import { DataTable } from '../common/DataTable'
import type { FishMeasurement } from '../../types/analysis'

const chartA = [{v:9},{v:14},{v:12},{v:19},{v:15},{v:17},{v:11},{v:16}]
const chartB = [{v:10},{v:17},{v:13},{v:20},{v:16},{v:18},{v:12},{v:16}]
const chartC = [{v:8},{v:12},{v:18},{v:14},{v:21},{v:15},{v:17},{v:12}]

function MetricCard({ label, value, unit, change, icon: Icon, data, color }: { label: string; value: string; unit: string; change: string; icon: typeof Fish; data: {v:number}[]; color: string }) {
  return (
    <article className="metric-card">
      <div className="metric-top"><span className="metric-icon" style={{ color, background: `${color}17` }}><Icon size={16} /></span><span className="metric-change"><ArrowUpRight size={12} />{change}</span></div>
      <div className="metric-label">{label}</div>
      <div className="metric-value">{value}<small>{unit}</small></div>
      <div className="metric-footer"><span>vs. last week <b className="positive"><ArrowUpRight size={11} /> 8.2%</b></span><div className="mini-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={data}><Bar dataKey="v" fill={color} radius={[3,3,0,0]} /></BarChart></ResponsiveContainer></div></div>
    </article>
  )
}

export function StatisticsCards({ rows, onViewAll }: { rows: FishMeasurement[]; onViewAll: () => void }) {
  return (
    <section className="statistics-section">
      <div className="metric-grid">
        <MetricCard label="Total Fish Detected" value="284" unit="fish" change="+12.5%" icon={Fish} data={chartA} color="#438bd7" />
        <MetricCard label="Average Length" value="64.2" unit="cm" change="+4.8%" icon={Ruler} data={chartB} color="#28a877" />
        <MetricCard label="Average Weight" value="265" unit="g" change="+6.3%" icon={Scale} data={chartC} color="#7f70d8" />
        <article className="health-card"><span className="health-icon"><Activity size={17} /></span><div><small>FARM HEALTH</small><b>Optimal</b><span>All systems running normally</span></div><span className="health-ring">98<small>%</small></span></article>
      </div>
      <div className="result-card"><div className="card-heading"><div><h2>Detection Results</h2><p>Latest fish measurements</p></div><span className="table-live"><i /> LIVE</span></div><DataTable rows={rows} /><button className="text-link" onClick={onViewAll}>View all measurements <span>→</span></button></div>
    </section>
  )
}
