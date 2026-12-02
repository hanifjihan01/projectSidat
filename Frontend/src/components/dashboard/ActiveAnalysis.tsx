import { Maximize2, Pause, Play, Volume2 } from 'lucide-react'
import { useRef, useState } from 'react'

const eelPhoto = 'https://cdn.media.amplience.net/i/biomar/Preservation-Initiatives-European-eel?locale=*'

export function ActiveAnalysis({ onAnalyze, analyzing }: { onAnalyze: () => void; analyzing: boolean }) {
  const [playing, setPlaying] = useState(false)
  const frame = useRef<HTMLDivElement>(null)
  return (
    <section className="active-analysis">
      <div className="section-heading"><div><h1>Active Analysis</h1><p className="subheading">Monitor your latest fish detection</p></div><span className="live-pill"><i /> Real-time results</span></div>
      <div className="analysis-card">
        <div ref={frame} className="video-frame" style={{ backgroundImage: `linear-gradient(180deg, rgba(5,19,27,.05), rgba(5,19,27,.2)), url("${eelPhoto}")` }}>
          <span className="camera-label"><span /> POND CAM 01 <b>LIVE</b></span>
          <button className={`play-button ${playing ? 'playing' : ''}`} aria-label={playing ? 'Pause preview' : 'Play preview'} onClick={() => setPlaying(!playing)}>{playing ? <Pause size={20} fill="currentColor" /> : <Play size={22} fill="currentColor" />}</button>
          <div className="video-controls"><button aria-label="Play or pause" onClick={() => setPlaying(!playing)}>{playing ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}</button><span className="video-progress"><i style={{ width: playing ? '48%' : '30%' }} /></span><span className="video-time">{playing ? '00:42' : '00:18'} / 02:36</span><Volume2 size={15} /><button aria-label="Expand preview" onClick={() => { void frame.current?.requestFullscreen?.() }}><Maximize2 size={14} /></button></div>
        </div>
        <div className="analysis-video-meta"><div><span className="meta-label">CURRENT VIDEO</span><b>pond-cam-01_oct-24.mp4</b></div><span className="meta-source">1080p <span>•</span> 30 FPS</span></div>
        <button className="primary-button" onClick={onAnalyze} disabled={analyzing}><span className="analyze-spark">✦</span> {analyzing ? 'Analyzing preview…' : 'Analyze Fish'} <span className="button-arrow">→</span></button>
      </div>
    </section>
  )
}
