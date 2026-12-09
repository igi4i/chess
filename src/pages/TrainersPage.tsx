import { Link } from 'react-router-dom'
import { trainers } from '../data/trainers'
import { formatDate, formatPrice } from '../lib/format'
import { screenUrl } from '../lib/assets'
import { useCart } from '../lib/cart'
import { shop } from '../config'
import { useState } from 'react'

export function TrainersPage() {
  const { add } = useCart()
  const [added, setAdded] = useState<string | null>(null)

  return (
    <>
      <div className="breadcrumbs">
        <Link to="/">Главная</Link> / Тренажёры
      </div>

      <div className="section__head">
        <div>
          <h1 style={{ marginBottom: 6 }}>Каталог тренажёров</h1>
          <p className="section__subtitle">
            {trainers.length} программы: дебюты, комбинации, позиционная игра и базы. К каждому тренажёру —
            видео, описание и состав поставки.
          </p>
        </div>
      </div>

      {added && (
        <div className="alert alert--success">
          «{added}» добавлен в корзину. <Link to="/cart">Перейти в корзину →</Link>
        </div>
      )}

      <div className="grid grid--2">
        {trainers.map((trainer) => {
          const cover = trainer.screenshots[0]
          return (
            <article className="card" key={trainer.id} style={{ padding: 0, overflow: 'hidden' }}>
              {cover ? (
                // Обложка — скриншот интерфейса. Своя картинка вместо превью
                // YouTube: ytimg в России часто не загружается.
                <div className="trainer-thumb">
                  <img src={screenUrl(cover)} alt={`Интерфейс: ${trainer.title}`} loading="lazy" />
                  {trainer.videos.length > 0 && (
                    <span className="trainer-thumb__badge">▶ видеообзор</span>
                  )}
                </div>
              ) : (
                <div
                  style={{
                    aspectRatio: '16 / 9',
                    display: 'grid',
                    placeItems: 'center',
                    background: 'var(--bg)',
                    color: 'var(--text-dim)',
                    fontSize: '0.9rem',
                  }}
                >
                  Изображения скоро появятся
                </div>
              )}

              <div style={{ padding: 20, display: 'flex', flexDirection: 'column', flex: 1 }}>
                <div className="tags" style={{ marginBottom: 8 }}>
                  {trainer.isNew && <span className="badge badge--accent">Новинка</span>}
                  <span className="badge">{trainer.year}</span>
                  {trainer.engine && <span className="badge">{trainer.engine}</span>}
                </div>

                <h2 className="card__title" style={{ fontSize: '1.25rem' }}>
                  {trainer.title}
                </h2>
                <p className="dim" style={{ marginTop: 0 }}>
                  {trainer.subtitle}
                </p>
                <p className="card__text">{trainer.summary}</p>

                <div className="card__meta">
                  <span>Вышел {formatDate(trainer.releasedAt)}</span>
                  <span>{trainer.videos.length} видео</span>
                  <span>{trainer.languages.length} языков</span>
                </div>

                <div className="row row--between" style={{ marginTop: 16 }}>
                  <span className="price">{formatPrice(trainer.price)}</span>
                  <div className="row">
                    <Link className="btn btn--sm" to={`/trainers/${trainer.slug}`}>
                      Подробнее
                    </Link>
                    {shop.enabled ? (
                      <button
                        type="button"
                        className="btn btn--primary btn--sm"
                        onClick={() => {
                          add({
                            trainerId: trainer.id,
                            slug: trainer.slug,
                            title: trainer.title,
                            price: trainer.price,
                          })
                          setAdded(trainer.title)
                        }}
                      >
                        В корзину
                      </button>
                    ) : (
                      <Link className="btn btn--primary btn--sm" to="/buy">
                        Купить
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            </article>
          )
        })}
      </div>
    </>
  )
}
