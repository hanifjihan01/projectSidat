import { Activity, ChevronRight, ChartNoAxesCombined, Droplets, FileText, LayoutDashboard, Settings, Upload, Waves, Wind } from 'lucide-react'
import type { PageId } from '../../App'
import pondImage from '../../assets/pond-hero.png'

export function Sidebar({ activePage, onNavigate }: { activePage: PageId; onNavigate: (page: PageId) => void }) {
  return (
    <aside className="sidebar">
      <a className="brand" href="#dashboard" onClick={(event) => { event.preventDefault(); onNavigate('Dashboard') }}>
        <span className="brand-mark"><Waves size={21} strokeWidth={2.8} /></span>
        <span className="brand-text"><b>SidatVision</b><small>Aquaculture Intelligence</small></span>
      </a>
      <div className="workspace-label">WORKSPACE</div>
      <nav className="side-nav" aria-label="Main navigation">
        <button className={`nav-item ${activePage === 'Dashboard' ? 'active' : ''}`} aria-current={activePage === 'Dashboard' ? 'page' : undefined} onClick={() => onNavigate('Dashboard')}><LayoutDashboard size={16} /><span>Dashboard</span></button>
        <button className={`nav-item ${activePage === 'Video Upload' ? 'active' : ''}`} aria-current={activePage === 'Video Upload' ? 'page' : undefined} onClick={() => onNavigate('Video Upload')}><Upload size={16} /><span>Video Monitoring</span></button>
        <button className={`nav-item ${activePage === 'Analysis' ? 'active' : ''}`} aria-current={activePage === 'Analysis' ? 'page' : undefined} onClick={() => onNavigate('Analysis')}><Activity size={16} /><span>Analisis AI</span></button>
        <button className={`nav-item ${activePage === 'Reports' ? 'active' : ''}`} aria-current={activePage === 'Reports' ? 'page' : undefined} onClick={() => onNavigate('Reports')}><ChartNoAxesCombined size={16} /><span>Laporan</span></button>
        <button className={`nav-item ${activePage === 'Measurement Logs' ? 'active' : ''}`} aria-current={activePage === 'Measurement Logs' ? 'page' : undefined} onClick={() => onNavigate('Measurement Logs')}><FileText size={16} /><span>Manajemen</span></button>
        <button className={`nav-item ${activePage === 'Settings' ? 'active' : ''}`} aria-current={activePage === 'Settings' ? 'page' : undefined} onClick={() => onNavigate('Settings')}><Settings size={16} /><span>Pengaturan</span></button>
      </nav>
      <div className="sidebar-bottom">
        <div className="pond-card">
          <img src={pondImage} alt="" />
          <div className="pond-copy"><b>Farm Pond 01</b><small><span className="online-dot" /> Online</small></div>
          <ChevronRight className="pond-more" size={15} />
        </div>
        <div className="pond-metrics">
          <div><Droplets size={12} /><span>Suhu Air</span><b>28.4 °C</b></div>
          <div><Droplets size={12} /><span>pH</span><b>7.4</b></div>
          <div><Wind size={12} /><span>Oksigen (DO)</span><b>6.8 mg/L</b></div>
        </div>
        <div className="sidebar-version">SIDATVISION <span>v2.0.0</span></div>
      </div>
    </aside>
  )
}
