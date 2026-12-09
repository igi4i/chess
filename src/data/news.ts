/**
 * Новости сайта. Демонстрационное наполнение по открытым публикациям
 * edeon.ru — заказчик подтверждает даты и формулировки.
 *
 * При миграции: заменяется лентой новостей из CMS, поля NewsItem остаются.
 */
export interface NewsItem {
  id: string
  date: string
  title: string
  text: string
  /** Куда ведёт подробнее: на страницу тренажёра или на внешний ресурс. */
  trainerSlug?: string
  externalUrl?: string
  kind: 'release' | 'update' | 'sale' | 'video' | 'tournament'
  isNew?: boolean
}

export const news: NewsItem[] = [
  {
    id: 'debuts-2026',
    date: '2026-09-04',
    title: 'Вышел «Эдэон-Дебюты 2026» с движком Stockfish 19',
    text:
      'Опубликована новая версия тренажёра по всем дебютам. Внутри — обновлённый движок, тесты на разряд, игра против Stockfish и супербаза из 155 книг. Видеообзоры вышли на русском, английском и польском языках.',
    trainerSlug: 'edeon-debuty-2026',
    kind: 'release',
    isNew: true,
  },
  {
    id: 'kombi-2026',
    date: '2026-05-28',
    title: 'Новый тренажёр комбинационной игры по шахматам',
    text:
      'Вышел умный тренажёр позиций: тактические темы, график баллов, озвучивание комментариев и анализ собственных партий с отчётом о качестве ходов.',
    trainerSlug: 'edeon-kombi-2026',
    kind: 'release',
    isNew: true,
  },
  {
    id: 'video-review',
    date: '2026-02-10',
    title: 'Видеообзор всех тренажёров Эдэон',
    text:
      'Большой обзор всех программ линейки: кому подходит каждая, с чего начать и как совмещать тренажёры в занятиях.',
    kind: 'video',
  },
  {
    id: 'positions-update',
    date: '2025-11-12',
    title: 'Обновление «Эдэон-Позиции»',
    text: 'Добавлены задания на выбор плана и сравнение классической оценки с оценкой движка.',
    trainerSlug: 'edeon-pozicii',
    kind: 'update',
  },
  {
    id: 'new-year-sale',
    date: '2025-12-20',
    title: 'Новогодние скидки на все продукты',
    text: 'Праздничная акция на весь каталог: тренажёры, базы и дополнения.',
    kind: 'sale',
  },
]

export const latestNews = [...news].sort((a, b) => b.date.localeCompare(a.date))
