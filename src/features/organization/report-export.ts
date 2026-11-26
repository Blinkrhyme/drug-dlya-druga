import type { reportingTotals } from '../../domain/views'
type Success<T> = T extends { ok: true; value: infer V } ? V : never
export type Report = Success<ReturnType<typeof reportingTotals>>
export function reportCSV(data: Report) {
  const rows: (string | number)[][] = [
    ['Показатель', 'Копейки'],
    ['Обещано', data.promisedKopecks],
    ['Подтверждено', data.confirmedKopecks],
    ['Собранные заказы', data.assembledKopecks],
    ['Выдано', data.issuedKopecks],
    ['Остатки обработаны', data.residualKopecks],
    ['Остатки ожидают', data.pendingResidualKopecks],
    [],
    ['Заказ', 'Заявка', 'Статус', 'Стоимость, копейки', 'Подтверждение выдачи'],
    ...data.orders.map((order) => [
      order.id,
      order.requestId,
      order.status,
      order.amountKopecks,
      order.issuedAt ?? '',
    ]),
    [],
    ['Заявка', 'Город', 'Статус'],
    ...data.requests.map((request) => [request.id, request.city, request.status]),
    [],
    ['Остаток, копейки', 'Политика', 'Статус'],
    ...data.residuals.map((entry) => [entry.amountKopecks, entry.policy, entry.status]),
  ]
  return (
    '\ufeff' +
    rows
      .map((row) =>
        row
          .map(
            (value) =>
              `"${String(value)
                .replace(/^[=+@-]/, "'$&")
                .replaceAll('"', '""')}"`,
          )
          .join(';'),
      )
      .join('\r\n')
  )
}
export function downloadCSV(data: Report) {
  const url = URL.createObjectURL(new Blob([reportCSV(data)], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'drug-dlya-druga-demo-report.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
