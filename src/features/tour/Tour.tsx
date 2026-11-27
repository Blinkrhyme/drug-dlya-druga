import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { GroceryScene } from '../../ui/food-art'
import { useBusiness } from '../../app/business-context'
import { useApiQuery } from '../../app/use-api-query'
import { useDemo } from '../../demo/context'
import { performTourStep, readTour, tourIds, tourRoles, tourSteps } from '../../demo/jury-tour'
import type { AidApplicationPort } from '../../domain/ports'
import { formatMoney } from '../../domain/money'
import { Badge, Button, Card, Notice } from '../../ui/primitives'
import { FlowProgress, PageHeader, QueryState } from '../shared'
import { ReportSummary } from '../organization/ReportSummary'

export function Tour() {
  const { ui, patchUI, api, run, reset, busy, refresh, workflow } = useBusiness()
  const { setRole } = useDemo()
  const [running, setRunning] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const query = useApiQuery(
    useCallback(
      async (port: AidApplicationPort) =>
        ui.tourSession
          ? readTour(port, ui.tourSession, ui.tourCodeSeen, ui.tourRepeatRejected)
          : null,
      [ui.tourSession, ui.tourCodeSeen, ui.tourRepeatRejected],
    ),
  )
  async function start() {
    if (!(await reset())) return
    patchUI({ tourSession: crypto.randomUUID(), tourCodeSeen: false, tourRepeatRejected: false })
    setRole('recipient')
    setError('')
  }
  async function next() {
    if (!query.data || !ui.tourSession || running) return
    const session = ui.tourSession
    const step = query.data.step
    setRunning(true)
    setError('')
    setRole(tourRoles[step]!)
    patchUI({ recipientId: 'recipient-3', donorId: 'donor-1', storeId: 'store-1' })
    try {
      await workflow(async () => {
        if (step === 8) {
          navigate('/reports')
          return
        }
        const result = await performTourStep({ api, session, step, execute: run })
        if (result.codeSeen) patchUI({ tourCodeSeen: true })
        if (result.repeatRejected) patchUI({ tourRepeatRejected: true })
        setRole(tourRoles[Math.min(step + 1, tourRoles.length - 1)]!)
        await refresh()
        query.retry()
      })
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Не удалось выполнить шаг')
    } finally {
      setRunning(false)
    }
  }
  const step = query.data?.step ?? 0
  return (
    <>
      <PageHeader
        title="Тур для жюри"
        description={
          step === 8
            ? 'Итог реальных операций демонстрационного ядра.'
            : 'Полный цикл через пять ролей. Все кнопки выполняют настоящие операции демонстрационного ядра.'
        }
      />
      {ui.tourSession && (
        <FlowProgress
          label="Прогресс экскурсии"
          steps={tourSteps.map(([, label]) => label)}
          current={step === 8 ? 9 : step}
          showLabels={false}
        />
      )}
      {!ui.tourSession ? (
        <Card className="illustrated-panel tour-intro">
          <div className="stack">
            <Badge tone="success">Около 3–5 минут · пять ролей</Badge>
            <h2>От заявки до подтверждённого получения</h2>
            <p>
              Создадим новую заявку, назначим партнёра, оплатим товары двух корзин, снизим цену
              молока, соберём и выдадим заказы. Затем проверим отказ повторного кода и отчёт.
            </p>
            <Notice tone="warning">
              Новый тур сбросит текущие демонстрационные операции и выбранные товары.
            </Notice>
            <div>
              <Button disabled={busy} onClick={() => void start()}>
                Начать тур с чистого состояния
              </Button>
            </div>
          </div>
          <GroceryScene />
        </Card>
      ) : query.loading || !query.data ? (
        <div className="stack">
          <QueryState error={query.error} retry={query.retry} />
          {query.error && (
            <Button variant="outline" disabled={busy} onClick={() => void start()}>
              Начать новый тур со сбросом
            </Button>
          )}
        </div>
      ) : (
        <div className="two-columns">
          <Card className="stack tour-results">
            <div className="spread">
              <Badge tone="success">
                {step === 8 ? 'Экскурсия завершена' : `Шаг ${step + 1} из 9`}
              </Badge>
              <span className="muted small">{tourSteps[step]![0]}</span>
            </div>
            <h2>{step === 8 ? 'Помощь дошла до получателей' : tourSteps[step]![1]}</h2>
            <p>{descriptions[step]}</p>
            {step < 8 && (
              <div className="tour-role small">
                <strong>
                  {step === 8 ? 'Итог видит фонд' : `Действие выполняет: ${tourSteps[step]![0]}`}
                </strong>
                <p>
                  Перспектива в шапке переключается при выполнении шага. Все роли работают с одной
                  сохранённой историей.
                </p>
              </div>
            )}
            {step > 0 && step < 8 && <Notice tone="success">{outcomes[step]}</Notice>}
            {step === 8 && query.data.report && (
              <>
                <ReportSummary data={query.data.report} compact />
                <p>
                  В экскурсии подтверждено выдач:{' '}
                  <strong>
                    {query.data.orders.filter((order) => order.status === 'issued').length}
                  </strong>
                  . Все суммы — демонстрационный учёт.
                </p>
                {(query.data.report.confirmedKopecks !== query.data.contribution?.amountKopecks ||
                  query.data.report.issuedOrderCount !==
                    query.data.orders.filter((order) => order.status === 'issued').length) && (
                  <p className="muted small">
                    Итог организации также включает операции, выполненные в кабинетах во время
                    экскурсии.
                  </p>
                )}
              </>
            )}
            {step < 8 && query.data.contribution && (
              <p>
                Выбрано на <strong>{formatMoney(query.data.contribution.amountKopecks)}</strong> ·{' '}
                {query.data.contribution.paymentStatus === 'confirmed'
                  ? 'тестовый платёж подтверждён'
                  : 'ожидает подтверждения'}
              </p>
            )}
            {step >= 5 && step < 8 && query.data.pickup?.pickup && (
              <div className="qr-panel">
                <QRCodeSVG
                  value={query.data.pickup.pickup.qrPayload}
                  size={200}
                  marginSize={4}
                  title="QR получения в туре"
                />
                <p className="pickup-number">{query.data.pickup.pickup.number}</p>
              </div>
            )}
            {error && (
              <Notice tone="error" live>
                {error}
              </Notice>
            )}
            {ui.tourRepeatRejected && (
              <Notice tone="success">
                Повторное использование отклонено ядром: код уже использован.
              </Notice>
            )}
            <Button disabled={busy || running} onClick={() => void next()}>
              {running ? 'Выполняем операции…' : buttons[step]}
            </Button>
            <div className="cluster">
              <Button
                variant="text"
                onClick={() => {
                  setRole('donor')
                  navigate('/browse')
                }}
              >
                Посмотреть витрину
              </Button>
              <Button
                variant="text"
                onClick={() => {
                  setRole('donor')
                  navigate(
                    step === 8 && ui.tourSession
                      ? `/contributions/${tourIds(ui.tourSession).contribution}`
                      : '/history',
                  )
                }}
              >
                История помощи
              </Button>
            </div>
            <Button variant="outline" disabled={busy || running} onClick={() => void start()}>
              Начать новый тур со сбросом
            </Button>
          </Card>
          <Card className="stack">
            <details open={step < 8}>
              <summary>Путь демонстрации</summary>
              <ol className="tour-steps">
                {tourSteps.map(([role, label], index) => (
                  <li key={label} aria-current={index === step ? 'step' : undefined}>
                    <span aria-hidden="true">{index < step ? '✓' : index + 1}</span>
                    <div>
                      {label}
                      <p className="muted small">{role}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <Notice>
                Переходы определяются сохранёнными заявками, платежами и заказами. После
                перезагрузки можно продолжить тур.
              </Notice>
            </details>
          </Card>
        </div>
      )}
    </>
  )
}
const buttons = [
  'Создать и отправить заявку',
  'Подтвердить потребность и опубликовать',
  'Выбрать товары двух корзин',
  'Выполнить тестовую оплату',
  'Снизить цену и собрать заказы',
  'Код получен, перейти к выдаче',
  'Выдать оба заказа',
  'Попробовать повторный код',
  'Открыть финансовый результат',
]
const descriptions = [
  'Получатель 3 выбирает гречку и две упаковки молока. Заявка сохраняется и передаётся организации.',
  'Фонд назначает новую заявку партнёру. НКО отдельно подтверждает потребность и публикует анонимную корзину.',
  'Один выбор объединяет новую заявку и корзину №1042. Создаётся временный резерв, финансирования ещё нет.',
  'Подтверждаем точную сумму и заранее выбранную политику остатка. Платёж ещё не означает получение.',
  'Магазин меняет демо-цену молока с 79 до 72 ₽. Ядро рассчитывает разницу, оформляет два заказа и проводит сборку.',
  'Получатель видит свой настоящий QR-payload из записи заказа. Номер доступен и без камеры.',
  'Оператор магазина погашает коды двух заказов. Для каждого появляется отдельный факт выдачи.',
  'Снова передаём уже погашенный код новой командой. Ядро должно отклонить выдачу.',
  'Фонд видит поступившую сумму, фактически выданные продукты и остатки по исходной политике.',
]
const outcomes = [
  '',
  'Заявка сохранена и отправлена на проверку.',
  'Потребность подтверждена. Анонимная корзина опубликована.',
  'Товары двух корзин зарезервированы. Финансирование ещё не подтверждено.',
  'Тестовый взнос учтён. Продукты пока не выданы.',
  'Оба заказа собраны. Разница цены ожидает окончательного исполнения.',
  'Получатель посмотрел код. Само чтение кода не подтверждает получение.',
  'Магазин подтвердил обе выдачи. Остатки учтены по исходному правилу.',
  'Повторная выдача отклонена. Финансовый результат подтверждён сохранёнными операциями.',
]
