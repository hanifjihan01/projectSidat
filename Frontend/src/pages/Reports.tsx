import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Download } from 'lucide-react'
import { downloadAnalysisCsv, summarizeFish, type HistoryEntry } from '../data/analysisHistory'
import { PageHeader } from './components/PageHeader'

const number = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 })
const dateLabel = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' })

export function Reports({ history, historyStatus }: { history: HistoryEntry[]; historyStatus: 'loading' | 'ready' | 'error' }) {
  const totals = summarizeFish(history.flatMap(({ fish }) => fish))
  const totalsByDate = new Map<string, number>()
  for (const entry of history) {
    const day = new Date(entry.completedAt).toDateString()
    totalsByDate.set(day, (totalsByDate.get(day) ?? 0) + entry.fish.length)
  }
  const today = new Date()
  const weekly = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6 + index)
    return { day: dateLabel.format(date), fish: totalsByDate.get(date.toDateString()) ?? 0 }
  })

  return (
    <div className="page-view">
      <PageHeader title="Laporan Analisis" description="Ringkasan hasil analisis video yang tersimpan di akun ini." action={
        <button type="button" className="secondary-button" disabled={!history.length} onClick={() => downloadAnalysisCsv(history, 'laporan-analisis-sidat.csv')}><Download size={15} /> Unduh laporan CSV</button>
      } />
      {historyStatus !== 'ready' && <p className="history-empty" role="status">{historyStatus === 'loading' ? 'Memuat riwayat analisis…' : 'Riwayat analisis gagal dimuat. Muat ulang halaman untuk mencoba lagi.'}</p>}
      <div className="report-kpis">
        <div><small>SIDAT TERLACAK</small><b>{number.format(totals.fishCount)} <em>ekor</em></b></div>
        <div><small>RATA-RATA PANJANG</small><b>{number.format(totals.length)} <em>cm</em></b></div>
        <div><small>RATA-RATA BOBOT</small><b>{number.format(totals.weight)} <em>g</em></b></div>
      </div>
      <section className="simple-panel report-chart">
        <div className="panel-title"><div><h2>Deteksi Harian</h2><p>Jumlah sidat terlacak dari analisis yang selesai dalam 7 hari terakhir</p></div><span className="chart-legend"><i /> Sidat terlacak</span></div>
        {history.length > 0 ? (
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={weekly} margin={{ left: -18, right: 8, top: 16, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#edf1f5" />
              <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: '#8c96a4', fontSize: 12 }} dy={10} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: '#8c96a4', fontSize: 12 }} />
              <Tooltip cursor={{ fill: '#0d3c32' }} contentStyle={{ borderRadius: 8, borderColor: '#24554a', background: '#092b27', color: '#e6fff4', fontSize: 12 }} />
              <Bar dataKey="fish" name="Sidat terlacak" fill="#31a985" radius={[6, 6, 0, 0]} barSize={29} />
            </BarChart>
          </ResponsiveContainer>
        ) : historyStatus === 'ready' && <p className="history-empty">Belum ada analisis selesai untuk ditampilkan.</p>}
      </section>
    </div>
  )
}
