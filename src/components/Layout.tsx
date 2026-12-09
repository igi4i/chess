import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { contacts, shop, site } from '../config'
import { useCart, useCartSync } from '../lib/cart'

const NAV = [
  { to: '/', label: 'Главная', end: true },
  { to: '/trainers', label: 'Тренажёры' },
  { to: '/world-championship', label: 'Матчи на первенство мира' },
  { to: '/engine-play', label: 'Игра движков' },
  { to: '/buy', label: 'Купить' },
  { to: '/contacts', label: 'Контакты' },
]

export function Layout() {
  const { count } = useCart()
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()

  useCartSync()

  // Закрываем мобильное меню при переходе и прокручиваем наверх.
  useEffect(() => {
    setMenuOpen(false)
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [location.pathname])

  return (
    <div className="app">
      <header className="site-header">
        <div className="container site-header__inner">
          <Link className="logo" to="/">
            <span className="logo__mark" aria-hidden="true">
              ♞
            </span>
            <span>
              {site.title}
              <span className="logo__sub">дебюты · комбинации · позиции</span>
            </span>
          </Link>

          <button
            className="burger"
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-label="Меню"
          >
            ☰
          </button>

          <nav className={`nav ${menuOpen ? 'nav--open' : ''}`} aria-label="Основное меню">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `nav__link ${isActive ? 'nav__link--active' : ''}`}
              >
                {item.label}
              </NavLink>
            ))}
            {shop.enabled && (
              <NavLink
                to="/cart"
                className={({ isActive }) => `nav__link nav__cart ${isActive ? 'nav__link--active' : ''}`}
              >
                🛒 Корзина
                {count > 0 && <span className="nav__badge">{count}</span>}
              </NavLink>
            )}
          </nav>
        </div>
      </header>

      <main className="main">
        <div className="container">
          <Outlet />
        </div>
      </main>

      <footer className="site-footer">
        <div className="container site-footer__grid">
          <div>
            <h4>{site.title}</h4>
            <p style={{ marginTop: 0 }}>
              {site.tagline}
              <br />
              Автор: {site.author}
            </p>
            <p className="dim">© {new Date().getFullYear()} Все права защищены</p>
          </div>
          <div>
            <h4>Разделы</h4>
            <ul>
              <li>
                <Link to="/trainers">Каталог тренажёров</Link>
              </li>
              <li>
                <Link to="/world-championship">Матчи на первенство мира</Link>
              </li>
              <li>
                <Link to="/engine-play">Игра движков</Link>
              </li>
              <li>
                <Link to="/buy">Купить</Link>
              </li>
            </ul>
          </div>
          <div>
            <h4>Связь</h4>
            <ul>
              <li>
                <a href={`mailto:${contacts.email}`}>{contacts.email}</a>
              </li>
              <li>
                <a href={contacts.telegramUrl} target="_blank" rel="noreferrer">
                  Telegram {contacts.telegram}
                </a>
              </li>
              {contacts.channel && (
                <li>
                  <a href={contacts.channel} target="_blank" rel="noreferrer">
                    Канал с новостями
                  </a>
                </li>
              )}
              {contacts.chat && (
                <li>
                  <a href={contacts.chat} target="_blank" rel="noreferrer">
                    Группа для обсуждений
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>
      </footer>
    </div>
  )
}
