import { useEffect, useRef, useState } from 'react'
import { Activity, ArrowUpRight, ChartNoAxesCombined, FileText, LayoutDashboard, Search, Settings, Upload, X } from 'lucide-react'
import type { PageId } from '../../App'

const destinations = [
  { page: 'Dashboard', label: 'Dashboard', detail: 'Ringkasan kolam dan hasil deteksi', icon: LayoutDashboard },
  { page: 'Video Upload', label: 'Video Monitoring', detail: 'Unggah video sidat', icon: Upload },
  { page: 'Analysis', label: 'Analisis AI', detail: 'Deteksi dan ukur sidat dari video', icon: Activity },
  { page: 'Reports', label: 'Laporan', detail: 'Tren deteksi dan ekspor CSV', icon: ChartNoAxesCombined },
  { page: 'Measurement Logs', label: 'Manajemen', detail: 'Riwayat dan catatan pengukuran', icon: FileText },
  { page: 'Settings', label: 'Pengaturan', detail: 'Preferensi aplikasi dan akun', icon: Settings },
] as const satisfies ReadonlyArray<{ page: PageId; label: string; detail: string; icon: typeof Search }>

export function MenuSearch({ onNavigate }: { onNavigate: (page: PageId) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const terms = query.toLowerCase().trim().split(/\s+/)
  const results = destinations.filter(({ label, detail }) => terms.every((term) => `${label} ${detail}`.toLowerCase().includes(term)))

  useEffect(() => {
    const openSearch = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k' || document.querySelector('dialog[open]')) return
      event.preventDefault()
      trigger.current?.focus()
      dialog.current?.showModal()
      input.current?.focus()
    }
    window.addEventListener('keydown', openSearch)
    return () => window.removeEventListener('keydown', openSearch)
  }, [])

  const select = (page: PageId) => {
    dialog.current?.close()
    onNavigate(page)
  }

  return (
    <>
      <button ref={trigger} type="button" className="search-box menu-search-trigger" aria-haspopup="dialog" onClick={() => {
        dialog.current?.showModal()
        input.current?.focus()
      }}><Search size={15} aria-hidden="true" /><span>Cari menu atau fitur</span><kbd>Ctrl K</kbd></button>
      <dialog ref={dialog} className="menu-search-dialog" aria-label="Cari menu SidatVision" onClose={() => setQuery('')}
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close() }}>
        <div className="menu-search-content">
          <form className="menu-search-field" onSubmit={(event) => {
            event.preventDefault()
            if (results.length) select(results[0].page)
          }}>
            <Search size={18} aria-hidden="true" />
            <input ref={input} type="search" aria-label="Cari menu atau fitur" placeholder="Cari menu atau fitur" value={query} onChange={(event) => setQuery(event.target.value)} />
            <button type="button" aria-label="Tutup pencarian" onClick={() => dialog.current?.close()}><X size={18} /></button>
          </form>
          <div className="menu-search-results-area">
          {results.length ? <ul className="menu-search-results">
            {results.map(({ page, label, detail, icon: Icon }) => <li key={page}>
              <button type="button" onClick={() => select(page)}>
                <Icon size={18} aria-hidden="true" /><span><strong>{label}</strong><small>{detail}</small></span><ArrowUpRight size={14} aria-hidden="true" />
              </button>
            </li>)}
          </ul> : <p role="status">Tidak ada menu yang cocok.</p>}
          </div>
        </div>
      </dialog>
    </>
  )
}
