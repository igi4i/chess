import { Chess } from 'chess.js'

export interface ParsedMove {
  /** Номер хода: 1, 2, 3... */
  moveNumber: number
  color: 'w' | 'b'
  san: string
  uci: string
  from: string
  to: string
  /** Позиция после этого хода — по ней рисуется доска. */
  fenAfter: string
  comment?: string
}

export interface ParsedGame {
  headers: Record<string, string>
  moves: ParsedMove[]
  result: string
  /** Стартовая позиция партии (учитываем FEN-тег, если он есть). */
  startFen: string
}

const INITIAL_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const HEADER_RE = /\[(\w+)\s+"([^"]*)"\]/g

/**
 * Маркер результата в конце записи. Разные источники ставят его по-разному:
 * pgnmentor и Lichess уже включают его в текст ходов, а мы можем дописать ещё раз.
 * Дубликат ломает разбор, поэтому оставляем ровно один маркер.
 */
const TRAILING_RESULT_RE = /(?:\s*(?:1-0|0-1|1\/2-1\/2|\*))+\s*$/g

export function normalizePgn(pgn: string, fallbackResult = '*'): string {
  const withoutTrailingResults = pgn.replace(TRAILING_RESULT_RE, '').trimEnd()
  return `${withoutTrailingResults} ${fallbackResult}`
}

function parseHeaders(chunk: string): Record<string, string> {
  const headers: Record<string, string> = {}
  HEADER_RE.lastIndex = 0
  let match = HEADER_RE.exec(chunk)
  while (match) {
    headers[match[1] ?? ''] = match[2] ?? ''
    match = HEADER_RE.exec(chunk)
  }
  return headers
}

/** Разбивает файл с несколькими партиями на отдельные PGN. */
export function splitPgnGames(pgn: string): string[] {
  const normalized = pgn.replace(/\r\n/g, '\n').trim()
  if (!normalized) return []
  const chunks = normalized.split(/\n(?=\[Event\s)/g).filter((chunk) => chunk.trim().length > 0)
  return chunks.length > 0 ? chunks : [normalized]
}

interface RawMove {
  from: string
  to: string
  promotion?: string
  san: string
  color: 'w' | 'b'
  comment?: string
}

/** Разбирает один PGN в партию с полной историей позиций. */
export function parseGame(pgn: string): ParsedGame | null {
  const headers = parseHeaders(pgn)
  const startFen = headers.FEN && headers.FEN.trim().length > 0 ? headers.FEN.trim() : INITIAL_FEN

  const reader = new Chess()
  try {
    reader.loadPgn(normalizePgn(pgn, headers.Result ?? '*'), { strict: false })
  } catch {
    return null
  }

  const history = reader.history({ verbose: true }) as unknown as RawMove[]
  if (history.length === 0) return null

  const replay = new Chess(startFen)
  const moves: ParsedMove[] = []

  for (let index = 0; index < history.length; index += 1) {
    const raw = history[index]
    if (!raw) continue
    try {
      replay.move({ from: raw.from, to: raw.to, promotion: raw.promotion })
    } catch {
      // Партия с ошибкой в нотации — отдаём то, что успели разобрать.
      break
    }
    moves.push({
      moveNumber: Math.floor(index / 2) + 1,
      color: raw.color,
      san: raw.san,
      uci: `${raw.from}${raw.to}${raw.promotion ?? ''}`,
      from: raw.from,
      to: raw.to,
      fenAfter: replay.fen(),
      comment: raw.comment,
    })
  }

  if (moves.length === 0) return null
  return { headers, moves, result: headers.Result ?? '*', startFen }
}

/** Разбирает много партий сразу, молча пропуская то, что не разобралось. */
export function parsePgn(pgn: string): ParsedGame[] {
  const result: ParsedGame[] = []
  for (const chunk of splitPgnGames(pgn)) {
    const game = parseGame(chunk)
    if (game) result.push(game)
  }
  return result
}

/**
 * Ходы в две колонки для таблицы записи партии:
 * `1. e4 e5`, `2. Nf3 Nc6`.
 */
export function toMovePairs(moves: ParsedMove[]): Array<{ number: number; white?: ParsedMove; black?: ParsedMove }> {
  const rows: Array<{ number: number; white?: ParsedMove; black?: ParsedMove }> = []
  for (const move of moves) {
    const last = rows[rows.length - 1]
    if (move.color === 'w') {
      rows.push({ number: move.moveNumber, white: move })
    } else if (last && last.black === undefined && last.number === move.moveNumber) {
      last.black = move
    } else {
      rows.push({ number: move.moveNumber, black: move })
    }
  }
  return rows
}

/** Короткая запись партии одной строкой: 1. e4 e5 2. Nf3 Nc6 */
export function movesToText(moves: ParsedMove[]): string {
  return toMovePairs(moves)
    .map((row) => {
      const white = row.white ? ` ${row.white.san}` : ''
      const black = row.black ? ` ${row.black.san}` : ''
      return `${row.number}.${white}${black}`
    })
    .join(' ')
    .trim()
}
