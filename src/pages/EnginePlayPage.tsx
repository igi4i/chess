import { useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BUILTIN_ENGINES, loadCustomEngines, REMOTE_ENGINES } from '../engine/registry'
import type { EngineDescriptor } from '../engine/types'
import { PlayVsEngine } from '../components/engine/PlayVsEngine'
import { EngineVsEngine } from '../components/engine/EngineVsEngine'
import { MyEngines } from '../components/engine/MyEngines'

type Tab = 'play' | 'match' | 'mine'

const TABS: Array<{ id: Tab; label: string; hint: string }> = [
  { id: 'play', label: 'Я против движка', hint: 'Выбрать движок и играть самому' },
  { id: 'match', label: 'Движок против движка', hint: 'Устроить матч двух программ' },
  { id: 'mine', label: 'Мои движки', hint: 'Подключить свой движок' },
]

export function EnginePlayPage() {
  const [tab, setTab] = useState<Tab>('play')
  const [customVersion, setCustomVersion] = useState(0)

  // Список движков: встроенные + по ссылке + сохранённые пользователем.
  const engines = useMemo<EngineDescriptor[]>(
    () => [...BUILTIN_ENGINES, ...REMOTE_ENGINES, ...loadCustomEngines()],
    // customVersion меняется, когда пользователь добавил или удалил движок
    [customVersion],
  )

  const refresh = useCallback(() => setCustomVersion((value) => value + 1), [])

  return (
    <>
      <div className="breadcrumbs">
        <Link to="/">Главная</Link> / Игра движков
      </div>

      <div className="section__head">
        <div>
          <h1 style={{ marginBottom: 6 }}>Игра движков</h1>
          <p className="section__subtitle">
            Играйте против выбранного движка или устройте матч двух программ. Можно подключить свой
            движок: файлом в браузере или по WebSocket — тогда в игру пойдут lc0, Komodo, Stockfish и
            любые другие программы с протоколом UCI.
          </p>
        </div>
      </div>

      <div className="switch" style={{ marginBottom: 20 }}>
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={tab === item.id}
            onClick={() => setTab(item.id)}
            title={item.hint}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'play' && <PlayVsEngine engines={engines} onAddEngine={() => setTab('mine')} />}
      {tab === 'match' && <EngineVsEngine engines={engines} onAddEngine={() => setTab('mine')} />}
      {tab === 'mine' && <MyEngines engines={engines} onChanged={refresh} />}

      <div className="panel" style={{ marginTop: 28 }}>
        <h3 style={{ marginTop: 0 }}>Как это устроено</h3>
        <div className="grid grid--3">
          <div>
            <h4>Встроенные движки</h4>
            <p className="muted" style={{ fontSize: '0.92rem', marginBottom: 0 }}>
              Пять уровней на JavaScript: от «Новичка» до «Мастера без ошибок». Считают на вашем
              процессоре в фоновом потоке, интернет не нужен.
            </p>
          </div>
          <div>
            <h4>Stockfish по ссылке</h4>
            <p className="muted" style={{ fontSize: '0.92rem', marginBottom: 0 }}>
              Настоящий Stockfish, собранный в WebAssembly. Скачивается в браузер при первом запуске
              (около 40 МБ) и дальше работает локально. Лицензия GPL-3.0.
            </p>
          </div>
          <div>
            <h4>Свои движки</h4>
            <p className="muted" style={{ fontSize: '0.92rem', marginBottom: 0 }}>
              Любая программа с протоколом UCI. Для нативных движков в проекте есть локальный мост:{' '}
              <code>npm run engine:bridge -- "путь\к\движку.exe"</code>.
            </p>
          </div>
        </div>
      </div>
    </>
  )
}
