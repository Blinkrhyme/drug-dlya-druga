import type { Actor, DemoState, ManagedRequest } from './core-model'

export interface CommandContext {
  state: DemoState
  actor: Actor
  now: string
  emit: (type: string, aggregateId: string) => void
}
export function touch(request: ManagedRequest) {
  request.revision += 1
}
