/// <reference types="vite/client" />

/**
 * Описание переменных окружения, которые читает прототип.
 * Значения задаются при сборке: VITE_PAYMENT_MODE=demo|yookassa|stripe
 */
interface ImportMetaEnv {
  readonly VITE_PAYMENT_MODE?: 'demo' | 'yookassa' | 'stripe'
  readonly VITE_CHECKOUT_ENDPOINT?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
