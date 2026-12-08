import { Link } from 'react-router-dom'
import { contacts, payment } from '../config'
import { formatPrice } from '../lib/format'
import { useCart } from '../lib/cart'

export function CartPage() {
  const { lines, total, count, setQuantity, remove, clear } = useCart()

  if (lines.length === 0) {
    return (
      <>
        <div className="breadcrumbs">
          <Link to="/">Главная</Link> / Корзина
        </div>
        <div className="empty">
          <h1 style={{ fontSize: '1.8rem' }}>Корзина пуста</h1>
          <p>Загляните в каталог — там пять тренажёров и дополнений к ним.</p>
          <div className="row" style={{ justifyContent: 'center' }}>
            <Link className="btn btn--primary" to="/trainers">
              К тренажёрам
            </Link>
            <Link className="btn" to="/buy">
              Способы покупки
            </Link>
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      <div className="breadcrumbs">
        <Link to="/">Главная</Link> / Корзина
      </div>

      <h1>Корзина</h1>
      <p className="muted">
        {count} позиций. Оплата картой на сайте — или напишите автору, если удобнее перевести деньги
        напрямую.
      </p>

      <div className="board-layout">
        <div className="panel">
          {lines.map((line) => (
            <div className="cart-line" key={line.trainerId}>
              <div>
                <Link to={`/trainers/${line.slug}`}>{line.title}</Link>
                <div className="dim">{formatPrice(line.price)} за лицензию</div>
              </div>

              <div className="qty">
                <button
                  type="button"
                  onClick={() => setQuantity(line.trainerId, line.quantity - 1)}
                  aria-label="Меньше"
                >
                  −
                </button>
                <span>{line.quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity(line.trainerId, line.quantity + 1)}
                  aria-label="Больше"
                >
                  +
                </button>
              </div>

              <strong style={{ whiteSpace: 'nowrap' }}>{formatPrice(line.price * line.quantity)}</strong>

              <button className="btn btn--sm" type="button" onClick={() => remove(line.trainerId)}>
                Удалить
              </button>
            </div>
          ))}

          <div className="row row--between" style={{ marginTop: 20 }}>
            <button className="btn btn--sm" type="button" onClick={clear}>
              Очистить корзину
            </button>
            <div style={{ textAlign: 'right' }}>
              <div className="dim">Итого</div>
              <div className="price">{formatPrice(total)}</div>
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="panel">
            <h3 style={{ marginTop: 0 }}>Оформление</h3>
            <p className="muted" style={{ fontSize: '0.92rem' }}>
              {payment.mode === 'demo'
                ? 'Прототип работает в демонстрационном режиме: заказ сохранится, деньги не списываются.'
                : 'Оплата проходит на стороне платёжного сервиса. Данные карты вводятся на его странице.'}
            </p>
            <Link className="btn btn--primary btn--block" to="/checkout">
              Перейти к оформлению
            </Link>
            <a
              className="btn btn--block"
              style={{ marginTop: 10 }}
              href={`mailto:${contacts.email}?subject=${encodeURIComponent(
                'Заказ тренажёра',
              )}&body=${encodeURIComponent(
                `Здравствуйте! Хочу купить:\n${lines
                  .map((line) => `— ${line.title} × ${line.quantity} = ${line.price * line.quantity} ₽`)
                  .join('\n')}\n\nИтого: ${total} ₽`,
              )}`}
            >
              Отправить заказ письмом
            </a>
          </div>

          <div className="panel panel--tight">
            <h4 style={{ marginTop: 0 }}>Что дальше</h4>
            <ol className="muted" style={{ fontSize: '0.9rem', paddingLeft: 20, marginBottom: 0 }}>
              <li>Оформляете заказ и оплачиваете картой.</li>
              <li>На e-mail приходит ссылка на скачивание и лицензионный ключ.</li>
              <li>Устанавливаете программу — интернет для работы не нужен.</li>
            </ol>
          </div>
        </div>
      </div>
    </>
  )
}
