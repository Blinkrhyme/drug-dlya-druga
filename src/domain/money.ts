export function assertNonNegativeInteger(value: number): void {
  if (!Number.isSafeInteger(value) || value < 0)
    throw new RangeError('Ожидается неотрицательное целое число')
}

export function lineTotal(unitPriceKopecks: number, quantity: number): number {
  assertNonNegativeInteger(unitPriceKopecks)
  assertNonNegativeInteger(quantity)
  const total = unitPriceKopecks * quantity
  assertNonNegativeInteger(total)
  return total
}

export function sumMoney(values: number[]): number {
  return values.reduce((sum, value) => {
    assertNonNegativeInteger(value)
    const total = sum + value
    assertNonNegativeInteger(total)
    return total
  }, 0)
}

export function fundingPercent(funded: number, total: number): number {
  assertNonNegativeInteger(funded)
  assertNonNegativeInteger(total)
  return total === 0 ? 0 : Math.min(100, Math.round((funded / total) * 100))
}

export function formatMoney(kopecks: number): string {
  assertNonNegativeInteger(kopecks)
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    minimumFractionDigits: kopecks % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(kopecks / 100)
}
