import { CardAbility } from '../types/card';
import { BattlefieldUnit } from '../types/game';
import { getUnitPassives } from './unitPassives';

/**
 * Small "after the hit" rules read from card data, shared by the attack paths in App.tsx.
 */

/** "The tile the target is on becomes scorched" on the ability (e.g. Flame Geyser, Flamethrower, Flaming Cutlass's rider). */
export function getTargetTileScorch(ability: CardAbility | null | undefined): { name: string; duration?: string } | null {
  const eff: any = (ability?.effects || []).find((e: any) => e.type === 'scorchTile' && e.tile === 'targetTile');
  return eff ? { name: ability!.name, duration: eff.duration } : null;
}

/**
 * "If this unit damages the same unit with a second ability in a turn, the tile that unit is on becomes scorched" (e.g.
 * Scorching Tempo): two separate ability uses, whichever they are (e.g. Leap Strike, then Torch Beating; or Torch Beating
 * twice). Several hits of one use count once. See markDamageDealtByActiveUnit in App.tsx.
 */
export function getRepeatDamageScorch(unit: BattlefieldUnit | null | undefined): { name: string; duration?: string } | null {
  for (const p of getUnitPassives(unit)) {
    if (p.trigger !== 'self.damagesSameUnitTwiceInTurn') continue;
    const eff: any = (p.effects || []).find((e: any) => e.type === 'scorchTile');
    if (eff) return { name: p.name, duration: eff.duration };
  }
  return null;
}

/** "When this unit uses a melee attack on the same unit for the second time in a turn, apply knockback N" (e.g. Burst Through). */
export function getSecondMeleeAttackKnockback(unit: BattlefieldUnit | null | undefined): number {
  for (const p of getUnitPassives(unit)) {
    if (p.trigger !== 'self.meleeAttacksSameUnitTwiceInTurn') continue;
    const eff: any = (p.effects || []).find((e: any) => e.type === 'knockback' && typeof e.distance === 'number');
    if (eff) return eff.distance;
  }
  return 0;
}

/**
 * "When this unit uses a melee attack, it heals 3 damage" (e.g. Draining Touch: a heal amount, once per use, however many
 * units it hits), or "heals N damage per hit" (amount { perAttackHit: N }). trigger 'self.usesMeleeAttack'.
 */
export function getMeleeAttackHeal(unit: BattlefieldUnit | null | undefined): { flat: number; perHit: number; name: string } | null {
  for (const p of getUnitPassives(unit)) {
    if (p.trigger !== 'self.usesMeleeAttack') continue;
    const eff: any = (p.effects || []).find(
      (e: any) => e.type === 'heal' && (typeof e.amount === 'number' || typeof e.amount?.perAttackHit === 'number')
    );
    if (eff) {
      return {
        flat: typeof eff.amount === 'number' ? eff.amount : 0,
        perHit: typeof eff.amount?.perAttackHit === 'number' ? eff.amount.perAttackHit : 0,
        name: p.name
      };
    }
  }
  return null;
}
/** The heal for one use of a melee attack that landed this many hits (see getMeleeAttackHeal). */
export function meleeAttackHealFor(heal: { flat: number; perHit: number } | null, hits: number, includeFlat = true): number {
  if (!heal) return 0;
  return (includeFlat ? heal.flat : 0) + heal.perHit * hits;
}

/**
 * "Whenever this unit deals damage for the first time each turn, it heals up to N damage" (e.g. Burn Fuel).
 * Returns the heal and the passiveTurnMarks key once per turn (null once it already happened this turn).
 */
export function getFirstDamageHeal(
  unit: BattlefieldUnit | null | undefined,
  turnNumber: number
): { amount: number; name: string; markKey: string } | null {
  for (const p of getUnitPassives(unit)) {
    if (p.trigger !== 'self.dealsDamageFirstTimeEachTurn') continue;
    const eff: any = (p.effects || []).find((e: any) => e.type === 'heal' && typeof e.amount === 'number');
    if (!eff) continue;
    const markKey = p.id || p.name;
    if (unit?.passiveTurnMarks?.[markKey] === turnNumber) return null;
    return { amount: eff.amount, name: p.name, markKey };
  }
  return null;
}

/**
 * "When this unit deals damage, heal that much damage from it, to a maximum of 2 damage per hit" (e.g. Hemomancy):
 * trigger 'self.dealsDamage', a self heal { amount: { damageDealtPerHit: true, maxPerHit } }. Damage to armour counts
 * (armour is HP padding).
 */
export function getDamageDealtHeal(unit: BattlefieldUnit | null | undefined): { maxPerHit: number; name: string } | null {
  for (const p of getUnitPassives(unit)) {
    if (p.trigger !== 'self.dealsDamage') continue;
    const eff: any = (p.effects || []).find((e: any) => e.type === 'heal' && e.amount?.damageDealtPerHit);
    if (eff) return { maxPerHit: typeof eff.amount.maxPerHit === 'number' ? eff.amount.maxPerHit : Infinity, name: p.name };
  }
  return null;
}
/** The heal from getDamageDealtHeal for hits that dealt these amounts of damage. */
export function damageDealtHealFor(heal: { maxPerHit: number } | null, hitDamages: number[]): number {
  if (!heal) return 0;
  return hitDamages.reduce((s, d) => s + Math.min(Math.max(0, d), heal.maxPerHit), 0);
}

/** "When this unit is hit by a melee attack, the attacker cannot move during your opponent's next turn" (e.g. Trapping Teeth). */
export function getMeleeHitTrap(unit: BattlefieldUnit | null | undefined): string | null {
  for (const p of getUnitPassives(unit)) {
    if (p.trigger !== 'self.hitByMeleeAttack') continue;
    if ((p.effects || []).some((e: any) => e.type === 'cannotMove' && e.target === 'attacker')) return p.name;
  }
  return null;
}
