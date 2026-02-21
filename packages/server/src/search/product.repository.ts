import { getCollection } from '../shared/db'
import { Product } from '../shared/types'

export interface IProductRepository {
  searchByText(searchString: string, maxCandidates: number, categoryFilter: string[]): Promise<Product[]>
  getDistinctCategories(): Promise<string[]>
}

export class MongoProductRepository implements IProductRepository {
  async searchByText(searchString: string, maxCandidates: number, categoryFilter: string[]): Promise<Product[]> {
    const collection = getCollection<Product>('products')

    const filter: Record<string, unknown> = {
      $text: { $search: searchString },
    }

    if (categoryFilter.length > 0) filter['category'] = { $in: categoryFilter }

    const docs = await collection
      .find(filter, { projection: { score: { $meta: 'textScore' } } })
      .sort({ score: { $meta: 'textScore' } })
      .limit(maxCandidates)
      .toArray()

    return docs.map((doc) => ({
      _id: doc._id.toString(),
      title: doc.title,
      description: doc.description,
      category: doc.category,
      type: doc.type,
      price: doc.price,
      width: doc.width,
      height: doc.height,
      depth: doc.depth,
    }))
  }

  async getDistinctCategories(): Promise<string[]> {
    const collection = getCollection<Product>('products')
    const categories = await collection.distinct('category')
    return categories.sort()
  }
}
