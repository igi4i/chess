/// <reference lib="webworker" />
/**
 * Встроенные шахматные движки на чистом JavaScript.
 *
 * Зачем они нужны в прототипе:
 *  — сайт работает сразу после открытия, без скачивания Stockfish на 40 МБ;
 *  — демонстрация «игра против движка» и «движок против движка» не зависит
 *    от интернета и от CORS сторонних CDN;
 *  — пользователь видит, как работает подключение движка: наши движки
 *    общаются ровно по тому же протоколу UCI, что и настоящий Stockfish.
 *
 * Сила движков регулируется опциями UCI, которые мы сами и обрабатываем:
 *   setoption name Depth   value 2      — глубина перебора
 *   setoption name Blunder value 15     — процент случайных ходов (имитация уровня)
 *   setoption name Random  value 30     — разброс между близкими по оценке ходами
 */
import { Chess, type Move } from 'chess.js'

type Color = 'w' | 'b'

interface Settings {
  depth: number
  blunder: number
  random: number
}

const settings: Settings = { depth: 2, blunder: 8, random: 25 }

const PIECE_VALUE: Record<string, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 0,
}

/**
 * Таблицы «ценности поля» (упрощённые): пешки любят центр и продвижение,
 * кони и слоны — центр, король в дебюте прячется по углам.
 * Индексация: 0 = a8 ... 63 = h1 (как в FEN, сверху вниз).
 */
const PAWN_TABLE = [
  0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10,
  25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10,
  10, 5, 0, 0, 0, 0, 0, 0, 0, 0,
]

const KNIGHT_TABLE = [
  -50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0,
  -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5,
  -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50,
]

const BISHOP_TABLE = [
  -20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10,
  -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10,
  -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20,
]

const ROOK_TABLE = [
  0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0,
  0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5,
  5, 0, 0, 0,
]

const KING_TABLE = [
  -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40,
  -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30,
  -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0,
  10, 30, 20,
]

const TABLES: Record<string, number[]> = {
  p: PAWN_TABLE,
  n: KNIGHT_TABLE,
  b: BISHOP_TABLE,
  r: ROOK_TABLE,
  k: KING_TABLE,
}

/** Индекс 0 = a8, таблицы заданы от белых — для чёрных зеркалим по вертикали. */
function tableIndex(squareIndex: number, color: Color): number {
  return color === 'w' ? squareIndex : 63 - squareIndex
}

/** Оценка позиции в сантипешках со стороны белых. */
function evaluate(chess: Chess): number {
  const board = chess.board()
  let score = 0
  let whiteBishops = 0
  let blackBishops = 0

  for (let row = 0; row < 8; row += 1) {
    for (let column = 0; column < 8; column += 1) {
      const square = board[row][column]
      if (!square) continue
      const index = row * 8 + column
      const table = TABLES[square.type]
      const positional = table ? table[tableIndex(index, square.color)] : 0
      const value = PIECE_VALUE[square.type] + positional
      if (square.color === 'w') {
        score += value
        if (square.type === 'b') whiteBishops += 1
      } else {
        score -= value
        if (square.type === 'b') blackBishops += 1
      }
    }
  }

  // Пара слонов — небольшой, но приятный бонус.
  if (whiteBishops >= 2) score += 25
  if (blackBishops >= 2) score -= 25
  return score
}

class TimeUp extends Error {}

interface SearchContext {
  deadline: number
  nodes: number
}

function movesToOrder(chess: Chess): Move[] {
  const moves = chess.moves({ verbose: true }) as Move[]
  return moves
    .map((move) => ({ move, score: orderScore(move) }))
    .sort((a, b) => b.score - a.score)
    .map((item) => item.move)
}

function orderScore(move: Move): number {
  let score = 0
  if (move.captured) score += 10 * PIECE_VALUE[move.captured] - PIECE_VALUE[move.piece]
  if (move.promotion) score += PIECE_VALUE[move.promotion] ?? 0
  if (move.san.includes('+')) score += 40
  if (move.san.includes('#')) score += 10000
  return score
}

/** Альфа-бета с ограничением по времени. Оценка всегда со стороны белых. */
function alphabeta(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  context: SearchContext,
  ply: number,
): number {
  context.nodes += 1
  if ((context.nodes & 1023) === 0 && Date.now() > context.deadline) throw new TimeUp()
  if (chess.isCheckmate()) return chess.turn() === 'w' ? -100000 + ply : 100000 - ply
  if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition()) return 0
  if (depth <= 0) return evaluate(chess)

  const maximizing = chess.turn() === 'w'
  let best = maximizing ? -Infinity : Infinity

  for (const move of movesToOrder(chess)) {
    chess.move(move)
    const value = alphabeta(chess, depth - 1, alpha, beta, context, ply + 1)
    chess.undo()
    if (maximizing) {
      if (value > best) best = value
      if (best > alpha) alpha = best
    } else {
      if (value < best) best = value
      if (best < beta) beta = best
    }
    if (beta <= alpha) break
  }
  return best
}

interface ScoredMove {
  move: Move
  score: number
}

function chooseMove(chess: Chess, movetimeMs: number): Move | null {
  const legal = chess.moves({ verbose: true }) as Move[]
  if (legal.length === 0) return null

  if (Math.random() * 100 < settings.blunder) {
    return legal[Math.floor(Math.random() * legal.length)] ?? null
  }

  const deadline = Date.now() + Math.max(50, movetimeMs)
  const context: SearchContext = { deadline, nodes: 0 }
  const scored: ScoredMove[] = []
  let completedDepth = 0

  for (let depth = 1; depth <= settings.depth; depth += 1) {
    const iteration: ScoredMove[] = []
    try {
      let alpha = -Infinity
      for (const move of movesToOrder(chess)) {
        chess.move(move)
        const score = -alphabeta(chess, depth - 1, -Infinity, -alpha, context, 1)
        chess.undo()
        iteration.push({ move, score })
        if (score > alpha) alpha = score
      }
      completedDepth = depth
      scored.length = 0
      scored.push(...iteration)
      // Нашли мат — дальше искать незачем.
      if (iteration.some((item) => Math.abs(item.score) > 90000)) break
    } catch (error) {
      if (!(error instanceof TimeUp)) throw error
      break
    }
  }

  if (scored.length === 0) {
    // Время вышло на первом же ходе — играем любой разумный.
    return legal[Math.floor(Math.random() * legal.length)] ?? null
  }

  scored.sort((a, b) => b.score - a.score)
  const best = scored[0]?.score ?? 0

  // «Random»: иногда выбираем ход из близких к лучшему — так игра выглядит живее.
  const tolerance = (settings.random / 100) * 120
  const candidates = scored.filter((item) => best - item.score <= tolerance)
  const pick = candidates[Math.floor(Math.random() * candidates.length)] ?? scored[0]

  postMessage(`info depth ${completedDepth || settings.depth} score cp ${Math.round(pick?.score ?? 0)}`)
  return pick?.move ?? null
}

/* ------------------------------- UCI-цикл -------------------------------- */

let currentSearch: { fen: string; moves: string[] } | null = null

function parsePosition(command: string): { fen: string; moves: string[] } | null {
  const startMatch = /^position\s+startpos(?:\s+moves\s+(.*))?$/.exec(command)
  if (startMatch) {
    return { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', moves: splitMoves(startMatch[1]) }
  }
  const fenMatch = /^position\s+fen\s+(.+?)(?:\s+moves\s+(.*))?$/.exec(command)
  if (fenMatch) {
    return { fen: (fenMatch[1] ?? '').trim(), moves: splitMoves(fenMatch[2]) }
  }
  return null
}

function splitMoves(raw: string | undefined): string[] {
  if (!raw) return []
  return raw.trim().split(/\s+/).filter(Boolean)
}

function toEngineMove(move: Move): string {
  return `${move.from}${move.to}${move.promotion ?? ''}`
}

function handleCommand(command: string) {
  const trimmed = command.trim()
  if (!trimmed) return

  if (trimmed === 'uci') {
    postMessage('id name Встроенный движок (JavaScript)')
    postMessage('id author Шахматный тренажёр')
    postMessage('option name Depth type spin default 2 min 1 max 4')
    postMessage('option name Blunder type spin default 8 min 0 max 100')
    postMessage('option name Random type spin default 25 min 0 max 100')
    postMessage('uciok')
    return
  }

  if (trimmed === 'isready') {
    postMessage('readyok')
    return
  }

  if (trimmed === 'ucinewgame') {
    currentSearch = null
    return
  }

  if (trimmed.startsWith('setoption name ')) {
    const match = /^setoption name (.+?) value (.*)$/.exec(trimmed)
    if (match) {
      const name = (match[1] ?? '').trim().toLowerCase()
      const value = Number((match[2] ?? '').trim())
      if (Number.isFinite(value)) {
        if (name === 'depth') settings.depth = Math.min(4, Math.max(1, Math.round(value)))
        if (name === 'blunder') settings.blunder = Math.min(100, Math.max(0, value))
        if (name === 'random') settings.random = Math.min(100, Math.max(0, value))
      }
    }
    return
  }

  if (trimmed.startsWith('position ')) {
    currentSearch = parsePosition(trimmed)
    return
  }

  if (trimmed === 'stop') {
    postMessage('bestmove 0000')
    return
  }

  if (trimmed === 'quit') {
    close()
    return
  }

  if (trimmed.startsWith('go')) {
    const movetimeMatch = /movetime\s+(\d+)/.exec(trimmed)
    const depthMatch = /depth\s+(\d+)/.exec(trimmed)
    const movetime = movetimeMatch ? Number(movetimeMatch[1]) : 800

    if (!currentSearch) {
      postMessage('bestmove 0000')
      return
    }

    if (depthMatch) settings.depth = Math.min(4, Math.max(1, Number(depthMatch[1])))

    const chess = new Chess()
    try {
      chess.load(currentSearch.fen)
    } catch {
      postMessage('bestmove 0000')
      return
    }
    for (const uci of currentSearch.moves) {
      try {
        chess.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci.length > 4 ? uci.slice(4, 5) : undefined,
        })
      } catch {
        break
      }
    }

    const move = chooseMove(chess, movetime)
    postMessage(move ? `bestmove ${toEngineMove(move)}` : 'bestmove 0000')
  }
}

self.addEventListener('message', (event: MessageEvent) => {
  handleCommand(String(event.data ?? ''))
})
