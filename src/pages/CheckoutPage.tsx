import { useState } from 'react'
import { Link } from 'react-router-dom'
import { contacts, delivery, payment } from '../config'
import { formatPrice } from '../lib/format'
import { useCart } from '../lib/cart'
import { getProvider, type OrderResult } from '../lib/payment'

export function CheckoutPage() {
  const { lines, total, clear } = useCart()
  const [draft, setDraft] = useState({
    customerName: '',
    email: '',
    telegram: '',
    comment: '',
  })
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<OrderResult | null>(null)

  const provider = getProvider()

  if (lines.length === 0 && !result) {
    return (
      <>
        <div className="breadcrumbs">
          <Link to="/">Главная</Link> / <Link to="/cart">Корзина</Link> / Оформление
        </div>
        <div className="empty">
          <h1 style={{ fontSize: '1.8rem' }}>Нечего оформлять</h1>
          <p>Корзина пуста — сначала выберите тренажёр в каталоге.</p>
          <Link className="btn btn--primary" to="/trainers">
            К тренажёрам
          </Link>
        </div>
      </>
    )
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setResult(null)
    try {
      const order = await provider.createPayment({ lines, total, draft })
      setResult(order)
      if (order.ok) {
        clear()
        if (order.paymentUrl) {
          window.location.href = order.paymentUrl
        }
      }
    } finally {
      setBusy(false)
    }
  }

  if (result) {
    return (
      <>
        <div className="breadcrumbs">
          <Link to="/">Главная</Link> / Оформление заказа
        </div>

        <div className={`alert ${result.ok ? 'alert--success' : 'alert--danger'}`}>
          <h2 style={{ marginTop: 0, fontSize: '1.4rem' }}>
            {result.ok ? 'Заказ оформлен' : 'Не удалось оформить заказ'}
          </h2>
          <p style={{ marginBottom: 0 }}>{result.message}</p>
        </div>

        <div className="panel">
          <h3 style={{ marginTop: 0 }}>Что дальше</h3>
          <ol className="muted" style={{ paddingLeft: 20 }}>
            <li>
              Номер заказа: <code>{result.orderId}</code> — сохраните его для переписки.
            </li>
            <li>Лицензионный ключ и ссылка на скачивание придут на указанный e-mail.</li>
            <li>{delivery.text}</li>
          </ol>

          {result.mode === 'demo' && (
            <div className="note">
              Это прототип: реального списания не было. Для боевого приёма платежей подключите
              ЮKassa или Stripe — в проекте для этого уже есть точка интеграции{' '}
              <code>{payment.checkoutEndpoint}</code>.
            </div>
          )}

          <div className="row">
            <Link className="btn btn--primary" to="/trainers">
              Вернуться в каталог
            </Link>
            <a className="btn" href={`mailto:${contacts.email}`}>
              Написать автору
            </a>
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      <div className="breadcrumbs">
        <Link to="/">Главная</Link> / <Link to="/cart">Корзина</Link> / Оформление
      </div>

      <h1>Оформление заказа</h1>
      <p className="muted">
        Способ оплаты: <strong>{provider.title}</strong>
        {provider.mode === 'demo' && ' — деньги не списываются, это прототип'}.
      </p>

      <div className="board-layout">
        <form className="panel" onSubmit={(event) => void submit(event)}>
          <h3 style={{ marginTop: 0 }}>Данные для получения тренажёра</h3>

          <div className="field">
            <label htmlFor="customer-name">Имя и фамилия *</label>
            <input
              id="customer-name"
              required
              value={draft.customerName}
              onChange={(event) => setDraft({ ...draft, customerName: event.target.value })}
              placeholder="Как к вам обращаться"
            />
          </div>

          <div className="field">
            <label htmlFor="customer-email">E-mail для чека и ссылки *</label>
            <input
              id="customer-email"
              type="email"
              required
              value={draft.email}
              onChange={(event) => setDraft({ ...draft, email: event.target.value })}
              placeholder="name@example.com"
            />
            <span className="dim">
              На этот адрес придёт ссылка на скачивание и лицензионный ключ.
            </span>
          </div>

          <div className="field">
            <label htmlFor="customer-telegram">Telegram для связи — необязательно</label>
            <input
              id="customer-telegram"
              value={draft.telegram}
              onChange={(event) => setDraft({ ...draft, telegram: event.target.value })}
              placeholder="@username"
            />
          </div>

          <div className="field">
            <label htmlFor="customer-comment">Комментарий — необязательно</label>
            <textarea
              id="customer-comment"
              rows={3}
              value={draft.comment}
              onChange={(event) => setDraft({ ...draft, comment: event.target.value })}
              placeholder="Например: нужен счёт для школы"
            />
          </div>

          <button className="btn btn--primary btn--block" type="submit" disabled={busy}>
            {busy ? (
              <>
                <span className="spinner" /> Оформляем…
              </>
            ) : (
              `Оплатить ${formatPrice(total)}`
            )}
          </button>

          <p className="dim" style={{ marginTop: 12, marginBottom: 0 }}>
            Нажимая кнопку, вы соглашаетесь на обработку данных для оформления заказа. Данные карты
            сайт не получает — их принимает платёжный сервис.
          </p>
        </form>

        <div className="stack">
          <div className="panel">
            <h3 style={{ marginTop: 0 }}>Ваш заказ</h3>
            {lines.map((line) => (
              <div className="row row--between" key={line.trainerId} style={{ marginBottom: 8 }}>
                <span>
                  {line.title} × {line.quantity}
                </span>
                <strong>{formatPrice(line.price * line.quantity)}</strong>
              </div>
            ))}
            <hr />
            <div className="row row--between">
              <span>Итого</span>
              <span className="price">{formatPrice(total)}</span>
            </div>
            <Link className="btn btn--sm" style={{ marginTop: 12 }} to="/cart">
              Изменить корзину
            </Link>
          </div>

          <div className="panel panel--tight">
            <h4 style={{ marginTop: 0 }}>Нужен счёт или другой способ?</h4>
            <p className="muted" style={{ fontSize: '0.9rem' }}>
              Напишите автору — выставим счёт для организации, примем перевод или подскажем, какой
              тренажёр подойдёт под вашу задачу.
            </p>
            <a className="btn btn--sm btn--block" href={`mailto:${contacts.email}`}>
              {contacts.email}
            </a>
            <a
              className="btn btn--sm btn--block"
              style={{ marginTop: 8 }}
              href={contacts.telegramUrl}
              target="_blank"
              rel="noreferrer"
            >
              Telegram {contacts.telegram}
            </a>
          </div>
        </div>
      </div>
    </>
  )
}
