import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  gameToPgn,
  localizeName,
  matchNote,
  matchPlayers,
  matchToPgn,
  resultLabel,
  useWorldChampionship,
} from '../data/worldChampionship'
import { formatDate, gamesLabel } from '../lib/format'
import { PgnViewer } from '../components/PgnViewer'

export function MatchPage() {
  const { slug = '' } = useParams()
  const { data, loading, error } = useWorldChampionship()
  const [gameNumber, setGameNumber] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)

  const match = useMemo(() => data?.matches.find((item) => item.slug === slug), [data, slug])

  const activeGame = useMemo(() => {
    if (!match) return undefined
    if (gameNumber === null) {
      // По умолчанию — последняя сыгранная партия: для идущего матча это самое интересное.
      const played = match.games.filter((game) => game.result !== '*')
      return played[played.length - 1] ?? match.games[0]
    }
    return match.games.find((game) => game.number === gameNumber) ?? match.games[0]
  }, [gameNumber, match])

  if (loading) {
    return (
      <div className="empty">
        <span className="spinner" /> Загружаем партии матча…
      </div>
    )
  }

  if (error || !data || !match) {
    return (
      <div className="empty">
        <h1 style={{ fontSize: '1.8rem' }}>Матч не найден</h1>
        <p>Возможно, ссылка устарела или такой матч ещё не добавлен в архив.</p>
        <Link className="btn btn--primary" to="/world-championship">
          Ко всем матчам
        </Link>
      </div>
    )
  }

  const note = matchNote(match)
  const [white, black] = matchPlayers(match)
  const winner = match.winner ? localizeName(match.winner) : null
  const allPgn = matchToPgn(match)

  const copyPgn = async () => {
    try {
      await navigator.clipboard.writeText(allPgn)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      alert('Браузер не разрешил доступ к буферу обмена. Скачайте файл кнопкой «Скачать PGN».')
    }
  }

  const downloadPgn = () => {
    const blob = new Blob([allPgn], { type: 'application/x-chess-pgn' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `world-championship-${match.year}.pgn`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div data-match-slug={match.slug} data-game-number={activeGame?.number ?? ''}>
      <div className="breadcrumbs">
        <Link to="/">Главная</Link> / <Link to="/world-championship">Матчи на первенство мира</Link> /{' '}
        {match.year}
      </div>

      <div className="section__head">
        <div>
          <div className="tags" style={{ marginBottom: 10 }}>
            <span className="badge badge--accent">{match.year}</span>
            {!match.complete && <span className="badge badge--info">матч идёт</span>}
            {match.complete && match.winner && <span className="badge badge--success">завершён</span>}
            {match.tournament && <span className="badge">турнир</span>}
            <span className="badge">{match.format}</span>
            {match.source && <span className="badge">источник: {match.source}</span>}
          </div>
          <h1 style={{ marginBottom: 6 }}>
            {white} — {black}
          </h1>
          <p className="section__subtitle">
            {match.site ?? 'Место уточняется'}
            {match.startDate && ` · ${formatDate(match.startDate)}`}
            {match.endDate && match.endDate !== match.startDate && ` — ${formatDate(match.endDate)}`}
          </p>
          <p className="muted" style={{ marginTop: 8 }}>
            {match.tournament ? (
              <>
                Турнир, участников: {match.participants}. Победитель набрал <strong>{match.score}</strong>
                {winner && ` — ${winner}`}
              </>
            ) : (
              <>
                Счёт: <strong>{match.score}</strong>
                {winner && ` · победитель: ${winner}`}
              </>
            )}
            {!match.complete &&
              ` · сыграно ${match.finishedGames} из ${match.gamesTotal} партий, матч продолжается`}
          </p>
        </div>
      </div>

      {match.tournament && match.standings && match.standings.length > 0 && (
        <div className="panel" style={{ marginBottom: 20 }}>
          <h3 style={{ marginTop: 0 }}>Итоговая таблица</h3>
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: 48 }}>#</th>
                <th>Участник</th>
                <th style={{ textAlign: 'right' }}>Очки</th>
              </tr>
            </thead>
            <tbody>
              {match.standings.map((row, index) => (
                <tr key={row.name}>
                  <td>{index + 1}</td>
                  <td>{localizeName(row.name)}</td>
                  <td style={{ textAlign: 'right' }}>{row.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {note && <div className="note">{note}</div>}

      <div className="panel panel--tight" style={{ marginBottom: 20 }}>
        <div className="row row--between">
          <strong>Партии матча ({match.games.length})</strong>
          <div className="row">
            <button className="btn btn--sm" type="button" onClick={() => void copyPgn()}>
              {copied ? '✓ Скопировано' : 'Скопировать PGN'}
            </button>
            <button className="btn btn--sm" type="button" onClick={downloadPgn}>
              Скачать PGN
            </button>
          </div>
        </div>
        <div className="game-list" style={{ marginTop: 12 }}>
          {match.games.map((game) => (
            <button
              key={`${game.number}-${game.round}`}
              type="button"
              className={`game-list__item ${activeGame?.number === game.number ? 'game-list__item--active' : ''}`}
              onClick={() => setGameNumber(game.number)}
            >
              <span>
                <strong>Партия {game.number}</strong>{' '}
                <span className="dim">
                  {localizeName(game.white)} — {localizeName(game.black)}
                </span>
              </span>
              <span className="row" style={{ gap: 8 }}>
                {game.eco && <span className="badge">{game.eco}</span>}
                {game.date && <span className="dim">{formatDate(game.date)}</span>}
                <span className={game.result === '*' ? 'badge badge--info' : 'badge'}>
                  {resultLabel(game.result)}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>

      {activeGame && (
        <>
          <h2 style={{ fontSize: '1.3rem' }}>
            Партия {activeGame.number}
            {activeGame.opening ? ` · ${activeGame.opening}` : ''}
          </h2>
          <PgnViewer
            movetext={gameToPgn(activeGame, match.event)}
            white={localizeName(activeGame.white)}
            black={localizeName(activeGame.black)}
            result={resultLabel(activeGame.result)}
            event={match.event}
            date={activeGame.date}
            footer={
              <p className="dim" style={{ marginTop: 10 }}>
                Управление: ← → по ходам, Home/End — начало и конец, F — перевернуть доску. Щелчок по
                ходу в записи переносит доску на нужную позицию.
              </p>
            }
          />
        </>
      )}

      <div className="row" style={{ marginTop: 28 }}>
        <Link className="btn" to="/world-championship">
          ← Ко всем матчам
        </Link>
        <span className="dim">
          Всего в матче {gamesLabel(match.games.length)}. Экспорт PGN — кнопками выше.
        </span>
      </div>
    </div>
  )
}
