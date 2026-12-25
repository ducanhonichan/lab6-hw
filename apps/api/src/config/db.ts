import mongoose from 'mongoose'
import { env } from './env.js'

export async function connectDatabase(): Promise<void> {
  await mongoose.connect(env.MONGODB_URI, {
    dbName: 'lab6_hw',
    serverSelectionTimeoutMS: 10000,
  })

  console.log(`MongoDB connected: ${mongoose.connection.name}`)
}