import { useEffect, useState } from 'react'
import { screenUrl } from '../lib/assets'

interface ScreenshotGalleryProps {
  screenshots: string[]
  /** Подпись под галереей. */
  caption?: string
}

/**
 * Галерея скриншотов интерфейса: большое изображение + лента миниатюр.
 * Клик по большому открывает просмотр во весь экран.
 */
export function ScreenshotGallery({ screenshots, caption }: ScreenshotGalleryProps) {
  const [active, setActive] = useState(0)
  const [zoomed, setZoomed] = useState(false)
  const [failed, setFailed] = useState<Set<string>>(new Set())

  const available = screenshots.filter((name) => !failed.has(name))
  const current = available[Math.min(active, Math.max(0, available.length - 1))]

  // Закрытие по Esc — привычное поведение просмотрщика.
  useEffect(() => {
    if (!zoomed) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setZoomed(false)
      if (event.key === 'ArrowRight') setActive((value) => (value + 1) % Math.max(1, available.length))
      if (event.key === 'ArrowLeft') {
        setActive((value) => (value - 1 + available.length) % Math.max(1, available.length))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [available.length, zoomed])

  if (screenshots.length === 0) {
    return <div className="empty">Скриншоты появятся здесь после обновления каталога.</div>
  }

  if (!current) {
    return <div className="empty">Не удалось загрузить изображения.</div>
  }

  return (
    <div className="gallery">
      <button
        type="button"
        className="gallery__main"
        onClick={() => setZoomed(true)}
        aria-label="Увеличить скриншот"
      >
        <img
          src={screenUrl(current)}
          alt="Скриншот интерфейса тренажёра"
          onError={() =>
            setFailed((previous) => {
              const next = new Set(previous)
              next.add(current)
              return next
            })
          }
        />
      </button>

      {available.length > 1 && (
        <div className="gallery__thumbs">
          {available.map((name, index) => (
            <button
              key={name}
              type="button"
              className={`gallery__thumb ${index === active ? 'gallery__thumb--active' : ''}`}
              onClick={() => setActive(index)}
              aria-label={`Скриншот ${index + 1}`}
            >
              <img src={screenUrl(name)} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}

      {caption && (
        <p className="dim" style={{ margin: 0 }}>
          {caption}
        </p>
      )}

      {zoomed && (
        <div
          className="lightbox"
          onClick={() => setZoomed(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Просмотр скриншота"
        >
          <button type="button" className="lightbox__close" aria-label="Закрыть">
            ✕
          </button>
          <img src={screenUrl(current)} alt="Скриншот интерфейса тренажёра" />
          <div className="lightbox__caption">
            {caption ? `${caption} · ` : ''}Нажмите, чтобы закрыть (или Esc)
          </div>
        </div>
      )}
    </div>
  )
}
