import { useState } from 'react'
import { MainLayout } from './components/layout/MainLayout'
import { Dashboard } from './pages/Dashboard'
import { Analysis } from './pages/Analysis'
import { MeasurementLogs } from './pages/MeasurementLogs'
import { Reports } from './pages/Reports'
import { Settings } from './pages/Settings'
import { VideoUpload } from './pages/VideoUpload'
import './App.css'

export type PageId = 'Dashboard' | 'Video Upload' | 'Analysis' | 'Measurement Logs' | 'Reports' | 'Settings'

function App() {
  const [page, setPage] = useState<PageId>('Dashboard')
  const [videoFile, setVideoFile] = useState<File | null>(null)
  const [notice, setNotice] = useState('')

  const showNotice = (message: string) => {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 2600)
  }

  const content = {
    Dashboard: <Dashboard onNavigate={setPage} onNotice={showNotice} />,
    'Video Upload': <VideoUpload onNotice={showNotice} onSelect={(file) => { setVideoFile(file); setPage('Analysis') }} />,
    Analysis: <Analysis file={videoFile} onFileChange={setVideoFile} />,
    'Measurement Logs': <MeasurementLogs />,
    Reports: <Reports />,
    Settings: <Settings onNotice={showNotice} />,
  }[page]

  return (
    <MainLayout page={page} onNavigate={setPage}>
      {content}
      {notice && <div className="toast" role="status">{notice}</div>}
    </MainLayout>
  )
}

export default App
