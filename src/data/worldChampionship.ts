/**
 * Матчи на первенство мира: типы, справки и ленивая загрузка данных.
 *
 * Сами данные (≈50 матчей, ≈1000 партий, 1886–2026) лежат в
 * world-championship.json и собираются скриптом `npm run fetch:wch`.
 * Файл подгружается отдельным чанком только когда пользователь открывает
 * раздел матчей — главная страница и каталог остаются лёгкими.
 */
import { useEffect, useState } from 'react'

export interface WchGame {
  number: number
  round: string
  white: string
  black: string
  result: '1-0' | '0-1' | '1/2-1/2' | '*'
  date: string | null
  eco: string | null
  opening: string | null
  whiteElo: number | null
  blackElo: number | null
  /** Текст ходов без заголовков. */
  moves: string
}

export interface WchStanding {
  name: string
  points: number
}

export interface WchMatch {
  slug: string
  year: number
  title: string
  event: string
  site: string | null
  players: [string, string]
  winner: string | null
  score: string
  startDate: string | null
  endDate: string | null
  format: string
  gamesTotal: number
  finishedGames: number
  complete: boolean
  games: WchGame[]
  source?: string
  /** Турнир на первенство мира (1948, 2007), а не матч: участников больше двух. */
  tournament?: boolean
  participants?: number
  /** Таблица турнира — есть только у турниров. */
  standings?: WchStanding[]
}

export interface WchSource {
  name: string
  url: string
  coverage: string
}

export interface WchPayload {
  generatedAt: string
  sources: WchSource[]
  matches: WchMatch[]
}

/** Ленивая загрузка с кэшем на уровне модуля. */
let cache: WchPayload | null = null
let pending: Promise<WchPayload> | null = null

export function loadWorldChampionship(): Promise<WchPayload> {
  if (cache) return Promise.resolve(cache)
  if (!pending) {
    pending = import('./world-championship.json').then((module) => {
      const payload = module.default as unknown as WchPayload
      const sorted: WchPayload = {
        ...payload,
        matches: [...payload.matches].sort((a, b) => b.year - a.year),
      }
      cache = sorted
      return sorted
    })
  }
  return pending
}

interface AsyncState<T> {
  data: T | null
  loading: boolean
  error: string | null
}

/** Хук для страниц: сам грузит данные и отдаёт состояние загрузки. */
export function useWorldChampionship(): AsyncState<WchPayload> {
  const [state, setState] = useState<AsyncState<WchPayload>>({
    data: cache,
    loading: cache === null,
    error: null,
  })

  useEffect(() => {
    let cancelled = false
    if (cache) {
      setState({ data: cache, loading: false, error: null })
      return
    }
    setState((current) => ({ ...current, loading: true }))
    loadWorldChampionship()
      .then((payload) => {
        if (!cancelled) setState({ data: payload, loading: false, error: null })
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setState({
            data: null,
            loading: false,
            error: error instanceof Error ? error.message : 'Не удалось загрузить архив матчей',
          })
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  return state
}

/**
 * Короткие справки о самых известных матчах — то, что интересно читателю.
 * Формулировки намеренно простые и проверяемые; дополняйте по мере надобности.
 */
export const MATCH_NOTES: Record<number, string> = {
  2026: 'Матч в Женеве: Гукеш защищает титул против Джавохира Синдарова. Матч ещё идёт — в карточке видно, какие партии уже сыграны, а какие впереди.',
  2024: 'Сингапур. Дин Лижэнь вёл в счёте, но Гукеш выиграл последнюю партию матча и стал самым молодым чемпионом мира в истории.',
  2023: 'Астана. Дин Лижэнь и Ян Непомнящий обменялись победами и дошли до тай-брейка, где сильнее оказался Дин.',
  2021: 'Дубай. Магнус Карлсен удержал титул, выиграв несколько партий подряд в концовке матча.',
  2018: 'Лондон. Все 12 классических партий — вничью, исход решил тай-брейк в быстрые шахматы.',
  2016: 'Нью-Йорк. Первый матч Сергея Карякина за титул: всё решил тай-брейк.',
  2014: 'Сочи. Магнус Карлсен защитил титул в матче с Вишванатаном Анандом.',
  2013: 'Ченнай. Магнус Карлсен впервые стал чемпионом мира, обыграв Вишванатана Анана.',
  2012: 'Москва. Вишванатан Ананд отстоял титул в матче с Борисом Гельфандом — решил тай-брейк.',
  2010: 'София. Ананд против Веселина Топалова — один из самых результативных матчей современности.',
  2008: 'Бонн. Ананд обыграл Владимира Крамника.',
  2006: 'Элиста. Матч за объединение титула между Крамником и Топаловым.',
  2000: 'Лондон. Владимир Крамник отобрал титул у Гарри Каспарова — сенсация того сезона.',
  1990: 'Нью-Йорк и Лион. Очередной матч Каспаров — Карпов.',
  1987: 'Севилья. Каспаров сравнял счёт в последней партии и сохранил титул.',
  1985: 'Москва. Каспаров стал чемпионом мира, прервав эпоху Карпова.',
  1984: 'Москва. Знаменитый матч, который был остановлен без результата из-за предельной длительности.',
  1978: 'Багвио. Карпов против Виктора Корчного.',
  1972: 'Рейкьявик. Матч века: Роберт Фишер против Бориса Спасского.',
  1960: 'Михаил Таль обыграл Михаила Ботвинника и стал самым молодым чемпионом мира на тот момент.',
  1948: 'Турнир, определивший нового чемпиона мира после ухода Александра Алехина.',
  1927: 'Хосе Рауль Капабланка и Александр Алехин — матч, с которого началась эпоха Алехина.',
  1921: 'Хосе Рауль Капабланка победил Эмануила Ласкера.',
  1894: 'Эмануил Ласкер победил Вильгельма Стейница.',
  1886: 'Первый официальный матч на первенство мира: Вильгельм Стейниц против Иоганна Цукерторта.',
}

export function matchNote(match: WchMatch): string | null {
  return MATCH_NOTES[match.year] ?? null
}

/**
 * Русские фамилии шахматистов.
 *
 * Источники записывают имена латиницей («M. Carlsen», «Gukesh D»), а русскоязычный
 * посетитель ищет «Карлсен». Здесь мы переводим фамилии для показа и поиска,
 * сами данные не меняя — оригинальные написания остаются в JSON.
 * Ключи — в нижнем регистре, без точек и запятых.
 */
const SURNAME_RU: Record<string, string> = {
  // современные матчи
  carlsen: 'Карлсен',
  nepomniachtchi: 'Непомнящий',
  ding: 'Дин',
  liren: 'Лижэнь',
  gukesh: 'Гукеш',
  sindarov: 'Синдаров',
  karjakin: 'Карякин',
  caruana: 'Каруана',
  anand: 'Ананд',
  topalov: 'Топалов',
  kramnik: 'Крамник',
  kasparov: 'Каспаров',
  karpov: 'Карпов',
  kortchnoi: 'Корчной',
  korchnoi: 'Корчной',
  kortschnoj: 'Корчной',
  gelfand: 'Гельфанд',
  leko: 'Леко',
  short: 'Шорт',
  timman: 'Тимман',
  kamsky: 'Камский',
  khalifman: 'Халифман',
  ponomariov: 'Пономарёв',
  kasimdzhanov: 'Касымджанов',
  polgar: 'Полгар',
  ivanchuk: 'Иванчук',
  svidler: 'Свидлер',
  grischuk: 'Грищук',
  morozevich: 'Морозевич',
  shirov: 'Широв',
  adams: 'Адамс',
  lputian: 'Лпутян',
  akopian: 'Акопян',
  // XX век
  fischer: 'Фишер',
  spassky: 'Спасский',
  tal: 'Таль',
  botvinnik: 'Ботвинник',
  petrosian: 'Петросян',
  smyslov: 'Смыслов',
  bronstein: 'Бронштейн',
  alekhine: 'Алехин',
  euwe: 'Эйве',
  capablanca: 'Капабланка',
  lasker: 'Ласкер',
  steinitz: 'Стейниц',
  zukertort: 'Цукерторт',
  chigorin: 'Чигорин',
  gunsberg: 'Гунсберг',
  janowski: 'Яновский',
  // Немецкая транслитерация — так фамилии записаны в части архивов.
  janowsky: 'Яновский',
  schlechter: 'Шлехтер',
  tarrasch: 'Тарраш',
  marshall: 'Маршалл',
  bogoljubow: 'Боголюбов',
  bogolyubov: 'Боголюбов',
  reshevsky: 'Решевский',
}

/**
 * Транслитерация инициалов: рядом с русской фамилией латинская буква
 * выглядит случайной («J. Синдаров» вместо «Дж. Синдаров»).
 */
const INITIAL_RU: Record<string, string> = {
  a: 'А',
  b: 'Б',
  c: 'К',
  d: 'Д',
  e: 'Э',
  f: 'Ф',
  g: 'Г',
  h: 'Х',
  i: 'И',
  j: 'Дж',
  k: 'К',
  l: 'Л',
  m: 'М',
  n: 'Н',
  o: 'О',
  p: 'П',
  q: 'К',
  r: 'Р',
  s: 'С',
  t: 'Т',
  u: 'У',
  v: 'В',
  w: 'В',
  x: 'Кс',
  y: 'Й',
  z: 'З',
}

function renderInitial(letter: string): string {
  const russian = INITIAL_RU[letter.toLowerCase()]
  return russian ? `${russian}.` : `${letter.toUpperCase()}.`
}

/**
 * Переводит написание имени на русский, если фамилия известна.
 *
 * «M. Carlsen» → «М. Карлсен», «Gukesh D» → «Гукеш Д.»,
 * «Sindarov, Javokhir» → «Синдаров Дж.», «Ding Liren» → «Дин Лижэнь».
 *
 * Порядок имени сохраняем: если фамилия стоит первой («Gukesh D»), инициал
 * остаётся после неё; если первой идёт инициал («M. Carlsen») — остаётся перед.
 * Незнакомые фамилии возвращаются как есть, поэтому словарь можно дополнять
 * постепенно, ничего не ломая.
 */
export function localizeName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/)
  const surnameIndex = parts.findIndex((part) => SURNAME_RU[part.replace(/[.,]/g, '').toLowerCase()])

  if (surnameIndex === -1) return fullName

  const others: string[] = []
  parts.forEach((part, index) => {
    if (index === surnameIndex) return
    const clean = part.replace(/[.,]/g, '')
    if (clean.length === 1 && /[A-Za-zА-Яа-я]/.test(clean)) {
      others.push(renderInitial(clean))
    } else if (/^[A-Za-z][A-Za-z'-]+$/.test(clean)) {
      // Полное имя латиницей рядом с русской фамилией смотрится случайно —
      // оставляем инициал.
      others.push(renderInitial(clean.charAt(0)))
    } else {
      others.push(part)
    }
  })

  const surname = SURNAME_RU[parts[surnameIndex]!.replace(/[.,]/g, '').toLowerCase()] ?? ''
  const ordered = surnameIndex === 0 ? [surname, ...others] : [...others, surname]
  return ordered.filter(Boolean).join(' ')
}

/** Имена обоих участников матча для показа. */
export function matchPlayers(match: WchMatch): [string, string] {
  return [localizeName(match.players[0]), localizeName(match.players[1])]
}

/** Результат партии в привычном виде. */
export function resultLabel(result: WchGame['result']): string {
  switch (result) {
    case '1-0':
      return '1:0'
    case '0-1':
      return '0:1'
    case '1/2-1/2':
      return '½:½'
    default:
      return 'идёт'
  }
}

/**
 * Собираем минимальный PGN для просмотрщика: заголовки + текст ходов.
 * Маркер результата уже есть в конце текста ходов — второй раз не дописываем,
 * а парсер (src/lib/pgn.ts) при необходимости нормализует его сам.
 */
export function gameToPgn(game: WchGame, event = 'Матч на первенство мира'): string {
  const headers = [
    `[Event "${event}"]`,
    `[White "${game.white}"]`,
    `[Black "${game.black}"]`,
    `[Result "${game.result}"]`,
  ]
  if (game.date) headers.push(`[Date "${game.date}"]`)
  if (game.eco) headers.push(`[ECO "${game.eco}"]`)
  if (game.opening) headers.push(`[Opening "${game.opening}"]`)
  return `${headers.join('\n')}\n\n${game.moves}`
}

/** Экспорт всего матча в один PGN-файл. */
export function matchToPgn(match: WchMatch): string {
  return match.games.map((game) => gameToPgn(game, match.event)).join('\n\n')
}
