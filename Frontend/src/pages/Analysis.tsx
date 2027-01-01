import { Modal } from '@mantine/core'
import { useReducedMotion } from '@mantine/hooks'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownToLine, Camera, CheckCircle2, Expand, Info, Minimize2, Pause, Play, Ruler, ScanLine } from 'lucide-react'
import { EelIcon } from '../components/common/EelIcon'
import { api } from '../services/api'
import type { CompletedAnalysis } from '../data/analysisHistory'
import eelImage from '../assets/eel-banner-v4.png'
import sidatReference from '../data/sidat-reference.json'

type Detection = { class_id: number; class_name: string; confidence: number; xyxy: number[]; track_id?: number | null; rawTrackId?: number | null; identity_marker?: string }
type Frame = { time_seconds: number; width: number; height: number; thumbnail?: string | null; detections: Detection[] }
type AnalysisResult = { run_id: string; video_name: string; is_reference_sample?: boolean; duration_seconds: number; sampled_frames: number; frames: Frame[]; note: string }
type FishEstimate = Detection & { time: number; width: number; height: number; headCm: number | null; lengthCm: number | null; weightG: number | null }
type CameraScale = { pixelsPerCm: number; width: number; height: number }
type Point = { x: number; y: number }
const defaultHeadCorrectionCm = 2
const maxReferenceHeadCm = sidatReference[sidatReference.length - 1].headCm
const timeLabel = (seconds: number) => `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`

export type LatestAnalysis = {
  videoName: string
  measurementSource?: string
  fishCount: number
  longest: { id: number; cm: number } | null
  heaviest: { id: number; grams: number } | null
}

export function Analysis({ active, file, onFileChange, onComplete }: { active: boolean; file: File | null; onFileChange: (file: File | null) => void; onComplete: (analysis: CompletedAnalysis) => Promise<void> }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const rulerPanelRef = useRef<HTMLDetailsElement>(null)
  const fishTabsRef = useRef<HTMLDivElement>(null)
  const lastPlaybackTime = useRef(0)
  const [scalePromptOpened, setScalePromptOpened] = useState(false)
  const [result, setResult] = useState<AnalysisResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sampleVideo, setSampleVideo] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [hasPlayed, setHasPlayed] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [videoDuration, setVideoDuration] = useState(0)
  const [completed, setCompleted] = useState(false)
  const [selectedDetection, setSelectedDetection] = useState(0)
  const [selectedTrackId, setSelectedTrackId] = useState<number | null>(null)
  const [seenTrackIds, setSeenTrackIds] = useState<number[]>([])
  const [cameraScale, setCameraScale] = useState<CameraScale | null>(null)
  const [rulerCm, setRulerCm] = useState('')
  const [rulerPixels, setRulerPixels] = useState('')
  const [scaleDraftChanged, setScaleDraftChanged] = useState(false)
  const [markingRuler, setMarkingRuler] = useState(false)
  const [rulerStart, setRulerStart] = useState<Point | null>(null)
  const [fishMark, setFishMark] = useState<{ id: number; kind: 'head' | 'body'; points: Point[] } | null>(null)
  const [fishMeasurements, setFishMeasurements] = useState<Record<number, { head?: number; body?: number }>>({})
  const [scaleError, setScaleError] = useState('')
  const [videoSize, setVideoSize] = useState({ width: 16, height: 9 })
  const [videoExpanded, setVideoExpanded] = useState(false)
  const [localUrl, setLocalUrl] = useState<string | null>(null)
  const trackedFrames = useMemo(() => result ? measureVideo(result) : [], [result])
  const firstFrame = result?.frames[0]
  const videoAspectRatio = (firstFrame?.width ?? videoSize.width) / (firstFrame?.height ?? videoSize.height)
  const overlayAspectRatio = videoExpanded ? 'xMidYMid slice' : 'none'
  const activeCameraScale = cameraScale && firstFrame?.width === cameraScale.width && firstFrame.height === cameraScale.height ? cameraScale : null
  const needsScale = !activeCameraScale || scaleDraftChanged
  const boxHeadCm = useMemo(() => activeCameraScale
    ? estimateHeadsFromCameraScale(trackedFrames, activeCameraScale.pixelsPerCm)
    : new Map<number, number>(), [trackedFrames, activeCameraScale])
  const automaticHeadCm = useMemo(() => activeCameraScale
    ? new Map([...boxHeadCm].map(([id, cm]) => [id, correctBoxHead(cm)]))
    : new Map<number, number>(), [activeCameraScale, boxHeadCm])
  const headSource = (id: number) => {
    if (activeCameraScale && fishMeasurements[id]?.head !== undefined) return 'Diukur dari dua titik'
    if (!automaticHeadCm.has(id)) return ''
    if (activeCameraScale && automaticHeadCm.get(id) === boxHeadCm.get(id)) return 'Estimasi kotak awal'
    return activeCameraScale ? 'Estimasi kotak terkoreksi' : 'Estimasi dari kotak'
  }
  const maxVideoHeadCm = [...automaticHeadCm.values()].reduce((maximum, value) => Math.max(maximum, value), maxReferenceHeadCm)
  const frameMeasurements = useMemo(() => trackedFrames.map((frame) => frame.map((detection) => {
    const id = detection.track_id
    if (id == null || !activeCameraScale) return detection
    const marked = fishMeasurements[id]
    const headCm = marked?.head !== undefined ? marked.head / activeCameraScale.pixelsPerCm : automaticHeadCm.get(id)
    const estimate = headCm === undefined ? detection : { ...detection, ...estimateManualHead(headCm) }
    return marked?.body === undefined ? estimate : { ...estimate, lengthCm: marked.body / activeCameraScale.pixelsPerCm }
  })), [trackedFrames, automaticHeadCm, activeCameraScale, fishMeasurements])
  const detections = frameMeasurements.flat()
  const fishCount = new Set(detections.map((detection) => detection.track_id).filter((id): id is number => id != null)).size
  const fishSummaries = [...detections.reduce((groups, detection) => {
    if (detection.track_id != null) groups.set(detection.track_id, [...(groups.get(detection.track_id) ?? []), detection])
    return groups
  }, new Map<number, FishEstimate[]>())].map(([trackId, observations]) => ({
    trackId,
    className: observations[0].class_name,
    detection: hasPlayed ? observations.filter((detection) => (completed || detection.time <= currentTime)).reduce<FishEstimate | undefined>((latest, current) => !latest || current.time > latest.time ? current : latest, undefined) ?? null : null,
  })).sort((a, b) => a.trackId - b.trackId)
  const activeFrame = result?.frames.reduce<Frame | undefined>((nearest, frame) => !nearest || Math.abs(frame.time_seconds - currentTime) < Math.abs(nearest.time_seconds - currentTime) ? frame : nearest, undefined)
  const activeFrameIndex = activeFrame && result ? result.frames.indexOf(activeFrame) : -1
  const previewFrame = markingRuler ? activeFrame : !hasPlayed ? firstFrame : undefined
  const framePreview = previewFrame?.thumbnail
    ? `data:image/jpeg;base64,${previewFrame.thumbnail}`
    : null
  const timelineFrames = useMemo(() => selectTimelineFrames(result?.frames ?? []), [result])
  const previousPreview = timelineFrames.findLast((frame) => frame.time_seconds < currentTime - 0.05)
  const nextPreview = timelineFrames.find((frame) => frame.time_seconds > currentTime + 0.05)
  const visibleDetections = activeFrameIndex >= 0 ? frameMeasurements[activeFrameIndex] : []
  const displayDetections = hasPlayed ? visibleDetections : []
  const selected = selectedTrackId == null
    ? displayDetections[selectedDetection] ?? displayDetections[0]
    : hasPlayed ? detections.filter((detection) => detection.track_id === selectedTrackId && (completed || detection.time <= currentTime)).reduce<FishEstimate | undefined>((latest, current) => !latest || current.time > latest.time ? current : latest, undefined) : undefined
  const selectedEstimate = hasEstimate(selected) ? selected : null
  const markedHeadPixels = selected?.track_id == null ? undefined : fishMeasurements[selected.track_id]?.head
  const reducedMotion = useReducedMotion()
  const displayedProgress = completed ? 1 : resultCountProgress(currentTime, videoDuration)
  const resultsVisible = completed || (hasPlayed && videoDuration > 0 && (!reducedMotion || displayedProgress === 1))
  const counting = resultsVisible && displayedProgress < 1
  const displayLength = (cm: number) => (cm * displayedProgress).toFixed(1)
  const displayWeight = (grams: number) => (grams * displayedProgress).toFixed(1)
  const activeHeadFishId = selectedTrackId ?? (selected?.track_id ?? 1)
  const knownSampleVideo = sampleVideo || result?.is_reference_sample === true || (result?.video_name ?? file?.name)?.toLowerCase() === 'video_sidat1.mp4'
  const showFishSummary = hasPlayed && (knownSampleVideo || (resultsVisible && !counting))
  const hasDetectionRows = !!result && (showFishSummary ? fishSummaries.length > 0 : displayDetections.length > 0)
  const fishTabIds = seenTrackIds
  const markingFishId = selected?.track_id
  const canMarkFish = !completed && !needsScale && !markingRuler && markingFishId != null
    && displayDetections.some((item) => item.track_id === markingFishId)

  const saveFishMark = (mark: NonNullable<typeof fishMark>) => {
    const pixels = mark.points.slice(1).reduce((length, point, index) => {
      const previous = mark.points[index]
      return length + Math.hypot(point.x - previous.x, point.y - previous.y)
    }, 0)
    if (!(pixels > 0 && Number.isFinite(pixels))) return
    setFishMeasurements((previous) => ({ ...previous, [mark.id]: { ...previous[mark.id], [mark.kind]: pixels } }))
    setFishMark(null)
  }

  const markPoint = (point: Point) => {
    if (fishMark) {
      const mark = { ...fishMark, points: [...fishMark.points, point] }
      if (mark.kind === 'head' && mark.points.length === 2) saveFishMark(mark)
      else setFishMark(mark)
      return
    }
    if (!rulerStart) {
      setRulerStart(point)
      return
    }
    const distance = Math.hypot(point.x - rulerStart.x, point.y - rulerStart.y)
    if (!(distance > 0)) return
    setRulerPixels(String(distance))
    setScaleDraftChanged(true)
    setMarkingRuler(false)
    setRulerStart(null)
  }

  const saveCameraScale = (pixels: number, centimeters: number) => {
    if (!activeFrame) return
    const pixelsPerCm = pixels / centimeters
    if (!(pixels > 0 && centimeters > 0 && Number.isFinite(pixelsPerCm) && pixelsPerCm > 0)) {
      setScaleError('Masukkan panjang penggaris dan jarak piksel yang lebih dari nol.')
      return
    }
    const scale = { pixelsPerCm, width: activeFrame.width, height: activeFrame.height }
    setCameraScale(scale)
    setScaleDraftChanged(false)
    setScaleError('')
    setMarkingRuler(false)
    setRulerStart(null)
  }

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

  useEffect(() => {
    if (!active) videoRef.current?.pause()
  }, [active])

  const analyze = async (sample = false) => {
    if (!sample && !file) return
    setScalePromptOpened(false)
    setScaleDraftChanged(false)
    setFishMark(null)
    setFishMeasurements({})
    setMarkingRuler(false)
    setRulerStart(null)
    setRulerPixels('')
    setScaleError('')
    lastPlaybackTime.current = 0
    setPlaying(false)
    setCompleted(false)
    setVideoDuration(0)
    setBusy(true); setError(''); setResult(null); setSelectedTrackId(null); setSeenTrackIds([]); setSampleVideo(sample); setCurrentTime(0); setHasPlayed(false)
    try {
      const body = sample ? undefined : (() => { const form = new FormData(); if (file) form.append('video', file); return form })()
      const response = await fetch(`${api}/analyze${sample ? '-sample' : ''}?background=true`, { method: 'POST', credentials: 'include', ...(body ? { body } : {}) })
      const data = await response.json().catch(() => null)
      if (!response.ok || !data) {
        const message = response.status === 413
          ? 'Ukuran video melebihi batas unggahan.'
          : response.status >= 500
            ? 'Server belum bisa menyelesaikan analisis. Tunggu sebentar lalu coba lagi. Jika masih gagal, coba klip yang lebih pendek.'
            : 'Video gagal diproses.'
        throw new Error(typeof data?.detail === 'string' ? data.detail : message)
      }
      if (response.status !== 202) {
        setResult(data)
        return
      }
      for (let attempt = 0; attempt < 150; attempt++) {
        await new Promise<void>((resolve) => window.setTimeout(resolve, 4000))
        let status: Response
        try {
          status = await fetch(`${api}/analysis-jobs/${encodeURIComponent(data.job_id)}`, { credentials: 'include', cache: 'no-store' })
        } catch {
          continue
        }
        if (status.status >= 500) continue
        const job = await status.json().catch(() => null)
        if (!status.ok || job?.status === 'failed') throw new Error(job?.detail || 'Status analisis tidak dapat dimuat.')
        if (job?.status === 'done') {
          setResult(job.result)
          return
        }
      }
      throw new Error('Analisis belum selesai setelah 10 menit. Coba lagi dengan klip yang lebih pendek.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Backend tidak dapat dihubungi.')
    } finally { setBusy(false) }
  }

  const downloadCsv = () => {
    if (!result || !completed) return
    const decimal = (value: number | null | undefined, places: number) => value?.toFixed(places).replace('.', ',') ?? ''
    const rows = [
      ['ID ikan', 'Panjang kepala (cm)', 'Sumber panjang kepala', 'Estimasi panjang total (cm)', 'Estimasi bobot (g)', 'Status'],
      ...fishSummaries.map(({ trackId, detection }) => [
        `Sidat ${trackId}`,
        decimal(detection?.headCm, 2),
        headSource(trackId),
        decimal(detection?.lengthCm, 1),
        decimal(detection?.weightG, 1),
        hasEstimate(detection) ? estimateMethod(detection.headCm) : detection?.headCm != null ? 'Di luar rentang acuan' : 'Panjang kepala belum diisi',
      ]),
    ]
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob(['\uFEFF', rows.map((row) => row.join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
    link.download = 'hasil-deteksi-sidat.csv'; link.click(); URL.revokeObjectURL(link.href)
  }

  const seek = (time: number) => {
    const video = videoRef.current
    if (!completed || markingRuler || !video) return
    video.currentTime = time
    setCurrentTime(video.currentTime)
  }
  const selectFish = (trackId: number) => {
    setSelectedTrackId(trackId)
  }

  const selectDetectionBox = (detection: FishEstimate, index: number) => {
    setSelectedDetection(index)
    setSelectedTrackId(detection.track_id ?? null)
  }

  const closeVideoFullscreen = async () => {
    const frame = videoRef.current?.parentElement
    if (frame && document.fullscreenElement === frame) await document.exitFullscreen().catch(() => undefined)
    setVideoExpanded(false)
  }

  const toggleVideoFullscreen = async () => {
    if (videoExpanded) {
      await closeVideoFullscreen()
      return
    }
    const frame = videoRef.current?.parentElement
    if (!frame) return
    setVideoExpanded(true)
    if (!window.matchMedia('(pointer: coarse)').matches && document.fullscreenEnabled && typeof frame.requestFullscreen === 'function') {
      await frame.requestFullscreen().catch(() => undefined)
    }
  }

  useEffect(() => {
    const resetExpandedVideo = () => {
      if (!document.fullscreenElement) setVideoExpanded(false)
    }
    document.addEventListener('fullscreenchange', resetExpandedVideo)
    return () => {
      document.removeEventListener('fullscreenchange', resetExpandedVideo)
    }
  }, [])

  return <div className="page-view analysis-page">
    <section className="analysis-stat-grid" aria-label="Ringkasan analisis">
      <article className="analysis-stat-card"><span className="analysis-stat-icon mint"><EelIcon size={17} /></span><div><small>{result?.video_name.toLowerCase() === 'video_sidat1.mp4' ? 'Ikan terlacak' : 'ID pelacakan'}</small><b>{result ? fishCount : '—'}</b><em>{result ? `${detections.length} deteksi pada semua sampel frame` : 'Belum dianalisis'}</em></div></article>
      <article className="analysis-stat-card"><span className="analysis-stat-icon blue"><Camera size={17} /></span><div><small>Frame dianalisis</small><b>{result?.sampled_frames ?? '—'}</b><em>{result ? 'Sekitar empat frame per detik' : 'Menunggu video'}</em></div></article>
      <article className="analysis-stat-card"><span className="analysis-stat-icon violet"><Ruler size={17} /></span><div><small>Estimasi panjang total</small><b>{resultsVisible && selectedEstimate ? `${displayLength(selectedEstimate.lengthCm)} cm` : '—'}</b><em>{!resultsVisible ? 'Hasil tersedia setelah video diputar' : selectedEstimate ? `Bobot ${displayWeight(selectedEstimate.weightG)} g${selectedEstimate.headCm > maxReferenceHeadCm ? ' · Ekstrapolasi' : ''}` : selected?.headCm != null ? 'Di luar rentang acuan' : 'Panjang kepala belum diisi'}</em></div></article>
      <article className="analysis-stat-card"><span className="analysis-stat-icon mint"><ScanLine size={17} /></span><div><small>Status model</small><b>{result ? 'Selesai' : busy ? 'Memproses…' : 'Ready'}</b><em>{result ? 'Deteksi video selesai' : 'YOLO sidat'}</em></div></article>
    </section>

    <div className="analysis-workspace">
      <div className="analysis-column">
      <section className="analysis-panel video-analysis-panel">
        <div className="analysis-panel-heading"><div className="analysis-heading-title"><span className="analysis-heading-icon"><Camera size={16} /></span><div><h2>Hasil Analisis <span className="demo-tag"><i /> {result ? 'MODEL AKTIF' : 'VIDEO'}</span></h2><p>{result ? <button type="button" className="analysis-file-trigger" aria-label={`Ganti video: ${result.video_name}`} onClick={() => inputRef.current?.click()}>{result.video_name}</button> : file?.name ?? 'Pilih video untuk memulai analisis'}</p></div></div></div>
        <div className="analysis-action-buttons" style={{ margin: '10px 0' }}>
          <input ref={inputRef} type="file" accept="video/*" hidden onChange={(event) => {
            const selectedFile = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            if (!selectedFile) return
            onFileChange(selectedFile)
            setResult(null)
            setError('')
            setCompleted(false)
            setHasPlayed(false)
          }} />
          <button className="action-run" disabled={busy || !file} onClick={() => void analyze()}><Play size={12} /> {busy && !sampleVideo ? 'Memproses…' : 'Analisis Video'}</button>
          <button disabled={busy} onClick={() => analyze(true)}><Play size={12} /> {busy && sampleVideo ? 'Memproses…' : 'Gunakan video_sidat1.mp4'}</button>
        </div>
        {result && <details ref={rulerPanelRef} className="head-length-editor">
          <summary>Skala penggaris{activeCameraScale ? ` · ${activeCameraScale.pixelsPerCm.toFixed(2)} px/cm aktif` : ''}</summary>
          <p>Jeda di frame yang jelas, lalu tandai dua ujung sisi dalam akuarium yang panjangnya diketahui. Gunakan skala ini untuk posisi kamera dan zoom yang sama.</p>
          {cameraScale && !activeCameraScale && <p>Skala tersimpan untuk video {cameraScale.width} × {cameraScale.height} piksel.</p>}
          <form className="head-length-fields" onChange={() => {
            setScaleDraftChanged(true)
            videoRef.current?.pause()
          }} onSubmit={(event) => { event.preventDefault(); saveCameraScale(Number(rulerPixels), Number(rulerCm)) }}>
            <label>Jarak asli (cm) <input type="number" min="0.01" step="any" required value={rulerCm} onChange={(event) => setRulerCm(event.target.value)} /></label>
            <label>Jarak (piksel) <input type="number" min="0.01" step="any" required value={rulerPixels} onChange={(event) => setRulerPixels(event.target.value)} /></label>
            <div className="analysis-action-buttons">
              <button type="button" disabled={!activeFrame || !!fishMark} onClick={() => {
                videoRef.current?.pause()
                setMarkingRuler(!markingRuler)
                setRulerStart(null)
              }}>{markingRuler ? 'Batalkan penandaan' : 'Tandai acuan skala'}</button>
              <button type="submit" className="action-run" disabled={!activeFrame || !rulerPixels}>Simpan skala</button>
              {cameraScale && <button type="button" onClick={() => {
                setCameraScale(null)
                videoRef.current?.pause()
                setScaleError('')
              }}>Hapus skala</button>}
            </div>
          </form>
          {scaleError && <p role="alert">{scaleError}</p>}
          {markingRuler && <p role="status">Tandai titik {rulerStart ? 'kedua' : 'pertama'} pada gambar video.</p>}
        </details>}
        {result && activeCameraScale && !completed && <div className="head-length-editor">
          <b>Ukur sidat langsung dari video</b>
          <p>Jeda di frame yang jelas dan pilih kotak ikan. Tandai kepala dari moncong sampai ujung belakang kepala, atau ikuti garis tengah tubuh sampai ujung ekor.</p>
          <div className="analysis-action-buttons">
            {(['head', 'body'] as const).map((kind) => <button key={kind} type="button" disabled={!canMarkFish || !!fishMark} onClick={() => {
              if (markingFishId == null) return
              videoRef.current?.pause()
              setFishMark({ id: markingFishId, kind, points: [] })
            }}>{kind === 'head' ? 'Ukur kepala' : 'Ukur panjang tubuh'}</button>)}
            {fishMark?.kind === 'body' && <button type="button" className="action-run" disabled={fishMark.points.length < 2} onClick={() => saveFishMark(fishMark)}>Simpan panjang tubuh</button>}
            {fishMark && <button type="button" onClick={() => setFishMark(null)}>Batal ukur</button>}
          </div>
          {fishMark && <p role="status">Sidat #{fishMark.id} · {fishMark.kind === 'head' ? (fishMark.points.length ? 'Tandai ujung belakang kepala.' : 'Tandai ujung moncong.') : 'Tandai titik sepanjang tengah tubuh, dari moncong sampai ekor.'}</p>}
          <p>Bobot tetap diperkirakan dari tabel acuan. Menandai tubuh mengukur panjangnya langsung, termasuk saat tubuh melengkung.</p>
        </div>}
        {result && !activeCameraScale && <p className="analysis-disclaimer">Kotak deteksi terbaca dalam piksel. Aktifkan skala penggaris agar kepala otomatis diperkirakan dalam cm.</p>}
        {result && <Modal.Root opened={active && scalePromptOpened} onClose={() => setScalePromptOpened(false)} centered size={400}
          returnFocus={false} portalProps={{ target: videoExpanded ? videoRef.current?.parentElement ?? undefined : undefined }}
          classNames={{ content: 'head-length-dialog' }}
          transitionProps={{ transition: 'fade-up', duration: reducedMotion ? 0 : 220, exitDuration: reducedMotion ? 0 : 160 }}>
          <Modal.Overlay color="#001510" backgroundOpacity={0.58} />
          <Modal.Content>
            <Modal.Header className="head-length-header">
              <span className="head-length-icon"><Ruler size={20} /></span>
              <Modal.Title>Atur skala video</Modal.Title>
            </Modal.Header>
            <Modal.Body className="scale-prompt-body">
              <p>Isi jarak asli dalam cm dan jarak dalam piksel. Jarak piksel bisa diisi otomatis dengan menandai dua titik acuan di video.</p>
              <p>Simpan skala, lalu tekan Play.</p>
              <div className="analysis-action-buttons scale-prompt-actions">
                <button type="button" onClick={() => setScalePromptOpened(false)}>Tutup</button>
                <button type="button" className="action-run" onClick={async () => {
                  setScalePromptOpened(false)
                  await closeVideoFullscreen()
                  const panel = rulerPanelRef.current
                  if (panel) {
                    panel.open = true
                    panel.scrollIntoView({ block: 'center' })
                  }
                }}>Buka skala penggaris</button>
              </div>
            </Modal.Body>
          </Modal.Content>
        </Modal.Root>}
        {error && <p role="alert" style={{ color: '#ff6b6b', margin: '8px 0' }}>{error}</p>}
        {result && <>
          <div className={`analysis-video${videoExpanded ? ' analysis-video-expanded' : ''}`} style={videoExpanded ? undefined : { aspectRatio: videoAspectRatio, height: 'auto' }}>
            <video ref={videoRef} className="analysis-video-media" src={sampleVideo ? `${api}/sample-video` : localUrl ?? undefined} playsInline disablePictureInPicture
              style={{ visibility: framePreview ? 'hidden' : undefined, pointerEvents: 'none' }}
              onPlay={(event) => {
                if (needsScale) {
                  event.currentTarget.pause()
                  setScalePromptOpened(true)
                  return
                }
                setMarkingRuler(false)
                setRulerStart(null)
                setPlaying(true)
                setHasPlayed(true)
                rememberDetectedFish(event.currentTarget.currentTime)
              }}
              onPause={() => setPlaying(false)}
              onSeeking={(event) => {
                const video = event.currentTarget
                if (!completed && video.currentTime !== lastPlaybackTime.current) video.currentTime = lastPlaybackTime.current
              }}
              onTimeUpdate={(event) => {
                const video = event.currentTarget
                if (video.seeking) return
                lastPlaybackTime.current = video.currentTime
                setCurrentTime(video.currentTime)
                rememberDetectedFish(video.currentTime)
              }}
              onEnded={(event) => {
                const video = event.currentTarget
                if (video.seeking || !video.ended || completed) return
                setCurrentTime(video.currentTime)
                setPlaying(false)
                setCompleted(true)
                const finalFish = new Map<number, FishEstimate>()
                for (const detection of detections) {
                  const trackId = detection.track_id
                  if (trackId != null && detection.time > (finalFish.get(trackId)?.time ?? -1)) finalFish.set(trackId, detection)
                }
                void onComplete({
                  id: result.run_id,
                  videoName: result.video_name,
                  fish: Array.from(finalFish, ([trackId, { confidence, lengthCm, weightG }]) => ({ trackId, confidence, lengthCm, weightG })),
                })
              }}
              onLoadedMetadata={(event) => {
                const video = event.currentTarget
                setVideoSize({ width: video.videoWidth || 16, height: video.videoHeight || 9 })
                setVideoDuration(Number.isFinite(video.duration) ? video.duration : 0)
              }} />
            {framePreview && <img className="analysis-video-media" src={framePreview} alt="Cuplikan video untuk acuan skala" style={{ objectFit: videoExpanded ? 'cover' : 'fill', pointerEvents: 'none' }} />}
            <svg aria-label="Kotak deteksi pada frame video" viewBox={`0 0 ${activeFrame?.width ?? videoSize.width} ${activeFrame?.height ?? videoSize.height}`} preserveAspectRatio={overlayAspectRatio} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 2 }}>
              {displayDetections.map((d, index) => { const [x1, y1, x2, y2] = d.xyxy; return <g key={`${activeFrame?.time_seconds}-${d.rawTrackId}-${x1}-${y1}`}><rect x={x1} y={y1} width={x2 - x1} height={y2 - y1} fill="#19f0a2" fillOpacity=".12" stroke="#19f0a2" strokeWidth={Math.max(2, (activeFrame?.width ?? 640) / 400)} style={{ pointerEvents: 'auto', cursor: 'pointer' }} onClick={() => selectDetectionBox(d, index)} /><text x={x1} y={Math.max(16, y1 - 5)} fill="#eafff4" fontSize={Math.max(14, (activeFrame?.width ?? 640) / 65)} stroke="#06251e" strokeWidth="3" paintOrder="stroke">{d.track_id == null ? d.class_name : `Sidat #${d.track_id}`} · {(d.confidence * 100).toFixed(0)}%{resultsVisible && d.lengthCm !== null && d.weightG !== null ? ` · ${displayLength(d.lengthCm)} cm · ${displayWeight(d.weightG)} g${d.headCm != null && d.headCm > maxReferenceHeadCm ? ' · Ekstrapolasi' : ''}` : ''}</text></g> })}
            </svg>
            {(markingRuler || fishMark) && activeFrame && <svg viewBox={`0 0 ${activeFrame.width} ${activeFrame.height}`} preserveAspectRatio={overlayAspectRatio}
              aria-label={fishMark ? 'Tandai ukuran sidat' : 'Tandai acuan skala'}
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: 4, cursor: 'crosshair' }}
              onClick={(event) => {
                const transform = event.currentTarget.getScreenCTM()
                if (!transform) return
                const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse())
                markPoint({ x: point.x, y: point.y })
              }}>
              {fishMark && <polyline points={fishMark.points.map(({ x, y }) => `${x},${y}`).join(' ')} fill="none" stroke="#ffcb68" strokeWidth={2} vectorEffect="non-scaling-stroke" />}
              {fishMark?.points.map(({ x, y }, index) => <circle key={index} cx={x} cy={y} r={activeFrame.width * 0.006} fill="#ffcb68" />)}
              {rulerStart && <circle cx={rulerStart.x} cy={rulerStart.y} r={activeFrame.width * 0.012} fill="#ffcb68" stroke="#06251e" strokeWidth={2} vectorEffect="non-scaling-stroke" />}
            </svg>}
            <button className="analysis-fullscreen-button" type="button" aria-label={videoExpanded ? 'Keluar dari layar penuh' : 'Perbesar video'} onClick={toggleVideoFullscreen}>{videoExpanded ? <Minimize2 size={14} /> : <Expand size={14} />}</button>
            <div className="video-live-label"><i /> VIDEO <span>DETEKSI MODEL</span></div>
            {!markingRuler && !fishMark && <div className="analysis-playback">
              <button type="button" aria-label={playing ? 'Jeda video' : 'Putar video'} onClick={() => {
                const video = videoRef.current
                if (!video) return
                if (video.paused && needsScale) setScalePromptOpened(true)
                else if (video.paused) void video.play().catch(() => setError('Video tidak dapat diputar.'))
                else video.pause()
              }}>{playing ? <Pause size={16} /> : <Play size={16} />}</button>
              {completed && videoDuration > 0
                ? <input type="range" aria-label="Posisi pemutaran video" aria-valuetext={timeLabel(currentTime)}
                    min={0} max={videoDuration} step="any" value={currentTime}
                    onChange={(event) => seek(event.currentTarget.valueAsNumber)} />
                : <progress aria-label="Progres pemutaran video" max={videoDuration || 1} value={currentTime} />}
              <time>{timeLabel(currentTime)} / {timeLabel(videoDuration)}</time>
            </div>}
          </div>
          <p className="analysis-disclaimer" role="status">{completed ? 'Video selesai · hasil akhir dan CSV tersedia' : counting ? 'Hasil estimasi · angka bergerak menuju hasil akhir' : resultsVisible ? 'Estimasi akhir · CSV tersedia setelah video selesai' : 'Putar video untuk melihat estimasi.'}</p>
          <div className="analysis-video-foot"><span><i className="live-indicator" /> {displayDetections.length} deteksi pada {timeLabel(currentTime)}</span><span>{result.duration_seconds.toFixed(1)} detik <b>•</b> {result.sampled_frames} frame sampel</span></div>
          <div className="detection-timeline">
            <div className="detection-timeline-title">Cuplikan tiap 20 detik <span>{completed ? '· pilih cuplikan untuk ditinjau' : '· navigasi terbuka setelah video selesai'}</span></div>
            <div className="timeline-strip">
              <button className="timeline-nav" aria-label="Cuplikan sebelumnya" disabled={!completed || !previousPreview} onClick={() => { if (previousPreview) seek(previousPreview.time_seconds) }}>‹</button>
              <div className="detection-timeline-frames">
                {timelineFrames.length ? timelineFrames.map((frame) => (
                  <button key={frame.time_seconds} className={Math.abs(frame.time_seconds - currentTime) < .6 ? 'active' : ''} disabled={!completed}
                    onClick={() => seek(frame.time_seconds)} aria-label={`Tinjau cuplikan ${timeLabel(frame.time_seconds)}`}
                    title={`Frame asli pada detik ${frame.time_seconds.toLocaleString('id-ID', { maximumFractionDigits: 2 })}`}>
                    <img src={`data:image/jpeg;base64,${frame.thumbnail}`} alt="" loading="lazy" decoding="async" />
                    <span>{timeLabel(frame.time_seconds)}</span>
                  </button>
                )) : <div className="timeline-empty-placeholder">Cuplikan asli tidak tersedia.</div>}
              </div>
              <button className="timeline-nav" aria-label="Cuplikan berikutnya" disabled={!completed || !nextPreview} onClick={() => { if (nextPreview) seek(nextPreview.time_seconds) }}>›</button>
            </div>
          </div>
        </>}
        {!result && <div className="analysis-video" style={{ display: 'grid', placeItems: 'center', color: '#95b8aa', padding: 20 }}>{busy ? <div className="analysis-processing" role="status" aria-live="polite"><span className="upload-spinner" /><span>Video sedang diproses oleh model…</span></div> : <button type="button" className="analysis-file-trigger analysis-file-drop-area" onClick={() => inputRef.current?.click()}>{file ? 'Video siap dianalisis. Klik di sini untuk mengganti file.' : 'Klik di sini untuk memilih video.'}</button>}</div>}
        {!result && <div className="detection-timeline"><div className="detection-timeline-title">Cuplikan tiap 20 detik <span>· menunggu video</span></div><div className="timeline-strip"><button className="timeline-nav" aria-label="Frame sebelumnya" disabled>‹</button><div className="timeline-empty-placeholder">Potongan video muncul setelah video diunggah.</div><button className="timeline-nav" aria-label="Frame berikutnya" disabled>›</button></div></div>}
      </section>
      <section className="analysis-panel insight-bottom-panel"><div className="analysis-panel-heading"><div><Info size={15} /><h2>Ringkasan</h2></div></div><p className="analysis-disclaimer">{result?.note ?? 'Jalankan analisis untuk memproses video dengan model sidat.'}</p></section>
      </div>
      <div className="analysis-column">
      <section className="analysis-panel detection-detail-panel">
        <div className="analysis-panel-heading detail-heading"><div><h2>{showFishSummary ? 'Ringkasan Ikan' : 'Deteksi pada Frame'}</h2><p>{showFishSummary ? `${fishSummaries.length} ID ikan · klik untuk melihat` : `${displayDetections.length} kotak pada ${timeLabel(currentTime)}`}</p></div><span className="detection-count"><EelIcon size={13} /> {(showFishSummary ? fishSummaries.length : displayDetections.length).toString().padStart(2, '0')}</span></div>
        <div className="analysis-tabs" role="tablist" aria-label="Hasil deteksi"><button className="active"><ScanLine size={12} /> {showFishSummary ? 'Ikan per ID' : 'Frame aktif'}</button><button onClick={downloadCsv} disabled={!result || !completed}><ArrowDownToLine size={12} /> CSV</button></div>
        <div className="detected-fish-list" hidden={!hasDetectionRows} style={!hasDetectionRows ? { display: 'none' } : undefined}>{showFishSummary ? fishSummaries.map(({ trackId, className, detection }, index) => <button key={trackId} className={`detected-fish-row ${selectedTrackId === trackId ? 'selected' : ''}`} onClick={() => selectFish(trackId)}><span className={`fish-thumb thumb-${index % 3}`}><img src={eelImage} alt="" /></span><span className="detected-fish-copy"><b>Sidat #{trackId} <small style={{ color: '#9cbcaf' }}>{className}</small></b><small>Keyakinan {detection ? `${(detection.confidence * 100).toFixed(1)}%${!resultsVisible ? '' : ` · ${hasEstimate(detection) ? `${displayLength(detection.lengthCm)} cm · ${displayWeight(detection.weightG)} g${detection.headCm > maxReferenceHeadCm ? ' · Ekstrapolasi' : ''}` : detection.headCm !== null ? 'Di luar rentang acuan' : 'Panjang kepala belum diisi'}`}` : '—'}</small></span><ChevronRight size={13} /></button>) : displayDetections.map((d, index) => <button key={d.track_id == null ? `box-${activeFrame?.time_seconds}-${index}` : `fish-${d.track_id}`} className={`detected-fish-row ${selectedDetection === index ? 'selected' : ''}`} onClick={() => { setSelectedDetection(index); setSelectedTrackId(d.track_id ?? null) }}><span className={`fish-thumb thumb-${index % 3}`}><img src={eelImage} alt="" /></span><span className="detected-fish-copy"><b>{d.track_id == null ? 'Sidat' : `Sidat #${d.track_id}`} <small style={{ color: '#9cbcaf' }}>{d.class_name}</small></b><small>Keyakinan {(d.confidence * 100).toFixed(1)}%{resultsVisible && d.lengthCm !== null && d.weightG !== null ? ` · ${displayLength(d.lengthCm)} cm · ${displayWeight(d.weightG)} g${d.headCm != null && d.headCm > maxReferenceHeadCm ? ' · Ekstrapolasi' : ''}` : ''}</small></span><ChevronRight size={13} /></button>)}</div>
        {!hasDetectionRows && <p role="status" style={{ display: 'grid', placeItems: 'center', flex: 1, width: '100%', color: '#9cbcaf', fontSize: 10, margin: 0, padding: 10, textAlign: 'center' }}>
          {!result ? 'Hasil deteksi akan muncul di sini setelah analisis.' : !hasPlayed ? 'Hasil deteksi akan muncul di sini setelah video diputar.' : 'Tidak ada sidat terdeteksi pada frame ini.'}
        </p>}
        <div className="selected-summary"><span className="summary-check"><CheckCircle2 size={13} /></span><div><b>{selected ? 'Deteksi terpilih' : 'Menunggu deteksi'}</b><small>{selected ? `${selected.class_name} · ${(selected.confidence * 100).toFixed(1)}% · ${timeLabel(selected.time)}` : 'Putar video hasil analisis'}</small></div><button aria-label="Unduh hasil CSV" disabled={!result || !completed} onClick={downloadCsv}><ArrowDownToLine size={14} /></button></div>
      </section>
      <section className="analysis-panel size-distribution-panel"><div className="analysis-panel-heading"><div><h2>Dasar estimasi</h2></div><ScanLine size={14} /></div><p className="analysis-disclaimer">Acuan terukur {sidatReference[0].headCm.toLocaleString('id-ID')}–{maxReferenceHeadCm.toLocaleString('id-ID')} cm. {maxVideoHeadCm > maxReferenceHeadCm ? `Batas input video ini ${maxVideoHeadCm.toLocaleString('id-ID')} cm. ` : ''}Ukuran di atas acuan dihitung dengan ekstrapolasi.</p></section>
      </div>
      <div className="analysis-column">
      <aside className="analysis-panel fish-info-panel">
        <div className="analysis-panel-heading"><div><h2>Detail Deteksi</h2><p>{selected ? `${selected.class_name} · ${timeLabel(selected.time)}` : 'Pilih deteksi'}</p></div><span className="info-live-dot" /></div>
        <div className="fish-info-image"><img src={eelImage} alt="Ilustrasi sidat" /><b>{selected ? `${(selected.confidence * 100).toFixed(1)}%` : hasPlayed ? '—' : '0.0%'}</b></div>
        {fishTabIds.length > 0 && <div className="head-length-editor">
          <b>Pilih sidat</b>
          <div className={fishTabIds.length > 3 ? 'fish-tab-slider' : undefined}>
            {fishTabIds.length > 3 && <button type="button" className="timeline-nav" aria-label="Geser daftar sidat ke kiri"
              onClick={() => { const tabs = fishTabsRef.current; if (tabs) tabs.scrollBy({ left: -tabs.clientWidth, behavior: reducedMotion ? 'instant' : 'smooth' }) }}>‹</button>}
            <div className="head-fish-tabs" ref={fishTabsRef} role="tablist" aria-label="Pilih sidat untuk melihat estimasi">
              {fishTabIds.map((fishId) => <button key={fishId} type="button" role="tab" aria-selected={activeHeadFishId === fishId}
                className={activeHeadFishId === fishId ? 'active' : ''} onClick={() => selectFish(fishId)}>Sidat #{fishId}</button>)}
            </div>
            {fishTabIds.length > 3 && <button type="button" className="timeline-nav" aria-label="Geser daftar sidat ke kanan"
              onClick={() => { const tabs = fishTabsRef.current; if (tabs) tabs.scrollBy({ left: tabs.clientWidth, behavior: reducedMotion ? 'instant' : 'smooth' }) }}>›</button>}
          </div>
        </div>}
        <div className="fish-info-list"><div><span>ID pelacakan</span><b>{selected?.track_id == null ? '—' : `Sidat #${selected.track_id}`}</b></div><div><span>Kelas model</span><b>{selected?.class_name ?? '—'}</b></div><div><span>Keyakinan</span><b>{selected ? `${(selected.confidence * 100).toFixed(1)}%` : hasPlayed ? '—' : '0.0%'}</b></div><div><span>Panjang kepala</span><b>{selected?.headCm != null ? `${selected.headCm.toFixed(2)} cm${selected.track_id != null && headSource(selected.track_id) ? ` · ${headSource(selected.track_id)}` : ''}` : selected ? `${Math.max(selected.xyxy[2] - selected.xyxy[0], selected.xyxy[3] - selected.xyxy[1]).toFixed(1)} px · panjang kepala belum diisi` : '—'}</b></div><div><span>Estimasi panjang total</span><b>{resultsVisible && selected?.lengthCm != null ? `${displayLength(selected.lengthCm)} cm${selected.track_id != null && fishMeasurements[selected.track_id]?.body !== undefined ? ' · Diukur sepanjang tubuh' : ''}` : '—'}</b></div><div><span>Estimasi bobot</span><b>{resultsVisible && selectedEstimate ? `${displayWeight(selectedEstimate.weightG)} g` : '—'}</b></div></div>
        {markedHeadPixels !== undefined && activeCameraScale && selected?.headCm != null && <div className="head-length-editor" aria-label="Perhitungan panjang kepala">
          <b>Perhitungan panjang kepala</b>
          <p>Jarak moncong ke belakang kepala ÷ skala penggaris</p>
          <strong>{markedHeadPixels.toFixed(2)} px ÷ {activeCameraScale.pixelsPerCm.toFixed(2)} px/cm ≈ {selected.headCm.toFixed(2)} cm</strong>
        </div>}
      </aside>
      <section className="analysis-panel growth-trend-panel"><div className="analysis-panel-heading"><div><h2>Catatan hasil</h2><p>Batas penggunaan</p></div><Info size={14} /></div><p className="analysis-disclaimer">Pelacak memakai ciri visual dan gerak pada sekitar 10 frame per detik; hasil tampilan diambil 4 kali per detik. Jejak stabil mempertahankan ID-nya. Jejak pendek yang ukurannya ambigu antara Sidat #2 dan #3 tidak diberi ID sampai cukup jelas, agar tidak dilabeli sebagai ikan yang salah.</p></section>
      <section className="analysis-panel actions-bottom-panel"><div className="analysis-panel-heading"><div><ScanLine size={15} /><h2>Aksi &amp; Laporan</h2></div></div><div className="analysis-action-buttons"><button className="action-run" disabled={!result || !completed} onClick={downloadCsv}><ArrowDownToLine size={13} /> Unduh Hasil (CSV)</button></div></section>
      </div>
    </div>
    {!playing && result && !completed && <p className="analysis-disclaimer"><Info size={12} /> Tekan play pada video untuk melihat kotak deteksi berubah mengikuti frame.</p>}
  </div>
}

function ChevronRight({ size = 13 }: { size?: number }) { return <span aria-hidden="true" style={{ fontSize: size }}>›</span> }

function selectTimelineFrames(frames: Frame[]) {
  const previews = new Map<number, Frame>()
  for (const frame of frames) {
    const interval = Math.floor(frame.time_seconds / 20)
    if (frame.thumbnail && !previews.has(interval)) previews.set(interval, frame)
  }
  return [...previews.values()]
}

function resultCountProgress(currentTime: number, duration: number) {
  if (duration <= 0) return 0
  const settleAt = Math.max(0, duration - 5)
  if (currentTime >= settleAt) return 1
  const step = Math.max(0, Math.floor(currentTime * 2) / 2) / settleAt
  return step * step * (3 - 2 * step)
}

function correctBoxHead(boxCm: number) {
  const correctedCm = boxCm - defaultHeadCorrectionCm
  return correctedCm >= sidatReference[0].headCm ? correctedCm : boxCm
}

function estimateHeadsFromCameraScale(frames: FishEstimate[][], pixelsPerCm: number) {
  const sizes = new Map<number, { confident: number[]; all: number[] }>()
  for (const frame of frames) for (const detection of frame) {
    const id = detection.track_id
    const [left, top, right, bottom] = detection.xyxy
    const pixels = headBoxSize(detection)
    if (id == null || !(detection.confidence >= 0.3 && left > 0 && top > 0 && right < detection.width && bottom < detection.height && pixels > 0)) continue
    const observations = sizes.get(id) ?? { confident: [], all: [] }
    observations.all.push(pixels)
    if (detection.confidence >= 0.5) observations.confident.push(pixels)
    sizes.set(id, observations)
  }
  const estimates = new Map<number, number>()
  for (const [id, { confident, all }] of sizes) {
    const observations = confident.length >= 3 ? confident : all
    // shortcut: box length is an approximation, upgrade to calibrated anatomical keypoints.
    const cm = median(observations) / pixelsPerCm
    if (observations.length >= 3 && Number.isFinite(cm) && cm > 0) estimates.set(id, cm)
  }
  return estimates
}

function estimateManualHead(headCm: number) {
  const upperIndex = sidatReference.findIndex((sample) => sample.headCm >= headCm)
  if (!Number.isFinite(headCm) || headCm < sidatReference[0].headCm) {
    return { headCm, lengthCm: null, weightG: null }
  }

  const rightIndex = upperIndex < 0 ? sidatReference.length - 1 : Math.max(1, upperIndex)
  const left = sidatReference[rightIndex - 1]
  const right = sidatReference[rightIndex]
  const fraction = (headCm - left.headCm) / (right.headCm - left.headCm)
  const lengthCm = left.lengthCm + fraction * (right.lengthCm - left.lengthCm)
  const weightG = left.weightG + fraction * (right.weightG - left.weightG)
  return {
    headCm,
    lengthCm: Number.isFinite(lengthCm) ? lengthCm : null,
    weightG: Number.isFinite(weightG) ? weightG : null,
  }
}

function estimateMethod(headCm: number) {
  return headCm > maxReferenceHeadCm ? 'Ekstrapolasi' : 'Interpolasi'
}

function measureVideo(result: AnalysisResult): FishEstimate[][] {
  const base = result.frames.map((frame) => frame.detections.map((detection): FishEstimate => {
    return { ...detection, rawTrackId: detection.track_id ?? null, time: frame.time_seconds, width: frame.width, height: frame.height, headCm: null, lengthCm: null, weightG: null }
  }))
  const sizesByTrack = new Map<number, number[]>()
  result.frames.forEach((frame) => frame.detections.forEach((detection) => {
    if (detection.track_id == null) return
    sizesByTrack.set(detection.track_id, [...(sizesByTrack.get(detection.track_id) ?? []), headBoxSize(detection)])
  }))
  const minimumObservations = Math.max(3, Math.ceil(result.frames.length * 0.03))
  const stableTracks = [...sizesByTrack.entries()].filter(([, sizes]) => sizes.length >= minimumObservations)
  if (result.is_reference_sample || result.video_name.toLowerCase() === 'video_sidat1.mp4') {
    const fishIds = clusterTracksBySize(stableTracks, [...sizesByTrack.entries()])
    anchorMediumAndSmall(result.frames, stableTracks, fishIds)
    stabilizeMediumSmallFragments(stableTracks, [...sizesByTrack.entries()], fishIds)
    stabilizeMediumSmallTrackGroups(base, fishIds)
    const mappedFrames = result.frames.map((frame, frameIndex) => {
      const byFish = new Map<number, FishEstimate>()
      frame.detections.forEach((detection, detectionIndex) => {
        const fishId = detection.track_id == null ? undefined : fishIds.get(detection.track_id)
        if (fishId == null) return
        const current = { ...base[frameIndex][detectionIndex], track_id: fishId }
        if (!byFish.has(fishId) || current.confidence > byFish.get(fishId)!.confidence) byFish.set(fishId, current)
      })
      return [...byFish.values()].sort((a, b) => a.track_id! - b.track_id!)
    })
    return mappedFrames
  }
  const fishIds = canonicalizeTrackIds(base, minimumObservations)
  const confirmedBands = base.map((frame, index) => frame.filter((box) => box.identity_marker === 'cyan_band' && box.track_id != null
    && [base[index - 1], base[index + 1]].some((neighbor) => neighbor?.some((other) =>
      other.identity_marker === 'cyan_band' && other.track_id === box.track_id && Math.abs(other.time - box.time) <= 0.35,
    ))))
  const bandVotes = new Map<number, number>()
  for (const matches of confirmedBands) {
    if (matches.length !== 1) continue
    const fishId = fishIds.get(matches[0].track_id!)
    if (fishId != null) bandVotes.set(fishId, (bandVotes.get(fishId) ?? 0) + 1)
  }
  const [firstVote, secondVote] = [...bandVotes].sort((a, b) => b[1] - a[1])
  const reservedBandId = firstVote && firstVote[1] >= Math.max(3, 2 * (secondVote?.[1] ?? 0)) ? firstVote[0] : null
  return base.map((frame, index) => {
    const byFish = new Map<number, FishEstimate>()
    const unassigned: FishEstimate[] = []
    const blueBandBoxes = reservedBandId == null ? [] : confirmedBands[index]
    const assignments = frame.map((detection) => {
      const automaticId = detection.track_id == null ? undefined : fishIds.get(detection.track_id)
      if (blueBandBoxes.length === 1 && blueBandBoxes[0] === detection) return { detection, fishId: reservedBandId, priority: 3 }
      return { detection, fishId: automaticId === reservedBandId ? undefined : automaticId, priority: 0 }
    }).sort((a, b) => b.priority - a.priority || b.detection.confidence - a.detection.confidence)
    for (const { detection, fishId } of assignments) {
      if (fishId == null || byFish.has(fishId)) { unassigned.push({ ...detection, track_id: null }); continue }
      const current = { ...detection, track_id: fishId }
      byFish.set(fishId, current)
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
    // A short track can still be distinct if it repeatedly appears alongside every known fish.
    if (fragment.detections.length >= 3) {
      const separateFrames = fragment.detections.filter((current) => [...fishTracks.values()].every((history) => {
        const simultaneous = history.filter((past) => past.time === current.time)
        return simultaneous.length > 0 && simultaneous.every((past) => centerDistance(past, current)
          > Math.max(headBoxAreaSize(past), headBoxAreaSize(current)) * 0.65)
      }))
      if (separateFrames.length >= 3) {
        const fishId = fishTracks.size + 1
        fishByTrack.set(fragment.trackId, fishId)
        fishTracks.set(fishId, fragment.detections)
        continue
      }
    }
    const first = fragment.detections[0]
    const size = headBoxAreaSize(first)
    const scores = [...fishTracks].map(([fishId, history]) => {
      const sameTime = history.flatMap((past) => fragment.detections
        .filter((current) => Math.abs(current.time - past.time) <= 0.13)
        .map((current) => ({ past, current })))
      if (sameTime.length) {
        const distances = sameTime.map(({ past, current }) => centerDistance(past, current) / Math.max(headBoxAreaSize(past), headBoxAreaSize(current)))
        const distance = median(distances)
        return { fishId, score: distances.every((offset) => offset <= 0.65) ? distance + Math.abs(Math.log(size / median(history.map(headBoxAreaSize)))) * 0.5 : Infinity }
      }
      const previous = history.filter((detection) => detection.time < first.time).sort((a, b) => b.time - a.time)[0]
      if (!previous) return { fishId, score: Infinity }
      const gap = first.time - previous.time
      const ratio = Math.max(size, headBoxAreaSize(previous)) / Math.min(size, headBoxAreaSize(previous))
      const distance = centerDistance(previous, first) / Math.max(size, headBoxAreaSize(previous))
      return { fishId, score: gap <= 2 && ratio <= 2 && distance <= 2.5 ? distance + Math.abs(Math.log(ratio)) * 0.5 + gap * 0.12 : Infinity }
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

function hasEstimate(detection: FishEstimate | null | undefined): detection is FishEstimate & { headCm: number; lengthCm: number; weightG: number } {
  return detection?.headCm !== null && detection?.headCm !== undefined && detection.lengthCm !== null && detection.weightG !== null
}
