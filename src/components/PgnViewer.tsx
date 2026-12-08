import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { ChessBoard, describePosition } from './ChessBoard'
import { MoveList } from './MoveList'
import { parseGame } from '../lib/pgn'

const INITIAL_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

interface PgnViewerProps {
  /** Текст ходов партии (можно и целый PGN с заголовками). */
  movetext: string
  white?: string
  black?: string
  result?: string
  event?: string
  date?: string | null
  /** Кнопки и ссылки под доской. */
  footer?: React.ReactNode
}

/**
 * Просмотрщик партии: доска + навигация по ходам + запись.
 * Партия разбирается один раз и дальше проигрывается по индексу полухода.
 */
export function PgnViewer({ movetext, white, black, result, event, date, footer }: PgnViewerProps) {
  const parsed = useMemo(() => parseGame(movetext), [movetext])
  const moves = parsed?.moves ?? []
  const startFen = parsed?.startFen ?? INITIAL_FEN

  const [ply, setPly] = useState(0)
  const [orientation, setOrientation] = useState<'w' | 'b'>('w')
  const [playing, setPlaying] = useState(false)
  const timerRef = useRef<number | null>(null)

  // При смене партии возвращаемся в начало.
  useEffect(() => {
    setPly(0)
    setPlaying(false)
  }, [movetext])

  const clampedPly = Math.max(0, Math.min(ply, moves.length))

  const fen = useMemo(() => {
    if (clampedPly === 0) return startFen
    return moves[clampedPly - 1]?.fenAfter ?? startFen
  }, [clampedPly, moves, startFen])

  const lastMove = useMemo(() => {
    if (clampedPly === 0) return null
    const move = moves[clampedPly - 1]
    return move ? { from: move.from, to: move.to } : null
  }, [clampedPly, moves])

  const go = useCallback(
    (delta: number) => setPly((current) => Math.max(0, Math.min(current + delta, moves.length))),
    [moves.length],
  )

  // Автовоспроизведение.
  useEffect(() => {
    if (!playing) {
      if (timerRef.current) window.clearInterval(timerRef.current)
      timerRef.current = null
      return
    }
    timerRef.current = window.setInterval(() => {
      setPly((current) => {
        if (current >= moves.length) {
          setPlaying(false)
          return current
        }
        return current + 1
      })
    }, 1100)
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current)
    }
  }, [playing, moves.length])

  // Управление с клавиатуры — как в обычном просмотрщике партий.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        go(-1)
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        go(1)
      }
      if (event.key === 'Home') {
        event.preventDefault()
        setPly(0)
      }
      if (event.key === 'End') {
        event.preventDefault()
        setPly(moves.length)
      }
      if (event.key === 'f' || event.key === 'F' || event.key === 'а' || event.key === 'А') {
        setOrientation((current) => (current === 'w' ? 'b' : 'w'))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, moves.length])

  if (!parsed || moves.length === 0) {
    return (
      <div className="empty">
        Не удалось разобрать запись партии. Проверьте PGN — возможно, в нём повреждены ходы.
      </div>
    )
  }

  const currentMove = clampedPly > 0 ? moves[clampedPly - 1] : null

  return (
    <div className="board-layout board-layout--wide">
      <div>
        <div className="board-caption">
          <span>
            {black ?? 'Чёрные'} {orientation === 'w' ? '' : '· внизу'}
          </span>
          <span>{result ?? parsed.result}</span>
        </div>

        <ChessBoard
          fen={fen}
          orientation={orientation}
          interactive={false}
          lastMove={lastMove}
          label={`Партия${white && black ? `: ${white} — ${black}` : ''}`}
        />

        <div className="board-caption">
          <span>
            {white ?? 'Белые'} {orientation === 'w' ? '· внизу' : ''}
          </span>
          <span>{describePosition(fen)}</span>
        </div>

        <div className="control-bar" style={{ marginTop: 12 }}>
          <button className="btn btn--sm" type="button" onClick={() => setPly(0)} title="В начало (Home)">
            ⏮
          </button>
          <button className="btn btn--sm" type="button" onClick={() => go(-1)} title="Назад (←)">
            ◀
          </button>
          <button
            className="btn btn--sm"
            type="button"
            onClick={() => setPlaying((value) => !value)}
            title={playing ? 'Пауза' : 'Воспроизвести'}
          >
            {playing ? '❚❚ Пауза' : '▶ Играть'}
          </button>
          <button className="btn btn--sm" type="button" onClick={() => go(1)} title="Вперёд (→)">
            ▶
          </button>
          <button
            className="btn btn--sm"
            type="button"
            onClick={() => setPly(moves.length)}
            title="В конец (End)"
          >
            ⏭
          </button>
          <button
            className="btn btn--sm"
            type="button"
            onClick={() => setOrientation((current) => (current === 'w' ? 'b' : 'w'))}
            title="Перевернуть доску (F)"
          >
            ⇅ Перевернуть
          </button>
          <span className="dim">
            ход {clampedPly} из {moves.length}
          </span>
        </div>

        {footer}
      </div>

      <div className="stack">
        <div className="panel panel--tight">
          <div className="row row--between" style={{ marginBottom: 8 }}>
            <strong>{currentMove ? `${currentMove.moveNumber}. ${currentMove.san}` : 'Начальная позиция'}</strong>
            {event && <span className="dim">{event}</span>}
          </div>
          {date && <div className="dim">Дата партии: {date}</div>}
          {currentMove?.comment && <p style={{ marginBottom: 0, marginTop: 8 }}>{currentMove.comment}</p>}
        </div>

        <MoveList moves={moves} currentIndex={clampedPly} onSelect={setPly} />
      </div>
    </div>
  )
}

/** Текущий FEN по индексу полухода — вынесено для переиспользования. */
export function fenAtPly(moves: Array<{ fenAfter: string }>, startFen: string, ply: number): string {
  if (ply <= 0) return startFen
  return moves[ply - 1]?.fenAfter ?? startFen
}

/** Проверка корректности FEN — используется при загрузке своих партий. */
export function isValidFen(fen: string): boolean {
  try {
    new Chess(fen)
    return true
  } catch {
    return false
  }
}
