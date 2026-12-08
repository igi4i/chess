import { useEffect, useRef } from 'react'
import { toMovePairs, type ParsedMove } from '../lib/pgn'

interface MoveListProps {
  moves: ParsedMove[]
  /** Индекс текущего полухода (0 — начальная позиция, 1 — после первого хода). */
  currentIndex: number
  onSelect: (index: number) => void
}

/** Запись партии в две колонки с подсветкой текущего хода. */
export function MoveList({ moves, currentIndex, onSelect }: MoveListProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const activeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest' })
  }, [currentIndex])

  if (moves.length === 0) {
    return <div className="empty">Ходов пока нет</div>
  }

  const rows = toMovePairs(moves)

  return (
    <div className="moves" ref={containerRef} role="list">
      {rows.map((row) => {
        const whiteIndex = row.white ? moves.indexOf(row.white) + 1 : -1
        const blackIndex = row.black ? moves.indexOf(row.black) + 1 : -1
        return (
          <div key={row.number} role="listitem">
            <div className="moves__row">
              <span className="moves__num">{row.number}.</span>
              {row.white ? (
                <button
                  ref={currentIndex === whiteIndex ? activeRef : undefined}
                  type="button"
                  className={`moves__move ${currentIndex === whiteIndex ? 'moves__move--active' : ''}`}
                  onClick={() => onSelect(whiteIndex)}
                >
                  {row.white.san}
                </button>
              ) : (
                <span />
              )}
              {row.black ? (
                <button
                  ref={currentIndex === blackIndex ? activeRef : undefined}
                  type="button"
                  className={`moves__move ${currentIndex === blackIndex ? 'moves__move--active' : ''}`}
                  onClick={() => onSelect(blackIndex)}
                >
                  {row.black.san}
                </button>
              ) : (
                <span />
              )}
            </div>
            {row.white?.comment && currentIndex === whiteIndex && (
              <div className="moves__comment">{row.white.comment}</div>
            )}
            {row.black?.comment && currentIndex === blackIndex && (
              <div className="moves__comment">{row.black.comment}</div>
            )}
          </div>
        )
      })}
    </div>
  )
}
