import cors from '@fastify/cors'
import multipart from '@fastify/multipart'
import fastifyRateLimit from '@fastify/rate-limit'
import fastifyStatic from '@fastify/static'
import 'dotenv/config'
import Fastify from 'fastify'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import adminRoute from './admin/admin.route'
import searchRoute from './search/search.route'
import { closeDb, connectDb } from './shared/db'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const isDev = process.env.NODE_ENV !== 'production'

const app = Fastify({
  logger: {
    level: isDev ? 'info' : 'warn',
    ...(isDev && {
      transport: {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'HH:MM:ss',
          ignore: 'pid,hostname',
          messageFormat: '{msg}',
          singleLine: false,
        },
      },
    }),
  },
})

await app.register(cors, { origin: ['http://localhost:5173', 'http://localhost:3001'] })
await app.register(fastifyRateLimit, { max: 60, timeWindow: '1 minute' })
await app.register(multipart, { limits: { fileSize: 10 * 1024 * 1024 } })

if (!isDev) {
  await app.register(fastifyStatic, {
    root: path.join(__dirname, '../../client/dist'),
    setHeaders: (res, staticPath) => {
      if (staticPath.endsWith('index.html')) {
        res.setHeader('Cache-Control', 'no-cache')
      } else {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
      }
    },
  })

  // SPA fallback
  app.setNotFoundHandler((request, reply) => {
    if (request.url.startsWith('/api/')) {
      reply.status(404).send({ error: 'API Route Not Found' })
    } else {
      reply.sendFile('index.html')
    }
  })
}

app.register(searchRoute)
app.register(adminRoute)

const shutdown = async () => {
  app.log.info('Shutting down gracefully...')
  await app.close()
  await closeDb()
  process.exit(0)
}

process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)

try {
  await connectDb()
  app.log.info('MongoDB connected')

  const port = Number(process.env.PORT ?? 3001)
  await app.listen({ port, host: '0.0.0.0' })

  if (isDev) {
    app.log.info('----------------------------------------------')
    app.log.info('Server ready on http://localhost:%d', port)
    app.log.info('API base: http://localhost:%d/api', port)
    app.log.info('----------------------------------------------')
  } else {
    app.log.info(`Production server listening on port ${port}`)
  }
} catch (err) {
  app.log.error(err)
  process.exit(1)
}
