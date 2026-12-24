import { CardAbility } from '../types/card';
import { BattlefieldUnit, PlayerId } from '../types/game';
import { CUBE_DIRECTIONS, cubeToOffset, getAllStraightLinesFromHex, getHexesInRange, getStraightLeapDistance, getSurroundingHexes, getTileBehindFor, isAbilityTargetingAnyTile, isAbilityTargetingEmptyTile, isAttackFromBehind, isStraightLineAbility, isTileScorched, offsetToCube, parseHexId, toHexId } from './hexGridMath';
import { getChargeFlightSpec, isChargeFlightAbility } from './chargeFlightAbility';
import { getPathSpec } from './paths';
import { getUnitBonusRange } from './rangeModifiers';
import { getAbilityRangePassiveBonus, getEffectiveAbilityRange, isStatedMeleeAbility } from './flowingStance';
import { getLastMoveDirection } from './moveDirection';
import { getUnitPassives, hasFeedingFrenzy, isImmuneToReactEffects } from './unitPassives';
import { isPlaceBehindTargetAbility, isUntargetableBy } from './turnRestrictions';
import { getAbilitySelfDamage } from './attackLogic';
import { isAreaAttack } from './areaAttacks';
import { hasAttackedUnitThisTurn } from './turnLimits';

/**
 * What an ability can be aimed at. Used for the player's targeting, and by the computer to look ahead: it asks about boards that
 * haven't happened yet (see game/cpuBrain).
 */
export interface TargetBoard {
  units: Record<string, BattlefieldUnit>;
  player: PlayerId; // whose turn it is
  scorchedTiles: Parameters<typeof isTileScorched>[2];
  turnNumber: number;
  tilesPicked?: string[]; // tiles already chosen for the ability's tokens (e.g. Trickery of Light's first tile)
}

export const getRollLandingHexes = (overHex: string, fromHex: string, board: Record<string, BattlefieldUnit>): string[] =>
  getSurroundingHexes(overHex).filter((h) => !board[h] || h === fromHex);

export const getTargetTokenId = (ability: CardAbility): string => String((ability as any).targetToken || 'obstructing_wall');

export const getRangeHexes = (ability: CardAbility, sourceHex: string, attackerUnit: BattlefieldUnit | null, { units, turnNumber }: TargetBoard): string[] => {
  // No range, but tiles around chosen units (e.g. Light-Speed Relocation: "an empty tile surrounding a friendly unit, or
  // an empty tile surrounding an enemy unit that this unit has damaged this turn"): { targetTiles: { surrounding:
  // ['friendlyUnits' (other than this one), 'enemyUnitsDamagedBySelfThisTurn'] } }
  const around: string[] | undefined = (ability as any).targetTiles?.surrounding;
  if (Array.isArray(around) && attackerUnit) {
    const damaged = new Set(attackerUnit.damagedEnemyIdsThisTurn || []);
    const tiles = new Set<string>();
    Object.entries(units).forEach(([h, u]) => {
      if (u.instanceId === attackerUnit.instanceId) return;
      const friendly = u.owner === attackerUnit.owner;
      const qualifies =
        (around.includes('friendlyUnits') && friendly) ||
        (around.includes('enemyUnitsDamagedBySelfThisTurn') && u.owner !== attackerUnit.owner && damaged.has(u.instanceId));
      if (qualifies) getSurroundingHexes(h).forEach((t) => tiles.add(t));
    });
    tiles.delete(sourceHex);
    return [...tiles];
  }
  // Reckless Leap: the tile exactly N away in each straight line direction ("Move this unit 2 tiles")
  const leapRangeTiles = getStraightLeapDistance(ability);
  if (leapRangeTiles !== null) {
    return getAllStraightLinesFromHex(sourceHex)
      .filter((line) => line.length >= leapRangeTiles)
      .map((line) => line[leapRangeTiles - 1]);
  }

  // Straight-line abilities show range indicators in the 6 straight lines of hexes in each direction
  if (isStraightLineAbility(ability)) {
    const lineMax = Array.isArray(ability.range) && ability.range.length > 1 ? ability.range[1] : undefined;
    return getAllStraightLinesFromHex(sourceHex).map((line) => (lineMax ? line.slice(0, lineMax) : line)).flat();
  }

  if (isChargeFlightAbility(ability)) {
    const spec = getChargeFlightSpec(ability);
    const maxL = Math.max(...spec.possiblePathLengths);
    return getHexesInRange(sourceHex, 1, maxL);
  }

  const pathSpec = getPathSpec(ability);
  if (pathSpec) {
    // (a path that must come back round, e.g. Complete Circuit: how far out it can go and still deal damage)
    return getHexesInRange(sourceHex, 1, pathSpec.loop ? 5 : pathSpec.maxLength);
  }

  const bonusRange = getUnitBonusRange(attackerUnit);

  if (
    (!ability.effects?.some((e) => e.type === 'damage') &&
      // (not one that targets a unit in range, then places it around this unit, e.g. Drag and Drop)
      ability.target !== 'friendlyUnit' &&
      ability.target !== 'anyUnit' &&
      ability.effects?.some((e) => e.tile === 'chosenEmptySurrounding' || e.tile === 'chosenEmptySurroundingSelf'))
  ) {
    if (bonusRange > 0) {
      return getHexesInRange(sourceHex, 1, 1 + bonusRange);
    }
    return getSurroundingHexes(sourceHex);
  }

  const { minRange, maxRange } = getEffectiveAbilityRange(ability, attackerUnit);
  const inRange = getHexesInRange(sourceHex, minRange, maxRange);
  // "Move this unit 1 tile in the same row", over a unit there if need be (e.g. Woolen Roll): the tiles beside it in its
  // row, not one with a unit and no empty tile around it to land on
  if (ability.effects?.some((e: any) => e.type === 'move' && e.sameRow)) {
    return inRange.filter(
      (h) => h.slice(1) === sourceHex.slice(1) && (!units[h] || getRollLandingHexes(h, sourceHex, units).length > 0)
    );
  }
  // "If this unit has moved this turn, its melee attacks have an additional 1 range against targets in the direction
  // moved and the 2 other directions on either side of it" (e.g. Nine Eyes): { type: 'modifyRange', appliesTo:
  // 'meleeAttacks', amount, if: 'self.movedThisTurn', directions: 'lastMovedAndEitherSide' }. Read as the straight
  // lines in those 3 directions.
  // (the way it entered the tile it's on, by any move this turn: see getLastMoveDirection)
  const lastMoved = getLastMoveDirection(attackerUnit, sourceHex, turnNumber);
  if (attackerUnit?.movedThisTurn && lastMoved !== null && isStatedMeleeAbility(ability)) {
    const lastDir = lastMoved;
    getUnitPassives(attackerUnit).forEach((p) =>
      (p.effects || []).forEach((e: any) => {
        if (e.type !== 'modifyRange' || e.appliesTo !== 'meleeAttacks' || e.directions !== 'lastMovedAndEitherSide') return;
        const extra = typeof e.amount === 'number' ? e.amount : 1;
        const src = parseHexId(sourceHex);
        if (!src) return;
        const c = offsetToCube(src.col, src.rowIdx);
        [lastDir - 1, lastDir, lastDir + 1].forEach((d) => {
          const v = CUBE_DIRECTIONS[(d + 6) % 6];
          for (let k = maxRange + 1; k <= maxRange + extra; k++) {
            const o = cubeToOffset(c.q + v.dq * k, c.r + v.dr * k);
            if (o.col < 0 || o.col > 7 || o.rowNum < 1 || o.rowNum > 6) break;
            const h = toHexId(o.col, o.rowNum);
            if (!inRange.includes(h)) inRange.push(h);
          }
        });
      })
    );
  }
  // "This unit's ranged attacks can always target a unit it has damaged this turn, regardless of range" (e.g. Mark of
  // Predation): { type: 'ignoreRange', for: 'rangedAttacks', target: 'unitsDamagedBySelfThisTurn' }. A ranged attack is
  // a damaging ability with a range that isn't melee (so "Range 1" counts, e.g. Nemesis Whirlwind).
  if (
    attackerUnit &&
    !isStatedMeleeAbility(ability) &&
    Array.isArray(ability.range) &&
    ability.range.length > 0 &&
    ability.effects?.some((e: any) => e.type === 'damage' && e.target !== 'self') &&
    getUnitPassives(attackerUnit).some((p) =>
      (p.effects || []).some((e: any) => e.type === 'ignoreRange' && e.for === 'rangedAttacks' && e.target === 'unitsDamagedBySelfThisTurn')
    )
  ) {
    const damaged = new Set(attackerUnit.damagedIdsThisTurn || []);
    Object.entries(units).forEach(([h, u]) => {
      if (damaged.has(u.instanceId) && h !== sourceHex && !inRange.includes(h)) inRange.push(h);
    });
  }
  return inRange;
};

export const getTargetHexes = (
  activeAbility: CardAbility,
  sourceHex: string,
  attackerUnit: BattlefieldUnit | null,
  abilityRangeHexes: string[],
  { units, player, scorchedTiles, tilesPicked = [] }: TargetBoard
): string[] => {
  const canTargetFriendly = hasFeedingFrenzy(attackerUnit);

  const allowEmpty =
    Boolean((activeAbility as any).allowEmptyTileTarget);

  const isReactEffect =
    activeAbility.tags?.includes('react') ||
    Boolean((activeAbility as any).isReactEffect);

  // Reckless Leap: the tile exactly N away in each straight line direction, when it's empty (it leaps over what's
  // between)
  const leapTiles = getStraightLeapDistance(activeAbility);
  if (leapTiles !== null) {
    return getAllStraightLinesFromHex(sourceHex)
      .filter((line) => line.length >= leapTiles)
      .map((line) => line[leapTiles - 1])
      .filter((hexId) => !units[hexId]);
  }

  // 1. Straight-line abilities: First unit on each of the 6 lines (or empty hexes if allowEmpty)
  if (isStraightLineAbility(activeAbility)) {
    // A range on a straight-line ability caps how far each line reaches (e.g. Belch Flames: first unit within 3)
    // (plus range from passives, e.g. Root Conduction). A minimum range (e.g. Barbed Tether: 2-3) means a first unit
    // closer than that blocks the line.
    const lineMax =
      Array.isArray(activeAbility.range) && activeAbility.range.length > 1
        ? activeAbility.range[1] + getAbilityRangePassiveBonus(attackerUnit)
        : undefined;
    const lineMin = Array.isArray(activeAbility.range) && activeAbility.range.length > 1 ? activeAbility.range[0] : 1;
    const lines = getAllStraightLinesFromHex(sourceHex).map((line) => (lineMax ? line.slice(0, lineMax) : line));
    const enemyTargets: string[] = [];
    // One that hits every unit in the line (e.g. Quartz Ray) isn't stopped by an ally: any line with an enemy in it
    // can be fired along, by clicking any unit in it (the allies in the way are hit too)
    if (activeAbility.effects?.some((e) => e.type === 'damage' && (e as any).area === 'allUnitsInLine')) {
      lines.forEach((line) => {
        const reach: string[] = [];
        for (const [lineIdx, hexId] of line.entries()) {
          const u = units[hexId];
          if (!u || lineIdx + 1 < lineMin) continue;
          if (isReactEffect && isImmuneToReactEffects(u)) break;
          reach.push(hexId);
        }
        if (reach.some((h) => units[h].owner !== player)) enemyTargets.push(...reach);
      });
      return enemyTargets;
    }
    lines.forEach((line) => {
      for (const [lineIdx, hexId] of line.entries()) {
        const u = units[hexId];
        if (u) {
          if (isReactEffect && isImmuneToReactEffects(u)) {
            break;
          }
          if (lineIdx + 1 < lineMin) break;
          if (u.owner !== player || (canTargetFriendly && hexId !== sourceHex)) {
            enemyTargets.push(hexId);
          }
          break;
        } else if (allowEmpty) {
          enemyTargets.push(hexId);
        }
      }
    });
    return enemyTargets;
  }

  // 2. Abilities targeting an empty tile (e.g. Stone Wall, Build Structure, Pitch Camp, Shade Step, Vanish)
  if (isAbilityTargetingEmptyTile(activeAbility)) {
    // (not one already chosen for a token, e.g. Trickery of Light's first tile)
    return abilityRangeHexes.filter(
      (hexId) =>
        !units[hexId] &&
        !tilesPicked.includes(hexId) &&
        // "empty scorched tile target" (e.g. Fiery Emergence)
        (!(activeAbility as any).tileMustBeScorched || isTileScorched(hexId, units, scorchedTiles))
    );
  }

  // 3. Abilities targeting one kind of token (e.g. Reinforce Structure: Obstructing Wall; see getTargetTokenId)
  if (activeAbility.target === 'obstructingWall') {
    return abilityRangeHexes.filter((hexId) => {
      const u = units[hexId];
      // (an Obstructing Wall token only, not any wall: e.g. not an Illusory Wall)
      return u && u.card.id === getTargetTokenId(activeAbility);
    });
  }

  // "Place this unit on the tile behind the target" (e.g. Shadow Emergence): any other unit with an empty tile behind
  // it (from its opponent's perspective)
  if (isPlaceBehindTargetAbility(activeAbility)) {
    return abilityRangeHexes.filter((hexId) => {
      const u = units[hexId];
      if (!u || hexId === sourceHex) return false;
      // "Targets empty tile behind an enemy unit", behind as the player using it sees it
      if (u.owner === player) return false;
      const behind = getTileBehindFor(hexId, player);
      return Boolean(behind && !units[behind]);
    });
  }

  // Friendly Unit targeting (e.g. Broaden Search, Soothing Sap)
  if (activeAbility.target === 'friendlyUnit') {
    return abilityRangeHexes.filter((hexId) => {
      const u = units[hexId];
      return u && u.owner === player && hexId !== sourceHex;
    });
  }
  // Friendly or enemy unit targeting (e.g. Tree's Bounty: damages an enemy, heals a friendly)
  if (activeAbility.target === 'anyUnit' && !activeAbility.isMultiStage) {
    return abilityRangeHexes.filter((hexId) => Boolean(units[hexId]) && hexId !== sourceHex);
  }

  // 4. Abilities targeting ANY tile (e.g. Exploding Fireball, Powder Charge, Rain of Arrows, Acidic Bile, Starburst, Human Cannonball)
  if (isAbilityTargetingAnyTile(activeAbility)) {
    return abilityRangeHexes;
  }

  // 5. Standard unit attack abilities: Enemy units within ability range (plus friendly units if Feeding Frenzy)
  // If ability only targets self (e.g. self-damage like Profane Insight), valid target is self
  if (
    getAbilitySelfDamage(activeAbility) > 0 &&
    // (not one that also damages its target, e.g. Glue Gun, Firecracker)
    !activeAbility.effects?.some((e: any) => e.type === 'damage' && e.target !== 'self' && e.target !== 'caster') &&
    !activeAbility.tags?.includes('melee') &&
    !activeAbility.tags?.includes('ranged') &&
    !isAreaAttack(activeAbility)
  ) {
    return [sourceHex];
  }

  const hexesWithTargets: string[] = [];
  abilityRangeHexes.forEach((hexId) => {
    const unit = units[hexId];
    if (unit) {
      if (isReactEffect && isImmuneToReactEffects(unit)) {
        return;
      }
      if (unit.owner !== player) {
        hexesWithTargets.push(hexId);
      } else if (canTargetFriendly && hexId !== sourceHex) {
        hexesWithTargets.push(hexId);
      }
    } else if (allowEmpty) {
      hexesWithTargets.push(hexId);
    }
  });
  return hexesWithTargets;
};

export const filterTargetable = (
  ability: CardAbility | null,
  hexes: string[],
  attacker: BattlefieldUnit | null,
  attackerHex: string | null,
  inMultiStage: boolean,
  { units, player }: TargetBoard
): string[] =>
  hexes.filter((h) => {
    if (isUntargetableBy(units[h], player)) return false;
    // "Basic unit target" (e.g. Engulf in Winds)
    if (!inMultiStage && (ability as any)?.targetMustBeBasic) {
      const card = units[h]?.card;
      if (!card || !(card.basic === true || card.reinforce?.mode === 'basic')) return false;
    }
    // "Use only against targets that this unit has already attacked this turn" (e.g. Chew Up)
    if (!inMultiStage && ability?.requires === 'target.attackedBySelfThisTurn') {
      return Boolean(units[h] && hasAttackedUnitThisTurn(attacker, units[h].instanceId));
    }
    // "Use this ability only against a target that this unit has dealt damage to this turn" (e.g. Deep Freeze)
    if (!inMultiStage && ability?.requires === 'target.damagedBySelfThisTurn') {
      return Boolean(units[h] && (attacker?.damagedIdsThisTurn || []).includes(units[h].instanceId));
    }
    // "Use only if this attack is (not) made from the tile behind the target" (e.g. Gleeful Execution, Carve a Smile)
    if (!inMultiStage && attacker && attackerHex && units[h] && (ability?.requires === 'selfOnTileBehindTarget' || ability?.requires === '!selfOnTileBehindTarget')) {
      const behind = isAttackFromBehind(attackerHex, h, units[h].owner, ability);
      return ability.requires === 'selfOnTileBehindTarget' ? behind : !behind;
    }
    // "A unit surrounding a Toadstool" (e.g. Spray of Spores): next to one of your tokens of that kind
    const tokenReq = !inMultiStage && ability?.requires?.match(/^target\.surroundingFriendlyToken:(.+)$/);
    if (tokenReq) {
      return getSurroundingHexes(h).some(
        (s) => units[s] && units[s].owner === player && units[s].card.id === tokenReq[1]
      );
    }
    return true;
  });
