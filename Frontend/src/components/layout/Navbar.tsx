import { Bell, CheckCheck, LogOut, Video } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { PageId } from '../../App'
import { MenuSearch } from './MenuSearch'

export type AnalysisNotification = { date: number; fishCount: number }

const notificationTime = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' })

export function Navbar({ showWelcome, showAnalysisTitle, analysisNotifications, onNavigate, username, onLogout }: { showWelcome: boolean; showAnalysisTitle: boolean; analysisNotifications: AnalysisNotification[]; onNavigate: (page: PageId) => void; username: string; onLogout: () => void }) {
  const [open, setOpen] = useState(false)
  const [read, setRead] = useState<Set<AnalysisNotification>>(() => new Set())
  const bell = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLElement>(null)
  const unreadCount = analysisNotifications.filter((item) => !read.has(item)).length
  const displayUsername = username.charAt(0).toUpperCase() + username.slice(1)

  useEffect(() => {
    if (!open) return
    const dismissOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !panel.current?.contains(event.target) && !bell.current?.contains(event.target)) setOpen(false)
    }
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      bell.current?.focus()
    }
    document.addEventListener('pointerdown', dismissOutside)
    document.addEventListener('keydown', dismissOnEscape)
    return () => {
      document.removeEventListener('pointerdown', dismissOutside)
      document.removeEventListener('keydown', dismissOnEscape)
    }
  }, [open])

  return (
    <header className={`topbar ${showWelcome ? '' : 'topbar-no-welcome'} ${showAnalysisTitle ? 'analysis-topbar' : ''}`}>
      {showAnalysisTitle && <div className="analysis-topbar-title"><div><h1>Analisis Video Sidat</h1><p>Deteksi, identifikasi, dan analisis sidat secara otomatis menggunakan teknologi AI.</p></div></div>}
      {showWelcome && <div className="welcome-copy">
        <h1>Selamat datang, <span className="welcome-username">{displayUsername}</span></h1>
        <p>Pantau, analisis, dan optimalkan budidaya sidat Anda dengan teknologi AI.</p>
      </div>}
      <div className="topbar-actions">
        <MenuSearch onNavigate={onNavigate} />
        <button ref={bell} type="button" className="icon-button notification" aria-label={unreadCount ? `Pemberitahuan, ${unreadCount} belum dibaca` : 'Pemberitahuan'} aria-expanded={open} aria-controls="notifications-panel" onClick={() => setOpen(!open)}><Bell size={18} />{unreadCount > 0 && <i aria-hidden="true" />}</button>
        <section ref={panel} id="notifications-panel" className="notifications-panel" aria-labelledby="notifications-title" hidden={!open}>
          <header className="notifications-heading">
            <h2 id="notifications-title">Pemberitahuan</h2>
            {unreadCount > 0 && <button type="button" onClick={() => setRead(new Set(analysisNotifications))}><CheckCheck size={15} /> Tandai semua dibaca</button>}
          </header>
          {analysisNotifications.length ? <ul className="notifications-list">
            {analysisNotifications.map((item, index) => (
              <li key={analysisNotifications.length - index}>
                <button type="button" className={`notifications-item${read.has(item) ? '' : ' unread'}`} onClick={() => {
                  setRead((items) => new Set(items).add(item))
                  setOpen(false)
                  bell.current?.focus()
                  onNavigate('Analysis')
                }}>
                  <span className="notifications-icon"><Video size={18} aria-hidden="true" /></span>
                  <span><strong>Analisis video selesai</strong><span>{item.fishCount} sidat terlacak.</span><time dateTime={new Date(item.date).toISOString()}>{notificationTime.format(item.date)}</time></span>
                  {!read.has(item) && <span className="notifications-unread" aria-label="Belum dibaca" />}
                </button>
              </li>
            ))}
          </ul> : <p className="notifications-empty">Belum ada pemberitahuan. Hasil analisis video akan muncul di sini setelah selesai.</p>}
        </section>
        <span className="top-divider" />
        <div className="profile-button"><span className="avatar">{username.slice(0, 2).toUpperCase()}</span><span className="profile-copy"><b>{displayUsername}</b></span></div>
        <button className="icon-button" type="button" aria-label="Keluar" title="Keluar" onClick={onLogout}><LogOut size={17} /></button>
      </div>
    </header>
  )
}
