import { useCallback, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { HeartHandshake, ShieldCheck } from 'lucide-react'
import { useBusiness } from '../../app/business-context'
import { unwrap, useApiQuery } from '../../app/use-api-query'
import type { AidApplicationPort } from '../../domain/ports'
import type { PublicBasket } from '../../domain/model'
import { formatMoney, fundingPercent, lineTotal, sumMoney } from '../../domain/money'
import { BasketCard, Timeline } from '../../ui/composites'
import { FoodArt, GroceryScene } from '../../ui/food-art'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  LinkButton,
  Notice,
  Progress,
  QuantityStepper,
  SegmentedControl,
  Select,
} from '../../ui/primitives'
import { BackLink, PageHeader, PolicyLabel, QueryState } from '../shared'
import { dateLabel, referenceLabel } from '../format'

export function Browse() {
  const navigate = useNavigate()
  const query = useApiQuery(useCallback((api: AidApplicationPort) => api.publicBaskets(), []))
  const [params, setParams] = useSearchParams()
  const filter = ['verified', 'near'].includes(params.get('filter') ?? '')
    ? params.get('filter')!
    : 'all'
  const city = params.get('city') ?? 'all'
  const search = params.get('q') ?? ''
  function updateFilters(patch: Record<string, string>) {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        for (const [key, value] of Object.entries(patch)) {
          if (!value || value === 'all') next.delete(key)
          else next.set(key, value)
        }
        return next
      },
      { replace: true },
    )
  }
  const filtered = query.data?.filter(
    (basket) =>
      (city === 'all' || basket.city === city) &&
      (filter === 'all' ||
        (filter === 'verified'
          ? basket.needVerified
          : fundingPercent(basket.fundedKopecks, basket.totalKopecks) >= 70)) &&
      (!search.trim() ||
        basket.items.some((item) =>
          item.name.toLocaleLowerCase('ru').includes(search.trim().toLocaleLowerCase('ru')),
        )),
  )
  const [budget, setBudget] = useState('500')
  return (
    <>
      <PageHeader
        title="Помочь продуктами"
        description="Помогите одним продуктом или нескольким корзинам. Следите за помощью до выдачи."
      />
      <div className="hero-panel browse-intro">
        <div className="stack">
          <h2>
            <HeartHandshake size={26} aria-hidden="true" /> Начните с удобной суммы
          </h2>
          <p>Подберём нужные продукты. Вы проверите состав до тестовой оплаты.</p>
        </div>
        <form
          className="budget-start"
          onSubmit={(event) => {
            event.preventDefault()
            navigate(`/suggest?budget=${encodeURIComponent(budget)}`)
          }}
        >
          <Select
            label="Помочь на сумму"
            value={budget}
            onChange={(event) => setBudget(event.target.value)}
          >
            <option value="300">300 ₽</option>
            <option value="500">500 ₽</option>
            <option value="1000">1 000 ₽</option>
          </Select>
          <Button type="submit">Подобрать продукты</Button>
        </form>
      </div>
      <details
        className="filter-panel browse-filters"
        open={filter !== 'all' || city !== 'all' || !!search}
      >
        <summary>Фильтры по продуктам, городу и проверке</summary>
        <div className="form-stack">
          <SegmentedControl
            label="Показать заявки"
            value={filter}
            onChange={(value) => updateFilters({ filter: value })}
            options={[
              { value: 'all', label: 'Все корзины' },
              { value: 'verified', label: 'Потребность подтверждена' },
              { value: 'near', label: 'Почти собраны' },
            ]}
          />
          <div className="filter-fields">
            <Field
              label="Нужный продукт"
              type="search"
              placeholder="Например, молоко"
              maxLength={100}
              value={search}
              onChange={(event) => updateFilters({ q: event.target.value })}
            />
            <Select
              label="Город"
              value={city}
              onChange={(event) => updateFilters({ city: event.target.value })}
            >
              <option value="all">Все города</option>
              {[...new Set(query.data?.map((basket) => basket.city))].map((name) => (
                <option key={name}>{name}</option>
              ))}
            </Select>
          </div>
          {(filter !== 'all' || city !== 'all' || search) && (
            <Button
              variant="text"
              onClick={(event) => {
                event.currentTarget.closest('details')?.querySelector('summary')?.focus()
                setParams({})
              }}
            >
              Сбросить фильтры
            </Button>
          )}
        </div>
      </details>
      <p className="small muted" role="status">
        Корзин найдено: <strong>{filtered?.length ?? 0}</strong>
      </p>
      {!query.data ? (
        <QueryState error={query.error} retry={query.retry} />
      ) : (
        <BasketGrid baskets={filtered ?? []} />
      )}
      <Notice>
        <ShieldCheck size={16} aria-hidden="true" /> Публично видны только город, продукты и отметки
        проверки. Личные обстоятельства остаются за пределами витрины.
      </Notice>
    </>
  )
}
function BasketGrid({ baskets }: { baskets: PublicBasket[] }) {
  const navigate = useNavigate()
  return baskets.length ? (
    <div className="workspace-grid basket-grid">
      {baskets.map((basket, index) => (
        <BasketCard
          key={basket.id}
          basket={basket}
          featured={index === 0}
          onOpen={() => navigate(`/baskets/${basket.id}`)}
        />
      ))}
    </div>
  ) : (
    <Card>
      <EmptyState title="Корзин по этому фильтру нет">
        Измените фильтр или загляните позже. Уже профинансированные заявки переходят к исполнению.
      </EmptyState>
    </Card>
  )
}
export function Basket() {
  const { id } = useParams()
  const { ui, patchUI } = useBusiness()
  const query = useApiQuery(useCallback((api: AidApplicationPort) => api.publicBaskets(), []))
  if (!query.data) return <QueryState error={query.error} retry={query.retry} />
  const basket = query.data.find((basket) => basket.id === id)
  if (!basket)
    return (
      <EmptyState
        title="Корзина сейчас недоступна"
        action={<LinkButton to="/browse">К витрине</LinkButton>}
      >
        Сбор завершён, срок истёк или заявка ещё не опубликована. Данные получателя не раскрываются.
      </EmptyState>
    )
  function change(itemId: string, quantity: number) {
    patchUI({
      selection: [
        ...ui.selection.filter((line) => line.requestId !== id || line.itemId !== itemId),
        ...(quantity > 0 ? [{ requestId: id!, itemId, quantity }] : []),
      ],
    })
  }
  const selected = basket.items.map((item) => ({
    item,
    quantity:
      ui.selection.find((line) => line.requestId === id && line.itemId === item.id)?.quantity ?? 0,
  }))
  const amount = sumMoney(
    selected.map(({ item, quantity }) => lineTotal(item.unitPriceKopecks, quantity)),
  )
  return (
    <>
      <BackLink to="/browse">К витрине</BackLink>
      <PageHeader
        title={`Корзина №${referenceLabel(basket.id)}`}
        description={`Продуктовая помощь · ${basket.city}`}
        action={
          <LinkButton variant="secondary" to="/help">
            Мой выбор: {ui.selection.reduce((sum, line) => sum + line.quantity, 0)}
          </LinkButton>
        }
      />
      <div className="two-columns">
        <Card className="stack">
          <div className="cluster">
            {basket.identityVerified && <Badge tone="success">Личность проверена</Badge>}
            {basket.needVerified && <Badge tone="success">Потребность подтверждена</Badge>}
          </div>
          <Progress funded={basket.fundedKopecks} total={basket.totalKopecks} />
          {basket.items.some(
            (item) => item.fundedQuantity < item.quantity && item.availableQuantity === 0,
          ) && (
            <Notice>
              Часть продуктов временно занята или недоступна в снимке магазина. Можно выбрать другие
              товары или другую корзину.
            </Notice>
          )}
          <p className="muted small">Сбор до {dateLabel(basket.deadline)}</p>
          <div>
            {selected.map(({ item, quantity }) => (
              <div className="detail-line" key={item.id}>
                <div className="line-art">
                  <FoodArt name={item.name} />
                </div>
                <div className="line-copy">
                  <strong>{item.name}</strong>
                  <span className="muted small">
                    {item.pack} · {formatMoney(item.unitPriceKopecks)} за единицу
                  </span>
                  <span className="small">
                    Оплачено {item.fundedQuantity} из {item.quantity}
                  </span>
                  <Badge tone={item.priority === 'essential' ? 'warning' : 'neutral'}>
                    {item.priority === 'essential' ? 'Необходимо' : 'Желательно'}
                  </Badge>
                </div>
                {item.fundedQuantity === item.quantity ? (
                  <Badge tone="success">Уже оплачено</Badge>
                ) : item.availableQuantity === 0 ? (
                  <Badge>Сейчас недоступно</Badge>
                ) : (
                  <QuantityStepper
                    label={item.name}
                    value={quantity}
                    max={item.availableQuantity}
                    onChange={(quantity) => change(item.id, quantity)}
                  />
                )}
              </div>
            ))}
          </div>
        </Card>
        <Card className="summary-panel">
          <h2>Ваш выбор</h2>
          <span className="money amount-display" aria-live="polite">
            {formatMoney(amount)}
          </span>
          <p className="muted">
            Можно добавить продукты из других корзин. Сумма подтвердится перед тестовой оплатой.
          </p>
          <LinkButton to="/help">В мою помощь</LinkButton>
          <LinkButton to="/browse" variant="outline">
            Добавить из другой корзины
          </LinkButton>
        </Card>
      </div>
    </>
  )
}

export function Suggest() {
  const { ui, patchUI } = useBusiness()
  const [params] = useSearchParams()
  const [initialBudget] = useState(() => {
    const initial = Number(params.get('budget') ?? 500)
    return Number.isSafeInteger(initial) && initial > 0 && initial <= 100000 ? initial : 500
  })
  const [budget, setBudget] = useState(String(initialBudget))
  const [submitted, setSubmitted] = useState(initialBudget * 100)
  const navigate = useNavigate()
  const query = useApiQuery(
    useCallback(
      async (port: AidApplicationPort) => unwrap(await port.suggest(submitted)),
      [submitted],
    ),
  )
  const [validation, setValidation] = useState('')
  const budgetChanged = Number(budget) * 100 !== submitted
  async function submit(event: FormEvent) {
    event.preventDefault()
    const value = Number(budget)
    if (!Number.isSafeInteger(value) || value <= 0 || value > 100000) {
      setValidation('Введите целую сумму от 1 до 100 000 ₽.')
      return
    }
    setValidation('')
    setSubmitted(value * 100)
  }
  return (
    <>
      <PageHeader
        title="Помочь на сумму"
        description="Сначала необходимые товары, затем ожидание и возможность закрыть корзину. Вы можете изменить предложенный выбор."
      />
      <div className="two-columns">
        <div className="stack">
          <Card>
            <form onSubmit={submit} className="form-stack" noValidate>
              <Field
                label="Бюджет, ₽"
                inputMode="numeric"
                value={budget}
                onChange={(event) => setBudget(event.target.value)}
                error={validation}
              />
              <Button type="submit">Подобрать</Button>
            </form>
          </Card>
          {!query.data ? (
            <QueryState error={query.error} retry={query.retry} />
          ) : query.data.lines.length ? (
            <Card className="stack">
              <h2>Подобрали продукты</h2>
              <p className="muted small">Бюджет подбора: {formatMoney(submitted)}</p>
              {query.data.lines.map((line) => (
                <SuggestionLine
                  key={`${line.requestId}/${line.itemId}`}
                  requestId={line.requestId}
                  itemId={line.itemId}
                  quantity={line.quantity}
                  price={line.unitPriceKopecks}
                  reasons={line.reasons}
                />
              ))}
            </Card>
          ) : (
            <EmptyState
              title="Для этого бюджета пока нет подходящих товаров"
              action={<LinkButton to="/browse">Выбрать вручную</LinkButton>}
            >
              Увеличьте бюджет или дождитесь новых заявок.
            </EmptyState>
          )}
        </div>
        <Card className="summary-panel">
          <h2>Ваша помощь</h2>
          <span className="money amount-display">
            {formatMoney(query.data?.amountKopecks ?? 0)}
          </span>
          {budgetChanged && (
            <Notice tone="warning" live>
              Сумма изменена. Нажмите «Подобрать», чтобы пересчитать продукты.
            </Notice>
          )}
          {ui.selection.length > 0 && (
            <p className="muted small">Принятый подбор заменит текущий выбор в «Моей помощи».</p>
          )}
          <p className="muted">
            Неиспользованный бюджет: {formatMoney(query.data?.unspentBudgetKopecks ?? submitted)}.
            Он не списывается.
          </p>
          <Button
            disabled={!query.data?.lines.length || budgetChanged || !!validation}
            onClick={() => {
              if (!query.data) return
              patchUI({
                ...ui,
                selection: query.data.lines.map(({ requestId, itemId, quantity }) => ({
                  requestId,
                  itemId,
                  quantity,
                })),
              })
              navigate('/help')
            }}
          >
            Принять подбор
          </Button>
          <LinkButton variant="outline" to="/browse">
            Выбрать самому
          </LinkButton>
        </Card>
      </div>
    </>
  )
}
function SuggestionLine({
  requestId,
  itemId,
  quantity,
  price,
  reasons,
}: {
  requestId: string
  itemId: string
  quantity: number
  price: number
  reasons: string[]
}) {
  const query = useApiQuery(useCallback((api: AidApplicationPort) => api.publicBaskets(), []))
  const item = query.data
    ?.find((basket) => basket.id === requestId)
    ?.items.find((item) => item.id === itemId)
  return (
    <div className="detail-line">
      <div className="line-copy">
        <strong>
          {item?.name ?? 'Товар корзины'} × {quantity}
        </strong>
        <Link to={`/baskets/${requestId}`}>Корзина №{referenceLabel(requestId)}</Link>
        <span className="muted small">{reasons.join(' · ')}</span>
      </div>
      <span className="money">{formatMoney(lineTotal(price, quantity))}</span>
    </div>
  )
}

export function Help() {
  const { ui, patchUI, run, busy, refresh } = useBusiness()
  const navigate = useNavigate()
  const query = useApiQuery(useCallback((api: AidApplicationPort) => api.publicBaskets(), []))
  if (!query.data) return <QueryState error={query.error} retry={query.retry} />
  const baskets = query.data
  const rows = ui.selection.map((line) => ({
    line,
    basket: baskets.find((basket) => basket.id === line.requestId),
    item: baskets
      .find((basket) => basket.id === line.requestId)
      ?.items.find((item) => item.id === line.itemId),
  }))
  const invalid = rows.some(({ line, item }) => !item || line.quantity > item.availableQuantity)
  const total = sumMoney(
    rows.map(({ item, line }) => (item ? lineTotal(item.unitPriceKopecks, line.quantity) : 0)),
  )
  async function pay() {
    const contributionId = `help-${crypto.randomUUID()}`
    const result = await run({
      type: 'initiate_payment',
      contributionId,
      residualPolicy: ui.residualPolicy,
      lines: ui.selection,
    })
    if (result.ok) {
      patchUI({ selection: [] })
      navigate(`/checkout/${contributionId}`)
    }
  }
  return (
    <>
      <PageHeader
        title="Моя помощь"
        description="Продукты из нескольких корзин — одним тестовым платежом."
      />
      {rows.length === 0 ? (
        <Card>
          <EmptyState
            title="Выберите продукты для помощи"
            action={<LinkButton to="/browse">Открыть витрину</LinkButton>}
          >
            Добавьте товары вручную или воспользуйтесь подбором на бюджет.
          </EmptyState>
        </Card>
      ) : (
        <div className="two-columns">
          <div className="stack">
            {invalid && (
              <Notice tone="warning">
                Доступность изменилась. Удалите недоступные позиции и подтвердите новый состав.
              </Notice>
            )}
            {[...new Set(rows.map(({ line }) => line.requestId))].map((requestId) => (
              <Card key={requestId} className="stack">
                <h2>Корзина №{referenceLabel(requestId)}</h2>
                {rows
                  .filter(({ line }) => line.requestId === requestId)
                  .map(({ line, item }) => (
                    <div className="detail-line" key={line.itemId}>
                      {item && (
                        <div className="line-art">
                          <FoodArt name={item.name} />
                        </div>
                      )}
                      <div className="line-copy">
                        <strong>{item?.name ?? 'Позиция больше недоступна'}</strong>
                        <span className="muted small">
                          {item?.pack}
                          {item && ` · ${formatMoney(item.unitPriceKopecks)} за единицу`}
                        </span>
                        {item && (
                          <span className="money">
                            {formatMoney(lineTotal(item.unitPriceKopecks, line.quantity))}
                          </span>
                        )}
                      </div>
                      {item && (
                        <QuantityStepper
                          label={`Помощь: ${item.name}`}
                          value={line.quantity}
                          max={item.availableQuantity}
                          onChange={(quantity) =>
                            patchUI({
                              selection: ui.selection.flatMap((value) =>
                                value !== line
                                  ? [value]
                                  : quantity > 0
                                    ? [{ ...value, quantity }]
                                    : [],
                              ),
                            })
                          }
                        />
                      )}
                      <Button
                        variant="text"
                        aria-label={`Удалить ${item?.name ?? line.itemId}`}
                        onClick={() =>
                          patchUI({ selection: ui.selection.filter((value) => value !== line) })
                        }
                      >
                        Удалить
                      </Button>
                    </div>
                  ))}
                <Link to={`/baskets/${requestId}`}>Изменить состав</Link>
              </Card>
            ))}
            <LinkButton to="/browse" variant="outline">
              Добавить ещё продукты
            </LinkButton>
          </div>
          <Card className="summary-panel">
            <h2>Итого</h2>
            <span className="money amount-display" aria-live="polite">
              {formatMoney(total)}
            </span>
            <p className="muted small">
              Товаров: {rows.reduce((sum, { line }) => sum + line.quantity, 0)} · Корзин:{' '}
              {new Set(rows.map(({ line }) => line.requestId)).size}
            </p>
            <SegmentedControl
              label="Если останется разница"
              value={ui.residualPolicy}
              onChange={(residualPolicy) => patchUI({ residualPolicy })}
              options={[
                { value: 'next_help', label: 'На следующую помощь' },
                { value: 'fund_program', label: 'На программу фонда' },
                { value: 'refund', label: 'Возврат' },
              ]}
            />
            <Notice>
              Политика фиксируется до тестового платежа. Это учётная модель, деньги не переводятся.
            </Notice>
            <Button disabled={busy || invalid} onClick={() => void pay()}>
              Перейти к тестовой оплате
            </Button>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => {
                const selection = rows.flatMap(({ line, item }) => {
                  const quantity = Math.min(line.quantity, item?.availableQuantity ?? 0)
                  return quantity > 0 ? [{ ...line, quantity }] : []
                })
                patchUI({ selection })
                void refresh()
              }}
            >
              Обновить доступные товары
            </Button>
          </Card>
        </div>
      )}
    </>
  )
}

export function Checkout() {
  const { id = '' } = useParams()
  const { actor, run, busy } = useBusiness()
  const navigate = useNavigate()
  const query = useApiQuery(
    useCallback(
      async (api: AidApplicationPort) => unwrap(await api.contribution(actor, id)),
      [actor, id],
    ),
  )
  if (!query.data) return <QueryState error={query.error} retry={query.retry} />
  const contribution = query.data
  return (
    <>
      <PageHeader
        title="Тестовая оплата"
        description="Банковские данные не нужны. Денежных списаний нет."
      />
      <div className="two-columns">
        <Card className="stack">
          <Notice tone="warning">
            Демонстрационный платёж. Подтверждение меняет только состояние в этом браузере.
          </Notice>
          <h2>Выбранные продукты</h2>
          {contribution.selection.map((item, index) => (
            <div className="detail-line" key={index}>
              <div className="line-copy">
                <strong>
                  {item.name} × {item.quantity}
                </strong>
                <span className="muted small">
                  Корзина №{referenceLabel(item.basketId)} · {item.city}
                </span>
              </div>
              <span className="money">
                {formatMoney(lineTotal(item.unitPriceKopecks, item.quantity))}
              </span>
            </div>
          ))}
        </Card>
        <Card className="summary-panel">
          <h2>К подтверждению</h2>
          <span className="money">{formatMoney(contribution.amountKopecks)}</span>
          <p>
            Остаток: <PolicyLabel policy={contribution.residualPolicy} />
          </p>
          <p className="muted small">
            Резерв до {dateLabel(contribution.expiresAt)} по часам демо.
          </p>
          <p className="muted small">
            До подтверждения продукты только зарезервированы. После тестовой оплаты они будут учтены
            за выбранными корзинами. Получение магазин подтвердит отдельно.
          </p>
          {contribution.paymentStatus === 'initiated' ? (
            <>
              <Button
                disabled={busy}
                onClick={async () => {
                  const result = await run({
                    type: 'confirm_payment',
                    contributionId: id,
                    amountKopecks: contribution.amountKopecks,
                  })
                  if (result.ok) navigate(`/contributions/${id}`)
                }}
              >
                Подтвердить тестовую оплату
              </Button>
              <Button
                variant="outline"
                disabled={busy}
                onClick={async () => {
                  if ((await run({ type: 'fail_payment', contributionId: id })).ok)
                    navigate('/browse')
                }}
              >
                Отменить платёж
              </Button>
            </>
          ) : (
            <>
              <Badge tone={contribution.paymentStatus === 'confirmed' ? 'success' : 'error'}>
                {contribution.paymentStatus === 'confirmed'
                  ? 'Подтверждён в демо'
                  : 'Платёж не выполнен'}
              </Badge>
              <LinkButton to={`/contributions/${id}`}>Открыть путь помощи</LinkButton>
            </>
          )}
        </Card>
      </div>
    </>
  )
}
export function History() {
  const { actor } = useBusiness()
  const query = useApiQuery(
    useCallback(async (api: AidApplicationPort) => unwrap(await api.contributions(actor)), [actor]),
  )
  return (
    <>
      <PageHeader
        title="История помощи"
        description="Обязательство, подтверждённый платёж и полученные продукты учитываются отдельно."
      />
      {!query.data ? (
        <QueryState error={query.error} retry={query.retry} />
      ) : query.data.length ? (
        <div className="workspace-grid">
          {[...query.data].reverse().map((contribution) => (
            <Card className="stack" key={contribution.id}>
              <Badge tone={contribution.paymentStatus === 'confirmed' ? 'success' : 'warning'}>
                {contribution.paymentStatus === 'confirmed'
                  ? 'Платёж подтверждён'
                  : contribution.paymentStatus === 'failed'
                    ? 'Платёж не выполнен'
                    : 'Ожидает подтверждения'}
              </Badge>
              <h2>{formatMoney(contribution.amountKopecks)}</h2>
              <p className="muted">
                {contribution.selection.length} позиций · {dateLabel(contribution.createdAt)}
              </p>
              <LinkButton
                to={
                  contribution.paymentStatus === 'initiated'
                    ? `/checkout/${contribution.id}`
                    : `/contributions/${contribution.id}`
                }
                variant="secondary"
              >
                {contribution.paymentStatus === 'initiated' ? 'Завершить оплату' : 'Путь помощи'}
              </LinkButton>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState
            title="Здесь будет история вашей помощи"
            action={<LinkButton to="/browse">Выбрать продукты</LinkButton>}
          >
            Начните с одной корзины или небольшого бюджета.
          </EmptyState>
        </Card>
      )}
    </>
  )
}
export function Journey() {
  const { id = '' } = useParams()
  const { actor } = useBusiness()
  const query = useApiQuery(
    useCallback(
      async (api: AidApplicationPort) => unwrap(await api.contribution(actor, id)),
      [actor, id],
    ),
  )
  if (!query.data) return <QueryState error={query.error} retry={query.retry} />
  const value = query.data
  const outstanding = value.items.some((item) => item.status === 'funded')
  const activeOrders = value.orders.filter((order) => order.status !== 'cancelled')
  const current =
    value.paymentStatus !== 'confirmed'
      ? -1
      : !outstanding &&
          activeOrders.length &&
          activeOrders.every((order) => order.status === 'issued')
        ? 3
        : !outstanding &&
            activeOrders.length &&
            activeOrders.every((order) => ['ready', 'issued'].includes(order.status))
          ? 2
          : 0
  return (
    <>
      <BackLink to="/history">К истории</BackLink>
      <PageHeader
        title="Путь вашей помощи"
        description="Платёж — начало пути. Получение продуктов подтверждается отдельной операцией магазина."
      />
      <Card className="illustrated-panel journey-highlight">
        <div className="stack">
          <span className="eyebrow">У каждой помощи есть продолжение</span>
          <h2>
            {current === 3
              ? 'Ваша поддержка стала продуктами на столе.'
              : value.paymentStatus === 'confirmed'
                ? 'Вы выбрали продукты. Помощь уже в пути.'
                : 'Здесь начинается путь вашей помощи.'}
          </h2>
          <p className="muted">
            {current === 3
              ? 'Магазин подтвердил получение. Ниже — состав, фактическая выдача и учтённые остатки.'
              : 'От выбора товаров до подтверждения получения — каждый шаг остаётся в вашей истории.'}
          </p>
        </div>
        <GroceryScene />
      </Card>
      <Notice tone={value.paymentStatus === 'failed' ? 'warning' : 'success'} live>
        {value.paymentStatus === 'confirmed'
          ? `Тестовый взнос ${formatMoney(value.amountKopecks)} учтён. Настоящего списания не было. Ниже — ход исполнения и отдельно подтверждённая выдача.`
          : value.paymentStatus === 'failed'
            ? 'Тестовый платёж не выполнен. Финансирование не создано, реального списания не было.'
            : 'Товары зарезервированы, но тестовый платёж ещё не подтверждён.'}
      </Notice>
      {value.paymentStatus !== 'confirmed' && (
        <LinkButton to={value.paymentStatus === 'initiated' ? `/checkout/${id}` : '/browse'}>
          {value.paymentStatus === 'initiated'
            ? 'Продолжить тестовую оплату'
            : 'Выбрать продукты заново'}
        </LinkButton>
      )}
      <div className="two-columns">
        <Card className="stack">
          <Timeline current={current} />
          {value.orders.some((order) => order.status === 'cancelled') && (
            <Notice tone="warning">
              Заказ отменён. Средства учтены по исходной политике остатка.
            </Notice>
          )}
          {value.orders.map((order, index) => (
            <p key={index} className="small">
              Корзина №{referenceLabel(order.basketId)}:{' '}
              {order.issuedAt
                ? `получение подтверждено ${dateLabel(order.issuedAt)}`
                : order.status === 'cancelled'
                  ? 'заказ отменён'
                  : 'ожидает исполнения'}
            </p>
          ))}
        </Card>
        <Card className="summary-panel">
          <h2>Ваш вклад</h2>
          <span className="money">{formatMoney(value.amountKopecks)}</span>
          {value.selection.map((item, index) => (
            <p key={index}>
              {item.name} × {item.quantity}
              <br />
              <span className="muted small">Корзина №{referenceLabel(item.basketId)}</span>
            </p>
          ))}
          <p>
            <strong>
              Фактически выдано:{' '}
              {formatMoney(sumMoney(value.items.map((item) => item.issuedKopecks)))}
            </strong>
          </p>
          <h3>Остатки</h3>
          {value.residuals.length ? (
            <>
              <div className="residual-summary stack">
                <p>
                  <strong>
                    Обработано:{' '}
                    {formatMoney(
                      sumMoney(
                        value.residuals
                          .filter((entry) => entry.status === 'processed')
                          .map((entry) => entry.amountKopecks),
                      ),
                    )}
                  </strong>
                </p>
                <p className="small muted">
                  Ожидает завершения:{' '}
                  {formatMoney(
                    sumMoney(
                      value.residuals
                        .filter((entry) => entry.status === 'pending')
                        .map((entry) => entry.amountKopecks),
                    ),
                  )}
                </p>
                <p className="small">
                  Правило: <PolicyLabel policy={value.residualPolicy} />
                </p>
              </div>
              <details className="decision-history">
                <summary>Проводки по товарам: {value.residuals.length}</summary>
                <div className="stack">
                  {value.residuals.map((entry, index) => (
                    <p key={index}>
                      {formatMoney(entry.amountKopecks)} · <PolicyLabel policy={entry.policy} />
                      <br />
                      <span className="muted small">
                        {entry.status === 'processed'
                          ? 'Учтено в демо'
                          : 'Ожидает завершения заказа'}
                      </span>
                    </p>
                  ))}
                </div>
              </details>
            </>
          ) : (
            <p className="muted">Остатков пока нет.</p>
          )}
          <Notice>Реальные баллы и денежные переводы не подключены.</Notice>
        </Card>
      </div>
    </>
  )
}
