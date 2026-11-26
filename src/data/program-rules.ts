import type { ProgramRules } from '../domain/core-model'

export const demoRules: ProgramRules = {
  unverified: { limitKopecks: 100000, cooldownDays: 30 },
  identity: { limitKopecks: 300000, cooldownDays: 14 },
  need: { limitKopecks: 500000, cooldownDays: 7 },
  both: { limitKopecks: 700000, cooldownDays: 3 },
  maxLines: 20,
  maxQuantityPerLine: 10,
  maxUnits: 40,
  reservationMinutes: 15,
  pickupHours: 72,
}
