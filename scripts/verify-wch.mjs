#!/usr/bin/env node
/**
 * Проверка собранного архива матчей.
 *
 * Прогоняет каждую партию через ту же библиотеку (chess.js), которая
 * разбирает ходы в браузере, и сообщает, где нотация битая.
 *
 * Запуск:  node scripts/verify-wch.mjs
 */

import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Chess } from 'chess.js'

const HERE = dirname(fileURLToPath(import.meta.url))
const DATA = resolve(HERE, '../src/data/world-championship.json')

function buildPgn(game) {
  const headers = [
    `[Event "Матч на первенство мира"]`,
    `[White "${game.white}"]`,
    `[Black "${game.black}"]`,
    `[Result "${game.result}"]`,
  ]
  if (game.date) headers.push(`[Date "${game.date}"]`)
  if (game.eco) headers.push(`[ECO "${game.eco}"]`)
  return `${headers.join('\n')}\n\n${game.moves} ${game.result === '*' ? '*' : game.result}`
}

/** Повторяет логику src/lib/pgn.ts (normalizePgn + parseGame). */
const TRAILING_RESULT_RE = /(?:\s*(?:1-0|0-1|1\/2-1\/2|\*))+\s*$/g

function normalizePgn(pgn, fallbackResult = '*') {
  return `${pgn.replace(TRAILING_RESULT_RE, '').trimEnd()} ${fallbackResult}`
}

function parseGame(pgn) {
  const reader = new Chess()
  reader.loadPgn(normalizePgn(pgn, '1-0'), { strict: false })
  const history = reader.history({ verbose: true })
  if (history.length === 0) return null
  const replay = new Chess()
  const moves = []
  for (let index = 0; index < history.length; index += 1) {
    const raw = history[index]
    try {
      replay.move({ from: raw.from, to: raw.to, promotion: raw.promotion })
    } catch {
      return { moves, brokenAt: index }
    }
    moves.push(raw.san)
  }
  return { moves }
}

const payload = JSON.parse(await readFile(DATA, 'utf8'))

let totalGames = 0
let okGames = 0
let forfeits = 0
const failures = []
const shortGames = []

/** Партия-неявка: в записи только результат, ходов нет. Это исторический факт, а не ошибка. */
function isForfeit(game) {
  return /^\s*(?:1-0|0-1|1\/2-1\/2|\*)\s*$/.test(game.moves ?? '')
}

for (const match of payload.matches) {
  for (const game of match.games) {
    totalGames += 1

    if (isForfeit(game)) {
      forfeits += 1
      continue
    }

    try {
      const parsed = parseGame(buildPgn(game))
      if (!parsed || parsed.moves.length === 0) {
        failures.push({ match: match.slug, game: game.number, reason: 'не разобрано ни одного хода' })
        continue
      }
      if (parsed.brokenAt !== undefined) {
        failures.push({
          match: match.slug,
          game: game.number,
          reason: `обрыв на ходе ${parsed.brokenAt + 1}`,
        })
        continue
      }
      okGames += 1
      if (parsed.moves.length < 10) {
        shortGames.push(`${match.slug} партия ${game.number}: всего ${parsed.moves.length} ходов`)
      }
    } catch (error) {
      failures.push({
        match: match.slug,
        game: game.number,
        reason: error instanceof Error ? error.message : String(error),
      })
    }
  }
}

console.log(`Матчей: ${payload.matches.length}`)
console.log(`Партий разобрано: ${okGames} из ${totalGames - forfeits}${forfeits > 0 ? ` (+${forfeits} неявок без ходов)` : ''}`)
if (shortGames.length > 0) {
  console.log(`\nНеобычно короткие партии (${shortGames.length}):`)
  for (const item of shortGames.slice(0, 15)) console.log(`  · ${item}`)
}
if (failures.length > 0) {
  console.log(`\nОшибки (${failures.length}):`)
  for (const item of failures.slice(0, 25)) {
    console.log(`  ✗ ${item.match} партия ${item.game}: ${item.reason}`)
  }
  process.exitCode = 1
} else {
  console.log('\n✓ все партии с ходами разбираются корректно')
}

// Пара примеров, чтобы глазами увидеть запись.
console.log('\nПримеры:')
for (const match of payload.matches.slice(0, 3)) {
  const game = match.games.find((item) => !isForfeit(item)) ?? match.games[0]
  const parsed = parseGame(buildPgn(game))
  console.log(
    `  ${match.year} · партия ${game.number}: ${(parsed?.moves ?? []).slice(0, 12).join(' ')}… (${parsed?.moves.length ?? 0} ходов)`,
  )
}
