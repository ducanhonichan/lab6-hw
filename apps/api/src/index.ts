import express from 'express'
import type { ErrorRequestHandler } from 'express'
import cors from 'cors'
import mongoose from 'mongoose'

import { env } from './config/env.js'
import { connectDatabase } from './config/db.js'
import { Post } from './models/Post.js'
import mediaRoutes from './routes/media.js'
import postRoutes from './routes/posts.js'
import streakRoutes from './routes/streak.js'
import { StreakMatch } from './models/StreakMatch.js'

const app = express()

app.disable('x-powered-by')

app.use(
  cors({
    origin: env.CORS_ORIGIN,
  }),
)

app.use(express.json({ limit: '16kb' }))

app.get(['/health', '/api/v2/health'], (_req, res) => {
  res.json({
    status: 'ok',
    service: 'lab6-api',
    database: mongoose.connection.readyState === 1
      ? 'connected'
      : 'disconnected',
  })
})

app.use('/api/v2/media', mediaRoutes)
app.use('/api/v2/posts', postRoutes)
app.use('/api/v2/streak', streakRoutes)

app.use((_req, res) => {
  res.status(404).json({
    error: 'Route not found',
  })
})

const errorHandler: ErrorRequestHandler = (
  error: unknown,
  _req,
  res,
  next,
) => {
  if (res.headersSent) {
    next(error)
    return
  }

  if (typeof error === 'object' && error !== null) {
    if ('code' in error && error.code === 11000) {
      res.status(409).json({ error: 'Duplicate post' })
      return
    }

    if ('status' in error && error.status === 400) {
      res.status(400).json({ error: 'Invalid request body' })
      return
    }

    if ('status' in error && error.status === 413) {
      res.status(413).json({ error: 'Request body too large' })
      return
    }
  }

  console.error('Unhandled server error')

  res.status(500).json({
    error: 'Internal server error',
  })
}

app.use(errorHandler)

async function start(): Promise<void> {
  await connectDatabase()
  await Post.init()
  await StreakMatch.init()

  app.listen(env.PORT, '127.0.0.1', () => {
    console.log(`API running at http://localhost:${env.PORT}`)
  })
}

start().catch(async (error: unknown) => {
  console.error('Failed to start API server', {
    name: error instanceof Error ? error.name : 'UnknownError',
    code: typeof error === 'object' && error !== null && 'code' in error
      ? error.code
      : undefined,
    message: error instanceof Error
      ? error.message.replace(/mongodb(?:\+srv)?:\/\/\S+/gi, '[REDACTED]')
      : 'Unknown startup error',
  })
  await mongoose.disconnect()
  process.exitCode = 1
})