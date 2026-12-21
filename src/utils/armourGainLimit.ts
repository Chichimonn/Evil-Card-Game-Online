import { BattlefieldUnit } from '../types/game';
import { getUnitPassives } from './unitPassives';
import { getCurrentTurnNumber } from './boardContext';

/**
 * "If this unit is damaged, it can only gain a maximum of N armour per turn" (e.g. Defeatist Mentality):
 * { type: 'limitArmourGain', target: 'self', maxPerTurn, if?: 'self.hasDamage' }. What the unit gains is counted all turn
 * (before it was damaged too), whatever it comes from, on armourGainedThisTurn.
 */
const getLimit = (unit: BattlefieldUnit): any =>
  getUnitPassives(unit)
    .flatMap((p) => (p.effects || []) as any[])
    .find((e) => e.type === 'limitArmourGain' && typeof e.maxPerTurn === 'number');

const gainedThisTurn = (unit: BattlefieldUnit): number =>
  unit.armourGainedThisTurn && unit.armourGainedThisTurn.turn === getCurrentTurnNumber() ? unit.armourGainedThisTurn.amount : 0;

/** The armour a unit really ends up with when something would bring it to `wanted`. */
export function limitArmourGain(unit: BattlefieldUnit, wanted: number): number {
  if (wanted <= unit.armour) return wanted;
  const limit = getLimit(unit);
  if (!limit || (limit.if === 'self.hasDamage' && !(unit.damageCounters > 0))) return wanted;
  return unit.armour + Math.min(wanted - unit.armour, Math.max(0, limit.maxPerTurn - gainedThisTurn(unit)));
}

/** Holds every unit with such a limit to it when the board changes from `prev` to `next`, and counts what it gained. */
export function applyArmourGainLimits(
  prev: Record<string, BattlefieldUnit>,
  next: Record<string, BattlefieldUnit>
): Record<string, BattlefieldUnit> {
  if (prev === next) return next;
  let out = next;
  Object.keys(next).forEach((hex) => {
    const unit = next[hex];
    if (!unit || !getLimit(unit)) return;
    const before = Object.values(prev).find((u) => u.instanceId === unit.instanceId);
    // (already counted: a board that went through here before, e.g. sent by the other player's computer)
    if (!before || before === unit || gainedThisTurn(unit) > gainedThisTurn(before)) return;
    const counted = { ...unit, armourGainedThisTurn: before.armourGainedThisTurn };
    if (unit.armour > before.armour) {
      const armour = limitArmourGain({ ...counted, armour: before.armour }, unit.armour);
      counted.armour = armour;
      counted.armourGainedThisTurn = { turn: getCurrentTurnNumber(), amount: gainedThisTurn(before) + armour - before.armour };
    } else if (unit.armourGainedThisTurn === before.armourGainedThisTurn) return;
    out = { ...out, [hex]: counted };
  });
  return out;
}
