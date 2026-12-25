import type { RequestHandler } from 'express'
import type { DecodedIdToken } from 'firebase-admin/auth'
import { firebaseAdminAuth } from '../config/firebaseAdmin.js'

declare global {
  namespace Express {
    interface Locals {
      user?: DecodedIdToken
    }
  }
}

export const requireAuth: RequestHandler = async (req, res, next) => {
  const authorization = req.get('authorization')
  const match = /^Bearer (\S+)$/i.exec(authorization ?? '')
  const token = match?.[1]

  if (!token) {
    res.status(401).json({
      error: 'Missing or invalid Authorization header',
    })
    return
  }

  try {
    res.locals.user = await firebaseAdminAuth.verifyIdToken(token, true)
  } catch {
    res.status(401).json({
      error: 'Invalid, expired or revoked Firebase ID token',
    })
    return
  }

  next()
}