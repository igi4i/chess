import type { BestMove, EngineInfo, EngineOptionValue, SearchLimits } from './types'
import type { EngineTransport } from './types'

export interface UciEngineOptions {
  /** Сколько ждать ответа на uci/isready. */
  handshakeTimeoutMs?: number
}

interface PendingWaiter {
  predicate: (line: string) => boolean
  resolve: (line: string) => void
  reject: (error: Error) => void
  timer: number
}

/**
 * Клиент UCI. Один и тот же код работает и с Web Worker, и с WebSocket —
 * разница только в транспорте.
 *
 * Поддерживаем минимум: uci/isready/ucinewgame/position/go/stop/setoption/quit.
 */
export class UciEngine {
  private readonly transport: EngineTransport
  private readonly options: Required<UciEngineOptions>
  private readonly waiters: PendingWaiter[] = []
  private readonly disposeLine: () => void
  private readonly disposeError: () => void
  private lastInfo: EngineInfo = {}
  private infoHandlers = new Set<(info: EngineInfo) => void>()
  private name = 'Движок'
  private ready = false
  private stopped = false

  constructor(transport: EngineTransport, options: UciEngineOptions = {}) {
    this.transport = transport
    this.options = { handshakeTimeoutMs: options.handshakeTimeoutMs ?? 15000 }
    this.disposeLine = transport.onLine((line) => this.handleLine(line))
    this.disposeError = transport.onError((error) => this.handleError(error))
  }

  get engineName(): string {
    return this.name
  }

  get isReady(): boolean {
    return this.ready
  }

  get lastSearchInfo(): EngineInfo {
    return this.lastInfo
  }

  onInfo(handler: (info: EngineInfo) => void): () => void {
    this.infoHandlers.add(handler)
    return () => this.infoHandlers.delete(handler)
  }

  /** Рукопожатие UCI. Возвращает имя движка. */
  async handshake(): Promise<string> {
    const gotId = this.waitFor((line) => line.startsWith('id name'), 5000)
      .then((line) => line.replace('id name', '').trim())
      .catch(() => '')
    this.transport.send('uci')
    await this.waitFor((line) => line === 'uciok', this.options.handshakeTimeoutMs)
    const id = await gotId
    if (id) this.name = id
    await this.checkReady()
    this.ready = true
    return this.name
  }

  async checkReady(): Promise<void> {
    this.transport.send('isready')
    await this.waitFor((line) => line === 'readyok', this.options.handshakeTimeoutMs)
  }

  async setOptions(options: Record<string, EngineOptionValue>): Promise<void> {
    for (const [name, value] of Object.entries(options)) {
      const rendered = typeof value === 'boolean' ? (value ? 'true' : 'false') : String(value)
      this.transport.send(`setoption name ${name} value ${rendered}`)
    }
    await this.checkReady()
  }

  newGame(): void {
    this.transport.send('ucinewgame')
    this.lastInfo = {}
  }

  /**
   * Поиск лучшего хода.
   * onInfo вызывается по мере поступления информации о поиске (для панели анализа).
   */
  async search(fen: string, moves: string[], limits: SearchLimits): Promise<BestMove> {
    this.lastInfo = {}
    const position = moves.length > 0 ? `position fen ${fen} moves ${moves.join(' ')}` : `position fen ${fen}`
    this.transport.send(position)

    const parts: string[] = []
    if (limits.depth) parts.push(`depth ${limits.depth}`)
    if (limits.movetimeMs) parts.push(`movetime ${limits.movetimeMs}`)
    if (limits.nodes) parts.push(`nodes ${limits.nodes}`)
    if (limits.wtime !== undefined) parts.push(`wtime ${limits.wtime}`)
    if (limits.btime !== undefined) parts.push(`btime ${limits.btime}`)
    if (limits.winc !== undefined) parts.push(`winc ${limits.winc}`)
    if (limits.binc !== undefined) parts.push(`binc ${limits.binc}`)
    if (parts.length === 0) parts.push('movetime 1000')

    const bestmoveLine = this.waitFor(
      (line) => line.startsWith('bestmove'),
      // Запас времени: поиск по movetime + 10 c на «подумать».
      (limits.movetimeMs ?? limits.depth ? 60000 : 30000) + (limits.movetimeMs ?? 0),
    )
    this.transport.send(`go ${parts.join(' ')}`)
    const line = await bestmoveLine
    const tokens = line.split(/\s+/)
    return {
      bestmove: tokens[1] && tokens[1] !== '(none)' ? tokens[1] : null,
      ponder: tokens[3] && tokens[3] !== '(none)' ? tokens[3] : null,
    }
  }

  stop(): void {
    this.transport.send('stop')
  }

  quit(): void {
    if (this.stopped) return
    this.stopped = true
    try {
      this.transport.send('quit')
    } catch {
      /* движок мог уже умереть */
    }
    this.disposeLine()
    this.disposeError()
    for (const waiter of this.waiters.splice(0)) {
      clearTimeout(waiter.timer)
      waiter.reject(new Error('Движок остановлен'))
    }
    this.transport.terminate()
  }

  private handleLine(line: string) {
    if (line.startsWith('info ')) {
      const info = parseInfo(line)
      this.lastInfo = { ...this.lastInfo, ...info }
      for (const handler of this.infoHandlers) handler(this.lastInfo)
    }
    for (let index = this.waiters.length - 1; index >= 0; index -= 1) {
      const waiter = this.waiters[index]
      if (waiter && waiter.predicate(line)) {
        this.waiters.splice(index, 1)
        clearTimeout(waiter.timer)
        waiter.resolve(line)
      }
    }
  }

  private handleError(error: Error) {
    for (const waiter of this.waiters.splice(0)) {
      clearTimeout(waiter.timer)
      waiter.reject(error)
    }
  }

  private waitFor(predicate: (line: string) => boolean, timeoutMs: number): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        const index = this.waiters.findIndex((item) => item.timer === timer)
        if (index >= 0) this.waiters.splice(index, 1)
        reject(new Error('Движок не ответил вовремя'))
      }, timeoutMs)
      this.waiters.push({ predicate, resolve, reject, timer })
    })
  }
}

/** Разбор строки `info depth 12 score cp 34 nodes 1000 pv e2e4 e7e5`. */
export function parseInfo(line: string): EngineInfo {
  const tokens = line.trim().split(/\s+/)
  const info: EngineInfo = {}
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index]
    switch (token) {
      case 'depth':
        info.depth = Number(tokens[index + 1])
        break
      case 'nodes':
        info.nodes = Number(tokens[index + 1])
        break
      case 'nps':
        info.nps = Number(tokens[index + 1])
        break
      case 'time':
        info.timeMs = Number(tokens[index + 1])
        break
      case 'score': {
        const kind = tokens[index + 1]
        const value = Number(tokens[index + 2])
        if (kind === 'cp') info.scoreCp = value
        if (kind === 'mate') info.scoreMate = value
        break
      }
      case 'pv':
        info.pv = tokens.slice(index + 1)
        index = tokens.length
        break
      default:
        break
    }
  }
  return info
}

/** Человекочитаемая оценка: +1.24, мат в 3, 0.00 */
export function formatScore(info: EngineInfo): string {
  if (info.scoreMate !== undefined) {
    return info.scoreMate > 0 ? `мат в ${info.scoreMate}` : `мат в ${Math.abs(info.scoreMate)}`
  }
  if (info.scoreCp === undefined) return '—'
  const pawns = info.scoreCp / 100
  const sign = pawns > 0 ? '+' : ''
  return `${sign}${pawns.toFixed(2)}`
}
