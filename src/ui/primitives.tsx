import {
  useId,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import * as Dialog from '@radix-ui/react-dialog'
import { Check, Info, Minus, PackageOpen, Plus, TriangleAlert, X } from 'lucide-react'
import { formatMoney, fundingPercent } from '../domain/money'
import './components.css'

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'text'
export function Button({
  variant = 'primary',
  size = 'medium',
  className = '',
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: 'medium' | 'large'
}) {
  return (
    <button
      type={type}
      className={`button button--${variant} button--${size} ${className}`}
      {...props}
    />
  )
}
export function LinkButton({
  variant = 'primary',
  className = '',
  ...props
}: LinkProps & { variant?: ButtonVariant }) {
  return <Link className={`button button--${variant} button--medium ${className}`} {...props} />
}
export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`card ${className}`}>{children}</div>
}
export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: 'success' | 'warning' | 'error' | 'neutral'
}) {
  return <span className={`badge badge--${tone}`}>{children}</span>
}
export function Notice({
  children,
  tone = 'info',
  live = false,
}: {
  children: ReactNode
  tone?: 'info' | 'success' | 'warning' | 'error'
  live?: boolean
}) {
  const Icon =
    tone === 'error' || tone === 'warning' ? TriangleAlert : tone === 'success' ? Check : Info
  return (
    <div className={`notice notice--${tone}`} role={live ? 'status' : undefined}>
      <Icon size={20} aria-hidden="true" />
      <div>{children}</div>
    </div>
  )
}
export function Field({
  label,
  hint,
  error,
  id,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string }) {
  const autoId = useId()
  const fieldId = id ?? autoId
  return (
    <div className="field">
      <label htmlFor={fieldId}>{label}</label>
      <input
        id={fieldId}
        className="input"
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${fieldId}-description` : undefined}
        {...props}
      />
      {(error || hint) && (
        <p
          id={`${fieldId}-description`}
          role={error ? 'alert' : undefined}
          className={error ? 'field-error' : 'muted small'}
        >
          {error ?? hint}
        </p>
      )}
    </div>
  )
}
export function Select({
  label,
  children,
  id,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string; children: ReactNode }) {
  const autoId = useId()
  const fieldId = id ?? autoId
  return (
    <div className="field">
      <label htmlFor={fieldId}>{label}</label>
      <select id={fieldId} className="input select" {...props}>
        {children}
      </select>
    </div>
  )
}
export function Checkbox({
  label,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { label: ReactNode }) {
  return (
    <label className="check-label">
      <input type="checkbox" {...props} />
      <span>{label}</span>
    </label>
  )
}
export function Switch({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string
  checked: boolean
  onChange: (value: boolean) => void
  hint?: string
}) {
  const id = useId()
  return (
    <div className="switch-row">
      <div>
        <label id={`${id}-label`} htmlFor={id}>
          {label}
        </label>
        {hint && (
          <p className="muted small" id={`${id}-hint`}>
            {hint}
          </p>
        )}
      </div>
      <button
        id={id}
        type="button"
        className="switch"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onClick={() => onChange(!checked)}
      >
        <span />
      </button>
    </div>
  )
}
export function QuantityStepper({
  value,
  onChange,
  label,
  max = 10,
  min = 0,
}: {
  value: number
  onChange: (value: number) => void
  label: string
  max?: number
  min?: number
}) {
  return (
    <div className="stepper" role="group" aria-label={`Количество: ${label}`}>
      <button
        type="button"
        aria-label={`Уменьшить: ${label}`}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
      >
        <Minus size={16} aria-hidden="true" />
      </button>
      <output aria-label={`Выбрано: ${label}`}>{value}</output>
      <button
        type="button"
        aria-label={`Увеличить: ${label}`}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
      >
        <Plus size={16} aria-hidden="true" />
      </button>
    </div>
  )
}
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}) {
  const name = useId()
  return (
    <fieldset className="segmented-field">
      <legend>{label}</legend>
      <div className="segmented">
        {options.map((option) => (
          <label
            className={`segment ${value === option.value ? 'is-selected' : ''}`}
            key={option.value}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
export function Progress({
  funded,
  total,
  label = 'Сбор корзины',
}: {
  funded: number
  total: number
  label?: string
}) {
  const percent = fundingPercent(funded, total)
  return (
    <div className="funding-progress">
      <div className="spread small">
        <span>
          Собрано <strong>{formatMoney(funded)}</strong> из {formatMoney(total)}
        </span>
        <strong>{percent}%</strong>
      </div>
      <progress aria-label={label} max={100} value={percent}>
        {percent}%
      </progress>
    </div>
  )
}
export function EmptyState({
  title,
  children,
  action,
}: {
  title: string
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <PackageOpen size={30} aria-hidden="true" />
      </div>
      <h3>{title}</h3>
      <p className="muted">{children}</p>
      {action}
    </div>
  )
}
export function Sheet({
  trigger,
  title,
  description,
  children,
  open,
  onOpenChange,
}: {
  trigger: ReactNode
  title: string
  description: string
  children: ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay" />
        <Dialog.Content className="sheet-content">
          <div className="sheet-handle" aria-hidden="true" />
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description className="muted">{description}</Dialog.Description>
          <div className="sheet-body">{children}</div>
          <Dialog.Close asChild>
            <Button variant="outline">Закрыть</Button>
          </Dialog.Close>
          <Dialog.Close asChild>
            <button type="button" className="icon-button sheet-close" aria-label="Закрыть окно">
              <X size={22} aria-hidden="true" />
            </button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
