import { Download, Ellipsis, Eye, Pencil, Plus, Trash2 } from 'lucide-react'
import { StatusBadge } from '../common/StatusBadge'
import type { VideoRecord } from '../../types/analysis'

const videos: VideoRecord[] = [
  { id:'v1', name:'Video 130m - Eidees', species:'Eels', date:'Oct 24, 2024', state:'Analyzed', image:'https://cdn.media.amplience.net/i/biomar/Preservation-Initiatives-European-eel?locale=*', duration:'02:36' },
  { id:'v2', name:'Video 239m - Eiwtes', species:'Eels', date:'Oct 23, 2024', state:'Processing', image:'https://images.delfi.lt/media-api-image-cropper/v1/82ce9190-7d43-11ed-954d-25c8381c7fc7.jpg?fx=0.5&fy=0.25&h=800&w=1200', duration:'04:12' },
  { id:'v3', name:'Video 641m - Stifts', species:'Stifts', date:'Oct 22, 2024', state:'Pending', image:'https://cdn.media.amplience.net/i/biomar/Preservation-Initiatives-European-eel?locale=*', duration:'01:48' },
  { id:'v4', name:'Video 123m - Eidees', species:'Eels', date:'Oct 21, 2024', state:'Pending', image:'https://images.delfi.lt/media-api-image-cropper/v1/82ce9190-7d43-11ed-954d-25c8381c7fc7.jpg?fx=0.5&fy=0.25&h=800&w=1200', duration:'03:22' },
]

export function VideoManagement({ onNotice, onUpload }: { onNotice: (message: string) => void; onUpload: () => void }) {
  return (
    <section className="video-management">
      <div className="section-heading video-heading"><div><h2>Video Management</h2><p className="subheading">Review and manage your pond recordings</p></div><button className="secondary-button" onClick={onUpload}><Plus size={15} /> Upload video</button></div>
      <div className="video-grid">
        {videos.map((video, index) => <article className="video-card" key={video.id}>
          <div className={`video-thumb thumb-${index + 1}`} style={{ backgroundImage:`linear-gradient(180deg, rgba(11,28,36,.02), rgba(11,28,36,.45)), url("${video.image}")` }}>
            <StatusBadge state={video.state} />
            <button className="thumb-play" aria-label={`Preview ${video.name}`} onClick={() => onNotice(`Previewing ${video.name}`)}><PlayIcon /></button>
            <span className="duration">{video.duration}</span>
          </div>
          <div className="video-card-body"><b title={video.name}>{video.name}</b><small>{video.date} <span>·</span> {video.species}</small>
            <div className="video-actions">
              <button onClick={() => onNotice(`Opening ${video.name}`)}><Eye size={13} /> View</button>
              <button onClick={() => onNotice(`Editing ${video.name}`)}><Pencil size={13} /> Edit</button>
              <button onClick={() => onNotice(`Preparing export for ${video.name}`)}><Download size={13} /> Export</button>
              <button className="delete-action" aria-label="Delete video" onClick={() => onNotice('Video deletion is not connected yet')}><Trash2 size={13} /></button>
              <button className="more-action" aria-label="More options" onClick={() => onNotice(`${video.name} options`)}><Ellipsis size={15} /></button>
            </div>
          </div>
        </article>)}
      </div>
    </section>
  )
}

function PlayIcon() {
  return <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M8 5.8c0-.8.9-1.3 1.6-.9l9 6.2a1.1 1.1 0 0 1 0 1.8l-9 6.2c-.7.5-1.6 0-1.6-.9V5.8Z" fill="currentColor" /></svg>
}
