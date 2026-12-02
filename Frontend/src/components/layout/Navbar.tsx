import { Bell, ChevronDown, Search, Sparkles } from 'lucide-react'

export function Navbar({ showWelcome, showAnalysisTitle }: { showWelcome: boolean; showAnalysisTitle: boolean }) {
  return (
    <header className={`topbar ${showWelcome ? '' : 'topbar-no-welcome'} ${showAnalysisTitle ? 'analysis-topbar' : ''}`}>
      {showAnalysisTitle && <div className="analysis-topbar-title"><Sparkles size={18} /><div><h1>Analisis Video Sidat</h1><p>Deteksi, identifikasi, dan analisis sidat secara otomatis menggunakan teknologi AI.</p></div></div>}
      {showWelcome && <div className="welcome-copy">
        <h1>Selamat Datang, Hanif Ibrahim <span>👋</span></h1>
        <p>Pantau, analisis, dan optimalkan budidaya sidat Anda dengan teknologi AI.</p>
      </div>}
      <div className="topbar-actions">
        <label className="search-box"><Search size={15} /><input aria-label="Cari data, laporan, atau fitur" placeholder="Cari data, laporan, atau fitur..." /><kbd>Ctrl K</kbd></label>
        <button className="icon-button notification" aria-label="Notifications"><Bell size={18} /><i /></button>
        <span className="top-divider" />
        <button className="profile-button"><span className="avatar">AR</span><span className="profile-copy"><b>Admin</b><small>Farm Manager</small></span><ChevronDown size={15} /></button>
      </div>
    </header>
  )
}
