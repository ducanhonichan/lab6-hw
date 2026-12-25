import { readFileSync } from 'node:fs'
import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { env } from './env.js'

const serviceAccount = JSON.parse(
  readFileSync(env.FIREBASE_SERVICE_ACCOUNT_PATH, 'utf8'),
)

const firebaseApp =
  getApps()[0] ??
  initializeApp({
    credential: cert(serviceAccount),
  })

export const firebaseAdminAuth = getAuth(firebaseApp)