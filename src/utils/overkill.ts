import type { BattlefieldUnit } from '../types/game';

/**
 * How far past its last hit point the damage that kills a unit goes (after its armour): the campaign pays gold for it (see
 * getBattleGold). Noted wherever a unit's damage is worked out, and read once the unit is found to have died, so a note for one
 * that lived after all does nothing, and a later one replaces it.
 */
const excess = new Map<string, number>();

/** Notes the damage counters a unit would have, if they're enough to kill it. */
export function noteDamage(unit: BattlefieldUnit, counters: number) {
  if (counters >= unit.card.hp) excess.set(unit.instanceId, counters - unit.card.hp);
}

/** Whether this many damage counters kill the unit (noting by how much). */
export function isLethal(unit: BattlefieldUnit, counters: number): boolean {
  noteDamage(unit, counters);
  return counters >= unit.card.hp;
}

export const getOverkill = (instanceId: string): number => excess.get(instanceId) ?? 0;
export const clearOverkills = () => excess.clear();
