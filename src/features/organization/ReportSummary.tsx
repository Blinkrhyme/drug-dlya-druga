import { MetricCard } from '../../ui/composites'
import type { Report } from './report-export'

export function ReportSummary({ data, compact = false }: { data: Report; compact?: boolean }) {
  const kinds = ['reserved', 'confirmed', 'assembled', 'issued', 'residual'] as const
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
        .map(([label, amount, description], index) => ({
          label,
          amount,
          description,
          kind: kinds[index]!,
          index,
        }))
        .filter(({ index }) => !compact || [1, 3, 4].includes(index))
        .map(({ label, amount, description, kind }) => (
          <MetricCard
            key={label}
            label={label}
            amount={amount}
            description={compact ? undefined : description}
            kind={kind}
          />
        ))}
    </div>
  )
}
