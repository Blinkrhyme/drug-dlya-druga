import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Suspense, useEffect, type ReactNode } from 'react'
import {
  BarChart3,
  ClipboardList,
  Clock3,
  HandHeart,
  Package,
  Play,
  PlusCircle,
  ScanLine,
  ShoppingBasket,
  type LucideIcon,
} from 'lucide-react'
import { useDemo, roleLabels } from '../demo/context'
import { useBusiness } from '../app/business-context'
import type { Role, ResidualPolicy } from '../domain/model'
import { Badge, Button, Card, EmptyState, LinkButton, Notice, Select } from '../ui/primitives'
import { statusLabels } from './format'
import './workspace.css'

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string
  description?: string
  action?: ReactNode
}) {
  useEffect(() => {
    document.title = `${title} · Друг для друга`
  }, [title])
  return (
    <div className="page-heading">
      <div className="stack">
        <span className="eyebrow">Друг для друга</span>
        <h1>{title}</h1>
        {description && <p className="muted">{description}</p>}
      </div>
      {action}
    </div>
  )
}
export function QueryState({ error, retry }: { error?: string; retry: () => void }) {
  return (
    <Card>
      {error ? (
        <EmptyState
          title="Не удалось открыть данные"
          action={
            <Button variant="outline" onClick={retry}>
              Попробовать снова
            </Button>
          }
        >
          {error}
        </EmptyState>
      ) : (
        <Notice live>Загружаем данные…</Notice>
      )}
    </Card>
  )
}
export function RoleGate({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { role, setRole } = useDemo()
  if (!roles.includes(role))
    return (
      <div className="workspace">
        <EmptyState
          title="Этот экран доступен другой роли"
          action={
            <Button onClick={() => setRole(roles[0]!)}>
              Смотреть как: {roleLabels[roles[0]!]}
            </Button>
          }
        >
          Выбрана перспектива «{roleLabels[role]}». Данные других участников здесь не отображаются.
        </EmptyState>
      </div>
    )
  return children
}
const links: Record<Role, [string, string][]> = {
  donor: [
    ['/browse', 'Витрина'],
    ['/help', 'Моя помощь'],
    ['/history', 'История'],
  ],
  recipient: [
    ['/requests', 'Мои заявки'],
    ['/requests/new', 'Новая заявка'],
  ],
  fund: [
    ['/moderation', 'Заявки'],
    ['/reports', 'Отчёт'],
  ],
  partner: [
    ['/moderation', 'Заявки'],
    ['/reports', 'Отчёт'],
  ],
  store: [
    ['/store/orders', 'Заказы'],
    ['/store/pickup', 'Выдача'],
  ],
}
const navigationIcons: Record<string, LucideIcon> = {
  '/browse': ShoppingBasket,
  '/help': HandHeart,
  '/history': Clock3,
  '/requests': ClipboardList,
  '/requests/new': PlusCircle,
  '/moderation': ClipboardList,
  '/reports': BarChart3,
  '/store/orders': Package,
  '/store/pickup': ScanLine,
}
export function Workspace({ children }: { children: ReactNode }) {
  const { role } = useDemo()
  const { ui, actor, patchUI, feedback, clearFeedback, storageWarning, busy } = useBusiness()
  const { pathname } = useLocation()
  const operations = ['fund', 'partner', 'store'].includes(role) && pathname !== '/tour'
  useEffect(() => {
    clearFeedback()
  }, [pathname, actor.userId, role, clearFeedback])
  const navigate = useNavigate()
  const selector =
    role === 'recipient' ? (
      <Select
        label="Демо-получатель"
        value={ui.recipientId}
        onChange={(event) => {
          patchUI({ recipientId: event.target.value })
          navigate('/requests')
        }}
      >
        {['recipient-1', 'recipient-2', 'recipient-3'].map((id, index) => (
          <option key={id} value={id}>
            Получатель {index + 1}
          </option>
        ))}
      </Select>
    ) : role === 'donor' ? (
      <Select
        label="Демо-благотворитель"
        value={ui.donorId}
        onChange={(event) => {
          patchUI({ donorId: event.target.value, selection: [] })
          navigate('/history')
        }}
      >
        <option value="donor-1">Участник 1</option>
        <option value="donor-2">Участник 2</option>
      </Select>
    ) : role === 'store' ? (
      <Select
        label="Демо-магазин"
        value={ui.storeId}
        onChange={(event) => {
          patchUI({ storeId: event.target.value })
          navigate('/store/orders')
        }}
      >
        <option value="store-1">Москва · Сосновая, 12</option>
        <option value="store-2">Казань · Тихая, 8</option>
        <option value="store-3">Москва · Полевая, 3</option>
      </Select>
    ) : (
      <Badge tone="success">{role === 'fund' ? 'Демо-фонд' : 'Демо-партнёр'}</Badge>
    )
  return (
    <div className={`workspace workspace--${operations ? 'operations' : 'consumer'}`}>
      <div className="workspace-toolbar">
        <span className="workspace-kicker">Рабочий кабинет</span>
        <nav aria-label="Кабинет">
          {links[role].map(([path, label]) => {
            const Icon = navigationIcons[path]!
            return (
              <NavLink key={path} to={path} end={path === '/requests'}>
                <Icon size={20} aria-hidden="true" />
                <span>{label}</span>
                {path === '/help' && ui.selection.length > 0 && (
                  <span className="nav-count">
                    {ui.selection.reduce((sum, line) => sum + line.quantity, 0)}
                  </span>
                )}
              </NavLink>
            )
          })}
          <NavLink to="/tour">
            <Play size={19} aria-hidden="true" />
            <span>Тур жюри</span>
          </NavLink>
        </nav>
        <fieldset className="demo-actor" disabled={busy}>
          {selector}
        </fieldset>
      </div>
      <div className="workspace-body">
        {storageWarning && <Notice tone="warning">{storageWarning}</Notice>}
        {feedback && (
          <div className="spread feedback" role="status" aria-label="Результат операции">
            <Notice tone={feedback.error ? 'error' : 'success'}>{feedback.text}</Notice>
            <Button variant="text" onClick={clearFeedback}>
              Скрыть сообщение
            </Button>
          </div>
        )}
        <fieldset className="workspace-content" disabled={busy}>
          <Suspense fallback={<Notice live>Загружаем экран…</Notice>}>{children}</Suspense>
        </fieldset>
      </div>
    </div>
  )
}
export function StatusBadge({ status }: { status: keyof typeof statusLabels }) {
  return (
    <Badge
      tone={
        ['issued', 'fulfilled', 'ready', 'fulfillable'].includes(status)
          ? 'success'
          : ['rejected', 'cancelled'].includes(status)
            ? 'error'
            : ['review', 'expired'].includes(status)
              ? 'warning'
              : 'neutral'
      }
    >
      {statusLabels[status]}
    </Badge>
  )
}
export function BackLink({ to, children = 'Назад' }: { to: string; children?: ReactNode }) {
  return (
    <LinkButton to={to} variant="text" className="back-link">
      {children}
    </LinkButton>
  )
}

export function FlowProgress({
  steps,
  current,
  label,
  showLabels = true,
}: {
  steps: readonly string[]
  current: number
  label: string
  showLabels?: boolean
}) {
  return (
    <div className="flow-progress">
      <div className="spread small">
        <strong>{label}</strong>
        <span>
          {Math.min(current + 1, steps.length)} из {steps.length}
        </span>
      </div>
      <progress max={steps.length} value={Math.min(current, steps.length)} aria-label={label} />
      {showLabels && (
        <ol>
          {steps.map((step, index) => (
            <li
              key={step}
              aria-current={index === current ? 'step' : undefined}
              className={index < current ? 'is-done' : ''}
            >
              {index < current && <span aria-hidden="true">✓ </span>}
              {step}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
export function PolicyLabel({ policy }: { policy: ResidualPolicy }) {
  return (
    <>
      {policy === 'next_help'
        ? 'На следующую помощь'
        : policy === 'fund_program'
          ? 'На программу фонда'
          : 'Возврат'}
    </>
  )
}
