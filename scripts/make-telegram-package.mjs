#!/usr/bin/env node
/**
 * Сборка комплекта для передачи человеку, который заведёт Telegram-канал.
 *
 * Запуск:  node scripts/make-telegram-package.mjs
 * Результат: папка telegram-handoff/ (затем упаковывается в zip)
 *
 * Зачем именно так:
 *  — инструкция сделана HTML-файлом, который открывается двойным щелчком
 *    и читается без специальных программ;
 *  — тексты постов лежат отдельными .txt, чтобы копировать их целиком,
 *    не вычищая разметку markdown;
 *  — все имена файлов латиницей: кириллица в именах ломается при
 *    распаковке на части систем;
 *  — картинка для первого поста: пост с изображением читают заметно чаще.
 */

import { mkdir, writeFile, copyFile, rm } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const OUT = join(ROOT, 'telegram-handoff')
const TEXTS = join(OUT, 'texts')

const SITE_URL = 'https://edeon.games/'
const AUTHOR_TELEGRAM = '@vasnaum1959'
const AUTHOR_EMAIL = 'vasily.naumik@gmail.com'

/* ------------------------------ тексты ---------------------------------- */

const CHANNEL_NAME = 'Шахматный тренажёр Эдэон'
const CHANNEL_DESCRIPTION =
  'Тренажёры по шахматам: дебюты, комбинации, позиционная игра. Обновления программ, видеоразборы, партии матчей на первенство мира. Пишите автору: @vasnaum1959'

const USERNAME_OPTIONS = [
  '@edeon_chess',
  '@edeon_trener',
  '@chess_trainer_edeon',
  '@edeon_debuty',
  '@shahmaty_edeon',
]

const GROUP_NAME = 'Шахматный тренажёр — обсуждение'
const GROUP_DESCRIPTION = `Вопросы по тренажёрам, разбор партий, помощь с установкой.
Правила простые: по делу, без рекламы и без грубости.
Новости и обновления — в канале.`

const POSTS = [
  {
    file: '01-post-hello',
    title: 'Первый пост — приветствие (закрепить в канале)',
    when: 'Опубликовать сразу после создания канала и закрепить',
    text: `Здравствуйте! Это канал шахматного тренажёра «Эдэон».

Здесь я публикую:
♟ обновления программ — что нового вышло и что изменилось;
🎬 видеоразборы — как работать с дебютами, комбинациями и позициями;
🏆 партии матчей на первенство мира — свежие и классические;
💡 короткие разборы — по одной идее за раз, без воды.

Написать лично: ${AUTHOR_TELEGRAM}
Сайт с тренажёрами: ${SITE_URL}

Под каждым постом можно обсудить — нажмите «Обсудить».`,
  },
  {
    file: '02-post-about-trainer',
    title: 'Пост о тренажёре дебютов',
    when: 'Первый или второй день',
    text: `Что умеет «Эдэон-Дебюты 2026»

Разбор дебютных позиций с подсказками — вручную или автоматически с регулируемой скоростью.

Внутри:
· тесты на любой разряд: от юношеских до гроссмейстера;
· игра против Stockfish с заданным дебютом;
· база 206 284 партий игроков с рейтингом 2600+;
· супербаза из 155 книг — 18 282 партии с комментариями;
· редактор позиций с проверкой идеи движком.

Программа не требует интернета: движок и базы лежат на вашем компьютере.

Видеообзор — на сайте: ${SITE_URL}#/trainers/edeon-debuty-2026`,
  },
  {
    file: '03-post-how-to-study',
    title: 'Пост «С чего начать занятия»',
    when: 'Первый или второй день',
    text: `С чего начать занятия

Многие начинают с того, что просто смотрят партии. Это работает, но медленно. Проверенный порядок такой:

1. Выберите один дебют — не пять.
2. Разберите его в режиме «Позиции»: медленно, с подсказками.
3. Пройдите тест на свой разряд — он покажет реальный уровень.
4. Сыграйте 5–10 партий против движка именно этим дебютом.
5. Разберите свои партии: тренажёр покажет, где вы отклонились от теории.

Главное — не количество материала, а регулярность. 20 минут каждый день дают больше, чем три часа раз в неделю.`,
  },
  {
    file: '04-post-world-championship',
    title: 'Пост про матчи на первенство мира',
    when: 'Первый или второй день',
    text: `Матчи на первенство мира: вся история титула

Собрал 50 матчей с 1886 года по сегодняшний день — 1047 партий. Список начинается с последнего матча, дальше вглубь истории.

Любую партию можно пройти ходом за ходом на доске, посмотреть дебют и скачать PGN себе:

${SITE_URL}#/world-championship

Удобно разбирать с учениками: открываете матч, листаете партии, комментируете.`,
  },
  {
    file: '05-post-engine-play',
    title: 'Пост про игру с движком',
    when: 'Первая неделя',
    text: `Сыграть против движка — прямо в браузере

Пять встроенных уровней: от «Новичка» (ошибается намеренно) до «Мастера» — он не ошибается почти никогда.

Можно:
· играть самому, с часами и подсказками;
· устроить матч движка против движка и просто наблюдать;
· подключить свой движок — файлом или через UCI-мост.

Ничего скачивать не нужно, всё работает в браузере:

${SITE_URL}#/engine-play`,
  },
  {
    file: '06-post-poll',
    title: 'Опрос для вовлечения',
    when: 'Когда наберётся 30–50 подписчиков',
    text: `Какой дебют разобрать в следующем видео?

○ Испанская партия
○ Сицилианская защита
○ Ферзевый гамбит
○ Защита Каро-Канн
○ Свой вариант — напишите в обсуждении`,
    note: 'В Telegram опрос создаётся кнопкой «Прикрепить» → «Опрос». Варианты впишите по одному.',
  },
  {
    file: '07-post-buying',
    title: 'Пост о покупке (без навязчивости)',
    when: 'Первая неделя',
    text: `Как купить тренажёр

Два способа:

1. На сайте, картой — ссылка на скачивание и лицензионный ключ приходят на e-mail автоматически.
2. Лично у автора — напишите ${AUTHOR_TELEGRAM}, подберу под вашу задачу, могу выставить счёт для школы или клуба.

Если сомневаетесь, какой тренажёр нужен — тоже напишите, подскажу. Все демонстрационные разделы на сайте бесплатны.`,
  },
]

const GROUP_RULES = `Правила группы

1. По делу. Вопросы по тренажёрам, разбор партий, помощь с установкой.
2. Без рекламы. Свои каналы, курсы и турниры — только с разрешения автора.
3. Без грубости и политики.
4. Партии для разбора — текстом PGN или скриншотом позиции.
5. Не публикуйте лицензионные ключи и личные данные.

Новости и обновления — в канале. Здесь — общение.`

/* ------------------------------- HTML ----------------------------------- */

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function renderPost(post, index) {
  return `
    <article class="post">
      <h3>${index + 1}. ${escapeHtml(post.title)}</h3>
      <p class="when">Когда: ${escapeHtml(post.when)}</p>
      <div class="copy">
        <div class="copy-head"><button class="copy-btn" type="button" onclick="copyText(this)">Скопировать</button></div>
        <pre>${escapeHtml(post.text)}</pre>
      </div>
      ${post.note ? `<p class="note">${escapeHtml(post.note)}</p>` : ''}
    </article>`
}

function renderHtml() {
  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Telegram-канал для шахматного тренажёра — комплект для запуска</title>
<style>
  :root {
    --bg: #f6f7fa; --card: #fff; --ink: #1c2433; --muted: #5c6a80;
    --accent: #a3721d; --line: #dfe4ec;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; background: var(--bg); color: var(--ink);
    font: 16px/1.65 'Segoe UI', Arial, sans-serif;
  }
  .wrap { max-width: 900px; margin: 0 auto; padding: 32px 20px 80px; }
  header { display: flex; gap: 24px; align-items: center; margin-bottom: 36px; }
  header img { width: 96px; height: 96px; border-radius: 22px; flex: none; }
  h1 { font-size: 1.9rem; margin: 0 0 6px; }
  .lead { color: var(--muted); margin: 0; }
  h2 {
    font-size: 1.35rem; margin: 44px 0 12px; padding-top: 20px;
    border-top: 2px solid var(--line);
  }
  h3 { font-size: 1.08rem; margin: 0 0 4px; }
  .card {
    background: var(--card); border: 1px solid var(--line); border-radius: 14px;
    padding: 22px 24px; margin-bottom: 18px;
  }
  .when { color: var(--muted); font-size: 0.9rem; margin: 0 0 12px; }
  .note { color: var(--muted); font-size: 0.92rem; margin: 10px 0 0; }
  pre {
    white-space: pre-wrap; word-wrap: break-word; margin: 0;
    font: 15px/1.6 Consolas, 'Courier New', monospace;
    background: #f2f4f8; border: 1px solid var(--line); border-radius: 10px;
    padding: 16px;
  }
  .copy { margin-bottom: 4px; }
  /* Кнопка стоит над текстом, а не поверх него: иначе она закрывает
     начало строки в длинных описаниях. */
  .copy-head { display: flex; justify-content: flex-end; margin-bottom: 6px; }
  .copy-btn {
    background: var(--ink); color: #fff; border: 0; border-radius: 8px;
    padding: 6px 14px; font: inherit; font-size: 0.82rem; cursor: pointer;
  }
  .copy-btn:hover { background: var(--accent); }
  ol, ul { padding-left: 22px; }
  li { margin-bottom: 8px; }
  code { background: #eceff5; border-radius: 5px; padding: 1px 6px; font-size: 0.94em; }
  .kv { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 16px 20px; margin-bottom: 12px; }
  .kv b { display: inline-block; min-width: 150px; color: var(--muted); font-weight: 600; }
  img.post-card { width: 100%; border-radius: 12px; border: 1px solid var(--line); }
  .warn { background: #fff7e6; border: 1px solid #f0d9a8; border-radius: 12px; padding: 16px 20px; }
  footer { margin-top: 50px; color: var(--muted); font-size: 0.9rem; }
  @media print { .copy-btn { display: none; } body { background: #fff; } }
</style>
</head>
<body>
<div class="wrap">

  <header>
    <img src="avatar-512.png" alt="Аватар канала">
    <div>
      <h1>Telegram-канал шахматного тренажёра</h1>
      <p class="lead">Комплект для запуска: тексты, оформление и порядок действий. Займёт 10–15 минут.</p>
    </div>
  </header>

  <h2>Что нужно сделать</h2>
  <div class="card">
    <ol>
      <li><b>Аватар.</b> Возьмите файл <code>avatar-512.png</code> из этой папки.</li>
      <li><b>Создайте канал.</b> Telegram → ☰ → «Новый канал». Название, описание и ссылку возьмите ниже.</li>
      <li><b>Создайте группу</b> для обсуждений и привяжите её к каналу (пункт 4).</li>
      <li><b>Опубликуйте 2–3 поста</b> из раздела «Тексты постов». Приветствие закрепите.</li>
      <li><b>Передайте ссылки</b> владельцу сайта — он вставит их в одну строку и всё.</li>
    </ol>
  </div>

  <h2>1. Название и описание канала</h2>
  <div class="kv"><b>Название:</b> ${escapeHtml(CHANNEL_NAME)}</div>
  <div class="copy">
        <div class="copy-head"><button class="copy-btn" type="button" onclick="copyText(this)">Скопировать</button></div>
    <pre>${escapeHtml(CHANNEL_DESCRIPTION)}</pre>
  </div>
  <p class="note">Описание укладывается в лимит Telegram — 255 символов.</p>

  <h3 style="margin-top:22px">Варианты ссылки (@username)</h3>
  <p>Проверьте по порядку — первый свободный и берите. Все латиницей: кириллические двойники
     выглядят как подделка и плохо ищутся.</p>
  <div class="copy">
        <div class="copy-head"><button class="copy-btn" type="button" onclick="copyText(this)">Скопировать</button></div>
    <pre>${escapeHtml(USERNAME_OPTIONS.join('\n'))}</pre>
  </div>
  <p class="note">Если все заняты — добавьте год: <code>@edeon_chess_2026</code></p>

  <h2>2. Аватар</h2>
  <div class="card">
    <p style="margin-top:0">Загружается в «Управление каналом» → нажать на аватар.</p>
    <ul>
      <li><code>avatar-512.png</code> — аватар канала и группы (Telegram обрежет в круг, конь стоит по центру — не пострадает)</li>
      <li><code>avatar-1024.jpg</code> — для соцсетей</li>
      <li><code>avatar.svg</code> — исходник, если понадобится поправить</li>
    </ul>
    <p class="note" style="margin-bottom:0">Стиль совпадает с сайтом: тёмный фон, золотой акцент.
       Фигура — конь из того же набора, что и на шахматной доске.</p>
  </div>

  <h2>3. Группа для обсуждений</h2>
  <div class="kv"><b>Название:</b> ${escapeHtml(GROUP_NAME)}</div>
  <div class="copy">
        <div class="copy-head"><button class="copy-btn" type="button" onclick="copyText(this)">Скопировать</button></div>
    <pre>${escapeHtml(GROUP_DESCRIPTION)}</pre>
  </div>
  <div class="card">
    <ol>
      <li>Telegram → ☰ → «Новая группа». Добавьте любого человека, потом удалите.</li>
      <li><b>Управление группой</b> → «Тип» → <b>Публичная</b> → задайте ссылку.</li>
      <li>Зайдите в канал → <b>Управление каналом</b> → «Обсуждение» → «Привязать группу» → выберите созданную.</li>
    </ol>
    <p class="note" style="margin-bottom:0">После привязки под каждым постом канала появится кнопка «Обсудить».
       Это важно: переписка не смешается с анонсами.</p>
  </div>

  <h2>4. Тексты постов</h2>
  <p>Копируйте кнопкой в правом верхнем углу блока — текст уйдёт целиком, без разметки.
     Эти же тексты лежат отдельными файлами в папке <code>texts</code>.</p>
  ${POSTS.map((post, index) => renderPost(post, index)).join('\n')}

  <h2>5. Правила группы</h2>
  <p>Опубликуйте в группе и закрепите, чтобы не разбираться с беспорядком потом.</p>
  <div class="copy">
        <div class="copy-head"><button class="copy-btn" type="button" onclick="copyText(this)">Скопировать</button></div>
    <pre>${escapeHtml(GROUP_RULES)}</pre>
  </div>

  <h2>6. Картинка для первого поста</h2>
  <div class="card">
    <p style="margin-top:0">Посты с изображением читают заметно чаще. Прикрепите к приветственному посту
       файл <code>post-cover.jpg</code> — он в этой папке.</p>
    <img class="post-card" src="post-cover.jpg" alt="Картинка для первого поста">
  </div>

  <h2>7. Что передать владельцу сайта</h2>
  <div class="card">
    <p style="margin-top:0">Когда канал и группа созданы, отправьте владельцу сайта две ссылки —
       он подставит их в конфигурацию, и они появятся на сайте автоматически.</p>
    <div class="copy">
        <div class="copy-head"><button class="copy-btn" type="button" onclick="copyText(this)">Скопировать</button></div>
      <pre>Ссылка на канал: https://t.me/________
Ссылка на группу: https://t.me/________</pre>
    </div>
    <p class="note" style="margin-bottom:0">Правки по сайту уже внесены: адреса тренажёров переименованы
       (<code>edon</code> → <code>edeon</code>, старые адреса работают как переадресация), а контакт
       на сайте — личный Telegram автора <code>${escapeHtml(AUTHOR_TELEGRAM)}</code>.
       Сайт открывается на своём домене <code>${escapeHtml(SITE_URL)}</code>.</p>
  </div>

  <div class="note">
    <b>Адрес сайта.</b> Сайт открывается на домене <code>${escapeHtml(SITE_URL)}</code> — его можно
    указывать в описании канала, в постах и в приветствии. Если в уже опубликованных постах остался
    прежний адрес, замените его на этот: старые адреса тренажёров при этом не ломаются, они
    переадресуют на новые.
  </div>

  <h2>Чего не делать</h2>
  <ul>
    <li><b>Не заводите только канал.</b> Без группы вопросы пойдут в личку, и в них легко утонуть.
        Канал + группа — самая рабочая схема.</li>
    <li><b>Не публикуйте пять постов в первый день.</b> Лучше закрепить приветствие и один полезный
        разбор, дальше — 1–2 поста в неделю.</li>
    <li><b>Не берите @username с кириллическими двойниками</b> — похоже на подделку.</li>
    <li><b>Не покупайте подписчиков.</b> Мёртвая аудитория вредит охватам, а вернуть их нечем.</li>
  </ul>

  <footer>
    Комплект подготовлен вместе с сайтом-прототипом. Связь: ${escapeHtml(AUTHOR_EMAIL)},
    Telegram ${escapeHtml(AUTHOR_TELEGRAM)}.
  </footer>
</div>

<script>
  function copyText(button) {
    var pre = button.closest('.copy').querySelector('pre')
    var text = pre.innerText
    function done() {
      var original = button.textContent
      button.textContent = 'Скопировано'
      setTimeout(function () { button.textContent = original }, 1500)
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallback(text, done) })
    } else {
      fallback(text, done)
    }
  }
  function fallback(text, done) {
    var area = document.createElement('textarea')
    area.value = text
    document.body.appendChild(area)
    area.select()
    try { document.execCommand('copy'); done() } catch (e) { alert('Скопируйте текст вручную') }
    document.body.removeChild(area)
  }
</script>
</body>
</html>`
}

/* ------------------------------- сборка --------------------------------- */

async function main() {
  await rm(OUT, { recursive: true, force: true })
  await mkdir(TEXTS, { recursive: true })

  console.log('· собираю комплект для Telegram\n')

  // Оформление берём из public/brand — те же файлы, что использует сайт.
  // Если чего-то нет, подсказываем команду сборки.
  const brandFiles = [
    'avatar-512.png',
    'avatar-1024.jpg',
    'avatar.svg',
    'post-cover.jpg',
    'og-image.jpg',
    'post-card.svg',
  ]

  for (const name of brandFiles) {
    const source = join(ROOT, 'public/brand', name)
    if (existsSync(source)) {
      await copyFile(source, join(OUT, name))
      console.log(`  ✓ ${name}`)
    } else {
      console.log(`  ! ${name} не найден — выполните сначала: node scripts/make-brand.mjs`)
    }
  }

  // Тексты отдельными файлами — чтобы копировать без разметки
  const files = []

  files.push(['01-channel-name-and-description.txt', `НАЗВАНИЕ КАНАЛА:
${CHANNEL_NAME}

ОПИСАНИЕ КАНАЛА:
${CHANNEL_DESCRIPTION}

ВАРИАНТЫ ССЫЛКИ (@username) — проверьте по порядку, первый свободный и берите:
${USERNAME_OPTIONS.join('\n')}

Если все заняты, добавьте год: @edeon_chess_2026
`])

  files.push(['02-group-name-and-description.txt', `НАЗВАНИЕ ГРУППЫ:
${GROUP_NAME}

ОПИСАНИЕ ГРУППЫ:
${GROUP_DESCRIPTION}
`])

  POSTS.forEach((post, index) => {
    files.push([
      `post-${post.file}.txt`,
      `${post.title.toUpperCase()}
Когда: ${post.when}
${post.note ? `\nПримечание: ${post.note}\n` : ''}
----------------------------------------

${post.text}
`,
    ])
    void index
  })

  files.push(['group-rules.txt', `${GROUP_RULES}\n`])

  files.push([
    'links-for-website-owner.txt',
    `ЧТО ПЕРЕДАТЬ ВЛАДЕЛЬЦУ САЙТА

Когда канал и группа созданы, отправьте ему две ссылки:

Ссылка на канал: https://t.me/________
Ссылка на группу: https://t.me/________

Он подставит их в настройки, и они появятся на сайте автоматически —
в подвале, на странице «Контакты» и на главной.

ЧТО УЖЕ СДЕЛАНО ПО ПРОСЬБАМ ОТ КАНАЛА

1. Адреса тренажёров переименованы: edon → edeon.
   Новые адреса: #/trainers/edeon-debuty-2026, #/trainers/edeon-kombi-2026,
   #/trainers/edeon-pozicii. Старые адреса (edon-…) работают как переадресация,
   поэтому ссылки в уже опубликованных постах не ломаются.
2. Контакт на сайте — личный Telegram автора ${AUTHOR_TELEGRAM}.
   На аккаунт шашечной линейки сайт больше не ведёт.

ОСТАЛОСЬ ОДНО

3. Сайт уже открывается на своём домене ${SITE_URL} — если в опубликованных
   постах или в описании канала остался прежний адрес, замените его на этот.
`,
  ])

  for (const [name, content] of files) {
    await writeFile(join(TEXTS, name), content, 'utf8')
  }
  console.log(`  ✓ texts/ — ${files.length} файлов с текстами`)

  // Инструкция в двух видах: HTML для чтения, TXT как запасной вариант
  await writeFile(join(OUT, 'README.html'), renderHtml(), 'utf8')
  console.log('  ✓ README.html — инструкция (открывается двойным щелчком)')

  const plain = [
    'TELEGRAM-КАНАЛ ШАХМАТНОГО ТРЕНАЖЁРА',
    'Комплект для запуска',
    '='.repeat(50),
    '',
    'Откройте README.html — там всё с картинками и кнопками «Скопировать».',
    'Этот файл — запасной вариант, если браузера под рукой нет.',
    '',
    'ЧТО СДЕЛАТЬ',
    '1. Аватар — файл avatar-512.png',
    '2. Создать канал: Telegram → ☰ → «Новый канал»',
    '3. Создать группу и привязать её к каналу',
    '4. Опубликовать 2-3 поста из папки texts',
    '5. Передать ссылки владельцу сайта',
    '',
    'НАЗВАНИЕ КАНАЛА: ' + CHANNEL_NAME,
    '',
    'ОПИСАНИЕ КАНАЛА:',
    CHANNEL_DESCRIPTION,
    '',
    'ВАРИАНТЫ ССЫЛКИ:',
    ...USERNAME_OPTIONS,
    '',
    'НАЗВАНИЕ ГРУППЫ: ' + GROUP_NAME,
    '',
    'ОПИСАНИЕ ГРУППЫ:',
    GROUP_DESCRIPTION,
    '',
    'ФАЙЛЫ В ПАПКЕ:',
    '  README.html      — инструкция с кнопками копирования',
    '  README.txt       — этот файл',
    '  avatar-512.png   — аватар для канала и группы',
    '  avatar-1024.jpg  — для соцсетей',
    '  avatar.svg       — исходник',
    '  post-cover.jpg   — картинка для первого поста',
    '  texts/           — все тексты отдельными файлами',
    '',
    'Связь: ' + AUTHOR_EMAIL + ', Telegram ' + AUTHOR_TELEGRAM,
    '',
  ].join('\n')

  await writeFile(join(OUT, 'README.txt'), plain, 'utf8')
  console.log('  ✓ README.txt — та же инструкция текстом')

  console.log(`\n✓ Комплект готов: ${OUT}`)
  console.log('\nОсталось упаковать в архив:')
  console.log('  Compress-Archive -Path telegram-handoff\\* -DestinationPath telegram-handoff.zip')
}

main().catch((error) => {
  console.error('Ошибка сборки комплекта:', error)
  process.exitCode = 1
})
