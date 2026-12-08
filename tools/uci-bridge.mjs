#!/usr/bin/env node
/**
 * UCI-мост: соединяет нативный шахматный движок с сайтом в браузере.
 *
 * Зачем: браузер не умеет запускать .exe, а многие сильные движки
 * (lc0, Komodo, Stockfish, Berserk, своя сборка) — обычные исполняемые файлы.
 * Мост запускает движок локально и отдаёт его по WebSocket, говоря на UCI.
 *
 * Запуск:
 *   node tools/uci-bridge.mjs "C:\engines\stockfish.exe"
 *   node tools/uci-bridge.mjs "C:\engines\lc0.exe" --weights "C:\nn\weights.pb.gz"
 *   node tools/uci-bridge.mjs "C:\engines\stockfish.exe" --port 9000
 *
 * Параметры:
 *   --port N      порт (по умолчанию 8765)
 *   --host H      адрес прослушивания (по умолчанию 127.0.0.1 — только локально)
 *   --weights P   аргумент --weights для lc0 и подобных
 *   --             всё после этого передаётся движку как есть
 *
 * Дальше в интерфейсе сайта: «Игра движков» → «Мои движки» → «По WebSocket» →
 * ws://127.0.0.1:8765
 *
 * Зависимость: ws (установлена как devDependency).
 */

import { spawn } from 'node:child_process'
import process from 'node:process'
import { WebSocketServer } from 'ws'

function parseArgs(argv) {
  const options = { port: 8765, host: '127.0.0.1', enginePath: null, engineArgs: [] }
  const rest = []
  let passthrough = false

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (passthrough) {
      rest.push(arg)
      continue
    }
    if (arg === '--') {
      passthrough = true
    } else if (arg === '--port') {
      options.port = Number(argv[++index])
    } else if (arg === '--host') {
      options.host = argv[++index] ?? options.host
    } else if (arg === '--weights') {
      const value = argv[++index]
      if (value) options.engineArgs.push('--weights', value)
    } else if (!options.enginePath) {
      options.enginePath = arg
    } else {
      rest.push(arg)
    }
  }

  options.engineArgs.push(...rest)
  return options
}

const options = parseArgs(process.argv.slice(2))

if (!options.enginePath) {
  console.error('Укажите путь к движку. Пример:')
  console.error('  node tools/uci-bridge.mjs "C:\\engines\\stockfish.exe"')
  process.exit(1)
}

if (!Number.isFinite(options.port) || options.port <= 0) {
  console.error('Некорректный порт')
  process.exit(1)
}

console.log(`Запускаю движок: ${options.enginePath} ${options.engineArgs.join(' ')}`.trim())

const engine = spawn(options.enginePath, options.engineArgs, {
  stdio: ['pipe', 'pipe', 'pipe'],
  windowsHide: true,
})

engine.on('error', (error) => {
  console.error('Не удалось запустить движок:', error.message)
  process.exit(1)
})

engine.stderr.on('data', (chunk) => {
  process.stderr.write(`[движок] ${chunk}`)
})

engine.on('exit', (code) => {
  console.log(`Движок завершился с кодом ${code}. Останавливаю мост.`)
  process.exit(0)
})

const wss = new WebSocketServer({ host: options.host, port: options.port })

/** Подключённые вкладки браузера. */
const clients = new Set()

function broadcast(line) {
  for (const client of clients) {
    if (client.readyState === 1) client.send(`${line}\n`)
  }
}

/**
 * Разбираем поток движка на строки. UCI — построчный протокол,
 * но ответ может прийти склеенным, поэтому держим буфер.
 */
let stdoutBuffer = ''
engine.stdout.on('data', (chunk) => {
  stdoutBuffer += chunk.toString('utf8')
  let newlineIndex = stdoutBuffer.indexOf('\n')
  while (newlineIndex >= 0) {
    const line = stdoutBuffer.slice(0, newlineIndex).trim()
    stdoutBuffer = stdoutBuffer.slice(newlineIndex + 1)
    if (line) broadcast(line)
    newlineIndex = stdoutBuffer.indexOf('\n')
  }
})

wss.on('connection', (socket, request) => {
  clients.add(socket)
  console.log(`Подключился браузер (${request.socket.remoteAddress}). Всего: ${clients.size}`)

  // Новый клиент начинает с чистого листа — просим движок представиться.
  socket.send('uci\n')

  let buffer = ''
  socket.on('message', (data) => {
    buffer += data.toString('utf8')
    let newlineIndex = buffer.indexOf('\n')
    while (newlineIndex >= 0) {
      const command = buffer.slice(0, newlineIndex).trim()
      buffer = buffer.slice(newlineIndex + 1)
      if (command) {
        if (command === 'quit') {
          socket.close()
        } else {
          engine.stdin.write(`${command}\n`)
        }
      }
      newlineIndex = buffer.indexOf('\n')
    }
  })

  socket.on('close', () => {
    clients.delete(socket)
    console.log(`Браузер отключился. Осталось: ${clients.size}`)
  })

  socket.on('error', (error) => {
    console.error('Ошибка соединения:', error.message)
    clients.delete(socket)
  })
})

console.log(`\nМост готов: ws://${options.host}:${options.port}`)
console.log('В интерфейсе сайта выберите «Игра движков» → «Мои движки» → «По WebSocket».')
console.log('Остановить: Ctrl+C\n')

process.on('SIGINT', () => {
  console.log('\nОстанавливаю мост…')
  engine.stdin.write('quit\n')
  engine.kill()
  wss.close()
  process.exit(0)
})
