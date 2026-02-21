import { Collection, Db, MongoClient } from 'mongodb'

const DEFAULT_URI = 'mongodb+srv://catalog-readonly:vcRvxWHQSKUEwd7V@catalog.sontifs.mongodb.net/catalog'

let client: MongoClient
let db: Db

export async function connectDb(): Promise<void> {
  const uri = process.env.MONGODB_URI ?? DEFAULT_URI
  client = new MongoClient(uri)
  await client.connect()
  db = client.db('catalog')
  await db.command({ ping: 1 })
  console.log('Connected to MongoDB: catalog')
}

export function getDb(): Db {
  if (!db) throw new Error('Database not connected. Call connectDb() first.')
  return db
}

export function getCollection<T extends object>(name: string): Collection<T> {
  return getDb().collection<T>(name)
}

export async function closeDb(): Promise<void> {
  if (client) await client.close()
}
