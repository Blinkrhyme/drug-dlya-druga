import {
  CalendarDays,
  Check,
  CheckCircle2,
  MapPin,
  PackageCheck,
  ShieldCheck,
  ShoppingBasket,
  Wallet,
} from 'lucide-react'
import type { Product, PublicBasket, PublicItem } from '../domain/model'
import { formatMoney, fundingPercent, lineTotal } from '../domain/money'
import { Badge, Button, Card, Checkbox, Progress, QuantityStepper } from './primitives'
import { referenceLabel } from './format'
import { FoodArt } from './food-art'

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
  name = '',
}: {
  category: Product['category']
  large?: boolean
  name?: string
}) {
  return (
    <div
      className={`product-illustration product-illustration--${category} ${large ? 'product-illustration--large' : ''}`}
      aria-hidden="true"
    >
      <FoodArt name={name} category={category} />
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
    <Card className={`product-card ${quantity > 0 ? 'product-card--selected' : ''}`}>
      <ProductIllustration name={product.name} category={product.category} large />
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
export function BasketCard({
  basket,
  onOpen,
  featured = false,
}: {
  basket: PublicBasket
  onOpen: () => void
  featured?: boolean
}) {
  const near = fundingPercent(basket.fundedKopecks, basket.totalKopecks) >= 70
  const available = basket.items.filter((item) => item.availableQuantity > 0)
  return (
    <Card
      className={`basket-card ${featured ? 'basket-card--featured' : ''} ${near ? 'basket-card--near' : ''}`}
    >
      <div className="basket-cover">
        <div className="spread">
          <span className="basket-location">
            <MapPin size={16} aria-hidden="true" />
            {basket.city}
          </span>
          {near && <Badge tone="success">Почти собрана</Badge>}
        </div>
        <div className="basket-still-life" aria-hidden="true">
          {(available.length ? available : basket.items).slice(0, 3).map((item) => (
            <FoodArt key={item.id} name={item.name} />
          ))}
        </div>
        <span className="basket-cover-caption">
          <ShoppingBasket size={16} aria-hidden="true" />
          Позиций в корзине: {basket.items.length}
        </span>
      </div>
      <div className="basket-body stack">
        <div>
          <h3>Корзина №{referenceLabel(basket.id)}</h3>
          <p className="muted small">Нужные продукты для повседневной жизни</p>
        </div>
        <div className="verification-marks">
          {basket.identityVerified && (
            <Badge tone="success">
              <ShieldCheck size={14} aria-hidden="true" /> Личность проверена
            </Badge>
          )}
          {basket.needVerified && <Badge tone="success">Потребность подтверждена</Badge>}
          {!basket.identityVerified && !basket.needVerified && <Badge>Без отметки проверки</Badge>}
        </div>
        <ul className="basket-preview" aria-label="Нужные продукты">
          {available.slice(0, 3).map((item) => (
            <li key={item.id}>
              <span>{item.name}</span>
              <strong>× {item.availableQuantity}</strong>
            </li>
          ))}
        </ul>
        <Progress funded={basket.fundedKopecks} total={basket.totalKopecks} />
        <div className="basket-action spread">
          <div className="small">
            <strong>Нужно ещё {formatMoney(basket.totalKopecks - basket.fundedKopecks)}</strong>
            <br />
            <span className="muted">
              {basket.items.some((item) => item.availableQuantity > 0)
                ? 'Можно помочь одним продуктом'
                : 'Товары пока недоступны для выбора'}
            </span>
          </div>
          <Button variant={near ? 'primary' : 'secondary'} onClick={onOpen}>
            Состав корзины
          </Button>
        </div>
        <div className="spread">
          <span className="small muted">
            <CalendarDays size={16} aria-hidden="true" /> До{' '}
            {new Intl.DateTimeFormat('ru-RU', {
              day: 'numeric',
              month: 'long',
              timeZone: 'Europe/Moscow',
            }).format(new Date(basket.deadline))}
          </span>
        </div>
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
    ['Тестовый платёж подтверждён', 'Средства закреплены за выбранными товарами'],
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

export function MetricCard({
  label,
  amount,
  description,
  kind = 'reserved',
}: {
  label: string
  amount: number
  description?: string
  kind?: 'reserved' | 'confirmed' | 'assembled' | 'issued' | 'residual'
}) {
  const Icon = kind === 'issued' ? CheckCircle2 : kind === 'assembled' ? PackageCheck : Wallet
  return (
    <Card className="metric stack">
      <div className={`metric-icon metric-icon--${kind}`}>
        <Icon size={20} aria-hidden="true" />
      </div>
      <h2 className="small">{label}</h2>
      <span className="money">{formatMoney(amount)}</span>
      {description && <p className="muted small">{description}</p>}
    </Card>
  )
}
