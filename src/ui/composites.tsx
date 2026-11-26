import {
  CalendarDays,
  Check,
  Leaf,
  Milk,
  Package,
  ShieldCheck,
  ShoppingBasket,
  Wheat,
} from 'lucide-react'
import type { Product, PublicBasket, PublicItem } from '../domain/model'
import { formatMoney, lineTotal } from '../domain/money'
import { Badge, Button, Card, Checkbox, Progress, QuantityStepper } from './primitives'
import { referenceLabel } from './format'

export function Brand() {
  return (
    <span className="brand">
      <svg width="40" height="40" viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path
          d="M24 42C17 34 4 28 4 16 4 3 20 3 24 15 28 3 44 3 44 16c0 12-13 18-20 26Z"
          fill="currentColor"
        />
        <path
          d="M24 16v23M13 15l11 12 11-12"
          stroke="#EAFBDC"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      <span>
        Друг
        <br />
        для друга
      </span>
    </span>
  )
}
export function ProductIllustration({
  category,
  large = false,
}: {
  category: Product['category']
  large?: boolean
}) {
  const Icon = category === 'grains' ? Wheat : category === 'dairy' ? Milk : Package
  return (
    <div
      className={`product-illustration product-illustration--${category} ${large ? 'product-illustration--large' : ''}`}
      aria-hidden="true"
    >
      <Icon size={large ? 64 : 32} strokeWidth={1.35} />
    </div>
  )
}
export function ProductCard({
  product,
  quantity,
  onChange,
  max = 8,
}: {
  product: Product
  quantity: number
  onChange: (quantity: number) => void
  max?: number
}) {
  return (
    <Card className="product-card">
      <ProductIllustration category={product.category} large />
      <div>
        <h3>{product.name}</h3>
        <p className="muted small">{product.pack} · Демо-товар</p>
      </div>
      <div className="spread">
        <span className="money">{formatMoney(product.unitPriceKopecks)}</span>
        <QuantityStepper value={quantity} onChange={onChange} label={product.name} max={max} />
      </div>
    </Card>
  )
}
export function BasketCard({ basket, onOpen }: { basket: PublicBasket; onOpen: () => void }) {
  return (
    <Card className="basket-card">
      <div className="spread">
        <div className="basket-art" aria-hidden="true">
          <ShoppingBasket size={36} strokeWidth={1.4} />
          <Leaf size={18} />
        </div>
        <div className="cluster">
          {basket.identityVerified && (
            <Badge tone="success">
              <ShieldCheck size={14} aria-hidden="true" /> Личность проверена
            </Badge>
          )}
          {basket.needVerified && <Badge tone="success">Потребность подтверждена</Badge>}
          {!basket.identityVerified && !basket.needVerified && <Badge>Без отметки проверки</Badge>}
        </div>
      </div>
      <div>
        <h3>Корзина №{referenceLabel(basket.id)}</h3>
        <p className="muted">Продуктовая помощь · {basket.city}</p>
      </div>
      <ul className="basket-preview" aria-label="Нужные продукты">
        {basket.items
          .filter((item) => item.availableQuantity > 0)
          .slice(0, 3)
          .map((item) => (
            <li key={item.id}>
              <span>{item.name}</span>
              <strong>× {item.availableQuantity}</strong>
            </li>
          ))}
      </ul>
      <p className="small">
        <strong>Нужно ещё {formatMoney(basket.totalKopecks - basket.fundedKopecks)}</strong>
        <br />
        <span className="muted">
          {basket.items.some((item) => item.availableQuantity > 0)
            ? 'Можно помочь одним продуктом'
            : 'Товары пока недоступны для выбора'}
        </span>
      </p>
      <Progress funded={basket.fundedKopecks} total={basket.totalKopecks} />
      <div className="spread">
        <span className="small muted">
          <CalendarDays size={16} aria-hidden="true" /> До{' '}
          {new Intl.DateTimeFormat('ru-RU', {
            day: 'numeric',
            month: 'long',
            timeZone: 'Europe/Moscow',
          }).format(new Date(basket.deadline))}
        </span>
        <Button variant="secondary" onClick={onOpen}>
          Состав корзины
        </Button>
      </div>
    </Card>
  )
}
export function ItemRow({
  item,
  checked,
  onChange,
}: {
  item: PublicItem
  checked: boolean
  onChange: (value: boolean) => void
}) {
  const available = item.quantity - item.fundedQuantity
  return (
    <div className={`item-row ${available === 0 ? 'item-row--funded' : ''}`}>
      <Checkbox
        label={
          <>
            <strong>{item.name}</strong>
            <span className="muted small">
              {item.pack} × {item.quantity}
            </span>
          </>
        }
        checked={checked}
        disabled={available === 0}
        onChange={(event) => onChange(event.target.checked)}
      />
      <div className="item-row-price">
        <span className="money">
          {formatMoney(lineTotal(item.unitPriceKopecks, available || item.quantity))}
        </span>
        <Badge
          tone={available === 0 ? 'neutral' : item.priority === 'essential' ? 'warning' : 'success'}
        >
          {available === 0
            ? 'Оплачено в демо'
            : item.priority === 'essential'
              ? 'Необходимо'
              : 'Желательно'}
        </Badge>
      </div>
    </div>
  )
}
export function Timeline({ current }: { current: number }) {
  const steps = [
    ['Тестовый платёж подтверждён', 'Финансирование учтено, товары ещё не выданы'],
    ['Заказ собран', 'Состав, наличие и цена проверены'],
    ['Готов к выдаче', 'Получателю доступен тестовый код'],
    ['Получение подтверждено', 'Факт выдачи зафиксирован отдельно'],
  ]
  return (
    <ol className="timeline" aria-label="Путь помощи">
      {steps.map(([title, description], index) => (
        <li
          key={title}
          className={index <= current ? 'is-complete' : ''}
          aria-current={index === current ? 'step' : undefined}
        >
          <span className="timeline-marker" aria-hidden="true">
            {index <= current ? <Check size={16} /> : <span />}
          </span>
          <div>
            <strong>{title}</strong>
            <p className="muted small">{description}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}
