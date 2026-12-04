type MoneyInput = string | number | null | undefined

function toCents(value: MoneyInput): number {
  if (value === null || value === undefined || value === '') return 0
  const parsed = Number(value)
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : 0
}

/** Soma valores monetários em centavos e devolve "0.00" se não houver nada. */
export function sumMoney(values: MoneyInput[]): string {
  const cents = values.reduce<number>((acc, value) => acc + toCents(value), 0)
  return (cents / 100).toFixed(2)
}

/** Normaliza para 2 casas; null quando não há valor. */
export function moneyString(value: MoneyInput): string | null {
  if (value === null || value === undefined || value === '') return null
  return (toCents(value) / 100).toFixed(2)
}
