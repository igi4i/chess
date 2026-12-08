import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  localizeName,
  matchPlayers,
  useWorldChampionship,
  type WchMatch,
} from '../data/worldChampionship'
import { formatDate, gamesLabel } from '../lib/format'

export function WorldChampionshipPage() {
  const { data, loading, error } = useWorldChampionship()
  const [query, setQuery] = useState('')
  const [decade, setDecade] = useState<string>('all')

  const matches = data?.matches ?? []

  const decades = useMemo(() => {
    const set = new Set<number>()
    for (const match of matches) set.add(Math.floor(match.year / 10) * 10)
    return [...set].sort((a, b) => b - a)
  }, [matches])

  /**
   * Разрывы в архиве. Матчи идут не каждый год, поэтому «пропуском» считаем
   * паузу длиннее трёх лет — такие участки стоит объяснить посетителю.
   */
  const gaps = useMemo(() => {
    const years = [...new Set(matches.map((match) => match.year))].sort((a, b) => a - b)
    const result: string[] = []
    for (let index = 1; index < years.length; index += 1) {
      const previous = years[index - 1]!
      const current = years[index]!
      if (current - previous > 3) result.push(`${previous + 1}–${current - 1}`)
    }
    return result
  }, [matches])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return matches.filter((match) => {
      if (decade !== 'all' && Math.floor(match.year / 10) * 10 !== Number(decade)) return false
      if (!needle) return true
      // Ищем и по латинице, и по русскому написанию — посетитель вводит как привык.
      const haystack = [
        match.title,
        match.event,
        match.site ?? '',
        String(match.year),
        ...match.players,
        ...matchPlayers(match),
        match.winner ?? '',
        localizeName(match.winner ?? ''),
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(needle)
    })
  }, [decade, matches, query])

  if (loading) {
    return (
      <div className="empty">
        <span className="spinner" /> Загружаем архив матчей…
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="alert alert--danger">
        Не удалось загрузить архив матчей. {error}
        <br />
        Данные собираются командой <code>npm run fetch:wch</code> — запустите её в корне проекта.
      </div>
    )
  }

  const totalGames = matches.reduce((sum, match) => sum + match.games.length, 0)
  const newest = matches[0]?.year
  const oldest = matches[matches.length - 1]?.year

  return (
    <>
      <div className="breadcrumbs">
        <Link to="/">Главная</Link> / Матчи на первенство мира
      </div>

      <div className="section__head">
        <div>
          <h1 style={{ marginBottom: 6 }}>Матчи на первенство мира</h1>
          <p className="section__subtitle">
            {matches.length} матчей с {oldest} по {newest} год, {gamesLabel(totalGames)}. Начинаем с
            последнего матча и идём вглубь истории: любую партию можно пройти ход за ходом на доске.
          </p>
        </div>
      </div>

      <div className="panel panel--tight" style={{ marginBottom: 20 }}>
        <div className="row">
          <div className="field" style={{ margin: 0, flex: '1 1 260px' }}>
            <label htmlFor="wch-search">Поиск по игроку, месту или году</label>
            <input
              id="wch-search"
              type="search"
              value={query}
              placeholder="Например: Карлсен, Сингапур, 1985"
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="field" style={{ margin: 0 }}>
            <label htmlFor="wch-decade">Период</label>
            <select id="wch-decade" value={decade} onChange={(event) => setDecade(event.target.value)}>
              <option value="all">Все годы</option>
              {decades.map((item) => (
                <option key={item} value={item}>
                  {item}-е
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty">
          Ничего не найдено — попробуйте другое имя или сбросьте период.
          <div style={{ marginTop: 12 }}>
            <button
              className="btn btn--sm"
              type="button"
              onClick={() => {
                setQuery('')
                setDecade('all')
              }}
            >
              Сбросить фильтры
            </button>
          </div>
        </div>
      ) : (
        filtered.map((match) => <MatchRow key={match.slug} match={match} />)
      )}

      {gaps.length > 0 && (
        <div className="note">
          <strong>Про пропущенные годы.</strong> В открытых архивах нет матчей за {gaps.join(', ')} — в
          те годы титул был разделён между PCA и ФИДЕ, и единого «матча на первенство мира» не
          проводилось. Эти матчи можно добавить своими партиями: положите PGN-файлы в папку{' '}
          <code>data/wch-extra</code> и запустите <code>npm run fetch:wch</code> — инструкция лежит
          там же.
        </div>
      )}

      <p className="dim" style={{ marginTop: 24 }}>
        Данные собраны {formatDate(data.generatedAt)} из открытых источников:{' '}
        {data.sources.map((source, index) => (
          <span key={source.name}>
            {index > 0 && ', '}
            <a href={source.url} target="_blank" rel="noreferrer">
              {source.name}
            </a>{' '}
            ({source.coverage})
          </span>
        ))}
        .
      </p>
    </>
  )
}

function MatchRow({ match }: { match: WchMatch }) {
  const [white, black] = matchPlayers(match)
  const winner = match.winner ? localizeName(match.winner) : null

  const resultText = match.complete
    ? match.tournament
      ? `победитель набрал ${match.score}`
      : `счёт ${match.score}`
    : `сыграно ${match.finishedGames} из ${match.gamesTotal}`

  return (
    <Link className="match-row" to={`/world-championship/${match.slug}`}>
      <div className="match-row__year">{match.year}</div>
      <div>
        <div className="match-row__players">
          {white} — {black}
        </div>
        <div className="match-row__meta">
          {match.site ?? 'место уточняется'} ·{' '}
          {match.tournament ? `турнир, ${match.participants} участников, ${match.format}` : match.format} ·{' '}
          {resultText}
          {winner ? ` · победил ${winner}` : match.complete && !match.tournament ? ' · матч вничью' : ''}
        </div>
      </div>
      <div className="tags">
        {!match.complete && <span className="badge badge--info">идёт</span>}
        {match.complete && winner && <span className="badge badge--success">завершён</span>}
        {match.tournament && <span className="badge">турнир</span>}
        <span className="badge">{match.games.length} партий</span>
      </div>
    </Link>
  )
}
