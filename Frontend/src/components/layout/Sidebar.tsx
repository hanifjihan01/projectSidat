import { Activity, ChartNoAxesCombined, FileText, LayoutDashboard, Settings, Upload } from 'lucide-react'
import type { PageId } from '../../App'
import type { LatestAnalysis } from '../../pages/Analysis'

export function Sidebar({ activePage, onNavigate, latestAnalysis }: { activePage: PageId; onNavigate: (page: PageId) => void; latestAnalysis: LatestAnalysis | null }) {
  const { longest, heaviest } = latestAnalysis ?? {}
  return (
    <aside className="sidebar">
      <a className="brand" href="#dashboard" onClick={(event) => { event.preventDefault(); onNavigate('Dashboard') }}>
        <span className="brand-mark sidebar-sidat-mark"><img src={`${import.meta.env.BASE_URL}sidat-mark.svg?v=2`} alt="" /></span>
        <span className="brand-text"><b>SidatVision</b><small>Aquaculture Intelligence</small></span>
      </a>
      <div className="workspace-label">WORKSPACE</div>
      <nav className="side-nav" aria-label="Main navigation">
        <button className={`nav-item ${activePage === 'Dashboard' ? 'active' : ''}`} aria-current={activePage === 'Dashboard' ? 'page' : undefined} onClick={() => onNavigate('Dashboard')}><LayoutDashboard size={16} /><span>Dashboard</span></button>
        <button className={`nav-item ${activePage === 'Video Upload' ? 'active' : ''}`} aria-current={activePage === 'Video Upload' ? 'page' : undefined} onClick={() => onNavigate('Video Upload')}><Upload size={16} /><span>Video Monitoring</span></button>
        <button className={`nav-item ${activePage === 'Analysis' ? 'active' : ''}`} aria-label="Analisis AI" aria-current={activePage === 'Analysis' ? 'page' : undefined} onClick={() => onNavigate('Analysis')}><Activity size={16} /><span>Analisis AI</span></button>
        <button className={`nav-item ${activePage === 'Reports' ? 'active' : ''}`} aria-current={activePage === 'Reports' ? 'page' : undefined} onClick={() => onNavigate('Reports')}><ChartNoAxesCombined size={16} /><span>Laporan</span></button>
        <button className={`nav-item ${activePage === 'Measurement Logs' ? 'active' : ''}`} aria-current={activePage === 'Measurement Logs' ? 'page' : undefined} onClick={() => onNavigate('Measurement Logs')}><FileText size={16} /><span>Manajemen</span></button>
        <button className={`nav-item ${activePage === 'Settings' ? 'active' : ''}`} aria-current={activePage === 'Settings' ? 'page' : undefined} onClick={() => onNavigate('Settings')}><Settings size={16} /><span>Pengaturan</span></button>
      </nav>
      <div className="sidebar-bottom">
        <div className="sidebar-analysis-summary">
          <b>Hasil Analisis Terakhir</b>
          {latestAnalysis && <small className="sidebar-analysis-video" title={latestAnalysis.videoName}>{latestAnalysis.videoName}</small>}
          <dl>
            <div><dt>Ikan terlacak</dt><dd>{latestAnalysis?.fishCount ?? 0}</dd></div>
            <div><dt>Ikan terpanjang</dt><dd>{longest ? <>{longest.cm.toLocaleString('id-ID', { maximumFractionDigits: 1 })} cm</> : '—'}</dd></div>
            <div><dt>Bobot terbesar</dt><dd>{heaviest ? <>{heaviest.grams.toLocaleString('id-ID', { maximumFractionDigits: 1 })} g</> : '—'}</dd></div>
          </dl>
        </div>
        <div className="sidebar-version">SIDATVISION <span>v2.0.0</span></div>
      </div>
    </aside>
  )
}
