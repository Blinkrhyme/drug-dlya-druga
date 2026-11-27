import {
  Component,
  Suspense,
  lazy,
  useEffect,
  useState,
  type ErrorInfo,
  type ReactNode,
} from 'react'
import { Link, NavLink, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { RotateCcw, ShieldCheck } from 'lucide-react'
import { roles, type Role } from '../domain/model'
import { useDemo, roleLabels, roleHome } from '../demo/context'
import { Brand } from '../ui/composites'
import { Home } from '../features/home/Home'
import { Button, LinkButton, Notice, Select, Sheet } from '../ui/primitives'
import { useBusiness } from './business-context'
import { RoleGate, Workspace } from '../features/shared'
import {
  Browse,
  Basket,
  Suggest,
  Help,
  Checkout,
  History,
  Journey,
} from '../features/donor/DonorPages'
import { Moderation, ModerationDetail, Reports } from '../features/organization/OrganizationPages'
import { StoreOrders, PrepareOrder, StoreOrder, StorePickup } from '../features/store/StorePages'
import './app.css'

const Styleguide = lazy(() =>
  import('../features/styleguide/Styleguide').then((module) => ({ default: module.Styleguide })),
)
const Requests = lazy(() =>
  import('../features/recipient/RecipientPages').then((module) => ({ default: module.Requests })),
)
const NewRequest = lazy(() =>
  import('../features/recipient/RecipientPages').then((module) => ({ default: module.NewRequest })),
)
const RequestPage = lazy(() =>
  import('../features/recipient/RecipientPages').then((module) => ({
    default: module.RequestPage,
  })),
)
const Pickup = lazy(() =>
  import('../features/recipient/RecipientPages').then((module) => ({ default: module.Pickup })),
)
const Tour = lazy(() =>
  import('../features/tour/Tour').then((module) => ({ default: module.Tour })),
)

class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Ошибка интерфейса', error.message, info.componentStack)
  }
  render() {
    if (this.state.failed)
      return (
        <main className="standalone stack">
          <h1>Не удалось открыть экран</h1>
          <p>Попробуйте перезагрузить приложение. Сохранённая перспектива останется в браузере.</p>
          <Button onClick={() => window.location.reload()}>Перезагрузить</Button>
        </main>
      )
    return this.props.children
  }
}

function RouteFocus() {
  const { pathname } = useLocation()
  useEffect(() => {
    let frame = 0
    const revealFocus = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const active = document.activeElement
        const main = document.getElementById('main-content')
        if (
          !(active instanceof HTMLElement) ||
          active === main ||
          active === document.body ||
          !main ||
          active.closest('.app-header, .sheet-content') ||
          active.classList.contains('skip-link')
        )
          return
        const nav = main.querySelector('.workspace-toolbar nav')
        const fixedNav = nav && getComputedStyle(nav).position === 'fixed' ? nav : null
        if (fixedNav?.contains(active)) return
        const summary = main.querySelector('.catalog-summary-bar')
        const stickySummary =
          summary && getComputedStyle(summary).position === 'sticky' ? summary : null
        if (stickySummary?.contains(active)) return
        const rect = active.getBoundingClientRect()
        const top = document.querySelector('.app-header')?.getBoundingClientRect().bottom ?? 0
        const bottom = fixedNav?.getBoundingClientRect().top ?? window.innerHeight
        const summaryBounds = stickySummary?.getBoundingClientRect()
        const underSummary =
          summaryBounds &&
          rect.bottom > summaryBounds.top - 8 &&
          rect.top < summaryBounds.bottom + 8
        if (rect.height && (rect.top < top + 8 || rect.bottom > bottom - 8 || underSummary)) {
          active.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
        }
      })
    }
    document.addEventListener('focusin', revealFocus)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('focusin', revealFocus)
    }
  }, [])
  useEffect(() => {
    if (pathname === '/' || pathname === '/styleguide')
      document.title = `${pathname === '/' ? 'Старт демо' : 'Дизайн-система'} · Друг для друга`
    document.getElementById('main-content')?.focus()
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

function NotFound() {
  return (
    <div className="standalone stack">
      <span className="eyebrow">Страница не найдена</span>
      <h1>Здесь пока нет экрана</h1>
      <p className="muted">Проверьте адрес или вернитесь к началу демонстрации.</p>
      <div>
        <LinkButton to="/">На старт демо</LinkButton>
      </div>
    </div>
  )
}

export function App() {
  const { role, setRole, storageAvailable, resetVersion, message } = useDemo()
  const { reset, busy, feedback } = useBusiness()
  const [resetOpen, setResetOpen] = useState(false)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const operations =
    ['fund', 'partner', 'store'].includes(role) && !['/', '/styleguide', '/tour'].includes(pathname)
  return (
    <ErrorBoundary>
      <div className={`app-shell ${operations ? 'app-shell--operations' : 'app-shell--consumer'}`}>
        <a
          className="skip-link"
          href="#main-content"
          onClick={(event) => {
            event.preventDefault()
            document.getElementById('main-content')?.focus()
          }}
        >
          Перейти к содержимому
        </a>
        <div className="demo-strip">
          <div className="demo-strip-inner">
            <span className="cluster">
              <ShieldCheck size={16} aria-hidden="true" />
              <strong>Демо-режим</strong>
              <span className="demo-caption">Деньги не списываются</span>
            </span>
            <span className="small">Все данные вымышленные</span>
          </div>
        </div>
        <header
          className={`app-header ${!['/', '/styleguide'].includes(pathname) ? 'app-header--workspace' : ''}`}
        >
          <div className="header-inner">
            <Link to="/" aria-label="Друг для друга — старт демо" className="brand-link">
              <Brand />
            </Link>
            <nav aria-label="Основная навигация">
              <NavLink to="/" end>
                О проекте
              </NavLink>
              <NavLink to="/styleguide">Дизайн-система</NavLink>
              <NavLink to="/browse">Витрина</NavLink>
            </nav>
            <div className="header-tools">
              <Select
                label="Смотреть как"
                value={role}
                disabled={busy}
                onChange={(event) => {
                  const next = event.target.value as Role
                  setRole(next)
                  if (!['/', '/styleguide', '/tour'].includes(pathname)) navigate(roleHome[next])
                }}
              >
                {roles.map((item) => (
                  <option value={item} key={item}>
                    {roleLabels[item]}
                  </option>
                ))}
              </Select>
              <Sheet
                open={resetOpen}
                onOpenChange={setResetOpen}
                title="Сбросить демонстрацию?"
                description="Все заявки, тестовые взносы, заказы и выбранные товары в этом браузере вернутся к начальному сценарию."
                trigger={
                  <Button variant="text" disabled={busy} aria-label="Сбросить демо">
                    <RotateCcw size={17} aria-hidden="true" />
                    <span className="reset-label">Сбросить</span>
                  </Button>
                }
              >
                <div className="stack">
                  <Notice tone="warning">
                    Текущие демо-операции будут удалены. Настоящие деньги и внешние системы не
                    затрагиваются.
                  </Notice>
                  {feedback?.error && (
                    <Notice tone="error" live>
                      {feedback.text}
                    </Notice>
                  )}
                  <Button
                    disabled={busy}
                    onClick={async () => {
                      if (await reset()) {
                        setResetOpen(false)
                        if (!['/', '/styleguide', '/tour'].includes(pathname)) navigate('/browse')
                      }
                    }}
                  >
                    Сбросить данные
                  </Button>
                </div>
              </Sheet>
            </div>
          </div>
        </header>
        <div role="status" aria-live="polite" className="sr-only">
          {message}
        </div>
        {!storageAvailable && (
          <div className="storage-warning">
            <Notice tone="warning">
              Хранилище недоступно или повреждено. Демо работает в памяти; выбранная перспектива
              может не сохраниться после перезагрузки.
            </Notice>
          </div>
        )}
        <main id="main-content" tabIndex={-1} className="main-content">
          <RouteFocus />
          <div key={resetVersion}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route
                path="/styleguide"
                element={
                  <Suspense fallback={<Notice live>Загружаем экран…</Notice>}>
                    <Styleguide />
                  </Suspense>
                }
              />
              <Route
                element={
                  <Workspace>
                    <Outlet />
                  </Workspace>
                }
              >
                <Route
                  path="/browse"
                  element={
                    <RoleGate roles={['donor']}>
                      <Browse />
                    </RoleGate>
                  }
                />
                <Route
                  path="/baskets/:id"
                  element={
                    <RoleGate roles={['donor']}>
                      <Basket />
                    </RoleGate>
                  }
                />
                <Route
                  path="/suggest"
                  element={
                    <RoleGate roles={['donor']}>
                      <Suggest />
                    </RoleGate>
                  }
                />
                <Route
                  path="/help"
                  element={
                    <RoleGate roles={['donor']}>
                      <Help />
                    </RoleGate>
                  }
                />
                <Route
                  path="/checkout/:id"
                  element={
                    <RoleGate roles={['donor']}>
                      <Checkout />
                    </RoleGate>
                  }
                />
                <Route
                  path="/history"
                  element={
                    <RoleGate roles={['donor']}>
                      <History />
                    </RoleGate>
                  }
                />
                <Route
                  path="/contributions/:id"
                  element={
                    <RoleGate roles={['donor']}>
                      <Journey />
                    </RoleGate>
                  }
                />
                <Route
                  path="/requests"
                  element={
                    <RoleGate roles={['recipient']}>
                      <Requests />
                    </RoleGate>
                  }
                />
                <Route
                  path="/requests/new"
                  element={
                    <RoleGate roles={['recipient']}>
                      <NewRequest />
                    </RoleGate>
                  }
                />
                <Route
                  path="/requests/:id/edit"
                  element={
                    <RoleGate roles={['recipient']}>
                      <RequestPage edit />
                    </RoleGate>
                  }
                />
                <Route
                  path="/requests/:id"
                  element={
                    <RoleGate roles={['recipient']}>
                      <RequestPage />
                    </RoleGate>
                  }
                />
                <Route
                  path="/pickup/:id"
                  element={
                    <RoleGate roles={['recipient']}>
                      <Pickup />
                    </RoleGate>
                  }
                />
                <Route
                  path="/moderation"
                  element={
                    <RoleGate roles={['fund', 'partner']}>
                      <Moderation />
                    </RoleGate>
                  }
                />
                <Route
                  path="/moderation/:id"
                  element={
                    <RoleGate roles={['fund', 'partner']}>
                      <ModerationDetail />
                    </RoleGate>
                  }
                />
                <Route
                  path="/reports"
                  element={
                    <RoleGate roles={['fund', 'partner']}>
                      <Reports />
                    </RoleGate>
                  }
                />
                <Route
                  path="/store/orders"
                  element={
                    <RoleGate roles={['store']}>
                      <StoreOrders />
                    </RoleGate>
                  }
                />
                <Route
                  path="/store/requests/:id"
                  element={
                    <RoleGate roles={['store']}>
                      <PrepareOrder />
                    </RoleGate>
                  }
                />
                <Route
                  path="/store/orders/:id"
                  element={
                    <RoleGate roles={['store']}>
                      <StoreOrder />
                    </RoleGate>
                  }
                />
                <Route
                  path="/store/pickup"
                  element={
                    <RoleGate roles={['store']}>
                      <StorePickup />
                    </RoleGate>
                  }
                />
                <Route path="/tour" element={<Tour />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          </div>
        </main>
        <footer className="app-footer">
          <span>Друг для друга · Конкурсный концепт</span>
          <span>Помощь начинается с уважения.</span>
          <a href="./third-party-notices.txt">Лицензии библиотек</a>
        </footer>
      </div>
    </ErrorBoundary>
  )
}
