import { Link } from 'react-router-dom'
import { contacts, site } from '../config'

export function ContactsPage() {
  return (
    <>
      <div className="breadcrumbs">
        <Link to="/">Главная</Link> / Контакты
      </div>

      <div className="section__head">
        <div>
          <h1 style={{ marginBottom: 6 }}>Контакты и покупка напрямую</h1>
          <p className="section__subtitle">
            Отвечаю лично по каждому вопросу: помогу выбрать тренажёр, подскажу по установке, выставлю
            счёт для организации.
          </p>
        </div>
      </div>

      <div className="grid grid--2">
        <div className="panel">
          <h2 style={{ fontSize: '1.3rem' }}>Написать напрямую</h2>

          <div className="field">
            <label>E-mail</label>
            <div className="row">
              <a className="btn" href={`mailto:${contacts.email}?subject=${encodeURIComponent(contacts.emailSubject)}`}>
                {contacts.email}
              </a>
              <span className="dim">Самый надёжный способ — отвечаю на все письма</span>
            </div>
          </div>

          <div className="field">
            <label>Telegram</label>
            <div className="row">
              <a className="btn" href={contacts.telegramUrl} target="_blank" rel="noreferrer">
                {contacts.telegram}
              </a>
              <span className="dim">Для быстрых вопросов и пересылки файлов</span>
            </div>
          </div>

          <div className="note">
            Если пишете о проблеме с программой, укажите версию тренажёра и версию Windows — так
            получится помочь быстрее.
          </div>
        </div>

        <div className="panel">
          <h2 style={{ fontSize: '1.3rem' }}>Как купить</h2>

          <div className="stack">
            <div>
              <h4 style={{ marginBottom: 4 }}>1. Автоматически на сайте</h4>
              <p className="muted" style={{ fontSize: '0.92rem' }}>
                Добавьте тренажёры в корзину и оплатите картой. Ссылка и лицензионный ключ приходят
                автоматически.
              </p>
              <Link className="btn btn--primary btn--sm" to="/buy">
                Перейти к покупке
              </Link>
            </div>

            <hr />

            <div>
              <h4 style={{ marginBottom: 4 }}>2. Напрямую автору</h4>
              <p className="muted" style={{ fontSize: '0.92rem' }}>
                Напишите на e-mail или в Telegram — договоримся о способе оплаты: карта, перевод,
                счёт для организации. Оптовые условия для клубов, школ и тренеров.
              </p>
              <a
                className="btn btn--sm"
                href={`mailto:${contacts.email}?subject=${encodeURIComponent('Заказ тренажёра')}`}
              >
                Написать письмо
              </a>
            </div>
          </div>
        </div>
      </div>

      <section className="section">
        <h2>Сообщество в Telegram</h2>
        <div className="grid grid--2">
          <div className="panel">
            <h3 style={{ marginTop: 0 }}>Канал с новостями</h3>
            {contacts.channel ? (
              <>
                <p className="muted">
                  Обновления тренажёров, видеоразборы и партии матчей на первенство мира. Пишем
                  редко и по делу — 1–2 раза в неделю.
                </p>
                <a
                  className="btn btn--primary"
                  href={contacts.channel}
                  target="_blank"
                  rel="noreferrer"
                >
                  Подписаться на канал
                </a>
              </>
            ) : (
              <>
                <p className="muted">
                  Пока новости и анонсы выходят в личном Telegram автора — там же можно задать
                  вопрос по тренажёрам.
                </p>
                <a
                  className="btn btn--primary"
                  href={contacts.telegramUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Telegram {contacts.telegram}
                </a>
              </>
            )}
          </div>

          <div className="panel">
            <h3 style={{ marginTop: 0 }}>Группа для обсуждений</h3>
            {contacts.chat ? (
              <>
                <p className="muted">
                  Вопросы по установке, разбор своих партий, обмен опытом. Отвечаю лично, помогаю
                  разобраться.
                </p>
                <a className="btn" href={contacts.chat} target="_blank" rel="noreferrer">
                  Открыть группу
                </a>
              </>
            ) : (
              <>
                <p className="muted">
                  Место для разбора партий и вопросов готовится. А пока — напишите напрямую: разберу
                  вашу партию и подскажу, с чего продолжить.
                </p>
                <a
                  className="btn"
                  href={`mailto:${contacts.email}?subject=${encodeURIComponent('Вопрос по тренажёру')}`}
                >
                  Написать на e-mail
                </a>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="section">
        <h2>Частые вопросы</h2>
        <div className="grid grid--2">
          <div>
            <h4>Программа требует интернет?</h4>
            <p className="muted">
              Нет. Движок и все базы находятся на вашем компьютере. Интернет нужен только для
              голосового модуля, если им пользоваться.
            </p>

            <h4>Можно учиться нескольким людям на одном компьютере?</h4>
            <p className="muted">
              Да. Разряды, рейтинг и результаты хранятся отдельно для каждого игрока — нужно только
              добавить своё имя.
            </p>

            <h4>Что если не получится установить?</h4>
            <p className="muted">
              Напишите — разберёмся вместе. Если программа не запустится, вернём деньги.
            </p>
          </div>

          <div>
            <h4>Подходит ли для детей?</h4>
            <p className="muted">
              Да: есть уровни от юношеских разрядов, режим с подсказками и задания, которые объясняют
              идею хода простыми словами.
            </p>

            <h4>На каких языках интерфейс?</h4>
            <p className="muted">
              Девять языков: русский, английский, украинский, белорусский, польский, нидерландский,
              литовский, латышский, португальский. Вместе с языком меняются задания и база книг.
            </p>

            <h4>Можно попробовать до покупки?</h4>
            <p className="muted">
              Да, на этом сайте работают демонстрационные разделы: посмотрите видео, посмотрите партии
              матчей на первенство мира и сыграйте с движком — почувствуйте интерфейс.
            </p>
          </div>
        </div>
      </section>

      <p className="dim">
        {site.author} · {site.title}. Открытые страницы тренажёров:{' '}
        <a href="https://edeon.ru/article/chess/" target="_blank" rel="noreferrer">
          edeon.ru
        </a>
        .
      </p>
    </>
  )
}
