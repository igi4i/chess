import { Link } from 'react-router-dom'
import { contacts, site } from '../config'
import { latestNews } from '../data/news'
import { getNewTrainers, trainers } from '../data/trainers'
import { formatDate, formatPrice } from '../lib/format'
import { useWorldChampionship, localizeName } from '../data/worldChampionship'
import { VideoEmbed } from '../components/VideoEmbed'
import { screenUrl } from '../lib/assets'

/** Подборка скриншотов для главной: показываем продукт, а не только текст. */
const heroShots = [
  { file: 'debuts-main.jpg', alt: 'Доска и запись партии в тренажёре дебютов' },
  { file: 'debuts-base.jpg', alt: 'База партий: статистика ходов' },
  { file: 'analysis.jpg', alt: 'Анализ позиции движком' },
  { file: 'results-table.jpg', alt: 'Таблица результатов и точности' },
  { file: 'protocol.jpg', alt: 'Протокол партий из книг' },
  { file: 'positions-topics.jpg', alt: 'Наборы позиций по темам' },
]

export function HomePage() {
  const newTrainers = getNewTrainers()
  const { data: wch } = useWorldChampionship()
  const lastMatch = wch?.matches[0]
  const newest = [...trainers].sort((a, b) => b.releasedAt.localeCompare(a.releasedAt))[0]

  return (
    <>
      <section className="hero">
        <div>
          <span className="hero__eyebrow">Новые тренажёры 2026</span>
          <h1>
            Шахматный тренажёр, который объясняет, <em>почему</em> так играют
          </h1>
          <p className="hero__lead">
            Дебюты, комбинации и позиционная игра — от первых партий до нормы мастера. Внутри: разбор позиций
            с подсказками, тесты на разряд, база из 206 284 партий, 155 книг с комментариями и движок
            Stockfish 19.
          </p>
          <div className="hero__actions">
            <Link className="btn btn--primary" to="/trainers">
              Смотреть тренажёры
            </Link>
            <Link className="btn" to="/engine-play">
              Сыграть с движком
            </Link>
            <Link className="btn btn--ghost" to="/world-championship">
              Матчи на первенство мира
            </Link>
          </div>
          <p className="dim" style={{ marginTop: 18 }}>
            Программа работает без интернета. Интерфейс — на 9 языках, комментарии можно слушать.
          </p>
        </div>

        {newest && (
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <VideoEmbed
              videos={newest.videos}
              showCaption={false}
              poster={newest.screenshots[0]}
            />
            <div style={{ padding: 20 }}>
              <span className="badge badge--accent">Новинка {newest.year}</span>
              <h3 style={{ marginTop: 10 }}>{newest.title}</h3>
              <p className="card__text">{newest.subtitle}</p>
              <div className="row row--between">
                <span className="price">{formatPrice(newest.price)}</span>
                <Link className="btn btn--primary btn--sm" to={`/trainers/${newest.slug}`}>
                  Подробнее
                </Link>
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="section">
        <div className="section__head">
          <div>
            <h2 className="section__title">Как выглядят тренажёры</h2>
            <p className="section__subtitle">
              Скриншоты интерфейса: доска и разбор позиций, тесты на разряд, базы партий и отчёты о
              качестве ходов
            </p>
          </div>
          <Link className="btn btn--sm" to="/trainers">
            Все тренажёры
          </Link>
        </div>

        <div className="shots">
          {heroShots.map((shot) => (
            <figure className="shot" key={shot.file}>
              <img src={screenUrl(shot.file)} alt={shot.alt} loading="lazy" />
              <figcaption>{shot.alt}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <div>
            <h2 className="section__title">Новые тренажёры</h2>
            <p className="section__subtitle">
              Что вышло в этом сезоне и чем отличается от предыдущих версий
            </p>
          </div>
          <Link className="btn btn--sm" to="/trainers">
            Весь каталог
          </Link>
        </div>

        <div className="grid grid--3">
          {newTrainers.map((trainer) => (
            <Link className="card card--link" key={trainer.id} to={`/trainers/${trainer.slug}`}>
              <span className="badge badge--accent" style={{ alignSelf: 'flex-start' }}>
                Вышел {formatDate(trainer.releasedAt)}
              </span>
              <h3 className="card__title" style={{ marginTop: 10 }}>
                {trainer.title}
              </h3>
              <p className="card__text">{trainer.summary}</p>
              <div className="card__meta">
                <span>{trainer.platforms.join(' · ')}</span>
                {trainer.engine && <span>Движок {trainer.engine}</span>}
              </div>
              <div className="row row--between" style={{ marginTop: 14 }}>
                <span className="price" style={{ fontSize: '1.2rem' }}>
                  {formatPrice(trainer.price)}
                </span>
                <span className="btn btn--sm">Открыть →</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <div>
            <h2 className="section__title">Новости</h2>
            <p className="section__subtitle">Обновления программ, акции и видеозаписи разборов</p>
          </div>
        </div>

        <div className="grid grid--2">
          {latestNews.slice(0, 4).map((item) => (
            <article className="card" key={item.id}>
              <div className="card__meta" style={{ marginTop: 0 }}>
                <span>{formatDate(item.date)}</span>
                <span className="badge">
                  {item.kind === 'release'
                    ? 'Новинка'
                    : item.kind === 'update'
                      ? 'Обновление'
                      : item.kind === 'sale'
                        ? 'Акция'
                        : item.kind === 'video'
                          ? 'Видео'
                          : 'Турнир'}
                </span>
              </div>
              <h3 className="card__title" style={{ marginTop: 8 }}>
                {item.title}
              </h3>
              <p className="card__text">{item.text}</p>
              {item.trainerSlug && (
                <Link className="btn btn--sm" to={`/trainers/${item.trainerSlug}`}>
                  О тренажёре
                </Link>
              )}
              {item.externalUrl && (
                <a className="btn btn--sm" href={item.externalUrl} target="_blank" rel="noreferrer">
                  Открыть ↗
                </a>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="grid grid--2">
          <div className="panel">
            <h2 style={{ fontSize: '1.4rem' }}>Матчи на первенство мира</h2>
            <p className="muted">
              Свежий матч и вся история титула: партии с доской, записью ходов и возможностью пройти
              любую партию ход за ходом. Начинаем с последнего матча и идём вглубь.
            </p>
            {lastMatch ? (
              <div className="note">
                <strong>{lastMatch.title}</strong>
                <br />
                {localizeName(lastMatch.players[0])} — {localizeName(lastMatch.players[1])}, счёт{' '}
                {lastMatch.score}. {lastMatch.site ?? ''}
                {!lastMatch.complete && ' Матч ещё идёт — партии добавляются по мере игры.'}
              </div>
            ) : (
              <div className="note">Данные матчей подгружаются.</div>
            )}
            <Link className="btn btn--primary" to="/world-championship">
              Открыть матчи
            </Link>
          </div>

          <div className="panel">
            <h2 style={{ fontSize: '1.4rem' }}>Игра движков</h2>
            <p className="muted">
              Выберите движок и играйте против него — или устройте матч между двумя движками. Можно
              подключить свой движок: файлом в браузере или по ссылке на UCI-мост.
            </p>
            <ul className="checklist">
              <li>Пять встроенных уровней — от новичка до мастера</li>
              <li>Stockfish в браузере подключается одной кнопкой</li>
              <li>Матч движок против движка с часами и протоколом партий</li>
              <li>Свои движки: WASM-файл или UCI по WebSocket</li>
            </ul>
            <Link className="btn btn--primary" to="/engine-play">
              Перейти к движкам
            </Link>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="panel row row--between">
          <div>
            <h3 style={{ marginBottom: 4 }}>Купить тренажёр</h3>
            <p className="muted" style={{ margin: 0 }}>
              Оплата картой на сайте или покупка напрямую у автора — как удобнее.
            </p>
          </div>
          <div className="row">
            <Link className="btn btn--primary" to="/buy">
              Перейти к покупке
            </Link>
            <a
              className="btn"
              href={contacts.channel || contacts.telegramUrl}
              target="_blank"
              rel="noreferrer"
            >
              {contacts.channel ? 'Наш канал в Telegram' : `Telegram ${contacts.telegram}`}
            </a>
            <a className="btn" href={`mailto:${contacts.email}?subject=${encodeURIComponent(site.title)}`}>
              Написать на e-mail
            </a>
          </div>
        </div>
      </section>
    </>
  )
}
