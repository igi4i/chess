#!/usr/bin/env node
/**
 * Сборка PNG-версий фирменной графики из SVG.
 *
 * Запуск:  node scripts/make-brand.mjs
 *
 * SVG не принимают везде: аватар для Telegram удобнее файлом PNG,
 * а для превью ссылки в мессенджерах нужен растровый og:image.
 * Рендерим через Playwright — он уже стоит для тестов, отдельная
 * библиотека-растеризатор не нужна.
 */

import { chromium } from 'playwright'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const BRAND_DIR = join(ROOT, 'public/brand')

/** Что во что рендерим: [исходник, результат, размер стороны в px] */
const TARGETS = [
  ['avatar.svg', 'avatar-512.png', 512],
  ['avatar.svg', 'avatar-1024.png', 1024],
  ['avatar.svg', 'apple-touch-icon.png', 180],
]

async function render(browser, sourceFile, targetFile, size) {
  const svg = await readFile(join(BRAND_DIR, sourceFile), 'utf8')
  const page = await browser.newPage({ viewport: { width: size, height: size } })

  // Вставляем SVG прямо в страницу и убираем поля — так получаем
  // ровно тот размер, который нужен.
  await page.setContent(
    `<!doctype html><html><head><meta charset="utf-8">
     <style>html,body{margin:0;padding:0;background:transparent}
            svg{display:block;width:${size}px;height:${size}px}</style>
     </head><body>${svg}</body></html>`,
    { waitUntil: 'load' },
  )

  const buffer = await page.screenshot({ type: 'png', omitBackground: true })
  await writeFile(join(BRAND_DIR, targetFile), buffer)
  await page.close()
  return buffer.length
}

async function main() {
  await mkdir(BRAND_DIR, { recursive: true })
  const browser = await chromium.launch()

  try {
    for (const [source, target, size] of TARGETS) {
      const bytes = await render(browser, source, target, size)
      console.log(`  ✓ ${target} — ${size}×${size}, ${Math.round(bytes / 1024)} КБ`)
    }
  } finally {
    await browser.close()
  }

  console.log('\nГотово. Файлы лежат в public/brand/')
  console.log('  avatar-512.png  — загрузите как аватар канала или группы')
  console.log('  avatar-1024.png — для соцсетей и превью ссылок')
  console.log('  apple-touch-icon.png — иконка для мобильных закладок')
}

main().catch((error) => {
  console.error('Ошибка рендера:', error)
  process.exitCode = 1
})
