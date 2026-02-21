import type { ImageAnalysis, Product, SearchConfig } from '../shared/types'
import { IProductRepository } from './product.repository'

export async function searchProducts(
  analysis: ImageAnalysis,
  config: SearchConfig,
  repository: IProductRepository,
): Promise<Product[]> {
  const searchString = analysis['search-terms'].join(' ')
  return repository.searchByText(searchString, config['max-candidates'], config['category-filter'])
}
