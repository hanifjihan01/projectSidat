import { useState } from 'react'
import { Download } from 'lucide-react'
import { PageHeader } from './components/PageHeader'
import { downloadAnalysisCsv, type HistoryEntry } from '../data/analysisHistory'

const pageSize = 5
const number = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 })
const dateTime = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
const measurement = (value: number | null) => value === null ? '—' : number.format(value)

export function MeasurementLogs({ history, historyStatus }: { history: HistoryEntry[]; historyStatus: 'loading' | 'ready' | 'error' }) {
  const [page, setPage] = useState(0)
  const [selectedRun, setSelectedRun] = useState('')
  const rows = history.flatMap((entry) => entry.fish.map((fish) => ({ entry, fish })))
  const filtered = selectedRun ? rows.filter(({ entry }) => entry.id === selectedRun) : rows
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, pageCount - 1)
  const start = currentPage * pageSize
  const visible = filtered.slice(start, start + pageSize)
  const today = new Date()
  const weekStart = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6)
  const recent = rows.filter(({ entry }) => new Date(entry.completedAt) >= weekStart).length
  const lastUpdated = history[0] ? dateTime.format(new Date(history[0].completedAt)) : '—'

  return (
    <div className="page-view">
      <PageHeader title="Catatan Pengukuran" description="Hasil deteksi dan estimasi ukuran per sidat dari video yang selesai dianalisis." action={
        <button type="button" className="secondary-button" disabled={!rows.length}
          onClick={() => downloadAnalysisCsv(history, 'catatan-pengukuran-sidat.csv')}><Download size={15} /> Unduh semua CSV</button>
      } />
      <div className="log-summary">
        <div><small>TOTAL CATATAN</small><b>{number.format(rows.length)}</b></div>
        <div><small>7 HARI TERAKHIR</small><b>{number.format(recent)}</b></div>
        <div><small>ANALISIS TERAKHIR</small><b>{lastUpdated}</b></div>
      </div>
      <section className="simple-panel">
        <div className="panel-title">
          <div><h2>Pengukuran Sidat</h2><p>ID sidat berlaku dalam masing-masing analisis video.</p></div>
          {history.length > 0 && <select className="filter-button" aria-label="Filter berdasarkan analisis video" value={selectedRun} onChange={(event) => {
            setSelectedRun(event.target.value)
            setPage(0)
          }}>
            <option value="">Semua video</option>
            {history.map((entry) => <option key={entry.id} value={entry.id}>{entry.videoName} · {dateTime.format(new Date(entry.completedAt))}</option>)}
          </select>}
        </div>
        {visible.length > 0 ? <div className="table-wrap">
          <table className="measurement-table">
            <thead><tr><th>ID Sidat</th><th>Video</th><th>Estimasi Panjang (cm)</th><th>Estimasi Bobot (g)</th><th>Analisis Selesai</th></tr></thead>
            <tbody>{visible.map(({ entry, fish }) => (
              <tr key={entry.id + ':' + fish.trackId}>
                <td>Sidat #{fish.trackId}</td><td>{entry.videoName}</td>
                <td>{measurement(fish.lengthCm)}</td><td>{measurement(fish.weightG)}</td>
                <td><time dateTime={entry.completedAt}>{dateTime.format(new Date(entry.completedAt))}</time></td>
              </tr>
            ))}</tbody>
          </table>
        </div> : <p className="history-empty" role="status">{
          { loading: 'Memuat catatan pengukuran…', error: 'Riwayat gagal dimuat. Muat ulang halaman untuk mencoba lagi.', ready: 'Belum ada catatan sidat untuk ditampilkan.' }[historyStatus]
        }</p>}
        {filtered.length > 0 && <div className="pagination">
          <span>Menampilkan {number.format(start + 1)}–{number.format(start + visible.length)} dari {number.format(filtered.length)} catatan</span>
          <div>
            <button type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Sebelumnya</button>
            <button type="button" disabled={currentPage === pageCount - 1} onClick={() => setPage(currentPage + 1)}>Berikutnya</button>
          </div>
        </div>}
      </section>
    </div>
  )
}
