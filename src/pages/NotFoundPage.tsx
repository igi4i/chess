import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <>
      <div className="breadcrumbs">
        <Link to="/">Главная</Link> / Страница не найдена
      </div>
      <div className="empty">
        <h1 style={{ fontSize: '2rem' }}>Такой страницы нет</h1>
        <p>Возможно, ссылка устарела или в адресе опечатка.</p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <Link className="btn btn--primary" to="/">
            На главную
          </Link>
          <Link className="btn" to="/trainers">
            К тренажёрам
          </Link>
        </div>
      </div>
    </>
  )
}
