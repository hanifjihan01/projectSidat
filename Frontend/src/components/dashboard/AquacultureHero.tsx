import { useEffect, useRef } from 'react'
import { mount, unmount } from 'svelte'
import AquacultureHeroView from './AquacultureHero.svelte'

export function AquacultureHero({ onAnalyzeVideo, onReports, onInsight }: { onAnalyzeVideo: () => void; onReports: () => void; onInsight: () => void }) {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!host.current) return
    const component = mount(AquacultureHeroView, { target: host.current, props: { onAnalyzeVideo, onReports, onInsight } })
    return () => { void unmount(component) }
  }, [onAnalyzeVideo, onReports, onInsight])

  return <div ref={host} />
}
