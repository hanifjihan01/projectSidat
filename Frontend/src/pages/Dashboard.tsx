import { useCallback, useState } from 'react'
import { Activity, ArrowUpRight, Camera, ChevronRight, Droplets, Ellipsis, Expand, FileText, Fish, Lightbulb, Pause, Play, Ruler, Scale, Settings2, ShieldCheck, Sparkles, Wind } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AquacultureHero } from '../components/dashboard/AquacultureHero'
import type { PageId } from '../App'
import eelHero from '../assets/eel-hero.png'

const growthData = {
  Jumlah: [250, 268, 279, 262, 277, 276, 284].map((jumlah, index) => ({ day: `${10 + index} Nov`, value: jumlah })),
  Panjang: [58, 60, 61.5, 60.8, 62.4, 63.5, 64.2].map((value, index) => ({ day: `${10 + index} Nov`, value })),
  Berat: [248, 254, 260, 257, 261, 263, 265].map((value, index) => ({ day: `${10 + index} Nov`, value })),
}
const sizeData = [
  { name: '< 50 cm', value: 18, color: '#a1efb9', count: '50' },
  { name: '50 – 60 cm', value: 32, color: '#44d989', count: '90' },
  { name: '60 – 70 cm', value: 28, color: '#13b978', count: '80' },
  { name: '> 70 cm', value: 22, color: '#087a55', count: '64' },
]

function KpiCard({ label, value, unit, change, icon: Icon, tone, spark }: { label: string; value: string; unit?: string; change?: string; icon: typeof Fish; tone: string; spark?: string }) {
  return (
    <article className="dashboard-kpi">
      <div className="kpi-top"><span className={`kpi-icon ${tone}`}><Icon size={17} /></span>{change && <span className="kpi-change"><ArrowUpRight size={11} /> {change}</span>}</div>
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}<small>{unit}</small></div>
      {spark && <svg className="kpi-spark" viewBox="0 0 84 28" preserveAspectRatio="none" aria-hidden="true"><polyline points={spark} /></svg>}
    </article>
  )
}

function GrowthPanel() {
  const [mode, setMode] = useState<keyof typeof growthData>('Jumlah')
  const unit = mode === 'Jumlah' ? 'ekor' : mode === 'Panjang' ? 'cm' : 'g'
  return (
    <section className="dashboard-panel growth-panel">
      <div className="dashboard-panel-heading">
        <div className="panel-title-block"><span className="panel-icon green"><Activity size={16} /></span><div><h2>Tren Pertumbuhan Sidat</h2><p>Perkembangan budidaya dari waktu ke waktu</p></div></div>
        <div className="growth-controls">
          <div className="growth-tabs" role="tablist" aria-label="Metrik pertumbuhan">
            {(Object.keys(growthData) as (keyof typeof growthData)[]).map((item) => <button key={item} className={mode === item ? 'selected' : ''} role="tab" aria-selected={mode === item} onClick={() => setMode(item)}>{item}</button>)}
          </div>
          <button className="period-select" aria-label="Rentang waktu">▦ <span>7 Hari Terakhir</span><ChevronRight size={12} /></button>
        </div>
      </div>
      <div className="growth-chart">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={growthData[mode]} margin={{ top: 8, right: 8, bottom: 0, left: -15 }}>
            <defs><linearGradient id="growth-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#16c878" stopOpacity={0.23} /><stop offset="95%" stopColor="#16c878" stopOpacity={0.015} /></linearGradient></defs>
            <CartesianGrid vertical={false} stroke="#e9f0f3" strokeDasharray="3 5" />
            <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#82929e', fontSize: 10 }} dy={7} />
            <YAxis domain={['dataMin - 20', 'dataMax + 20']} axisLine={false} tickLine={false} tick={{ fill: '#82929e', fontSize: 10 }} width={38} />
            <Tooltip formatter={(value) => [`${value} ${unit}`, mode]} contentStyle={{ border: '1px solid #e1ece6', borderRadius: 10, fontSize: 12 }} />
            <Area type="monotone" dataKey="value" stroke="#10c879" strokeWidth={2.3} fill="url(#growth-fill)" activeDot={{ r: 4, fill: '#10c879', stroke: '#fff', strokeWidth: 2 }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="growth-foot"><span><i className="legend-dot" /> {mode === 'Jumlah' ? 'Populasi sidat' : mode === 'Panjang' ? 'Rata-rata panjang' : 'Rata-rata berat'}</span><strong>284 ekor <small><ArrowUpRight size={10} /> +3.2%</small></strong></div>
    </section>
  )
}

function LiveFeed({ onNotice }: { onNotice: (message: string) => void }) {
  const [playing, setPlaying] = useState(true)
  return (
    <section className="dashboard-panel live-feed-panel">
      <div className="dashboard-panel-heading">
        <div className="panel-title-block"><span className="panel-icon green"><Camera size={16} /></span><div><h2>Live Feed – Farm Pond 01 <span className="live-tag"><i /> LIVE</span></h2><p>Pemantauan kolam secara real-time</p></div></div>
        <div className="panel-tools"><button aria-label="Perbesar video" onClick={() => onNotice('Mode layar penuh belum tersedia pada preview demo.')}><Expand size={14} /></button><button aria-label="Pengaturan kamera" onClick={() => onNotice('Pengaturan kamera Farm Pond 01')}><Settings2 size={14} /></button><button aria-label="Opsi lainnya" onClick={() => onNotice('Kamera Farm Pond 01 online')}><Ellipsis size={15} /></button></div>
      </div>
      <div className="live-video-frame" style={{ backgroundImage: `linear-gradient(180deg,rgba(3,30,35,.05),rgba(3,30,35,.18)),url("${eelHero}")` }}>
        <div className="detection-box detection-one"><b>Sidat #001</b><small>64.3 cm</small></div>
        <div className="detection-box detection-two"><b>Sidat #003</b><small>65.1 cm</small></div>
        <div className="detection-box detection-three"><b>Sidat #002</b><small>63.8 cm</small></div>
        <button className="live-play" aria-label={playing ? 'Jeda video' : 'Putar video'} onClick={() => setPlaying(!playing)}>{playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}</button>
        <div className="live-video-controls"><button aria-label={playing ? 'Jeda' : 'Putar'} onClick={() => setPlaying(!playing)}>{playing ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}</button><span className="live-status"><i /> Live</span><span className="video-resolution">1080p</span><span className="video-scrubber"><i /></span><span className="video-clock">00:18 / 02:34</span><button aria-label="Ambil snapshot" onClick={() => onNotice('Snapshot kamera tersimpan pada preview.')}><Camera size={13} /></button><button aria-label="Volume"><Wind size={13} /></button><button aria-label="Layar penuh" onClick={() => onNotice('Mode layar penuh belum tersedia pada preview demo.')}><Expand size={13} /></button></div>
      </div>
    </section>
  )
}

function InsightPanel({ onNotice }: { onNotice: (message: string) => void }) {
  return (
    <section className="dashboard-panel insight-panel">
      <div className="dashboard-panel-heading"><div className="panel-title-block"><span className="panel-icon mint"><Sparkles size={16} /></span><div><h2>Insight AI <span className="beta-tag">Beta</span></h2><p>Rekomendasi untuk kolam Anda</p></div></div></div>
      <button className="insight-item" onClick={() => onNotice('Insight pertumbuhan sidat: meningkat 3.2% dalam 7 hari terakhir.')}><span className="insight-badge bulb"><Lightbulb size={17} /></span><span>Pertumbuhan meningkat <b>3.2%</b><small>dibandingkan 7 hari sebelumnya.</small></span><ChevronRight size={15} /></button>
      <button className="insight-item" onClick={() => onNotice('Kualitas air Farm Pond 01 stabil dan dalam batas optimal.')}><span className="insight-badge shield"><ShieldCheck size={17} /></span><span>Kualitas air stabil dan dalam<small>batas optimal.</small></span><ChevronRight size={15} /></button>
    </section>
  )
}

function SizeDistribution() {
  return (
    <section className="dashboard-panel size-panel">
      <div className="dashboard-panel-heading"><div className="panel-title-block"><span className="panel-icon green"><Ruler size={16} /></span><div><h2>Distribusi Ukuran</h2><p>Kelompok panjang sidat terdeteksi</p></div></div></div>
      <div className="size-content">
        <div className="donut-wrap"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={sizeData} dataKey="value" nameKey="name" innerRadius="66%" outerRadius="92%" paddingAngle={2} stroke="none">{sizeData.map((item) => <Cell key={item.name} fill={item.color} />)}</Pie></PieChart></ResponsiveContainer><div className="donut-label"><b>284</b><small>ekor</small></div></div>
        <div className="size-legend">{sizeData.map((item) => <div key={item.name}><i style={{ background: item.color }} /><span>{item.name}</span><b>{item.count}</b><small>{item.value}%</small></div>)}</div>
      </div>
    </section>
  )
}

function RecentActivity({ onNavigate }: { onNavigate: (page: PageId) => void }) {
  return (
    <section className="dashboard-panel activity-panel">
      <div className="dashboard-panel-heading"><div className="panel-title-block"><span className="panel-icon green"><Activity size={16} /></span><div><h2>Aktivitas Terakhir</h2><p>Pembaruan terbaru dari kolam</p></div></div><button className="view-all" onClick={() => onNavigate('Measurement Logs')}>Lihat Semua <ArrowUpRight size={12} /></button></div>
      <button className="activity-item" onClick={() => onNavigate('Analysis')}><span className="activity-icon play"><Play size={15} fill="currentColor" /></span><span><b>Analisis video selesai</b><small>284 ekor terdeteksi dengan keyakinan 98.7%.</small></span><time>10 menit lalu</time></button>
      <button className="activity-item" onClick={() => onNavigate('Settings')}><span className="activity-icon water"><Droplets size={16} /></span><span><b>Pemeriksaan kualitas air</b><small>pH 7.4, DO 6.8 mg/L, suhu 28.4 °C.</small></span><time>30 menit lalu</time></button>
      <button className="activity-item" onClick={() => onNavigate('Reports')}><span className="activity-icon report"><FileText size={15} /></span><span><b>Laporan harian dibuat</b><small>Laporan pertumbuhan tanggal 16 Nov 2026.</small></span><time>1 jam lalu</time></button>
    </section>
  )
}

export function Dashboard({ onNavigate, onNotice }: { onNavigate: (page: PageId) => void; onNotice: (message: string) => void }) {
  const goToUpload = useCallback(() => onNavigate('Video Upload'), [onNavigate])
  const goToReports = useCallback(() => onNavigate('Reports'), [onNavigate])
  const goToInsight = useCallback(() => onNotice('Insight AI: pertumbuhan sidat meningkat 3.2% dalam 7 hari terakhir.'), [onNotice])
  return (
    <div className="dashboard-page">
      <AquacultureHero onAnalyzeVideo={goToUpload} onReports={goToReports} onInsight={goToInsight} />
      <section className="dashboard-kpis" aria-label="Ringkasan kolam">
        <KpiCard label="Total Terdeteksi" value="284" unit="ekor" change="+13.2%" icon={Fish} tone="kpi-fish" spark="0,23 11,18 22,22 34,12 46,17 57,9 69,13 84,3" />
        <KpiCard label="Rata-rata Panjang" value="64.2" unit="cm" change="+1.8%" icon={Ruler} tone="kpi-length" spark="0,22 12,20 24,16 36,19 48,10 60,13 72,7 84,4" />
        <KpiCard label="Rata-rata Berat" value="265" unit="g" change="+2.5%" icon={Scale} tone="kpi-weight" spark="0,23 12,19 24,21 36,15 48,16 60,9 72,13 84,4" />
        <article className="dashboard-kpi status-kpi"><span className="kpi-icon kpi-water"><Droplets size={17} /></span><div><div className="kpi-label">Kualitas Air</div><b className="status-good">Optimal</b></div></article>
        <article className="dashboard-kpi status-kpi pond-health"><div className="health-donut"><span>98<small>%</small></span></div><div><div className="kpi-label">Kondisi Kolam</div><b className="status-good">Optimal</b></div></article>
      </section>
      <div className="dashboard-main-grid">
        <LiveFeed onNotice={onNotice} />
        <GrowthPanel />
      </div>
      <div className="dashboard-bottom-grid">
        <InsightPanel onNotice={onNotice} />
        <SizeDistribution />
        <RecentActivity onNavigate={onNavigate} />
      </div>
    </div>
  )
}
