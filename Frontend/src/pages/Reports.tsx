import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Download, TrendingUp } from 'lucide-react'
import { PageHeader } from './components/PageHeader'

const weekly = [{day:'Mon',fish:34,weight:28},{day:'Tue',fish:48,weight:35},{day:'Wed',fish:40,weight:32},{day:'Thu',fish:62,weight:44},{day:'Fri',fish:54,weight:42},{day:'Sat',fish:76,weight:58},{day:'Sun',fish:68,weight:52}]

export function Reports() {
  return <div className="page-view"><PageHeader eyebrow="FARM PERFORMANCE" title="Reports" description="Track growth trends and fish detection activity." action={<button className="secondary-button"><Download size={15} /> Export report</button>} />
    <div className="report-kpis"><div><small>FISH DETECTED</small><b>1,284</b><span><TrendingUp size={13} /> 12.8% this month</span></div><div><small>AVG. LENGTH</small><b>64.2 <em>cm</em></b><span><TrendingUp size={13} /> 4.3% this month</span></div><div><small>AVG. WEIGHT</small><b>265 <em>g</em></b><span><TrendingUp size={13} /> 6.1% this month</span></div></div>
    <section className="simple-panel report-chart"><div className="panel-title"><div><h2>Detection overview</h2><p>Fish detected each day this week</p></div><span className="chart-legend"><i /> Fish detected</span></div><ResponsiveContainer width="100%" height={260}><BarChart data={weekly} margin={{left:-18,right:8,top:16,bottom:0}}><CartesianGrid vertical={false} stroke="#edf1f5" /><XAxis dataKey="day" tickLine={false} axisLine={false} tick={{fill:'#8c96a4',fontSize:12}} dy={10} /><YAxis tickLine={false} axisLine={false} tick={{fill:'#8c96a4',fontSize:12}} /><Tooltip cursor={{fill:'#0d3c32'}} contentStyle={{borderRadius:8,borderColor:'#24554a',background:'#092b27',color:'#e6fff4',fontSize:12}} /><Bar dataKey="fish" fill="#31a985" radius={[6,6,0,0]} barSize={29} /></BarChart></ResponsiveContainer></section>
  </div>
}
