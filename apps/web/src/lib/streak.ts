import type { Match } from '../types/streak'

export function getMatchResult(
  match: Match,
): 'Win' | 'Draw' | 'Loss' {
  if (match.goalsFor > match.goalsAgainst) {
    return 'Win'
  }

  if (match.goalsFor < match.goalsAgainst) {
    return 'Loss'
  }

  return 'Draw'
}

export function mergeMatches(
  current: Match[],
  incoming: Match[],
): Match[] {
  const merged = new Map<string, Match>()

  for (const match of [...current, ...incoming]) {
    merged.set(match._id, match)
  }

  return Array.from(merged.values())
    .sort((a, b) =>
      Date.parse(b.playedAt) - Date.parse(a.playedAt)
      || b._id.localeCompare(a._id)
    )
    .slice(0, 100)
}

export function summarizeMatches(matches: Match[]) {
  const ordered = mergeMatches([], matches)

  const latest = ordered[0]

  let losingStreak = 0

  for (const match of ordered) {
    if (getMatchResult(match) !== 'Loss') break

    losingStreak++
  }

  return {
    losingStreak,
    position: latest?.position ?? null,
    leagueSize: latest?.leagueSize ?? null,
    secondFromBottom: latest
      ? latest.position === latest.leagueSize - 1
      : false,
    latest,
  }
}
