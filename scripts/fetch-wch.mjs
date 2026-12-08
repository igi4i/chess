#!/usr/bin/env node
/**
 * Сборщик архива матчей на первенство мира.
 *
 * Запуск:  npm run fetch:wch
 *
 * Источники:
 *   1) pgnmentor.com — по одному PGN на матч, покрытие 1886–2024.
 *   2) Lichess Broadcast API — свежие матчи (2021, 2023, 2024, 2026)
 *      с расширенными тегами: ECO, Opening, Elo, тай-брейки.
 *
 * Результат: src/data/world-championship.json — единственный файл,
 * который читает сайт. Он лежит в репозитории, поэтому сайт работает офлайн.
 *
 * Скрипт идемпотентный: можно запускать повторно, он просто перезапишет данные.
 * Запускать после окончания матча 2026 года имеет смысл заново — партии догрузятся.
 */

import { writeFile, mkdir, readdir, readFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT_FILE = resolve(HERE, '../src/data/world-championship.json')
/** Сюда можно положить свои PGN — они попадут в архив и перекроют источники. */
const EXTRA_DIR = resolve(HERE, '../data/wch-extra')

const PGNMENTOR_INDEX = 'https://www.pgnmentor.com/files.html'
const PGNMENTOR_FILE = (name) => `https://www.pgnmentor.com/events/${name}.pgn`

/** Матчи, для которых у Lichess есть качественная трансляция с тегами ECO/Opening. */
const LICHESS_TOURS = [
  { year: 2026, tourId: 'qfkdt8mn', slug: 'fide-world-chess-championship-2026' },
  { year: 2024, tourId: 'n3yHJI5Y', slug: 'fide-world-championship-2024' },
  { year: 2023, tourId: 'lrdHUzyS', slug: 'fide-world-chess-championship-2023' },
  { year: 2021, tourId: 'A6snaCgb', slug: 'world-chess-championship-2021' },
]

const HEADER_RE = /\[(\w+)\s+"([^"]*)"\]/g

function log(...args) {
  process.stdout.write(`${args.join(' ')}\n`)
}

/**
 * pgnmentor отдаёт 465 на нестандартный User-Agent, поэтому представляемся
 * обычным браузером. Данные общедоступные, авторизация не нужна.
 */
const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
}

async function fetchText(url, headers = BROWSER_HEADERS) {
  const response = await fetch(url, { headers })
  if (!response.ok) throw new Error(`${url} → HTTP ${response.status}`)
  return response.text()
}

/** Разбивает PGN-файл на партии: заголовки + текст ходов. */
function splitGames(pgn) {
  const normalized = pgn.replace(/\r\n/g, '\n').replace(/\u00a0/g, ' ').trim()
  if (!normalized) return []
  const chunks = normalized
    .split(/\n(?=\[Event\s)/g)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
  if (chunks.length <= 1 && !/\[Event\s/.test(normalized)) return []
  return chunks
}

function parseHeaders(chunk) {
  const headers = {}
  HEADER_RE.lastIndex = 0
  let match = HEADER_RE.exec(chunk)
  while (match) {
    headers[match[1]] = match[2]
    match = HEADER_RE.exec(chunk)
  }
  return headers
}

/**
 * Убираем служебные комментарии движка (`[%eval 0.18]`, `[%clk 1:59:50]`),
 * которые Lichess дописывает в каждую партию. Смысла для читателя в них нет,
 * а вес файла они увеличивают почти вдвое. Осмысленные комментарии-текст остаются.
 */
function stripEngineComments(text) {
  return text
    .replace(/\{\s*(?:\[%(?:eval|clk|emt)\s[^\]]*\]\s*)+\}/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ +\n/g, '\n')
    .trim()
}

/** Текст ходов без заголовков — именно его храним в JSON (заголовки и так есть полями). */
function movetext(chunk) {
  const body = chunk
    .split('\n')
    .filter((line) => !/^\s*\[/.test(line))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return stripEngineComments(body)
}

function normalizeDate(raw) {
  if (!raw || !/^\d{4}\.\d{2}\.\d{2}$/.test(raw)) return null
  return raw.replace(/\./g, '-')
}

function normalizeName(raw) {
  if (!raw) return 'Неизвестный'
  const trimmed = raw.trim().replace(/\s+/g, ' ')
  // «Gukesh,D» → «D. Gukesh» — привычнее для читателя.
  const comma = /^([^,]+),\s*(.+)$/.exec(trimmed)
  if (comma) {
    const surname = comma[1].trim()
    const given = comma[2].trim()
    const initials = given
      .split(/\s+/)
      .map((part) => `${part.charAt(0).toUpperCase()}.`)
      .join(' ')
    return `${initials} ${surname}`
  }
  return trimmed
}

function gameFromChunk(chunk, index) {
  const headers = parseHeaders(chunk)
  const moves = movetext(chunk)
  if (!moves || moves.length < 3) return null
  return {
    number: index + 1,
    round: headers.Round ?? String(index + 1),
    white: headers.White ?? '?',
    black: headers.Black ?? '?',
    result: headers.Result ?? '*',
    date: normalizeDate(headers.Date),
    eco: headers.ECO ?? null,
    opening: headers.Opening ?? null,
    whiteElo: headers.WhiteElo ? Number(headers.WhiteElo) : null,
    blackElo: headers.BlackElo ? Number(headers.BlackElo) : null,
    moves,
  }
}

/**
 * Очки каждого участника: для матча это счёт матча, для турнира — таблица.
 * Очки начисляются игроку, а не цвету фигур.
 */
function scoreTable(games) {
  const points = new Map()
  const bump = (name, value) => points.set(name, (points.get(name) ?? 0) + value)

  for (const game of games) {
    const white = normalizeName(game.white)
    const black = normalizeName(game.black)
    if (game.result === '1/2-1/2') {
      bump(white, 0.5)
      bump(black, 0.5)
    } else if (game.result === '1-0') {
      bump(white, 1)
      if (!points.has(black)) bump(black, 0)
    } else if (game.result === '0-1') {
      bump(black, 1)
      if (!points.has(white)) bump(white, 0)
    } else {
      if (!points.has(white)) bump(white, 0)
      if (!points.has(black)) bump(black, 0)
    }
  }

  return [...points.entries()]
    .map(([name, value]) => ({ name, points: value }))
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
}

/** 7.5 → «7½», 8 → «8» */
function renderScore(value) {
  const whole = Math.floor(value)
  return value % 1 !== 0 ? `${whole}½` : String(whole)
}

function buildMatch({ year, slug, event, site, games }) {
  const valid = games.filter(Boolean)
  if (valid.length === 0) return null

  const standings = scoreTable(valid)
  if (standings.length < 2) return null

  const dates = valid.map((game) => game.date).filter(Boolean).sort()
  const finished = valid.filter((game) => game.result !== '*').length
  const complete = valid.every((game) => game.result !== '*')

  // Больше двух участников — значит, это турнир на первенство мира (1948, 2007),
  // а не матч. Показываем таблицу, а «счёт матча» не выдумываем.
  const isTournament = standings.length > 2
  const leader = standings[0]
  const runnerUp = standings[1]

  const base = {
    slug,
    year,
    title: isTournament ? `Турнир на первенство мира ${year}` : `Матч на первенство мира ${year}`,
    event,
    site,
    players: [leader.name, runnerUp.name],
    // Победителя объявляем только у завершённого соревнования: у идущего матча
    // лидер может смениться в любой партии.
    winner: complete && leader.points > runnerUp.points ? leader.name : null,
    startDate: dates[0] ?? null,
    endDate: dates[dates.length - 1] ?? null,
    format: `${valid.length} партий`,
    gamesTotal: valid.length,
    finishedGames: finished,
    complete,
    games: valid,
  }

  if (isTournament) {
    return {
      ...base,
      tournament: true,
      participants: standings.length,
      standings: standings.slice(0, 10),
      score: `${renderScore(leader.points)} очков`,
    }
  }

  return {
    ...base,
    score: `${renderScore(leader.points)} : ${renderScore(runnerUp.points)}`,
  }
}

/* ----------------------------- pgnmentor -------------------------------- */

async function collectPgnmentor() {
  log('· читаю оглавление pgnmentor…')
  const index = await fetchText(PGNMENTOR_INDEX)
  const names = new Set()
  for (const match of index.matchAll(/href="events\/(WorldChamp[\w]*?)\.pgn"/g)) {
    if (match[1]) names.add(match[1])
  }

  const matches = []
  for (const name of [...names].sort()) {
    const url = PGNMENTOR_FILE(name)
    try {
      const pgn = await fetchText(url)
      const chunks = splitGames(pgn)
      const games = chunks.map((chunk, index) => gameFromChunk(chunk, index)).filter(Boolean)
      if (games.length === 0) {
        log(`  ! ${name}: партии не распознаны`)
        continue
      }
      const headers = parseHeaders(chunks[0] ?? '')
      const yearMatch = /(\d{4})/.exec(name)
      const year = yearMatch ? Number(yearMatch[1]) : null
      if (!year) continue

      const match = buildMatch({
        year,
        slug: `${year}-${name}`.toLowerCase(),
        event: headers.Event ?? name,
        site: headers.Site ?? null,
        games,
      })
      if (match) {
        matches.push(match)
        log(`  ✓ ${name}: ${games.length} партий`)
      }
    } catch (error) {
      log(`  ! ${name}: ${error.message}`)
    }
  }
  return matches
}

/* ------------------------- свои файлы (data/wch-extra) -------------------- */

/**
 * Читает PGN-файлы, положенные вручную в data/wch-extra.
 *
 * Зачем: в открытых архивах нет матчей 1993–1999 годов (в те годы титул был
 * разделён между PCA и FIDE). Такие матчи можно доложить, просто положив
 * рядом .pgn — код менять не нужно. Свои файлы имеют наивысший приоритет.
 */
async function collectLocalExtra() {
  let files = []
  try {
    files = (await readdir(EXTRA_DIR)).filter((name) => name.toLowerCase().endsWith('.pgn'))
  } catch {
    return []
  }
  if (files.length === 0) return []

  const matches = []
  for (const file of files) {
    try {
      const pgn = await readFile(join(EXTRA_DIR, file), 'utf8')
      const chunks = splitGames(pgn)
      if (chunks.length === 0) {
        log(`  ! ${file}: партии не распознаны`)
        continue
      }

      // Группируем по тегу Event: в одном файле может лежать несколько матчей.
      const groups = new Map()
      chunks.forEach((chunk, index) => {
        const headers = parseHeaders(chunk)
        const event = headers.Event ?? file.replace(/\.pgn$/i, '')
        if (!groups.has(event)) groups.set(event, [])
        const game = gameFromChunk(chunk, groups.get(event).length)
        if (game) groups.get(event).push(game)
        void index
      })

      for (const [event, games] of groups) {
        const yearFromName = /(1[89]\d\d|20\d\d)/.exec(file)
        const yearFromEvent = /(1[89]\d\d|20\d\d)/.exec(event)
        const yearFromDate = games.map((game) => game.date).filter(Boolean).sort()[0]
        const year = Number(
          (yearFromName ?? yearFromEvent)?.[1] ?? (yearFromDate ? yearFromDate.slice(0, 4) : 0),
        )
        if (!year) {
          log(`  ! ${file}: не удалось определить год`)
          continue
        }

        const match = buildMatch({
          year,
          slug: `local-${year}-${file.replace(/\.pgn$/i, '').toLowerCase()}`.replace(/[^\w-]/g, '-'),
          event,
          site: parseHeaders(chunks[0] ?? '').Site ?? null,
          games,
        })
        if (match) {
          match.source = 'свой файл (data/wch-extra)'
          matches.push(match)
          log(`  ✓ ${file} (${event}): ${games.length} партий`)
        }
      }
    } catch (error) {
      log(`  ! ${file}: ${error.message}`)
    }
  }
  return matches
}

/* -------------------------------- Lichess -------------------------------- */

async function collectLichess() {
  const matches = []
  for (const tour of LICHESS_TOURS) {
    const url = `https://lichess.org/api/broadcast/${tour.tourId}.pgn`
    try {
      const pgn = await fetchText(url)
      const chunks = splitGames(pgn)
      const games = chunks.map((chunk, index) => gameFromChunk(chunk, index)).filter(Boolean)
      if (games.length === 0) {
        log(`  ! lichess ${tour.year}: партии не распознаны`)
        continue
      }

      // У матча 2026 в PGN неверные даты — берём их из метаданных турнира.
      let roundDates = []
      try {
        const meta = await fetch(`https://lichess.org/api/broadcast/${tour.tourId}`, {
          headers: { Accept: 'application/json' },
        }).then((response) => response.json())
        roundDates = (meta.rounds ?? []).map((round) =>
          round.startsAt ? new Date(round.startsAt).toISOString().slice(0, 10) : null,
        )
      } catch {
        /* метаданные необязательны */
      }

      const seenDates = new Map()
      for (const game of games) {
        const key = game.date
        const order = seenDates.get(key) ?? 0
        const candidate = roundDates[order]
        if (candidate) {
          if (order === 0 || !game.date || game.date === roundDates[0]) {
            // У всех партий 2026 один и тот же тег Date — заменяем на реальную дату раунда.
          }
          game.date = candidate
          seenDates.set(key, order + 1)
        }
      }

      const headers = parseHeaders(chunks[0] ?? '')
      const match = buildMatch({
        year: tour.year,
        slug: `${tour.year}-${tour.slug}`.toLowerCase(),
        event: headers.Event ?? tour.slug,
        site: headers.Site ?? null,
        games,
      })
      if (match) {
        match.source = 'Lichess Broadcast'
        matches.push(match)
        log(`  ✓ lichess ${tour.year}: ${games.length} партий`)
      }
    } catch (error) {
      log(`  ! lichess ${tour.year}: ${error.message}`)
    }
  }
  return matches
}

/* --------------------------------- сборка -------------------------------- */

async function main() {
  const fromLocal = await collectLocalExtra()
  if (fromLocal.length > 0) log(`· свои файлы: ${fromLocal.length} матчей`)

  const fromPgnmentor = await collectPgnmentor()
  log(`· pgnmentor: ${fromPgnmentor.length} матчей`)
  const fromLichess = await collectLichess()
  log(`· lichess: ${fromLichess.length} матчей`)

  /*
   * Приоритет источников: свои файлы → Lichess (точнее теги) → pgnmentor.
   * Матч, уже взятый из более приоритетного источника, из следующего не дублируется.
   * Внутри одного года может быть несколько матчей (например, 1910), поэтому
   * сравниваем именно набор лет из приоритетных источников.
   */
  const localYears = new Set(fromLocal.map((match) => match.year))
  const lichessYears = new Set(fromLichess.map((match) => match.year))

  const merged = [
    ...fromLocal,
    ...fromLichess.filter((match) => !localYears.has(match.year)),
    ...fromPgnmentor.filter(
      (match) => !localYears.has(match.year) && !lichessYears.has(match.year),
    ),
  ]

  merged.sort((a, b) => {
    if (b.year !== a.year) return b.year - a.year
    return (b.startDate ?? '').localeCompare(a.startDate ?? '')
  })

  const payload = {
    generatedAt: new Date().toISOString(),
    note:
      'Файл создан скриптом scripts/fetch-wch.mjs. Партии хранятся без заголовков — ' +
      'заголовки вынесены в поля. Пересобрать: npm run fetch:wch',
    sources: [
      { name: 'pgnmentor.com', url: 'https://www.pgnmentor.com/files.html#world', coverage: '1886–2024' },
      {
        name: 'Lichess Broadcast API',
        url: 'https://lichess.org/api/broadcast',
        coverage: '2021, 2023, 2024, 2026',
      },
      { name: 'Свои PGN (data/wch-extra)', url: '', coverage: 'любые годы' },
    ],
    matches: merged,
  }

  await mkdir(dirname(OUT_FILE), { recursive: true })
  await writeFile(OUT_FILE, JSON.stringify(payload, null, 1), 'utf8')

  const totalGames = merged.reduce((sum, match) => sum + match.games.length, 0)
  log(`\n✓ готово: ${merged.length} матчей, ${totalGames} партий`)
  log(`✓ файл: ${OUT_FILE}`)
  log(`  годы: ${merged.map((match) => match.year).join(', ')}`)

  // Матчи проводятся не каждый год, поэтому «пробелом» считаем только паузу
  // длиннее трёх лет — остальное нормальный ритм чемпионских циклов.
  const years = [...new Set(merged.map((match) => match.year))].sort((a, b) => a - b)
  const gaps = []
  for (let index = 1; index < years.length; index += 1) {
    if (years[index] - years[index - 1] > 3) gaps.push(`${years[index - 1] + 1}–${years[index] - 1}`)
  }
  if (gaps.length > 0) {
    log(`\n  пробелы в архиве: ${gaps.join(', ')}`)
    log('  их можно закрыть своими PGN в data/wch-extra (инструкция там же)')
  }
}

main().catch((error) => {
  console.error('Ошибка сборки:', error)
  process.exitCode = 1
})
