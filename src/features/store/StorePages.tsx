import { useCallback, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useBusiness } from '../../app/business-context'
import { unwrap, useApiQuery } from '../../app/use-api-query'
import type { AidApplicationPort } from '../../domain/ports'
import type { CatalogData } from '../../domain/core-model'
import { formatMoney, sumMoney } from '../../domain/money'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  LinkButton,
  Notice,
  Select,
} from '../../ui/primitives'
import { BackLink, PageHeader, QueryState, StatusBadge } from '../shared'
import { parseRubles, referenceLabel } from '../format'

export function StoreOrders() {
  const { actor, ui } = useBusiness()
  const query = useApiQuery(
    useCallback(
      async (api: AidApplicationPort) => ({
        ready: unwrap(await api.readyRequests(actor, ui.storeId)),
        orders: unwrap(await api.storeOrders(actor, ui.storeId)),
      }),
      [actor, ui.storeId],
    ),
  )
  return (
    <>
      <PageHeader
        title="Заказы магазина"
        description="Тестовая сборка и выдача. Социальные обстоятельства и личность благотворителей магазину не передаются."
        action={
          <LinkButton to="/store/pickup" variant="secondary">
            Проверить код выдачи
          </LinkButton>
        }
      />
      {!query.data ? (
        <QueryState error={query.error} retry={query.retry} />
      ) : (
        <>
          <h2>Готовы к оформлению</h2>
          {query.data.ready.length ? (
            <div className="workspace-grid">
              {query.data.ready.map((request) => (
                <Card key={request.id} className="stack">
                  <Badge tone="success">Финансирование готово</Badge>
                  <h3>Заявка №{referenceLabel(request.id)}</h3>
                  <p>
                    {request.items.reduce((sum, item) => sum + item.fundedQuantity, 0)} оплаченных
                    единиц
                  </p>
                  <LinkButton to={`/store/requests/${request.id}`}>
                    Проверить цену и наличие
                  </LinkButton>
                </Card>
              ))}
            </div>
          ) : (
            <Notice>
              Пока нет заявок, готовых к оформлению. Полностью профинансируйте корзину или
              подтвердите допустимое частичное исполнение в организации.
            </Notice>
          )}
          <h2>Тестовые заказы</h2>
          {query.data.orders.length ? (
            <div className="workspace-grid">
              {query.data.orders.map((order) => (
                <Card key={order.id} className="stack">
                  <StatusBadge status={order.status} />
                  <h3>Заказ по заявке №{referenceLabel(order.requestId)}</h3>
                  <p>
                    {order.items.length} единиц ·{' '}
                    {formatMoney(sumMoney(order.items.map((item) => item.unitPriceKopecks)))}
                  </p>
                  <LinkButton variant="secondary" to={`/store/orders/${order.id}`}>
                    Открыть заказ
                  </LinkButton>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <EmptyState title="Заказов пока нет">
                Сначала оформите одну из готовых заявок.
              </EmptyState>
            </Card>
          )}
        </>
      )}
    </>
  )
}
export function PrepareOrder() {
  const { id = '' } = useParams()
  const { actor, ui, run, busy } = useBusiness()
  const navigate = useNavigate()
  const query = useApiQuery(
    useCallback(
      async (api: AidApplicationPort) => ({
        ready: unwrap(await api.readyRequests(actor, ui.storeId)),
        catalog: await api.catalog(),
      }),
      [actor, ui.storeId],
    ),
  )
  if (!query.data) return <QueryState error={query.error} retry={query.retry} />
  const request = query.data.ready.find((request) => request.id === id)
  if (!request)
    return (
      <EmptyState
        title="Заявка не готова или относится к другому магазину"
        action={<LinkButton to="/store/orders">К заказам</LinkButton>}
      >
        Оформление недоступно до подтверждения условий исполнения.
      </EmptyState>
    )
  return (
    <>
      <BackLink to="/store/orders">К заказам</BackLink>
      <PageHeader
        title={`Оформление заявки №${referenceLabel(id)}`}
        description="Перед заказом ядро повторно проверит цену, наличие и согласие на частичную выдачу."
      />
      <div className="two-columns">
        <Card className="stack">
          <h2>Оплаченные продукты</h2>
          {request.items.map((item) => (
            <div className="detail-line" key={item.id}>
              <div className="line-copy">
                <strong>{item.name}</strong>
                <span className="muted small">
                  Оплачено {item.fundedQuantity} из {item.quantity} ·{' '}
                  {formatMoney(item.unitPriceKopecks)} за единицу
                </span>
              </div>
            </div>
          ))}
          <Button
            disabled={busy}
            onClick={async () => {
              const orderId = `order-${crypto.randomUUID()}`
              if ((await run({ type: 'create_order', orderId, requestId: id })).ok)
                navigate(`/store/orders/${orderId}`)
            }}
          >
            Оформить тестовый заказ
          </Button>
        </Card>
        <StockEditor
          key={query.data.catalog.stock
            .map(
              (stock) => `${stock.productId}-${stock.unitPriceKopecks}-${stock.availableQuantity}`,
            )
            .join('/')}
          catalog={query.data.catalog}
          storeId={ui.storeId}
        />
      </div>
    </>
  )
}
function StockEditor({ catalog, storeId }: { catalog: CatalogData; storeId: string }) {
  const { run, busy } = useBusiness()
  const available = catalog.stock.filter((stock) => stock.storeId === storeId)
  const [productId, setProductId] = useState(available[0]?.productId ?? '')
  const stock = available.find((stock) => stock.productId === productId) ?? available[0]!
  const [price, setPrice] = useState(String(stock.unitPriceKopecks / 100))
  const [quantity, setQuantity] = useState(String(stock.availableQuantity))
  return (
    <Card className="summary-panel">
      <h2>Демо-снимок магазина</h2>
      <Notice tone="warning">
        Этот инструмент моделирует изменение цены или отсутствующий товар. Настоящий каталог не
        меняется.
      </Notice>
      <Select
        label="Товар для переоценки"
        value={productId}
        onChange={(event) => {
          const next = available.find((stock) => stock.productId === event.target.value)!
          setProductId(next.productId)
          setPrice(String(next.unitPriceKopecks / 100))
          setQuantity(String(next.availableQuantity))
        }}
      >
        {available.map((stock) => (
          <option key={stock.productId} value={stock.productId}>
            {catalog.products.find((product) => product.id === stock.productId)!.name}
          </option>
        ))}
      </Select>
      <Field
        label="Новая цена, ₽"
        inputMode="decimal"
        value={price}
        onChange={(event) => setPrice(event.target.value)}
      />
      <Field
        label="Доступно единиц"
        inputMode="numeric"
        value={quantity}
        onChange={(event) => setQuantity(event.target.value)}
      />
      <Button
        variant="outline"
        disabled={busy}
        onClick={() =>
          void run({
            type: 'update_stock',
            storeId,
            productId,
            unitPriceKopecks: parseRubles(price),
            availableQuantity: quantity.trim() ? Number(quantity) : NaN,
          })
        }
      >
        Сохранить демо-снимок
      </Button>
      <p className="muted small">
        Подорожание блокирует оформление без доплаты. Снижение формирует остаток по политике
        исходного взноса.
      </p>
    </Card>
  )
}
export function StoreOrder() {
  const { id = '' } = useParams()
  const { actor, ui, run, busy } = useBusiness()
  const [reason, setReason] = useState('Отмена демонстрационного заказа')
  const query = useApiQuery(
    useCallback(
      async (api: AidApplicationPort) => unwrap(await api.storeOrders(actor, ui.storeId)),
      [actor, ui.storeId],
    ),
  )
  if (!query.data) return <QueryState error={query.error} retry={query.retry} />
  const order = query.data.find((order) => order.id === id)
  if (!order)
    return (
      <EmptyState
        title="Заказ не найден в этом магазине"
        action={<LinkButton to="/store/orders">К списку</LinkButton>}
      >
        Проверьте выбранный демо-магазин.
      </EmptyState>
    )
  return (
    <>
      <BackLink to="/store/orders">К заказам магазина</BackLink>
      <PageHeader
        title={`Заказ по заявке №${referenceLabel(order.requestId)}`}
        description="Состав и стоимость зафиксированы при оформлении. Получение — отдельный шаг."
      />
      <div className="two-columns">
        <Card className="stack">
          <StatusBadge status={order.status} />
          {order.items.map((item, index) => (
            <div className="detail-line" key={index}>
              <div className="line-copy">
                <strong>{item.name}</strong>
                <span className="muted small">{item.pack} · 1 единица</span>
              </div>
              <span className="money">{formatMoney(item.unitPriceKopecks)}</span>
            </div>
          ))}
          <div className="spread">
            <strong>Стоимость заказа</strong>
            <span className="money">
              {formatMoney(sumMoney(order.items.map((item) => item.unitPriceKopecks)))}
            </span>
          </div>
        </Card>
        <Card className="summary-panel">
          <h2>Исполнение</h2>
          {order.status === 'created' && (
            <Button
              disabled={busy}
              onClick={() => void run({ type: 'start_assembly', orderId: id })}
            >
              Начать сборку
            </Button>
          )}
          {order.status === 'assembling' && (
            <>
              <Notice>Проверьте весь состав перед подтверждением готовности.</Notice>
              <Button
                disabled={busy}
                onClick={() => void run({ type: 'ready_order', orderId: id })}
              >
                Подтвердить готовность
              </Button>
            </>
          )}
          {order.status === 'ready' && (
            <>
              <Notice tone="success">
                Код доступен получателю. Получение ещё не подтверждено.
              </Notice>
              <LinkButton to={`/store/pickup?code=${encodeURIComponent(order.token ?? '')}`}>
                Перейти к выдаче
              </LinkButton>
            </>
          )}
          {order.status === 'issued' && (
            <Notice tone="success">
              Заказ выдан. Повторная выдача запрещена в этом состоянии демо.
            </Notice>
          )}
          {order.status === 'cancelled' && (
            <Notice tone="warning">Заказ отменён, средства учтены по исходной политике.</Notice>
          )}
          {['created', 'assembling'].includes(order.status) && (
            <>
              <Field
                label="Причина отмены"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => void run({ type: 'cancel_order', orderId: id, reason })}
              >
                Отменить заказ
              </Button>
            </>
          )}
        </Card>
      </div>
    </>
  )
}
export function StorePickup() {
  const [params] = useSearchParams()
  const [code, setCode] = useState(params.get('code') ?? '')
  const [result, setResult] = useState<'issued' | 'rejected' | null>(null)
  const { run, busy } = useBusiness()
  return (
    <>
      <PageHeader
        title="Проверка кода выдачи"
        description="Введите номер или содержимое demo-pickup QR. Камера и настоящая касса не подключены."
      />
      <div className="two-equal">
        <Card>
          <form
            className="form-stack"
            onSubmit={async (event) => {
              event.preventDefault()
              const response = await run({ type: 'redeem_pickup', code: code.trim() })
              setResult(response.ok ? 'issued' : 'rejected')
            }}
          >
            <Field
              label="Код получения"
              value={code}
              onChange={(event) => {
                setCode(event.target.value)
                setResult(null)
              }}
              autoComplete="off"
            />
            <Button type="submit" disabled={busy || !code.trim()}>
              Проверить и выдать
            </Button>
          </form>
        </Card>
        <Card>
          {result === 'issued' ? (
            <EmptyState title="Заказ выдан">
              Отдельный факт получения записан. Можно проверить тот же код ещё раз — выдача будет
              отклонена.
            </EmptyState>
          ) : result === 'rejected' ? (
            <EmptyState title="Выдача отклонена">
              Причина указана в сообщении выше. Проверьте номер и выбранный магазин.
            </EmptyState>
          ) : (
            <EmptyState title="Выдача как обычный заказ">
              Не запрашивайте личную историю получателя. Для демонстрации достаточно одноразового
              кода.
            </EmptyState>
          )}
        </Card>
      </div>
    </>
  )
}
