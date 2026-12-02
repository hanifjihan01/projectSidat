export type FishSpecies = 'Eels' | 'Pellmotes' | 'Stifts'
export type AnalysisState = 'Analyzed' | 'Processing' | 'Pending'

export interface FishMeasurement {
  id: string
  species: FishSpecies
  lengthCm: number
  weightG: number
  detectionTime: string
}

export interface VideoRecord {
  id: string
  name: string
  species: FishSpecies
  date: string
  state: AnalysisState
  image: string
  duration: string
}
