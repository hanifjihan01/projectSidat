import { useEffect, useState } from 'react'
import { MainLayout } from './components/layout/MainLayout'
import { Dashboard } from './pages/Dashboard'
import { Analysis, type LatestAnalysis } from './pages/Analysis'
import { latestMeasuredRun, type CompletedAnalysis, type HistoryEntry } from './data/analysisHistory'
import { Login, type SignedInUser } from './pages/Login'
import { api } from './services/api'
import { MeasurementLogs } from './pages/MeasurementLogs'
import { Reports } from './pages/Reports'
import { Settings } from './pages/Settings'
import { VideoUpload } from './pages/VideoUpload'
import './App.css'

export type PageId = 'Dashboard' | 'Video Upload' | 'Analysis' | 'Measurement Logs' | 'Reports' | 'Settings'

function Workspace({ user, onLogout }: { user: SignedInUser; onLogout: () => void }) {
  const [page, setPage] = useState<PageId>('Dashboard')
  const [videoFile, setVideoFile] = useState<File | null>(null)
  const [analysisVersion, setAnalysisVersion] = useState(0)
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [historyStatus, setHistoryStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [failedAnalyses, setFailedAnalyses] = useState<CompletedAnalysis[]>([])
  const [analysisNotifications, setAnalysisNotifications] = useState<{ date: number; fishCount: number }[]>([])
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    fetch(`${api}/analysis-history`, { credentials: 'include', signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error()
        const saved: HistoryEntry[] = await response.json()
        if (controller.signal.aborted) return
        setHistory((items) => [...items, ...saved.filter((entry) => !items.some(({ id }) => id === entry.id))])
        setHistoryStatus('ready')
      })
      .catch(() => { if (!controller.signal.aborted) setHistoryStatus('error') })
    return () => controller.abort()
  }, [])

  const sortedHistory = [...history].sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt))
  const last = sortedHistory[0]
  const latestAnalysis: LatestAnalysis | null = last ? { videoName: last.videoName, fishCount: last.fish.length, longest: null, heaviest: null } : null
  const measuredRun = latestMeasuredRun(sortedHistory)
  if (latestAnalysis && measuredRun) {
    if (measuredRun !== last) latestAnalysis.measurementSource = measuredRun.completedAt
    for (const { trackId, lengthCm, weightG } of measuredRun.fish) {
      if (lengthCm !== null && (!latestAnalysis.longest || lengthCm > latestAnalysis.longest.cm)) latestAnalysis.longest = { id: trackId, cm: lengthCm }
      if (weightG !== null && (!latestAnalysis.heaviest || weightG > latestAnalysis.heaviest.grams)) latestAnalysis.heaviest = { id: trackId, grams: weightG }
    }
  }

  const saveAnalysis = async (analysis: CompletedAnalysis) => {
    setFailedAnalyses((items) => items.filter(({ id }) => id !== analysis.id))
    try {
      const response = await fetch(`${api}/analysis-history`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(analysis),
      })
      if (!response.ok) throw new Error()
      const entry: HistoryEntry = await response.json()
      setHistory((items) => items.some(({ id }) => id === entry.id) ? items : [entry, ...items])
      setAnalysisNotifications((items) => [{ date: Date.parse(entry.completedAt), fishCount: entry.fish.length }, ...items])
    } catch {
      setFailedAnalyses((items) => items.some(({ id }) => id === analysis.id) ? items : [...items, analysis])
    }
  }

  const showNotice = (message: string) => {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 2600)
  }

  const content = {
    Dashboard: <Dashboard onNavigate={setPage} history={sortedHistory} historyStatus={historyStatus} />,
    'Video Upload': <VideoUpload onNotice={showNotice} onSelect={(file) => { setVideoFile(file); setAnalysisVersion((version) => version + 1); setPage('Analysis') }} />,
    Analysis: null,
    'Measurement Logs': <MeasurementLogs history={sortedHistory} historyStatus={historyStatus} />,
    Reports: <Reports history={sortedHistory} historyStatus={historyStatus} />,
    Settings: <Settings onNotice={showNotice} />,
  }[page]

  return (
    <MainLayout page={page} onNavigate={setPage} latestAnalysis={latestAnalysis} analysisNotifications={analysisNotifications} username={user.username} onLogout={async () => {
      try {
        const response = await fetch(`${api}/auth/logout`, { method: 'POST', credentials: 'include' })
        if (response.ok) onLogout()
        else showNotice('Sesi belum bisa diakhiri. Coba lagi.')
      } catch {
        showNotice('Backend tidak dapat dihubungi.')
      }
    }}>
      {content}
      <div style={{ display: page === 'Analysis' ? 'contents' : 'none' }}>
        <Analysis key={analysisVersion} active={page === 'Analysis'} file={videoFile} onFileChange={setVideoFile} onComplete={saveAnalysis} />
      </div>
      {failedAnalyses.length > 0 ? <div className="toast" role="status">Riwayat analisis belum tersimpan. <button type="button" onClick={() => failedAnalyses.forEach(saveAnalysis)}>Coba simpan lagi</button></div> : notice && <div className="toast" role="status">{notice}</div>}
    </MainLayout>
  )
}

function App() {
  const [user, setUser] = useState<SignedInUser | null>(null)
  const [checking, setChecking] = useState(true)
  const [introFinished, setIntroFinished] = useState(false)
  const [sessionEnded, setSessionEnded] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    fetch(`${api}/auth/session`, { credentials: 'include', cache: 'no-store', signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((session) => { if (!controller.signal.aborted) setUser(session) })
      .catch(() => undefined)
      .finally(() => { if (!controller.signal.aborted) setChecking(false) })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (checking || user || introFinished) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = window.setTimeout(() => setIntroFinished(true), reducedMotion ? 0 : 2400)
    return () => window.clearTimeout(timer)
  }, [checking, user, introFinished])

  useEffect(() => {
    if (!user) return
    const controller = new AbortController()
    const checkSession = async () => {
      try {
        const response = await fetch(`${api}/auth/session`, { credentials: 'include', cache: 'no-store', signal: controller.signal })
        if (response.status !== 401 || controller.signal.aborted) return
        setSessionEnded(true)
        setIntroFinished(true)
        setUser(null)
      } catch {
        // A lost connection should not end an otherwise valid session.
      }
    }
    const timer = window.setInterval(checkSession, 5000)
    window.addEventListener('focus', checkSession)
    return () => {
      controller.abort()
      window.clearInterval(timer)
      window.removeEventListener('focus', checkSession)
    }
  }, [user])

  if (checking) return <main className="sidat-login-loading" role="status" aria-label="Memeriksa sesi"><span className="upload-spinner" aria-hidden="true" /></main>
  if (!user && !introFinished) return (
    <main className="sidat-intro">
      <div className="sidat-intro-copy">
        <h1><img src={`${import.meta.env.BASE_URL}sidat-mark.svg?v=2`} alt="" />SidatVision</h1>
        <p>Analisis video budidaya sidat</p>
      </div>
    </main>
  )
  if (!user) return <Login sessionEnded={sessionEnded} onLogin={(signedIn) => { setSessionEnded(false); setUser(signedIn) }} />
  return <Workspace user={user} onLogout={() => setUser(null)} />
}

export default App
