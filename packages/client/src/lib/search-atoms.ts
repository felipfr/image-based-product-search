import { atom } from 'jotai'

export type PipelineStep = 'idle' | 'analyzing' | 'searching' | 'ranking' | 'done' | 'error'

export interface UserConstraints {
  'max-price'?: number
  'required-materials'?: string[]
  'required-colors'?: string[]
}

export interface Analysis {
  'is-furniture': boolean
  category: string
  type: string
  style: string
  material: string
  color: string
  features: string[]
  'search-terms': string[]
  'user-query-interpretation'?: string
  'user-constraints'?: UserConstraints
}

export interface Product {
  _id: string
  title: string
  category: string
  type: string
  price: number
  width: number
  height: number
  depth: number
}

export interface RankedResult {
  product: Product
  score: number
  explanation: string
}

export interface SearchConfig {
  'max-results': number
  'max-candidates': number
  'category-filter': string[]
  'search-prompt': string
  'ranking-prompt': string
}

export interface SearchTiming {
  'analysis-ms': number
  'search-ms': number
  'ranking-ms': number
  'total-ms': number
}

export interface DebugInfo {
  'user-query'?: string
  'search-query': string
  'candidate-count': number
  timing: SearchTiming
  'config-used': SearchConfig
}

export interface SearchResponse {
  results: RankedResult[]
  analysis: Analysis
  debug: DebugInfo
}

// Core Atoms
export const selectedFileAtom = atom<File | null>(null)
export const previewAtom = atom<string | null>(null)
export const queryAtom = atom('')
export const apiKeyAtom = atom('')
export const currentStepAtom = atom<PipelineStep>('idle')
export const stepMessageAtom = atom('')
export const completedStepsAtom = atom<string[]>([])
export const analysisAtom = atom<Analysis | null>(null)
export const candidateCountAtom = atom<number | null>(null)
export const resultsAtom = atom<RankedResult[]>([])
export const debugAtom = atom<DebugInfo | null>(null)
export const errorMessageAtom = atom<string | null>(null)

// SSE ReqId
export const reqIdAtom = atom<string | null>(null)
export const abortControllerAtom = atom<AbortController | null>(null)

// Derived Atoms
export const isLoadingAtom = atom((get) => {
  const step = get(currentStepAtom)
  return !['idle', 'done', 'error'].includes(step)
})

export const showResultsAtom = atom((get) => {
  const step = get(currentStepAtom)
  const analysis = get(analysisAtom)
  return (step === 'ranking' || step === 'done') && analysis !== null
})

// Action Atoms (Setters / Resets)
export const resetPipelineAtom = atom(null, (_get, set) => {
  set(currentStepAtom, 'idle')
  set(stepMessageAtom, '')
  set(completedStepsAtom, [])
  set(analysisAtom, null)
  set(candidateCountAtom, null)
  set(resultsAtom, [])
  set(debugAtom, null)
  set(errorMessageAtom, null)
  set(reqIdAtom, null)
})

export const clearImageAtom = atom(null, (_get, set) => {
  set(selectedFileAtom, null)
  set(previewAtom, null)
  set(resetPipelineAtom)
})
