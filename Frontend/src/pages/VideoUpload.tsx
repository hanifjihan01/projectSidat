import { useEffect, useRef, useState } from 'react'
import { Check, FileVideo2, Upload } from 'lucide-react'
import { PageHeader } from './components/PageHeader'

export function VideoUpload({ onNotice, onSelect }: { onNotice: (message: string) => void; onSelect: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const redirectTimer = useRef<number | undefined>(undefined)
  const [fileName, setFileName] = useState('')
  const [preparing, setPreparing] = useState(false)
  useEffect(() => () => window.clearTimeout(redirectTimer.current), [])
  const selectFile = (file?: File) => {
    if (!file || preparing) return
    setFileName(file.name)
    setPreparing(true)
    redirectTimer.current = window.setTimeout(() => {
      onSelect(file)
      onNotice(`${file.name} siap dianalisis.`)
    }, 2000)
  }
  return <div className="page-view"><PageHeader eyebrow="MEDIA LIBRARY" title="Video Upload" description="Add pond footage for fish detection and measurement." />
    <div className="upload-panel"><div className="upload-illustration"><div><FileVideo2 size={27} /></div><span className="upload-orbit orbit-one" /><span className="upload-orbit orbit-two" /></div>
      <h2>{fileName ? 'Video selected' : 'Upload a video'}</h2><p>Choose a recording from your device to prepare it for analysis.</p>
      <button className="primary-button upload-button" disabled={preparing} onClick={() => input.current?.click()}><Upload size={16} /> Choose video</button>
      <input ref={input} type="file" accept="video/*" hidden onChange={(event) => selectFile(event.target.files?.[0])} />
      <div className="upload-hint"><Check size={14} /> MP4, MOV, AVI <span>·</span> Up to 500 MB</div>
      {preparing && <div className="upload-processing" role="status" aria-live="polite"><span className="upload-spinner" /><b>Menyiapkan video…</b></div>}
    </div>
    <div className="upload-info-grid"><div className="info-card"><span>01</span><b>Upload footage</b><p>Use a clear, well-lit recording from your pond camera.</p></div><div className="info-card"><span>02</span><b>Review detections</b><p>See identified fish and their estimated measurements.</p></div><div className="info-card"><span>03</span><b>Export results</b><p>Keep a record of your farm's growth over time.</p></div></div>
  </div>
}
