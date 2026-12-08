import { useCallback, useEffect, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { ChessBoard, describePosition } from '../ChessBoard'
import { MoveList } from '../MoveList'
import { EnginePicker } from './EnginePicker'
import { connectEngine } from '../../engine/registry'
import type { EngineDescriptor } from '../../engine/types'
import { formatScore, UciEngine } from '../../engine/uciEngine'
import { moveToParsed } from '../../lib/chessHelpers'
import type { ParsedMove } from '../../lib/pgn'

interface EngineVsEngineProps {
  engines: EngineDescriptor[]
  onAddEngine: () => void
}

const SPEEDS = [
  { label: 'Молниеносно (0,2 с)', value: 200 },
  { label: 'Блиц (0,5 с)', value: 500 },
  { label: 'Быстро (1 с)', value: 1000 },
  { label: 'Обычно (2 с)', value: 2000 },
  { label: 'Вдумчиво (5 с)', value: 5000 },
]

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

/**
 * Матч двух движков. Ходы делаются по очереди в цикле, пока партия не закончится
 * или пользователь не остановит матч. Всё считается в браузере.
 */
export function EngineVsEngine({ engines, onAddEngine }: EngineVsEngineProps) {
  const builtin = engines.filter((engine) => engine.kind === 'builtin')
  const [whiteId, setWhiteId] = useState(builtin[3]?.id ?? engines[0]?.id ?? '')
  const [blackId, setBlackId] = useState(builtin[2]?.id ?? engines[0]?.id ?? '')
  const [speed, setSpeed] = useState(1000)

  const [phase, setPhase] = useState<'setup' | 'running' | 'paused' | 'finished'>('setup')
  const [fen, setFen] = useState(new Chess().fen())
  const [moves, setMoves] = useState<ParsedMove[]>([])
  const [status, setStatus] = useState('Матч не начат')
  const [thinkingSide, setThinkingSide] = useState<'w' | 'b' | null>(null)
  const [info, setInfo] = useState<{ w: string; b: string }>({ w: '—', b: '—' })
  const [error, setError] = useState<string | null>(null)
  const [names, setNames] = useState({ w: '—', b: '—' })

  const chessRef = useRef(new Chess())
  const whiteEngineRef = useRef<UciEngine | null>(null)
  const blackEngineRef = useRef<UciEngine | null>(null)
  const runningRef = useRef(false)
  const speedRef = useRef(speed)

  useEffect(() => {
    speedRef.current = speed
  }, [speed])

  const syncFromChess = useCallback(() => {
    const chess = chessRef.current
    setFen(chess.fen())
    const history = chess.history({ verbose: true })
    const replay = new Chess()
    setMoves(
      history.map((move, index) => {
        replay.move({ from: move.from, to: move.to, promotion: move.promotion })
        return moveToParsed(move, index, replay.fen())
      }),
    )

    if (chess.isCheckmate()) {
      setStatus(chess.turn() === 'w' ? 'Мат. Победили чёрные' : 'Мат. Победили белые')
      return true
    }
    if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition()) {
      setStatus(chess.isStalemate() ? 'Пат — ничья' : 'Ничья')
      return true
    }
    setStatus(describePosition(chess.fen()))
    return false
  }, [])

  /** Основной цикл матча. */
  const runLoop = useCallback(async () => {
    runningRef.current = true
    setPhase('running')

    while (runningRef.current) {
      const chess = chessRef.current
      if (chess.isGameOver()) break

      const side = chess.turn()
      const engine = side === 'w' ? whiteEngineRef.current : blackEngineRef.current
      if (!engine) break

      setThinkingSide(side)
      try {
        const result = await engine.search(chess.fen(), [], { movetimeMs: speedRef.current })
        if (!runningRef.current) break
        if (!result.bestmove || result.bestmove === '0000') {
          setStatus('Движок не нашёл ход — матч остановлен')
          break
        }
        try {
          chess.move({
            from: result.bestmove.slice(0, 2),
            to: result.bestmove.slice(2, 4),
            promotion: result.bestmove.length > 4 ? result.bestmove.slice(4, 5) : undefined,
          })
        } catch {
          setStatus(`Движок предложил недопустимый ход ${result.bestmove} — матч остановлен`)
          break
        }
      } catch (engineError) {
        setError(engineError instanceof Error ? engineError.message : 'Ошибка движка')
        break
      }

      const finished = syncFromChess()
      await sleep(180)
      if (finished) break
    }

    runningRef.current = false
    setThinkingSide(null)
    setPhase((current) => (current === 'running' ? 'finished' : current))
  }, [syncFromChess])

  const start = useCallback(async () => {
    setError(null)
    setStatus('Подключаем движки…')

    whiteEngineRef.current?.quit()
    blackEngineRef.current?.quit()
    whiteEngineRef.current = null
    blackEngineRef.current = null

    const whiteDescriptor = engines.find((engine) => engine.id === whiteId)
    const blackDescriptor = engines.find((engine) => engine.id === blackId)
    if (!whiteDescriptor || !blackDescriptor) {
      setError('Выберите оба движка')
      return
    }

    try {
      const [whiteEngine, blackEngine] = await Promise.all([
        connectEngine(whiteDescriptor),
        connectEngine(blackDescriptor),
      ])
      whiteEngineRef.current = whiteEngine
      blackEngineRef.current = blackEngine
      setNames({ w: whiteEngine.engineName || whiteDescriptor.name, b: blackEngine.engineName || blackDescriptor.name })

      whiteEngine.onInfo((searchInfo) =>
        setInfo((current) => ({ ...current, w: formatScore(searchInfo) })),
      )
      blackEngine.onInfo((searchInfo) =>
        setInfo((current) => ({ ...current, b: formatScore(searchInfo) })),
      )
    } catch (connectError) {
      setError(
        connectError instanceof Error
          ? `Не удалось подключить движки: ${connectError.message}`
          : 'Не удалось подключить движки',
      )
      setStatus('Матч не начат')
      return
    }

    chessRef.current = new Chess()
    setMoves([])
    setFen(new Chess().fen())
    setInfo({ w: '—', b: '—' })
    void runLoop()
  }, [blackId, engines, runLoop, whiteId])

  const pause = useCallback(() => {
    runningRef.current = false
    whiteEngineRef.current?.stop()
    blackEngineRef.current?.stop()
    setThinkingSide(null)
    setPhase('paused')
  }, [])

  const resume = useCallback(() => {
    if (chessRef.current.isGameOver()) return
    void runLoop()
  }, [runLoop])

  const stop = useCallback(() => {
    runningRef.current = false
    whiteEngineRef.current?.quit()
    blackEngineRef.current?.quit()
    whiteEngineRef.current = null
    blackEngineRef.current = null
    setThinkingSide(null)
    setPhase('finished')
    setStatus('Матч остановлен пользователем')
  }, [])

  useEffect(
    () => () => {
      runningRef.current = false
      whiteEngineRef.current?.quit()
      blackEngineRef.current?.quit()
    },
    [],
  )

  const downloadPgn = () => {
    const body = moves
      .map((move, index) => (index % 2 === 0 ? `${move.moveNumber}. ${move.san}` : move.san))
      .join(' ')
    const pgn = [
      `[Event "Матч движков"]`,
      `[White "${names.w}"]`,
      `[Black "${names.b}"]`,
      `[Date "${new Date().toISOString().slice(0, 10).replace(/-/g, '.')}"]`,
      `[Result "${chessRef.current.isCheckmate() ? (chessRef.current.turn() === 'w' ? '0-1' : '1-0') : '*' }"]`,
      '',
      body,
    ].join('\n')
    const blob = new Blob([pgn], { type: 'application/x-chess-pgn' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'engine-match.pgn'
    link.click()
    URL.revokeObjectURL(url)
  }

  const lastMove = moves.length > 0 ? moves[moves.length - 1]! : null

  return (
    <div className="stack">
      {error && <div className="alert alert--danger">{error}</div>}

      <div className="grid grid--2">
        <EnginePicker
          engines={engines}
          value={whiteId}
          onChange={setWhiteId}
          label="Движок за белых"
          onAdd={onAddEngine}
        />
        <EnginePicker
          engines={engines}
          value={blackId}
          onChange={setBlackId}
          label="Движок за чёрных"
          onAdd={onAddEngine}
        />
      </div>

      <div className="panel">
        <div className="grid grid--3">
          <div className="field">
            <label htmlFor="match-speed">Время на ход</label>
            <select
              id="match-speed"
              value={speed}
              onChange={(event) => setSpeed(Number(event.target.value))}
              disabled={phase === 'running'}
            >
              {SPEEDS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Управление</label>
            <div className="row">
              {phase === 'setup' && (
                <button className="btn btn--primary" type="button" onClick={() => void start()}>
                  Начать матч
                </button>
              )}
              {phase === 'running' && (
                <button className="btn" type="button" onClick={pause}>
                  ❚❚ Пауза
                </button>
              )}
              {phase === 'paused' && (
                <button className="btn btn--primary" type="button" onClick={resume}>
                  ▶ Продолжить
                </button>
              )}
              {phase !== 'setup' && (
                <button className="btn" type="button" onClick={stop}>
                  ■ Остановить
                </button>
              )}
            </div>
          </div>
          <div className="field">
            <label>Результат</label>
            <div className="row">
              <span className="badge">{phase === 'running' ? 'идёт' : phase === 'paused' ? 'пауза' : 'ожидание'}</span>
              <button className="btn btn--sm" type="button" onClick={downloadPgn} disabled={moves.length === 0}>
                Скачать PGN
              </button>
            </div>
          </div>
        </div>

        <p className="dim" style={{ marginBottom: 0 }}>
          За белых: <strong>{names.w}</strong> · за чёрных: <strong>{names.b}</strong>
          {whiteId === blackId && ' — выбран один и тот же движок, партия будет предсказуемой'}
        </p>
      </div>

      {phase !== 'setup' && (
        <div className="board-layout board-layout--wide">
          <div>
            <div className="board-caption">
              <span>Чёрные: {names.b}</span>
              <span className={thinkingSide === 'b' ? 'pulse' : ''}>
                {thinkingSide === 'b' ? 'думает…' : `оценка ${info.b}`}
              </span>
            </div>

            <ChessBoard
              fen={fen}
              orientation="w"
              interactive={false}
              lastMove={lastMove ? { from: lastMove.from, to: lastMove.to } : null}
              label="Матч движков"
            />

            <div className="board-caption">
              <span>Белые: {names.w}</span>
              <span className={thinkingSide === 'w' ? 'pulse' : ''}>
                {thinkingSide === 'w' ? 'думает…' : `оценка ${info.w}`}
              </span>
            </div>
          </div>

          <div className="stack">
            <div className="panel panel--tight">
              <strong>{status}</strong>
              <div className="dim" style={{ marginTop: 6 }}>
                Сделано ходов: {moves.length}
              </div>
            </div>
            <MoveList moves={moves} currentIndex={moves.length} onSelect={() => undefined} />
          </div>
        </div>
      )}
    </div>
  )
}
