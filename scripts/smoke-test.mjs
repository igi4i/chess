#!/usr/bin/env node
/**
 * Смоук-тест прототипа в настоящем браузере.
 *
 * Проверяет пять сценариев из требований заказчика:
 *   1. Информация о новых тренажёрах на главной.
 *   2. Видео и описание на странице тренажёра.
 *   3. Матчи на первенство мира: список, партия, доска, навигация по ходам.
 *   4. Покупка: корзина и оформление заказа.
 *   5. Игра движков: партия против встроенного движка и матч движок против движка.
 *
 * Запуск (сервер должен быть уже поднят):
 *   npm run build && npm run preview
 *   node scripts/smoke-test.mjs
 *
 * Переменная BASE_URL переопределяет адрес (по умолчанию http://localhost:4173).
 */

import { chromium } from 'playwright'
import { mkdir, readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { Chess } from 'chess.js'

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4173'
const SHOTS = 'screenshots'

const results = []
const consoleErrors = []

function record(name, ok, detail = '') {
  results.push({ name, ok, detail })
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`)
}

async function main() {
  await mkdir(SHOTS, { recursive: true })

  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(30000)

  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })
  page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`))

  /* ------------------------- 1. Главная страница ------------------------- */
  await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(400)

  const heroTitle = await page.locator('h1').first().innerText()
  record('Главная открылась', heroTitle.length > 10, heroTitle.slice(0, 60))

  const newTrainersHeading = await page.getByText('Новые тренажёры', { exact: false }).count()
  record('Блок «Новые тренажёры» есть', newTrainersHeading > 0)

  const newsCount = await page.locator('article.card').count()
  record('Лента новостей отрисована', newsCount >= 3, `${newsCount} новостей`)

  await page.screenshot({ path: `${SHOTS}/01-home.png`, fullPage: true })

  /* --------------------------- 2. Тренажёры ------------------------------ */
  await page.goto(`${BASE_URL}/#/trainers`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('article.card', { timeout: 15000 })
  const trainerCards = await page.locator('article.card').count()
  record('Каталог тренажёров отрисован', trainerCards >= 4, `${trainerCards} карточек`)

  const posters = await page.locator('.trainer-thumb img').count()
  record('Каталог показывает скриншоты интерфейса', posters >= 4, `${posters} обложек`)

  // Картинки должны быть своими, а не с i.ytimg.com: YouTube в России замедлен.
  const externalCovers = await page.locator('img[src*="ytimg.com"]').count()
  record(
    'Обложки не зависят от YouTube',
    externalCovers === 0,
    externalCovers === 0 ? 'все картинки локальные' : `найдено ${externalCovers} внешних превью`,
  )

  const heroShotsCheck = await (async () => {
    // Галерея живёт на главной — возвращаемся туда.
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.shot img', { timeout: 15000 })
    const count = await page.locator('.shot img').count()
    await page.goto(`${BASE_URL}/#/trainers`, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('article.card', { timeout: 15000 })
    return count
  })()
  record('На главной есть галерея интерфейсов', heroShotsCheck >= 4, `${heroShotsCheck} скриншотов`)

  await page.locator('article.card a.btn').first().click()
  await page.waitForTimeout(600)
  const hasPoster = await page.locator('.video--poster').count()
  const detailHasPrice = (await page.locator('.price').count()) > 0
  record('Страница тренажёра с видео и ценой', hasPoster > 0 && detailHasPrice)

  // Наличие элемента ещё не значит, что он виден: у обложки однажды
  // схлопнулась высота, и картинки не было. Проверяем реальные размеры.
  const posterBox = await page.locator('.video--poster').first().boundingBox()
  const galleryBox = await page.locator('.gallery__main').first().boundingBox()
  record(
    'Обложка видео и галерея видны (есть высота)',
    (posterBox?.height ?? 0) > 100 && (galleryBox?.height ?? 0) > 100,
    `обложка ${Math.round(posterBox?.height ?? 0)}px, галерея ${Math.round(galleryBox?.height ?? 0)}px`,
  )

  // Плеер подключается только по клику — проверяем, что это работает.
  await page.locator('.video--poster').first().click()
  await page.waitForTimeout(900)
  const playerLoaded = await page.locator('iframe[src*="youtube"]').count()
  record('Плеер подключается по клику', playerLoaded > 0)
  await page.screenshot({ path: `${SHOTS}/02-trainer.png`, fullPage: true })

  /* --------------------- 3. Покупка: корзина и заказ --------------------- */
  // Магазин включается сборкой с VITE_SHOP_ENABLED=true. Без него кнопки
  // «Купить сейчас» нет, а корзина переадресует на страницу «Купить».
  const shopEnabled = (await page.getByRole('button', { name: 'Купить сейчас' }).count()) > 0
  if (!shopEnabled) {
    const writeAuthor = await page.getByRole('link', { name: 'Написать автору' }).count()
    record('Магазин выключен: есть «Написать автору»', writeAuthor > 0)
    await page.goto(`${BASE_URL}/#/cart`, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(300)
    record('Магазин выключен: /cart ведёт на «Купить»', page.url().endsWith('#/buy'), page.url())
    const cartLink = await page.locator('.nav__cart').count()
    record('Магазин выключен: корзины нет в меню', cartLink === 0)
    await page.screenshot({ path: `${SHOTS}/03-buy.png`, fullPage: true })
  } else {
  await page.getByRole('button', { name: 'Купить сейчас' }).click()
  await page.waitForTimeout(400)

  const badge = await page.locator('.nav__badge').first().innerText().catch(() => '0')
  record('Товар добавился в корзину', Number(badge) >= 1, `в корзине: ${badge}`)

  await page.goto(`${BASE_URL}/#/cart`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(300)
  const cartLines = await page.locator('.cart-line').count()
  record('Корзина показывает товар', cartLines >= 1, `${cartLines} позиций`)

  const total = await page.locator('.price').first().innerText()
  record('Сумма заказа посчитана', total.includes('₽'), total)

  await page.getByRole('link', { name: 'Перейти к оформлению' }).click()
  await page.waitForTimeout(400)
  await page.fill('#customer-name', 'Тест Тестов')
  await page.fill('#customer-email', 'test@example.com')
  await page.screenshot({ path: `${SHOTS}/03-checkout.png`, fullPage: true })

  await page.getByRole('button', { name: /Оплатить/ }).click()
  await page.waitForTimeout(2500)
  const orderAlert = await page.locator('.alert--success').first().innerText().catch(() => '')
  record('Заказ оформляется (демо-оплата)', /Заказ оформлен/.test(orderAlert), orderAlert.slice(0, 80))
  await page.screenshot({ path: `${SHOTS}/04-order.png`, fullPage: true })
  }

  /* ------------------- 4. Матчи на первенство мира ----------------------- */
  await page.goto(`${BASE_URL}/#/world-championship`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.match-row', { timeout: 20000 })
  const matchRows = await page.locator('.match-row').count()
  record('Список матчей загрузился', matchRows >= 30, `${matchRows} матчей`)

  const firstYear = await page.locator('.match-row__year').first().innerText()
  record('Матчи идут от последнего', Number(firstYear) >= 2024, `первый год: ${firstYear}`)

  const searchWorks = await (async () => {
    await page.fill('#wch-search', 'Карлсен')
    await page.waitForTimeout(300)
    const found = await page.locator('.match-row').count()
    await page.fill('#wch-search', '')
    await page.waitForTimeout(200)
    return found
  })()
  record('Поиск по игрокам работает', searchWorks > 0, `найдено: ${searchWorks}`)

  await page.screenshot({ path: `${SHOTS}/05-matches.png`, fullPage: true })

  // Открываем матч 2026 года и проверяем доску.
  await page.locator('.match-row').first().click()
  await page.waitForSelector('.board', { timeout: 20000 })
  const pieces = await page.locator('.board .piece').count()
  record('Доска отрисована в матче', pieces === 32, `${pieces} фигур`)

  // Фигуры должны быть векторными картинками. Если SVG не загрузились,
  // доска молча откатится к Unicode-символам — внешне это менее заметно,
  // поэтому проверяем явно.
  const pieceImages = await page.locator('.board img.piece--img').count()
  const pieceGlyphs = await page.locator('.board .piece--glyph').count()
  record(
    'Фигуры — векторные SVG',
    pieceImages === 32 && pieceGlyphs === 0,
    `${pieceImages} SVG, ${pieceGlyphs} запасных символов`,
  )

  const moveButtons = await page.locator('.moves__move').count()
  record('Запись партии построена', moveButtons > 10, `${moveButtons} ходов`)

  // Кликаем по 10-му ходу — доска должна измениться.
  const fenBefore = await page.locator('.board .piece').first().getAttribute('class')
  await page.locator('.moves__move').nth(9).click()
  await page.waitForTimeout(300)
  const positionText = await page.locator('.board-caption').last().innerText()
  record('Навигация по ходам работает', positionText.length > 0, positionText.slice(0, 50))

  const highlighted = await page.locator('.square--last').count()
  record('Последний ход подсвечен', highlighted >= 2, `${highlighted} полей`)

  await page.screenshot({ path: `${SHOTS}/06-match-board.png`, fullPage: true })

  // Кнопка «Играть» (автовоспроизведение)
  await page.getByRole('button', { name: /Играть/ }).click()
  await page.waitForTimeout(1500)
  const autoplayPly = await page.locator('.dim', { hasText: 'ход' }).first().innerText().catch(() => '')
  await page.getByRole('button', { name: /Пауза/ }).click().catch(() => undefined)
  record('Автовоспроизведение партии работает', /ход [1-9]/.test(autoplayPly), autoplayPly.slice(0, 40))

  // Турнир на первенство мира (1948) — должна быть таблица участников, а не «счёт матча».
  await page.goto(`${BASE_URL}/#/world-championship`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.match-row', { timeout: 20000 })
  await page.fill('#wch-search', '1948')
  await page.waitForTimeout(400)
  await page.locator('.match-row').first().click()
  await page.waitForSelector('.board', { timeout: 20000 })
  const standingsRows = await page.locator('table.table tbody tr').count()
  record('Турнир показывает таблицу участников', standingsRows >= 5, `${standingsRows} строк`)
  await page.screenshot({ path: `${SHOTS}/06b-tournament.png`, fullPage: true })

  // Поиск по-русски и по-латинице должен находить одно и то же.
  await page.goto(`${BASE_URL}/#/world-championship`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.match-row', { timeout: 20000 })
  await page.fill('#wch-search', 'Fischer')
  await page.waitForTimeout(350)
  const latinHits = await page.locator('.match-row').count()
  await page.fill('#wch-search', 'Фишер')
  await page.waitForTimeout(350)
  const cyrillicHits = await page.locator('.match-row').count()
  await page.fill('#wch-search', '')
  record(
    'Поиск работает и на кириллице, и на латинице',
    latinHits > 0 && cyrillicHits > 0 && latinHits === cyrillicHits,
    `Fischer: ${latinHits}, Фишер: ${cyrillicHits}`,
  )

  /*
   * Точная проверка координат доски.
   * Считаем позицию независимо (chess.js в Node) и сравниваем с тем, что
   * нарисовал браузер — так ловится любая ошибка в отображении полей.
   */
  const wchData = JSON.parse(await readFile('src/data/world-championship.json', 'utf8'))
  const match2024 = wchData.matches.find((item) => item.year === 2024)
  const game2024 = match2024?.games?.[0]

  if (game2024) {
    const reference = new Chess()
    reference.loadPgn(game2024.moves, { strict: false })
    const history = reference.history({ verbose: true })

    const replay = new Chess()
    const expected = []
    for (const move of history) {
      replay.move({ from: move.from, to: move.to, promotion: move.promotion })
      expected.push(replay.fen())
    }

    await page.goto(`${BASE_URL}/#/world-championship/${match2024.slug}`, { waitUntil: 'domcontentloaded' })
    // Ждём именно нужный матч — иначе можно получить доску предыдущей страницы.
    await page.waitForSelector(`[data-match-slug="${match2024.slug}"]`, { timeout: 20000 })

    // По умолчанию открывается последняя партия матча — выбираем первую явно.
    await page.locator('.game-list__item').first().click()
    await page.waitForSelector('[data-game-number="1"]', { timeout: 10000 })
    await page.waitForTimeout(300)

    const checkPly = Math.min(12, expected.length)
    await page.locator('.moves__move').nth(checkPly - 1).click()
    await page.waitForTimeout(300)
    const actualFen = await page.locator('.board').getAttribute('data-fen')
    const wantedFen = expected[checkPly - 1]

    record(
      `Позиция на доске совпадает с партией (ход ${checkPly})`,
      actualFen === wantedFen,
      actualFen === wantedFen ? wantedFen.slice(0, 40) : `получено ${actualFen} / ожидалось ${wantedFen}`,
    )

    // И стартовая позиция.
    await page.getByRole('button', { name: '⏮' }).click()
    await page.waitForTimeout(250)
    const startFen = await page.locator('.board').getAttribute('data-fen')
    record(
      'Кнопка «в начало» возвращает начальную позицию',
      startFen === 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      String(startFen).slice(0, 40),
    )
  }

  /* ------------------------ 5. Игра движков ------------------------------ */
  await page.goto(`${BASE_URL}/#/engine-play`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.engine-card', { timeout: 15000 })
  await page.waitForTimeout(500)

  const engineCards = await page.locator('.engine-card').count()
  record('Список движков отрисован', engineCards >= 5, `${engineCards} движков`)

  await page.screenshot({ path: `${SHOTS}/07-engines.png`, fullPage: true })

  // Партия против встроенного движка: играем белыми, делаем ход e2-e4.
  await page.getByRole('button', { name: 'Начать партию' }).click()
  await page.waitForSelector('.board', { timeout: 30000 })
  await page.waitForTimeout(1200)

  // Ход мышью: сначала фигура, потом поле.
  await page.locator('[data-square="e2"]').click()
  await page.waitForTimeout(200)
  await page.locator('[data-square="e4"]').click()
  await page.waitForTimeout(500)

  const movesAfterPlayer = await page.locator('.moves__move').count()
  record('Ход игрока принят', movesAfterPlayer >= 1, `${movesAfterPlayer} ходов`)

  // Ждём ответ движка.
  await page.waitForTimeout(4000)
  const movesAfterEngine = await page.locator('.moves__move').count()
  record('Движок ответил ходом', movesAfterEngine >= 2, `${movesAfterEngine} ходов`)
  await page.screenshot({ path: `${SHOTS}/08-play-vs-engine.png`, fullPage: true })

  // Матч движок против движка.
  await page.getByRole('button', { name: 'Движок против движка' }).click()
  await page.waitForTimeout(300)
  await page.getByRole('button', { name: 'Начать матч' }).click()
  await page.waitForSelector('.board', { timeout: 30000 })
  await page.waitForTimeout(6000)
  const matchMoves = await page.locator('.moves__move').count()
  record('Матч движков идёт', matchMoves >= 2, `${matchMoves} ходов за 6 секунд`)
  await page.screenshot({ path: `${SHOTS}/09-engine-vs-engine.png`, fullPage: true })

  // Подключение своих движков — интерфейс.
  await page.getByRole('button', { name: 'Мои движки' }).click()
  await page.waitForTimeout(300)
  const bridgeHint = await page.getByText('engine:bridge', { exact: false }).count()
  record('Инструкция по подключению движка есть', bridgeHint > 0)
  await page.screenshot({ path: `${SHOTS}/10-my-engines.png`, fullPage: true })

  /* ------------------- Контакты и превью ссылки -------------------------- */
  await page.goto(`${BASE_URL}/#/contacts`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.panel', { timeout: 15000 })
  const telegramLinks = await page.locator('a[href*="t.me"]').count()
  record('На странице контактов есть Telegram', telegramLinks >= 1, `${telegramLinks} ссылок`)

  const communityBlocks = await page.getByText('Сообщество в Telegram').count()
  record('Блок сообщества отрисован', communityBlocks > 0)

  // Шахматный сайт не должен вести на аккаунт шашечной линейки:
  // контакт — только личный Telegram автора.
  const personalTelegram = await page.locator('a[href*="t.me/vasnaum1959"]').count()
  const checkersTelegram = await page.locator('a[href*="edeonshashki"]').count()
  const contactsText = await page.locator('body').innerText()
  record(
    'Контакты ведут на личный Telegram автора',
    personalTelegram >= 1 && checkersTelegram === 0 && !contactsText.includes('edeonshashki'),
    `ссылок на @vasnaum1959: ${personalTelegram}`,
  )

  /*
   * Превью ссылки. Telegram и WhatsApp берут картинку из og:image —
   * если файл недоступен, в чате будет пустая карточка вместо превью.
   *
   * og:image всегда абсолютный (требование мессенджеров), поэтому локально
   * он указывает на продакшен-домен. Чтобы проверка была осмысленной в обоих
   * случаях, локально сверяем наличие файла в репозитории, а на боевом
   * адресе — реальную доступность по сети.
   */
  const ogImage = await page.locator('meta[property="og:image"]').getAttribute('content')
  const isLocalRun = /localhost|127\.0\.0\.1/.test(BASE_URL)

  let ogOk = false
  let ogDetail = 'нет тега og:image'

  if (ogImage) {
    const fileName = ogImage.split('/').pop() ?? ''
    if (isLocalRun) {
      ogOk = existsSync(resolve('public/brand', fileName))
      ogDetail = ogOk ? `файл public/brand/${fileName} на месте` : `нет файла public/brand/${fileName}`
    } else {
      try {
        const response = await page.request.get(ogImage)
        ogOk = response.status() === 200
        ogDetail = `${fileName} — HTTP ${response.status()}`
      } catch (error) {
        ogDetail = `${fileName} — ${error instanceof Error ? error.message : 'ошибка запроса'}`
      }
    }
  }

  record('Превью ссылки для Telegram готово', ogOk, ogDetail)

  await page.screenshot({ path: `${SHOTS}/12-contacts.png`, fullPage: true })

  /* --------------- Старые адреса тренажёров (edon → edeon) --------------- */
  // Ссылки со старым написанием разошлись по постам канала, поэтому такие
  // адреса должны переадресовываться на новые, а не отдавать «не найдено».
  await page.goto(`${BASE_URL}/#/trainers/edon-debuty-2026`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(700)
  const legacyUrl = page.url().split('#')[1] ?? page.url()
  const legacyBody = await page.locator('body').innerText()
  record(
    'Старый адрес edon переадресован на edeon',
    legacyUrl === '/trainers/edeon-debuty-2026' && legacyBody.includes('Эдэон-Дебюты 2026'),
    legacyUrl,
  )

  /* ------------------------- Мобильная вёрстка --------------------------- */
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${BASE_URL}/#/`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(400)
  const burgerVisible = await page.locator('.burger').isVisible()
  record('Мобильное меню доступно', burgerVisible)
  await page.screenshot({ path: `${SHOTS}/11-mobile.png`, fullPage: true })

  await browser.close()
  void fenBefore

  /* ------------------------------- Итоги --------------------------------- */
  console.log('\n' + '='.repeat(60))
  const failed = results.filter((item) => !item.ok)
  console.log(`Пройдено: ${results.length - failed.length} из ${results.length}`)

  const realErrors = consoleErrors.filter(
    (text) =>
      !text.includes('favicon') &&
      !text.includes('ERR_NETWORK') &&
      !text.includes('Failed to load resource') &&
      !text.includes('youtube') &&
      !text.includes('YouTube') &&
      !text.includes('drive.google'),
  )
  if (realErrors.length > 0) {
    console.log(`\nОшибки в консоли браузера (${realErrors.length}):`)
    for (const error of [...new Set(realErrors)].slice(0, 20)) console.log(`  · ${error}`)
  } else {
    console.log('Ошибок в консоли браузера нет')
  }

  if (failed.length > 0) {
    console.log('\nНе прошли:')
    for (const item of failed) console.log(`  ✗ ${item.name}${item.detail ? ` — ${item.detail}` : ''}`)
    process.exitCode = 1
  } else {
    console.log('\n✓ все сценарии прошли')
  }

  if (realErrors.length > 0) process.exitCode = 1
}

main().catch((error) => {
  console.error('Тест упал:', error)
  process.exitCode = 1
})
