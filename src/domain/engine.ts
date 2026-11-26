import type { DomainCommand } from './commands'
import type { CommandReceipt, DemoState, Result } from './core-model'
import type { CommandContext } from './command-context'
import { expireReservations, handleFunding } from './funding'
import { handleRequest } from './requests'
import { handleOrder } from './orders'
import { assertState } from './invariants'
import { actorUser, identifier, requireRule, RuleViolation, timestamp } from './rules'
import { assertNonNegativeInteger } from './money'

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`
  if (value !== null && typeof value === 'object')
    return `{${Object.entries(value)
      .sort(([a], [b]) => a.localeCompare(b, 'en'))
      .map(([key, value]) => `${JSON.stringify(key)}:${canonical(value)}`)
      .join(',')}}`
  return JSON.stringify(value)
}
export type Execution = Result<{ state: DemoState; receipt: CommandReceipt; replayed: boolean }>

export function executeCommand(current: DemoState, command: DomainCommand, now: string): Execution {
  try {
    identifier(command.commandId)
    actorUser(current, command.actor)
    const fingerprint = canonical({ actor: command.actor, action: command.action })
    const previous = Object.hasOwn(current.receipts, command.commandId)
      ? current.receipts[command.commandId]
      : undefined
    if (previous) {
      requireRule(
        previous.fingerprint === fingerprint,
        'idempotency_conflict',
        'Ключ команды уже использован с другим содержимым',
      )
      return {
        ok: true,
        value: {
          state: structuredClone(current),
          receipt: structuredClone(previous),
          replayed: true,
        },
      }
    }
    assertNonNegativeInteger(command.expectedRevision)
    requireRule(
      command.expectedRevision === current.revision,
      'revision_conflict',
      'Состояние изменилось: обновите данные и подтвердите новый выбор',
    )
    requireRule(
      timestamp(now) >= timestamp(current.updatedAt),
      'invalid_input',
      'Часы демо не могут идти назад',
    )
    const state = structuredClone(current)
    state.revision += 1
    assertNonNegativeInteger(state.revision)
    state.updatedAt = now
    const eventIds: string[] = []
    const ctx: CommandContext = {
      state,
      actor: command.actor,
      now,
      emit(type, aggregateId) {
        const id = `event-${state.events.length + 1}`
        state.events.push({
          id,
          type,
          aggregateId,
          commandId: command.commandId,
          actorId: command.actor.userId,
          actorRole: command.actor.role,
          at: now,
          revision: state.revision,
          reason:
            type === command.action.type && 'reason' in command.action
              ? command.action.reason.trim()
              : null,
        })
        eventIds.push(id)
      },
    }
    expireReservations(ctx)
    const entityId =
      handleRequest(ctx, command.action) ??
      handleFunding(ctx, command.action) ??
      handleOrder(ctx, command.action)
    requireRule(entityId !== undefined, 'invalid_input', 'Неизвестная команда')
    ctx.emit(command.action.type, entityId)
    const receipt: CommandReceipt = { fingerprint, revision: state.revision, entityId, eventIds }
    state.receipts[command.commandId] = receipt
    assertState(state)
    return { ok: true, value: { state, receipt, replayed: false } }
  } catch (error) {
    if (error instanceof RuleViolation)
      return { ok: false, error: { code: error.code, message: error.message } }
    if (error instanceof RangeError || error instanceof TypeError)
      return { ok: false, error: { code: 'invalid_input', message: 'Некорректные данные команды' } }
    throw error
  }
}
