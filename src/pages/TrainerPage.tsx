import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { contacts, delivery, shop, site } from '../config'
import { getTrainer } from '../data/trainers'
import { formatDate, formatPrice } from '../lib/format'
import { useCart } from '../lib/cart'
import { VideoEmbed } from '../components/VideoEmbed'
import { ScreenshotGallery } from '../components/ScreenshotGallery'
import { NotFoundPage } from './NotFoundPage'

export function TrainerPage() {
  const { slug = '' } = useParams()
  const trainer = getTrainer(slug)
  const { add } = useCart()
  const [added, setAdded] = useState(false)
  const [showBuyPanel, setShowBuyPanel] = useState(false)

  if (!trainer) return <NotFoundPage />

  const purchaseLine = {
    trainerId: trainer.id,
    slug: trainer.slug,
    title: trainer.title,
    price: trainer.price,
  }

  const letter = `Здравствуйте! Хочу купить тренажёр «${trainer.title}» (${formatPrice(trainer.price)}).`

  return (
    <>
      <div className="breadcrumbs">
        <Link to="/">Главная</Link> / <Link to="/trainers">Тренажёры</Link> / {trainer.title}
      </div>

      <div className="section__head">
        <div>
          <div className="tags" style={{ marginBottom: 10 }}>
            {trainer.isNew && <span className="badge badge--accent">Новинка</span>}
            <span className="badge">{trainer.year}</span>
            {trainer.engine && <span className="badge">Движок {trainer.engine}</span>}
          </div>
          <h1 style={{ marginBottom: 6 }}>{trainer.title}</h1>
          <p className="section__subtitle">{trainer.subtitle}</p>
          <p className="dim" style={{ marginTop: 8 }}>
            Вышел {formatDate(trainer.releasedAt)} · Платформы: {trainer.platforms.join(', ')}
          </p>
        </div>

        <div className="panel" style={{ minWidth: 300 }}>
          <div className="price">
            {formatPrice(trainer.price)}
            {trainer.oldPrice && <span className="price--old">{formatPrice(trainer.oldPrice)}</span>}
          </div>
          <p className="dim" style={{ marginTop: 6 }}>
            Бессрочная лицензия. Обновления версии — бесплатно.
          </p>
          <div className="stack" style={{ marginTop: 14 }}>
            {shop.enabled && (
              <button
                type="button"
                className="btn btn--primary btn--block"
                onClick={() => {
                  add(purchaseLine)
                  setAdded(true)
                  setShowBuyPanel(true)
                }}
              >
                Купить сейчас
              </button>
            )}
            <a
              className={shop.enabled ? 'btn btn--block' : 'btn btn--primary btn--block'}
              href={`mailto:${contacts.email}?subject=${encodeURIComponent(
                `${contacts.emailSubject}: ${trainer.title}`,
              )}&body=${encodeURIComponent(letter)}`}
            >
              Написать автору
            </a>
            <a className="btn btn--block btn--ghost" href={contacts.telegramUrl} target="_blank" rel="noreferrer">
              Telegram {contacts.telegram}
            </a>
          </div>
          {added && (
            <div className="alert alert--success" style={{ marginTop: 14, marginBottom: 0 }}>
              Добавлено в корзину. <Link to="/cart">Оформить заказ →</Link>
            </div>
          )}
        </div>
      </div>

      <section className="section">
        <div className="board-layout">
          <ScreenshotGallery
            screenshots={trainer.screenshots}
            caption={`Интерфейс «${trainer.title}»`}
          />

          <div>
            {trainer.description.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}

            <h3>Языки интерфейса</h3>
            <div className="tags">
              {trainer.languages.map((language) => (
                <span className="badge" key={language}>
                  {language}
                </span>
              ))}
            </div>

            <h3 style={{ marginTop: 24 }}>Как это передаётся</h3>
            <p className="muted" style={{ marginBottom: 4 }}>
              {delivery.text}
            </p>
            <p className="dim">Возврат в течение {delivery.refundDays} дней, если программа не запустилась.</p>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="board-layout">
          <VideoEmbed
            videos={trainer.videos}
            title="Видео о тренажёре"
            poster={trainer.screenshots[0]}
            posterAlt={
              trainer.videos.length > 0
                ? 'Нажмите на обложку, чтобы посмотреть видеообзор'
                : undefined
            }
          />

          <div className="panel">
            <h3 style={{ marginTop: 0 }}>Коротко о содержании</h3>
            <ul className="checklist">
              {trainer.features.slice(0, 5).map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
            <Link className="btn btn--sm" to="/buy">
              Способы покупки
            </Link>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="grid grid--3">
          <div className="panel">
            <h3>Возможности</h3>
            <ul className="checklist">
              {trainer.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
          </div>

          <div className="panel">
            <h3>Что входит</h3>
            <ul className="checklist">
              {trainer.contents.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          <div className="panel">
            <h3>Системные требования</h3>
            <ul className="checklist">
              {trainer.requirements.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {showBuyPanel && (
        <section className="section">
          <div className="panel">
            <h3 style={{ marginTop: 0 }}>Оформление заказа</h3>
            <p className="muted">
              Заказ уже в корзине. Можно оформить его на сайте — оплата картой, — либо передать заявку
              автору, если удобнее оплатить переводом.
            </p>
            <div className="row">
              <Link className="btn btn--primary" to="/cart">
                Оформить в корзине
              </Link>
              <a
                className="btn"
                href={`mailto:${contacts.email}?subject=${encodeURIComponent(
                  `${contacts.emailSubject}: ${trainer.title}`,
                )}&body=${encodeURIComponent(letter)}`}
              >
                Заявка письмом
              </a>
            </div>
            <p className="dim" style={{ marginTop: 12 }}>
              {site.author} · {contacts.email} · Telegram {contacts.telegram}
            </p>
          </div>
        </section>
      )}
    </>
  )
}
