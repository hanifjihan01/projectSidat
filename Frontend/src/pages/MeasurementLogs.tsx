import { Download, Filter } from 'lucide-react'
import { PageHeader } from './components/PageHeader'
import { DataTable } from '../components/common/DataTable'
import type { FishMeasurement } from '../types/analysis'

const rows: FishMeasurement[] = [
  { id:'SID-0241', species:'Eels', lengthCm:18.3, weightG:400, detectionTime:'Today, 10:42:18' },
  { id:'SID-0240', species:'Pellmotes', lengthCm:16.8, weightG:365, detectionTime:'Today, 10:42:16' },
  { id:'SID-0239', species:'Eels', lengthCm:13.0, weightG:100, detectionTime:'Today, 10:41:58' },
  { id:'SID-0238', species:'Eels', lengthCm:21.4, weightG:512, detectionTime:'Today, 10:41:42' },
  { id:'SID-0237', species:'Pellmotes', lengthCm:19.1, weightG:428, detectionTime:'Today, 10:40:37' },
]

export function MeasurementLogs() {
  return <div className="page-view"><PageHeader eyebrow="FISH DATA" title="Measurement Logs" description="A complete record of fish detected and measured by SidatVision." action={<button className="secondary-button"><Download size={15} /> Export CSV</button>} />
    <div className="log-summary"><div><small>RECORDS</small><b>1,284</b></div><div><small>THIS WEEK</small><b>186</b></div><div><small>LAST UPDATED</small><b>Just now</b></div></div>
    <section className="simple-panel"><div className="panel-title"><div><h2>All measurements</h2><p>Showing recent detections</p></div><button className="filter-button"><Filter size={14} /> Filters</button></div><DataTable rows={rows} /><div className="pagination"><span>Showing 1–5 of 1,284 records</span><div><button disabled>Previous</button><button className="page-number">1</button><button>2</button><button>3</button><button>Next</button></div></div></section>
  </div>
}
