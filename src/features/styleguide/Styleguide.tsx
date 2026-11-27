import { useState, type FormEvent, type ReactNode } from 'react'
import { Check, CircleCheck, Layers, Leaf, ShieldCheck, SlidersHorizontal } from 'lucide-react'
import { catalog } from '../../data/catalog'
import { sampleBasket } from '../../demo/fixtures'
import { formatMoney, lineTotal, sumMoney } from '../../domain/money'
import type { Product, ResidualPolicy } from '../../domain/model'
import { BasketCard, ItemRow, MetricCard, ProductCard, Timeline } from '../../ui/composites'
import { GroceryScene } from '../../ui/food-art'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Notice,
  Progress,
  SegmentedControl,
  Select,
  Sheet,
  Switch,
} from '../../ui/primitives'
import './styleguide.css'

const sections = [
  ['foundation', 'Цвет и типографика'],
  ['actions', 'Кнопки и статусы'],
  ['forms', 'Поля и управление'],
  ['cards', 'Продукты и корзины'],
  ['journey', 'Путь помощи'],
  ['feedback', 'Обратная связь'],
] as const
const swatches = [
  ['Основной', '#0F5A05', 'primary'],
  ['Глубокий', '#05310A', 'ink'],
  ['Мягкий', '#EAFBDC', 'soft'],
  ['Тёплый фон', '#FFF6EA', 'canvas'],
  ['Внимание', '#F28C28', 'accent'],
  ['Ошибка', '#D93025', 'error'],
] as const

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <section id={id} className="guide-section" aria-labelledby={`${id}-heading`}>
      <div className="section-intro">
        <h2 id={`${id}-heading`} tabIndex={-1}>
          {title}
        </h2>
        <p className="muted">{description}</p>
      </div>
      {children}
    </section>
  )
}

export function Styleguide() {
  const [activeSection, setActiveSection] = useState('foundation')
  const [notification, setNotification] = useState('')
  const [partial, setPartial] = useState(false)
  const [priority, setPriority] = useState('essential')
  const [amount, setAmount] = useState('500')
  const [customAmount, setCustomAmount] = useState('')
  const [formError, setFormError] = useState('')
  const [city, setCity] = useState('moscow')
  const [category, setCategory] = useState<'all' | Product['category']>('all')
  const [query, setQuery] = useState('')
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const [selectedItems, setSelectedItems] = useState<string[]>([])
  const [residual, setResidual] = useState<ResidualPolicy>('next_help')
  const [step, setStep] = useState(0)
  const [showEmpty, setShowEmpty] = useState(true)
  const [basketOpen, setBasketOpen] = useState(false)

  const products = catalog
    .filter(
      (product) =>
        (category === 'all' || product.category === category) &&
        product.name.toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru')),
    )
    .slice(0, 4)
  const selectedTotal = sumMoney(
    sampleBasket.items
      .filter((item) => selectedItems.includes(item.id))
      .map((item) => lineTotal(item.unitPriceKopecks, item.quantity - item.fundedQuantity)),
  )
  const catalogTotal = sumMoney(
    catalog.map((product) => lineTotal(product.unitPriceKopecks, quantities[product.id] ?? 0)),
  )

  function goToSection(id: string) {
    setActiveSection(id)
    const target = document.getElementById(id)
    target?.scrollIntoView({ block: 'start' })
    document.getElementById(`${id}-heading`)?.focus()
  }
  function validateAmount(event: FormEvent) {
    event.preventDefault()
    const value = amount === 'custom' ? Number(customAmount) : Number(amount)
    if (!Number.isSafeInteger(value) || value < 1 || value > 100000) {
      setFormError('Введите целую сумму от 1 до 100 000 ₽.')
      return
    }
    setFormError('')
    setNotification(`Демонстрационный бюджет: ${formatMoney(value * 100)}. Деньги не списываются.`)
  }
  function toggleItem(id: string, checked: boolean) {
    setSelectedItems((items) => (checked ? [...items, id] : items.filter((item) => item !== id)))
  }

  return (
    <div className="guide-layout">
      <aside className="guide-sidebar">
        <div className="sidebar-inner">
          <span className="eyebrow">Дизайн-система</span>
          <nav aria-label="Разделы дизайн-системы">
            {sections.map(([id, label]) => (
              <button
                type="button"
                key={id}
                className={activeSection === id ? 'is-active' : ''}
                aria-current={activeSection === id ? 'location' : undefined}
                onClick={() => goToSection(id)}
              >
                {label}
              </button>
            ))}
          </nav>
          <div className="sidebar-note">
            <Leaf size={20} aria-hidden="true" />
            <p>
              Единый язык
              <br />
              бережной помощи
            </p>
            <span>Версия 0.1 · Основа</span>
          </div>
        </div>
      </aside>
      <div className="guide-content">
        <div className="guide-breadcrumb">
          Друг для друга <span>/</span> Дизайн-система
        </div>
        <div className="guide-hero">
          <div className="hero-copy">
            <Badge tone="success">
              <Layers size={14} aria-hidden="true" /> Живая библиотека компонентов
            </Badge>
            <h1>
              Забота —<br />в каждой детали.
            </h1>
            <p>Спокойный интерфейс для помощи, в которой человек всегда на первом месте.</p>
            <div className="hero-tags">
              <span>
                <Check size={16} aria-hidden="true" /> Единые компоненты
              </span>
              <span>
                <Check size={16} aria-hidden="true" /> Доступность
              </span>
              <span>
                <Check size={16} aria-hidden="true" /> Mobile-first
              </span>
            </div>
          </div>
          <div className="hero-emblem" aria-hidden="true">
            <div className="emblem-ring">
              <Leaf size={92} strokeWidth={1.15} />
              <span className="emblem-small">
                <ShieldCheck size={30} strokeWidth={1.5} />
              </span>
            </div>
            <p>
              Просто. Понятно.
              <br />
              По-человечески.
            </p>
          </div>
        </div>
        <div className="guide-note">
          <SlidersHorizontal size={19} aria-hidden="true" />
          <span>Все примеры интерактивны. Меняйте значения и проверяйте состояния.</span>
          <Badge>Демо-данные</Badge>
        </div>
        <section className="guide-modes" aria-label="Два режима одного продукта">
          <Card className="mode-preview mode-preview--consumer">
            <span className="eyebrow">Для людей</span>
            <h2>Выбор, забота, поддержка.</h2>
            <p className="muted small">
              Consumer: тёплые поверхности, продукты и понятные действия.
            </p>
            <GroceryScene />
          </Card>
          <div className="mode-preview mode-preview--operations stack">
            <span className="eyebrow">Для организаций</span>
            <h2>Проверка. Исполнение. Результат.</h2>
            <p className="muted small">
              Operations: компактные панели, раздельный учёт и читаемые статусы.
            </p>
            <MetricCard
              label="Фактически выдано в демо"
              amount={0}
              kind="issued"
              description="Пример компонента, не финансовый отчёт"
            />
          </div>
        </section>
        <div
          className="guide-live"
          role="status"
          aria-label="Уведомления примера"
          aria-live="polite"
        >
          {notification && (
            <Notice tone="success">
              <div className="stack">
                <span>{notification}</span>
                <Button variant="text" onClick={() => setNotification('')}>
                  Скрыть уведомление
                </Button>
              </div>
            </Notice>
          )}
        </div>

        <Section
          id="foundation"
          title="Цвет и типографика"
          description="Природные оттенки, чёткий контраст и пространство для главного."
        >
          <div className="swatch-grid">
            {swatches.map(([label, hex, token]) => (
              <div className="swatch" key={token}>
                <div className={`swatch-color swatch-color--${token}`} />
                <strong>{label}</strong>
                <code>{hex}</code>
              </div>
            ))}
          </div>
          <Card className="type-specimen">
            <div className="type-main">
              <span className="eyebrow">Системный гротеск</span>
              <p className="type-display">Помогать — естественно.</p>
              <p className="type-heading">Небольшой вклад. Большая поддержка.</p>
              <p>Вы выбираете продукты, а мы показываем весь путь помощи.</p>
              <p className="muted small">Подпись · Только нужная информация, без личных историй.</p>
            </div>
            <div className="type-amount">
              <span className="muted small">Суммы без лишнего шума</span>
              <span className="money">{formatMoney(185000)}</span>
              <span className="muted small">Табличные цифры · ₽</span>
            </div>
          </Card>
        </Section>

        <Section
          id="actions"
          title="Кнопки и статусы"
          description="Понятное действие и честный статус на каждом шаге."
        >
          <div className="demo-grid">
            <Card className="stack">
              <h3>Действия</h3>
              <div className="cluster">
                <Button
                  size="large"
                  onClick={() => setNotification('Основное действие выполнено в примере.')}
                >
                  Помочь продуктами
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setNotification('Выбран пример вторичного действия.')}
                >
                  Выбрать самому
                </Button>
              </div>
              <div className="cluster">
                <Button
                  variant="outline"
                  onClick={() => setNotification('Пример возвращён к выбору.')}
                >
                  Вернуться к выбору
                </Button>
                <Button variant="text" onClick={() => goToSection('feedback')}>
                  Как это работает
                </Button>
              </div>
              <div className="cluster">
                <Button disabled aria-describedby="disabled-reason">
                  Продолжить
                </Button>
                <span className="muted small" id="disabled-reason">
                  Сначала выберите товары
                </span>
              </div>
            </Card>
            <Card className="stack">
              <h3>Статусы и проверки</h3>
              <div className="cluster">
                <Badge tone="success">
                  <ShieldCheck size={14} aria-hidden="true" /> Личность проверена
                </Badge>
                <Badge tone="success">Потребность подтверждена</Badge>
                <Badge tone="warning">На рассмотрении</Badge>
                <Badge tone="warning">Новая заявка</Badge>
                <Badge tone="error">Заявка отклонена</Badge>
                <Badge>Свободно</Badge>
              </div>
              <p className="muted small">
                Личность и потребность проверяются отдельно. Ни один бейдж не раскрывает
                обстоятельства человека.
              </p>
            </Card>
          </div>
        </Section>

        <Section
          id="forms"
          title="Поля и управление"
          description="Подписи, подсказки и ошибки помогают принять осознанное решение."
        >
          <div className="demo-grid">
            <Card>
              <form className="stack" onSubmit={validateAmount} noValidate>
                <h3>Помочь на сумму</h3>
                <SegmentedControl
                  label="Бюджет помощи"
                  options={[
                    { value: '300', label: '300 ₽' },
                    { value: '500', label: '500 ₽' },
                    { value: '1000', label: '1 000 ₽' },
                    { value: 'custom', label: 'Своя сумма' },
                  ]}
                  value={amount}
                  onChange={(value) => {
                    setAmount(value)
                    setFormError('')
                  }}
                />
                {amount === 'custom' && (
                  <Field
                    label="Своя сумма, ₽"
                    inputMode="numeric"
                    value={customAmount}
                    onChange={(event) => setCustomAmount(event.target.value)}
                    error={formError}
                    hint="От 1 до 100 000 ₽, целое число. Это пример, деньги не списываются."
                  />
                )}
                <Select
                  label="Город (пример выбора)"
                  value={city}
                  onChange={(event) => setCity(event.target.value)}
                >
                  <option value="moscow">Москва</option>
                  <option value="kazan">Казань</option>
                  <option value="petersburg">Санкт-Петербург</option>
                </Select>
                <Button type="submit">Проверить сумму</Button>
              </form>
            </Card>
            <Card className="stack">
              <h3>Выбор получателя</h3>
              <SegmentedControl
                label="Приоритет товара"
                value={priority}
                onChange={setPriority}
                options={[
                  { value: 'essential', label: 'Необходимо' },
                  { value: 'desirable', label: 'Желательно' },
                ]}
              />
              <Switch
                label="Разрешить частичную выдачу"
                checked={partial}
                onChange={setPartial}
                hint="Выбор делается до публикации заявки."
              />
              <Notice>
                {partial
                  ? 'В примере можно получить оплаченную часть, если соблюдён минимум заказа.'
                  : 'В примере выдача возможна только полным составом.'}
              </Notice>
              <p className="muted small">
                Изменения здесь демонстрируют компоненты и не создают заявку.
              </p>
            </Card>
          </div>
        </Section>

        <Section
          id="cards"
          title="Продукты и корзины"
          description="Конкретные товары вместо абстрактных обещаний. Публично — только город и состав."
        >
          <div className="demo-grid">
            <div className="stack">
              <BasketCard basket={sampleBasket} onOpen={() => setBasketOpen((value) => !value)} />
              <Card className="stack">
                <div className="spread">
                  <h3>{basketOpen ? 'Состав корзины №1042' : 'Пример выбора товаров'}</h3>
                  <Badge>Тестовый выбор</Badge>
                </div>
                <div>
                  {sampleBasket.items
                    .filter(
                      (item) =>
                        basketOpen ||
                        item.id === 'item-p1' ||
                        item.id === 'item-p2' ||
                        item.id === 'item-p5',
                    )
                    .map((item) => (
                      <ItemRow
                        key={item.id}
                        item={item}
                        checked={selectedItems.includes(item.id)}
                        onChange={(checked) => toggleItem(item.id, checked)}
                      />
                    ))}
                </div>
                <div className="spread">
                  <span className="small">
                    Выбрано на <strong>{formatMoney(selectedTotal)}</strong>
                  </span>
                  <Button
                    disabled={selectedItems.length === 0}
                    onClick={() =>
                      setNotification(
                        `Тестовый выбор: ${formatMoney(selectedTotal)}. Операция оплаты не выполнялась.`,
                      )
                    }
                  >
                    Подтвердить выбор
                  </Button>
                </div>
              </Card>
            </div>
            <div className="stack">
              <Field
                label="Найти демо-товар"
                placeholder="Например, молоко"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <SegmentedControl
                label="Категория"
                value={category}
                onChange={setCategory}
                options={[
                  { value: 'all', label: 'Все' },
                  { value: 'grains', label: 'Крупы' },
                  { value: 'dairy', label: 'Молочное' },
                ]}
              />
              <div className="product-grid">
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    quantity={quantities[product.id] ?? 0}
                    onChange={(quantity) =>
                      setQuantities((value) => ({ ...value, [product.id]: quantity }))
                    }
                  />
                ))}
              </div>
              {products.length === 0 && (
                <Card>
                  <EmptyState
                    title="Товаров не найдено"
                    action={
                      <Button
                        variant="outline"
                        onClick={() => {
                          setQuery('')
                          setCategory('all')
                        }}
                      >
                        Сбросить поиск
                      </Button>
                    }
                  >
                    Попробуйте другое название или категорию.
                  </EmptyState>
                </Card>
              )}
              <p className="muted small" aria-live="polite">
                В примере каталога выбрано на <strong>{formatMoney(catalogTotal)}</strong>. Это
                отдельный пример компонентов.
              </p>
            </div>
          </div>
        </Section>

        <Section
          id="journey"
          title="Путь помощи"
          description="Финансирование, сборка и получение — отдельные события, а не одно обещание."
        >
          <div className="demo-grid">
            <Card className="stack">
              <div className="spread">
                <h3>Понятный прогресс</h3>
                <Badge tone="success">Вычисляется из строк</Badge>
              </div>
              <Progress funded={sampleBasket.fundedKopecks} total={sampleBasket.totalKopecks} />
              <div className="divider" />
              <Timeline current={step} />
              <Button variant="secondary" onClick={() => setStep((value) => (value + 1) % 4)}>
                {step === 3 ? 'Начать пример заново' : 'Следующий этап примера'}
              </Button>
              <span className="muted small">
                Это переключение состояний UI, без создания заказа.
              </span>
            </Card>
            <Card className="stack">
              <h3>Если останется разница</h3>
              <SegmentedControl
                label="Политика остатка — до подтверждения"
                value={residual}
                onChange={setResidual}
                options={[
                  { value: 'next_help', label: 'На следующую помощь' },
                  { value: 'fund_program', label: 'На программу фонда' },
                  { value: 'refund', label: 'Возврат' },
                ]}
              />
              <Notice tone="warning">
                {residual === 'refund'
                  ? 'Возврат смоделирован. Реальная возможность зависит от платёжной схемы и правил фонда.'
                  : residual === 'fund_program'
                    ? 'Остаток будет учтён для демонстрационной программы фонда.'
                    : 'Остаток будет учтён для следующей демонстрационной помощи.'}
              </Notice>
              <div className="privacy-note">
                <ShieldCheck size={28} aria-hidden="true" />
                <h3>Человек важнее истории</h3>
                <p className="muted">
                  Благотворитель видит продукты и результат. Личные данные и причины обращения
                  остаются в операторском сценарии.
                </p>
              </div>
            </Card>
          </div>
        </Section>

        <Section
          id="feedback"
          title="Обратная связь"
          description="Ясно объясняем результат и всегда оставляем следующий шаг."
        >
          <div className="demo-grid">
            <Card className="stack">
              <Notice tone="success">
                <strong>Выбор сохранён в примере.</strong>
                <br />
                Можно продолжить знакомство с интерфейсом.
              </Notice>
              <Notice tone="warning">
                <strong>Цена изменилась.</strong>
                <br />
                Перед подтверждением потребуется пересчитать сумму.
              </Notice>
              <Notice tone="error">
                <strong>Код уже использован.</strong>
                <br />
                Повторная выдача в одном состоянии демо отклоняется.
              </Notice>
              <Sheet
                trigger={<Button variant="outline">Открыть нижнюю шторку</Button>}
                title="Помощь с понятными правилами"
                description="Демонстрация общего компонента диалога."
              >
                <div className="stack">
                  <Notice>
                    <ShieldCheck size={16} aria-hidden="true" /> Только синтетические данные.
                    Денежных переводов нет.
                  </Notice>
                  <p>Фокус остаётся внутри окна. Закрыть его можно кнопкой или клавишей Escape.</p>
                </div>
              </Sheet>
            </Card>
            <Card>
              {showEmpty ? (
                <EmptyState
                  title="Помощь начинается с выбора"
                  action={
                    <Button variant="secondary" onClick={() => setShowEmpty(false)}>
                      Попробовать действие
                    </Button>
                  }
                >
                  Здесь появятся продукты, которые вы решите оплатить.
                </EmptyState>
              ) : (
                <div className="empty-state">
                  <CircleCheck size={44} className="success-icon" aria-hidden="true" />
                  <h3>Действие выполнено</h3>
                  <p className="muted">Пример показывает переход из пустого состояния.</p>
                  <Button variant="outline" onClick={() => setShowEmpty(true)}>
                    Вернуть пустое состояние
                  </Button>
                </div>
              )}
            </Card>
          </div>
        </Section>
        <div className="guide-bottom">
          <Leaf size={20} aria-hidden="true" />
          <p>Одна система компонентов — цельный опыт на каждом экране.</p>
        </div>
      </div>
    </div>
  )
}
