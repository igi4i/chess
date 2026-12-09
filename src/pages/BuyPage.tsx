import { Link } from 'react-router-dom'
import { contacts, delivery, payment, shop, site } from '../config'
import { trainers } from '../data/trainers'
import { formatPrice } from '../lib/format'
import { useCart } from '../lib/cart'

const MODE_LABEL: Record<string, string> = {
  demo: 'Демонстрационный режим — деньги не списываются',
  yookassa: 'Приём платежей ЮKassa',
  stripe: 'Приём платежей Stripe',
}

export function BuyPage() {
  const { add } = useCart()

  return (
    <>
      <div className="breadcrumbs">
        <Link to="/">Главная</Link> / Купить
      </div>

      <div className="section__head">
        <div>
          <h1 style={{ marginBottom: 6 }}>Купить тренажёр</h1>
          <p className="section__subtitle">
            {shop.enabled
              ? 'Два способа: оформить заказ на сайте с оплатой картой или договориться напрямую с автором — кому как удобнее.'
              : 'Напишите автору: он ответит, поможет выбрать тренажёр и расскажет, как оплатить.'}
          </p>
        </div>
      </div>

      {shop.enabled && payment.mode === 'demo' && (
        <div className="alert alert--info">
          <strong>{MODE_LABEL.demo}.</strong> Прототип: заказ оформляется по-настоящему, а платёж
          эмулируется. Для приёма денег подключается ЮKassa или Stripe — режим задаётся переменной
          окружения <code>VITE_PAYMENT_MODE</code>.
        </div>
      )}

      <div className={shop.enabled ? 'grid grid--2' : 'grid'}>
        {shop.enabled && (
        <div className="panel">
          <span className="badge badge--accent">Способ 1</span>
          <h2 style={{ fontSize: '1.4rem', marginTop: 12 }}>Оплата картой на сайте</h2>
          <p className="muted">
            Выберите тренажёры, оформите заказ и оплатите картой. Ссылка на скачивание и лицензионный
            ключ приходят на e-mail автоматически, сразу после оплаты.
          </p>
          <ul className="checklist">
            <li>Оплата картой: Visa, Mastercard, МИР</li>
            <li>Чек и лицензия на e-mail</li>
            <li>Ссылка на скачивание приходит автоматически</li>
            <li>Возврат в течение {delivery.refundDays} дней, если программа не запустилась</li>
          </ul>
          <p className="dim">{delivery.text}</p>
        </div>
        )}

        <div className="panel">
          {shop.enabled && <span className="badge">Способ 2</span>}
          <h2 style={{ fontSize: '1.4rem', marginTop: 12 }}>Напрямую автору</h2>
          <p className="muted">
            Если удобнее оплатить переводом, задать вопрос до покупки или нужен счёт для организации —
            напишите. Отвечаем лично, поможем с установкой и настройкой.
          </p>
          <ul className="checklist">
            <li>Ответ на вопросы по тренажёрам</li>
            <li>Помощь с установкой и первым запуском</li>
            <li>Счёт для организаций и школ</li>
            <li>Оптовые условия для клубов и тренеров</li>
          </ul>
          <div className="stack">
            <a
              className="btn btn--primary btn--block"
              href={`mailto:${contacts.email}?subject=${encodeURIComponent(contacts.emailSubject)}`}
            >
              Написать на {contacts.email}
            </a>
            <a className="btn btn--block" href={contacts.telegramUrl} target="_blank" rel="noreferrer">
              Telegram {contacts.telegram}
            </a>
          </div>
        </div>
      </div>

      <section className="section" style={{ marginTop: 40 }}>
        <div className="section__head">
          <div>
            <h2 className="section__title">Что можно купить</h2>
            <p className="section__subtitle">
              {shop.enabled ? 'Добавьте нужное в корзину — или напишите автору' : 'Чтобы купить, напишите автору'}
            </p>
          </div>
          {shop.enabled && (
            <Link className="btn btn--sm" to="/cart">
              Перейти в корзину
            </Link>
          )}
        </div>

        <table className="table">
          <thead>
            <tr>
              <th>Тренажёр</th>
              <th>Что внутри</th>
              <th>Платформы</th>
              <th style={{ textAlign: 'right' }}>Цена</th>
              {shop.enabled && <th />}
            </tr>
          </thead>
          <tbody>
            {trainers.map((trainer) => (
              <tr key={trainer.id}>
                <td>
                  <Link to={`/trainers/${trainer.slug}`}>{trainer.title}</Link>
                  {trainer.isNew && (
                    <>
                      {' '}
                      <span className="badge badge--accent">новинка</span>
                    </>
                  )}
                  <div className="dim">{trainer.subtitle}</div>
                </td>
                <td className="dim">{trainer.features.length} возможностей</td>
                <td className="dim">{trainer.platforms.join(', ')}</td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  {formatPrice(trainer.price)}
                  {trainer.oldPrice && <span className="price--old">{formatPrice(trainer.oldPrice)}</span>}
                </td>
                {shop.enabled && (
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <button
                    className="btn btn--sm btn--primary"
                    type="button"
                    onClick={() =>
                      add({
                        trainerId: trainer.id,
                        slug: trainer.slug,
                        title: trainer.title,
                        price: trainer.price,
                      })
                    }
                  >
                    В корзину
                  </button>
                </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {shop.enabled && (
      <div className="note">
        Режим оплаты: <strong>{payment.mode}</strong>. Цена согласована с автором: 6 000 ₽ за
        тренажёр (для России); названия и состав уточняются перед публикацией. Все вопросы:{' '}
        <a href={`mailto:${contacts.email}`}>{contacts.email}</a>, Telegram {contacts.telegram}.{' '}
        {site.author}.
      </div>
      )}
    </>
  )
}
