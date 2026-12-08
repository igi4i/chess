import type { Move } from 'chess.js'
import type { ParsedMove } from './pgn'

/**
 * Превращает ход chess.js в элемент записи партии.
 * Вызывать после того, как ход уже сделан: позиция берётся текущая.
 */
export function moveToParsed(move: Move, index: number, fenAfter: string): ParsedMove {
  return {
    moveNumber: Math.floor(index / 2) + 1,
    color: move.color,
    san: move.san,
    uci: `${move.from}${move.to}${move.promotion ?? ''}`,
    from: move.from,
    to: move.to,
    fenAfter,
  }
}

/** 5 минут → "5:00", 65.4 c → "1:05" */
export function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export const TIME_CONTROLS = [
  { label: 'Без часов', initialMs: 0, incrementMs: 0 },
  { label: '1 минута', initialMs: 60_000, incrementMs: 0 },
  { label: '3 минуты', initialMs: 180_000, incrementMs: 0 },
  { label: '5 минут', initialMs: 300_000, incrementMs: 0 },
  { label: '10 минут', initialMs: 600_000, incrementMs: 0 },
  { label: '15 минут + 10 сек', initialMs: 900_000, incrementMs: 10_000 },
] as const
