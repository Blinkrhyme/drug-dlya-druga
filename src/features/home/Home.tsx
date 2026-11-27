import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BookOpen,
  Check,
  HandHeart,
  PackageCheck,
  Play,
  ShieldCheck,
  ShoppingBasket,
} from 'lucide-react'
import { roles, type Role } from '../../domain/model'
import type { AidApplicationPort } from '../../domain/ports'
import { useDemo, roleHome, roleLabels } from '../../demo/context'
import { useApiQuery } from '../../app/use-api-query'
import { BasketCard } from '../../ui/composites'
import { GroceryScene } from '../../ui/food-art'
import { Badge, Button, Card, LinkButton } from '../../ui/primitives'
import { QueryState } from '../shared'

const descriptions: Record<Role, string> = {
  donor: 'Выбирает продукты и видит результат помощи.',
  recipient: 'Собирает заявку и получает выбранные продукты.',
  fund: 'Проверяет заявки и контролирует исполнение.',
  partner: 'Подтверждает потребность в назначенных заявках.',
  store: 'Собирает заказ и подтверждает выдачу.',
}

export function Home() {
  const { role, setRole } = useDemo()
  const navigate = useNavigate()
  const query = useApiQuery(useCallback((api: AidApplicationPort) => api.publicBaskets(), []))
  return (
    <div className="home">
      <section className="home-hero" aria-labelledby="home-title">
        <div className="home-hero-copy">
          <span className="eyebrow">
            <HandHeart size={18} aria-hidden="true" /> Помощь начинается с простого
          </span>
          <h1 id="home-title">
            Нужные продукты.
            <br />
            <span>Большая поддержка.</span>
          </h1>
          <p className="lead">
            Наполните чью-то корзину заботой. Выберите конкретные продукты и проследите их путь до
            получения — без публичных личных историй.
          </p>
          <div className="home-actions">
            <LinkButton to="/browse" onClick={() => setRole('donor')}>
              Помочь продуктами
            </LinkButton>
            <LinkButton to="/requests/new" variant="outline" onClick={() => setRole('recipient')}>
              Запросить помощь
            </LinkButton>
          </div>
          <LinkButton to="/tour" variant="text" className="home-tour-link">
            <Play size={17} aria-hidden="true" /> Пройти тур для жюри
          </LinkButton>
        </div>
        <div className="home-hero-visual">
          <div className="hero-visual-caption">
            <span className="hero-check">
              <Check size={18} />
            </span>
            <div>
              <strong>Не просто продукты</strong>
              <span>Поддержка, которая нужна сейчас</span>
            </div>
          </div>
          <GroceryScene />
          <div className="hero-visual-note">
            <ShieldCheck size={20} aria-hidden="true" />
            <span>
              Личность скрыта.
              <br />
              <strong>Результат помощи — виден.</strong>
            </span>
          </div>
        </div>
      </section>

      <div className="home-principles" aria-label="Как устроена помощь">
        <div>
          <ShoppingBasket size={23} aria-hidden="true" />
          <span>
            <strong>Продукты выбирает человек</strong>
            <small>Вы помогаете тем, что нужно</small>
          </span>
        </div>
        <div>
          <ShieldCheck size={23} aria-hidden="true" />
          <span>
            <strong>Заявку проверяет организация</strong>
            <small>Личные данные не публикуются</small>
          </span>
        </div>
        <div>
          <PackageCheck size={23} aria-hidden="true" />
          <span>
            <strong>Получение подтверждает магазин</strong>
            <small>Каждая помощь имеет свой путь</small>
          </span>
        </div>
      </div>

      <section className="home-baskets stack" aria-labelledby="home-baskets-title">
        <div className="section-heading spread">
          <div className="stack">
            <span className="eyebrow">Помочь можно одним продуктом</span>
            <h2 id="home-baskets-title">С какой корзины начнём?</h2>
            <p className="muted">За каждой — человек. Перед вами только его выбор продуктов.</p>
          </div>
          <LinkButton to="/browse" variant="outline" onClick={() => setRole('donor')}>
            Все корзины
          </LinkButton>
        </div>
        {!query.data ? (
          <QueryState error={query.error} retry={query.retry} />
        ) : query.data.length ? (
          <div className="home-basket-grid">
            {query.data.slice(0, 2).map((basket, index) => (
              <BasketCard
                key={basket.id}
                basket={basket}
                featured={index === 0}
                onOpen={() => {
                  setRole('donor')
                  navigate(`/baskets/${basket.id}`)
                }}
              />
            ))}
          </div>
        ) : (
          <Card>
            <p>Сейчас нет открытых сборов. Можно посмотреть путь помощи в экскурсии.</p>
            <LinkButton to="/tour" variant="text">
              Открыть тур
            </LinkButton>
          </Card>
        )}
      </section>

      <section className="home-request" aria-labelledby="home-request-title">
        <div className="home-request-symbol" aria-hidden="true">
          <HandHeart size={58} strokeWidth={1.2} />
        </div>
        <div className="stack">
          <span className="eyebrow">Когда поддержка нужна вам</span>
          <h2 id="home-request-title">
            Вы знаете, что нужно.
            <br />
            Мы поможем попросить.
          </h2>
          <p className="muted">
            Выберите магазин, продукты и приоритеты. Фонд проверит заявку, а благотворители увидят
            только корзину. Рассказывать свою историю публично не нужно.
          </p>
        </div>
        <LinkButton to="/requests/new" onClick={() => setRole('recipient')}>
          Собрать заявку
        </LinkButton>
      </section>

      <section className="home-tour" aria-labelledby="home-tour-title">
        <div className="stack">
          <Badge>Работающая демонстрация</Badge>
          <h2 id="home-tour-title">
            От первой заявки
            <br />
            до полученных продуктов.
          </h2>
          <p>
            Пройдите весь путь за несколько минут. Пять ролей, одно состояние и результат настоящих
            команд демо.
          </p>
        </div>
        <div className="stack">
          <LinkButton to="/tour" variant="secondary">
            <Play size={18} aria-hidden="true" /> Тур для жюри
          </LinkButton>
          <span className="small">Деньги не списываются. Все данные вымышленные.</span>
        </div>
      </section>

      <details className="home-demo-roles">
        <summary>Демонстрационные кабинеты и дизайн-система</summary>
        <div className="stack">
          <div className="spread">
            <h2>Пять взглядов на одну помощь</h2>
            <span className="small muted">Выбрано: {roleLabels[role]}</span>
          </div>
          <div className="role-grid">
            {roles.map((item) => (
              <Card key={item} className="role-card stack">
                <h3>{roleLabels[item]}</h3>
                <p className="muted small">{descriptions[item]}</p>
                <Button
                  variant={role === item ? 'secondary' : 'outline'}
                  aria-pressed={role === item}
                  onClick={() => setRole(item)}
                >
                  {role === item ? 'Перспектива выбрана' : 'Выбрать перспективу'}
                </Button>
                <Button
                  variant="text"
                  onClick={() => {
                    setRole(item)
                    navigate(roleHome[item])
                  }}
                >
                  Открыть кабинет
                </Button>
              </Card>
            ))}
          </div>
          <LinkButton to="/styleguide" variant="text">
            <BookOpen size={18} aria-hidden="true" /> Открыть дизайн-систему
          </LinkButton>
        </div>
      </details>
    </div>
  )
}
