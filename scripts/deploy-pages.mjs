#!/usr/bin/env node
/**
 * Публикация собранного сайта на GitHub Pages.
 *
 * Запуск:  npm run deploy
 *
 * Почему так, а не «просто включить Pages на main»:
 * GitHub Pages отдаёт файлы из репозитория как есть, без сборки. В main лежат
 * исходники, и корневой index.html ссылается на /src/main.tsx — в браузере это
 * не заработает. Поэтому готовую сборку из dist/ мы кладём в отдельную ветку
 * gh-pages, а Pages настраиваем на неё.
 *
 * Скрипт идемпотентный: каждый запуск перезаписывает ветку gh-pages целиком.
 */

import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, cpSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const DIST = join(ROOT, 'dist')

const BRANCH = 'gh-pages'

function run(command, args, cwd, options = {}) {
  return execFileSync(command, args, {
    cwd,
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    // На Windows npm — это npm.cmd, а Node с недавних пор не запускает
    // .cmd/.bat без shell. Для git это не нужно и даже вредно.
    shell: options.shell ?? false,
  })
}

function log(message) {
  process.stdout.write(`${message}\n`)
}

/** Адрес удалённого репозитория: origin, либо переданный аргументом. */
function resolveRemote() {
  const fromArgs = process.argv.slice(2).find((arg) => arg.startsWith('--remote='))
  if (fromArgs) return fromArgs.slice('--remote='.length)

  try {
    const url = run('git', ['remote', 'get-url', 'origin'], ROOT).trim()
    if (url) return url
  } catch {
    /* origin не настроен */
  }

  throw new Error(
    'Не найден remote. Укажите его явно: npm run deploy -- --remote=https://github.com/user/repo.git',
  )
}

/**
 * Запуск сборки.
 *
 * Собираем именно через npm, чтобы не дублировать шаги (tsc + vite) и не
 * разойтись с package.json, но вызываем его Node-скриптом, а не npm.cmd:
 * Node не запускает .cmd-файлы без shell, а shell с аргументами даёт
 * предупреждение о безопасности.
 */
function build() {
  log('· собираю проект…')

  const npmCli = process.env.npm_execpath ?? join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js')
  if (existsSync(npmCli)) {
    run(process.execPath, [npmCli, 'run', 'build'], ROOT)
  } else {
    // Запасной путь: npm.cmd через shell (может выдать предупреждение Node).
    run(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'build'], ROOT, { shell: true })
  }

  log('  сборка готова')
}

function publish(remote) {
  if (!existsSync(DIST)) throw new Error('Папка dist не найдена — сначала выполните сборку')

  const workspace = mkdtempSync(join(tmpdir(), 'chess-pages-'))
  try {
    cpSync(DIST, workspace, { recursive: true })

    // Отключает обработку Jekyll: он не нужен для статики и иногда мешает отдавать файлы.
    writeFileSync(join(workspace, '.nojekyll'), '')

    // Своя дата в файле, чтобы в ветке было видно, когда публиковали.
    writeFileSync(
      join(workspace, 'deploy-info.txt'),
      [
        `Опубликовано: ${new Date().toISOString()}`,
        `Ветка: ${BRANCH}`,
        'Это собранная версия прототипа. Исходники — в ветке main.',
        '',
      ].join('\n'),
    )

    const git = ['-c', 'user.name=deploy', '-c', 'user.email=deploy@localhost']
    run('git', [...git, 'init', '-q', '-b', BRANCH], workspace)
    run('git', [...git, 'add', '-A'], workspace)
    run('git', [...git, 'commit', '-q', '-m', `Публикация ${new Date().toISOString()}`], workspace)

    log(`· отправляю в ${remote} (ветка ${BRANCH})…`)
    run('git', [...git, 'push', '--force', remote, `${BRANCH}:${BRANCH}`], workspace)
    log('  ветка обновлена')
  } finally {
    rmSync(workspace, { recursive: true, force: true })
  }
}

/** Подсказка про адрес Pages: берём его из API, если есть gh. */
function printUrl() {
  try {
    const remote = resolveRemote()
    const match = /github\.com[/:]([^/]+)\/([^/.]+)/.exec(remote)
    if (!match) return
    const [, owner, repo] = match
    log(`\n✓ Сайт: https://${owner}.github.io/${repo}/`)
    log('  (первая публикация становится доступна в течение 1–2 минут)')
  } catch {
    /* не критично */
  }
}

try {
  const remote = resolveRemote()
  if (!process.argv.includes('--skip-build')) build()
  publish(remote)
  printUrl()
} catch (error) {
  console.error(`\nОшибка публикации: ${error instanceof Error ? error.message : error}`)
  process.exitCode = 1
}
