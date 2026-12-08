import type { EngineTransport, TransportKind } from './types'

type LineHandler = (line: string) => void
type ErrorHandler = (error: Error) => void

/**
 * Транспорт поверх Web Worker: встроенные движки и Stockfish-совместимые
 * сборки (single-file .js), запущенные из строки исходника.
 */
export class WorkerTransport implements EngineTransport {
  readonly kind: TransportKind = 'worker'

  private readonly lineHandlers = new Set<LineHandler>()
  private readonly errorHandlers = new Set<ErrorHandler>()
  private readonly blobUrl: string | null
  private readonly worker: Worker

  constructor(worker: Worker, blobUrl: string | null = null) {
    this.worker = worker
    this.blobUrl = blobUrl
    this.worker.addEventListener('message', (event: MessageEvent) => {
      const data = event.data
      const text = typeof data === 'string' ? data : String(data ?? '')
      for (const line of text.split(/\r?\n/)) {
        const trimmed = line.trim()
        if (trimmed) this.emit(trimmed)
      }
    })
    this.worker.addEventListener('error', (event: ErrorEvent) => {
      this.emitError(new Error(event.message || 'Ошибка в Web Worker движка'))
    })
  }

  static fromUrl(url: string, asModule = false): WorkerTransport {
    const worker = asModule
      ? new Worker(new URL(url, window.location.href), { type: 'module' })
      : new Worker(new URL(url, window.location.href))
    return new WorkerTransport(worker)
  }

  /** Запуск движка из исходного текста (например, скачанного по ссылке). */
  static fromSource(source: string, className = 'engine'): WorkerTransport {
    const blob = new Blob([source], { type: 'text/javascript' })
    const blobUrl = URL.createObjectURL(blob)
    const worker = new Worker(blobUrl)
    void className
    return new WorkerTransport(worker, blobUrl)
  }

  send(command: string): void {
    this.worker.postMessage(command)
  }

  onLine(handler: LineHandler): () => void {
    this.lineHandlers.add(handler)
    return () => this.lineHandlers.delete(handler)
  }

  onError(handler: ErrorHandler): () => void {
    this.errorHandlers.add(handler)
    return () => this.errorHandlers.delete(handler)
  }

  terminate(): void {
    this.worker.terminate()
    if (this.blobUrl) URL.revokeObjectURL(this.blobUrl)
  }

  private emit(line: string) {
    for (const handler of this.lineHandlers) handler(line)
  }

  private emitError(error: Error) {
    for (const handler of this.errorHandlers) handler(error)
  }
}

/**
 * Транспорт поверх WebSocket: позволяет подключить настоящий нативный движок
 * (lc0, Stockfish, Komodo, свой) через UCI-мост. Протокол — UCI, строки
 * разделяются переводом строки. Готовый мост лежит в tools/uci-bridge.mjs.
 */
export class WebSocketTransport implements EngineTransport {
  readonly kind: TransportKind = 'websocket'

  private readonly lineHandlers = new Set<LineHandler>()
  private readonly errorHandlers = new Set<ErrorHandler>()
  private readonly buffer: string[] = []
  private socket: WebSocket

  constructor(url: string) {
    this.socket = new WebSocket(url)
    this.socket.addEventListener('message', (event: MessageEvent) => {
      const text = typeof event.data === 'string' ? event.data : String(event.data ?? '')
      for (const line of text.split(/\r?\n/)) {
        const trimmed = line.trim()
        if (trimmed) this.emit(trimmed)
      }
    })
    this.socket.addEventListener('error', () => {
      this.emitError(new Error(`Не удалось подключиться к движку по адресу ${url}`))
    })
    this.socket.addEventListener('close', () => {
      this.emitError(new Error('Соединение с движком закрыто'))
    })
  }

  /** Ждём открытия сокета, чтобы не потерять первые команды. */
  private ready(): Promise<void> {
    if (this.socket.readyState === WebSocket.OPEN) return Promise.resolve()
    return new Promise((resolve, reject) => {
      const onOpen = () => {
        cleanup()
        resolve()
      }
      const onError = () => {
        cleanup()
        reject(new Error('WebSocket не открылся'))
      }
      const cleanup = () => {
        this.socket.removeEventListener('open', onOpen)
        this.socket.removeEventListener('error', onError)
      }
      this.socket.addEventListener('open', onOpen)
      this.socket.addEventListener('error', onError)
    })
  }

  send(command: string): void {
    this.buffer.push(command)
    void this.flush()
  }

  private flushing = false

  private async flush(): Promise<void> {
    if (this.flushing) return
    this.flushing = true
    try {
      await this.ready()
      while (this.buffer.length > 0) {
        const command = this.buffer.shift()
        if (command !== undefined) this.socket.send(`${command}\n`)
      }
    } catch (error) {
      this.emitError(error instanceof Error ? error : new Error(String(error)))
    } finally {
      this.flushing = false
    }
  }

  onLine(handler: LineHandler): () => void {
    this.lineHandlers.add(handler)
    return () => this.lineHandlers.delete(handler)
  }

  onError(handler: ErrorHandler): () => void {
    this.errorHandlers.add(handler)
    return () => this.errorHandlers.delete(handler)
  }

  terminate(): void {
    try {
      this.socket.close()
    } catch {
      /* уже закрыт */
    }
  }

  private emit(line: string) {
    for (const handler of this.lineHandlers) handler(line)
  }

  private emitError(error: Error) {
    for (const handler of this.errorHandlers) handler(error)
  }
}
