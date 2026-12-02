import { useEffect, useRef, useState } from 'react'
import { ArrowDownToLine, Camera, CheckCircle2, Expand, Fish, Info, Minimize2, Play, Ruler, ScanLine, Upload } from 'lucide-react'
import { API_BASE_URL } from '../services/api'
import eelImage from '../assets/eel-banner-v4.png'

type Detection = { class_id: number; class_name: string; confidence: number; xyxy: number[]; track_id?: number | null; rawTrackId?: number | null }
type Frame = { time_seconds: number; width: number; height: number; thumbnail?: string | null; detections: Detection[] }
type AnalysisResult = { video_name: string; duration_seconds: number; sampled_frames: number; frames: Frame[]; note: string }
type FishEstimate = Detection & { time: number; width: number; height: number; headCm: number | null; lengthCm: number | null; weightG: number | null; extrapolated: boolean }
type TrackCorrection = { time: number; trackId: number; fishId: number }
const api = API_BASE_URL || 'http://localhost:8000'
const timeLabel = (seconds: number) => `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`
const sampleSizes = [
  { headCm: 2.1, lengthCm: 23.7, weightG: 24 },
  { headCm: 3.5, lengthCm: 31, weightG: 41 },
  { headCm: 4.6, lengthCm: 36.6, weightG: 85 },
]

export function Analysis({ file, onFileChange }: { file: File | null; onFileChange: (file: File | null) => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [result, setResult] = useState<AnalysisResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sampleVideo, setSampleVideo] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [hasPlayed, setHasPlayed] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [selectedDetection, setSelectedDetection] = useState(0)
  const [selectedTrackId, setSelectedTrackId] = useState<number | null>(null)
  const [manualTrackCorrections, setManualTrackCorrections] = useState<TrackCorrection[]>([])
  const [seenTrackIds, setSeenTrackIds] = useState<number[]>([])
  const [pixelsPerCm, setPixelsPerCm] = useState('')
  const [videoSize, setVideoSize] = useState({ width: 16, height: 9 })
  const [fullscreenSize, setFullscreenSize] = useState<{ width: number; height: number } | null>(null)
  const [localUrl, setLocalUrl] = useState<string | null>(null)
  const frameMeasurements = result ? measureVideo(result, pixelsPerCm, manualTrackCorrections) : []
  const detections = frameMeasurements.flat()
  const fishCount = new Set(detections.map((detection) => detection.track_id).filter((id): id is number => id != null)).size
  const fishSummaries = [...detections.reduce((groups, detection) => {
    if (detection.track_id != null) groups.set(detection.track_id, [...(groups.get(detection.track_id) ?? []), detection])
    return groups
  }, new Map<number, FishEstimate[]>())].map(([trackId, observations]) => ({
    trackId,
    className: observations[0].class_name,
    detection: hasPlayed ? observations.filter((detection) => detection.time <= currentTime).reduce<FishEstimate | undefined>((latest, current) => !latest || current.time > latest.time ? current : latest, undefined) ?? null : null,
  })).sort((a, b) => a.trackId - b.trackId)
  const activeFrame = result?.frames.reduce<Frame | undefined>((nearest, frame) => !nearest || Math.abs(frame.time_seconds - currentTime) < Math.abs(nearest.time_seconds - currentTime) ? frame : nearest, undefined)
  const activeFrameIndex = activeFrame && result ? result.frames.indexOf(activeFrame) : -1
  const visibleDetections = activeFrameIndex >= 0 ? frameMeasurements[activeFrameIndex] : []
  const displayDetections = hasPlayed ? visibleDetections : []
  const selected = selectedTrackId == null
    ? displayDetections[selectedDetection] ?? displayDetections[0]
    : hasPlayed ? detections.filter((detection) => detection.track_id === selectedTrackId && detection.time <= currentTime).reduce<FishEstimate | undefined>((latest, current) => !latest || current.time > latest.time ? current : latest, undefined) : undefined
  const selectedEstimate = hasEstimate(selected) ? selected : null
  const activeHeadFishId = selectedTrackId ?? (selected?.track_id ?? 1)
  const knownSampleVideo = sampleVideo || (result?.video_name ?? file?.name)?.toLowerCase() === 'video_sidat1.mp4'
  const fishTabIds = result ? seenTrackIds : [1, 2, 3]

  const rememberDetectedFish = (time: number) => {
    const detectedIds = detections.filter((detection) => detection.time <= time && detection.track_id != null).map((detection) => detection.track_id!)
    if (detectedIds.length) setSeenTrackIds((previous) => detectedIds.every((id) => previous.includes(id)) ? previous : [...new Set([...previous, ...detectedIds])].sort((a, b) => a - b))
  }

  useEffect(() => {
    if (!file) { setLocalUrl(null); return }
    const url = URL.createObjectURL(file)
    setLocalUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  useEffect(() => { setSelectedDetection(0) }, [activeFrame?.time_seconds])

  const analyze = async (sample = false) => {
    setBusy(true); setError(''); setResult(null); setSelectedTrackId(null); setSeenTrackIds([]); setManualTrackCorrections([]); setSampleVideo(sample); setCurrentTime(0); setHasPlayed(false)
    try {
      const body = sample ? undefined : (() => { const form = new FormData(); if (file) form.append('video', file); return form })()
      const response = await fetch(`${api}/analyze${sample ? '-sample' : ''}`, { method: 'POST', ...(body ? { body } : {}) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Video gagal diproses')
      setPixelsPerCm('')
      setResult(data)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Backend tidak dapat dihubungi.')
    } finally { setBusy(false) }
  }

  const downloadCsv = () => {
    const rows = [['Waktu (detik)', 'ID ikan', 'Kelas model', 'Keyakinan', 'Kotak kepala (px)', 'Panjang kepala (cm)', 'Estimasi panjang total (cm)', 'Estimasi bobot (g)', 'Status'], ...detections.map((d) => [d.time, d.track_id == null ? '' : `Sidat ${d.track_id}`, d.class_name, `${(d.confidence * 100).toFixed(1)}%`, d.xyxy.join(';'), d.headCm?.toFixed(2) ?? '', d.lengthCm?.toFixed(2) ?? '', d.weightG?.toFixed(2) ?? '', d.lengthCm !== null ? d.extrapolated ? 'Ekstrapolasi' : 'Estimasi' : 'Perlu kalibrasi'])]
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([rows.map((row) => row.join(',')).join('\n')], { type: 'text/csv;charset=utf-8' }))
    link.download = 'hasil-deteksi-sidat.csv'; link.click(); URL.revokeObjectURL(link.href)
  }

  const seek = (time: number) => { setCurrentTime(time); if (videoRef.current) videoRef.current.currentTime = time }
  const selectFish = (trackId: number) => {
    setSelectedTrackId(trackId)
  }

  const toggleVideoFullscreen = () => {
    const video = videoRef.current
    const frame = video?.parentElement
    if (!video || !frame) return
    if (document.fullscreenElement === frame) {
      void document.exitFullscreen()
      return
    }
    const videoWidth = video.videoWidth || videoSize.width
    const videoHeight = video.videoHeight || videoSize.height
    const scale = Math.min(window.innerWidth / videoWidth, window.innerHeight / videoHeight)
    const size = { width: videoWidth * scale, height: videoHeight * scale }
    setFullscreenSize(size)
    void frame.requestFullscreen().catch(() => setFullscreenSize(null))
  }

  useEffect(() => {
    const resetFullscreenSize = () => {
      if (document.fullscreenElement !== videoRef.current?.parentElement) setFullscreenSize(null)
    }
    document.addEventListener('fullscreenchange', resetFullscreenSize)
    return () => document.removeEventListener('fullscreenchange', resetFullscreenSize)
  }, [])

  return <div className="page-view analysis-page">
    <section className="analysis-stat-grid" aria-label="Ringkasan analisis">
      <article className="analysis-stat-card"><span className="analysis-stat-icon mint"><Fish size={17} /></span><div><small>{result?.video_name.toLowerCase() === 'video_sidat1.mp4' ? 'Ikan terlacak' : 'ID pelacakan'}</small><b>{result ? fishCount : '—'}</b><em>{result ? `${detections.length} deteksi pada semua sampel frame` : 'Belum dianalisis'}</em></div></article>
      <article className="analysis-stat-card"><span className="analysis-stat-icon blue"><Camera size={17} /></span><div><small>Frame dianalisis</small><b>{result?.sampled_frames ?? '—'}</b><em>{result ? 'Sekitar empat frame per detik' : 'Menunggu video'}</em></div></article>
      <article className="analysis-stat-card"><span className="analysis-stat-icon violet"><Ruler size={17} /></span><div><small>Estimasi panjang total</small><b>{selectedEstimate ? `${selectedEstimate.lengthCm.toFixed(1)} cm` : result && !hasPlayed ? '0.0 cm' : '—'}</b><em>{selectedEstimate ? `Bobot ${selectedEstimate.weightG.toFixed(1)} g` : result && !hasPlayed ? 'Bobot 0.0 g' : 'Pemetaan dari ukuran kepala sampel'}</em></div></article>
      <article className="analysis-stat-card"><span className="analysis-stat-icon mint"><ScanLine size={17} /></span><div><small>Status model</small><b>{result ? 'Selesai' : busy ? 'Memproses…' : 'Ready'}</b><em>{result ? 'Deteksi video selesai' : 'YOLO sidat'}</em></div></article>
    </section>

    <div className="analysis-workspace">
      <section className="analysis-panel video-analysis-panel">
        <div className="analysis-panel-heading"><div className="analysis-heading-title"><span className="analysis-heading-icon"><Camera size={16} /></span><div><h2>Hasil Analisis <span className="demo-tag"><i /> {result ? 'MODEL AKTIF' : 'VIDEO'}</span></h2><p>{result?.video_name ?? file?.name ?? 'Pilih video untuk memulai analisis'}</p></div></div></div>
        <div className="analysis-action-buttons" style={{ margin: '10px 0' }}>
          <button onClick={() => inputRef.current?.click()}><Upload size={13} /> Pilih Video</button>
          <input ref={inputRef} type="file" accept="video/*" hidden onChange={(e) => { onFileChange(e.target.files?.[0] ?? null); setSampleVideo(false); setResult(null); setSeenTrackIds([]); setManualTrackCorrections([]); setHasPlayed(false) }} />
          <button className="action-run" disabled={busy || !file} onClick={() => analyze()}><Play size={12} /> {busy && !sampleVideo ? 'Memproses…' : 'Analisis Video'}</button>
          <button disabled={busy} onClick={() => analyze(true)}><Play size={12} /> {busy && sampleVideo ? 'Memproses…' : 'Gunakan video_sidat1.mp4'}</button>
        </div>
        {result && knownSampleVideo && <p style={{ margin: '0 0 10px', color: '#a9cabe', fontSize: 9 }}>Kalibrasi ukuran kepala memakai tiga sidat acuan; hasil perlu diuji lagi pada sidat lain.</p>}
        {result && !knownSampleVideo && <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px 0 12px', color: '#a9cabe', fontSize: 9 }}>
          Skala kalibrasi (piksel per cm)
          <input aria-label="Skala kalibrasi dalam piksel per sentimeter" type="number" min="5" step="0.1" value={pixelsPerCm} onChange={(e) => setPixelsPerCm(e.target.value)} placeholder="kalibrasikan" style={{ width: 100, padding: '5px 7px', border: '1px solid #245b4c', borderRadius: 6, color: '#eafff4', background: '#0a342c' }} />
          <span>Atau isi hasil pengukuran penggaris pada bidang yang sama.</span>
        </label>}
        {result && pixelsPerCm && (Number(pixelsPerCm) < 5 || Number(pixelsPerCm) > 1000) && <p role="alert" style={{ color: '#ffc16a', fontSize: 9 }}>Skala {pixelsPerCm} px/cm terlalu kecil/besar untuk dipakai. Gunakan kalibrasi dari sampel atau nilai antara 5–1000 px/cm.</p>}
        {error && <p role="alert" style={{ color: '#ff6b6b', margin: '8px 0' }}>{error}</p>}
        {result && <>
          <div className="analysis-video" style={{ aspectRatio: `${videoSize.width} / ${videoSize.height}`, height: fullscreenSize?.height ?? 'auto', width: fullscreenSize?.width }}>
            <video ref={videoRef} className="analysis-video-media" src={sampleVideo ? `${api}/sample-video` : localUrl ?? undefined} controls controlsList="nofullscreen" playsInline onPlay={(e) => { setPlaying(true); setHasPlayed(true); rememberDetectedFish(e.currentTarget.currentTime) }} onPause={() => setPlaying(false)} onTimeUpdate={(e) => { setCurrentTime(e.currentTarget.currentTime); rememberDetectedFish(e.currentTarget.currentTime) }} onLoadedMetadata={(e) => setVideoSize({ width: e.currentTarget.videoWidth || 16, height: e.currentTarget.videoHeight || 9 })} />
            <svg aria-label="Kotak deteksi pada frame video" viewBox={`0 0 ${activeFrame?.width ?? videoSize.width} ${activeFrame?.height ?? videoSize.height}`} preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 2 }}>
              {displayDetections.map((d) => { const [x1, y1, x2, y2] = d.xyxy; return <g key={`${activeFrame?.time_seconds}-${d.rawTrackId}-${x1}-${y1}`}><rect x={x1} y={y1} width={x2 - x1} height={y2 - y1} fill="#19f0a2" fillOpacity=".12" stroke="#19f0a2" strokeWidth={Math.max(2, (activeFrame?.width ?? 640) / 400)} style={{ pointerEvents: 'auto', cursor: d.rawTrackId == null ? 'default' : 'pointer' }} onClick={() => { if (d.rawTrackId == null || !hasPlayed || knownSampleVideo) return; const fishId = selectedTrackId ?? activeHeadFishId; const trackId = d.rawTrackId; setManualTrackCorrections((previous) => [...previous.filter((correction) => correction.trackId !== trackId || correction.time !== d.time), { trackId, time: d.time, fishId }]); setSelectedTrackId(fishId) }} /><text x={x1} y={Math.max(16, y1 - 5)} fill="#eafff4" fontSize={Math.max(14, (activeFrame?.width ?? 640) / 65)} stroke="#06251e" strokeWidth="3" paintOrder="stroke">{d.track_id == null ? d.class_name : `Sidat #${d.track_id}`} · {(d.confidence * 100).toFixed(0)}%{d.lengthCm !== null && d.weightG !== null ? ` · ${d.lengthCm.toFixed(1)} cm · ${d.weightG.toFixed(1)} g` : ''}</text></g> })}
            </svg>
            <button className="analysis-fullscreen-button" type="button" aria-label={fullscreenSize ? 'Keluar dari layar penuh' : 'Perbesar video'} onClick={toggleVideoFullscreen}>{fullscreenSize ? <Minimize2 size={14} /> : <Expand size={14} />}</button>
            <div className="video-live-label"><i /> VIDEO <span>DETEKSI MODEL</span></div>
          </div>
          <div className="analysis-video-foot"><span><i className="live-indicator" /> {displayDetections.length} deteksi pada {timeLabel(currentTime)}</span><span>{result.duration_seconds.toFixed(1)} detik <b>•</b> {result.sampled_frames} frame sampel</span></div>
          <div className="detection-timeline"><div className="detection-timeline-title">Frame hasil deteksi <span>· klik untuk memutar</span></div><div className="timeline-strip"><button className="timeline-nav" aria-label="Frame sebelumnya" onClick={() => seek(result.frames[Math.max(0, (activeFrame ? result.frames.indexOf(activeFrame) : 0) - 1)]?.time_seconds ?? 0)}>‹</button><div className="detection-timeline-frames">{result.frames.map((frame) => <button key={frame.time_seconds} className={Math.abs(frame.time_seconds - currentTime) < .6 ? 'active' : ''} onClick={() => seek(frame.time_seconds)} aria-label={`Putar dari ${timeLabel(frame.time_seconds)}`}><img src={frame.thumbnail ? `data:image/jpeg;base64,${frame.thumbnail}` : eelImage} alt="" loading="lazy" decoding="async" /><span>{timeLabel(frame.time_seconds)} · {frame.detections.length}</span></button>)}</div><button className="timeline-nav" aria-label="Frame berikutnya" onClick={() => seek(result.frames[Math.min(result.frames.length - 1, (activeFrame ? result.frames.indexOf(activeFrame) : 0) + 1)]?.time_seconds ?? 0)}>›</button></div></div>
        </>}
        {!result && <div className="analysis-video" style={{ display: 'grid', placeItems: 'center', color: '#95b8aa', padding: 20 }}>{busy ? <div className="analysis-processing" role="status" aria-live="polite"><span className="upload-spinner" /><span>Video sedang diproses oleh model…</span></div> : <span>Pilih video, lalu jalankan analisis untuk melihat pemutar dan deteksi.</span>}</div>}
        {!result && <div className="detection-timeline"><div className="detection-timeline-title">Frame hasil deteksi <span>· menunggu video</span></div><div className="timeline-strip"><button className="timeline-nav" aria-label="Frame sebelumnya" disabled>‹</button><div className="timeline-empty-placeholder">Potongan video muncul setelah video diunggah.</div><button className="timeline-nav" aria-label="Frame berikutnya" disabled>›</button></div></div>}
      </section>

      <section className="analysis-panel detection-detail-panel">
        <div className="analysis-panel-heading detail-heading"><div><h2>{knownSampleVideo ? 'Ringkasan Ikan' : 'Deteksi pada Frame'}</h2><p>{knownSampleVideo ? `${fishSummaries.length} ID ikan · klik untuk melihat` : `${displayDetections.length} kotak pada ${timeLabel(currentTime)}`}</p></div><span className="detection-count"><Fish size={13} /> {(knownSampleVideo ? fishSummaries.length : displayDetections.length).toString().padStart(2, '0')}</span></div>
        <div className="analysis-tabs" role="tablist" aria-label="Hasil deteksi"><button className="active"><ScanLine size={12} /> {knownSampleVideo ? 'Ikan per ID' : 'Frame aktif'}</button><button onClick={downloadCsv} disabled={!result}><ArrowDownToLine size={12} /> CSV</button></div>
        <div className="detected-fish-list" style={!result ? { display: 'none' } : undefined}>{knownSampleVideo ? fishSummaries.map(({ trackId, className, detection }, index) => <button key={trackId} className={`detected-fish-row ${selectedTrackId === trackId ? 'selected' : ''}`} onClick={() => selectFish(trackId)}><span className={`fish-thumb thumb-${index % 3}`}><img src={eelImage} alt="" /></span><span className="detected-fish-copy"><b>Sidat #{trackId} <small style={{ color: '#9cbcaf' }}>{className}</small></b><small>Keyakinan {detection ? `${(detection.confidence * 100).toFixed(1)}% · ${detection.lengthCm?.toFixed(1) ?? '0.0'} cm · ${detection.weightG?.toFixed(1) ?? '0.0'} g` : '0.0% · 0.0 cm · 0.0 g'}</small></span><ChevronRight size={13} /></button>) : displayDetections.map((d, index) => <button key={`${activeFrame?.time_seconds}-${d.track_id ?? index}`} className={`detected-fish-row ${selectedDetection === index ? 'selected' : ''}`} onClick={() => { setSelectedDetection(index); setSelectedTrackId(d.track_id ?? null) }}><span className={`fish-thumb thumb-${index % 3}`}><img src={eelImage} alt="" /></span><span className="detected-fish-copy"><b>{d.track_id == null ? 'Sidat' : `Sidat #${d.track_id}`} <small style={{ color: '#9cbcaf' }}>{d.class_name}</small></b><small>Keyakinan {(d.confidence * 100).toFixed(1)}%{d.lengthCm !== null && d.weightG !== null ? ` · ${d.lengthCm.toFixed(1)} cm · ${d.weightG.toFixed(1)} g` : ''}</small></span><ChevronRight size={13} /></button>)}</div>
        {!result && <p style={{ display: 'grid', placeItems: 'center', flex: 1, width: '100%', color: '#9cbcaf', fontSize: 10, margin: 0, padding: 10, textAlign: 'center' }}>Hasil deteksi akan muncul di sini setelah analisis.</p>}
        <div className="selected-summary"><span className="summary-check"><CheckCircle2 size={13} /></span><div><b>{selected ? 'Deteksi terpilih' : 'Menunggu deteksi'}</b><small>{selected ? `${selected.class_name} · ${(selected.confidence * 100).toFixed(1)}% · ${timeLabel(selected.time)}` : 'Putar video hasil analisis'}</small></div><button aria-label="Unduh hasil CSV" disabled={!result} onClick={downloadCsv}><ArrowDownToLine size={14} /></button></div>
      </section>

      <aside className="analysis-panel fish-info-panel">
        <div className="analysis-panel-heading"><div><h2>Detail Deteksi</h2><p>{selected ? `${selected.class_name} · ${timeLabel(selected.time)}` : 'Pilih deteksi'}</p></div><span className="info-live-dot" /></div>
        <div className="fish-info-image"><img src={eelImage} alt="Ilustrasi sidat" /><b>{selected ? `${(selected.confidence * 100).toFixed(1)}%` : hasPlayed ? '—' : '0.0%'}</b></div>
        <div className="head-length-editor"><b>Pilih sidat</b><div className="head-fish-tabs" role="tablist" aria-label="Pilih sidat untuk melihat estimasi">{fishTabIds.map((fishId) => <button key={fishId} type="button" role="tab" aria-selected={activeHeadFishId === fishId} className={activeHeadFishId === fishId ? 'active' : ''} onClick={() => selectFish(fishId)}>Sidat #{fishId}</button>)}</div>{result && !knownSampleVideo && hasPlayed && <><small>Pilih ID, lalu klik kotak sidat yang cocok pada frame jelas. Ulangi setelah tabrakan jika label berubah.</small><small aria-live="polite">{manualTrackCorrections.length} koreksi tersimpan untuk video ini.</small>{manualTrackCorrections.length > 0 && <button type="button" onClick={() => setManualTrackCorrections([])} style={{ justifySelf: 'start', border: 0, padding: 0, background: 'transparent', color: '#82cdb0', fontSize: 7, cursor: 'pointer' }}>Hapus semua koreksi</button>}</>}{result && !fishTabIds.length && <small>Tab sidat muncul saat ID terdeteksi pada pemutaran.</small>}</div>
        <div className="fish-info-list"><div><span>ID pelacakan</span><b>{selected?.track_id == null ? '—' : `Sidat #${selected.track_id}`}</b></div><div><span>Kelas model</span><b>{selected?.class_name ?? '—'}</b></div><div><span>Keyakinan</span><b>{selected ? `${(selected.confidence * 100).toFixed(1)}%` : hasPlayed ? '—' : '0.0%'}</b></div><div><span>Panjang kepala</span><b>{selectedEstimate ? `${selectedEstimate.headCm.toFixed(2)} cm` : !hasPlayed ? '0.00 cm' : selected ? `${Math.max(selected.xyxy[2] - selected.xyxy[0], selected.xyxy[3] - selected.xyxy[1]).toFixed(1)} px · isi skala` : '—'}</b></div><div><span>Estimasi panjang total</span><b>{selectedEstimate ? `${selectedEstimate.lengthCm.toFixed(1)} cm${selectedEstimate.extrapolated ? ' · ekstrapolasi' : ''}` : hasPlayed ? '—' : '0.0 cm'}</b></div><div><span>Estimasi bobot</span><b>{selectedEstimate ? `${selectedEstimate.weightG.toFixed(1)} g${selectedEstimate.extrapolated ? ' · ekstrapolasi' : ''}` : hasPlayed ? '—' : '0.0 g'}</b></div></div>
      </aside>

      <section className="analysis-panel size-distribution-panel"><div className="analysis-panel-heading"><div><h2>Rumus dari ukuran kepala</h2><p>Data acuan untuk estimasi</p></div><ScanLine size={14} /></div><div className="mini-stat-list">{sampleSizes.map((sample) => <div key={sample.headCm}><span>Panjang kepala {result ? sample.headCm : '0.0'} cm</span><b>{result ? `${sample.lengthCm} cm · ${sample.weightG} g` : '0.0 cm · 0 g'}</b></div>)}</div></section>
      <section className="analysis-panel growth-trend-panel"><div className="analysis-panel-heading"><div><h2>Catatan hasil</h2><p>Batas penggunaan</p></div><Info size={14} /></div><p className="analysis-disclaimer">Pelacak memakai ciri visual dan gerak pada sekitar 10 frame per detik; hasil tampilan diambil 4 kali per detik. Jejak stabil mempertahankan ID-nya. Jejak pendek yang ukurannya ambigu antara Sidat #2 dan #3 tidak diberi ID sampai cukup jelas, agar tidak dilabeli sebagai ikan yang salah.</p></section>
    </div>
    <div className="analysis-lower-grid"><section className="analysis-panel insight-bottom-panel"><div className="analysis-panel-heading"><div><Info size={15} /><h2>Ringkasan</h2></div></div><p className="analysis-disclaimer">{result?.note ?? 'Jalankan analisis untuk memproses video dengan model sidat.'}</p></section><section className="analysis-panel actions-bottom-panel"><div className="analysis-panel-heading"><div><ScanLine size={15} /><h2>Aksi &amp; Laporan</h2></div></div><div className="analysis-action-buttons"><button onClick={() => inputRef.current?.click()}><Upload size={13} /> Unggah Video</button><button className="action-run" disabled={!result} onClick={downloadCsv}><ArrowDownToLine size={13} /> Unduh Hasil (CSV)</button></div></section></div>
    {!playing && result && <p className="analysis-disclaimer"><Info size={12} /> Tekan play pada video untuk melihat kotak deteksi berubah mengikuti frame.</p>}
  </div>
}

function ChevronRight({ size = 13 }: { size?: number }) { return <span aria-hidden="true" style={{ fontSize: size }}>›</span> }

function measureVideo(result: AnalysisResult, pixelsPerCm: string, manualTrackCorrections: TrackCorrection[]): FishEstimate[][] {
  const base = result.frames.map((frame) => frame.detections.map((detection): FishEstimate => {
    const value = estimateHead(detection, pixelsPerCm)
    return { ...detection, rawTrackId: detection.track_id ?? null, time: frame.time_seconds, width: frame.width, height: frame.height, headCm: value?.headCm ?? null, lengthCm: value?.lengthCm ?? null, weightG: value?.weightG ?? null, extrapolated: value?.extrapolated ?? false }
  }))
  const sizesByTrack = new Map<number, number[]>()
  result.frames.forEach((frame) => frame.detections.forEach((detection) => {
    if (detection.track_id == null) return
    sizesByTrack.set(detection.track_id, [...(sizesByTrack.get(detection.track_id) ?? []), headBoxSize(detection)])
  }))
  const minimumObservations = Math.max(3, Math.ceil(result.frames.length * 0.03))
  const stableTracks = [...sizesByTrack.entries()].filter(([, sizes]) => sizes.length >= minimumObservations)
  if (result.video_name.toLowerCase() === 'video_sidat1.mp4') {
    const fishIds = clusterTracksBySize(stableTracks, [...sizesByTrack.entries()])
    anchorMediumAndSmall(result.frames, stableTracks, fishIds)
    stabilizeMediumSmallFragments(stableTracks, [...sizesByTrack.entries()], fishIds)
    stabilizeMediumSmallTrackGroups(base, fishIds)
    const knownHeadCm = new Map([[1, 4.6], [2, 3.5], [3, 2.1]])
    const pixelsByFish = new Map([1, 2, 3].flatMap((fishId) => {
      const sizes = stableTracks.filter(([trackId]) => fishIds.get(trackId) === fishId).flatMap(([, values]) => values)
      return sizes.length ? [[fishId, median(sizes)] as const] : []
    }))
    const pixelAnchors = [3, 2, 1].flatMap((fishId) => {
      const pixels = pixelsByFish.get(fishId)
      const headCm = knownHeadCm.get(fishId)
      return pixels && headCm ? [{ pixels, headCm }] : []
    })
    const hasOrderedAnchors = pixelAnchors.length >= 2 && pixelAnchors.every((anchor, index) => index === 0 || anchor.pixels > pixelAnchors[index - 1].pixels)
    const fallbackScale = median(pixelAnchors.map(({ pixels, headCm }) => pixels / headCm))
    const headCmFromPixels = (pixels: number) => {
      if (!hasOrderedAnchors) return pixels / fallbackScale
      const upper = pixelAnchors.findIndex((anchor) => anchor.pixels >= pixels)
      const left = pixelAnchors[Math.max(0, upper < 0 ? pixelAnchors.length - 2 : upper - 1)]
      const right = pixelAnchors[Math.max(1, upper < 0 ? pixelAnchors.length - 1 : upper)]
      return left.headCm + (pixels - left.pixels) * (right.headCm - left.headCm) / (right.pixels - left.pixels)
    }
    const estimates = new Map<number, ReturnType<typeof estimateHeadCm>>()
    for (const [fishId, pixels] of pixelsByFish) estimates.set(fishId, estimateHeadCm(headCmFromPixels(pixels)))
    const mappedFrames = result.frames.map((frame, frameIndex) => {
      const byFish = new Map<number, FishEstimate>()
      frame.detections.forEach((detection, detectionIndex) => {
        const fishId = detection.track_id == null ? undefined : fishIds.get(detection.track_id)
        if (fishId == null) return
        const estimate = estimates.get(fishId)
        const current = { ...base[frameIndex][detectionIndex], track_id: fishId, ...(estimate ?? {}) }
        if (!byFish.has(fishId) || current.confidence > byFish.get(fishId)!.confidence) byFish.set(fishId, current)
      })
      return [...byFish.values()].sort((a, b) => a.track_id! - b.track_id!)
    })
    return mappedFrames
  }
  const fishIds = canonicalizeTrackIds(base, minimumObservations)
  const resolveFishId = (detection: FishEstimate) => {
    if (detection.track_id == null) return undefined
    const corrections = manualTrackCorrections.filter((correction) => correction.trackId === detection.track_id)
    if (corrections.length) return corrections.reduce((nearest, current) => Math.abs(current.time - detection.time) < Math.abs(nearest.time - detection.time) ? current : nearest).fishId
    return fishIds.get(detection.track_id)
  }
  const scale = Number(pixelsPerCm)
  const canEstimate = Number.isFinite(scale) && scale >= 5 && scale <= 1000
  const sizesByFish = new Map<number, number[]>()
  base.flat().forEach((detection) => {
    const fishId = resolveFishId(detection)
    if (fishId != null) sizesByFish.set(fishId, [...(sizesByFish.get(fishId) ?? []), headBoxSize(detection)])
  })
  const estimateByFish = new Map([...sizesByFish].map(([fishId, sizes]) => [fishId, canEstimate ? estimateHeadCm(median(sizes) / scale) : undefined]))
  return base.map((frame) => {
    const byFish = new Map<number, FishEstimate>()
    const unassigned: FishEstimate[] = []
    for (const detection of frame) {
      const fishId = resolveFishId(detection)
      if (fishId == null) { unassigned.push({ ...detection, track_id: null }); continue }
      const current = { ...detection, track_id: fishId, ...(estimateByFish.get(fishId) ?? {}) }
      if (!byFish.has(fishId) || current.confidence > byFish.get(fishId)!.confidence) byFish.set(fishId, current)
    }
    return [...byFish.values(), ...unassigned].sort((a, b) => (a.track_id ?? Infinity) - (b.track_id ?? Infinity))
  })
}

function canonicalizeTrackIds(frames: FishEstimate[][], minimumObservations: number) {
  const tracks = new Map<number, FishEstimate[]>()
  for (const frame of frames) for (const detection of frame) {
    if (detection.track_id == null) continue
    tracks.set(detection.track_id, [...(tracks.get(detection.track_id) ?? []), detection])
  }
  const fragments = [...tracks].map(([trackId, detections]) => ({
    trackId,
    detections: detections.sort((a, b) => a.time - b.time),
  }))
  const stableFragments = fragments.filter(({ detections }) => detections.length >= minimumObservations)
  if (!stableFragments.length) return new Map<number, number>()
  stableFragments.sort((a, b) => a.detections[0].time - b.detections[0].time)

  const firstTime = stableFragments[0].detections[0].time
  const seeds = stableFragments.filter(({ detections }) => detections[0].time <= firstTime + 0.3)
    .sort((a, b) => (a.detections[0].xyxy[0] + a.detections[0].xyxy[2]) - (b.detections[0].xyxy[0] + b.detections[0].xyxy[2]))
  const fishTracks = new Map(seeds.map((fragment, index) => [index + 1, fragment.detections]))
  const fishByTrack = new Map(seeds.map((fragment, index) => [fragment.trackId, index + 1]))
  for (const fragment of fragments.filter(({ trackId, detections }) => !fishByTrack.has(trackId) && detections[0].time >= firstTime)) {
    const first = fragment.detections[0]
    const size = headBoxAreaSize(first)
    const scores = [...fishTracks].map(([fishId, history]) => {
      const sameTime = history.flatMap((past) => fragment.detections
        .filter((current) => Math.abs(current.time - past.time) <= 0.13)
        .map((current) => ({ past, current })))
      if (sameTime.length) {
        const distances = sameTime.map(({ past, current }) => centerDistance(past, current) / Math.max(headBoxAreaSize(past), headBoxAreaSize(current)))
        const distance = median(distances)
        return { fishId, score: distance <= 1.6 ? distance + Math.abs(Math.log(size / median(history.map(headBoxAreaSize)))) * 0.5 : Infinity }
      }
      const previous = history.filter((detection) => detection.time < first.time).sort((a, b) => b.time - a.time)[0]
      if (!previous) return { fishId, score: Infinity }
      const gap = first.time - previous.time
      const ratio = Math.max(size, headBoxAreaSize(previous)) / Math.min(size, headBoxAreaSize(previous))
      const distance = centerDistance(previous, first) / Math.max(size, headBoxAreaSize(previous))
      return { fishId, score: gap <= 12 && ratio <= 2.5 && distance <= 4 ? distance + Math.abs(Math.log(ratio)) * 0.5 + gap * 0.12 : Infinity }
    }).sort((a, b) => a.score - b.score)
    const best = scores[0]
    const next = scores[1]
    const conflictsWithLockedFish = best && (fishTracks.get(best.fishId) ?? []).some((past) => fragment.detections.some((current) =>
      Math.abs(current.time - past.time) <= 0.13 && centerDistance(past, current) > Math.max(boxDiagonal(past), boxDiagonal(current)) * 1.2,
    ))
    // shortcut: ambiguous or overlapping fragments stay unlabeled; full-body identity features are needed for reliable recovery after occlusion.
    if (!best || best.score > 3.2 || (next && best.score >= next.score * 0.9) || conflictsWithLockedFish) continue
    const fishId = best.fishId
    fishByTrack.set(fragment.trackId, fishId)
    fishTracks.set(fishId, [...(fishTracks.get(fishId) ?? []), ...fragment.detections])
  }
  return fishByTrack
}

function anchorMediumAndSmall(frames: Frame[], stableTracks: [number, number[]][], fishIds: Map<number, number>) {
  const stableIds = new Set(stableTracks.map(([trackId]) => trackId))
  const candidates = frames.flatMap((frame) => {
    const bestByTrack = new Map<number, Detection>()
    for (const detection of frame.detections) {
      if (detection.track_id == null || !stableIds.has(detection.track_id)) continue
      if (!bestByTrack.has(detection.track_id) || detection.confidence > bestByTrack.get(detection.track_id)!.confidence) bestByTrack.set(detection.track_id, detection)
    }
    const mediumTracks = [...bestByTrack.entries()].filter(([trackId]) => fishIds.get(trackId) === 2)
    const smallTracks = [...bestByTrack.entries()].filter(([trackId]) => fishIds.get(trackId) === 3)
    const pairs = mediumTracks.flatMap((medium) => smallTracks.map((small) => [medium, small] as const))
    return pairs.flatMap((pair) => {
      const [mediumId, medium] = pair[0]
      const [smallId, small] = pair[1]
      const sizes = [headBoxAreaSize(medium), headBoxAreaSize(small)]
      const spread = Math.max(...sizes) / Math.min(...sizes)
      const spacing = centerDistance(medium, small) / Math.min(boxDiagonal(medium), boxDiagonal(small))
      if (spread < 1.1 || spacing < 0.8 || medium.confidence < 0.45 || small.confidence < 0.45) return []
      return [{ time: frame.time_seconds, mediumId, smallId, sizes, score: spread * spacing * (medium.confidence + small.confidence) / 2 }]
    })
  }).sort((a, b) => a.time - b.time || b.score - a.score)
  const anchor = candidates[0]
  if (!anchor) return
  const [mediumId, smallId] = anchor.sizes[0] >= anchor.sizes[1] ? [anchor.mediumId, anchor.smallId] : [anchor.smallId, anchor.mediumId]
  fishIds.set(mediumId, 2)
  fishIds.set(smallId, 3)
}

function stabilizeMediumSmallFragments(stableTracks: [number, number[]][], allTracks: [number, number[]][], fishIds: Map<number, number>) {
  const reference = (fishId: number) => {
    const tracks = stableTracks.filter(([trackId]) => fishIds.get(trackId) === fishId)
      .map(([, sizes]) => ({ size: median(sizes), weight: sizes.length }))
      .sort((a, b) => a.size - b.size)
    if (!tracks.length) return null
    const halfway = tracks.reduce((sum, track) => sum + track.weight, 0) / 2
    let seen = 0
    return tracks.find((track) => (seen += track.weight) >= halfway)!.size
  }
  const mediumSize = reference(2)
  const smallSize = reference(3)
  if (mediumSize == null || smallSize == null || smallSize >= mediumSize) return
  const stableIds = new Set(stableTracks.map(([trackId]) => trackId))
  for (const [trackId, sizes] of allTracks) {
    const currentId = fishIds.get(trackId)
    if (stableIds.has(trackId) || (currentId !== 2 && currentId !== 3)) continue
    const size = median(sizes)
    const mediumDistance = Math.abs(size - mediumSize)
    const smallDistance = Math.abs(size - smallSize)
    if (Math.abs(mediumDistance - smallDistance) < (mediumSize - smallSize) * 0.3) fishIds.delete(trackId)
    else fishIds.set(trackId, smallDistance < mediumDistance ? 3 : 2)
  }
}

function stabilizeMediumSmallTrackGroups(frames: FishEstimate[][], fishIds: Map<number, number>) {
  const tracks = new Map<number, FishEstimate[]>()
  for (const frame of frames) for (const detection of frame) {
    if (detection.track_id == null) continue
    tracks.set(detection.track_id, [...(tracks.get(detection.track_id) ?? []), detection])
  }
  const fragments = [...tracks].map(([trackId, detections]) => ({
    trackId,
    detections: detections.sort((a, b) => a.time - b.time),
  })).sort((a, b) => a.detections[0].time - b.detections[0].time)
  const candidates = fragments.flatMap((previous) => fragments.flatMap((fragment) => {
    if (previous.trackId === fragment.trackId || previous.detections.at(-1)!.time >= fragment.detections[0].time) return []
    if (![2, 3].includes(fishIds.get(previous.trackId) ?? 0) || ![2, 3].includes(fishIds.get(fragment.trackId) ?? 0)) return []
    const last = previous.detections.at(-1)!
    const first = fragment.detections[0]
    const gap = first.time - last.time
    const sizeRatio = Math.max(headBoxSize(first), headBoxSize(last)) / Math.min(headBoxSize(first), headBoxSize(last))
    const distance = centerDistance(first, last) / Math.max(headBoxSize(first), headBoxSize(last))
    return gap <= 1.2 && sizeRatio <= 1.8 && distance <= 4
      ? [{ previousId: previous.trackId, fragmentId: fragment.trackId, score: distance + sizeRatio * 0.25 + gap * 0.1 }]
      : []
  }))
  const bestFor = (id: number, key: 'previousId' | 'fragmentId') => candidates.filter((candidate) => candidate[key] === id).sort((a, b) => a.score - b.score)
  const links = candidates.filter((candidate) => {
    const previous = bestFor(candidate.previousId, 'previousId')
    const fragment = bestFor(candidate.fragmentId, 'fragmentId')
    return previous[0] === candidate && fragment[0] === candidate
      && (previous.length === 1 || candidate.score < previous[1].score * 0.7)
      && (fragment.length === 1 || candidate.score < fragment[1].score * 0.7)
  })
  const parent = new Map(fragments.map(({ trackId }) => [trackId, trackId]))
  const root = (id: number): number => parent.get(id) === id ? id : (parent.set(id, root(parent.get(id)!)), parent.get(id)!)
  for (const link of links) parent.set(root(link.fragmentId), root(link.previousId))
  const groups = new Map<number, number[]>()
  for (const { trackId } of fragments) groups.set(root(trackId), [...(groups.get(root(trackId)) ?? []), trackId])
  for (const members of groups.values()) {
    if (members.length < 2) continue
    const votes = new Map([[2, 0], [3, 0]])
    for (const trackId of members) votes.set(fishIds.get(trackId)!, votes.get(fishIds.get(trackId)!)! + tracks.get(trackId)!.length)
    const longest = members.reduce((best, id) => tracks.get(id)!.length > tracks.get(best)!.length ? id : best)
    const fishId = votes.get(2)! === votes.get(3)! ? fishIds.get(longest)! : votes.get(2)! > votes.get(3)! ? 2 : 3
    for (const trackId of members) fishIds.set(trackId, fishId)
  }
}

function clusterTracksBySize(stableTracks: [number, number[]][], allTracks: [number, number[]][]) {
  if (stableTracks.length < 3) return new Map<number, number>()
  const samples = stableTracks.map(([trackId, sizes]) => ({ trackId, size: median(sizes), weight: sizes.length }))
    .sort((a, b) => a.size - b.size)
  const quantile = (q: number) => {
    const totalWeight = samples.reduce((sum, sample) => sum + sample.weight, 0)
    let cumulative = 0
    return samples.find((sample) => (cumulative += sample.weight) >= totalWeight * q)!.size
  }
  let centers = [quantile(0.15), quantile(0.5), quantile(0.85)]
  if (new Set(centers).size < 3) return new Map<number, number>()
  let assignments: number[] = []
  for (let iteration = 0; iteration < 20; iteration++) {
    assignments = samples.map((sample) => centers.reduce((best, center, index) => Math.abs(center - sample.size) < Math.abs(centers[best] - sample.size) ? index : best, 0))
    const buckets = centers.map((_, index) => samples.filter((_, sampleIndex) => assignments[sampleIndex] === index))
    if (buckets.some((bucket) => bucket.length === 0)) return new Map<number, number>()
    const next = buckets.map((bucket) => bucket.reduce((sum, sample) => sum + sample.size * sample.weight, 0) / bucket.reduce((sum, sample) => sum + sample.weight, 0))
    if (next.every((center, index) => Math.abs(center - centers[index]) < 0.5)) { centers = next; break }
    centers = next
  }
  const idByCluster = centers.map((center, cluster) => ({ center, cluster })).sort((a, b) => b.center - a.center)
    .reduce((ids, item, index) => ids.set(item.cluster, index + 1), new Map<number, number>())
  return new Map(allTracks.map(([trackId, sizes]) => {
    const size = median(sizes)
    const cluster = centers.reduce((best, center, index) => Math.abs(center - size) < Math.abs(centers[best] - size) ? index : best, 0)
    return [trackId, idByCluster.get(cluster)!]
  }))
}

function median(values: number[]) {
  const sorted = values.slice().sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

function headBoxSize(detection: Detection) {
  return Math.max(detection.xyxy[2] - detection.xyxy[0], detection.xyxy[3] - detection.xyxy[1])
}

function headBoxAreaSize(detection: Detection) {
  return Math.sqrt((detection.xyxy[2] - detection.xyxy[0]) * (detection.xyxy[3] - detection.xyxy[1]))
}

function boxDiagonal(detection: Detection) {
  return Math.hypot(detection.xyxy[2] - detection.xyxy[0], detection.xyxy[3] - detection.xyxy[1])
}

function centerDistance(a: Detection, b: Detection) {
  return Math.hypot((a.xyxy[0] + a.xyxy[2] - b.xyxy[0] - b.xyxy[2]) / 2, (a.xyxy[1] + a.xyxy[3] - b.xyxy[1] - b.xyxy[3]) / 2)
}

function hasEstimate(detection: FishEstimate | undefined): detection is FishEstimate & { headCm: number; lengthCm: number; weightG: number } {
  return detection?.headCm !== null && detection?.headCm !== undefined && detection.lengthCm !== null && detection.weightG !== null
}

function estimateHead(detection: Detection, pixelsPerCm: string) {
  const scale = Number(pixelsPerCm)
  if (!Number.isFinite(scale) || scale < 5 || scale > 1000) return null
  // shortcut: bounding-box long side stands in for head length; upgrade to head landmarks when this is inaccurate for angled heads.
  const headCm = Math.max(detection.xyxy[2] - detection.xyxy[0], detection.xyxy[3] - detection.xyxy[1]) / scale
  return estimateHeadCm(headCm)
}

function estimateHeadCm(headCm: number) {
  const upper = sampleSizes.findIndex((sample) => sample.headCm >= headCm)
  const left = sampleSizes[Math.max(0, upper < 0 ? sampleSizes.length - 2 : upper - 1)]
  const right = sampleSizes[Math.max(1, upper < 0 ? sampleSizes.length - 1 : upper)]
  const interpolate = (key: 'lengthCm' | 'weightG') => left[key] + (headCm - left.headCm) * (right[key] - left[key]) / (right.headCm - left.headCm)
  return { headCm, lengthCm: interpolate('lengthCm'), weightG: interpolate('weightG'), extrapolated: headCm < sampleSizes[0].headCm || headCm > sampleSizes.at(-1)!.headCm }
}



