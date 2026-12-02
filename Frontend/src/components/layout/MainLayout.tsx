import type { ReactNode } from 'react'
import type { PageId } from '../../App'
import { Navbar } from './Navbar'
import { Sidebar } from './Sidebar'

export function MainLayout({ page, onNavigate, children }: { page: PageId; onNavigate: (page: PageId) => void; children: ReactNode }) {
  return (
    <div className={`app-shell ${page === 'Analysis' ? 'analysis-theme' : page === 'Video Upload' ? 'analysis-theme video-monitoring-theme' : page === 'Reports' ? 'analysis-theme reports-theme' : page === 'Measurement Logs' ? 'analysis-theme management-theme' : page === 'Settings' ? 'analysis-theme settings-theme' : page === 'Dashboard' ? 'dashboard-theme' : ''}`}>
      <Sidebar activePage={page} onNavigate={onNavigate} />
      <div className="app-main">
        <Navbar showWelcome={page === 'Dashboard'} showAnalysisTitle={page === 'Analysis'} />
        <main className="page-content">{children}</main>
      </div>
    </div>
  )
}
