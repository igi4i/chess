import { useEffect, useState } from 'react'
import type { TrainerVideo } from '../data/trainers'

interface VideoEmbedProps {
  videos: TrainerVideo[]
  /** Заголовок над плеером. */
  title?: string
  /** Показывать подпись под плеером. */
  showCaption?: boolean
}

/**
 * Встроенное видео: пользователь смотрит ролик прямо на сайте, не уходя на YouTube.
 *
 * Плеер подключается по клику — до этого показывается постер с кнопкой.
 * Так страница не тянет тяжёлый iframe YouTube при загрузке (это заметно
 * и по скорости, и по приватности: до клика запросов к YouTube нет).
 *
 * Если ролик лежит на внешнем хостинге, который нельзя встроить
 * (например, Google Drive), показываем заметную ссылку.
 */
export function VideoEmbed({ videos, title, showCaption = true }: VideoEmbedProps) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [playing, setPlaying] = useState(false)

  const active = videos[activeIndex]

  // При переключении языка возвращаем постер.
  useEffect(() => {
    setPlaying(false)
  }, [activeIndex])

  if (videos.length === 0) {
    return (
      <div className="empty">
        Видео для этого тренажёра пока не опубликовано. Мы добавим его сразу после записи.
      </div>
    )
  }

  if (!active) return null

  return (
    <div>
      {title && <h3>{title}</h3>}

      {videos.length > 1 && (
        <div className="video-tabs">
          {videos.map((video, index) => (
            <button
              key={`${video.lang}-${index}`}
              type="button"
              className={`btn btn--sm ${index === activeIndex ? 'btn--primary' : ''}`}
              onClick={() => setActiveIndex(index)}
              aria-pressed={index === activeIndex}
            >
              {video.langLabel}
            </button>
          ))}
        </div>
      )}

      {active.youtubeId ? (
        playing ? (
          <div className="video">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${active.youtubeId}?rel=0&autoplay=1`}
              title={active.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : (
          <button
            type="button"
            className="video video--poster"
            onClick={() => setPlaying(true)}
            aria-label={`Смотреть видео: ${active.title}`}
            style={{
              backgroundImage: `url("https://i.ytimg.com/vi/${active.youtubeId}/hqdefault.jpg")`,
            }}
          >
            <span className="video__overlay">
              <span className="video__play" aria-hidden="true">
                ▶
              </span>
              <span className="video__hint">Смотреть видео</span>
            </span>
          </button>
        )
      ) : (
        <div className="panel">
          <p style={{ marginTop: 0 }}>
            <strong>{active.title}</strong>
          </p>
          <p className="muted" style={{ fontSize: '0.92rem' }}>
            Этот ролик размещён на внешнем видеохостинге и не встраивается в страницу.
          </p>
          <a className="btn btn--primary" href={active.externalUrl} target="_blank" rel="noreferrer">
            Смотреть видео ↗
          </a>
        </div>
      )}

      {showCaption && (
        <p className="dim" style={{ marginTop: 10 }}>
          {active.title}
        </p>
      )}
    </div>
  )
}
