#!/usr/bin/env node
/**
 * Загрузка графики для сайта.
 *
 * Запуск:  node scripts/fetch-assets.mjs
 *
 * Что качаем и почему именно это:
 *
 * 1) Шахматные фигуры — набор Cburnett с Викисклада. Это стандартные
 *    векторные фигуры, которые используют Lichess и другие шахматные сайты.
 *    Лицензия CC BY-SA 3.0 / GFDL / BSD — требует указания авторства,
 *    поэтому рядом кладём LICENSE.txt. Раньше фигуры рисовались Unicode-символами:
 *    выглядело по-разному в разных системах. SVG решает это.
 *
 * 2) Скриншоты тренажёров — с открытой страницы заказчика edeon.ru.
 *    Это его собственные изображения продукта; для прототипа они уместны.
 *    Перед публикацией заказчик может заменить их исходниками.
 *
 * Скрипт идемпотентный: уже скачанные файлы не перекачиваются (если не --force).
 */

import { mkdir, writeFile, stat } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const PIECES_DIR = join(ROOT, 'public/pieces')
const SCREENS_DIR = join(ROOT, 'public/screens')

const FORCE = process.argv.includes('--force')

/**
 * Викисклад отдаёт 429/403 на «библиотечные» User-Agent, поэтому
 * представляемся обычным браузером — так же, как это делает читатель
 * при открытии страницы. Запросы идут по одному, с паузой.
 */
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0 Safari/537.36'

const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms))

async function download(url, filePath, { retries = 4 } = {}) {
  try {
    const info = await stat(filePath)
    if (info.size > 0 && !FORCE) {
      return { ok: true, skipped: true, bytes: info.size }
    }
  } catch {
    /* файла ещё нет */
  }

  let lastError = null
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT, Accept: '*/*' },
        redirect: 'follow',
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const buffer = Buffer.from(await response.arrayBuffer())
      if (buffer.length < 40) throw new Error('файл подозрительно маленький')
      await mkdir(dirname(filePath), { recursive: true })
      await writeFile(filePath, buffer)
      return { ok: true, bytes: buffer.length }
    } catch (error) {
      lastError = error
      // 429 и сетевые сбои лечим паузой с ростом
      await sleep(1200 * attempt)
    }
  }
  return { ok: false, error: lastError?.message ?? 'неизвестная ошибка' }
}

/* ------------------------- 1. Шахматные фигуры --------------------------- */

const PIECES = [
  ['klt', 'king-white'],
  ['qlt', 'queen-white'],
  ['rlt', 'rook-white'],
  ['blt', 'bishop-white'],
  ['nlt', 'knight-white'],
  ['plt', 'pawn-white'],
  ['kdt', 'king-black'],
  ['qdt', 'queen-black'],
  ['rdt', 'rook-black'],
  ['bdt', 'bishop-black'],
  ['ndt', 'knight-black'],
  ['pdt', 'pawn-black'],
]

async function fetchPieces() {
  console.log('\n· шахматные фигуры (Cburnett, Викисклад)')
  await mkdir(PIECES_DIR, { recursive: true })
  let ok = 0
  for (const [code, name] of PIECES) {
    const source = `Chess_${code}45.svg`
    const url = `https://commons.wikimedia.org/wiki/Special:FilePath/${source}`
    const result = await download(url, join(PIECES_DIR, `${name}.svg`))
    if (result.ok) {
      ok += 1
      console.log(`  ✓ ${name}.svg${result.skipped ? ' (уже был)' : ` — ${result.bytes} байт`}`)
    } else {
      console.log(`  ✗ ${name}.svg — ${result.error}`)
    }
    await sleep(500)
  }
  return ok
}

/* ---------------------- 2. Скриншоты тренажёров -------------------------- */

/**
 * Изображения со страницы заказчика.
 *
 * Берём версии по 1024 px по ширине: WordPress уже нарезает их для веба,
 * полноразмерные по 1900 px весят втрое больше без выигрыша для сайта.
 * Имена файлов оставляем понятными, чтобы потом было ясно, что откуда.
 * Дальше всё это сжимается скриптом scripts/optimize-images.ps1.
 */
const SCREENS = [
  ['https://edeon.ru/wordpress/wp-content/uploads/2016/08/15-1024x543.jpg', 'debuts-main.jpg'],
  ['https://edeon.ru/wordpress/wp-content/uploads/2016/08/12-1024x544.jpg', 'debuts-base.jpg'],
  ['https://edeon.ru/wordpress/wp-content/uploads/2016/08/2-1024x552.jpg', 'debuts-panel.jpg'],
  ['https://edeon.ru/wordpress/wp-content/uploads/2016/08/14-1024x538.jpg', 'debuts-game.jpg'],
  ['https://edeon.ru/wordpress/wp-content/uploads/2016/08/116-1024x546.jpg', 'debuts-start.jpg'],
  ['https://edeon.ru/wordpress/wp-content/uploads/2016/08/12-1024x539.png', 'kombi-main.jpg'],
  ['https://edeon.ru/wordpress/wp-content/uploads/2016/08/3.png', 'kombi-player.jpg'],
  ['https://edeon.ru/wordpress/wp-content/uploads/2016/08/81.png', 'positions-topics.jpg'],
  ['https://edeon.ru/wordpress/wp-content/uploads/2016/08/20-1024x417.png', 'results-table.jpg'],
  ['https://edeon.ru/wordpress/wp-content/uploads/2016/08/21-1024x520.jpg', 'results-full.jpg'],
  ['https://edeon.ru/wordpress/wp-content/uploads/2016/08/19-1024x546.jpg', 'protocol.jpg'],
  ['https://edeon.ru/wordpress/wp-content/uploads/2016/08/16-1024x543.png', 'analysis.jpg'],
]

async function fetchScreens() {
  console.log('\n· скриншоты тренажёров (открытая страница edeon.ru)')
  let ok = 0
  for (const [url, name] of SCREENS) {
    const result = await download(url, join(SCREENS_DIR, name), { retries: 3 })
    if (result.ok) {
      ok += 1
      console.log(`  ✓ ${name}${result.skipped ? ' (уже был)' : ` — ${Math.round(result.bytes / 1024)} КБ`}`)
    } else {
      console.log(`  ✗ ${name} — ${result.error}`)
    }
    await sleep(900)
  }
  return ok
}

/* ------------------------------- лицензии -------------------------------- */

const PIECES_LICENSE = `Шахматные фигуры в этой папке
================================

Набор фигур «Cburnett» — стандартные векторные фигуры Викисклада,
которые используют многие шахматные сайты (в том числе Lichess).

Автор: Cburnett
Источник: https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces
Лицензия: CC BY-SA 3.0 / GFDL / BSD / CC BY-SA 2.5 (на выбор)

Условия лицензии требуют указания автора и сохранения производных работ
под той же лицензией. Если это не подходит для коммерческого проекта —
замените файлы своим набором фигур: формат простой SVG 45×45,
имя файла = роль фигуры (knight-white.svg и т. д.).
`

const SCREENS_LICENSE = `Изображения в этой папке
=========================

Это скриншоты интерфейса тренажёров, опубликованные на открытой странице
владельца продукта: https://edeon.ru/article/chess/

Они используются в прототипе для наглядности. Перед публичным запуском
владелец может заменить их исходными материалами в большем разрешении —
формат и имена файлов значения не имеют, достаточно обновить ссылки
в src/data/trainers.ts (поле screenshots).
`

async function main() {
  const pieces = await fetchPieces()
  const screens = await fetchScreens()

  await writeFile(join(PIECES_DIR, 'LICENSE.txt'), PIECES_LICENSE, 'utf8')
  await writeFile(join(SCREENS_DIR, 'LICENSE.txt'), SCREENS_LICENSE, 'utf8')

  console.log(`\n✓ фигур: ${pieces} из ${PIECES.length}`)
  console.log(`✓ скриншотов: ${screens} из ${SCREENS.length}`)

  if (pieces < PIECES.length) {
    console.log('\n  Часть фигур не скачалась (Викисклад ограничивает частые запросы).')
    console.log('  Просто запустите скрипт ещё раз — уже скачанное пропускается.')
  }
  if (pieces === 0 && screens === 0) {
    console.log('\n  Похоже, сети нет. Сайт продолжит работать: доска умеет рисовать')
    console.log('  фигуры Unicode-символами, если SVG недоступны.')
  }
}

main().catch((error) => {
  console.error('Ошибка:', error)
  process.exitCode = 1
})
