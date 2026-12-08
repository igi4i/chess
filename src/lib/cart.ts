import { useCallback, useEffect, useSyncExternalStore } from 'react'

export interface CartLine {
  trainerId: string
  slug: string
  title: string
  price: number
  quantity: number
}

const STORAGE_KEY = 'chess-trainer-cart-v1'

/**
 * Корзина как маленький внешний стор.
 * Нужна и шапке (счётчик), и страницам (список) — поэтому не прячем её в React-контекст,
 * а держим рядом с localStorage. При миграции на backend меняются только четыре функции
 * addItem/removeItem/setQuantity/clearCart.
 */
let state: CartLine[] = readFromStorage()
const listeners = new Set<() => void>()

function readFromStorage(): CartLine[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as CartLine[]
    return Array.isArray(parsed)
      ? parsed.filter(
          (line) =>
            typeof line?.trainerId === 'string' &&
            typeof line?.price === 'number' &&
            typeof line?.quantity === 'number',
        )
      : []
  } catch {
    return []
  }
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    /* приватный режим браузера — корзина просто не сохранится */
  }
}

function emit() {
  for (const listener of listeners) listener()
}

export function addItem(line: Omit<CartLine, 'quantity'>, quantity = 1): void {
  const existing = state.find((item) => item.trainerId === line.trainerId)
  state = existing
    ? state.map((item) =>
        item.trainerId === line.trainerId ? { ...item, quantity: item.quantity + quantity } : item,
      )
    : [...state, { ...line, quantity }]
  persist()
  emit()
}

export function removeItem(trainerId: string): void {
  state = state.filter((item) => item.trainerId !== trainerId)
  persist()
  emit()
}

export function setQuantity(trainerId: string, quantity: number): void {
  state =
    quantity <= 0
      ? state.filter((item) => item.trainerId !== trainerId)
      : state.map((item) => (item.trainerId === trainerId ? { ...item, quantity } : item))
  persist()
  emit()
}

export function clearCart(): void {
  state = []
  persist()
  emit()
}

export function getCart(): CartLine[] {
  return state
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Синхронизация между вкладками браузера. */
export function useCartSync(): void {
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return
      state = readFromStorage()
      emit()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])
}

export function useCart() {
  const lines = useSyncExternalStore(subscribe, getCart, getCart)

  const total = lines.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const count = lines.reduce((sum, item) => sum + item.quantity, 0)

  return {
    lines,
    total,
    count,
    add: useCallback(addItem, []),
    remove: useCallback(removeItem, []),
    setQuantity: useCallback(setQuantity, []),
    clear: useCallback(clearCart, []),
  }
}
