export type FishMeasurement = {
  trackId: number
  confidence: number
  lengthCm: number | null
  weightG: number | null
}

export type CompletedAnalysis = { id: string; videoName: string; fish: FishMeasurement[] }
export type HistoryEntry = CompletedAnalysis & { completedAt: string }

export function latestMeasuredRun(history: HistoryEntry[]) {
  return history.find(({ fish }) => fish.some(({ lengthCm, weightG }) => lengthCm !== null || weightG !== null))
}

export function summarizeFish(fish: FishMeasurement[]) {
  const lengths = fish.flatMap(({ lengthCm }) => lengthCm === null ? [] : [lengthCm])
  const weights = fish.flatMap(({ weightG }) => weightG === null ? [] : [weightG])
  const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / (values.length || 1)
  return {
    fishCount: fish.length,
    lengths,
    measuredCount: lengths.length,
    length: average(lengths),
    weight: average(weights),
    confidence: average(fish.map(({ confidence }) => confidence)) * 100,
  }
}

export function downloadAnalysisCsv(history: HistoryEntry[], filename: string) {
  const rows = [['ID analisis', 'Video', 'Waktu selesai (UTC)', 'Jumlah sidat dalam video', 'ID sidat', 'Estimasi panjang (cm)', 'Estimasi bobot (g)', 'Keyakinan (%)']]
  for (const entry of history) {
    const videoName = /^[\s]*[=+@-]|^[\t\r\n]/.test(entry.videoName) ? "'" + entry.videoName : entry.videoName
    const fields = [entry.id, videoName, new Date(entry.completedAt).toISOString(), entry.fish.length]
    if (!entry.fish.length) rows.push([...fields, '', '', '', ''].map(String))
    for (const fish of entry.fish) {
      rows.push([...fields, fish.trackId, fish.lengthCm ?? '', fish.weightG ?? '', (fish.confidence * 100).toFixed(1)].map(String))
    }
  }
  const csv = rows.map((row) => row.map((field) => '"' + field.replaceAll('"', '""') + '"').join(';')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
