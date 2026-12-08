import { payment } from '../config'

/** 1 990 ₽ */
export function formatPrice(value: number): string {
  return `${value.toLocaleString('ru-RU')} ${payment.currencySymbol}`
}

/** 8 декабря 2026 */
export function formatDate(value: string | number | Date): string {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
}

/** «2026» → «2026 » — для сортировки матчей от последнего. */
export function sortByYearDesc<T extends { year: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => b.year - a.year)
}

export function plural(count: number, one: string, few: string, many: string): string {
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few
  return many
}

export function gamesLabel(count: number): string {
  return `${count} ${plural(count, 'партия', 'партии', 'партий')}`
}
