#!/usr/bin/env node
/**
 * Сборка растровых версий фирменной графики из SVG.
 *
 * Запуск:  node scripts/make-brand.mjs
 *
 * SVG не принимают везде: аватар для Telegram удобнее файлом PNG,
 * а для превью ссылки в мессенджерах нужен растровый og:image строго
 * горизонтального формата. Рендерим через Playwright — он уже стоит
 * для тестов, отдельная библиотека-растеризатор не нужна.
 */

import { chromium } from 'playwright'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const BRAND_DIR = join(ROOT, 'public/brand')

/**
 * Что во что рендерим.
 *
 * type: 'png' — для аватаров (резкие края, поддерживается везде);
 *       'jpeg' — для больших картинок: вес в разы меньше при том же виде.
 */
const TARGETS = [
  { source: 'avatar.svg', target: 'avatar-512.png', width: 512, height: 512, type: 'png' },
  { source: 'avatar.svg', target: 'apple-touch-icon.png', width: 180, height: 180, type: 'png' },

  // Для соцсетей — JPEG: у SVG скруглённые углы прозрачные, на JPEG
  // подставляем фирменный тёмный фон, иначе углы были бы белыми.
  // Вес: 70 КБ против 700 КБ у PNG при том же виде.
  { source: 'avatar.svg', target: 'avatar-1024.jpg', width: 1024, height: 1024, type: 'jpeg' },

  // og:image — стандарт для превью ссылок. Telegram и WhatsApp ожидают
  // горизонтальный формат 1200×630: квадрат они обрезают, и от картинки
  // остаётся середина.
  { source: 'post-card.svg', target: 'og-image.jpg', width: 1200, height: 630, type: 'jpeg' },

  // Та же карточка для первого поста в канале.
  { source: 'post-card.svg', target: 'post-cover.jpg', width: 1280, height: 640, type: 'jpeg' },
]

async function render(browser, { source, target, width, height, type }) {
  const svg = await readFile(join(BRAND_DIR, source), 'utf8')
  const page = await browser.newPage({ viewport: { width, height } })

  // Вписываем SVG в нужный размер: фиксируем ширину и высоту,
  // preserveAspectRatio оставляем по умолчанию, чтобы пропорции сохранились.
  const prepared = svg
    .replace(/width="\d+"/, `width="${width}"`)
    .replace(/height="\d+"/, `height="${height}"`)

  await page.setContent(
    `<!doctype html><html><head><meta charset="utf-8">
     <style>html,body{margin:0;padding:0;overflow:hidden;background:${
       type === 'jpeg' ? '#0f1420' : 'transparent'
     }}
            svg{display:block;width:${width}px;height:${height}px}</style>
     </head><body>${prepared}</body></html>`,
    { waitUntil: 'load' },
  )

  const buffer = await page.screenshot({
    type,
    quality: type === 'jpeg' ? 88 : undefined,
    omitBackground: type === 'png',
  })
  await writeFile(join(BRAND_DIR, target), buffer)
  await page.close()
  return buffer.length
}

async function main() {
  await mkdir(BRAND_DIR, { recursive: true })
  const browser = await chromium.launch()

  try {
    for (const target of TARGETS) {
      const bytes = await render(browser, target)
      console.log(
        `  ✓ ${target.target.padEnd(22)} ${target.width}×${target.height}, ${Math.round(bytes / 1024)} КБ`,
      )
    }
  } finally {
    await browser.close()
  }

  console.log('\nГотово. Файлы лежат в public/brand/')
  console.log('  avatar-512.png       — аватар канала и группы в Telegram')
  console.log('  avatar-1024.jpg      — для соцсетей')
  console.log('  apple-touch-icon.png — иконка для мобильных закладок')
  console.log('  og-image.jpg         — превью ссылки (og:image), 1200×630')
  console.log('  post-cover.jpg       — картинка к первому посту в канале')
}

main().catch((error) => {
  console.error('Ошибка рендера:', error)
  process.exitCode = 1
})
