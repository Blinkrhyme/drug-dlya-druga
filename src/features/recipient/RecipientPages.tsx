import { useCallback, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { MapPin, ShoppingBasket } from 'lucide-react'
import { useBusiness } from '../../app/business-context'
import { unwrap, useApiQuery } from '../../app/use-api-query'
import type { AidApplicationPort } from '../../domain/ports'
import type { CatalogData, ManagedRequest } from '../../domain/core-model'
import type { DraftLine } from '../../domain/commands'
import { formatMoney, lineTotal, sumMoney } from '../../domain/money'
import { ProductCard } from '../../ui/composites'
import {
  Badge,
  Button,
  Card,
  Checkbox,
  EmptyState,
  Field,
  LinkButton,
  Notice,
  Progress,
  QuantityStepper,
  Select,
  Switch,
} from '../../ui/primitives'
import { BackLink, FlowProgress, PageHeader, QueryState, StatusBadge } from '../shared'
import { dateLabel, referenceLabel } from '../format'

export function Requests() {
  const { actor } = useBusiness()
  const query = useApiQuery(
    useCallback(async (api: AidApplicationPort) => unwrap(await api.ownRequests(actor)), [actor]),
  )
  return (
    <>
      <PageHeader
        title="Мои заявки"
        description="Вы выбираете продукты и условия получения. Публично отображаются только город, состав и прогресс."
        action={<LinkButton to="/requests/new">Создать заявку</LinkButton>}
      />
      <Notice>
        Одна активная заявка одновременно. Дополнительные черновики можно сохранить; исключения
        подтверждает организация.
      </Notice>
      {!query.data ? (
        <QueryState error={query.error} retry={query.retry} />
      ) : query.data.length ? (
        <div className="workspace-grid">
          {[...query.data].reverse().map((request) => (
            <Card className="stack" key={request.id}>
              <StatusBadge status={request.status} />
              <h2>Заявка №{referenceLabel(request.id)}</h2>
              <p className="muted">
                {request.city} · {request.items.length} позиций
              </p>
              <Progress funded={request.fundedKopecks} total={request.totalKopecks} />
              <LinkButton to={`/requests/${request.id}`} variant="secondary">
                Открыть заявку
              </LinkButton>
              {request.orderId && <Link to={`/pickup/${request.orderId}`}>Статус выдачи</Link>}
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState
            title="Вы можете обратиться за помощью"
            action={<LinkButton to="/requests/new">Начать заявку</LinkButton>}
          >
            Не нужно публиковать личную историю или обещать благодарность.
          </EmptyState>
        </Card>
      )}
    </>
  )
}
export function NewRequest() {
  const { actor, run, busy } = useBusiness()
  const navigate = useNavigate()
  const [storeId, setStoreId] = useState('store-1')
  const query = useApiQuery(useCallback((api: AidApplicationPort) => api.catalog(), []))
  return (
    <>
      <BackLink to="/requests">К моим заявкам</BackLink>
      <PageHeader
        title="Где удобно забрать продукты"
        description="Выберите магазин со сборкой и нужным ассортиментом. Все адреса и товары демонстрационные."
      />
      <FlowProgress
        label="Новая заявка"
        steps={['Магазин', 'Продукты и условия', 'Проверка организации']}
        current={0}
      />
      {!query.data ? (
        <QueryState error={query.error} retry={query.retry} />
      ) : (
        <>
          <div className="workspace-grid">
            {query.data.stores.map((store) => (
              <Card
                key={store.id}
                className={`stack store-choice ${storeId === store.id ? 'store-choice--selected' : ''}`}
              >
                <div className="store-choice-icon" aria-hidden="true">
                  <MapPin size={28} strokeWidth={1.5} />
                </div>
                <Badge tone={store.assemblyEnabled ? 'success' : 'warning'}>
                  {store.assemblyEnabled ? 'Сборка доступна' : 'Сборка недоступна'}
                </Badge>
                <h2>{store.city}</h2>
                <p>{store.address}</p>
                <p className="muted small">
                  Минимум заказа: {formatMoney(store.minimumOrderKopecks)}
                </p>
                <Button
                  variant={storeId === store.id ? 'secondary' : 'outline'}
                  aria-pressed={storeId === store.id}
                  disabled={!store.assemblyEnabled || busy}
                  onClick={() => setStoreId(store.id)}
                >
                  {storeId === store.id ? 'Магазин выбран' : 'Выбрать магазин'}
                </Button>
              </Card>
            ))}
          </div>
          <div className="form-actions">
            <Button
              disabled={busy}
              onClick={async () => {
                const id = `request-${crypto.randomUUID()}`
                const result = await run({
                  type: 'create_request',
                  requestId: id,
                  ownerId: actor.userId,
                  storeId,
                  allowPartial: false,
                  items: [],
                })
                if (result.ok) navigate(`/requests/${id}/edit`)
              }}
            >
              Перейти к продуктам
            </Button>
          </div>
          <Notice>
            Не вводите настоящие персональные данные. Эта демонстрация показывает выбор товаров и
            проверку заявки.
          </Notice>
        </>
      )}
    </>
  )
}
export function RequestPage({ edit = false }: { edit?: boolean }) {
  const { id = '' } = useParams()
  const { actor } = useBusiness()
  const query = useApiQuery(
    useCallback(
      async (api: AidApplicationPort) => ({
        detail: unwrap(await api.request(actor, id)),
        catalog: await api.catalog(),
      }),
      [actor, id],
    ),
  )
  if (!query.data) return <QueryState error={query.error} retry={query.retry} />
  const { detail, catalog } = query.data
  const request = detail.request
  return (
    <>
      <BackLink to="/requests">К моим заявкам</BackLink>
      <PageHeader
        title={edit ? 'Каталог магазина' : `Заявка №${referenceLabel(request.id)}`}
        description={edit ? undefined : 'Ваши продукты, приоритеты и условия получения.'}
      />
      <div className="cluster">
        <StatusBadge status={request.status} />
        {edit && <span className="muted small">Заявка №{referenceLabel(request.id)}</span>}
        {request.identityVerified && <Badge tone="success">Личность проверена</Badge>}
        {request.needVerified && <Badge tone="success">Потребность подтверждена</Badge>}
      </div>
      {edit && request.status === 'draft' ? (
        <RequestEditor
          key={`${request.id}-${request.revision}`}
          request={request}
          catalog={catalog}
          maxQuantity={detail.maxQuantity}
          maxUnits={detail.maxUnits}
          cooldownDays={detail.cooldownDays}
          limit={detail.limitKopecks}
        />
      ) : (
        <div className="two-columns">
          <Card className="stack">
            <Progress
              funded={sumMoney(
                request.items.map((item) =>
                  lineTotal(item.product.unitPriceKopecks, item.fundedQuantity),
                ),
              )}
              total={sumMoney(
                request.items.map((item) =>
                  lineTotal(item.product.unitPriceKopecks, item.quantity),
                ),
              )}
            />
            {request.status !== 'draft' && request.status !== 'review' && (
              <p className="muted small">Сбор до {dateLabel(request.deadline)}</p>
            )}
            {request.items.length ? (
              request.items.map((item) => (
                <div className="detail-line" key={item.id}>
                  <div className="line-copy">
                    <strong>
                      {item.product.name} × {item.quantity}
                    </strong>
                    <span className="muted small">
                      {item.product.pack} · Оплачено {item.fundedQuantity} из {item.quantity}
                    </span>
                    <span className="small">
                      {item.priority === 'essential' ? 'Необходимо' : 'Желательно'} ·{' '}
                      {item.substituteIds.length ? 'Согласованы аналоги' : 'Без замен'}
                    </span>
                  </div>
                  <span className="money">
                    {formatMoney(lineTotal(item.product.unitPriceKopecks, item.quantity))}
                  </span>
                </div>
              ))
            ) : (
              <p className="muted">В черновике пока нет продуктов.</p>
            )}
          </Card>
          <Card className="summary-panel">
            <h2>Что дальше</h2>
            <p>
              {request.status === 'draft'
                ? 'Добавьте товары, проверьте приоритеты и отправьте заявку организации.'
                : request.status === 'review'
                  ? 'Организация проверяет заявку. Следите за статусом здесь.'
                  : request.status === 'rejected'
                    ? 'Заявка отклонена. Обратитесь к оператору демонстрационной организации для уточнения.'
                    : request.status === 'closed'
                      ? 'Сбор закрыт. Если были оплаченные продукты, средства учтены по заранее выбранным правилам остатков.'
                      : request.status === 'expired'
                        ? 'Срок сбора истёк. Организация может продлить сбор, исполнить разрешённую часть или закрыть заявку.'
                        : request.status === 'fulfilled' || request.status === 'partially_fulfilled'
                          ? 'Получение подтверждено. Благодарность не обязательна.'
                          : 'Вы увидите готовность заказа и код получения на этом экране.'}
            </p>
            <p>Частичная выдача: {request.allowPartial ? 'разрешена' : 'не разрешена'}</p>
            {request.status === 'draft' && (
              <LinkButton to={`/requests/${request.id}/edit`}>Редактировать продукты</LinkButton>
            )}
            {detail.orderId && (
              <LinkButton to={`/pickup/${detail.orderId}`}>Получить код / статус выдачи</LinkButton>
            )}
            <Notice>
              Состав опубликованной заявки защищён от изменения. Проверки не раскрывают ваши
              обстоятельства благотворителям.
            </Notice>
          </Card>
        </div>
      )}
      {edit && request.status !== 'draft' && (
        <Notice tone="warning">
          Редактирование доступно только для черновика. Текущий состав уже передан на проверку или
          опубликован.
        </Notice>
      )}
    </>
  )
}
function RequestEditor({
  request,
  catalog,
  maxQuantity,
  maxUnits,
  cooldownDays,
  limit,
}: {
  request: ManagedRequest
  catalog: CatalogData
  maxQuantity: number
  maxUnits: number
  cooldownDays: number
  limit: number
}) {
  const { run, busy, workflow } = useBusiness()
  const navigate = useNavigate()
  const [storeId, setStoreId] = useState(request.storeId)
  const [items, setItems] = useState<DraftLine[]>(
    request.items.map((item) => ({
      productId: item.product.id,
      quantity: item.quantity,
      priority: item.priority,
      substituteIds: item.substituteIds,
    })),
  )
  const [partial, setPartial] = useState(request.allowPartial)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  function quantity(productId: string, quantity: number) {
    setItems((current) =>
      quantity === 0
        ? current.filter((item) => item.productId !== productId)
        : current.some((item) => item.productId === productId)
          ? current.map((item) => (item.productId === productId ? { ...item, quantity } : item))
          : [...current, { productId, quantity, priority: 'essential', substituteIds: [] }],
    )
  }
  async function save(submit: boolean) {
    await workflow(async () => {
      const result = await run({
        type: 'edit_request',
        requestId: request.id,
        storeId,
        allowPartial: partial,
        items,
      })
      if (!result.ok) return
      if (submit) {
        if (!(await run({ type: 'submit_request', requestId: request.id })).ok) return
      }
      navigate(`/requests/${request.id}`)
    })
  }
  const total = sumMoney(
    items.map((item) =>
      lineTotal(
        catalog.stock.find(
          (stock) => stock.storeId === storeId && stock.productId === item.productId,
        )?.unitPriceKopecks ?? 0,
        item.quantity,
      ),
    ),
  )
  const products = catalog.products.filter(
    (product) =>
      catalog.stock.some((stock) => stock.storeId === storeId && stock.productId === product.id) &&
      (category === 'all' || product.category === category) &&
      product.name.toLocaleLowerCase('ru').includes(search.toLocaleLowerCase('ru')),
  )
  const minimum = catalog.stores.find((store) => store.id === storeId)!.minimumOrderKopecks
  const unitCount = items.reduce((sum, item) => sum + item.quantity, 0)
  const submissionHint = !items.length
    ? 'Добавьте хотя бы один продукт.'
    : total < minimum
      ? `До минимума магазина не хватает ${formatMoney(minimum - total)}. Добавьте продукты или сохраните черновик.`
      : total > limit
        ? `Уберите продукты на ${formatMoney(total - limit)}, чтобы уложиться в лимит.`
        : unitCount > maxUnits
          ? `Уменьшите количество: в заявке допускается до ${maxUnits} единиц.`
          : ''
  return (
    <div className="request-editor">
      <FlowProgress
        label="Новая заявка"
        steps={['Магазин', 'Продукты и условия', 'Проверка организации']}
        current={1}
      />
      <Card className="form-stack catalog-tools">
        <span className="eyebrow">Выбирайте то, что нужно вам</span>
        <h2>Продукты на каждый день</h2>
        <details className="decision-history">
          <summary>Магазин и условия сборки</summary>
          <Select
            label="Магазин для заявки"
            value={storeId}
            onChange={(event) => {
              setStoreId(event.target.value)
              setItems([])
            }}
          >
            {catalog.stores.map((store) => (
              <option key={store.id} value={store.id} disabled={!store.assemblyEnabled}>
                {store.city} · {store.address}
              </option>
            ))}
          </Select>
          <p className="muted small">
            При смене магазина состав нужно выбрать заново. До сохранения исходный черновик остаётся
            прежним.
          </p>
        </details>
        <div className="catalog-filters">
          <Field
            type="search"
            label="Найти продукт"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <Select
            label="Категория продуктов"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="all">Все продукты</option>
            <option value="grains">Крупы и макароны</option>
            <option value="dairy">Молочное</option>
            <option value="other">Другие продукты</option>
          </Select>
        </div>
      </Card>

      <div className="catalog-grid request-products">
        {products.map((product) => {
          const stock = catalog.stock.find(
            (stock) => stock.storeId === storeId && stock.productId === product.id,
          )!
          return (
            <ProductCard
              key={product.id}
              product={{ ...product, unitPriceKopecks: stock.unitPriceKopecks }}
              quantity={items.find((item) => item.productId === product.id)?.quantity ?? 0}
              max={Math.min(maxQuantity, stock.availableQuantity)}
              onChange={(value) => quantity(product.id, value)}
            />
          )
        })}
      </div>
      {products.length === 0 && (
        <EmptyState title="Ничего не найдено">Измените поисковый запрос или категорию.</EmptyState>
      )}
      <Card className="summary-panel request-summary">
        <h2>Состав заявки</h2>
        <span className="money" aria-live="polite">
          {formatMoney(total)} из {formatMoney(limit)}
        </span>
        <p className="muted small">
          Минимум заказа магазина:{' '}
          {formatMoney(catalog.stores.find((store) => store.id === storeId)!.minimumOrderKopecks)}.
        </p>
        <p className="small">
          Товаров: {unitCount} из {maxUnits}. Одного товара — до {maxQuantity} единиц.
        </p>
        <details className="decision-history">
          <summary>Условия программы и повторная подача</summary>
          <p className="muted small">
            Лимит проверяется при сохранении и подаче. Личность и потребность подтверждаются
            независимо организацией.
          </p>
          <p className="muted small">
            {request.exception?.allowAdditionalActive
              ? 'Организация разрешила дополнительную активную заявку.'
              : 'Одна активная заявка одновременно.'}{' '}
            {request.exception?.waiveCooldown
              ? 'Для этой заявки организация отменила интервал повторной подачи.'
              : `Интервал повторной подачи для текущего уровня — ${cooldownDays} дн.`}
          </p>
        </details>
        {submissionHint && (
          <Notice tone="warning" live>
            {submissionHint}
          </Notice>
        )}
        <Switch
          label="Разрешить частичную выдачу"
          checked={partial}
          onChange={setPartial}
          hint="Можно получить оплаченную часть при соблюдении минимума магазина."
        />
      </Card>
      <div id="request-priorities" className="request-priorities">
        <Card className="stack">
          <h2 id="request-priorities-title" tabIndex={-1}>
            Приоритеты и допустимые замены
          </h2>
          {items.length ? (
            items.map((item) => {
              const product = catalog.products.find((product) => product.id === item.productId)!
              return (
                <div className="detail-line" key={item.productId}>
                  <div className="line-copy">
                    <h3>{product.name}</h3>
                    <span className="muted small">{product.pack}</span>
                  </div>
                  <QuantityStepper
                    label={`В заявке: ${product.name}`}
                    value={item.quantity}
                    max={maxQuantity}
                    onChange={(value) => quantity(item.productId, value)}
                  />
                  <Select
                    label={`Приоритет: ${product.name}`}
                    value={item.priority}
                    onChange={(event) =>
                      setItems((current) =>
                        current.map((value) =>
                          value.productId === item.productId
                            ? { ...value, priority: event.target.value as DraftLine['priority'] }
                            : value,
                        ),
                      )
                    }
                  >
                    <option value="essential">Необходимо</option>
                    <option value="desirable">Желательно</option>
                  </Select>
                  <details className="request-settings">
                    <summary>
                      Допустимые замены:{' '}
                      {item.substituteIds.length ? item.substituteIds.length : 'без замен'}
                    </summary>
                    <p className="muted small">
                      Только явно согласованные товары. Автоматической подмены в демо нет.
                    </p>
                    {catalog.products
                      .filter((other) => other.id !== product.id)
                      .map((other) => (
                        <Checkbox
                          key={other.id}
                          label={other.name}
                          checked={item.substituteIds.includes(other.id)}
                          onChange={(event) => {
                            const checked = event.target.checked
                            setItems((current) =>
                              current.map((value) =>
                                value.productId === item.productId
                                  ? {
                                      ...value,
                                      substituteIds: checked
                                        ? [...value.substituteIds, other.id]
                                        : value.substituteIds.filter((id) => id !== other.id),
                                    }
                                  : value,
                              ),
                            )
                          }}
                        />
                      ))}
                  </details>
                </div>
              )
            })
          ) : (
            <p className="muted">Сначала добавьте продукты из каталога.</p>
          )}
          <div className="form-actions">
            <Button variant="outline" disabled={busy} onClick={() => void save(false)}>
              Сохранить черновик
            </Button>
            <Button disabled={busy || !!submissionHint} onClick={() => void save(true)}>
              Отправить на проверку
            </Button>
          </div>
          {submissionHint && (
            <p className="muted small">
              Отправка станет доступна, когда выполнены условия выше. Черновик можно сохранить
              сейчас.
            </p>
          )}
        </Card>
      </div>
      {unitCount > 0 && (
        <div
          className="catalog-summary-bar"
          role="region"
          aria-label="Быстрый переход к составу заявки"
        >
          <ShoppingBasket size={24} aria-hidden="true" />
          <div>
            <strong>{formatMoney(total)}</strong>
            <span className="small muted">
              Товаров: {unitCount} · лимит {formatMoney(limit)}
            </span>
          </div>
          <Button
            variant="secondary"
            onClick={() => {
              document
                .getElementById('request-priorities')
                ?.scrollIntoView({ block: 'start', behavior: 'instant' })
              document.getElementById('request-priorities-title')?.focus()
            }}
          >
            К составу
          </Button>
        </div>
      )}
    </div>
  )
}
export function Pickup() {
  const { id = '' } = useParams()
  const { actor } = useBusiness()
  const [copyMessage, setCopyMessage] = useState('')
  const query = useApiQuery(
    useCallback(
      async (api: AidApplicationPort) => unwrap(await api.pickup(actor, id)),
      [actor, id],
    ),
  )
  if (!query.data) return <QueryState error={query.error} retry={query.retry} />
  const value = query.data
  return (
    <>
      <PageHeader
        title={
          value.status === 'issued'
            ? 'Продукты получены'
            : value.status === 'cancelled'
              ? 'Заказ отменён'
              : value.pickup
                ? 'Ваш код получения'
                : 'Заказ готовится'
        }
        description="Код используется один раз в пределах состояния этой демонстрации."
      />
      <div className="two-equal">
        <Card className="qr-panel">
          <StatusBadge status={value.status} />
          {value.pickup && value.status !== 'cancelled' ? (
            <>
              <QRCodeSVG
                value={value.pickup.qrPayload}
                size={240}
                marginSize={4}
                title="Тестовый QR-код получения"
              />
              <p className="pickup-number">{value.pickup.number}</p>
              <p className="muted small">До {dateLabel(value.pickup.expiresAt)} по часам демо.</p>
              {value.pickup.redeemedAt ? (
                <Notice tone="success">
                  Выдача подтверждена {dateLabel(value.pickup.redeemedAt)}. Повторное использование
                  отклоняется.
                </Notice>
              ) : (
                <Button
                  variant="secondary"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(value.pickup!.number)
                      setCopyMessage('Номер скопирован')
                    } catch {
                      setCopyMessage('Не удалось скопировать. Перепишите номер, показанный выше.')
                    }
                  }}
                >
                  Скопировать номер
                </Button>
              )}
              <p role="status">{copyMessage}</p>
            </>
          ) : (
            <Notice>
              {value.status === 'cancelled'
                ? 'Заказ отменён. Код больше не действует.'
                : 'Код появится после подтверждения готовности магазином.'}
            </Notice>
          )}
        </Card>
        <Card className="stack">
          <h2>Где получить</h2>
          <p>
            {value.city}
            <br />
            {value.address}
          </p>
          <p className="muted">Покажите код оператору демо-магазина — как номер обычного заказа.</p>
          <Notice tone="warning">
            Демо-код не действует в настоящем магазине. Камера и внешняя система выдачи не
            подключены.
          </Notice>
          <LinkButton variant="outline" to="/requests">
            К моим заявкам
          </LinkButton>
        </Card>
      </div>
    </>
  )
}
