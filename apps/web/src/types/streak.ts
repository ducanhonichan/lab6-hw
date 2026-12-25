import { z } from 'zod'

export const MatchInputSchema = z.object({
  opponent: z.string().trim().min(1).max(80),
  goalsFor: z.number().int().min(0).max(30),
  goalsAgainst: z.number().int().min(0).max(30),
  position: z.number().int().min(1).max(20),
  fanReaction: z.string().trim().min(1).max(280),
})

export const MatchSchema = MatchInputSchema.extend({
  _id: z.string().min(1),
  leagueSize: z.literal(20),
  playedAt: z.iso.datetime(),
})

export type Match = z.infer<typeof MatchSchema>

export type MatchInput = z.infer<typeof MatchInputSchema>
