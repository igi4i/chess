import type { EngineDescriptor } from '../../engine/types'

interface EnginePickerProps {
  engines: EngineDescriptor[]
  value: string
  onChange: (id: string) => void
  label: string
  /** Кнопка «подключить свой движок» рядом со списком. */
  onAdd?: () => void
}

/** Список движков карточками: встроенные, по ссылке и свои. */
export function EnginePicker({ engines, value, onChange, label, onAdd }: EnginePickerProps) {
  const builtin = engines.filter((engine) => engine.kind === 'builtin')
  const external = engines.filter((engine) => engine.kind !== 'builtin')

  return (
    <div className="stack">
      <div className="row row--between">
        <strong>{label}</strong>
        {onAdd && (
          <button className="btn btn--sm" type="button" onClick={onAdd}>
            + Свой движок
          </button>
        )}
      </div>

      <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
        <legend className="dim" style={{ marginBottom: 8 }}>
          Встроенные — работают сразу, ничего скачивать не нужно
        </legend>
        <div className="grid grid--4">
          {builtin.map((engine) => (
            <EngineCard
              key={engine.id}
              engine={engine}
              selected={value === engine.id}
              onSelect={() => onChange(engine.id)}
            />
          ))}
        </div>
      </fieldset>

      {external.length > 0 && (
        <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
          <legend className="dim" style={{ marginBottom: 8 }}>
            Подключаемые — скачиваются в браузер или идут по сети
          </legend>
          <div className="grid grid--4">
            {external.map((engine) => (
              <EngineCard
                key={engine.id}
                engine={engine}
                selected={value === engine.id}
                onSelect={() => onChange(engine.id)}
              />
            ))}
          </div>
        </fieldset>
      )}
    </div>
  )
}

function EngineCard({
  engine,
  selected,
  onSelect,
}: {
  engine: EngineDescriptor
  selected: boolean
  onSelect: () => void
}) {
  const kindLabel =
    engine.kind === 'builtin'
      ? 'встроенный'
      : engine.kind === 'url'
        ? 'по ссылке'
        : engine.kind === 'file'
          ? 'файл'
          : 'WebSocket'

  return (
    <button
      type="button"
      className={`engine-card ${selected ? 'engine-card--selected' : ''}`}
      onClick={onSelect}
      aria-pressed={selected}
      style={{ textAlign: 'left', font: 'inherit' }}
    >
      <strong style={{ color: 'var(--text)' }}>{engine.name}</strong>
      <span className="dim">{engine.strength ?? kindLabel}</span>
      {engine.author && <span className="dim">автор: {engine.author}</span>}
      {engine.custom && <span className="badge badge--info">мой</span>}
    </button>
  )
}
