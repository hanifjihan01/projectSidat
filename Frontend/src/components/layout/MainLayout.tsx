import type { ReactNode } from 'react'
import type { PageId } from '../../App'
import type { LatestAnalysis } from '../../pages/Analysis'
import { Navbar, type AnalysisNotification } from './Navbar'
import { Sidebar } from './Sidebar'

export function MainLayout({ page, onNavigate, latestAnalysis, analysisNotifications, username, onLogout, children }: { page: PageId; onNavigate: (page: PageId) => void; latestAnalysis: LatestAnalysis | null; analysisNotifications: AnalysisNotification[]; username: string; onLogout: () => void; children: ReactNode }) {
  return (
    <div className={`app-shell ${page === 'Analysis' ? 'analysis-theme' : page === 'Video Upload' ? 'analysis-theme video-monitoring-theme' : page === 'Reports' ? 'analysis-theme reports-theme' : page === 'Measurement Logs' ? 'analysis-theme management-theme' : page === 'Settings' ? 'analysis-theme settings-theme' : page === 'Dashboard' ? 'dashboard-theme' : ''}`}>
      <Sidebar activePage={page} onNavigate={onNavigate} latestAnalysis={latestAnalysis} />
      <div className="app-main">
        <Navbar showWelcome={page === 'Dashboard'} showAnalysisTitle={page === 'Analysis'} analysisNotifications={analysisNotifications} onNavigate={onNavigate} username={username} onLogout={onLogout} />
        <main className="page-content">{children}</main>
      </div>
    </div>
  )
}
