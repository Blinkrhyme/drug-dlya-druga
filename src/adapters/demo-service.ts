import { suggestAllocation } from '../domain/allocation'
import type { DemoState, Result } from '../domain/core-model'
import { executeCommand } from '../domain/engine'
import { assertState } from '../domain/invariants'
import type { Clock, DemoApplicationPort, SnapshotStore } from '../domain/ports'
import { RuleViolation } from '../domain/rules'
import * as views from '../domain/views'

export async function createDemoService({
  store,
  clock,
  seed,
  resetClock,
}: {
  store: SnapshotStore
  clock: Clock
  seed: () => DemoState
  resetClock?: () => void
}): Promise<DemoApplicationPort> {
  const loaded = await store.load()
  let state = assertState(loaded.state)
  // One queue covers commands, reads and reset. There is no cross-tab lock.
  let queue: Promise<unknown> = Promise.resolve()
  function enqueue<T>(operation: () => Promise<T> | T): Promise<T> {
    const result = queue.then(operation)
    queue = result.catch(() => undefined)
    return result
  }
  return {
    version: () => enqueue(() => state.revision),
    storageMode: loaded.storageMode,
    recovery: { source: loaded.source, storageMode: loaded.storageMode, warning: loaded.warning },
    execute: (command) => {
      const input = structuredClone(command)
      return enqueue(async () => {
        const result = executeCommand(state, input, clock.now())
        if (!result.ok) return result
        if (!result.value.replayed) {
          try {
            await store.save(result.value.state)
          } catch {
            return {
              ok: false,
              error: {
                code: 'storage_unavailable',
                message:
                  'Сохранение не удалось. Команда не применена; повторите после восстановления хранилища.',
              },
            }
          }
          state = result.value.state
        }
        return {
          ok: true,
          value: {
            receipt: structuredClone(result.value.receipt),
            replayed: result.value.replayed,
            revision: state.revision,
          },
        }
      })
    },
    publicBaskets: () => enqueue(() => views.publicBaskets(state, clock.now())),
    suggest: (budget): Promise<Result<ReturnType<typeof suggestAllocation>>> =>
      enqueue(() => {
        try {
          return { ok: true, value: suggestAllocation(state, budget, clock.now()) }
        } catch (error) {
          if (error instanceof RuleViolation)
            return { ok: false, error: { code: error.code, message: error.message } }
          throw error
        }
      }),
    catalog: () => enqueue(() => structuredClone(state.catalog)),
    ownRequests: (actor) => enqueue(() => views.recipientRequests(state, actor)),
    request: (actor, id) => enqueue(() => views.requestDetail(state, actor, id)),
    readyRequests: (actor, storeId) => enqueue(() => views.readyRequests(state, actor, storeId)),
    contributions: (actor) => enqueue(() => views.contributionsFor(state, actor)),
    pickup: (actor, orderId) => enqueue(() => views.recipientPickup(state, actor, orderId)),
    moderation: (actor) => enqueue(() => views.moderationRequests(state, actor)),
    contribution: (actor, id) => enqueue(() => views.contributionView(state, actor, id)),
    storeOrders: (actor, storeId) => enqueue(() => views.retailerOrders(state, actor, storeId)),
    totals: (actor) => enqueue(() => views.reportingTotals(state, actor, clock.now())),
    audit: (actor, requestId) => enqueue(() => views.auditLog(state, actor, requestId)),
    inspectDemo: () => enqueue(() => structuredClone(state)),
    reset: () =>
      enqueue(async () => {
        const next = assertState(seed())
        try {
          await store.save(next)
        } catch {
          return {
            ok: false,
            error: {
              code: 'storage_unavailable',
              message: 'Сброс не сохранён. Текущее состояние оставлено без изменений.',
            },
          }
        }
        state = next
        resetClock?.()
        return { ok: true, value: { revision: state.revision } }
      }),
  }
}
