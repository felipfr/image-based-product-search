export interface Product {
  _id: string
  title: string
  description: string
  category: string
  type: string
  price: number
  width: number
  height: number
  depth: number
}

export interface UserConstraints {
  'max-price'?: number
  'required-materials'?: string[]
  'required-colors'?: string[]
}

export interface ImageAnalysis {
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

export interface ApiKeyStatus {
  'is-set': boolean
  'masked-key'?: string
}

export interface SearchTiming {
  'analysis-ms': number
  'search-ms': number
  'ranking-ms': number
  'total-ms': number
}

export interface SearchDebug {
  'user-query'?: string
  'search-query': string
  'candidate-count': number
  timing: SearchTiming
  'config-used': SearchConfig
}

export interface SearchResponse {
  results: RankedResult[]
  analysis: ImageAnalysis
  debug: SearchDebug
}
