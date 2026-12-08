import type { PaymentMode } from '../config'
import { payment } from '../config'

export interface CartLine {
  trainerId: string
  slug: string
  title: string
  price: number
  quantity: number
}

export interface OrderDraft {
  customerName: string
  email: string
  telegram: string
  comment: string
}

export interface OrderResult {
  ok: boolean
  /** Номер заказа во внутренней нумерации. */
  orderId: string
  /** Куда отправить пользователя для оплаты. В demo-режиме — null. */
  paymentUrl: string | null
  mode: PaymentMode
  message: string
}

/**
 * Провайдер оплаты — тонкий интерфейс, чтобы заменить демо на реальный
 * эквайринг без переписывания интерфейса корзины.
 *
 * При миграции на боевой backend: реализуйте такой же объект с вызовом
 * POST /api/checkout и верните paymentUrl от ЮKassa/Stripe.
 */
export interface PaymentProvider {
  readonly mode: PaymentMode
  readonly title: string
  createPayment(order: {
    lines: CartLine[]
    total: number
    draft: OrderDraft
  }): Promise<OrderResult>
}

function makeOrderId(): string {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '')
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase()
  return `ED-${stamp}-${rand}`
}

/** Демонстрационный провайдер: имитирует успешное создание платежа. */
export const demoProvider: PaymentProvider = {
  mode: 'demo',
  title: 'Демонстрационная оплата',
  async createPayment({ total, draft }) {
    // Небольшая задержка, чтобы был виден процесс оформления.
    await new Promise((resolve) => setTimeout(resolve, 700))
    const orderId = makeOrderId()
    return {
      ok: true,
      orderId,
      paymentUrl: null,
      mode: 'demo',
      message:
        `Демо-режим: заказ ${orderId} на сумму ${total} ₽ принят. ` +
        `Реальное списание не производилось. Данные заказа: ${draft.customerName} <${draft.email}>.`,
    }
  },
}

/**
 * Заготовка боевого провайдера: обращается к вашему backend,
 * который уже общается с ЮKassa. Ключи магазина живут только на сервере.
 */
function createBackendProvider(mode: Exclude<PaymentMode, 'demo'>, title: string): PaymentProvider {
  return {
    mode,
    title,
    async createPayment({ lines, total, draft }) {
      const orderId = makeOrderId()
      try {
        const response = await fetch(payment.checkoutEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode, orderId, lines, total, draft }),
        })
        if (!response.ok) {
          return {
            ok: false,
            orderId,
            paymentUrl: null,
            mode,
            message: `Платёжный сервис ответил ошибкой ${response.status}. Свяжитесь с нами по e-mail.`,
          }
        }
        const data = (await response.json()) as { paymentUrl?: string }
        return {
          ok: true,
          orderId,
          paymentUrl: data.paymentUrl ?? null,
          mode,
          message: 'Платёж создан, переходим на страницу оплаты.',
        }
      } catch {
        return {
          ok: false,
          orderId,
          paymentUrl: null,
          mode,
          message:
            'Не удалось связаться с платёжным сервисом. ' +
            'Заказ можно оформить письмом на e-mail — мы выставим счёт вручную.',
        }
      }
    },
  }
}

export function getProvider(): PaymentProvider {
  switch (payment.mode) {
    case 'yookassa':
      return createBackendProvider('yookassa', 'Оплата картой (ЮKassa)')
    case 'stripe':
      return createBackendProvider('stripe', 'Оплата картой (Stripe)')
    default:
      return demoProvider
  }
}
