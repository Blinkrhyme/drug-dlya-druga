import { useCallback, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useBusiness } from '../../app/business-context'
import { unwrap, useApiQuery } from '../../app/use-api-query'
import { useDemo, roleLabels } from '../../demo/context'
import type { AidApplicationPort } from '../../domain/ports'
import type { ManagedRequest } from '../../domain/core-model'
import { formatMoney, lineTotal, sumMoney } from '../../domain/money'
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
  Select,
} from '../../ui/primitives'
import { BackLink, PageHeader, PolicyLabel, QueryState, StatusBadge } from '../shared'
import { dateLabel, parseRubles, referenceLabel, statusLabels } from '../format'
import { downloadCSV } from './report-export'
import { ReportSummary } from './ReportSummary'

export function Moderation() {
  const { actor } = useBusiness()
  const { role } = useDemo()
  const [params, setParams] = useSearchParams()
  const filter = params.get('status') ?? 'all'
  const search = params.get('q') ?? ''
  function filterBy(key: string, value: string) {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        if (!value || value === 'all') next.delete(key)
        else next.set(key, value)
        return next
      },
      { replace: true },
    )
  }
  const query = useApiQuery(
    useCallback(async (api: AidApplicationPort) => unwrap(await api.moderation(actor)), [actor]),
  )
  const filtered = query.data?.filter(
    (request) =>
      (filter === 'all' || request.status === filter) &&
      `${request.id} ${referenceLabel(request.id)} ${request.city}`
        .toLocaleLowerCase('ru')
        .includes(search.trim().toLocaleLowerCase('ru')),
  )
  return (
    <>
      <PageHeader
        title={role === 'partner' ? 'Назначенные заявки' : 'Заявки организации'}
        description="Две независимые проверки, понятные лимиты и журнал каждого решения."
        action={
          <LinkButton to="/reports" variant="outline">
            Отчёт по помощи
          </LinkButton>
        }
      />
      <div className="filter-panel">
        {query.data && (
          <div className="cluster small">
            <Badge tone="warning">
              На проверке: {query.data.filter((request) => request.status === 'review').length}
            </Badge>
            <Badge>
              Сбор открыт:{' '}
              {
                query.data.filter((request) => ['published', 'funding'].includes(request.status))
                  .length
              }
            </Badge>
            <Badge tone="success">
              К исполнению:{' '}
              {query.data.filter((request) => request.status === 'fulfillable').length}
            </Badge>
          </div>
        )}
        <div className="filter-fields">
          <Field
            label="Поиск заявки"
            type="search"
            placeholder="Номер или город"
            value={search}
            onChange={(event) => filterBy('q', event.target.value)}
          />
          <Select
            label="Статус заявки"
            value={filter}
            onChange={(event) => filterBy('status', event.target.value)}
          >
            <option value="all">Все статусы</option>
            {Object.entries(statusLabels)
              .filter(
                ([status]) =>
                  !['created', 'assembling', 'ready', 'issued', 'cancelled'].includes(status),
              )
              .map(([status, label]) => (
                <option key={status} value={status}>
                  {label}
                </option>
              ))}
          </Select>
        </div>
        <div className="spread small">
          <p role="status">Найдено заявок: {filtered?.length ?? 0}</p>
          {(filter !== 'all' || search) && (
            <Button variant="text" onClick={() => setParams({})}>
              Сбросить фильтры
            </Button>
          )}
        </div>
        <p className="scope-note">
          {role === 'partner'
            ? 'Только кейсы, назначенные этой НКО.'
            : 'Демонстрационная организация · все её заявки.'}
        </p>
      </div>
      {!query.data ? (
        <QueryState error={query.error} retry={query.retry} />
      ) : filtered?.length ? (
        <div className="data-table-wrap moderation-table">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Заявка</th>
                <th scope="col">Статус и проверка</th>
                <th scope="col">Сумма</th>
                <th scope="col">Ход сбора</th>
                <th scope="col">Действие</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((request) => (
                <tr key={request.id}>
                  <td data-label="Заявка">
                    <strong>№{referenceLabel(request.id)}</strong>
                    <p className="muted small">{request.city}</p>
                  </td>
                  <td data-label="Статус и проверка">
                    <div className="stack">
                      <StatusBadge status={request.status} />
                      <div className="verification-marks">
                        {request.identityVerified && (
                          <Badge tone="success">Личность проверена</Badge>
                        )}
                        {request.needVerified && (
                          <Badge tone="success">Потребность подтверждена</Badge>
                        )}
                      </div>
                    </div>
                  </td>
                  <td data-label="Сумма">
                    <span className="money">
                      {formatMoney(
                        sumMoney(
                          request.items.map((item) =>
                            lineTotal(item.product.unitPriceKopecks, item.quantity),
                          ),
                        ),
                      )}
                    </span>
                    <p className="muted small">Позиций: {request.items.length}</p>
                  </td>
                  <td data-label="Ход сбора">
                    <Progress
                      total={sumMoney(
                        request.items.map((item) =>
                          lineTotal(item.product.unitPriceKopecks, item.quantity),
                        ),
                      )}
                      funded={sumMoney(
                        request.items.map((item) =>
                          lineTotal(item.product.unitPriceKopecks, item.fundedQuantity),
                        ),
                      )}
                    />
                  </td>
                  <td data-label="Действие">
                    <LinkButton to={`/moderation/${request.id}`} variant="outline">
                      Рассмотреть заявку
                    </LinkButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Card>
          <EmptyState title="Заявок по этому фильтру нет">
            Новые заявки появятся после подачи получателем и назначения фондом.
          </EmptyState>
        </Card>
      )}
    </>
  )
}
export function ModerationDetail() {
  const { id = '' } = useParams()
  const { actor } = useBusiness()
  const query = useApiQuery(
    useCallback(
      async (api: AidApplicationPort) => ({
        detail: unwrap(await api.request(actor, id)),
        audit: unwrap(await api.audit(actor, id)),
      }),
      [actor, id],
    ),
  )
  if (!query.data) return <QueryState error={query.error} retry={query.retry} />
  const { detail, audit } = query.data
  const request = detail.request
  const total = sumMoney(
    request.items.map((item) => lineTotal(item.product.unitPriceKopecks, item.quantity)),
  )
  return (
    <>
      <BackLink to="/moderation">К очереди заявок</BackLink>
      <PageHeader
        title={`Рассмотрение заявки №${referenceLabel(id)}`}
        description={`${request.city} · операторский демо-кабинет`}
      />
      <div className="two-columns">
        <div className="stack">
          <Card className="stack">
            <div className="spread">
              <StatusBadge status={request.status} />
              <Badge>Лимит: {formatMoney(detail.limitKopecks)}</Badge>
            </div>
            <Progress
              total={total}
              funded={sumMoney(
                request.items.map((item) =>
                  lineTotal(item.product.unitPriceKopecks, item.fundedQuantity),
                ),
              )}
            />
            {request.items.map((item) => (
              <div className="detail-line" key={item.id}>
                <div className="line-copy">
                  <strong>
                    {item.product.name} × {item.quantity}
                  </strong>
                  <span className="muted small">
                    {item.priority === 'essential' ? 'Необходимо' : 'Желательно'} · Оплачено{' '}
                    {item.fundedQuantity}
                  </span>
                </div>
                <span className="money">
                  {formatMoney(lineTotal(item.product.unitPriceKopecks, item.quantity))}
                </span>
              </div>
            ))}
            <p>
              Частичная выдача: {request.allowPartial ? 'разрешена получателем' : 'не разрешена'}
            </p>
            {request.exception && (
              <Notice tone="warning">Исключение: {request.exception.reason}</Notice>
            )}
          </Card>
          <Card className="stack">
            <h2>Журнал решений</h2>
            {audit.length ? (
              <ol className="audit-list">
                {audit.slice(-3).map((event) => (
                  <li key={event.id}>
                    <strong>{eventLabels[event.type] ?? 'Операция демонстрации'}</strong>
                    <p className="muted small">
                      {dateLabel(event.at)} · {roleLabels[event.actorRole]}
                    </p>
                    {event.reason && <p>{event.reason}</p>}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="muted">Решений пока нет.</p>
            )}
            {audit.length > 3 && (
              <details className="decision-history">
                <summary>Предыдущие решения: {audit.length - 3}</summary>
                <ol className="audit-list">
                  {audit.slice(0, -3).map((event) => (
                    <li key={event.id}>
                      <strong>{eventLabels[event.type] ?? 'Операция демонстрации'}</strong>
                      <p className="muted small">
                        {dateLabel(event.at)} · {roleLabels[event.actorRole]}
                      </p>
                      {event.reason && <p>{event.reason}</p>}
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </Card>
        </div>
        <ModerationControls key={request.id} request={request} limit={detail.limitKopecks} />
      </div>
    </>
  )
}
function ModerationControls({ request, limit }: { request: ManagedRequest; limit: number }) {
  const { actor, run, busy, workflow } = useBusiness()
  const [identity, setIdentity] = useState(request.identityVerified)
  const [need, setNeed] = useState(request.needVerified)
  const [date, setDate] = useState(
    new Date(Date.parse(request.deadline) + 7 * 86_400_000).toISOString().slice(0, 10),
  )
  const [reason, setReason] = useState('Решение по демонстрационной программе')
  const [customLimit, setCustomLimit] = useState(String(limit / 100))
  const [extra, setExtra] = useState(false)
  const [cooldown, setCooldown] = useState(false)
  const editable = ['draft', 'review'].includes(request.status)
  return (
    <Card className="summary-panel">
      <h2>Решение организации</h2>
      {editable && (
        <>
          <Checkbox
            label="Личность проверена"
            checked={identity}
            onChange={(event) => setIdentity(event.target.checked)}
          />
          <Checkbox
            label="Потребность подтверждена"
            checked={need}
            onChange={(event) => setNeed(event.target.checked)}
          />
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() =>
              void run({
                type: 'verify_request',
                requestId: request.id,
                identityVerified: identity,
                needVerified: need,
              })
            }
          >
            Сохранить проверки
          </Button>
          <details>
            <summary>Назначить индивидуальные условия</summary>
            <div className="form-stack">
              <Field
                label="Индивидуальный лимит, ₽"
                value={customLimit}
                inputMode="decimal"
                onChange={(event) => setCustomLimit(event.target.value)}
              />
              <Checkbox
                label="Разрешить дополнительную активную заявку"
                checked={extra}
                onChange={(event) => setExtra(event.target.checked)}
              />
              <Checkbox
                label="Исключение из интервала повторной подачи"
                checked={cooldown}
                onChange={(event) => setCooldown(event.target.checked)}
              />
              <Button
                variant="outline"
                disabled={busy}
                onClick={() =>
                  void run({
                    type: 'grant_exception',
                    requestId: request.id,
                    reason,
                    limitKopecks: parseRubles(customLimit),
                    allowAdditionalActive: extra,
                    waiveCooldown: cooldown,
                  })
                }
              >
                Сохранить исключение
              </Button>
            </div>
          </details>
        </>
      )}
      {['draft', 'review', 'published', 'funding', 'expired', 'fulfillable'].includes(
        request.status,
      ) && (
        <>
          <Field
            label="Комментарий / причина решения"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          <Field
            label="Срок сбора"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </>
      )}
      {request.status === 'review' && (
        <>
          <Button
            disabled={busy}
            onClick={() =>
              void workflow(async () => {
                const result = await run({
                  type: 'verify_request',
                  requestId: request.id,
                  identityVerified: identity,
                  needVerified: need,
                })
                if (result.ok)
                  await run({
                    type: 'approve_request',
                    requestId: request.id,
                    deadline: `${date}T20:59:59.000Z`,
                  })
              })
            }
          >
            Проверить и одобрить
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => void run({ type: 'reject_request', requestId: request.id, reason })}
          >
            Отклонить заявку
          </Button>
        </>
      )}
      {actor.role === 'fund' && (
        <Button
          variant="outline"
          disabled={busy}
          onClick={() =>
            void run({ type: 'assign_partner', requestId: request.id, partnerId: 'partner-1' })
          }
        >
          Назначить партнёру
        </Button>
      )}
      {['published', 'funding', 'expired'].includes(request.status) && (
        <>
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() =>
              void run({
                type: 'extend_deadline',
                requestId: request.id,
                deadline: `${date}T20:59:59.000Z`,
              })
            }
          >
            Продлить сбор
          </Button>
          {request.allowPartial && (
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => void run({ type: 'prepare_fulfillment', requestId: request.id })}
            >
              Подготовить к исполнению
            </Button>
          )}
        </>
      )}
      {['published', 'funding'].includes(request.status) && (
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => void run({ type: 'expire_request', requestId: request.id })}
        >
          Зафиксировать истечение срока
        </Button>
      )}
      {['published', 'funding', 'expired', 'fulfillable'].includes(request.status) && (
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => void run({ type: 'close_request', requestId: request.id, reason })}
        >
          Закрыть сбор
        </Button>
      )}
      <Notice>
        {editable
          ? 'Личность и потребность проверяются независимо. Лимит обновится после сохранения отметок. Причина обязательна для отказа и исключений.'
          : request.status === 'ordered' ||
              request.status === 'fulfilled' ||
              request.status === 'partially_fulfilled'
            ? 'Состав зафиксирован. Ход заказа и подтверждение получения доступны в отчёте.'
            : 'Частичное исполнение возможно по согласию получателя и при достижении минимума магазина. Сроки проверяются по управляемым часам демо.'}
      </Notice>
    </Card>
  )
}
const eventLabels: Record<string, string> = {
  create_request: 'Создан черновик',
  edit_request: 'Обновлён состав',
  submit_request: 'Передана на проверку',
  assign_partner: 'Назначен партнёр',
  verify_request: 'Сохранены проверки',
  grant_exception: 'Оформлено исключение',
  approve_request: 'Заявка опубликована',
  reject_request: 'Заявка отклонена',
  extend_deadline: 'Срок продлён',
  expire_request: 'Зафиксировано истечение',
  close_request: 'Сбор закрыт',
  prepare_fulfillment: 'Подготовлена к исполнению',
  create_order: 'Создан заказ',
  start_assembly: 'Начата сборка',
  ready_order: 'Заказ готов',
  redeem_pickup: 'Получение подтверждено',
  cancel_order: 'Заказ отменён',
}
export function Reports() {
  const { actor } = useBusiness()
  const { role } = useDemo()
  const query = useApiQuery(
    useCallback(async (api: AidApplicationPort) => unwrap(await api.totals(actor)), [actor]),
  )
  if (!query.data) return <QueryState error={query.error} retry={query.retry} />
  const data = query.data
  return (
    <>
      <PageHeader
        title="Отчёт по помощи"
        description={
          role === 'partner'
            ? 'Результаты только по назначенным заявкам партнёра.'
            : 'Взносы, сборка и подтверждённое получение по демонстрационной организации.'
        }
        action={
          <Button variant="outline" onClick={() => downloadCSV(data)}>
            Выгрузить CSV
          </Button>
        }
      />
      <Notice tone="warning">
        Демо-данные. Подтверждение тестового взноса, готовность заказа и факт выдачи — отдельные
        события. Настоящие деньги не переводятся.
      </Notice>
      <ReportSummary data={data} />
      <div className="two-columns">
        <div className="stack">
          <Card className="stack">
            <h2>Заявки и результат</h2>
            {data.requests.length ? (
              <div
                className="data-table-wrap"
                tabIndex={0}
                role="region"
                aria-label="Заявки и результат"
              >
                <table className="data-table">
                  <caption className="sr-only">Статусы заявок в области доступа</caption>
                  <thead>
                    <tr>
                      <th scope="col">Заявка</th>
                      <th scope="col">Город</th>
                      <th scope="col">Результат</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.requests.map((request) => (
                      <tr key={request.id}>
                        <td>
                          <Link to={`/moderation/${request.id}`}>
                            №{referenceLabel(request.id)}
                          </Link>
                        </td>
                        <td>{request.city}</td>
                        <td>
                          <StatusBadge status={request.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted">В этой области доступа пока нет заявок.</p>
            )}
          </Card>
          <Card className="stack">
            <h2>Сборка и подтверждение выдачи</h2>
            <p className="muted small">
              Готовность заказа не означает получение. Для каждой выдачи требуется отдельное
              подтверждение магазина.
            </p>
            {data.orders.length ? (
              <div
                className="data-table-wrap"
                tabIndex={0}
                role="region"
                aria-label="Заказы и факты выдачи"
              >
                <table className="data-table">
                  <caption className="sr-only">Заказы и подтверждение получения</caption>
                  <thead>
                    <tr>
                      <th scope="col">Заявка</th>
                      <th scope="col">Заказ</th>
                      <th scope="col">Стоимость</th>
                      <th scope="col">Получение</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.orders.map((order) => (
                      <tr key={order.id}>
                        <td>
                          <Link to={`/moderation/${order.requestId}`}>
                            №{referenceLabel(order.requestId)}
                          </Link>
                        </td>
                        <td>
                          <StatusBadge status={order.status} />
                        </td>
                        <td className="money">{formatMoney(order.amountKopecks)}</td>
                        <td>{order.issuedAt ? dateLabel(order.issuedAt) : 'Не подтверждено'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Notice>
                Заказов пока нет. Оплаченные продукты появятся здесь после оформления.
              </Notice>
            )}
          </Card>
        </div>
        <Card className="stack">
          <h2>Учёт остатков</h2>
          <p>
            <strong>Ожидает завершения: {formatMoney(data.pendingResidualKopecks)}</strong>
          </p>
          <p className="muted small">
            До выдачи разница стоимости ожидает завершения заказа. После выдачи или отмены она
            учитывается по исходному правилу благотворителя.
          </p>
          {data.residuals.length ? (
            data.residualPolicies
              .filter((entry) => entry.pendingKopecks + entry.processedKopecks > 0)
              .map((entry) => (
                <div className="detail-line" key={entry.policy}>
                  <div className="line-copy">
                    <strong>
                      <PolicyLabel policy={entry.policy} />
                    </strong>
                    <span>Учтено: {formatMoney(entry.processedKopecks)}</span>
                    <span className="muted small">
                      Ожидает: {formatMoney(entry.pendingKopecks)}
                    </span>
                  </div>
                </div>
              ))
          ) : (
            <p className="muted">Остатков пока нет.</p>
          )}
          {data.residuals.length > 0 && (
            <details className="decision-history">
              <summary>Проводки по единицам: {data.residuals.length}</summary>
              <div>
                {data.residuals.map((entry) => (
                  <p className="small" key={entry.id}>
                    {formatMoney(entry.amountKopecks)} · <PolicyLabel policy={entry.policy} /> ·{' '}
                    {entry.status === 'processed' ? 'Учтено в демо' : 'Ожидает завершения'}
                  </p>
                ))}
              </div>
            </details>
          )}
          <Notice>
            Реальные переводы и возвраты не выполняются. Показатели отражают только демонстрационный
            учёт.
          </Notice>
        </Card>
      </div>
    </>
  )
}
