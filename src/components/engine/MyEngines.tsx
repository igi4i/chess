import { useState } from 'react'
import {
  BUILTIN_ENGINES,
  loadCustomEngines,
  registerEngineFile,
  saveCustomEngines,
  connectEngine,
} from '../../engine/registry'
import type { EngineDescriptor } from '../../engine/types'
import { UciEngine } from '../../engine/uciEngine'

interface MyEnginesProps {
  /** Сообщить родителю, что список движков изменился. */
  onChanged: () => void
  engines: EngineDescriptor[]
}

type Kind = 'url' | 'websocket' | 'file'

export function MyEngines({ onChanged, engines }: MyEnginesProps) {
  const [kind, setKind] = useState<Kind>('url')
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [strength, setStrength] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [probeResult, setProbeResult] = useState<string | null>(null)
  const [probeError, setProbeError] = useState<string | null>(null)

  const custom = engines.filter((engine) => engine.custom)

  const buildDescriptor = (): EngineDescriptor | null => {
    const trimmedName = name.trim() || (file ? file.name.replace(/\.[^.]+$/, '') : '')
    if (!trimmedName) return null
    if (kind === 'file') {
      if (!file) return null
      return {
        id: `custom-file-${Date.now().toString(36)}`,
        name: trimmedName,
        kind: 'file',
        strength: strength.trim() || 'подключён из файла',
        description: 'Движок, загруженный из файла. Доступен, пока открыта страница.',
        custom: true,
      }
    }
    const trimmedUrl = url.trim()
    if (!trimmedUrl) return null
    return {
      id: `custom-${kind}-${Date.now().toString(36)}`,
      name: trimmedName,
      kind: kind === 'url' ? 'url' : 'websocket',
      url: trimmedUrl,
      strength: strength.trim() || (kind === 'url' ? 'по ссылке' : 'по сети'),
      description:
        kind === 'url'
          ? 'Движок в WebAssembly, скачивается в браузер по указанной ссылке.'
          : 'Нативный движок на вашем компьютере, подключённый через UCI-мост по WebSocket.',
      custom: true,
    }
  }

  const test = async () => {
    const descriptor = buildDescriptor()
    if (!descriptor) {
      setProbeError('Заполните название и адрес (или выберите файл)')
      return
    }
    setBusy(true)
    setProbeError(null)
    setProbeResult(null)
    let engine: UciEngine | null = null
    try {
      if (descriptor.kind === 'file' && file) registerEngineFile(descriptor.id, file)
      engine = await connectEngine(descriptor)
      setProbeResult(`Движок ответил: ${engine.engineName}. Протокол UCI работает.`)
    } catch (error) {
      setProbeError(
        error instanceof Error
          ? `Не удалось подключиться: ${error.message}`
          : 'Не удалось подключиться к движку',
      )
    } finally {
      engine?.quit()
      setBusy(false)
    }
  }

  const save = () => {
    const descriptor = buildDescriptor()
    if (!descriptor) {
      setProbeError('Заполните название и адрес (или выберите файл)')
      return
    }
    if (descriptor.kind === 'file' && file) registerEngineFile(descriptor.id, file)
    if (descriptor.kind !== 'file') {
      saveCustomEngines([...loadCustomEngines(), descriptor])
    }
    setName('')
    setUrl('')
    setStrength('')
    setFile(null)
    setProbeResult(null)
    setProbeError(null)
    onChanged()
  }

  const remove = (id: string) => {
    saveCustomEngines(loadCustomEngines().filter((engine) => engine.id !== id))
    onChanged()
  }

  return (
    <div className="stack">
      <div className="panel">
        <h3 style={{ marginTop: 0 }}>Подключить свой движок</h3>
        <p className="muted">
          Подойдёт любой движок, который понимает протокол UCI. Три способа: ссылка на сборку
          WebAssembly, файл сборки (single-file) и нативный движок на вашем компьютере через
          WebSocket-мост.
        </p>

        <div className="switch" style={{ marginBottom: 16 }}>
          <button type="button" aria-pressed={kind === 'url'} onClick={() => setKind('url')}>
            По ссылке (WASM)
          </button>
          <button type="button" aria-pressed={kind === 'file'} onClick={() => setKind('file')}>
            Файлом
          </button>
          <button type="button" aria-pressed={kind === 'websocket'} onClick={() => setKind('websocket')}>
            По WebSocket
          </button>
        </div>

        <div className="grid grid--2">
          <div>
            <div className="field">
              <label htmlFor="engine-name">Название</label>
              <input
                id="engine-name"
                value={name}
                placeholder="Например: Мой Stockfish 17"
                onChange={(event) => setName(event.target.value)}
              />
            </div>

            {kind !== 'file' ? (
              <div className="field">
                <label htmlFor="engine-url">
                  {kind === 'url' ? 'Ссылка на файл движка (.js)' : 'Адрес WebSocket (ws:// или wss://)'}
                </label>
                <input
                  id="engine-url"
                  value={url}
                  placeholder={
                    kind === 'url'
                      ? 'https://cdn.jsdelivr.net/npm/stockfish@17.1.0/src/stockfish-nnue-16-single.js'
                      : 'ws://localhost:8765'
                  }
                  onChange={(event) => setUrl(event.target.value)}
                />
              </div>
            ) : (
              <div className="field">
                <label htmlFor="engine-file">Файл движка (single-file сборка .js)</label>
                <input
                  id="engine-file"
                  type="file"
                  accept=".js,.mjs,.wasm"
                  onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                />
                <span className="dim">
                  Файл не отправляется на сервер — он исполняется в вашем браузере.
                </span>
              </div>
            )}

            <div className="field">
              <label htmlFor="engine-strength">Подпись (сила, версия) — необязательно</label>
              <input
                id="engine-strength"
                value={strength}
                placeholder="например: ~3400 Эло"
                onChange={(event) => setStrength(event.target.value)}
              />
            </div>

            <div className="row">
              <button className="btn" type="button" onClick={() => void test()} disabled={busy}>
                {busy ? <span className="spinner" /> : 'Проверить подключение'}
              </button>
              <button className="btn btn--primary" type="button" onClick={save} disabled={busy}>
                Сохранить движок
              </button>
            </div>

            {probeResult && (
              <div className="alert alert--success" style={{ marginTop: 14 }}>
                {probeResult}
              </div>
            )}
            {probeError && (
              <div className="alert alert--danger" style={{ marginTop: 14 }}>
                {probeError}
              </div>
            )}
          </div>

          <div>
            <h4>Как подключить нативный движок</h4>
            <p className="muted" style={{ fontSize: '0.92rem' }}>
              Браузер не может запускать .exe напрямую. Поэтому в проекте есть мост: он запускает
              движок у вас на компьютере и отдаёт его по WebSocket.
            </p>
            <ol className="muted" style={{ fontSize: '0.92rem', paddingLeft: 20 }}>
              <li>
                Скачайте движок (например, Stockfish или lc0) — это обычный исполняемый файл.
              </li>
              <li>
                Запустите мост:
                <br />
                <code>npm run engine:bridge -- "C:\путь\stockfish.exe"</code>
              </li>
              <li>
                Выберите способ «По WebSocket» и укажите адрес <code>ws://localhost:8765</code>.
              </li>
            </ol>
            <p className="dim">
              Мост работает только на вашем компьютере и никуда не отправляет данные. Для сайта в
              интернете движки выдаются иначе — через серверный пул.
            </p>
          </div>
        </div>
      </div>

      <div className="panel">
        <h3 style={{ marginTop: 0 }}>Мои движки ({custom.length})</h3>
        {custom.length === 0 ? (
          <p className="muted">
            Пока пусто. Встроенные движки ниже доступны всегда — их не нужно добавлять.
          </p>
        ) : (
          <div className="grid grid--3">
            {custom.map((engine) => (
              <div className="card" key={engine.id}>
                <strong>{engine.name}</strong>
                <span className="dim">{engine.strength}</span>
                <span className="dim mono" style={{ wordBreak: 'break-all', fontSize: '0.78rem' }}>
                  {engine.url}
                </span>
                <button
                  className="btn btn--sm"
                  type="button"
                  style={{ marginTop: 10 }}
                  onClick={() => remove(engine.id)}
                >
                  Удалить
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="panel">
        <h3 style={{ marginTop: 0 }}>Встроенные движки</h3>
        <p className="muted">
          Пять уровней от новичка до мастера. Работают без интернета и без скачивания — это
          собственный перебор на JavaScript.
        </p>
        <div className="grid grid--3">
          {BUILTIN_ENGINES.map((engine) => (
            <div className="card" key={engine.id}>
              <strong>{engine.name}</strong>
              <span className="badge" style={{ alignSelf: 'flex-start', marginTop: 4 }}>
                {engine.strength}
              </span>
              <p className="card__text" style={{ marginTop: 8 }}>
                {engine.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
