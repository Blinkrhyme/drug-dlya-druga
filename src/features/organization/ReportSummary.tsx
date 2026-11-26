import { formatMoney } from '../../domain/money'
import { Card } from '../../ui/primitives'
import type { Report } from './report-export'

export function ReportSummary({ data, compact = false }: { data: Report; compact?: boolean }) {
  const metrics: [string, number, string][] = [
    ['Обещано / зарезервировано', data.promisedKopecks, 'Ожидает подтверждения тестового платежа'],
    ['Платежи подтверждены', data.confirmedKopecks, 'Взносы учтены за конкретными продуктами'],
    [
      'Заказы собраны',
      data.assembledKopecks,
      `Заказов: ${data.assembledOrderCount}. Готовы к выдаче или уже выданы`,
    ],
    [
      'Фактически выдано в демо',
      data.issuedKopecks,
      `Подтверждённых выдач: ${data.issuedOrderCount}`,
    ],
    ['Остатки обработаны', data.residualKopecks, 'Учтены по выбранным заранее правилам'],
  ]
  return (
    <div className="metric-grid metric-grid--report">
      {metrics
        .filter((_, index) => !compact || [1, 3, 4].includes(index))
        .map(([label, amount, description]) => (
          <Card key={label} className="metric stack">
            <h2 className="small">{label}</h2>
            <span className="money">{formatMoney(amount)}</span>
            {!compact && <p className="muted small">{description}</p>}
          </Card>
        ))}
    </div>
  )
}
