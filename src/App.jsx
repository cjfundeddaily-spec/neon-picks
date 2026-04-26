import { useState } from 'react'
import './App.css'

const games = [
  { id: 1, away: 'Kansas City Chiefs', home: 'Denver Broncos' },
  { id: 2, away: 'Philadelphia Eagles', home: 'Dallas Cowboys' },
  { id: 3, away: 'San Francisco 49ers', home: 'Seattle Seahawks' },
  { id: 4, away: 'Baltimore Ravens', home: 'Cincinnati Bengals' },
  { id: 5, away: 'Buffalo Bills', home: 'Miami Dolphins' },
]

function App() {
  const [picks, setPicks] = useState({})
  const [duplicateWarning, setDuplicateWarning] = useState('')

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
        <h1>Tonight&apos;s NFL Games</h1>
        <p className="subtitle">
          Pick a winner, then assign unique confidence points (1-5).
        </p>
      </header>

      <section className="game-list" aria-label="NFL games tonight">
        {games.map((game) => (
          <article className="game-card" key={game.id}>
            <p className="matchup-label">Game {game.id}</p>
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
                <option value="">Select 1-5</option>
                {[1, 2, 3, 4, 5].map((value) => {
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
