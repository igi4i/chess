import { useCallback, useEffect, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { ChessBoard, describePosition, type BoardMove } from '../ChessBoard'
import { MoveList } from '../MoveList'
import { EnginePicker } from './EnginePicker'
import { connectEngine } from '../../engine/registry'
import type { EngineDescriptor } from '../../engine/types'
import { formatScore, UciEngine } from '../../engine/uciEngine'
import { formatClock, moveToParsed, TIME_CONTROLS } from '../../lib/chessHelpers'
import type { ParsedMove } from '../../lib/pgn'

type Phase = 'setup' | 'playing' | 'finished'
type ColorChoice = 'w' | 'b' | 'random'

interface PlayVsEngineProps {
  engines: EngineDescriptor[]
  onAddEngine: () => void
}

const THINK_MS_OPTIONS = [
  { label: 'Быстро (0,3 с)', value: 300 },
  { label: 'Обычно (0,8 с)', value: 800 },
  { label: 'Подумать (2 с)', value: 2000 },
  { label: 'Долго (5 с)', value: 5000 },
]

export function PlayVsEngine({ engines, onAddEngine }: PlayVsEngineProps) {
  const [engineId, setEngineId] = useState(engines[0]?.id ?? '')
  const [colorChoice, setColorChoice] = useState<ColorChoice>('w')
  const [timeIndex, setTimeIndex] = useState(0)
  const [thinkMs, setThinkMs] = useState(800)

  const [phase, setPhase] = useState<Phase>('setup')
  const [fen, setFen] = useState(new Chess().fen())
  const [moves, setMoves] = useState<ParsedMove[]>([])
  const [orientation, setOrientation] = useState<'w' | 'b'>('w')
  const [playerColor, setPlayerColor] = useState<'w' | 'b'>('w')
  const [thinking, setThinking] = useState(false)
  const [info, setInfo] = useState<string>('—')
  const [status, setStatus] = useState('Партия ещё не начата')
  const [error, setError] = useState<string | null>(null)
  const [hint, setHint] = useState<string | null>(null)
  const [engineName, setEngineName] = useState('—')

  const [clocks, setClocks] = useState({ w: 0, b: 0 })

  const chessRef = useRef(new Chess())
  const engineRef = useRef<UciEngine | null>(null)
  const thinkingRef = useRef(false)
  const stoppedRef = useRef(false)
  const clocksRef = useRef({ w: 0, b: 0 })

  const timeControl = TIME_CONTROLS[timeIndex] ?? TIME_CONTROLS[0]
  const hasClock = timeControl.initialMs > 0

  /* ------------------------- служебные операции ------------------------- */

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
      setStatus(chess.turn() === 'w' ? 'Мат! Победили чёрные' : 'Мат! Победили белые')
      setPhase('finished')
    } else if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition()) {
      setStatus(chess.isStalemate() ? 'Пат — ничья' : 'Ничья')
      setPhase('finished')
    } else {
      setStatus(describePosition(chess.fen()))
    }
  }, [])

  const addIncrement = useCallback(
    (color: 'w' | 'b') => {
      if (!hasClock) return
      clocksRef.current[color] += timeControl.incrementMs
      setClocks({ ...clocksRef.current })
    },
    [hasClock, timeControl.incrementMs],
  )

  const applyUci = useCallback(
    (uci: string) => {
      const chess = chessRef.current
      try {
        chess.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci.length > 4 ? uci.slice(4, 5) : undefined,
        })
      } catch {
        return false
      }
      addIncrement(chess.turn() === 'w' ? 'b' : 'w')
      syncFromChess()
      return true
    },
    [addIncrement, syncFromChess],
  )

  /* ---------------------------- ход движка ------------------------------ */

  const engineMove = useCallback(async () => {
    const engine = engineRef.current
    const chess = chessRef.current
    if (!engine || thinkingRef.current || stoppedRef.current) return
    if (chess.isGameOver()) return

    thinkingRef.current = true
    setThinking(true)
    setHint(null)
    setInfo('думает…')
    try {
      const result = await engine.search(chess.fen(), [], { movetimeMs: thinkMs })
      if (stoppedRef.current) return
      if (!result.bestmove || result.bestmove === '0000') {
        setStatus('Движок не нашёл ход — возможно, партия окончена')
        return
      }
      applyUci(result.bestmove)
    } catch (engineError) {
      setError(
        engineError instanceof Error
          ? `Ошибка движка: ${engineError.message}`
          : 'Не удалось получить ход от движка',
      )
    } finally {
      thinkingRef.current = false
      setThinking(false)
    }
  }, [applyUci, thinkMs])

  /* --------------------------- действия игрока --------------------------- */

  const handlePlayerMove = useCallback(
    (move: BoardMove) => {
      if (phase !== 'playing' || thinking) return
      const chess = chessRef.current
      if (chess.turn() !== playerColor) return
      try {
        chess.move({ from: move.from, to: move.to, promotion: move.promotion })
      } catch {
        return
      }
      addIncrement(playerColor)
      setHint(null)
      syncFromChess()
      if (!chessRef.current.isGameOver()) void engineMove()
    },
    [addIncrement, engineMove, phase, playerColor, syncFromChess, thinking],
  )

  const start = useCallback(async () => {
    setError(null)
    setHint(null)
    setInfo('подключение…')
    setPhase('setup')

    engineRef.current?.quit()
    engineRef.current = null

    const descriptor = engines.find((engine) => engine.id === engineId)
    if (!descriptor) {
      setError('Выберите движок')
      return
    }

    try {
      const engine = await connectEngine(descriptor)
      engineRef.current = engine
      setEngineName(engine.engineName)
      engine.onInfo((searchInfo) => {
        const depth = searchInfo.depth ? `глубина ${searchInfo.depth}` : ''
        const score = formatScore(searchInfo)
        setInfo([depth, score].filter(Boolean).join(' · ') || '—')
      })
    } catch (connectError) {
      setError(
        connectError instanceof Error
          ? `Не удалось подключить движок: ${connectError.message}`
          : 'Не удалось подключить движок',
      )
      setInfo('—')
      return
    }

    const color: 'w' | 'b' =
      colorChoice === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : colorChoice

    chessRef.current = new Chess()
    clocksRef.current = { w: timeControl.initialMs, b: timeControl.initialMs }
    setClocks({ ...clocksRef.current })
    stoppedRef.current = false
    thinkingRef.current = false
    setPlayerColor(color)
    setOrientation(color)
    setMoves([])
    setFen(new Chess().fen())
    setStatus(describePosition(new Chess().fen()))
    setPhase('playing')

    // Если движок играет белыми — он и начинает.
    if (color === 'b') {
      window.setTimeout(() => void engineMove(), 150)
    }
  }, [colorChoice, engineId, engineMove, engines, timeControl.initialMs])

  const resign = useCallback(() => {
    stoppedRef.current = true
    engineRef.current?.stop()
    setStatus(`Вы сдались. Победил движок ${engineRef.current?.engineName ?? ''}`)
    setPhase('finished')
  }, [])

  const takeback = useCallback(() => {
    const chess = chessRef.current
    // Откатываем свой ход и ответ движка.
    if (chess.history().length === 0) return
    chess.undo()
    if (chess.turn() !== playerColor && chess.history().length > 0) chess.undo()
    stoppedRef.current = false
    syncFromChess()
    setPhase('playing')
  }, [playerColor, syncFromChess])

  const showHint = useCallback(async () => {
    const engine = engineRef.current
    const chess = chessRef.current
    if (!engine || chess.isGameOver()) return
    setHint('ищу лучший ход…')
    try {
      const result = await engine.search(chess.fen(), [], { movetimeMs: 600 })
      setHint(result.bestmove && result.bestmove !== '0000' ? `Лучший ход: ${result.bestmove}` : 'Ход не найден')
    } catch {
      setHint('Не удалось получить подсказку')
    }
  }, [])

  /* ------------------------------- часы --------------------------------- */

  useEffect(() => {
    if (phase !== 'playing' || !hasClock) return
    const timer = window.setInterval(() => {
      const chess = chessRef.current
      if (chess.isGameOver()) return
      const side = chess.turn()
      clocksRef.current[side] = Math.max(0, clocksRef.current[side] - 100)
      setClocks({ ...clocksRef.current })
      if (clocksRef.current[side] === 0) {
        stoppedRef.current = true
        engineRef.current?.stop()
        setStatus(side === playerColor ? 'Время вышло — победил движок' : 'У движка упал флаг — победа ваша')
        setPhase('finished')
      }
    }, 100)
    return () => window.clearInterval(timer)
  }, [hasClock, phase, playerColor])

  // Отключаем движок при уходе со страницы.
  useEffect(
    () => () => {
      stoppedRef.current = true
      engineRef.current?.quit()
      engineRef.current = null
    },
    [],
  )

  const boardInteractive = phase === 'playing' && chessRef.current.turn() === playerColor && !thinking

  /* ------------------------------ разметка ------------------------------ */

  return (
    <div className="stack">
      {phase === 'setup' && (
        <>
          <EnginePicker
            engines={engines}
            value={engineId}
            onChange={setEngineId}
            label="Выберите движок-соперник"
            onAdd={onAddEngine}
          />

          <div className="panel">
            <div className="grid grid--3">
              <div className="field">
                <label htmlFor="play-color">Ваш цвет</label>
                <select
                  id="play-color"
                  value={colorChoice}
                  onChange={(event) => setColorChoice(event.target.value as ColorChoice)}
                >
                  <option value="w">Белые</option>
                  <option value="b">Чёрные</option>
                  <option value="random">Случайно</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="play-time">Контроль времени</label>
                <select
                  id="play-time"
                  value={timeIndex}
                  onChange={(event) => setTimeIndex(Number(event.target.value))}
                >
                  {TIME_CONTROLS.map((control, index) => (
                    <option key={control.label} value={index}>
                      {control.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="play-speed">Скорость движка</label>
                <select
                  id="play-speed"
                  value={thinkMs}
                  onChange={(event) => setThinkMs(Number(event.target.value))}
                >
                  {THINK_MS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="row" style={{ marginTop: 8 }}>
              <button className="btn btn--primary" type="button" onClick={() => void start()}>
                Начать партию
              </button>
              <span className="dim">
                {engines.length} движков доступно. Встроенные работают офлайн, подключение по ссылке
                скачивает файл движка в браузер.
              </span>
            </div>
          </div>
        </>
      )}

      {error && <div className="alert alert--danger">{error}</div>}

      {phase !== 'setup' && (
        <div className="board-layout board-layout--wide">
          <div>
            <div className="board-caption">
              <span>Движок: {engineName}</span>
              {thinking && (
                <span>
                  <span className="spinner" /> думает…
                </span>
              )}
            </div>

            <ChessBoard
              fen={fen}
              orientation={orientation}
              onMove={boardInteractive ? handlePlayerMove : undefined}
              interactive={boardInteractive}
              lastMove={moves.length > 0 ? { from: moves[moves.length - 1]!.from, to: moves[moves.length - 1]!.to } : null}
              label="Партия против движка"
            />

            <div className="row row--between" style={{ marginTop: 6 }}>
              <span className="dim">Вы играете {playerColor === 'w' ? 'белыми' : 'чёрными'}</span>
              <span className="dim">{boardInteractive ? 'Ваш ход' : thinking ? 'Ход движка' : ''}</span>
            </div>

            {hasClock && (
              <div className="clocks" style={{ marginTop: 12 }}>
                <div className={`clock ${chessRef.current.turn() === 'w' ? 'clock--active' : ''}`}>
                  <div className="clock__time">{formatClock(clocks.w)}</div>
                  <div className="clock__label">Белые {playerColor === 'w' ? '(вы)' : '(движок)'}</div>
                </div>
                <div className={`clock ${chessRef.current.turn() === 'b' ? 'clock--active' : ''}`}>
                  <div className="clock__time">{formatClock(clocks.b)}</div>
                  <div className="clock__label">Чёрные {playerColor === 'b' ? '(вы)' : '(движок)'}</div>
                </div>
              </div>
            )}

            <div className="control-bar" style={{ marginTop: 12 }}>
              <button className="btn btn--sm" type="button" onClick={() => void start()}>
                ↻ Новая партия
              </button>
              <button
                className="btn btn--sm"
                type="button"
                onClick={() => setOrientation((current) => (current === 'w' ? 'b' : 'w'))}
              >
                ⇅ Перевернуть
              </button>
              <button className="btn btn--sm" type="button" onClick={takeback} disabled={moves.length === 0}>
                ↩ Отменить ход
              </button>
              <button
                className="btn btn--sm"
                type="button"
                onClick={() => void showHint()}
                disabled={phase !== 'playing'}
              >
                💡 Подсказка
              </button>
              <button className="btn btn--sm" type="button" onClick={resign} disabled={phase !== 'playing'}>
                🏳 Сдаться
              </button>
            </div>
          </div>

          <div className="stack">
            <div className="panel panel--tight">
              <div className="row row--between">
                <strong>{status}</strong>
                <span className="badge">{phase === 'playing' ? 'идёт' : 'завершено'}</span>
              </div>

              <div className="engine-line" style={{ marginTop: 10 }}>
                <span>Оценка/глубина:</span>
                <span className="engine-line__score">{info}</span>
              </div>

              {hint && <p className="dim" style={{ marginTop: 10, marginBottom: 0 }}>{hint}</p>}
            </div>

            <MoveList moves={moves} currentIndex={moves.length} onSelect={() => undefined} />

            <p className="dim">
              Ходы мышью: щёлкните фигуру и поле — или перетащите фигуру. Управление подсказками и
              откатом — на панели под доской.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
