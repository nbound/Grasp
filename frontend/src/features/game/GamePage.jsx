import { AnswerForm } from './AnswerForm.jsx'
import { teamIdentity } from '../teams/teamIdentity.js'
import { KnowledgeShapes } from '../../components/ui/KnowledgeShapes.jsx'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { openGameSocket, emit } from '../../lib/gameSocket.js'
import { downloadResults } from '../../lib/api.js'

function Countdown({ deadline, serverNow }) {
  const [remaining, setRemaining] = useState(null)
  useEffect(() => {
    const delta = Date.parse(serverNow) - Date.now()
    const update = () =>
      setRemaining(
        Math.max(
          0,
          Math.ceil((Date.parse(deadline) - Date.now() - delta) / 1000),
        ),
      )
    update()
    const timer = setInterval(update, 500)
    return () => clearInterval(timer)
  }, [deadline, serverNow])
  return (
    <p role="timer" aria-label="Seconds remaining">
      {remaining ?? '…'} seconds remaining
    </p>
  )
}
function Scores({ state }) {
  const rows = state.mode === 'team' ? state.teamScores : state.leaderboard
  if (!rows.length) return <p>Scores will appear when feedback is released.</p>
  return (
    <section className="grasp-card">
      <h2>{state.mode === 'team' ? 'Team Scoreboard' : 'Leaderboard'}</h2>
      <ol className="scoreboard">
        {rows.map((row) => (
          <li
            key={row.id}
            className={
              state.mode === 'team'
                ? `team-color-${teamIdentity(row).color}`
                : undefined
            }
          >
            <span>
              #{row.rank}{' '}
              {state.mode === 'team'
                ? `${teamIdentity(row).symbol} ${teamIdentity(row).name}`
                : row.nickname}
            </span>
            <strong>{row.score.toLocaleString()} pts</strong>
          </li>
        ))}
      </ol>
      <p className="grasp-muted">
        Equal scores share a rank. Speed never changes points.
      </p>
    </section>
  )
}
export function GamePage() {
  const { sessionId } = useParams()
  return <Game key={sessionId} sessionId={sessionId} />
}
function Game({ sessionId }) {
  const connection = useRef(null)
  const retryConnection = useRef(null)
  const [state, setState] = useState(null),
    [status, setStatus] = useState('connecting'),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const [muted, setMuted] = useState(true),
    audio = useRef(null),
    played = useRef('')
  useEffect(() => {
    const { socket, close, retry } = openGameSocket()
    retryConnection.current = retry
    connection.current = socket
    let alive = true
    const accept = (value) => {
      if (alive)
        setState((old) =>
          !old || value.revision >= old.revision ? value : old,
        )
    }
    const sync = async () => {
      try {
        const reply = await emit(socket, 'game_sync', { sessionId })
        accept(reply.state)
        if (alive) {
          setStatus('connected')
          setError('')
        }
      } catch (e) {
        if (alive) setError(e.message)
      }
    }
    socket.on('connect', sync)
    socket.on('disconnect', () => {
      if (alive) setStatus('reconnecting')
    })
    socket.on('connect_error', () => {
      if (alive) setStatus('reconnecting')
    })
    socket.on('game_update', accept)
    socket.connect()
    const resync = setInterval(() => {
      if (socket.connected) void sync()
    }, 15000)
    return () => {
      alive = false
      clearInterval(resync)
      connection.current = null
      retryConnection.current = null
      close()
    }
  }, [sessionId])
  useEffect(() => {
    const key = `${state?.question?.id}:${state?.feedback?.correct}`
    if (
      !state?.feedback ||
      muted ||
      state.isHost ||
      played.current === key ||
      !audio.current
    )
      return
    played.current = key
    const context = audio.current,
      oscillator = context.createOscillator(),
      gain = context.createGain()
    oscillator.frequency.value = state.feedback.correct ? 660 : 220
    gain.gain.setValueAtTime(0.05, context.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.2)
    oscillator.connect(gain)
    gain.connect(context.destination)
    oscillator.start()
    oscillator.stop(context.currentTime + 0.2)
  }, [state, muted])
  useEffect(
    () => () => {
      void audio.current?.close()
    },
    [],
  )
  async function command(action, extra = {}) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const reply = await emit(connection.current, `game_${action}`, {
        sessionId,
        revision: state.revision,
        ...extra,
      })
      const next =
        reply.state ??
        (await emit(connection.current, 'game_sync', { sessionId })).state
      setState((old) => (next.revision >= old.revision ? next : old))
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  async function download() {
    try {
      await downloadResults(sessionId)
    } catch (e) {
      setError(e.message)
    }
  }
  const disabled = busy || status !== 'connected'
  return (
    <main
      className={`wide game-page ${state && !state.isHost && state.mode === 'team' ? `team-color-${teamIdentity(state.teams.find((t) => t.id === state.teamId)).color}` : 'host-progress'} ${state?.feedback && !state.isHost ? (state.feedback.correct ? 'feedback-correct' : 'feedback-incorrect') : ''}`}
    >
      <div className="page-heading game-connection">
        <p role="status">
          {status === 'connected'
            ? '● Connected'
            : 'Connection unavailable. Your saved answers are safe.'}
        </p>
        {status !== 'connected' && (
          <div className="actions">
            <button onClick={() => retryConnection.current?.()}>
              Retry Connection
            </button>
            <Link to="/login">Sign In Again</Link>
          </div>
        )}
        <button
          aria-pressed={!muted}
          onClick={() => {
            if (muted) {
              audio.current ||= new AudioContext()
              void audio.current.resume()
            }
            setMuted((v) => !v)
          }}
        >
          {muted ? 'Sound Off' : 'Sound On'}
        </button>
      </div>
      {error && (
        <p className="grasp-error" role="alert">
          {error}
        </p>
      )}
      {!state && (
        <p>
          Restoring your game… <Link to="/join">Back to Join</Link>
        </p>
      )}
      {state && (
        <>
          <p className="grasp-eyebrow">
            {state.mode.replaceAll('_', ' ')} · {state.title}
          </p>
          {state.phase === 'lobby' ? (
            <>
              <div className="lobby-hero">
                <div>
                  <h1>Game Lobby</h1>
                  <p>
                    Join at <strong>{window.location.origin}/join</strong>
                  </p>
                  <p
                    className="game-pin"
                    aria-label={`Game PIN ${state.pin.split('').join(' ')}`}
                  >
                    {state.pin}
                  </p>
                  <p>
                    {state.players.filter((p) => p.connected).length} connected
                    · {state.players.length} joined
                  </p>
                  {!state.isHost && (
                    <p>
                      You are{' '}
                      <strong>
                        {
                          state.players.find((p) => p.id === state.playerId)
                            ?.nickname
                        }
                      </strong>
                      , on{' '}
                      {
                        teamIdentity(
                          state.teams.find((t) => t.id === state.teamId),
                        ).name
                      }
                      .
                    </p>
                  )}
                </div>
                <KnowledgeShapes />
              </div>
              <div className="quiz-grid">
                {state.teams.map((team) => (
                  <section
                    key={team.id}
                    className={`grasp-card team-card team-color-${teamIdentity(team).color}`}
                  >
                    <div className="team-heading">
                      <span className="team-badge" aria-hidden="true">
                        {teamIdentity(team).symbol}
                      </span>
                      <div>
                        <p className="grasp-eyebrow">Team {team.id}</p>
                        <h2>{teamIdentity(team).name}</h2>
                      </div>
                    </div>
                    <ul>
                      {state.players
                        .filter((p) => p.teamId === team.id)
                        .map((p) => (
                          <li key={p.id} className="player-chip">
                            {p.nickname}{' '}
                            <span className="grasp-muted">
                              {p.connected ? '· ready' : '· disconnected'}
                            </span>
                          </li>
                        ))}
                    </ul>
                  </section>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="progress-heading">
                <label htmlFor="game-progress">
                  Question{' '}
                  {Math.min(state.questionIndex + 1, state.questionCount)} of{' '}
                  {state.questionCount}
                </label>
                <span>
                  {state.feedback && !state.isHost
                    ? `✦ ${state.feedback.streak} answer streak`
                    : ''}
                </span>
              </div>
              <progress
                id="game-progress"
                max={state.questionCount}
                value={
                  state.phase === 'results'
                    ? state.questionCount
                    : state.questionIndex + 1
                }
              />
              {state.phase !== 'results' && state.question && (
                <>
                  <h1 className={state.isHost ? 'host-question' : undefined}>
                    {state.question.prompt}
                  </h1>
                  {state.deadline && (
                    <Countdown
                      deadline={state.deadline}
                      serverNow={state.serverNow}
                    />
                  )}
                  {state.isHost ? (
                    <section
                      className="grasp-card host-answer-summary"
                      aria-label="Live answer counts"
                    >
                      <p role="status" aria-live="polite">
                        {state.answerCount} of {state.players.length} answered
                      </p>
                      {['matching', 'short_answer'].includes(
                        state.question.type,
                      ) ? (
                        <progress
                          className="host-answer-bar"
                          aria-label="Students answered"
                          max={Math.max(1, state.players.length)}
                          value={state.answerCount || 0}
                        />
                      ) : (
                        <ul className="host-answer-options">
                          {state.question.choices.map((choice, i) => (
                            <li key={i}>
                              <div className="page-heading">
                                <span>{choice}</span>
                                <span>
                                  {state.distribution?.[i] || 0} of{' '}
                                  {state.players.length}
                                </span>
                              </div>
                              <progress
                                className="host-answer-bar"
                                aria-label={`Answers for ${choice}`}
                                max={Math.max(1, state.players.length)}
                                value={state.distribution?.[i] || 0}
                              />
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  ) : [
                      'short_answer',
                      'matching',
                      'multiple_selection',
                    ].includes(state.question.type) ? (
                    <AnswerForm
                      key={state.question.id}
                      question={state.question}
                      disabled={
                        disabled ||
                        state.submitted ||
                        state.phase !== 'question'
                      }
                      submitted={state.submitted}
                      response={state.response}
                      onSubmit={(answer) =>
                        command('answer', {
                          questionId: state.question.id,
                          answer,
                          requestId: crypto.randomUUID(),
                        })
                      }
                    />
                  ) : (
                    <div className="answer-grid">
                      {state.question.choices.map((choice, i) => (
                        <button
                          className={`answer-option ${state.selectedIndex === i ? 'selected' : ''}`}
                          key={i}
                          disabled={
                            disabled ||
                            state.submitted ||
                            state.phase !== 'question'
                          }
                          onClick={() =>
                            command('answer', {
                              questionId: state.question.id,
                              choice: i,
                              requestId: crypto.randomUUID(),
                            })
                          }
                        >
                          <span>{String.fromCharCode(65 + i)}</span>
                          {choice}
                          {state.selectedIndex === i && ' ✓ Selected'}
                        </button>
                      ))}
                    </div>
                  )}
                  {state.submitted && !state.feedback && (
                    <p role="status">
                      Answer saved. Feedback will appear{' '}
                      {state.feedbackMode === 'end'
                        ? 'at the end of the game'
                        : 'when your teacher reveals the answer'}
                      .
                    </p>
                  )}
                  {state.reviewStatus === 'pending' && (
                    <p role="status">Your answer is awaiting teacher review.</p>
                  )}
                  {state.reviewStatus === 'approved' && (
                    <p role="status">Your teacher approved this answer.</p>
                  )}
                  {state.feedback && (
                    <section className="grasp-card feedback" role="status">
                      <h2>
                        {state.isHost
                          ? 'Answer Revealed'
                          : state.feedback.correct
                            ? '✓ Correct'
                            : state.feedback.points > 0
                              ? 'Partial Credit'
                              : state.submitted
                                ? 'Incorrect'
                                : '— No Answer Submitted.'}
                      </h2>
                      <p>
                        <strong>
                          {state.feedback.correctAnswer ??
                            state.question.choices[state.feedback.correctIndex]}
                        </strong>
                      </p>
                      <p>{state.feedback.explanation}</p>
                      {!state.isHost && <p>+{state.feedback.points} points</p>}
                    </section>
                  )}
                </>
              )}
              {['feedback', 'results'].includes(state.phase) && (
                <Scores state={state} />
              )}
              {state.phase === 'results' && (
                <>
                  <h1>Game Results</h1>
                  <button onClick={download}>
                    Download {state.isHost ? 'Class' : 'My'} CSV
                  </button>
                  <div
                    className="table-scroll"
                    role="region"
                    aria-label="Game results, scroll for all columns"
                    tabIndex={0}
                  >
                    <table>
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Question</th>
                          <th>Answer</th>
                          <th>Correct Answer</th>
                          <th>Points</th>
                          <th>Attempts</th>
                          <th>Time</th>
                        </tr>
                      </thead>
                      <tbody>
                        {state.results.map((row) => (
                          <tr key={`${row.playerId}:${row.questionId}`}>
                            <td>{row.name}</td>
                            <td>
                              {row.question}
                              <details>
                                <summary>Explanation</summary>
                                {row.explanation}
                              </details>
                            </td>
                            <td>{row.answer || 'Not answered'}</td>
                            <td>{row.correctAnswer}</td>
                            <td>{row.points}</td>
                            <td>{row.attempts}</td>
                            <td>
                              {row.responseMs === null
                                ? '—'
                                : `${(row.responseMs / 1000).toFixed(1)}s`}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <Link to={state.isHost ? '/teacher/sessions' : '/study'}>
                    Continue to{' '}
                    {state.isHost ? 'Session History' : 'My Study Space'} →
                  </Link>
                </>
              )}
            </>
          )}
          {state.isHost && state.reviewQueue?.length > 0 && (
            <section
              className="grasp-card stack"
              aria-label="Short answer review"
            >
              <h2>Review Short Answers</h2>
              <p>
                These answers did not match an acceptable keyword. Approve a
                response to award the question’s points.
              </p>
              {state.reviewQueue.map((answer) => (
                <article key={answer.id}>
                  <h3>{answer.prompt}</h3>
                  <p>
                    {answer.nickname}: {answer.response}
                  </p>
                  <p>
                    Acceptable answers: {answer.acceptableAnswers.join(' / ')}
                  </p>
                  <button
                    disabled={disabled}
                    onClick={() => command('approve', { answerId: answer.id })}
                  >
                    Approve Answer for {answer.nickname}
                  </button>
                </article>
              ))}
            </section>
          )}
          {state.isHost && state.phase !== 'results' && (
            <div className="actions sticky-save">
              {state.phase === 'lobby' && (
                <button
                  className="grasp-button"
                  disabled={disabled}
                  onClick={() => command('start')}
                >
                  Start Game
                </button>
              )}
              {state.phase === 'question' && (
                <button
                  className="grasp-button"
                  disabled={disabled}
                  onClick={() => command('reveal')}
                >
                  Lock Answers & Reveal
                </button>
              )}
              {state.phase === 'feedback' && (
                <button
                  className="grasp-button"
                  disabled={disabled}
                  onClick={() => command('next')}
                >
                  {state.questionIndex + 1 === state.questionCount
                    ? 'Finish Game'
                    : 'Next Question'}
                </button>
              )}
              <button
                disabled={disabled}
                onClick={() => {
                  if (window.confirm('End this game and show final results?'))
                    void command('end')
                }}
              >
                End Game
              </button>
            </div>
          )}
        </>
      )}
    </main>
  )
}
