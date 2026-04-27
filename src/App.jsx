import { useEffect, useMemo, useState } from 'react'
import './App.css'

const BALL_DONT_LIE_API_URL = 'https://api.balldontlie.io/v1/games'
const BALL_DONT_LIE_API_KEY = import.meta.env.VITE_BALLDONTLIE_API_KEY

const getLocalDateString = (date) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const formatTipoffTime = (dateString) =>
  new Date(dateString).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  })

function App() {
  const [games, setGames] = useState([])
  const [picks, setPicks] = useState({})
  const [duplicateWarning, setDuplicateWarning] = useState('')
  const [isLoadingGames, setIsLoadingGames] = useState(true)
  const [gamesError, setGamesError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    const fetchGames = async () => {
      try {
        setIsLoadingGames(true)
        setGamesError('')

        if (!BALL_DONT_LIE_API_KEY) {
          throw new Error('Missing BallDontLie API key')
        }

        const today = getLocalDateString(new Date())
        const requestUrl = `${BALL_DONT_LIE_API_URL}?dates[]=${today}`
        const response = await fetch(requestUrl, {
          headers: { Authorization: BALL_DONT_LIE_API_KEY },
          signal: controller.signal,
        })

        if (!response.ok) {
          throw new Error(`Failed to load games (${response.status})`)
        }

        const payload = await response.json()
        const mappedGames = (payload?.data || [])
          .map((game) => ({
            id: game.id,
            away: game.visitor_team?.full_name || 'Away Team',
            home: game.home_team?.full_name || 'Home Team',
            startTime: formatTipoffTime(game.date),
            tipoffAt: game.date,
          }))
          .sort((left, right) => new Date(left.tipoffAt) - new Date(right.tipoffAt))

        setGames(mappedGames)
        setPicks({})
      } catch (error) {
        if (error.name === 'AbortError') {
          return
        }

        if (error.message === 'Missing BallDontLie API key') {
          setGamesError('Missing API key. Set VITE_BALLDONTLIE_API_KEY in your .env file.')
        } else {
          setGamesError('Could not load tonight\'s NBA games. Please try again.')
        }
      } finally {
        setIsLoadingGames(false)
      }
    }

    fetchGames()

    return () => controller.abort()
  }, [])

  const chooseWinner = (gameId, teamName) => {
    setDuplicateWarning('')
    setPicks((currentPicks) => {
      const currentGamePick = currentPicks[gameId] || {}
      return {
        ...currentPicks,
        [gameId]: {
          ...currentGamePick,
          winner: teamName,
        },
      }
    })
  }

  const assignConfidence = (gameId, confidenceValue) => {
    setPicks((currentPicks) => {
      const gameIdAsNumber = Number(gameId)
      const takenByAnotherGame = Object.entries(currentPicks).find(
        ([id, pick]) =>
          Number(id) !== gameIdAsNumber && pick?.confidence === confidenceValue,
      )

      if (takenByAnotherGame) {
        setDuplicateWarning(
          `Confidence ${confidenceValue} is already used for Game ${takenByAnotherGame[0]}.`,
        )
        return currentPicks
      }

      setDuplicateWarning('')
      const currentGamePick = currentPicks[gameId] || {}
      return {
        ...currentPicks,
        [gameId]: {
          ...currentGamePick,
          confidence: confidenceValue,
        },
      }
    })
  }

  const usedConfidenceValues = Object.values(picks)
    .map((pick) => pick?.confidence)
    .filter(Boolean)
  const confidenceValues = useMemo(
    () => Array.from({ length: games.length }, (_, index) => index + 1),
    [games.length],
  )

  const assignments = games
    .map((game) => ({
      gameId: game.id,
      winner: picks[game.id]?.winner,
      confidence: picks[game.id]?.confidence,
    }))
    .filter((assignment) => assignment.winner || assignment.confidence)

  const allGamesReady = games.every(
    (game) => picks[game.id]?.winner && picks[game.id]?.confidence,
  )
  const hasUniqueConfidenceValues =
    usedConfidenceValues.length === new Set(usedConfidenceValues).size
  const isReadyToSubmit = allGamesReady && hasUniqueConfidenceValues

  return (
    <main className="app">
      <header className="app-header">
        <p className="tag">Neon Picks</p>
        <h1>Tonight&apos;s NBA Games</h1>
        <p className="subtitle">
          Pick a winner, then assign unique confidence points (1-{games.length || 1}).
        </p>
      </header>

      {isLoadingGames ? <p className="empty">Loading tonight&apos;s NBA games...</p> : null}
      {gamesError ? <p className="warning">{gamesError}</p> : null}

      <section className="game-list" aria-label="NBA games tonight">
        {games.map((game, index) => (
          <article className="game-card" key={game.id}>
            <p className="matchup-label">
              Game {index + 1} - {game.startTime}
            </p>
            <div className="teams">
              {[game.away, game.home].map((team) => {
                const isPicked = picks[game.id]?.winner === team
                return (
                  <button
                    key={team}
                    type="button"
                    className={`team-button ${isPicked ? 'picked' : ''}`}
                    onClick={() => chooseWinner(game.id, team)}
                  >
                    {team}
                    <span className="team-meta">
                      {team === game.away ? 'Away' : 'Home'}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="confidence-row">
              <label htmlFor={`confidence-${game.id}`}>Confidence points</label>
              <select
                id={`confidence-${game.id}`}
                className="confidence-select"
                value={picks[game.id]?.confidence || ''}
                onChange={(event) =>
                  assignConfidence(game.id, Number(event.target.value))
                }
                disabled={!picks[game.id]?.winner}
              >
                <option value="">
                  Select 1-{confidenceValues.length || 1}
                </option>
                {confidenceValues.map((value) => {
                  const selectedForThisGame = picks[game.id]?.confidence === value
                  const isUsedByOtherGame =
                    usedConfidenceValues.includes(value) && !selectedForThisGame

                  return (
                    <option
                      key={value}
                      value={value}
                      disabled={isUsedByOtherGame}
                    >
                      {value} {isUsedByOtherGame ? '(used)' : ''}
                    </option>
                  )
                })}
              </select>
            </div>
          </article>
        ))}
      </section>

      {!isLoadingGames && !gamesError && games.length === 0 ? (
        <p className="empty">No NBA games scheduled for tonight.</p>
      ) : null}

      <section className="assignments" aria-label="Current confidence assignments">
        <h2>Current Point Assignments</h2>
        <p className={`ready-indicator ${isReadyToSubmit ? 'ready' : 'not-ready'}`}>
          {isReadyToSubmit
            ? 'Ready to Submit: YES'
            : 'Ready to Submit: NO - complete all picks with unique points'}
        </p>
        {duplicateWarning ? <p className="warning">{duplicateWarning}</p> : null}
        {assignments.length === 0 ? (
          <p className="empty">No picks yet.</p>
        ) : (
          <ul>
            {assignments.map((assignment) => (
              <li key={assignment.gameId}>
                Game {assignment.gameId}: {assignment.winner || 'No winner selected'}{' '}
                - {assignment.confidence ? `${assignment.confidence} pts` : 'No points'}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}

export default App
