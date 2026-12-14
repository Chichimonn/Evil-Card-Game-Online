import { CardAbility } from '../types/card';
import { BattlefieldUnit, PlayerId } from '../types/game';
import {
  getHexDistance,
  getSurroundingHexes,
  getHexesInRange,
  getHexBehind,
  getHexMovementDirection,
  getAllStraightLinesFromHex
} from './hexGridMath';
import { getPathSpec, getNextPathHexes, formatPath, validatePath, getChargeLineMove, getChargeLineChoices } from './paths';
import { hasFeedingFrenzy } from './unitPassives';
import { getCardsUnder } from './fairyAttachments';
import { isFlowingStanceActive, getEffectiveAbilityRange } from './flowingStance';
import {
  isChargeFlightAbility,
  getChargeFlightSpec,
  validateChargeFlightPath,
  getNextChargeFlightHexes,
  analyzePathTurns
} from './chargeFlightAbility';

export interface MultiStageState {
  ability: CardAbility;
  casterHex: string;
  stage: number;
  targets: string[]; // List of hexes chosen in previous stages
  metadata?: {
    carriedUnitHex?: string; // Spirit Away
    chargeDone?: boolean; // Lead the Charge: the charge has happened (cancelling still uses the ability)
    tiebreakEmptyHexes?: string[]; // Grappling Hook / Boarding Hook
    targetUnitHex?: string; // Grappling Hook / Boarding Hook / Umbral Flail
    primaryTargetHex?: string; // Anchor Smash
    promotedMeleeAbility?: CardAbility; // Anchor Smash
    flailTileBehind?: string; // Umbral Flail
    vaultTiles?: string[]; // Vaulting Strike: empty tiles surrounding the target to land on
    killCount?: number; // Coin Plink
    pulledTargetHex?: string; // Corsair Saboteur / Boarding Hook target
    movingCaster?: boolean; // Corsair Saboteur fallback
    splitHitCandidates?: string[]; // "The second hit may target a different unit" (Cloven Crash): where it can go
    // Move-then-strike (Leap Strike, Pouncing Ambush): the unit has moved; the units the strike can hit
    strikeCandidates?: string[];
    // A chain (e.g. Arc Lightning): the units it may jump to next, and the units it has hit so far
    chainCandidates?: string[];
    chainHitIds?: string[];
    // A reflected use (e.g. Reflective Beam after destroying an Illusory Wall): the tile it is used from
    reflectFrom?: string;
    autoStrike?: boolean; // the strike needs no choice (Leap Strike: the unit in the direction moved)
    // Burst from Underneath: the target to push and where it can be pushed to
    pushTargetHex?: string;
    pushChoices?: string[];
    // Roar of the Pride: the friendly unit that attacks, and the attack it uses
    allyHex?: string;
    allyAbilityId?: string;
  };
}

/**
 * Generic "pick all targets first, then resolve every hit at once" mode.
 * Driven by the card data field `targetCount` ({ max, distinct } or "any").
 * Anchor Smash has no targetCount in the data (it uses addTargets), so it is special-cased.
 */
export interface MultiTargetSpec {
  max: number | null; // null = any number
  minRange: number;
  maxRange: number;
  side?: 'friendly'; // default is enemy units
  min?: number; // minimum targets needed to confirm (default 1)
  // Tiles instead of units (e.g. Colossal Hedgehog: 3 tiles in melee range), each next to another chosen one if
  // eachSurroundingAnother
  tiles?: boolean;
  eachSurroundingAnother?: boolean;
  // ...or none of them next to another (e.g. Laser Artillery: "up to 3 tile targets, none surrounding another")
  noneSurroundingAnother?: boolean;
  // ...or the first unit (friend or foe) within range along each of up to N straight lines, one per line (e.g. Needle
  // Barrage: "Range 1-2, up to 3 straight lines | Deals 1 damage to the first unit along each path")
  firstUnitPerLine?: boolean;
  // ...or tiles each in a straight line from this unit, no two in the same line (e.g. Tentacle Slam: "up to 3 tile
  // targets, straight lines")
  tilesInDifferentStraightLines?: boolean;
  // The same unit may be chosen more than once, each choice counting again (e.g. Bell's Toll: "You may choose the same
  // unit any number of times. Then, each unit takes 5 damage for each time it was chosen")
  repeatable?: boolean;
  // Any unit, friend or foe (e.g. Bell's Toll: "choose a unit within range 1-3")
  anyUnit?: boolean;
}

/**
 * A counted maximum number of targets (targetCount.max as an object), for the unit using it:
 * { perCardUnderSelf, exceptPromotedCard } (e.g. Bell's Toll: "For each card underneath this one other than the promoted
 * card, choose a unit"). Without a unit it is unknown (null).
 */
function resolveCountedMax(max: any, caster?: BattlefieldUnit | null): number | null {
  if (!caster || typeof max?.perCardUnderSelf !== 'number') return null;
  const under = getCardsUnder(caster).length - (max.exceptPromotedCard ? 1 : 0);
  return Math.max(0, max.perCardUnderSelf * under);
}

/**
 * "Choose a friendly basic unit. It may immediately use a 1AP melee attack for free" (e.g. Roar of the Pride):
 * { type: 'grantAction', target: 'chosenFriendlyBasicUnit', use: { cost, kind: 'attack', melee } }.
 */
export function getGrantedAllyAttack(ability: CardAbility | null | undefined): { cost: number; melee: boolean } | null {
  const eff: any = (ability?.effects || []).find((e: any) => e.type === 'grantAction' && e.target === 'chosenFriendlyBasicUnit');
  if (!eff) return null;
  return { cost: typeof eff.use?.cost === 'number' ? eff.use.cost : 1, melee: Boolean(eff.use?.melee) };
}

/** The attacks a friendly unit may use through getGrantedAllyAttack: its own abilities of that cost that deal damage. */
export function getAllyAttackChoices(unit: BattlefieldUnit, spec: { cost: number; melee: boolean }): CardAbility[] {
  return (unit.card.abilities || []).filter(
    (a) =>
      a.cost === spec.cost &&
      (a.effects || []).some((e: any) => e.type === 'damage' && e.target !== 'self') &&
      (!spec.melee || a.tags?.includes('melee'))
  );
}

const isBasicUnit = (u: BattlefieldUnit) => u.card.basic === true || u.card.reinforce?.mode === 'basic';

/**
 * "Use a 1AP melee attack ... except you may choose up to 2 additional targets. The attack also hits those targets. This
 * attack does 1 damage less per hit for each target beyond the first" (e.g. Anchor Smash): the provider's useAbility
 * { addTargets: { max }, addDamage: { amount: { perExtraTarget } } }, which the borrowed attack carries as addTargets
 * (see the provider's executable in App).
 */
export function getAddedTargets(ability: CardAbility | null | undefined): { max: number; perExtraTarget: number } | null {
  if (!ability) return null;
  const carried = (ability as any).addTargets;
  if (carried && typeof carried.max === 'number') return { max: carried.max, perExtraTarget: carried.perExtraTarget ?? 0 };
  const use: any = ((ability.effects || []) as any[]).find((e) => e.type === 'useAbility' && e.addTargets);
  if (!use || typeof use.addTargets.max !== 'number') return null;
  return { max: use.addTargets.max, perExtraTarget: use.addDamage?.amount?.perExtraTarget ?? 0 };
}

export function isAnchorSmash(ability: CardAbility | null | undefined): boolean {
  return Boolean(getAddedTargets(ability));
}

export function getMultiTargetSpec(ability: CardAbility | null | undefined, caster?: BattlefieldUnit | null): MultiTargetSpec | null {
  if (!ability) return null;
  const added = getAddedTargets(ability);
  if (added) return { max: 1 + added.max, minRange: 1, maxRange: 1 };
    // Optional "friendly unit surrounding this one" effect (e.g. Rally Stance)
  const friendEffect = ((ability as any).effects || []).find(
    (e: any) => e?.target === 'friendlySurroundingSelf' && e?.optional
  );
  if (friendEffect) {
    return { max: friendEffect.count ?? 1, minRange: 1, maxRange: 1, side: 'friendly', min: 0 };
  }
  const tc = (ability as any).targetCount;
  if (tc === undefined || tc === null) return null;
  let max: number | null;
  if (tc === 'any') max = null;
  else if (typeof tc === 'object' && typeof tc.max === 'number') max = tc.max;
  else if (typeof tc === 'object' && tc.max && typeof tc.max === 'object') max = resolveCountedMax(tc.max, caster) ?? 0;
  else if (typeof tc === 'object' && typeof tc.exactly === 'number') {
    // "N tile targets each surrounding at least 1 other" (e.g. Colossal Hedgehog)
    const melee = ability.tags?.includes('melee');
    const r = (ability as any).range as number[] | undefined;
    return {
      max: tc.exactly,
      min: tc.exactly,
      minRange: r?.[0] ?? 1,
      maxRange: r?.[1] ?? r?.[0] ?? (melee ? 1 : 2),
      tiles: (ability as any).target === 'tile',
      eachSurroundingAnother: Boolean(tc.eachSurroundingAnother)
    };
  } else return null;
  const range = (ability as any).range as number[] | undefined;
  // Up to N tiles (e.g. Laser Artillery)
  const tileTargets =
    (ability as any).target === 'tile' && typeof tc === 'object'
      ? {
          tiles: true,
          ...(tc.noneSurroundingAnother ? { noneSurroundingAnother: true } : {}),
          ...(tc.eachInADifferentStraightLine ? { tilesInDifferentStraightLines: true } : {})
        }
      : {};
  const lineTargets = typeof tc === 'object' && tc.firstUnitInEachStraightLine ? { firstUnitPerLine: true } : {};
  // "Up to 3 targets each adjacent to at least 1 other" (e.g. Wound-Up Swipe), units or tiles
  const adjacent = typeof tc === 'object' && tc.eachSurroundingAnother ? { eachSurroundingAnother: true } : {};
  const repeats = typeof tc === 'object' && tc.repeatable ? { repeatable: true, anyUnit: true } : {};
  if (Array.isArray(range) && range.length > 0) {
    return { max, minRange: range[0], maxRange: range[1] ?? range[0], ...tileTargets, ...lineTargets, ...adjacent, ...repeats };
  }
  const melee = ability.tags?.includes('melee') || (ability as any).target === 'surroundingEnemyUnits';
  return melee ? { max, minRange: 1, maxRange: 1 } : { max, minRange: 1, maxRange: 2 };
}

/**
 * Damage change applied to EVERY hit once the final target count is known.
 * Read from a damage modifier { addAmount: { perTarget: N } }, per target beyond the first (e.g. Greatcleave: -1, so
 * 1 target = 6 dmg, 2 targets = 5 dmg each, 3 targets = 4 dmg each).
 * Anchor Smash: -1 per target beyond the first.
 */
export function getPerHitAdjustment(ability: CardAbility, targetCount: number): number {
  const added = getAddedTargets(ability);
  if (added) return added.perExtraTarget * Math.max(0, targetCount - 1);
  const effects: any[] = (ability as any).effects || [];
  for (const e of effects) {
    for (const m of e?.modifiers || []) {
      const per = m?.addAmount?.perTarget;
      if (typeof per === 'number') return per * Math.max(0, targetCount - 1);
    }
  }
  return 0;
}

/**
 * "Choose up to 1 unit target within range 1 of this unit (friendly or enemy). Move this unit to the target tile. Then, if
 * a unit was targeted, you may place it on an empty tile surrounding this unit" (e.g. Spirit Away, Charged Delivery):
 * { type: 'chooseUnit', within: 'range1OfSelf' }, a move to the target tile and a place of the chosen unit. One with a
 * damage effect too (e.g. Charged Delivery: "Then, deals 4 damage to all surrounding enemy units") resolves it as an area
 * ability once the unit is carried (see executeAreaAbility's carry).
 */
export function isCarryAbility(ability: CardAbility | null | undefined): boolean {
  return Boolean(ability?.effects?.some((e: any) => e.type === 'chooseUnit' && e.within === 'range1OfSelf'));
}

/**
 * Returns true if an ability is one of the multi-stage or multi-target abilities
 */
export function isMultiStageAbility(ability: CardAbility | null | undefined): boolean {
  if (!ability) return false;
  if (ability.isMultiStage) return true;
  if (isChargeFlightAbility(ability)) return true;
  if (getPathSpec(ability)) return true;
  if (getMultiTargetSpec(ability)) return true;
  if (getChargeLineMove(ability)) return true;
  if (getGrantedAllyAttack(ability)) return true;
  const multiStageIds = [
    'realm_warp',
    'tactical_swap',
    'nexus_displacement',
    'grappling_hook',
    'multi_head_lash',
    'multishot',
    'umbral_flail',
    'anchor_smash',
    'boarding_hook',
    'buddy_tag',
    'coin_plink',
    'greatcleave',
    'lead_the_charge',
    'jab_and_backstep',
    'deft_swipe',
    'mounted_charge',
    'drakes_flight',
    'swooping_pounce',
    'vaulting_strike',
    'sidestepping_crush'
  ];
  return multiStageIds.includes(ability.id);
}

/**
 * Get the closest empty tiles surrounding centerHex relative to referenceHex
 */
export function getClosestEmptySurroundingHexes(
  centerHex: string,
  referenceHex: string,
  unitsOnBoard: Record<string, BattlefieldUnit>
): string[] {
  const surrounding = getSurroundingHexes(centerHex).filter((h) => !unitsOnBoard[h]);
  if (surrounding.length === 0) return [];
  let minDist = 999;
  surrounding.forEach((h) => {
    const d = getHexDistance(h, referenceHex);
    if (d < minDist) minDist = d;
  });
  return surrounding.filter((h) => getHexDistance(h, referenceHex) === minDist);
}

export interface MultiStageTargetInfo {
  validHexes: string[];
  promptMessage: string;
  isOptional?: boolean;
  finishButtonLabel?: string;
  isTileTarget?: boolean;
}

/**
 * "Range 1-2, can target a friendly Illusory Wall | Deals 4 damage. If this attack destroys an Illusory Wall, use this
 * ability again for free as though this unit were on the tile that unit was on" (e.g. Reflective Beam):
 * { type: 'damage', amount, reflect: { onDestroying: tokenId, freeUseExtraHit } } with the ability's alsoTargets
 * 'friendlyToken:<id>'. The units it may target from fromHex (the caster's tile, or the destroyed wall's): enemy units
 * and your own tokens of that kind in its range, never the caster itself.
 */
export function getReflectTargets(
  ability: CardAbility,
  fromHex: string,
  casterHex: string,
  unitsOnBoard: Record<string, BattlefieldUnit>,
  activePlayer: PlayerId
): string[] {
  const range = (ability as any).range as number[] | undefined;
  const minR = range?.[0] ?? 1;
  const maxR = (range?.[1] ?? range?.[0] ?? 1) + (unitsOnBoard[casterHex]?.bonusRangeThisTurn || 0);
  const also = String((ability as any).alsoTargets || '');
  const friendlyToken = also.startsWith('friendlyToken:') ? also.slice('friendlyToken:'.length) : null;
  return getHexesInRange(fromHex, minR, maxR).filter((h) => {
    const u = unitsOnBoard[h];
    if (!u || h === casterHex) return false;
    return u.owner !== activePlayer || (friendlyToken !== null && u.card.id === friendlyToken);
  });
}

export const getReflectEffect = (ability: CardAbility | null | undefined): any =>
  ((ability?.effects || []) as any[]).find((e: any) => e.type === 'damage' && e.reflect);

/**
 * Calculates valid hex targets and status prompts for each stage of a multi-stage ability
 */
export function getMultiStageTargetInfo(
  state: MultiStageState,
  unitsOnBoard: Record<string, BattlefieldUnit>,
  activePlayer: PlayerId
): MultiStageTargetInfo {
  const { ability, casterHex, stage, targets, metadata } = state;
  const abilityId = ability.id;
  const casterUnit = unitsOnBoard[casterHex];
  const bonusRange = casterUnit?.bonusRangeThisTurn || 0;
  // The ability's own numbers, from its data (its range, damage, hits, armour), for the flows below
  const abilityMaxRange = Array.isArray(ability.range) && ability.range.length > 0 ? Math.max(...ability.range) : 1;
  const dmgEff: any = ((ability.effects || []) as any[]).find(
    (e: any) => e.type === 'damage' && e.target !== 'self' && e.target !== 'attacker' && typeof e.amount === 'number'
  );
  const abilityDamage: number = dmgEff ? dmgEff.amount : 0;
  const abilityHits: number = typeof dmgEff?.hits === 'number' ? dmgEff.hits : 1;
  const armourEffOf = (target: string): any =>
    ((ability.effects || []) as any[]).find((e: any) => e.type === 'armour' && (e.target || 'self') === target);
  const moveEff: any = ((ability.effects || []) as any[]).find((e: any) => e.type === 'move');
  const moveMax: number = typeof moveEff?.distance === 'number' ? moveEff.distance : moveEff?.distance?.max ?? 1;

  // A reflected attack (e.g. Reflective Beam): from this unit, then from each Illusory Wall it destroys
  if (getReflectEffect(ability)) {
    const from = metadata?.reflectFrom || casterHex;
    return {
      validHexes: getReflectTargets(ability, from, casterHex, unitsOnBoard, activePlayer),
      promptMessage: metadata?.reflectFrom
        ? `${ability.name}: used again for free from ${from}. Click an enemy unit or your Illusory Wall in range.`
        : `${ability.name}: click an enemy unit or your Illusory Wall in range.`
    };
  }
  // A chain (e.g. Arc Lightning: { type: 'damage', amount, chain: { to: 'enemyUnitSurroundingLastTarget', decreaseBy,
  // eachUnitOncePerTurn } }): first an enemy in range, then one surrounding the last target
  const chainEff: any = ((ability as any).effects || []).find((e: any) => e.type === 'damage' && e.chain);
  if (chainEff) {
    if (metadata?.chainCandidates) {
      return {
        validHexes: metadata.chainCandidates,
        promptMessage: `${ability.name}: choose another enemy unit surrounding the last target.`
      };
    }
    const range = (ability as any).range as number[] | undefined;
    const minR = range?.[0] ?? 1;
    const maxR = (range?.[1] ?? range?.[0] ?? 1) + bonusRange;
    const hitBefore = casterUnit?.usedOnTargets?.[String(ability.baseAbilityId || ability.id)] || [];
    return {
      validHexes: getHexesInRange(casterHex, minR, maxR).filter(
        (h) =>
          unitsOnBoard[h] &&
          unitsOnBoard[h].owner !== activePlayer &&
          !(chainEff.chain.eachUnitOncePerTurn && hitBefore.includes(unitsOnBoard[h].instanceId))
      ),
      promptMessage: `${ability.name}: click an enemy unit in range ${minR}-${maxR}.`
    };
  }
  // Move-then-strike (e.g. Pouncing Ambush): the unit has moved, now choose the enemy to strike
  if (metadata?.strikeCandidates) {
    return {
      validHexes: metadata.strikeCandidates,
      promptMessage: `${ability.name}: click an enemy in melee range to strike.`
    };
  }
  // Burst from Underneath: choose the direction to push the target (an empty tile around it)
  if (metadata?.pushChoices) {
    return {
      validHexes: metadata.pushChoices,
      promptMessage: `${ability.name}: click an empty tile around the target to push it there.`,
      isTileTarget: true
    };
  }
  // ... and first, the target: an enemy unit in the ability's range
  if (((ability as any).effects || []).some((e: any) => e.type === 'knockback' && e.direction === 'chosen')) {
    const range = (ability as any).range as number[] | undefined;
    const minR = range?.[0] ?? 1;
    const maxR = (range?.[1] ?? range?.[0] ?? 1) + bonusRange;
    return {
      validHexes: getHexesInRange(casterHex, minR, maxR).filter((h) => unitsOnBoard[h] && unitsOnBoard[h].owner !== activePlayer),
      promptMessage: `${ability.name}: click an enemy unit in range ${minR}-${maxR} to push.`
    };
  }

  // "The second hit may target a different unit" (e.g. Cloven Crash): the first target is chosen, pick the second
  if (metadata?.splitHitCandidates) {
    return {
      validHexes: metadata.splitHitCandidates,
      promptMessage: `${ability.name}: click the different unit the second hit targets.`
    };
  }

  // A friendly basic unit's free attack (e.g. Roar of the Pride): first the unit, then its target in melee range
  const allySpec = getGrantedAllyAttack(ability);
  if (allySpec) {
    if (!metadata?.allyHex || !metadata.allyAbilityId) {
      const allies = Object.keys(unitsOnBoard).filter((h) => {
        const u = unitsOnBoard[h];
        return u.owner === activePlayer && h !== casterHex && isBasicUnit(u) && getAllyAttackChoices(u, allySpec).length > 0;
      });
      return {
        validHexes: allies,
        promptMessage:
          allies.length > 0
            ? `${ability.name}: click a friendly basic unit to make a free ${allySpec.cost}AP${allySpec.melee ? ' melee' : ''} attack.`
            : `${ability.name}: no friendly basic unit has a ${allySpec.cost}AP${allySpec.melee ? ' melee' : ''} attack.`
      };
    }
    const ally = unitsOnBoard[metadata.allyHex];
    const allyAbility = ally?.card.abilities?.find((a) => a.id === metadata.allyAbilityId);
    if (!ally || !allyAbility) return { validHexes: [], promptMessage: `${ability.name}: that unit is gone.` };
    const { minRange, maxRange } = getEffectiveAbilityRange(allyAbility, ally);
    return {
      validHexes: getHexesInRange(metadata.allyHex, minRange, maxRange).filter(
        (h) => unitsOnBoard[h] && unitsOnBoard[h].owner !== activePlayer
      ),
      promptMessage: `${ability.name}: click the enemy ${ally.card.name} attacks with ${allyAbility.name}.`
    };
  }

  // Charge line (e.g. Silver Charge): a tile to stop on, or an enemy further along the line to charge into
  const chargeLine = getChargeLineMove(ability);
  if (chargeLine && targets.length === 0) {
    const choices = getChargeLineChoices(casterHex, chargeLine.maxTiles, unitsOnBoard, activePlayer, chargeLine.anyUnit);
    return {
      validHexes: [...choices.keys()],
      promptMessage: `${ability.name}: click a tile up to ${chargeLine.maxTiles} away in a straight line to move there, or ${chargeLine.anyUnit ? 'a unit' : 'an enemy'} further along the line to charge it.`,
      isTileTarget: true
    };
  }

  // Charge / Flight path mode (Mounted Charge, Drake's Flight, and unified charge abilities)
  if (isChargeFlightAbility(ability)) {
    const spec = getChargeFlightSpec(ability, unitsOnBoard[casterHex]);
    const nextHexes = getNextChargeFlightHexes(casterHex, targets, spec, unitsOnBoard);
    const check = validateChargeFlightPath(casterHex, targets, spec, unitsOnBoard);
    const lengthsStr = spec.possiblePathLengths.join(' or ');
    const turnAnalysis = analyzePathTurns(casterHex, targets);

    const turnRule =
      spec.requiredTurns === null
        ? spec.noSameDirectionTwice
          ? 'never the same direction twice in a row'
          : 'any path'
        : `${spec.minTurns !== undefined && spec.minTurns !== spec.requiredTurns ? `${spec.minTurns}-` : 'exactly '}${spec.requiredTurns} turn${spec.requiredTurns === 1 ? '' : 's'}${spec.noReversal ? ', no turning back' : ''}`;
    const turnCountText = spec.requiredTurns === null ? '' : `, ${turnAnalysis.turnCount}/${spec.requiredTurns} turns`;
    const damageText =
      spec.damage > 0 ? ` Deals ${spec.damage} damage to ${spec.damageEnemiesOnly ? 'enemy ' : ''}units moved over.` : '';
    let promptMessage = '';
    if (targets.length === 0) {
      promptMessage = `${ability.name}: Click an adjacent tile to start drawing path (${lengthsStr} tiles, ${turnRule}).`;
    } else if (check.valid) {
      promptMessage = `${ability.name}: Legal path (${targets.length} tiles)!${damageText} Click Confirm to carry it out, or keep drawing (click a tile of the path to take it back there).`;
    } else {
      promptMessage = `${ability.name}: Path: ${targets.join(' → ')} (${targets.length}/${lengthsStr} tiles${turnCountText}). Click next tile, or click a path tile to undo.`;
    }

    return {
      validHexes: [...new Set([...nextHexes, ...targets])],
      promptMessage,
      isOptional: check.valid,
      finishButtonLabel: `Confirm ${ability.name} (${targets.length} tiles)`,
      isTileTarget: true
    };
  }

  // Path mode (any ability with usesPath in its card data)
  const pathSpec = getPathSpec(ability);
  if (pathSpec) {
    const next = getNextPathHexes(casterHex, targets, pathSpec);
    const last = targets.length > 0 ? targets[targets.length - 1] : null;
    let promptMessage = '';
    // A path back round to this unit (e.g. Complete Circuit): its own tile is the first
    const loopClosed = Boolean(pathSpec.loop) && validatePath(casterHex, targets, pathSpec).valid;
    if (pathSpec.loop) {
      promptMessage =
        targets.length === 0
          ? `${ability.name}: Draw a path of at least ${pathSpec.minLength + 1} tiles from this unit's tile back to a tile next to it. Click the first tile.`
          : `${ability.name}: Path: ${formatPath([casterHex, ...targets])} (${targets.length + 1} tiles). ${
              loopClosed ? 'Confirm it, or keep drawing.' : `It needs at least ${pathSpec.minLength + 1} tiles and must end next to this unit.`
            }`;
    } else if (targets.length === 0) {
      promptMessage = pathSpec.straight
        ? pathSpec.minLength === pathSpec.maxLength
          ? `${ability.name}: Click a direction (any highlighted tile in it): a straight line of ${pathSpec.maxLength} tile(s) that way.`
          : `${ability.name}: Click the end tile of a straight line (up to ${pathSpec.maxLength} tiles).`
        : pathSpec.minLength === pathSpec.maxLength
        ? `${ability.name}: Choose a path that is ${pathSpec.maxLength} tiles long (click first tile adjacent to this unit).`
        : `${ability.name}: Click the first tile of the path, next to this unit.`;
    } else if (targets.length >= pathSpec.minLength) {
      promptMessage = `${ability.name}: Path: ${formatPath(targets)} (${targets.length}/${pathSpec.maxLength} tiles). ${
        pathSpec.straight
          ? 'Click another end tile to change it, or confirm.'
          : "Click 'Confirm path' to fire, or click the last tile to undo."
      }`;
    } else {
      promptMessage = `${ability.name}: Path: ${formatPath(targets)} (${targets.length}/${pathSpec.maxLength} tiles). Click the next connected tile, or click a tile of the path to take it back there.`;
    }

    // A move-then-strike may skip the move (e.g. Pouncing Ambush: "moves up to 2 tiles")
    // (an exact distance, e.g. Lunar Leap's "exactly 2 tiles", must be moved in full)
    const canStayPut =
      targets.length === 0 &&
      pathSpec.minLength <= 1 &&
      (ability.effects || []).some((e: any) => e.type === 'move' && typeof e.distance === 'object') &&
      (ability.effects || []).some((e: any) => e.type === 'damage' && e.target === 'chosenEnemyInMeleeRange');
    return {
      // (the path's own tiles too: clicking one takes the path back to it, the last one removed)
      validHexes: !pathSpec.straight && last ? [...next, ...targets] : next,
      promptMessage: canStayPut ? `${promptMessage} Or strike from here without moving.` : promptMessage,
      isOptional: pathSpec.loop ? loopClosed : canStayPut || targets.length >= pathSpec.minLength,
      finishButtonLabel: canStayPut ? 'Strike from here' : `Confirm path (${targets.length})`,
      isTileTarget: true
    };
  }
  // Generic multi-target mode (Multi-Head Lash, Multishot, Anchor Smash, Greatcleave, Rally Stance, ...)
  const mtSpec = getMultiTargetSpec(ability, casterUnit);
  if (mtSpec) {
    const friendly = mtSpec.side === 'friendly';
    const canTargetFriendly = friendly || mtSpec.anyUnit || hasFeedingFrenzy(casterUnit);
    const effectiveMaxRange = mtSpec.maxRange + bonusRange;
    // (one line each: the first unit along every straight line, if it is within range)
    const firstOnLines = mtSpec.firstUnitPerLine
      ? getAllStraightLinesFromHex(casterHex)
          .map((line) => line.slice(0, effectiveMaxRange).find((h) => unitsOnBoard[h]))
          .filter((h): h is string => Boolean(h) && getHexDistance(casterHex, h!) >= mtSpec.minRange)
      : null;
    const candidates = getHexesInRange(casterHex, mtSpec.minRange, effectiveMaxRange).filter((hex) => {
      if (firstOnLines) return firstOnLines.includes(hex);
      if (mtSpec.tiles) {
        // Tiles: each next tile must surround an already chosen one, when they must surround another
        if (targets.includes(hex)) return false;
        if (mtSpec.tilesInDifferentStraightLines) {
          const line = getAllStraightLinesFromHex(casterHex).find((l) => l.includes(hex));
          return Boolean(line) && !line!.some((h) => targets.includes(h));
        }
        if (mtSpec.noneSurroundingAnother) return !getSurroundingHexes(hex).some((h) => targets.includes(h));
        if (!mtSpec.eachSurroundingAnother || targets.length === 0) return true;
        return getSurroundingHexes(hex).some((h) => targets.includes(h));
      }
      const u = unitsOnBoard[hex];
      if (!u || hex === casterHex) return false;
      // (each next unit next to one already chosen, when they must be adjacent to another)
      if (mtSpec.eachSurroundingAnother && targets.length > 0 && !targets.includes(hex) && !getSurroundingHexes(hex).some((h) => targets.includes(h))) {
        return false;
      }
      return canTargetFriendly ? (friendly ? u.owner === activePlayer : true) : u.owner !== activePlayer;
    });
    const picked = targets.length;
    const atMax = mtSpec.max !== null && picked >= mtSpec.max;
    const countLabel = mtSpec.max === null ? `${picked}` : `${picked}/${mtSpec.max}`;
    const who = mtSpec.tiles ? 'tiles' : mtSpec.firstUnitPerLine ? 'the first unit on different straight lines' : friendly ? 'friendly units' : 'enemy targets';
    // Choosing the same unit again counts again (e.g. Bell's Toll): every unit in range stays clickable until all choices
    // are made, and Cancel starts over
    if (mtSpec.repeatable) {
      const counts = targets.reduce<Record<string, number>>((m, h) => ({ ...m, [h]: (m[h] || 0) + 1 }), {});
      const chosen = Object.entries(counts)
        .map(([h, n]) => `${unitsOnBoard[h]?.card.name || h}${n > 1 ? ` x${n}` : ''}`)
        .join(', ');
      return {
        validHexes: atMax ? [] : candidates,
        promptMessage:
          mtSpec.max === 0
            ? `${ability.name}: there are no cards under this unit to choose with.`
            : picked === 0
            ? `${ability.name}: Choose a unit ${mtSpec.max} time${mtSpec.max === 1 ? '' : 's'} (the same unit may be chosen again). It resolves when you confirm.`
            : `${ability.name}: ${countLabel} chosen (${chosen}). ${atMax ? 'Confirm' : 'Click more, or confirm'}; Cancel starts over.`,
        isOptional: picked >= (mtSpec.min ?? 1),
        finishButtonLabel: `Confirm (${picked})`,
        isTileTarget: false
      };
    }
    return {
      // Selected targets stay clickable so they can be deselected
      validHexes: atMax ? [...targets] : mtSpec.tiles ? [...candidates, ...targets] : candidates,
      promptMessage:
        picked === 0
          ? `${ability.name}: Click ${who} (${mtSpec.max === null ? 'any number' : `up to ${mtSpec.max}`})${
              friendly ? ', or just confirm to use it on yourself only' : ''
            }. It resolves when you confirm.`
          : `${ability.name}: ${countLabel} selected. Click more, click a selected target to remove it, or confirm.`,
      isOptional: picked >= (mtSpec.min ?? 1),
      finishButtonLabel: picked === 0 ? 'Confirm (self only)' : `Confirm (${picked})`,
      isTileTarget: mtSpec.tiles
    };
  }
  
  // 1. Realm Warp (Illusion Sage)
  // Stage 1: Choose empty tile in range 1-3
  // Stage 2: Choose unit surrounding that chosen tile
  if (abilityId === 'realm_warp') {
    if (stage === 1) {
      const inRangeTiles = getHexesInRange(casterHex, 1, abilityMaxRange + bonusRange);
      // Valid if empty and has at least 1 surrounding unit
      const validHexes = inRangeTiles.filter((hex) => {
        if (unitsOnBoard[hex]) return false;
        const surr = getSurroundingHexes(hex);
        return surr.some((s) => unitsOnBoard[s] !== undefined);
      });
      return {
        validHexes,
        promptMessage: `Realm Warp (Stage 1/2): Click a highlighted empty tile (range 1-${abilityMaxRange + bonusRange}) to warp a unit onto.`,
        isTileTarget: true
      };
    } else {
      const targetTile = targets[0];
      const surrounding = getSurroundingHexes(targetTile);
      const validHexes = surrounding.filter((hex) => unitsOnBoard[hex] !== undefined);
      return {
        validHexes,
        promptMessage: `Realm Warp (Stage 2/2): Click a unit surrounding ${targetTile} to place onto ${targetTile} (friendly units gain up to +${armourEffOf('placedUnit')?.upTo ?? 0} armour).`
      };
    }
  }

  // 2. Tactical Swap (Vanguard Commander)
  // Stage 1: Target adjacent friendly unit (range 1) to swap with
  if (abilityId === 'tactical_swap') {
    const validTiles = bonusRange > 0 ? getHexesInRange(casterHex, 1, 1 + bonusRange) : getSurroundingHexes(casterHex);
    const validHexes = validTiles.filter((hex) => {
      const u = unitsOnBoard[hex];
      return u && u.owner === activePlayer && hex !== casterHex;
    });
    return {
      validHexes,
      promptMessage: 'Tactical Swap: Click an adjacent friendly unit to swap positions.'
    };
  }

  // 3. Nexus Displacement (Nexus Sorcerer)
  // Stage 1: Friendly unit in range 1-3
  // Stage 2: Enemy unit in range 1-3
  if (abilityId === 'nexus_displacement') {
    const inRange = getHexesInRange(casterHex, 1, abilityMaxRange + bonusRange);
    if (stage === 1) {
      const validHexes = inRange.filter((hex) => {
        const u = unitsOnBoard[hex];
        return u && u.owner === activePlayer && hex !== casterHex;
      });
      return {
        validHexes,
        promptMessage: `Nexus Displacement (Stage 1/2): Click a friendly unit in range 1-${abilityMaxRange + bonusRange} to swap.`
      };
    } else {
      const validHexes = inRange.filter((hex) => {
        const u = unitsOnBoard[hex];
        return u && u.owner !== activePlayer;
      });
      const firstUnitName = unitsOnBoard[targets[0]]?.card.name || 'friendly unit';
      return {
        validHexes,
        promptMessage: `Nexus Displacement (Stage 2/2): Click an enemy unit in range 1-${abilityMaxRange + bonusRange} to swap with ${firstUnitName}.`
      };
    }
  }

  // 4. Grappling Hook (Corsair Saboteur)
  // Stage 1: Target unit in range 1-3
  // Stage 2: Tiebreak selection if multiple closest empty tiles exist
  if (abilityId === 'grappling_hook') {
    if (stage === 1) {
      const inRange = getHexesInRange(casterHex, 1, abilityMaxRange + bonusRange);
      const validHexes = inRange.filter((hex) => unitsOnBoard[hex] && hex !== casterHex);
      return {
        validHexes,
        promptMessage: `Grappling Hook (Stage 1): Click a target unit in range 1-${abilityMaxRange + bonusRange}.`
      };
    } else {
      const tiebreakHexes = metadata?.tiebreakEmptyHexes || [];
      const movingCaster = metadata?.movingCaster;
      return {
        validHexes: tiebreakHexes,
        promptMessage: movingCaster
          ? 'Grappling Hook (Stage 2): Target cannot be moved! Choose which closest empty tile surrounding target to move Corsair Saboteur onto.'
          : 'Grappling Hook (Stage 2): Multiple closest empty tiles available. Choose which tile to pull the target onto.',
        isTileTarget: true
      };
    }
  }

  // 5. Spirit Away (Great Heron Roc)
  // Stage 1: Choose adjacent unit in range 1 to carry, or click an empty tile in range 1-3 to fly alone
  // Stage 2: Click empty tile in range 1-3 to move this unit to (if carrying a unit)
  // Stage 3: Click an empty tile surrounding this unit's new position to place the carried unit
  if (isCarryAbility(ability)) {
    if (stage === 1) {
      const surrUnits = getSurroundingHexes(casterHex).filter(
        (h) => unitsOnBoard[h] && h !== casterHex
      );
      const emptyInRange = getHexesInRange(casterHex, 1, abilityMaxRange + bonusRange).filter((h) => !unitsOnBoard[h]);
      return {
        validHexes: [...surrUnits, ...emptyInRange],
        promptMessage: `${ability.name} (Stage 1): Click an adjacent unit to carry, or click an empty tile in range 1-${abilityMaxRange + bonusRange} to go alone.`
      };
    } else if (stage === 2) {
      const emptyInRange = getHexesInRange(casterHex, 1, abilityMaxRange + bonusRange).filter((h) => !unitsOnBoard[h]);
      const carriedName = metadata?.carriedUnitHex
        ? unitsOnBoard[metadata.carriedUnitHex]?.card.name || 'carried unit'
        : 'carried unit';
      return {
        validHexes: emptyInRange,
        promptMessage: `${ability.name} (Stage 2): Click an empty tile in range 1-${abilityMaxRange + bonusRange} to go to with ${carriedName}.`,
        isTileTarget: true
      };
    } else {
      const destinationHex = targets[1];
      // (the tile this unit left counts as empty: one that moves only at the end, e.g. Charged Delivery, is still on it)
      const surrEmpty = getSurroundingHexes(destinationHex).filter((h) => !unitsOnBoard[h] || h === casterHex);
      const carriedName = metadata?.carriedUnitHex
        ? unitsOnBoard[metadata.carriedUnitHex]?.card.name || 'carried unit'
        : 'carried unit';
      return {
        validHexes: surrEmpty,
        promptMessage: `${ability.name} (Stage 3): Click an empty tile surrounding this unit to place ${carriedName}, or leave it where it is.`,
        isTileTarget: true,
        // ("you may place it")
        isOptional: true,
        finishButtonLabel: 'Leave it there'
      };
    }
  }

  // 8. Umbral Flail (Shadowguard)
  // Deals 6 damage (Stage 1). If tile behind target is empty, move there (Stage 2)
  if (abilityId === 'umbral_flail') {
    if (stage === 1) {
      const inRange = getHexesInRange(casterHex, 1, abilityMaxRange + bonusRange);
      const enemyHexes = inRange.filter((hex) => {
        const u = unitsOnBoard[hex];
        return u && (u.owner !== activePlayer || (hasFeedingFrenzy(unitsOnBoard[casterHex]) && hex !== casterHex));
      });
      return {
        validHexes: enemyHexes,
        promptMessage: `Umbral Flail (Stage 1/2): Click a target in range 1-${abilityMaxRange + bonusRange} (deals ${abilityDamage} damage).`
      };
    } else {
      const behindHex = metadata?.flailTileBehind;
      return {
        validHexes: behindHex ? [behindHex] : [],
        promptMessage: behindHex
          ? `Umbral Flail (Stage 2/2): Click tile ${behindHex} behind target to move Shadowguard there, or click 'Stay Here'.`
          : 'Umbral Flail: Tile behind target is blocked or off board.',
        isOptional: true,
        finishButtonLabel: 'Stay Here',
        isTileTarget: true
      };
    }
  }

  // 9. Boarding Hook (Dreadnought Privateer)
  // Stage 1: Target unit in range 1-3
  // Stage 2: Tiebreak selection if multiple closest empty tiles surrounding Dreadnought Privateer
  if (abilityId === 'boarding_hook') {
    if (stage === 1) {
      const inRange = getHexesInRange(casterHex, 1, abilityMaxRange + bonusRange);
      const validHexes = inRange.filter((hex) => unitsOnBoard[hex] && hex !== casterHex);
      return {
        validHexes,
        promptMessage: `Boarding Hook (Stage 1): Click a target unit in range 1-${abilityMaxRange + bonusRange}.`
      };
    } else {
      const tiebreakHexes = metadata?.tiebreakEmptyHexes || [];
      return {
        validHexes: tiebreakHexes,
        promptMessage: 'Boarding Hook (Stage 2): Multiple closest empty tiles available. Choose which tile to pull target onto.',
        isTileTarget: true
      };
    }
  }

  // 10. Buddy Tag (Sparring Partners)
  // Switches positions with a surrounding friendly unit (range 1)
  if (abilityId === 'buddy_tag') {
    const validTiles = bonusRange > 0 ? getHexesInRange(casterHex, 1, 1 + bonusRange) : getSurroundingHexes(casterHex);
    const validHexes = validTiles.filter((hex) => {
      const u = unitsOnBoard[hex];
      return u && u.owner === activePlayer && hex !== casterHex;
    });
    return {
      validHexes,
      promptMessage: 'Buddy Tag: Click an adjacent friendly unit to switch positions.'
    };
  }

  // 11. Coin Plink (The Cyclotron)
  // Deals 1 damage, hits 3 times. If kill, Stage 2 triggers for another enemy in range 1-4 for 0 AP
  if (abilityId === 'coin_plink') {
    const inRange = getHexesInRange(casterHex, 1, abilityMaxRange + bonusRange);
    const enemyHexes = inRange.filter((hex) => {
      const u = unitsOnBoard[hex];
      return u && (u.owner !== activePlayer || (hasFeedingFrenzy(unitsOnBoard[casterHex]) && hex !== casterHex));
    });

    if (stage === 1) {
        return {
          validHexes: enemyHexes,
          promptMessage: `Coin Plink (Stage 1): Click a target in range 1-${abilityMaxRange + bonusRange} (deals ${abilityDamage} damage, ${abilityHits} hits). If it kills, chains to another target!`
        };
      } else {
        return {
          validHexes: enemyHexes,
          promptMessage: `Coin Plink (Kill Chain ${metadata?.killCount || 1}!): Click another target in range 1-${abilityMaxRange + bonusRange} to repeat Coin Plink for free (0 AP), or finish.`,
          isOptional: true,
          finishButtonLabel: 'Finish Coin Plink'
        };
      }
    }

    // 12. Jab and Backstep (Crossbow Fighter)
    // Stage 1: Attack enemy in range 1 (deals 5 damage)
    // Stage 2: Move 1 tile for free after attacking
    if (abilityId === 'jab_and_backstep') {
      if (stage === 1) {
        const maxR = (isFlowingStanceActive(casterUnit) ? 2 : 1) + bonusRange;
        const inRange = getHexesInRange(casterHex, 1, maxR);
        const surrEnemies = inRange.filter((hex) => {
          const u = unitsOnBoard[hex];
          return u && (u.owner !== activePlayer || (hasFeedingFrenzy(unitsOnBoard[casterHex]) && hex !== casterHex));
        });
        return {
          validHexes: surrEnemies,
          promptMessage: `Jab and Backstep (Stage 1/2): Click a target in range 1-${maxR} to deal ${abilityDamage} damage.`
        };
      } else {
        const backstepHexes =
          metadata?.tiebreakEmptyHexes && metadata.tiebreakEmptyHexes.length > 0
            ? metadata.tiebreakEmptyHexes
            : getSurroundingHexes(casterHex).filter((h) => !unitsOnBoard[h]);
        return {
          validHexes: backstepHexes,
          promptMessage: 'Jab and Backstep (Stage 2/2): Click an empty surrounding tile to move 1 tile for free, or click \'Stay Here\'.',
          isOptional: true,
          finishButtonLabel: 'Stay Here',
          isTileTarget: true
        };
      }
    }

    // 13. Deft Swipe (Cutthroat Assassin)
    // Stage 1: Attack enemy in range 1 (deals 6 damage).
    // Stage 2: If from behind, move 1 tile for free after attacking.
    if (abilityId === 'deft_swipe') {
      if (stage === 1) {
        const maxR = (isFlowingStanceActive(casterUnit) ? 2 : 1) + bonusRange;
        const inRange = getHexesInRange(casterHex, 1, maxR);
        const surrEnemies = inRange.filter((hex) => {
          const u = unitsOnBoard[hex];
          return u && (u.owner !== activePlayer || (hasFeedingFrenzy(unitsOnBoard[casterHex]) && hex !== casterHex));
        });
        return {
          validHexes: surrEnemies,
          promptMessage: `Deft Swipe (Stage 1/2): Click a target in range 1-${maxR} to deal ${abilityDamage} damage (if from behind, grants a free 1-tile move afterward).`
        };
      } else {
        const backstepHexes =
          metadata?.tiebreakEmptyHexes && metadata.tiebreakEmptyHexes.length > 0
            ? metadata.tiebreakEmptyHexes
            : getSurroundingHexes(casterHex).filter((h) => !unitsOnBoard[h]);
        return {
          validHexes: backstepHexes,
          promptMessage: 'Deft Swipe (Stage 2/2): Attack made from behind! Click an empty surrounding tile to move 1 tile for free, or click \'Stay Here\'.',
          isOptional: true,
          finishButtonLabel: 'Stay Here',
          isTileTarget: true
        };
      }
    }

    // 14. Lead the Charge (Halberd Fighter)
    // Stage 1: Charge up to 2 tiles ignoring units (final tile unoccupied), moving through enemies deals 5 dmg. Or attack from here.
    // Stage 2: Attack enemy in range 1 (deals 5 damage).
    if (abilityId === 'lead_the_charge') {
      if (stage === 1) {
        let validHexes: string[] = [];
        if (targets.length === 0) {
          const surr = getSurroundingHexes(casterHex);
          const emptyDist2 = getHexesInRange(casterHex, 2, 2).filter((h) => !unitsOnBoard[h]);
          validHexes = [...surr, ...emptyDist2];
        } else if (targets.length === 1) {
          const step1 = targets[0];
          const nextSteps = getSurroundingHexes(step1).filter((h) => h !== casterHex && !unitsOnBoard[h]);
          validHexes = [step1, ...nextSteps];
        } else {
          // (its 2 tiles: clicking the first takes the path back to it, the last one removed)
          validHexes = [...targets];
        }

        return {
          validHexes,
          promptMessage:
            targets.length === 0
              ? `Lead the Charge (Stage 1/2): Click a tile to charge up to ${moveMax} tiles (ignoring units), or click 'Attack from Here'.`
              : `Lead the Charge (Stage 1/2): Path: ${targets.join(' → ')}. Click the next empty tile, click a tile of the path to take it back there, or confirm.`,
          isOptional: true,
          finishButtonLabel: targets.length === 0 ? 'Attack from Here' : `Confirm Charge (${targets.length}) & Attack`,
          isTileTarget: true
        };
      } else {
        const currentHex = casterHex;
        const inRange = bonusRange > 0 ? getHexesInRange(currentHex, 1, 1 + bonusRange) : getSurroundingHexes(currentHex);
        const surrEnemies = inRange.filter((hex) => {
          const u = unitsOnBoard[hex];
          return u && hex !== currentHex && (u.owner !== activePlayer || hasFeedingFrenzy(unitsOnBoard[currentHex]));
        });
        return {
          validHexes: surrEnemies,
          promptMessage: `Lead the Charge (Stage 2/2): Click an adjacent target in range 1-${1 + bonusRange} to deal ${abilityDamage} damage.`
        };
      }
    }

    // Swooping Pounce (Corrosive Wyvern)
    // Stage 1: Target unit in range 1-2 (enemy or friendly)
    // Stage 2: Pick an empty tile surrounding the target to place the unit using it
    if (abilityId === 'swooping_pounce') {
      if (stage === 1) {
        const inRange = getHexesInRange(casterHex, 1, abilityMaxRange + bonusRange);
        const validUnits = inRange.filter((hex) => {
          const u = unitsOnBoard[hex];
          return u && hex !== casterHex;
        });
        return {
          validHexes: validUnits,
          promptMessage: `Swooping Pounce (Stage 1/2): Click a target unit in range 1-${abilityMaxRange + bonusRange}.`
        };
      } else {
        const targetHex = targets[0];
        const targetUnit = unitsOnBoard[targetHex];
        const targetName = targetUnit?.card.name || 'target';
        const surrEmpty = getSurroundingHexes(targetHex).filter((h) => !unitsOnBoard[h] || h === casterHex);
        return {
          validHexes: surrEmpty,
          promptMessage: `Swooping Pounce (Stage 2/2): Click an empty tile surrounding ${targetName} to place ${casterUnit?.card.name || 'Corrosive Wyvern'} on that tile.`,
          isTileTarget: true
        };
      }
    }

    // Vaulting Strike (Skirmish Captain): "Deals 6 damage. Then, you may place this unit on an empty tile surrounding
    // the target (if there is one)."
    // Stage 1: an enemy in melee range (range 1, or 2 with Flowing Stance)
    // Stage 2 (optional): an empty tile surrounding the target to land on
    if (abilityId === 'vaulting_strike') {
      if (stage === 1) {
        const maxR = (isFlowingStanceActive(casterUnit) ? 2 : 1) + bonusRange;
        const inRange = getHexesInRange(casterHex, 1, maxR);
        const validUnits = inRange.filter((hex) => {
          const u = unitsOnBoard[hex];
          return u && hex !== casterHex && (u.owner !== activePlayer || hasFeedingFrenzy(casterUnit));
        });
        return {
          validHexes: validUnits,
          promptMessage: `Vaulting Strike (Stage 1/2): Click an enemy in range 1-${maxR} (deals ${abilityDamage} damage).`
        };
      } else {
        const tiles = metadata?.vaultTiles || [];
        return {
          validHexes: tiles,
          promptMessage: `Vaulting Strike (Stage 2/2): Click an empty tile surrounding the target to place ${casterUnit?.card.name || 'Skirmish Captain'} there, or click 'Stay Here'.`,
          isOptional: true,
          finishButtonLabel: 'Stay Here',
          isTileTarget: true
        };
      }
    }

    // Sidestepping Crush (Carapace Crusher)
    // Stage 1: Move 1 tile in a direction not yet moved this turn, then gain 2 armour
    // Stage 2: Deal 8 damage to a surrounding enemy unit
    if (abilityId === 'sidestepping_crush') {
      if (stage === 1) {
        const movedDirs = casterUnit?.movedDirectionsThisTurn || [];
        const surrHexes = getSurroundingHexes(casterHex);
        const validTiles = surrHexes.filter((hex) => {
          if (unitsOnBoard[hex]) return false;
          const dir = getHexMovementDirection(casterHex, hex);
          if (dir === null) return false;
          return !movedDirs.includes(dir);
        });
        return {
          validHexes: validTiles,
          promptMessage:
            validTiles.length === 0
              ? 'Sidestepping Crush: No legal empty tiles in a direction not yet moved this turn.'
              : `Sidestepping Crush (Stage 1/2): Click an empty adjacent tile in an unused direction to move 1 tile and gain ${armourEffOf('self')?.amount ?? 0} armour.`,
          isTileTarget: true
        };
      } else {
        const currentHex = casterHex;
        const surrEnemies = getSurroundingHexes(currentHex).filter((hex) => {
          const u = unitsOnBoard[hex];
          return u && (u.owner !== activePlayer || (hasFeedingFrenzy(unitsOnBoard[currentHex]) && hex !== currentHex));
        });
        return {
          validHexes: surrEnemies,
          promptMessage: `Sidestepping Crush (Stage 2/2): Click a surrounding enemy unit to deal ${abilityDamage} damage.`
        };
      }
    }

  return {
    validHexes: [],
    promptMessage: 'Multi-stage targeting active.'
  };
}
