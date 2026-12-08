/**
 * Единая точка настройки прототипа.
 *
 * Всё, что заказчик захочет поменять (контакты, цены, режим оплаты),
 * собрано здесь — при миграции на другую платформу этот файл
 * превращается в переменные окружения / настройки CMS.
 */

export const site = {
  title: 'Шахматный тренажёр',
  author: 'Василий Наумик',
  tagline: 'Дебюты, комбинации, позиции — от новичка до гроссмейстера',
  copyrightFrom: 2016,
} as const

/**
 * Контакты для личной покупки и вопросов.
 *
 * TODO(заказчик): проверить актуальность перед публикацией.
 *
 * Поля channel и chat пока пустые — сайт их просто не показывает, битых
 * ссылок нет. Как только создадите канал и группу в Telegram, впишите адреса
 * вида 'https://t.me/имя' и выполните npm run deploy.
 * Готовые тексты для канала — в data/telegram/README.md.
 */
export const contacts = {
  email: 'vasily.naumik@gmail.com',

  /** Личный аккаунт автора — для покупки и вопросов напрямую. */
  telegram: '@edeonshashki',
  telegramUrl: 'https://t.me/edeonshashki',

  /** Канал с новостями и разборами. Пусто — блок скрыт. */
  channel: '',
  channelLabel: '@edeon_chess',

  /** Группа для обсуждений. Пусто — блок скрыт. */
  chat: '',
  chatLabel: '@edeon_chess_chat',

  emailSubject: 'Покупка шахматного тренажёра',
} as const

/** Показывать ли блоки сообщества (канал и группа заведены). */
export const hasCommunity = contacts.channel.length > 0 || contacts.chat.length > 0

/**
 * Режим оплаты.
 *
 * 'demo'      — прототип: заказ оформляется, оплата эмулируется
 *               (никуда не уходят деньги, заказ сохраняется локально).
 * 'yookassa'  — боевой приём платежей ЮKassa через собственный backend
 *               (нужны shopId/secretKey на сервере, в браузер их класть нельзя).
 * 'stripe'    — боевой приём платежей Stripe через собственный backend.
 *
 * Переключается переменной окружения VITE_PAYMENT_MODE при сборке.
 *
 * ⚠️ БЕЗОПАСНОСТЬ. Репозиторий публичный, и всё, что начинается с VITE_,
 * Vite встраивает прямо в JS-бандл — эти значения увидит любой посетитель
 * в DevTools. Поэтому здесь допустимы только публичные настройки (адреса,
 * режимы). Секретные ключи магазина (secretKey, sk_live_...) храните
 * в переменных окружения backend'а без префикса VITE_ — они не должны
 * попадать ни сюда, ни в .env.local, ни тем более в git.
 */
export type PaymentMode = 'demo' | 'yookassa' | 'stripe'

export const payment = {
  mode: (import.meta.env.VITE_PAYMENT_MODE as PaymentMode | undefined) ?? 'demo',

  /**
   * Адрес backend-эндпоинта, который создаёт платёж и возвращает ссылку
   * на оплату. Прототипу не нужен: в режиме 'demo' он не вызывается.
   * Пример контракта: POST /api/checkout -> { paymentUrl: string }
   */
  checkoutEndpoint: (import.meta.env.VITE_CHECKOUT_ENDPOINT as string | undefined) ?? '/api/checkout',

  currency: 'RUB' as const,
  currencySymbol: '₽',
} as const

export const delivery = {
  /** Как передаётся тренажёр после оплаты. */
  text: 'После оплаты на e-mail приходит ссылка на скачивание тренажёра и лицензионный ключ. Установка не требует интернета.',
  refundDays: 14,
} as const
