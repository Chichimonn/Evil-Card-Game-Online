import { isLethal } from './overkill';
import { BattlefieldUnit, PlayerId } from '../types/game';
import { HitExecutionRecord } from './attackLogic';
import { getUnitPassives } from './unitPassives';
import { CANNOT_MOVE } from './turnRestrictions';

/**
 * The attacker's "a unit damaged by this unit's attacks ... takes N damage at the start of your opponent's next turn"
 * passive (e.g. Slow Venom): an applyStatus 'slow_venom' effect with delayedDamage { amount }.
 */
function getVenomPassive(attacker: BattlefieldUnit): { amount: number } | null {
  for (const p of getUnitPassives(attacker)) {
    const e: any = ((p.effects || []) as any[]).find(
      (x) => x.type === 'applyStatus' && x.status === 'slow_venom' && typeof x.delayedDamage?.amount === 'number'
    );
    if (e) return { amount: e.delayedDamage.amount };
  }
  return null;
}

/**
 * Marks left by the attacker's passives on a unit its attack hit, read from card data:
 * a markUnit passive (e.g. Target Acquired: "Enemy units damaged by this unit take an additional 1 damage per hit
 * from the next attack that hits them this turn") marks a damaged enemy.
 */
function withDamageMark(
  target: BattlefieldUnit,
  attacker: BattlefieldUnit,
  hitResults: HitExecutionRecord[]
): BattlefieldUnit {
  if (target.owner === attacker.owner || !hitResults.some((h) => h.damage > 0)) return target;
  for (const p of getUnitPassives(attacker)) {
    const eff = ((p.effects || []) as any[]).find(
      (e) => e.type === 'markUnit' && typeof e.bonusDamagePerHit === 'number'
    );
    if (eff) return { ...target, damageMark: { bonusPerHit: eff.bonusDamagePerHit, sourceName: p.name } };
  }
  return target;
}

/**
 * "If this unit has not moved this turn, when it deals damage to a unit, that unit cannot move during its controller's
 * next turn" (e.g. Still Ambush): trigger 'self.dealsDamage', { type: 'cannotMove', target: 'damagedUnit',
 * if?: 'self.hasNotMovedThisTurn' }. Enemy units only (the attack happens on the attacker's turn, so the enemy's next
 * turn is its controller's next turn, like Pincer Clamp). Damage to armour counts.
 */
function withDamageCannotMove(
  target: BattlefieldUnit,
  attacker: BattlefieldUnit,
  hitResults: HitExecutionRecord[]
): BattlefieldUnit {
  if (target.owner === attacker.owner || !hitResults.some((h) => h.damage > 0)) return target;
  if (target.statuses?.includes(CANNOT_MOVE)) return target;
  for (const p of getUnitPassives(attacker)) {
    if (p.trigger !== 'self.dealsDamage') continue;
    const eff: any = ((p.effects || []) as any[]).find((e) => e.type === 'cannotMove' && e.target === 'damagedUnit');
    if (!eff) continue;
    if (eff.if === 'self.hasNotMovedThisTurn' && attacker.movedThisTurn) continue;
    return { ...target, statuses: [...(target.statuses || []), CANNOT_MOVE] };
  }
  return target;
}

/**
 * Statuses an attack leaves on a unit it hit. Call after an attack resolves.
 * - A damage mark (Target Acquired) is used up by the attack that hit it, then the attacker may mark it again.
 * - Slow Venom (Poisonblade Assassin): a unit damaged by this unit's attacks (not counting damage dealt to armour)
 *   is marked. Does not stack.
 */
export function withAttackStatuses(
  target: BattlefieldUnit,
  attacker: BattlefieldUnit | null | undefined,
  hitResults: HitExecutionRecord[]
): BattlefieldUnit {
  let next = hitResults.length > 0 && target.damageMark ? { ...target, damageMark: undefined } : target;
  if (!attacker) return next;
  next = withDamageMark(next, attacker, hitResults);
  next = withDamageCannotMove(next, attacker, hitResults);
  if (!hitResults.some((h) => h.hpDamage > 0)) return next;
  const venom = getVenomPassive(attacker);
  if (!venom || next.statuses?.includes('slow_venom')) return next;
  return { ...next, statuses: [...(next.statuses || []), 'slow_venom'], slowVenomDamage: venom.amount };
}

/** "This turn" marks (Target Acquired) lapse when any turn ends. */
export function clearDamageMarks(units: Record<string, BattlefieldUnit>): Record<string, BattlefieldUnit> {
  if (!Object.values(units).some((u) => u.damageMark)) return units;
  const next = { ...units };
  for (const [hex, u] of Object.entries(units)) {
    if (u.damageMark) next[hex] = { ...u, damageMark: undefined };
  }
  return next;
}

/**
 * At the start of a player's turn, each of their units marked with Slow Venom
 * takes 4 damage (armour absorbs first) and the mark is removed.
 */
export function resolveSlowVenom(
  units: Record<string, BattlefieldUnit>,
  player: PlayerId
): {
  updatedUnits: Record<string, BattlefieldUnit>;
  defeated: BattlefieldUnit[];
  logMessages: string[];
} {
  const updatedUnits = { ...units };
  const defeated: BattlefieldUnit[] = [];
  const logMessages: string[] = [];

  for (const [hex, u] of Object.entries(units)) {
    if (u.owner !== player || !u.statuses?.includes('slow_venom')) continue;
    const venomDamage = u.slowVenomDamage ?? 0;
    const absorbed = Math.min(u.armour, venomDamage);
    const counters = u.damageCounters + (venomDamage - absorbed);
    if (isLethal(u, counters)) {
      delete updatedUnits[hex];
      defeated.push(u);
      logMessages.push(`${u.card.name} succumbed to Slow Venom`);
    } else {
      updatedUnits[hex] = {
        ...u,
        armour: u.armour - absorbed,
        damageCounters: counters,
        statuses: u.statuses.filter((s) => s !== 'slow_venom'),
        slowVenomDamage: undefined
      };
      logMessages.push(`${u.card.name} took ${venomDamage} Slow Venom damage`);
    }
  }

  return { updatedUnits, defeated, logMessages };
}
