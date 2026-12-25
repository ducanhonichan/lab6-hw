import { describe, expect, it } from 'vitest'
import {
  getMatchResult,
  mergeMatches,
  summarizeMatches,
} from './streak'
import { MatchSchema, type Match } from '../types/streak'

function fixture(
  id: string,
  day: string,
  goalsFor: number,
  goalsAgainst: number,
  position = 19,
): Match {
  return {
    _id: id,
    opponent: 'Demo opponent',
    goalsFor,
    goalsAgainst,
    position,
    leagueSize: 20,
    fanReaction: 'Demo fan reaction',
    playedAt: `2026-12-${day}T15:00:00.000Z`,
  }
}

describe('Man Dan FC losing streak', () => {
  it('counts consecutive losses in chronological order', () => {
    const matches = [
      fixture('1', '01', 2, 1),
      fixture('4', '04', 0, 2),
      fixture('2', '02', 0, 1),
      fixture('3', '03', 1, 3),
    ]

    const result = summarizeMatches(matches)

    expect(result.losingStreak).toBe(3)
    expect(result.secondFromBottom).toBe(true)
    expect(result.position).toBe(19)
  })

  it('resets the losing streak after a draw', () => {
    expect(
      summarizeMatches([
        fixture('1', '01', 0, 2),
        fixture('2', '02', 1, 1),
      ]).losingStreak
    ).toBe(0)
  })

  it('resets the losing streak after a win', () => {
    expect(
      summarizeMatches([
        fixture('1', '01', 0, 2),
        fixture('2', '02', 2, 1),
      ]).losingStreak
    ).toBe(0)
  })

  it('deduplicates realtime results', () => {
    const match = fixture('1', '01', 0, 2)

    expect(
      mergeMatches([match], [match])
    ).toHaveLength(1)
  })

  it('identifies last place separately from second-last', () => {
    const result = summarizeMatches([
      fixture('1', '01', 0, 2, 20),
    ])

    expect(result.secondFromBottom).toBe(false)
    expect(result.position).toBe(20)
  })

  it('rejects invalid match scores', () => {
    expect(
      MatchSchema.safeParse(
        fixture('1', '01', -1, 2)
      ).success
    ).toBe(false)
  })

  it('handles an empty match history', () => {
    expect(
      summarizeMatches([]).losingStreak
    ).toBe(0)
  })

  it('classifies win, draw and loss', () => {
    expect(getMatchResult(fixture('1', '01', 2, 1))).toBe('Win')
    expect(getMatchResult(fixture('2', '02', 1, 1))).toBe('Draw')
    expect(getMatchResult(fixture('3', '03', 0, 2))).toBe('Loss')
  })
})
