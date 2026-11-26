import { createDemoService } from '../adapters/demo-service'
import {
  createBrowserSnapshotStore,
  createMemorySnapshotStore,
  type KeyValueStorage,
} from '../adapters/snapshot-store'
import type { Clock } from '../domain/ports'
import { timestamp } from '../domain/rules'
import { createDemoSeed, demoEpoch } from './seed'

// The composition root; features depend on AidApplicationPort, not this implementation.
export class DemoClock implements Clock {
  constructor(private value: string = demoEpoch) {
    timestamp(value)
  }
  now() {
    return this.value
  }
  set(value: string) {
    timestamp(value)
    this.value = value
  }
}
export async function createBrowserDemoApplication(
  getStorage: () => KeyValueStorage = () => window.localStorage,
  clock?: Clock,
) {
  const effectiveClock = clock ?? new DemoClock()
  const service = await createDemoService({
    store: createBrowserSnapshotStore(getStorage, createDemoSeed),
    clock: effectiveClock,
    seed: createDemoSeed,
    resetClock:
      effectiveClock instanceof DemoClock ? () => effectiveClock.set(demoEpoch) : undefined,
  })
  if (clock === undefined && effectiveClock instanceof DemoClock)
    effectiveClock.set((await service.inspectDemo()).updatedAt)
  return service
}
export function createMemoryDemoApplication(clock: Clock = new DemoClock()) {
  return createDemoService({
    store: createMemorySnapshotStore(createDemoSeed),
    clock,
    seed: createDemoSeed,
    resetClock: clock instanceof DemoClock ? () => clock.set(demoEpoch) : undefined,
  })
}
