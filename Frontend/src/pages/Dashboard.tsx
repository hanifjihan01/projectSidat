import { useCallback, useState, type ComponentType } from 'react'
import { Activity, Camera, Droplets, Play, Ruler, Scale, Sparkles } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { EelIcon } from '../components/common/EelIcon'
import { AquacultureHero } from '../components/dashboard/AquacultureHero'
import { api } from '../services/api'
import { latestMeasuredRun, summarizeFish, type HistoryEntry } from '../data/analysisHistory'
import type { PageId } from '../App'

const metrics = ['Jumlah', 'Panjang', 'Berat'] as const
const amount = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 })
const shortDate = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' })
const activityTime = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' })

function KpiCard({ label, value, unit, icon: Icon, tone }: { label: string; value: string; unit: string; icon: ComponentType<{ size: number }>; tone: string }) {
  return (
    <article className="dashboard-kpi">
      <div className="kpi-top"><span className={`kpi-icon ${tone}`}><Icon size={17} /></span></div>
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}<small>{unit}</small></div>
    </article>
  )
}

function GrowthPanel({ history }: { history: HistoryEntry[] }) {
  const [mode, setMode] = useState<(typeof metrics)[number]>('Jumlah')
  const unit = mode === 'Jumlah' ? 'ekor' : mode === 'Panjang' ? 'cm' : 'g'
  const totals = { count: 0, length: 0, lengthCount: 0, weight: 0, weightCount: 0 }
  const data = [...history].reverse().map((entry) => {
    for (const fish of entry.fish) {
      totals.count++
      if (fish.lengthCm !== null) { totals.length += fish.lengthCm; totals.lengthCount++ }
      if (fish.weightG !== null) { totals.weight += fish.weightG; totals.weightCount++ }
    }
    return {
      day: shortDate.format(new Date(entry.completedAt)),
      video: entry.videoName,
      value: { Jumlah: totals.count, Panjang: totals.lengthCount ? totals.length / totals.lengthCount : null, Berat: totals.weightCount ? totals.weight / totals.weightCount : null }[mode],
    }
  })
  return (
    <section className="dashboard-panel growth-panel">
      <div className="dashboard-panel-heading">
        <div className="panel-title-block"><span className="panel-icon green"><Activity size={16} /></span><div><h2>Tren Hasil Analisis</h2><p>Akumulasi dari video yang selesai dianalisis</p></div></div>
        <div className="growth-tabs" aria-label="Metrik analisis">
          {metrics.map((item) => <button key={item} className={mode === item ? 'selected' : ''} aria-pressed={mode === item} onClick={() => setMode(item)}>{item}</button>)}
        </div>
      </div>
      <div className="growth-chart">
        {data.some(({ value }) => value !== null) ? <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -15 }}>
            <defs><linearGradient id="growth-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#16c878" stopOpacity={0.23} /><stop offset="95%" stopColor="#16c878" stopOpacity={0.015} /></linearGradient></defs>
            <CartesianGrid vertical={false} stroke="#e9f0f3" strokeDasharray="3 5" />
            <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#82929e', fontSize: 10 }} dy={7} />
            <YAxis domain={[0, 'auto']} axisLine={false} tickLine={false} tick={{ fill: '#82929e', fontSize: 10 }} width={38} />
            <Tooltip labelFormatter={(label, items) => items[0]?.payload?.video ?? label} formatter={(value) => [`${amount.format(Number(value))} ${unit}`, mode]} />
            <Area type="monotone" dataKey="value" stroke="#10c879" strokeWidth={2.3} fill="url(#growth-fill)" dot={data.length === 1} />
          </AreaChart>
        </ResponsiveContainer> : <p className="history-empty">{history.length ? 'Belum ada pengukuran untuk metrik ini.' : 'Riwayat analisis akan muncul di sini.'}</p>}
      </div>
      <div className="growth-foot"><span><i className="legend-dot" /> {mode === 'Jumlah' ? 'Jumlah kumulatif' : `Rata-rata ${mode.toLowerCase()}`}</span></div>
    </section>
  )
}

function LiveFeed() {
  return (
    <section className="dashboard-panel live-feed-panel">
      <div className="dashboard-panel-heading">
        <div className="panel-title-block">
          <span className="panel-icon green"><Camera size={16} /></span>
          <div>
            <h2>Live Feed – Farm Pond 01 <span className="live-tag"><i /> DEMO</span></h2>
            <p>Rekaman sidat live</p>
          </div>
        </div>
      </div>
      <div className="live-video-frame">
        <video
          src={`${api}/sample-video`}
          autoPlay
          loop
          muted
          playsInline
          disablePictureInPicture
          disableRemotePlayback
          onContextMenu={(event) => event.preventDefault()}
          aria-label="Rekaman sidat berenang"
        />
      </div>
    </section>
  )
}

function InsightPanel({ history, totals }: { history: HistoryEntry[]; totals: ReturnType<typeof summarizeFish> }) {
  return (
    <section className="dashboard-panel insight-panel" id="analysis-insight">
      <div className="dashboard-panel-heading"><div className="panel-title-block"><span className="panel-icon mint"><Sparkles size={16} /></span><div><h2>Insight Analisis</h2><p>Cakupan pengukuran dari riwayat video</p></div></div></div>
      <p className="history-empty">{history.length ? `${totals.measuredCount} dari ${totals.fishCount} sidat terlacak memiliki estimasi panjang. Setiap sidat dihitung satu kali per analisis video.` : 'Selesaikan analisis video pertama untuk melihat ringkasan pengukuran.'}</p>
    </section>
  )
}

function SizeDistribution({ lengths }: { lengths: number[] }) {
  const sizeData = [
    { name: '< 50 cm', color: '#a1efb9', count: lengths.filter((length) => length < 50).length },
    { name: '50 – < 60 cm', color: '#44d989', count: lengths.filter((length) => length >= 50 && length < 60).length },
    { name: '60 – 70 cm', color: '#13b978', count: lengths.filter((length) => length >= 60 && length <= 70).length },
    { name: '> 70 cm', color: '#087a55', count: lengths.filter((length) => length > 70).length },
  ]
  return (
    <section className="dashboard-panel size-panel">
      <div className="dashboard-panel-heading"><div className="panel-title-block"><span className="panel-icon green"><Ruler size={16} /></span><div><h2>Distribusi Ukuran</h2><p>Kelompok estimasi panjang sidat</p></div></div></div>
      <div className="size-content">
        <div className="donut-wrap">{lengths.length > 0 && <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={sizeData} dataKey="count" nameKey="name" innerRadius="66%" outerRadius="92%" paddingAngle={2} stroke="none">{sizeData.map((item) => <Cell key={item.name} fill={item.color} />)}</Pie></PieChart></ResponsiveContainer>}<div className="donut-label"><b>{lengths.length}</b><small>ekor</small></div></div>
        <div className="size-legend">{sizeData.map((item) => <div key={item.name}><i style={{ background: item.color }} /><span>{item.name}</span><b>{item.count}</b><small>{amount.format(lengths.length ? item.count / lengths.length * 100 : 0)}%</small></div>)}</div>
      </div>
    </section>
  )
}

function RecentActivity({ history, onNavigate }: { history: HistoryEntry[]; onNavigate: (page: PageId) => void }) {
  const [page, setPage] = useState(1)
  const pageSize = 5
  const pageCount = Math.ceil(history.length / pageSize)
  const currentPage = Math.min(page, Math.max(1, pageCount))
  const start = (currentPage - 1) * pageSize

  return (
    <section className="dashboard-panel activity-panel">
      <div className="dashboard-panel-heading"><div className="panel-title-block"><span className="panel-icon green"><Activity size={16} /></span><div><h2>Riwayat Analisis</h2><p>Video yang selesai dianalisis</p></div></div></div>
      {history.length ? <div className={`analysis-history-list${pageCount > 1 ? ' paginated' : ''}`}>
        {history.slice(start, start + pageSize).map((entry) => (
          <button key={entry.id} className="activity-item" onClick={() => onNavigate('Analysis')}><span className="activity-icon play"><Play size={15} fill="currentColor" /></span><span><b>{entry.videoName}</b><small>{entry.fish.length} sidat terlacak</small></span><time dateTime={entry.completedAt}>{activityTime.format(new Date(entry.completedAt))}</time></button>
        ))}
      </div> : <p className="history-empty">Belum ada analisis yang selesai.</p>}
      {pageCount > 1 && <nav className="pagination history-pagination" aria-label="Halaman riwayat analisis">
        <span aria-live="polite">Halaman {currentPage} dari {pageCount}</span>
        <div>
          <button type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Sebelumnya</button>
          <button type="button" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>Berikutnya</button>
        </div>
      </nav>}
    </section>
  )
}

export function Dashboard({ onNavigate, history, historyStatus }: { onNavigate: (page: PageId) => void; history: HistoryEntry[]; historyStatus: 'loading' | 'ready' | 'error' }) {
  const goToUpload = useCallback(() => onNavigate('Video Upload'), [onNavigate])
  const goToReports = useCallback(() => onNavigate('Reports'), [onNavigate])
  const goToInsight = useCallback(() => document.getElementById('analysis-insight')?.scrollIntoView(), [])
  const totals = summarizeFish(history.flatMap(({ fish }) => fish))
  const latestRun = history[0]
  const latest = summarizeFish(latestRun?.fish ?? [])
  const measuredRun = latestMeasuredRun(history)
  const measured = summarizeFish(measuredRun?.fish ?? [])
  const sizeSource = measuredRun && measuredRun !== latestRun
    ? `Ukuran dari analisis ${activityTime.format(new Date(measuredRun.completedAt))}`
    : undefined
  return (
    <div className="dashboard-page">
      <AquacultureHero onAnalyzeVideo={goToUpload} onReports={goToReports} onInsight={goToInsight}
        length={measured.measuredCount ? amount.format(measured.length) : undefined}
        weight={measuredRun?.fish.some(({ weightG }) => weightG !== null) ? amount.format(measured.weight) : undefined}
        confidence={latest.fishCount ? amount.format(latest.confidence) : undefined} sizeSource={sizeSource} />
      {historyStatus !== 'ready' && <p className="history-empty" role="status">{historyStatus === 'loading' ? 'Memuat riwayat analisis…' : 'Riwayat analisis gagal dimuat. Muat ulang halaman untuk mencoba lagi.'}</p>}
      <section className="dashboard-kpis" aria-label="Ringkasan analisis">
        <KpiCard label="Total Terdeteksi" value={amount.format(totals.fishCount)} unit="ekor" icon={EelIcon} tone="kpi-fish" />
        <KpiCard label="Rata-rata Panjang" value={amount.format(totals.length)} unit="cm" icon={Ruler} tone="kpi-length" />
        <KpiCard label="Rata-rata Berat" value={amount.format(totals.weight)} unit="g" icon={Scale} tone="kpi-weight" />
        <KpiCard label="Video Dianalisis" value={amount.format(history.length)} unit="video" icon={Camera} tone="kpi-fish" />
        <article className="dashboard-kpi status-kpi"><span className="kpi-icon kpi-water"><Droplets size={17} /></span><div><div className="kpi-label">Kualitas Air</div><b className="status-good">Normal</b></div></article>
      </section>
      <div className="dashboard-main-grid">
        <LiveFeed />
        <GrowthPanel history={history} />
      </div>
      <div className="dashboard-bottom-grid">
        <InsightPanel history={history} totals={totals} />
        <SizeDistribution lengths={totals.lengths} />
        <RecentActivity history={history} onNavigate={onNavigate} />
      </div>
    </div>
  )
}
