import { useState, type FormEvent } from 'react'
import type { User } from 'firebase/auth'
import { useStreakFeed } from '../hooks/useStreakFeed'
import { createSimulatedMatch } from '../lib/api'
import {
  getMatchResult,
  summarizeMatches,
} from '../lib/streak'
import { MatchInputSchema } from '../types/streak'
import './StreakTracker.css'

interface StreakTrackerProps {
  user: User | null
}

export function StreakTracker({
  user,
}: StreakTrackerProps) {
  const {
    matches,
    loading,
    live,
    error,
    addMatch,
  } = useStreakFeed()

  const summary = summarizeMatches(matches)

  const [pending, setPending] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [status, setStatus] = useState('')
  const [activeReactionId, setActiveReactionId] =
    useState<string | null>(null)

  const activeReaction =
    matches.find(match => match._id === activeReactionId)
    ?? summary.latest

  const reactionIndex = matches.findIndex(
    match => match._id === activeReaction?._id
  )

  function moveReaction(offset: number) {
    const next = matches[reactionIndex + offset]

    if (next) {
      setActiveReactionId(next._id)
    }
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    if (!user || pending) return

    const form = event.currentTarget
    const data = new FormData(form)

    setSubmitError('')
    setStatus('')

    const result = MatchInputSchema.safeParse({
      opponent: data.get('opponent'),
      goalsFor: Number(data.get('goalsFor')),
      goalsAgainst: Number(data.get('goalsAgainst')),
      position: Number(data.get('position')),
      fanReaction: data.get('fanReaction'),
    })

    if (!result.success) {
      setSubmitError('Please enter a valid match result.')
      return
    }

    setPending(true)

    try {
      const match = await createSimulatedMatch(
        user,
        result.data
      )

      addMatch(match)
      setActiveReactionId(null)
      setStatus('Simulated result recorded successfully.')
      form.reset()
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Unable to record the result.'
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <section
      id="man-dan-tracker"
      className="streak-dashboard"
      aria-labelledby="streak-heading"
    >
      <header className="streak-header">
        <h2 id="streak-heading">
          Man Dan FC Losing Streak Tracker
        </h2>

        <p>Simulated league results</p>

        <p className="streak-connection" role="status">
          {live
            ? 'Realtime connected'
            : 'Realtime not connected'}
        </p>
      </header>

      {loading && (
        <p role="status">Loading match results...</p>
      )}

      {error && <p role="alert">{error}</p>}

      {summary.latest && (
        <>
          <dl className="streak-stats" aria-live="polite">
            <div className="streak-stat">
              <dt>Consecutive losses</dt>
              <dd data-testid="losing-streak">
                {summary.losingStreak === 100
                  ? '100+'
                  : summary.losingStreak}
              </dd>
            </div>

            <div className="streak-stat">
              <dt>League position</dt>
              <dd data-testid="league-position">
                {summary.position}/{summary.leagueSize}
              </dd>
              <dd className="streak-position-note">
                {summary.secondFromBottom
                  ? 'Second from bottom'
                  : 'Current standing'}
              </dd>
            </div>
          </dl>

          <section aria-labelledby="recent-matches">
            <h3 id="recent-matches">Recent matches</h3>

            <ul className="match-list">
              {matches.slice(0, 5).map(match => (
                <li key={match._id}>
                  <div>
                    <strong>{match.opponent}</strong>
                    <time dateTime={match.playedAt}>
                      {new Date(
                        match.playedAt
                      ).toLocaleDateString()}
                    </time>
                  </div>

                  <strong className="match-score">
                    {match.goalsFor} : {match.goalsAgainst}
                  </strong>

                  <span
                    className={`match-result ${getMatchResult(match).toLowerCase()}`}
                  >
                    {getMatchResult(match)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {activeReaction && (
        <section
          className="fan-reactions"
          aria-labelledby="fan-reaction-heading"
        >
          <h3 id="fan-reaction-heading">
            Fan Reaction Stories
          </h3>

          <article className="reaction-card" aria-live="polite">
            <strong>
              vs {activeReaction.opponent}
            </strong>

            <p>{activeReaction.fanReaction}</p>
          </article>

          <div className="reaction-controls">
            <button
              type="button"
              disabled={reactionIndex <= 0}
              onClick={() => moveReaction(-1)}
            >
              Newer reaction
            </button>

            <span>
              {reactionIndex + 1} of {matches.length}
            </span>

            <button
              type="button"
              disabled={reactionIndex >= matches.length - 1}
              onClick={() => moveReaction(1)}
            >
              Older reaction
            </button>
          </div>
        </section>
      )}

      {user ? (
        <section className="match-form-panel">
          <h3>Record simulated result</h3>

          <form onSubmit={handleSubmit}>
            <label>
              Opponent
              <input
                name="opponent"
                required
                maxLength={80}
                placeholder="Eastgate FC"
              />
            </label>

            <div className="match-form-grid">
              <label>
                Man Dan FC goals
                <input
                  name="goalsFor"
                  type="number"
                  min={0}
                  max={30}
                  defaultValue={0}
                  required
                />
              </label>

              <label>
                Opponent goals
                <input
                  name="goalsAgainst"
                  type="number"
                  min={0}
                  max={30}
                  defaultValue={2}
                  required
                />
              </label>

              <label>
                League position
                <input
                  name="position"
                  type="number"
                  min={1}
                  max={20}
                  defaultValue={19}
                  required
                />
              </label>
            </div>

            <label>
              Fan reaction
              <textarea
                name="fanReaction"
                required
                maxLength={280}
                placeholder="Share a reaction to the match..."
              />
            </label>

            {submitError && (
              <p role="alert">{submitError}</p>
            )}

            {status && <p role="status">{status}</p>}

            <button type="submit" disabled={pending}>
              {pending ? 'Recording...' : 'Record result'}
            </button>
          </form>
        </section>
      ) : (
        <p>Sign in to submit a simulated match result.</p>
      )}
    </section>
  )
}
