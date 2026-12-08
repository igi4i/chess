/**
 * Общие типы слоя движков.
 *
 * Слой намеренно не зависит от React: те же классы можно переиспользовать
 * в Electron/Tauri-обёртке или на сервере при миграции.
 */

/** Один ход в терминах UCI: e2e4, e7e8q */
export type UciMove = string

export interface EngineInfo {
  depth?: number
  /** Оценка в сантипешках со стороны белых (как в UCI). */
  scoreCp?: number
  scoreMate?: number
  nodes?: number
  nps?: number
  timeMs?: number
  pv?: UciMove[]
}

export interface SearchLimits {
  depth?: number
  movetimeMs?: number
  nodes?: number
  /** Контроль времени в миллисекундах + добавка, если ходит по часам. */
  wtime?: number
  btime?: number
  winc?: number
  binc?: number
}

export type EngineOptionValue = string | number | boolean

export interface EngineDescriptor {
  id: string
  name: string
  /** Откуда движок берётся. */
  kind: 'builtin' | 'url' | 'file' | 'websocket'
  /** Для kind: 'url' | 'websocket' — адрес ресурса. */
  url?: string
  description?: string
  /** Ориентировочная сила, чтобы показать пользователю. */
  strength?: string
  author?: string
  /** Настройки по умолчанию, применяются через setoption. */
  options?: Record<string, EngineOptionValue>
  /** Движок добавлен пользователем, а не встроен. */
  custom?: boolean
}

export type TransportKind = 'worker' | 'websocket'

/** Транспорт доставляет строки UCI в обе стороны. */
export interface EngineTransport {
  readonly kind: TransportKind
  send(command: string): void
  /** Подписка на строки от движка. Возвращает функцию отписки. */
  onLine(handler: (line: string) => void): () => void
  /** Сообщение о фатальной ошибке транспорта. */
  onError(handler: (error: Error) => void): () => void
  terminate(): void
}

export interface BestMove {
  bestmove: UciMove | null
  ponder: UciMove | null
}
