import type { EngineDescriptor } from './types'
import { UciEngine } from './uciEngine'
import { WebSocketTransport, WorkerTransport } from './transports'
import type { EngineTransport } from './types'

/**
 * Встроенные движки. Уровни подобраны так, чтобы закрыть всю лестницу
 * от «первый разряд» до «уверенный кандидат в мастера», как в тренажёре
 * «Эдэон-Дебюты» (там разряд соперника задаёт число намеренных ошибок).
 */
export const BUILTIN_ENGINES: EngineDescriptor[] = [
  {
    id: 'builtin-novice',
    name: 'Новичок',
    kind: 'builtin',
    strength: '~600 Эло',
    author: 'встроенный',
    description:
      'Смотрит на два хода вперёд и часто ошибается намеренно. Подходит для первых партий и разыгрывания дебюта без спешки.',
    options: { Depth: 1, Blunder: 35, Random: 60 },
  },
  {
    id: 'builtin-amateur',
    name: 'Любитель',
    kind: 'builtin',
    strength: '~1000 Эло',
    author: 'встроенный',
    description: 'Ловит подставленные фигуры, но не наказывает за тонкие ошибки. Хороший спарринг для 3–2 разряда.',
    options: { Depth: 2, Blunder: 22, Random: 45 },
  },
  {
    id: 'builtin-club',
    name: 'Клубный игрок',
    kind: 'builtin',
    strength: '~1400 Эло',
    author: 'встроенный',
    description: 'Считает материал и простые тактические удары. Ошибается редко, но предсказуемо.',
    options: { Depth: 2, Blunder: 10, Random: 25 },
  },
  {
    id: 'builtin-candidate',
    name: 'Кандидат в мастера',
    kind: 'builtin',
    strength: '~1800 Эло',
    author: 'встроенный',
    description: 'Полноценный перебор на 3 полухода с сортировкой ходов. Самая сильная из встроенных программ.',
    options: { Depth: 3, Blunder: 4, Random: 12 },
  },
  {
    id: 'builtin-master',
    name: 'Мастер (без ошибок)',
    kind: 'builtin',
    strength: '~2000 Эло',
    author: 'встроенный',
    description: 'Играет в полную силу встроенного перебора: 3 полухода, ошибок почти нет. Для проверки дебютных идей на прочность.',
    options: { Depth: 3, Blunder: 0, Random: 0 },
  },
]

/**
 * Движки, которые можно подключить по ссылке. Ссылки ведут на открытые
 * сборки Stockfish в WebAssembly. Их можно заменить на свои.
 */
export const REMOTE_ENGINES: EngineDescriptor[] = [
  {
    id: 'sf17-lite',
    name: 'Stockfish 17 Lite (WASM)',
    kind: 'url',
    url: 'https://cdn.jsdelivr.net/npm/stockfish@17.1.0/src/stockfish-nnue-16-single.js',
    strength: 'гроссмейстер',
    author: 'Stockfish / nmrugg (GPL-3.0)',
    description:
      'Полноценный Stockfish, собранный в WebAssembly. Скачивается в браузер один раз. Лицензия GPL-3.0 — при использовании на сайте укажите авторов.',
    options: { UCI_LimitStrength: true, 'UCI_Elo': 2600 },
  },
  {
    id: 'sf16-lite',
    name: 'Stockfish 16 (WASM, облегчённый)',
    kind: 'url',
    url: 'https://cdn.jsdelivr.net/npm/stockfish@16.0.0/src/stockfish-nnue-16-single.js',
    strength: 'гроссмейстер',
    author: 'Stockfish / nmrugg (GPL-3.0)',
    description: 'Предыдущая версия — полезно, если нужен конкретный движок для тестирования дебютов.',
    options: { UCI_LimitStrength: true, 'UCI_Elo': 2400 },
  },
]

const CUSTOM_ENGINES_KEY = 'chess-trainer-custom-engines-v1'

/**
 * Файлы движков, выбранные пользователем, живут только в памяти:
 * браузер не даёт доступ к файлу после перезагрузки страницы.
 * Движки по ссылке и по WebSocket сохраняются в localStorage.
 */
const engineFiles = new Map<string, File>()

export function registerEngineFile(id: string, file: File): void {
  engineFiles.set(id, file)
}

export function getEngineFile(id: string): File | undefined {
  return engineFiles.get(id)
}

export function loadCustomEngines(): EngineDescriptor[] {
  try {
    const raw = localStorage.getItem(CUSTOM_ENGINES_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as EngineDescriptor[]
    // kind === 'file' не сохраняем: после перезагрузки файла уже нет.
    return Array.isArray(parsed) ? parsed.filter((item) => item.kind === 'url' || item.kind === 'websocket') : []
  } catch {
    return []
  }
}

export function saveCustomEngines(engines: EngineDescriptor[]): void {
  try {
    localStorage.setItem(CUSTOM_ENGINES_KEY, JSON.stringify(engines))
  } catch {
    /* приватный режим */
  }
}

export function getAllEngines(): EngineDescriptor[] {
  return [...BUILTIN_ENGINES, ...REMOTE_ENGINES, ...loadCustomEngines()]
}

export function findEngine(id: string): EngineDescriptor | undefined {
  return getAllEngines().find((engine) => engine.id === id)
}

/**
 * Подключение движка: создаём транспорт нужного типа и делаем рукопожатие UCI.
 * Возвращаем готовый к работе UciEngine.
 */
export async function connectEngine(descriptor: EngineDescriptor): Promise<UciEngine> {
  let transport: EngineTransport

  switch (descriptor.kind) {
    case 'builtin': {
      const worker = new Worker(new URL('./builtin.worker.ts', import.meta.url), { type: 'module' })
      transport = new WorkerTransport(worker)
      break
    }
    case 'url': {
      if (!descriptor.url) throw new Error('У движка не указан адрес')
      const source = await fetchEngineSource(descriptor.url)
      transport = WorkerTransport.fromSource(source, descriptor.id)
      break
    }
    case 'websocket': {
      if (!descriptor.url) throw new Error('У движка не указан адрес WebSocket')
      transport = new WebSocketTransport(descriptor.url)
      break
    }
    case 'file': {
      const file = engineFiles.get(descriptor.id)
      if (!file) {
        throw new Error(
          'Файл движка нужно выбрать заново: браузер не хранит доступ к файлам между сессиями',
        )
      }
      return connectEngineFromFile(descriptor, file)
    }
    default:
      throw new Error('Неизвестный тип движка')
  }

  const engine = new UciEngine(transport)
  await engine.handshake()
  if (descriptor.options) await engine.setOptions(descriptor.options)
  return engine
}

/** Загрузка исходника движка с CORS-разрешённого адреса. */
export async function fetchEngineSource(url: string): Promise<string> {
  const response = await fetch(url, { mode: 'cors' })
  if (!response.ok) {
    throw new Error(`Не удалось скачать движок (${response.status}). Проверьте ссылку и доступность файла.`)
  }
  return response.text()
}

/** Подключение своего файла движка (single-file сборка Stockfish и подобные). */
export async function connectEngineFromFile(descriptor: EngineDescriptor, file: File): Promise<UciEngine> {
  const source = await file.text()
  const transport = WorkerTransport.fromSource(source, descriptor.id)
  const engine = new UciEngine(transport)
  await engine.handshake()
  if (descriptor.options) await engine.setOptions(descriptor.options)
  return engine
}
