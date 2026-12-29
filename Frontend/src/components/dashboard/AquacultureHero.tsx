import { useEffect, useRef } from 'react'
import { mount, unmount } from 'svelte'
import AquacultureHeroView from './AquacultureHero.svelte'

export function AquacultureHero({ onAnalyzeVideo, onReports, onInsight, length, weight, confidence, sizeSource }: { onAnalyzeVideo: () => void; onReports: () => void; onInsight: () => void; length?: string; weight?: string; confidence?: string; sizeSource?: string }) {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!host.current) return
    const component = mount(AquacultureHeroView, { target: host.current, props: { onAnalyzeVideo, onReports, onInsight, length, weight, confidence, sizeSource } })
    return () => { void unmount(component) }
  }, [onAnalyzeVideo, onReports, onInsight, length, weight, confidence, sizeSource])

  return <div ref={host} />
}
