import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chess, type Square } from 'chess.js'

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const

/**
 * Фигуры — векторные SVG (набор Cburnett, как на Lichess).
 * Лежат в public/pieces, лицензия рядом в LICENSE.txt.
 *
 * Запасной вариант: если изображение не загрузилось (нет файла, нет сети),
 * рисуем Unicode-символ, чтобы доска не осталась пустой.
 */
const PIECE_FILES: Record<'w' | 'b', Record<string, string>> = {
  w: {
    k: 'king-white',
    q: 'queen-white',
    r: 'rook-white',
    b: 'bishop-white',
    n: 'knight-white',
    p: 'pawn-white',
  },
  b: {
    k: 'king-black',
    q: 'queen-black',
    r: 'rook-black',
    b: 'bishop-black',
    n: 'knight-black',
    p: 'pawn-black',
  },
}

const GLYPHS: Record<string, string> = {
  k: '♚',
  q: '♛',
  r: '♜',
  b: '♝',
  n: '♞',
  p: '♟',
}

/** BASE_URL учитывает размещение в подкаталоге (GitHub Pages и подобные). */
const ASSET_BASE = import.meta.env.BASE_URL

export interface BoardMove {
  from: string
  to: string
  promotion?: string
}

interface ChessBoardProps {
  fen: string
  orientation?: 'w' | 'b'
  /** Принимает ход. Верните false, чтобы ход не считался сделанным. */
  onMove?: (move: BoardMove) => boolean | void
  /** Ход, который надо подсветить (например, последний в партии). */
  lastMove?: { from: string; to: string } | null
  interactive?: boolean
  showCoords?: boolean
  /** Идентификатор для aria — например, «партия 3 матча 2024». */
  label?: string
}

function squareName(fileIndex: number, rank: number): Square {
  const file = FILES[fileIndex]
  return `${file}${rank}` as Square
}

/** Одна фигура: SVG, либо Unicode-символ, если картинка недоступна. */
function PieceView({
  color,
  type,
  className = '',
}: {
  color: 'w' | 'b'
  type: string
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  const file = PIECE_FILES[color]?.[type]

  if (!file || failed) {
    return (
      <span className={`piece piece--glyph piece--${color} ${className}`} aria-hidden="true">
        {GLYPHS[type]}
      </span>
    )
  }

  return (
    <img
      className={`piece piece--img ${className}`}
      src={`${ASSET_BASE}pieces/${file}.svg`}
      alt=""
      draggable={false}
      onError={() => setFailed(true)}
    />
  )
}

export function ChessBoard({
  fen,
  orientation = 'w',
  onMove,
  lastMove = null,
  interactive = true,
  showCoords = true,
  label = 'Шахматная доска',
}: ChessBoardProps) {
  const boardRef = useRef<HTMLDivElement>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [drag, setDrag] = useState<{ from: string; x: number; y: number } | null>(null)
  const [pendingPromotion, setPendingPromotion] = useState<{ from: string; to: string } | null>(null)

  const chess = useMemo(() => {
    const instance = new Chess()
    try {
      instance.load(fen)
    } catch {
      /* некорректный FEN — показываем начальную позицию */
    }
    return instance
  }, [fen])

  const board = useMemo(() => chess.board(), [chess])
  const turn = chess.turn()

  /** Куда может пойти фигура с выбранного поля. */
  const targets = useMemo(() => {
    if (!selected) return new Set<string>()
    try {
      const moves = chess.moves({ square: selected as Square, verbose: true })
      return new Set(moves.map((move) => move.to))
    } catch {
      return new Set<string>()
    }
  }, [chess, selected])

  /** Поле короля под шахом — его подсвечиваем красным. */
  const checkSquare = useMemo(() => {
    if (!chess.isCheck()) return null
    for (const row of board) {
      for (const square of row) {
        if (square && square.type === 'k' && square.color === turn) return square.square
      }
    }
    return null
  }, [board, chess, turn])

  const squareFromPoint = useCallback(
    (clientX: number, clientY: number): string | null => {
      const rect = boardRef.current?.getBoundingClientRect()
      if (!rect) return null
      const column = Math.floor(((clientX - rect.left) / rect.width) * 8)
      const row = Math.floor(((clientY - rect.top) / rect.height) * 8)
      if (column < 0 || column > 7 || row < 0 || row > 7) return null
      return orientation === 'w' ? squareName(column, 8 - row) : squareName(7 - column, row + 1)
    },
    [orientation],
  )

  const attemptMove = useCallback(
    (from: string, to: string) => {
      if (!onMove) return
      const piece = chess.get(from as Square)
      const isPromotion =
        piece?.type === 'p' && (piece.color === 'w' ? to.endsWith('8') : to.endsWith('1'))
      if (isPromotion) {
        setPendingPromotion({ from, to })
        return
      }
      onMove({ from, to })
    },
    [chess, onMove],
  )

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!interactive || pendingPromotion) return
      const square = squareFromPoint(event.clientX, event.clientY)
      if (!square) return

      if (selected && targets.has(square)) {
        attemptMove(selected, square)
        setSelected(null)
        setDrag(null)
        return
      }

      const piece = chess.get(square as Square)
      if (piece && piece.color === turn) {
        setSelected(square)
        setDrag({ from: square, x: event.clientX, y: event.clientY })
        event.currentTarget.setPointerCapture(event.pointerId)
      } else {
        setSelected(null)
        setDrag(null)
      }
    },
    [attemptMove, chess, interactive, pendingPromotion, selected, squareFromPoint, targets, turn],
  )

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!drag) return
      setDrag({ ...drag, x: event.clientX, y: event.clientY })
    },
    [drag],
  )

  const handlePointerUp = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!drag) return
      const target = squareFromPoint(event.clientX, event.clientY)
      const origin = drag.from
      setDrag(null)
      if (target && target !== origin && targets.has(target)) {
        attemptMove(origin, target)
        setSelected(null)
      } else if (target && target !== origin) {
        // Промах — оставляем фигуру выделенной, чтобы можно было кликнуть по полю.
        setSelected(origin)
      }
    },
    [attemptMove, drag, squareFromPoint, targets],
  )

  // Сброс выделения при смене позиции.
  useEffect(() => {
    setSelected(null)
    setDrag(null)
    setPendingPromotion(null)
  }, [fen])

  const rows = orientation === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0]
  const columns = orientation === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0]

  const draggingPiece = drag ? chess.get(drag.from as Square) : null

  return (
    <div className="board-wrap">
      <div
        ref={boardRef}
        className="board"
        role="grid"
        aria-label={label}
        data-fen={fen}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => setDrag(null)}
      >
        <div className="board__squares">
          {rows.map((row) =>
            columns.map((column) => {
              const square = squareName(column, 8 - row)
              const piece = board[row][column]
              const isDark = (row + column) % 2 === 1
              const classes = ['square', isDark ? 'square--dark' : 'square--light']
              if (selected === square) classes.push('square--selected')
              if (lastMove && (lastMove.from === square || lastMove.to === square)) classes.push('square--last')
              if (checkSquare === square) classes.push('square--check')
              if (targets.has(square)) {
                classes.push(piece ? 'square--capture' : 'square--target')
              }

              return (
                <div key={square} className={classes.join(' ')} data-square={square}>
                  {showCoords && row === (orientation === 'w' ? 7 : 0) && (
                    <span className="square__coord square__coord--file">{FILES[column]}</span>
                  )}
                  {showCoords && column === (orientation === 'w' ? 0 : 7) && (
                    <span className="square__coord square__coord--rank">{8 - row}</span>
                  )}
                  {piece && !(drag && drag.from === square) && (
                    <PieceView color={piece.color} type={piece.type} />
                  )}
                </div>
              )
            }),
          )}
        </div>

        {drag && draggingPiece && (
          <span
            className="piece piece--dragging"
            style={{
              left: drag.x - (boardRef.current?.getBoundingClientRect().left ?? 0),
              top: drag.y - (boardRef.current?.getBoundingClientRect().top ?? 0),
              width: `${Math.round((boardRef.current?.getBoundingClientRect().width ?? 480) / 8)}px`,
              height: `${Math.round((boardRef.current?.getBoundingClientRect().width ?? 480) / 8)}px`,
            }}
          >
            <PieceView color={draggingPiece.color} type={draggingPiece.type} className="piece--img-drag" />
          </span>
        )}

        {pendingPromotion && (
          <div className="promotion">
            <div className="promotion__box">
              <div>Выберите фигуру</div>
              <div className="promotion__choices">
                {['q', 'r', 'b', 'n'].map((piece) => (
                  <button
                    key={piece}
                    type="button"
                    className="promotion__choice"
                    onClick={() => {
                      onMove?.({
                        from: pendingPromotion.from,
                        to: pendingPromotion.to,
                        promotion: piece,
                      })
                      setPendingPromotion(null)
                      setSelected(null)
                    }}
                  >
                    <PieceView color={turn} type={piece} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/** Текстовая подпись позиции: чей ход и есть ли шах/мат. */
export function describePosition(fen: string): string {
  const chess = new Chess()
  try {
    chess.load(fen)
  } catch {
    return ''
  }
  if (chess.isCheckmate()) return chess.turn() === 'w' ? 'Мат. Победили чёрные' : 'Мат. Победили белые'
  if (chess.isDraw()) return 'Ничья'
  if (chess.isStalemate()) return 'Пат — ничья'
  const side = chess.turn() === 'w' ? 'Ход белых' : 'Ход чёрных'
  return chess.isCheck() ? `${side}, шах` : side
}
