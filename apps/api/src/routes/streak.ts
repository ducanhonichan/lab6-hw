import { Router } from 'express'
import { z } from 'zod'
import { StreakMatch } from '../models/StreakMatch.js'
import { requireAuth } from '../middleware/requireAuth.js'
import { pusher } from '../config/pusher.js'

const router = Router()

const CreateMatchSchema = z.strictObject({
  clientRequestId: z.uuid(),
  opponent: z.string().trim().min(1).max(80),
  goalsFor: z.number().int().min(0).max(30),
  goalsAgainst: z.number().int().min(0).max(30),
  position: z.number().int().min(1).max(20),
  fanReaction: z.string().trim().min(1).max(280),
})

const seedMatches = [
  {
    _id: 'demo-match-4',
    opponent: 'Northbridge FC',
    goalsFor: 0,
    goalsAgainst: 2,
    position: 19,
    leagueSize: 20,
    fanReaction: 'Another difficult match. We still support the team.',
    playedAt: '2026-12-20T15:00:00.000Z',
  },
  {
    _id: 'demo-match-3',
    opponent: 'Harbor Town',
    goalsFor: 1,
    goalsAgainst: 3,
    position: 18,
    leagueSize: 20,
    fanReaction: 'The defense needs improvement.',
    playedAt: '2026-12-13T15:00:00.000Z',
  },
  {
    _id: 'demo-match-2',
    opponent: 'Westfield United',
    goalsFor: 0,
    goalsAgainst: 1,
    position: 17,
    leagueSize: 20,
    fanReaction: 'A frustrating result for the supporters.',
    playedAt: '2026-12-06T15:00:00.000Z',
  },
  {
    _id: 'demo-match-1',
    opponent: 'Riverside Athletic',
    goalsFor: 2,
    goalsAgainst: 1,
    position: 15,
    leagueSize: 20,
    fanReaction: 'A much-needed victory!',
    playedAt: '2026-11-29T15:00:00.000Z',
  },
]

function serializeMatch(match: {
  _id: { toString(): string }
  opponent: string
  goalsFor: number
  goalsAgainst: number
  position: number
  leagueSize: number
  fanReaction: string
  playedAt: Date
}) {
  return {
    _id: match._id.toString(),
    opponent: match.opponent,
    goalsFor: match.goalsFor,
    goalsAgainst: match.goalsAgainst,
    position: match.position,
    leagueSize: match.leagueSize,
    fanReaction: match.fanReaction,
    playedAt: match.playedAt.toISOString(),
  }
}

router.get('/', async (_req, res) => {
  const matches = await StreakMatch.find()
    .sort({ playedAt: -1, _id: -1 })
    .limit(100)
    .lean()

  const history = [
    ...matches.map(serializeMatch),
    ...seedMatches,
  ]
    .sort((a, b) =>
      Date.parse(b.playedAt) - Date.parse(a.playedAt)
    )
    .slice(0, 100)

  res.json(history)
})

router.post('/results', requireAuth, async (req, res) => {
  const user = res.locals.user

  if (!user) {
    res.status(401).json({
      error: 'Unauthorized',
    })
    return
  }

  const result = CreateMatchSchema.safeParse(req.body)

  if (!result.success) {
    res.status(400).json({
      error: 'Invalid simulated match result',
    })
    return
  }

  const match = await StreakMatch.create({
    ...result.data,
    authorUid: user.uid,
    leagueSize: 20,
    playedAt: new Date(),
  })

  const payload = serializeMatch(match)

  try {
    await pusher.trigger(
      'lab6-hw-streak',
      'match-recorded',
      payload,
    )
  } catch {
    console.error('Streak realtime delivery failed')
  }

  res.status(201).json(payload)
})

export default router
