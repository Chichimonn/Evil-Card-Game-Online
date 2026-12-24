import { CardAbility, CardItem } from '../types/card';
import { BattlefieldUnit, PlayerId } from '../types/game';
import {
  getAllStraightLinesFromHex,
  getHexDistance,
  getHexesInRange,
  getHexMovementDirection,
  getKnockbackDestination,
  getSurroundingHexes,
  getTileBehindFor,
  isAbilityTargetingAnyTile,
  isStraightLineAbility,
  isTargetedAbility,
  isTileScorched
} from '../utils/hexGridMath';
import {
  ChargeFlightSpec,
  getChargeFlightSpec,
  getNextChargeFlightHexes,
  isChargeFlightAbility,
  validateChargeFlightPath
} from '../utils/chargeFlightAbility';
import {
  extendPath,
  getChargeLineChoices,
  getChargeLineMove,
  getNextPathHexes,
  getPathSpec,
  getSelfStraightLineMove,
  validatePath
} from '../utils/paths';
import {
  buildProviderExecutable,
  expandVariableCostAbilities,
  getAbilityApCost,
  getApSpent,
  getQualifyingPromotedAbilities,
  isPromotedAbilityProvider,
  isTargetAbilityBorrower,
  providerCards,
  withCurrentCost
} from '../utils/promotedAbilities';
import {
  getAllyAttackChoices,
  getGrantedAllyAttack,
  getMultiStageTargetInfo,
  getMultiTargetSpec,
  getPerHitAdjustment,
  isCarryAbility,
  isMultiStageAbility
} from '../utils/multiStageAbilities';
import { isAreaAttack, isSelfCentredArea, resolveAreaAttack } from '../utils/areaAttacks';
import { executeSequentialHits, getAbilityHitStructure, getAbilitySelfDamage } from '../utils/attackLogic';
import { TargetBoard, filterTargetable, getRangeHexes, getTargetHexes } from '../utils/abilityTargets';
import { getEffectiveAbilityRange } from '../utils/flowingStance';
import { canUseAbilityThisTurn, getAuraAbilityBlock, recordAbilityUse, refreshUnitForTurn } from '../utils/turnLimits';
import {
  applyAbilityStatuses,
  applySelfTimedPassives,
  applySelfUntargetable,
  canChooseUnitForTurn,
  getUniversalMoveBar,
  getUniversalMoveCost,
  isUnitMovementDisabled,
  isUntargetableBy
} from '../utils/turnRestrictions';
import { applyMoveOrPlaceBuff, applyStraightLineMoveBuff, canOmnipresenceUnitMove, hasMagicalOmnipresence } from '../utils/movementAbilities';
import { withEntryDirection } from '../utils/moveDirection';
import { hasFeedingFrenzy, isImmuneToNonDamageEffects, isImmuneToScorchDamage, resolveArmourUpTo } from '../utils/unitPassives';
import { isImmuneToKnockback } from '../utils/knockbackRules';
import { getStartingApForTurn } from '../utils/noxiousBurst';
import { rotateUnitsAround } from '../utils/triggeredPassives';
import { isTokenLimitReached } from './cpuPlayer';

/**
 * How the computer decides what to do. It tries out everything its unit could do on a copy of the board, a few actions ahead,
 * and picks the line that leaves the best board (see evaluateBoard). The tries use the game's own rules for targets, paths and
 * damage, and read what an ability does from its effects, so a new card needs nothing here. What they leave out (e.g. most
 * passives that trigger later) only makes a try less exact: the game itself carries the action out, one at a time, and the
 * computer thinks again after each.
 */

type Board = Record<string, BattlefieldUnit>;

/** What the computer knows besides the units. */
export interface CpuWorld {
  me: PlayerId;
  scorchedTiles: TargetBoard['scorchedTiles'];
  turnNumber: number;
  lastTurnUnitIds: Record<PlayerId, string | null>;
  tokens: CardItem[];
  hasDeck: boolean; // it draws from a deck of its own, so card effects are worth something to it
  heldBack?: string; // an ability (its id) that mustn't be used yet (see a campaign level's heldBack)
  mustMoveFirst?: boolean; // its unit has to move before it can do anything else
  random: () => number;
}

/**
 * One action: the ability (and, for one that borrows a promoted card's, which), then the tiles to click for it. finish: how
 * many of the clicks come before pressing Finish, for one that's drawn or takes any number of targets.
 */
export type CpuPlan =
  | { kind: 'end' }
  | { kind: 'move'; to: string }
  | { kind: 'ability'; ability: CardAbility; promotedId?: string; clicks: string[]; finish?: number };

interface Sim {
  board: Board;
  hex: string; // where its unit is ('' once it's gone)
  extra: number; // worth of what the board doesn't show (e.g. a card drawn)
  ended: boolean;
}

const other = (p: PlayerId): PlayerId => (p === 'player1' ? 'player2' : 'player1');
const isFighter = (u: BattlefieldUnit) => !u.card.isWall && u.card.type !== 'token';
const healthLeft = (u: BattlefieldUnit) => Math.max(0, u.card.hp - u.damageCounters);
const effectsOf = (a: CardAbility): any[] => (a.effects || []) as any[];
const number = (v: any, fallback = 0): number => (typeof v === 'number' ? v : fallback);

// ---- How dangerous a unit is ----

interface Punch {
  damage: number;
  cost: number;
  reach: number;
  once: boolean;
}

const damageOf = (a: CardAbility): number =>
  effectsOf(a).reduce((sum, e) => {
    if (e.type === 'move') return sum + number(e.damageToUnitsMovedOver ?? e.damageToEnemiesMovedOver ?? e.thenDamageEnemiesSurroundingSelf);
    if (e.type !== 'damage' || e.target === 'self' || e.target === 'attacker' || e.area === 'self') return sum;
    const amount = number(e.amount, typeof e.amount?.perAP === 'number' ? e.amount.perAP * getAbilityApCost(a) : 4);
    const hits = number(e.hits, typeof e.hits?.perAP === 'number' ? e.hits.perAP * getAbilityApCost(a) : 1);
    return sum + amount * hits + number(e.extraHit?.amount);
  }, 0);

const reachOf = (a: CardAbility, unit: BattlefieldUnit): number => {
  if (isChargeFlightAbility(a)) return Math.max(...getChargeFlightSpec(a, unit).possiblePathLengths) + 1;
  const line = getSelfStraightLineMove(a);
  if (line) return line.maxTiles + 1;
  const path = getPathSpec(a);
  if (path) return path.loop ? 1 : path.maxLength;
  if (isSelfCentredArea(a)) return a.target === 'emptyTile' ? getEffectiveAbilityRange(a, unit).maxRange + 1 : 1;
  if (isStraightLineAbility(a) && !(Array.isArray(a.range) && a.range.length > 1)) return 7;
  return getEffectiveAbilityRange(a, unit).maxRange + (effectsOf(a).some((e) => /surrounding.*TargetTile|AndSurrounding/i.test(String(e.area))) ? 1 : 0);
};

let punchCache = new Map<string, Punch[]>();
const punchesOf = (unit: BattlefieldUnit): Punch[] => {
  const key = `${unit.instanceId}:${unit.card.id}:${unit.promotedCards?.length ?? 0}`;
  const known = punchCache.get(key);
  if (known) return known;
  const out: Punch[] = [];
  const add = (a: CardAbility, cost: number, once: boolean) => {
    const damage = damageOf(a);
    if (damage > 0) out.push({ damage, cost: Math.max(1, cost), reach: reachOf(a, unit), once });
  };
  expandVariableCostAbilities([...(unit.card.abilities || []), ...(unit.grantedAbilities || [])]).forEach((a) => {
    const cost = getAbilityApCost(a);
    const once = Boolean(a.limits?.oncePerTurn) || /once (per|each) turn/i.test(a.text || '');
    if (isPromotedAbilityProvider(a)) getQualifyingPromotedAbilities(a, providerCards(a, unit), unit).forEach((q) => add(q.ability, cost, once));
    else add(a, cost, once);
  });
  punchCache.set(key, out);
  return out;
};

/** About how much damage a unit could deal, with this much AP, to one this far away. */
const threat = (unit: BattlefieldUnit, distance: number, ap: number): number => {
  const canMove = !isUnitMovementDisabled(unit);
  return punchesOf(unit).reduce((best, p) => {
    const steps = Math.max(0, distance - p.reach);
    if (steps > 0 && !canMove) return best;
    const uses = Math.floor((ap - steps) / p.cost);
    return uses <= 0 ? best : Math.max(best, p.damage * (p.once ? 1 : uses));
  }, 0);
};

const reach = (unit: BattlefieldUnit): number => Math.max(1, ...punchesOf(unit).map((p) => p.reach));

// ---- How good a board is ----

/** What losing this unit costs its side, besides the health it had left. */
const unitWorth = (u: BattlefieldUnit) => 8 + 5 * u.card.ap;

/**
 * How good this board is for the computer: the health, armour and number of units on each side (a badly hurt enemy is worth
 * finishing), whether its own are close enough to fight, and how much the player could do to them next turn.
 */
export function evaluateBoard(board: Board, world: CpuWorld): number {
  const { me } = world;
  const mine: [string, BattlefieldUnit][] = [];
  const theirs: [string, BattlefieldUnit][] = [];
  let score = 0;
  for (const [hex, u] of Object.entries(board)) {
    const side = u.owner === me ? 1 : -1;
    if (!isFighter(u)) {
      score += side * (1.5 + 2.5 * u.card.ap + 0.05 * healthLeft(u));
      if (u.card.ap > 0 && !u.card.isWall) (side > 0 ? mine : theirs).push([hex, u]);
      continue;
    }
    const health = healthLeft(u);
    if (side > 0) {
      score += 0.9 * (unitWorth(u) + health) + 0.2 * Math.min(u.armour, 10);
      mine.push([hex, u]);
    } else {
      score -= unitWorth(u) + health + 0.6 * Math.min(u.armour, 10);
      score += 4 * (1 - health / Math.max(1, u.card.hp));
      theirs.push([hex, u]);
    }
    if (isTileScorched(hex, board as any, world.scorchedTiles) && !isImmuneToScorchDamage(u)) score -= side * 2;
  }
  if (!theirs.some(([, u]) => isFighter(u))) return score + 1000;
  if (!mine.some(([, u]) => isFighter(u))) return score - 1000;

  // (it loses patience as the match goes on, so that neither side waits for the other forever)
  const eager = 2 + Math.min(4, world.turnNumber / 25);
  for (const [hex, u] of mine) {
    if (u.card.ap <= 0) continue;
    const nearest = Math.min(...theirs.map(([h]) => getHexDistance(hex, h)));
    score -= eager * Math.max(0, nearest - reach(u)) + 0.25 * nearest;
  }

  // (one unit takes each turn, so it's the worst any of them could do that counts)
  let worst = 0;
  let total = 0;
  for (const [from, e] of theirs) {
    if (!canChooseUnitForTurn(e, board, e.owner).allowed) continue;
    const ap = getStartingApForTurn(e, board).startingAp;
    let most = 0;
    for (const [hex, u] of mine) {
      if (!isFighter(u) || isUntargetableBy(u, e.owner)) continue;
      const damage = threat(e, getHexDistance(from, hex), ap) - u.armour - (u.attackWard?.amount ?? 0) - (u.readyStance ? u.readyStance.preventUpTo : 0);
      if (damage <= 0) continue;
      const health = healthLeft(u);
      most = Math.max(most, damage >= health ? health + unitWorth(u) : damage);
    }
    worst = Math.max(worst, most);
    total += most;
  }
  return score - 0.25 * worst - 0.04 * total;
}

// ---- Trying an action out ----

const withUnit = (board: Board, hex: string, change: Partial<BattlefieldUnit>): Board =>
  board[hex] ? { ...board, [hex]: { ...board[hex], ...change } } : board;

const without = (board: Board, hex: string): Board => {
  const { [hex]: _gone, ...rest } = board;
  return rest;
};

const hurt = (board: Board, hex: string, amount: number): Board => {
  const u = board[hex];
  if (!u || amount <= 0) return board;
  return u.damageCounters + amount >= u.card.hp ? without(board, hex) : withUnit(board, hex, { damageCounters: u.damageCounters + amount });
};

/** A unit moved along these tiles (or, placed, straight onto the last of them). */
const relocate = (board: Board, from: string, path: string[], world: CpuWorld, placed = false): Board => {
  const u = board[from];
  const to = path[path.length - 1];
  if (!u || !to || (to !== from && board[to])) return board;
  let moved: BattlefieldUnit = { ...u, hexId: to };
  if (!placed) {
    const dirs: number[] = [];
    path.forEach((h, i) => {
      const dir = getHexMovementDirection(i === 0 ? from : path[i - 1], h);
      if (dir !== null) dirs.push(dir);
    });
    moved = {
      ...moved,
      movedThisTurn: true,
      movesThisTurn: (u.movesThisTurn || 0) + 1,
      tilesMovedThisTurn: (u.tilesMovedThisTurn || 0) + path.length,
      movedDirectionsThisTurn: [...(u.movedDirectionsThisTurn || []), ...dirs]
    };
    moved = applyStraightLineMoveBuff(withEntryDirection(moved, from, path, world.turnNumber)).unit;
  }
  moved = applyMoveOrPlaceBuff(moved).unit;
  const next = { ...without(board, from), [to]: moved };
  if (placed || isImmuneToScorchDamage(u)) return next;
  let burns = 0;
  [from, ...path].forEach((h, i, all) => {
    if (!isTileScorched(h, board as any, world.scorchedTiles)) return;
    burns += (i > 0 ? 1 : 0) + (i < all.length - 1 ? 1 : 0);
  });
  return hurt(next, to, 4 * burns);
};

/** An attack on one unit: its own hits, or (flat) this much damage in one. */
const strike = (board: Board, from: string, target: string, ability: CardAbility, world: CpuWorld, flat?: number, adjust = 0): Board => {
  const attacker = board[from];
  const t = board[target];
  if (!attacker || !t) return board;
  const options = { attacker, target: t, ability, attackerHex: from, targetHex: target, unitsOnBoard: board, scorchedTiles: world.scorchedTiles as any };
  const hits = (flat !== undefined ? [{ hitIndex: 1, damage: flat }] : getAbilityHitStructure(ability, attacker, t, options).hits).map((h) => ({
    ...h,
    damage: Math.max(0, h.damage + adjust)
  }));
  if (hits.length === 0) return board;
  if (t.owner === attacker.owner && hasFeedingFrenzy(attacker)) {
    return withUnit(board, target, { damageCounters: Math.max(0, t.damageCounters - hits.reduce((n, h) => n + h.damage, 0)) });
  }
  if (t.attackWard) {
    let left = t.attackWard.amount;
    hits.forEach((h) => {
      const cut = Math.min(left, h.damage);
      left -= cut;
      h.damage -= cut;
    });
  }
  const result = executeSequentialHits(hits, t.armour, t.damageCounters, t.card.hp, ability.id, options);
  const damaged = result.isDefeated ? without(board, target) : withUnit(board, target, { armour: result.finalArmour, damageCounters: result.finalDamageCounters });
  // (attacking a unit that's ready for it, e.g. Ready Stance, or that throws ranged attacks back)
  const distance = getHexDistance(from, target);
  const back =
    (t.readyStance && (t.readyStance.anyAttack || distance === 1) ? (t.readyStance.returnDamage ?? t.readyStance.preventUpTo) : 0) +
    (t.reflectStance && (t.reflectStance.triggerType !== 'ranged' || distance > 1) ? hits.reduce((n, h) => n + h.damage, 0) : 0);
  return back > 0 && !result.isDefeated ? hurt(damaged, from, back) : damaged;
};

/** Marks the user as having damaged and attacked these units this turn, for what depends on it (e.g. Deep Freeze). */
const noteAttack = (before: Board, after: Board, hex: string, ability: CardAbility, aimedAt?: string): Board => {
  const user = after[hex];
  if (!user) return after;
  const left = new Map(Object.values(after).map((u) => [u.instanceId, u]));
  const damaged = Object.values(before).filter((u) => {
    if (u.instanceId === user.instanceId) return false;
    const now = left.get(u.instanceId);
    return !now || now.damageCounters > u.damageCounters || now.armour < u.armour;
  });
  const target = aimedAt ? before[aimedAt] : undefined;
  if (damaged.length === 0 && !target) return after;
  const add = (list: string[] | undefined, units: BattlefieldUnit[]) => [...new Set([...(list || []), ...units.map((u) => u.instanceId)])];
  const enemies = damaged.filter((u) => u.owner !== user.owner);
  const key = String(ability.baseAbilityId || ability.id);
  return withUnit(after, hex, {
    attacksUsedThisTurn: (user.attacksUsedThisTurn || 0) + 1,
    dealtDamageThisTurn: user.dealtDamageThisTurn || damaged.length > 0,
    damagedIdsThisTurn: add(user.damagedIdsThisTurn, damaged),
    damagedEnemyIdsThisTurn: add(user.damagedEnemyIdsThisTurn, enemies),
    killedEnemyThisTurn: user.killedEnemyThisTurn || enemies.some((u) => !left.has(u.instanceId)),
    ...(target ? { usedOnTargets: { ...(user.usedOnTargets || {}), [key]: [...(user.usedOnTargets?.[key] || []), target.instanceId] } } : {}),
    // (a bonus for its next attack is used up)
    nextAttackBonus: null
  });
};

/** What an action is aimed at, and the clicks that aim it. */
interface Aim {
  clicks: string[];
  finish?: number; // see CpuPlan
  target?: string;
  path?: string[];
  targets?: string[]; // several units or tiles
  strike?: string; // the unit it hits once it has moved
  pick?: string; // the unit it's about, when that's asked for after the click (e.g. Yanking Chain)
  place?: string; // where a carried unit is put down
}

const armourAfter = (u: BattlefieldUnit, e: any): number => {
  const upTo = resolveArmourUpTo(e.upTo, u);
  if (upTo !== null) return u.armour >= upTo && typeof e.otherwiseGain === 'number' ? u.armour + e.otherwiseGain : Math.max(u.armour, upTo);
  return Math.max(u.armour, Math.min(number(e.max ?? e.cap, Infinity), u.armour + number(e.amount)));
};

/** The board after this ability is used this way (its AP already paid for); null when it can't be, or nothing is known of it. */
const useAbility = (start: Sim, ability: CardAbility, aim: Aim, world: CpuWorld): Sim | null => {
  const { me } = world;
  const effects = effectsOf(ability);
  const id = start.board[start.hex]?.instanceId;
  const before = start.board;
  let board = start.board;
  let hex = start.hex;
  let extra = start.extra;
  let ended = start.ended;
  const user = () => board[hex];
  const target = aim.target;
  const targetId = target ? board[target]?.instanceId : undefined;
  const find = (unitId: string | undefined) => (unitId ? Object.keys(board).find((h) => board[h].instanceId === unitId) : undefined);
  const go = (path: string[], placed = false) => {
    board = relocate(board, hex, path, world, placed);
    hex = find(id) ?? '';
  };

  // Its movement and damage
  const selfMove = effects.find((e) => e.type === 'move' && e.target === 'self');
  const isBlow = (e: any) => e.type === 'damage' && e.target !== 'self' && e.target !== 'attacker' && e.area !== 'self';
  const firstBlow = effects.findIndex(isBlow);
  const goesFirst = effects.findIndex((e) => (e.type === 'move' || e.type === 'place') && (e.target === 'self' || e.target === 'selfAndFriendlyUnitsSurroundingSelf'));
  const spin = effects.find((e) => e.type === 'knockback' && e.rotation);
  // It pushes the units around it round, then hits them (e.g. Whirlpool Coil, Sea-Current Sweep, Whirlpool Dive)
  if (spin && target && firstBlow >= 0 && effects.some((e) => isBlow(e) && /TargetTile/.test(String(e.area)))) {
    // (round the target tile instead, e.g. Intense Whirlpool)
    const spun = getSurroundingHexes(target).filter((h) => board[h] && !isImmuneToKnockback(board[h]));
    const at = new Map(spun.map((h) => [h, board[h].instanceId]));
    board = rotateUnitsAround(board, target, spun, spin.rotation, isImmuneToKnockback).board;
    const unitsMoved = [...at].filter(([h, u]) => find(u) !== h).length;
    hex = find(id) ?? hex;
    board = resolveAreaAttack(ability, hex, target, board, me, { apSpent: getApSpent(ability), unitsMoved })?.updatedUnits ?? board;
    hex = find(id) ?? '';
    return { board: hex ? noteAttack(before, board, hex, ability) : board, hex, extra, ended: ended || !hex };
  }
  if (spin) {
    const spun = (spin.target === 'unitsOnTargetTiles' ? aim.targets ?? [] : getSurroundingHexes(hex)).filter((h) => board[h] && !isImmuneToKnockback(board[h]));
    const turned = rotateUnitsAround(board, hex, spun, spin.rotation, isImmuneToKnockback).board;
    const ids = spun.map((h) => board[h].instanceId);
    board = turned;
    const moved = ids.filter((u, i) => find(u) !== spun[i]).length;
    if (target && goesFirst >= 0) {
      // (it lands on the target tile, on whoever was pushed onto it)
      const under = board[target];
      const blow = effects.find(isBlow);
      if (under && blow) board = strike(board, hex, target, ability, world, number(blow.amount));
      if (board[target]) return { board, hex, extra, ended };
      go([target], true);
    } else {
      ids.forEach((u, i) => {
        const at = find(u);
        if (!at) return;
        const didMove = at !== spun[i];
        const blow = effects.find((e) => isBlow(e) && (e.area === 'movedKnockedBackUnits' ? didMove : e.area === 'unmovedKnockedBackUnits' ? !didMove : true));
        if (blow && !(String(blow.area).startsWith('enemy') && board[at].owner === me)) {
          board = strike(board, hex, at, ability, world, number(blow.amount) + (blow.extraHit ? moved : 0));
        }
      });
    }
    return { board: noteAttack(before, board, hex, ability), hex, extra, ended };
  }
  // It moves (or is placed) somewhere, then hits what's there (e.g. Leap Strike, Super Jump, Battering Ram, Sludge Wave)
  if (goesFirst >= 0 && firstBlow > goesFirst && !aim.path && (target ? !board[target] : aim.pick)) {
    const from = hex;
    const to = target ?? aim.pick!;
    const isPlaced = effects[goesFirst].type === 'place';
    if (effects[goesFirst].target !== 'self') {
      // (with the units around it, the same way)
      const dir = getHexMovementDirection(from, to);
      const line = (h: string) => getSurroundingHexes(h).find((n) => getHexMovementDirection(h, n) === dir);
      const group = [from, ...getSurroundingHexes(from).filter((h) => board[h]?.owner === me)].sort((a, b) => getHexDistance(b, from) - getHexDistance(a, from));
      group
        .sort((a, b) => (line(a) === b ? 1 : line(b) === a ? -1 : 0))
        .forEach((h) => {
          const next = line(h);
          if (next && !board[next]) board = relocate(board, h, [next], world);
        });
      hex = find(id) ?? '';
    } else go([to], isPlaced);
    if (!hex) return { board, hex, extra, ended: true };
    const ahead = getAllStraightLinesFromHex(from).find((l) => l[0] === hex)?.[1];
    const armours = effects.slice(0, firstBlow).filter((e) => e.type === 'armour' && e.target === 'self');
    armours.forEach((e) => (board = withUnit(board, hex, { armour: armourAfter(user(), e) })));
    const push = effects.find((e) => e.type === 'knockback');
    if (push && effects.indexOf(push) < firstBlow) {
      const near = getSurroundingHexes(hex).filter((h) => board[h] && board[h].owner !== me).map((h) => board[h].instanceId);
      near.forEach((u) => (board = shove(board, hex, find(u)!, number(push.distance, 1))));
      near.forEach((u) => {
        const at = find(u);
        if (at) board = strike(board, hex, at, ability, world, number(effects[firstBlow].amount));
      });
      return { board: noteAttack(before, board, hex, ability), hex, extra, ended };
    }
    if (isAreaAttack(ability)) {
      board = resolveAreaAttack(ability, hex, hex, board, me, { apSpent: getApSpent(ability), tilesTravelled: getHexDistance(from, hex) })?.updatedUnits ?? board;
      hex = find(id) ?? '';
      return { board: hex ? noteAttack(before, board, hex, ability) : board, hex, extra, ended: ended || !hex };
    }
    const blow = effects[firstBlow];
    const hit =
      blow.target === 'enemyInDirectionMoved' || blow.target === 'unitInDirectionMoved'
        ? ahead
        : blow.target === 'enemyThisUnitIsBehind'
          ? getSurroundingHexes(hex).find((h) => board[h] && board[h].owner !== me && getTileBehindFor(h, me) === hex)
          : aim.strike;
    if (hit && board[hit] && (board[hit].owner !== me || blow.target === 'unitInDirectionMoved')) {
      const struckId = board[hit].instanceId;
      board = strike(board, hex, hit, ability, world, number(blow.amount));
      if (push && find(struckId)) board = shove(board, hex, find(struckId)!, number(push.distance, 1));
      const at = find(struckId);
      if (at) board = { ...board, [at]: applyAbilityStatuses(board[at], ability, world.lastTurnUnitIds, board[hex]) };
    }
    effects.slice(firstBlow).filter((e) => e.type === 'armour' && e.target === 'self').forEach((e) => (board = withUnit(board, hex, { armour: armourAfter(user(), e) })));
    return { board: noteAttack(before, board, hex, ability, hit ?? undefined), hex, extra, ended };
  }
  // It hits a tile around it, then moves onto it (e.g. Dung Roll)
  const onTile = effects.find((e) => e.type === 'damage' && e.target === 'unitOnChosenTile');
  if (onTile && aim.pick) {
    if (board[aim.pick] && board[aim.pick].owner !== me) board = strike(board, hex, aim.pick, ability, world, number(onTile.amount));
    if (board[aim.pick]) board = shove(board, hex, aim.pick, 1);
    if (!board[aim.pick]) go([aim.pick]);
    return { board: hex ? noteAttack(before, board, hex, ability) : board, hex, extra, ended: ended || !hex };
  }
  // It takes the target's armour, and hits for that (e.g. Telekinetic Rend)
  const strip = target && board[target] && firstBlow >= 0 ? effects.find((e) => e.type === 'removeArmour' && e.id === 'armourRemoved') : undefined;
  if (strip && target) {
    const taken = Math.min(board[target].armour, number(strip.amount, Infinity));
    board = strike(withUnit(board, target, { armour: board[target].armour - taken }), hex, target, ability, world, taken + number(effects[firstBlow].amount?.plus));
    if (effects.some((e) => e.type === 'armour' && e.amount?.formula === 'armourRemoved')) board = withUnit(board, hex, { armour: user().armour + taken });
    return { board: noteAttack(before, board, hex, ability, target), hex, extra, ended };
  }
  // It breaks its own tokens for damage (e.g. Refraction Symphony)
  const broken = effects.find((e) => e.type === 'killFriendlyTokens');
  if (broken && target && firstBlow >= 0) {
    const tokens = Object.keys(board).filter((h) => board[h].owner === me && board[h].card.id === broken.token);
    const each = number(parseInt(String(effects[firstBlow].amount?.formula), 10), 3);
    tokens.forEach((h) => (board = without(board, h)));
    if (tokens.length > 0) board = strike(board, hex, target, ability, world, Math.min(number(effects[firstBlow].amount?.max, Infinity), each * tokens.length));
    return { board: noteAttack(before, board, hex, ability, target), hex, extra, ended };
  }
  if (isChargeFlightAbility(ability) && aim.path) {
    const spec = getChargeFlightSpec(ability, user());
    aim.path.slice(0, -1).forEach((h) => {
      const over = board[h];
      if (!over || (spec.damageEnemiesOnly && over.owner === me)) return;
      if (spec.damage > 0) board = strike(board, hex, h, ability, world, spec.damage);
      if (over.owner !== me && (spec.scorchTilesMovedOver || spec.scorchAllMovedOver)) extra += 2;
    });
    const last = aim.path[aim.path.length - 1];
    const lastFrom = aim.path.length > 1 ? aim.path[aim.path.length - 2] : hex;
    const eachTile = effects.find((e) => e.type === 'damage' && e.area === 'enemyUnitsSurroundingEachTileMoved');
    if (eachTile) {
      aim.path.forEach((h) =>
        getSurroundingHexes(h).forEach((n) => {
          if (board[n] && board[n].owner !== me) board = strike(board, hex, n, ability, world, number(eachTile.amount, 1));
        })
      );
    }
    go(aim.path);
    if (!hex) return { board, hex, extra, ended: true };
    const landing = number(selfMove?.thenDamageEnemiesSurroundingSelf);
    if (landing > 0) {
      getSurroundingHexes(last).forEach((h) => {
        if (board[h] && board[h].owner !== me) board = strike(board, hex, h, ability, world, landing);
      });
    }
    // ("the unit in the last direction moved")
    const line = getAllStraightLinesFromHex(lastFrom).find((l) => l[0] === last);
    const ahead = line?.[1];
    effects.forEach((e) => {
      if (e.target !== 'unitInLastDirectionMoved' || !ahead || !board[ahead]) return;
      if (e.type === 'damage') board = strike(board, hex, ahead, ability, world, number(e.amount, number(e.amount?.perTileMoved) * aim.path!.length));
      if (e.type === 'knockback') board = shove(board, hex, ahead, number(e.distance, 1));
    });
  } else if (selfMove && aim.path && getSelfStraightLineMove(ability)) {
    go(aim.path);
    if (hex && isAreaAttack(ability)) board = resolveAreaAttack(ability, hex, hex, board, me, { apSpent: getApSpent(ability) })?.updatedUnits ?? board;
  } else if (selfMove && aim.path) {
    // (a charge along a line, e.g. Silver Charge, or over other units, e.g. Lead the Charge)
    const through = number(selfMove.damageToEnemiesMovedThrough);
    if (through > 0) {
      aim.path.slice(0, -1).forEach((h) => {
        if (board[h] && board[h].owner !== me) board = strike(board, hex, h, ability, world, through);
      });
    }
    if (aim.path.length > 0) go(aim.path);
    if (!hex) return { board, hex, extra, ended: true };
  } else if (isAreaAttack(ability)) {
    const result = resolveAreaAttack(ability, hex, target ?? hex, board, me, {
      path: aim.path,
      apSpent: getApSpent(ability),
      targetHexes: aim.targets,
      tilesTravelled: target ? getHexDistance(hex, target) : 0,
      previousUses: user()?.usedTurnCounts?.[String(ability.baseAbilityId || ability.id)] || 0
    });
    if (!result) return null;
    board = result.updatedUnits;
    extra += 2 * result.scorchHexes.filter((h) => before[h]?.owner !== me).length;
  } else if (aim.targets) {
    const adjust = getPerHitAdjustment(ability, aim.targets.length);
    aim.targets.forEach((h) => {
      if (board[h] && (board[h].owner !== me || effects.some((e) => e.type === 'damage'))) board = strike(board, hex, h, ability, world, undefined, adjust);
    });
  } else if (target && board[target] && effects.some((e) => e.type === 'damage' && e.target !== 'self' && e.target !== 'attacker')) {
    board = strike(board, hex, target, ability, world);
    // ("...and 2 damage to all enemy units surrounding the target", e.g. Electric Baton)
    const splash = effects.find((e) => e.type === 'damage' && e.area === 'otherEnemyUnitsSurroundingTarget');
    if (splash) {
      getSurroundingHexes(target).forEach((h) => {
        if (board[h] && board[h].owner !== me) board = strike(board, hex, h, ability, world, number(splash.amount));
      });
    }
  }
  if (!board[hex]) hex = find(id) ?? '';
  if (!hex) return { board, hex, extra, ended: true };

  if (aim.strike && board[aim.strike]) {
    const hit = effects.find((e) => e.type === 'damage' && !e.area && e.target !== 'self');
    board = strike(board, hex, aim.strike, ability, world, number(hit?.amount, number(hit?.amount?.perTileMoved) * (aim.path?.length ?? 0) + number(hit?.amount?.plus)));
  }

  // What it does to its user
  const selfDamage = isAreaAttack(ability) ? 0 : getAbilitySelfDamage(ability, user());
  if (selfDamage > 0) board = hurt(board, hex, selfDamage);
  hex = find(id) ?? '';
  if (!hex) return { board, hex, extra, ended: true };

  // Everything else, in order
  for (const e of effects) {
    const targetHex = find(targetId) ?? (aim.strike && board[aim.strike] ? aim.strike : undefined);
    const targeted = targetHex ? board[targetHex] : undefined;
    const others = getSurroundingHexes(hex).filter((h) => board[h]?.owner === me);
    switch (e.type) {
      case 'armour': {
        if (e.if === 'self.hasArmour' && !(user().armour > 0)) break;
        if (e.if === 'self.noArmour' && user().armour > 0) break;
        const onto: string[] =
          e.target === 'self' || !e.target
            ? [hex]
            : e.target === 'friendlyUnitsSurroundingSelf'
              ? others
              : e.target === 'selfAndFriendlyUnitsSurroundingSelf'
                ? [hex, ...others]
                : e.target === 'friendlySurroundingSelf' || e.target === 'chosenSurroundingFriendlyUnit'
                  ? (aim.targets ?? others).slice(0, 1)
                  : [aim.pick ?? targetHex].filter((h): h is string => Boolean(h));
        onto.forEach((h) => {
          const at = board[h];
          if (at && at.owner === me) board = withUnit(board, h, { armour: armourAfter(at, e) });
        });
        break;
      }
      case 'heal': {
        const onto = e.target === 'self' ? hex : e.target === 'friendlyTarget' || e.target === 'target' ? targetHex : aim.pick;
        if (onto && board[onto]?.owner === me && !isAreaAttack(ability)) {
          const amount = number(e.amount, typeof e.amount?.perCardUnderSelf === 'number' ? user().promotedCards?.length ?? 0 : 0);
          board = withUnit(board, onto, { damageCounters: Math.max(0, board[onto].damageCounters - amount) });
        }
        break;
      }
      case 'place':
      case 'move': {
        if (e.target === 'self') {
          if (aim.path) break;
          const to =
            e.tile === 'tileBehindTarget'
              ? target && getTileBehindFor(target, me)
              : e.tile === 'chosenEmptyTileInRange'
                ? aim.pick
                : e.tile === 'target' || e.type === 'move'
                  ? target
                  : undefined;
          if (to && !board[to]) go([to], true);
          if (!hex) return { board, hex, extra, ended: true };
        } else if (aim.pick && target && !board[target] && board[aim.pick]) {
          // ("place a unit surrounding the target tile onto it")
          board = relocate(board, aim.pick, [target], world, true);
        }
        break;
      }
      case 'swapPositions': {
        const pair = aim.targets?.length === 2 ? aim.targets : targetHex ? [hex, targetHex] : null;
        if (!pair || !board[pair[0]] || !board[pair[1]]) return null;
        const [a, b] = pair;
        board = { ...board, [a]: { ...board[b], hexId: a }, [b]: { ...board[a], hexId: b } };
        hex = find(id) ?? hex;
        break;
      }
      case 'knockback':
        if (targetHex && targeted && e.target !== 'unitInLastDirectionMoved' && e.direction !== 'chosen') {
          board = shove(board, hex, targetHex, number(e.distance, 1));
        }
        break;
      case 'pull': {
        if (!targetHex || !targeted || isImmuneToNonDamageEffects(targeted)) break;
        const closer = getSurroundingHexes(targetHex).filter((h) => !board[h] && getHexDistance(h, hex) < getHexDistance(targetHex, hex));
        if (closer.length > 0) board = relocate(board, targetHex, [closer[0]], world, true);
        break;
      }
      case 'createToken': {
        const card = world.tokens.find((t) => t.id === e.token);
        if (!card) break;
        // (on the target's own tile, the target under it until it dies, e.g. Engulf in Winds)
        if (e.putsTargetUnder) {
          if (!targetHex || !targeted) return null;
          extra -= (targeted.owner === me ? -1 : 1) * 0.7 * (unitWorth(targeted) + healthLeft(targeted));
          board = { ...board, [targetHex]: { instanceId: `try-${world.turnNumber}-${targetHex}`, card, owner: me, hexId: targetHex, damageCounters: 0, armour: 0, currentAp: card.ap } };
          break;
        }
        const around = target && e.tile === 'eachEmptyTileSurroundingTarget' ? getSurroundingHexes(target) : null;
        const ring = typeof e.tile === 'string' && e.tile.startsWith('eachEmptyTileAtRange:') ? getHexesInRange(hex, 2, 2) : null;
        const tiles = around ?? ring ?? (e.tile === 'tileLeftBySelf' ? [start.hex] : target ? [target] : []);
        tiles
          .filter((h) => !board[h])
          .forEach((h, i) => {
            board = { ...board, [h]: { instanceId: `try-${world.turnNumber}-${h}-${i}`, card, owner: me, hexId: h, damageCounters: 0, armour: 0, currentAp: card.ap } };
          });
        break;
      }
      case 'buffNextAttack': {
        const amount = e.addDamage?.amount;
        board = withUnit(board, hex, {
          nextAttackBonus: {
            amount: amount === 'self.armour' ? user().armour : number(amount),
            scope: e.addDamage?.scope === 'firstHit' ? 'firstHit' : 'allHits',
            source: ability.name
          }
        });
        break;
      }
      case 'applyStatus':
        if (e.status === 'death_mark' && targetHex) {
          board = withUnit(board, targetHex, {
            deathMark: { casterInstanceId: id!, casterOwner: me, bonusDamage: number(e.effects?.[0]?.amount) }
          });
        }
        break;
      case 'setReact': {
        const stops = (e.effects || []).find((r: any) => r.type === 'preventDamage');
        if (stops) board = withUnit(board, hex, { readyStance: { sourceAbilityName: ability.name, preventUpTo: number(stops.upTo, 4), expiresOnTurnEndFor: other(me) } });
        extra += nearestEnemy(board, hex, me) <= 3 ? 2.5 : 0;
        break;
      }
      case 'wardNextAttack':
        if (targetHex) board = withUnit(board, targetHex, { attackWard: { amount: number(e.preventUpTo), source: ability.name } });
        break;
      case 'scorchTile':
      case 'scorchTiles': {
        const tiles = aim.path ?? (e.tiles === 'surroundingSelf' ? getSurroundingHexes(hex) : target ? [target] : []);
        tiles.forEach((h) => {
          const on = board[h];
          if (!on || !isFighter(on) || isTileScorched(h, board as any, world.scorchedTiles) || isImmuneToScorchDamage(on)) return;
          extra += on.owner === me ? -3 : 3.5;
        });
        break;
      }
      case 'giveMindless':
        extra += 1;
        break;
      case 'reduceDamageDealt': {
        const near = target && e.area ? [target, ...getSurroundingHexes(target)] : null;
        const count = (whose: boolean) => near!.filter((h) => board[h] && (board[h].owner === me) === whose && !board[h].rangedFirstHitReduction && punchesOf(board[h]).some((p) => p.reach > 1)).length;
        extra += near ? 1.5 * (count(false) - count(true)) : nearestEnemy(board, hex, me) <= 3 ? 3 : 0;
        break;
      }
      case 'cannotUseRangedAttacks':
        extra += 2 * getSurroundingHexes(hex).filter((h) => board[h] && board[h].owner !== me).length;
        break;
      case 'increaseActionCost':
        if (typeof e.target === 'string' && e.target.startsWith('enemyUnitsSurroundingFriendlyToken:')) {
          const token = e.target.split(':')[1];
          extra += 2.5 * Object.keys(board).filter((h) => board[h].owner !== me && getSurroundingHexes(h).some((n) => board[n]?.owner === me && board[n].card.id === token)).length;
        }
        break;
      case 'tokensUseAbility': {
        const kind = String(e.source).split(':')[1];
        Object.keys(board).forEach((h) => {
          const token = board[h];
          const used = token?.owner === me && token.card.id === kind ? token.card.abilities?.find((a) => a.id === e.ability) : undefined;
          if (used) board = resolveAreaAttack(used, h, h, board, me)?.updatedUnits ?? board;
        });
        hex = find(id) ?? '';
        if (!hex) return { board, hex, extra, ended: true };
        break;
      }
      case 'becomeCopy': {
        const model = aim.pick ? board[aim.pick] : undefined;
        if (!model) return null;
        extra += 0.6 * (unitWorth(model) + model.card.hp - unitWorth(user()) - user().card.hp);
        break;
      }
      case 'leaveBoard':
        board = withUnit(board, hex, { statuses: [...(user().statuses || []), 'untargetable'], damageCounters: user().damageCounters + number(e.onReturn?.selfDamage) });
        if (healthLeft(user()) <= 0) return null;
        break;
      case 'deployCardUnder': {
        const under = user().promotedCards?.length ?? 0;
        extra += under > 0 ? 10 : -5;
        break;
      }
      case 'rollForward':
        extra += targeted && nearestEnemy(board, targetHex!, me) <= 3 ? 3 : 1;
        break;
      case 'draw':
        extra += world.hasDeck && e.target !== 'opponent' ? 3 * number(e.amount ?? e.count, 1) : 0;
        break;
      case 'loot':
      case 'lookTop':
      case 'revealTop':
      case 'returnFromGraveyard':
        extra += world.hasDeck ? 2 : 0;
        break;
      case 'removeArmour':
        if (e.target === 'self') board = withUnit(board, hex, { armour: 0 });
        else if (targetHex && !isAreaAttack(ability)) board = withUnit(board, targetHex, { armour: e.amount === 'all' ? 0 : Math.max(0, board[targetHex].armour - number(e.amount)) });
        break;
      case 'lockAbility':
      case 'lockSelfAbility':
        extra -= 0.5;
        break;
      case 'endTurn':
        ended = true;
        break;
    }
  }
  if (!board[hex]) return { board, hex: '', extra, ended: true };

  // The unit it carried, put down again (e.g. Spirit Away)
  if (aim.pick && aim.place && isCarryAbility(ability) && board[aim.pick] && !board[aim.place]) board = relocate(board, aim.pick, [aim.place], world, true);

  // What it leaves on the units it hit, and on its user
  const struck = [targetId, ...(aim.targets ?? []).map((h) => before[h]?.instanceId)].map(find).filter((h): h is string => Boolean(h));
  struck.forEach((h) => {
    if (board[h].owner !== me && !isImmuneToNonDamageEffects(board[h])) board = { ...board, [h]: applyAbilityStatuses(board[h], ability, world.lastTurnUnitIds, board[hex]) };
  });
  board = { ...board, [hex]: applySelfTimedPassives(applySelfUntargetable(board[hex], ability), ability) };
  if (effects.some((e) => e.type === 'damage' || (e.type === 'move' && damageOf(ability) > 0))) board = noteAttack(before, board, hex, ability, target ?? aim.strike);
  return { board, hex, extra, ended };
};

const nearestEnemy = (board: Board, hex: string, me: PlayerId): number =>
  Object.keys(board).reduce((best, h) => (board[h].owner !== me && isFighter(board[h]) ? Math.min(best, getHexDistance(hex, h)) : best), Infinity);

const shove = (board: Board, from: string, target: string, tiles: number): Board => {
  const u = board[target];
  if (!u || isImmuneToKnockback(u) || getHexDistance(from, target) !== 1) return board;
  const { finalHex } = getKnockbackDestination(from, target, tiles, board);
  return finalHex === target || board[finalHex] ? board : { ...without(board, target), [finalHex]: { ...u, hexId: finalHex } };
};

// ---- Every way an ability could be used ----

const MAX_PATHS = 4000;

/** The paths worth trying for a move the unit draws: for each tile it could end on, one for each set of units it goes over. */
const drawnMoves = (from: string, spec: ChargeFlightSpec, board: Board): string[][] => {
  const found = new Map<string, string[]>();
  let looked = 0;
  const longest = Math.max(...spec.possiblePathLengths);
  const matters = spec.damage > 0 || spec.scorchTilesMovedOver || spec.scorchAllMovedOver;
  const draw = (path: string[]) => {
    looked += 1;
    if (looked > MAX_PATHS) return;
    if (path.length > 0 && validateChargeFlightPath(from, path, spec, board).valid) {
      const over = matters ? path.slice(0, -1).filter((h) => board[h]).sort().join() : '';
      // (the way it came in counts for what's in "the last direction moved")
      const key = `${path[path.length - 1]}|${path[path.length - 2] ?? from}|${over}`;
      if (!found.has(key)) found.set(key, path);
    }
    if (path.length < longest) getNextChargeFlightHexes(from, path, spec, board).forEach((h) => !path.includes(h) && draw([...path, h]));
  };
  draw([]);
  return [...found.values()];
};

const aimsFor = (ability: CardAbility, sim: Sim, world: CpuWorld): Aim[] => {
  const { board, hex } = sim;
  const { me } = world;
  const unit = board[hex];
  const effects = effectsOf(ability);
  const isEnemy = (h: string) => Boolean(board[h] && board[h].owner !== me);
  const canHit = (h: string) => isEnemy(h) && !isUntargetableBy(board[h], me);
  const hitsAfterMoving = effects.some((e) => e.type === 'damage' && ['chosenEnemyInMeleeRange', 'chosenUnitInMeleeRange'].includes(e.target));
  // (a move followed by a strike: at each enemy next to where it ends)
  const thenStrike = (path: string[], clicks: string[]): Aim[] => {
    if (!hitsAfterMoving) return [{ path, clicks }];
    const end = path[path.length - 1] ?? hex;
    const near = getSurroundingHexes(end).filter((h) => h !== hex && canHit(h));
    return near.length > 0 ? near.map((h) => ({ path, clicks: [...clicks, h], strike: h })) : [{ path, clicks }];
  };

  // (a tile to go to, then an enemy next to it to hit, e.g. Splashdown)
  const strikesNear = effects.some((e) => e.type === 'damage' && ['chosenEnemyInMeleeRange', 'chosenEnemyUnitSurroundingSelf'].includes(e.target));
  const aimAt = (h: string): Aim[] => {
    if (board[h] || !strikesNear) return [{ target: h, clicks: [h] }];
    const near = getSurroundingHexes(h).filter((n) => n !== hex && canHit(n));
    return near.length > 0 ? near.map((n) => ({ target: h, strike: n, clicks: [h, n] })) : [{ target: h, clicks: [h] }];
  };

  if (isChargeFlightAbility(ability)) {
    if (isUnitMovementDisabled(unit)) return [];
    return drawnMoves(hex, getChargeFlightSpec(ability, unit), board).flatMap((path) => thenStrike(path, path).map((a) => ({ ...a, finish: path.length })));
  }

  const lineMove = getSelfStraightLineMove(ability);
  const spec = getPathSpec(ability);
  if (spec && lineMove) {
    if (isUnitMovementDisabled(unit)) return hitsAfterMoving && spec.minLength <= 1 ? thenStrike([], []).filter((a) => a.strike) : [];
    const ends = getNextPathHexes(hex, [], spec);
    const paths = new Map(ends.map((end) => extendPath(hex, [], end, spec)).map((p) => [p.join(), p]));
    const moves = [...paths.values()].filter(
      (p) => validatePath(hex, p, spec).valid && !board[p[p.length - 1]] && (lineMove.ignoreUnits || !p.some((h) => board[h]))
    );
    return [...(hitsAfterMoving && spec.minLength <= 1 ? thenStrike([], []).filter((a) => a.strike) : []), ...moves.flatMap((p) => thenStrike(p, [p[p.length - 1]]))];
  }
  if (spec?.straight) {
    const paths = new Map(getNextPathHexes(hex, [], spec).map((end) => extendPath(hex, [], end, spec)).map((p) => [p.join(), p]));
    return [...paths.values()].filter((p) => validatePath(hex, p, spec).valid && p.some(isEnemy)).map((path) => ({ path, target: path[path.length - 1], clicks: [path[path.length - 1]] }));
  }
  if (spec) {
    const out: Aim[] = [];
    const longest = spec.loop ? 5 : spec.maxLength;
    const seen = new Set<string>();
    let looked = 0;
    const draw = (path: string[]) => {
      looked += 1;
      if (looked > MAX_PATHS) return;
      if (path.length > 0 && path.some(isEnemy) && validatePath(hex, path, spec).valid && (spec.loop || spec.minLength === spec.maxLength || isEnemy(path[path.length - 1]))) {
        // (the units on it are what matters, and how long it is for a loop; the first on it for one that hits only that)
        const key = `${path.filter((h) => board[h]).join()}|${spec.loop ? path.length : ''}`;
        if (!seen.has(key)) {
          seen.add(key);
          out.push({ path, target: path[path.length - 1], clicks: path, finish: path.length });
        }
      }
      if (path.length < longest) getNextPathHexes(hex, path, spec).forEach((h) => draw([...path, h]));
    };
    draw([]);
    return out;
  }

  // It may move first, over other units, then hits one next to it (e.g. Lead the Charge)
  const before = effects.find((e) => e.type === 'move' && e.timing === 'beforeDeclaringAttack' && e.ignoreUnits && !e.free);
  if (before) {
    const steps = getSurroundingHexes(hex);
    const paths = [
      [],
      ...steps.filter((h) => !board[h]).map((h) => [h]),
      ...steps.flatMap((h) => getSurroundingHexes(h).filter((n) => n !== hex && !board[n]).map((n) => [h, n]))
    ].filter((p) => p.length <= number(before.distance?.max ?? before.distance, 1) && (p.length === 0 || !isUnitMovementDisabled(unit)));
    return paths.flatMap((path) =>
      getSurroundingHexes(path[path.length - 1] ?? hex)
        .filter((h) => h !== hex && canHit(h))
        .map((h) => ({ path, strike: h, clicks: [...path, h], finish: path.length }))
    );
  }

  const chargeLine = getChargeLineMove(ability);
  if (chargeLine) {
    return [...getChargeLineChoices(hex, chargeLine.maxTiles, board, me, chargeLine.anyUnit)]
      .filter(([, c]) => c.path.length === 0 || !isUnitMovementDisabled(unit))
      .map(([h, c]) => ({ path: c.path, clicks: [h], ...(c.strike ? { strike: h } : {}) }));
  }

  // One it has to choose a direction or a tile around it for once it's used (e.g. Dung Roll)
  if (effects.some((e) => e.tile === 'chosenTile')) return getSurroundingHexes(hex).map((pick) => ({ pick, clicks: [pick] }));
  if (effects.some((e) => e.type === 'move' && e.target === 'selfAndFriendlyUnitsSurroundingSelf')) {
    return getSurroundingHexes(hex)
      .filter((h) => !board[h])
      .flatMap((pick) => {
        const near = getSurroundingHexes(pick).filter(canHit);
        return near.length > 0 ? near.map((h) => ({ pick, strike: h, clicks: [pick, h] })) : [{ pick, clicks: [pick] }];
      });
  }

  // Several targets: the best ones first, however many of them
  if (getMultiTargetSpec(ability, unit)) {
    const out: Aim[] = [];
    const mt = getMultiTargetSpec(ability, unit)!;
    const picks: string[] = [];
    const most = Math.min(mt.max ?? 6, 6);
    if ((mt.min ?? 1) === 0) out.push({ targets: [], clicks: [], finish: 0 });
    const value = (h: string) => {
      const at = board[h];
      if (mt.tiles) return [h, ...getSurroundingHexes(h)].reduce((n, t) => n + (board[t] ? (board[t].owner === me ? -1 : 1) * (t === h ? 2 : 1) : 0), 0);
      if (!at) return -1;
      if (mt.side === 'friendly') return 1 + (at.armour < 3 ? 3 : 0) + (nearestEnemy(board, h, me) <= 3 ? 2 : 0);
      return at.owner === me ? -10 : isFighter(at) ? 30 - healthLeft(at) - at.armour : 0.5;
    };
    while (picks.length < most) {
      const info = getMultiStageTargetInfo({ ability, casterHex: hex, stage: picks.length + 1, targets: picks }, board, me);
      const options = filterTargetable(ability, info.validHexes, unit, hex, true, targetBoard(board, world)).filter((h) => mt.repeatable || !picks.includes(h));
      const best = options.map((h) => ({ h, v: value(h) })).sort((a, b) => b.v - a.v)[0];
      if (!best || (best.v < 0 && picks.length >= (mt.min ?? 1))) break;
      picks.push(best.h);
      if (picks.length >= (mt.min ?? 1)) out.push({ targets: [...picks], target: picks[0], clicks: [...picks], finish: picks.length });
    }
    return out;
  }

  // Carrying a unit off (e.g. Spirit Away): alone, or with each unit next to it, put down wherever that's best
  if (isCarryAbility(ability)) {
    const tiles = (stage: number, targets: string[]) => getMultiStageTargetInfo({ ability, casterHex: hex, stage, targets }, board, me).validHexes;
    const out: Aim[] = tiles(1, []).filter((h) => !board[h]).map((h) => ({ target: h, clicks: [h] }));
    getSurroundingHexes(hex)
      .filter((h) => board[h] && !isImmuneToNonDamageEffects(board[h]))
      .forEach((pick) => {
        tiles(2, [pick]).forEach((to) => {
          if (board[to]) return;
          const spots = getSurroundingHexes(to).filter((h) => h === hex || !board[h]);
          const wantsClose = board[pick].owner !== me;
          const friends = Object.keys(board).filter((h) => h !== hex && h !== pick && board[h].owner === me && isFighter(board[h]));
          const near = (h: string) => (wantsClose ? friends.reduce((n, f) => n + getHexDistance(f, h), 0) : nearestEnemy(board, h, me));
          const place = spots.sort((a, b) => near(a) - near(b))[0];
          if (place) out.push({ target: to, pick, place, clicks: [pick, to, place] });
        });
      });
    return out;
  }

  const range = () => getRangeHexes(ability, hex, unit, targetBoard(board, world));
  // A unit next to an empty tile, onto it (e.g. Realm Warp, Yanking Chain)
  const pulled = effects.find((e) => (e.type === 'place' || e.type === 'move') && String(e.unit).startsWith('chosenUnitSurroundingTarget'));
  if (pulled) {
    return range()
      .filter((h) => !board[h])
      .flatMap((tile) =>
        getSurroundingHexes(tile)
          .filter((h) => board[h] && h !== hex && !isImmuneToNonDamageEffects(board[h]))
          .map((pick) => ({ target: tile, pick, clicks: [tile, pick] }))
      );
  }
  // Two units trading places
  const swap = effects.find((e) => e.type === 'swapPositions');
  if (swap) {
    if (swap.units?.[0] === 'self') return getSurroundingHexes(hex).filter((h) => board[h]?.owner === me).map((h) => ({ target: h, clicks: [h] }));
    const reachable = getHexesInRange(hex, 1, getEffectiveAbilityRange(ability, unit).maxRange).filter((h) => board[h] && !isImmuneToNonDamageEffects(board[h]));
    return reachable
      .filter((h) => board[h].owner === me)
      .flatMap((a) => reachable.filter(isEnemy).map((b) => ({ targets: [a, b], clicks: [a, b] })));
  }
  // "Choose this unit or a surrounding friendly unit", or one to become, or a tile to burrow to: asked for once it's used
  if (effects.some((e) => e.target === 'selfOrSurroundingFriendly')) {
    return [hex, ...getSurroundingHexes(hex).filter((h) => board[h]?.owner === me)].map((pick) => ({ pick, clicks: [pick] }));
  }
  if (effects.some((e) => e.type === 'becomeCopy')) {
    return Object.keys(board).filter((h) => h !== hex && board[h].owner === me && isFighter(board[h]) && unit.damageCounters < board[h].card.hp).map((pick) => ({ pick, clicks: [pick] }));
  }
  const burrow = effects.find((e) => e.type === 'place' && e.tile === 'chosenEmptyTileInRange');
  if (burrow && unit.armour > 0) {
    return getHexesInRange(hex, burrow.range?.[0] ?? 1, burrow.range?.[1] ?? 1).filter((h) => !board[h]).map((pick) => ({ pick, clicks: [pick] }));
  }

  if (isMultiStageAbility(ability)) {
    const info = getMultiStageTargetInfo({ ability, casterHex: hex, stage: 1, targets: [] }, board, me);
    const first = info.isTileTarget ? info.validHexes : filterTargetable(ability, info.validHexes, unit, hex, true, targetBoard(board, world));
    return first.flatMap((h) => aimAt(h));
  }
  // (one that goes to a tile first is aimed at that, e.g. Diving Thunder)
  const goesToTile = ability.target === 'emptyTile' && effects.some((e) => (e.type === 'move' || e.type === 'place') && e.target === 'self' && e.tile === 'target');
  if ((isSelfCentredArea(ability) && !goesToTile) || !isTargetedAbility(ability)) return [{ clicks: [] }];
  const raw = getTargetHexes(ability, hex, unit, range(), targetBoard(board, world));
  const legal = isAbilityTargetingAnyTile(ability) ? raw : filterTargetable(ability, raw, unit, hex, false, targetBoard(board, world));
  return legal.flatMap((h) => aimAt(h));
};

const targetBoard = (board: Board, world: CpuWorld): TargetBoard => ({
  units: board,
  player: world.me,
  scorchedTiles: world.scorchedTiles,
  turnNumber: world.turnNumber
});

/** The unit once it has paid for this ability. */
const pay = (sim: Sim, ability: CardAbility, cost: number): Sim => {
  const u = sim.board[sim.hex];
  return {
    ...sim,
    board: withUnit(sim.board, sim.hex, { currentAp: Math.max(0, u.currentAp - cost), usedTurnCounts: recordAbilityUse(u.usedTurnCounts || {}, ability) })
  };
};

interface Step {
  plan: CpuPlan;
  next: Sim;
}

/** The free attack of a friendly unit (e.g. Roar of the Pride): each unit, with each target. */
const allyAttacks = (ability: CardAbility, paid: Sim, world: CpuWorld): { aim: Aim; next: Sim }[] => {
  const spec = getGrantedAllyAttack(ability);
  if (!spec) return [];
  const { board, hex } = paid;
  return Object.keys(board).flatMap((allyHex) => {
    const u = board[allyHex];
    if (u.owner !== world.me || allyHex === hex || !(u.card.basic === true || u.card.reinforce?.mode === 'basic')) return [];
    return getAllyAttackChoices(u, spec).flatMap((attack) => {
      const { minRange, maxRange } = getEffectiveAbilityRange(attack, u);
      return getHexesInRange(allyHex, minRange, maxRange)
        .filter((h) => board[h] && board[h].owner !== world.me)
        .map((h) => ({ aim: { clicks: [allyHex, h] }, next: { ...paid, board: strike(board, allyHex, h, attack, world) } }));
    });
  });
};

/** Everything a borrowed or own ability could be used on, tried out. */
const tryAbility = (ability: CardAbility, paid: Sim, world: CpuWorld): { aim: Aim; next: Sim }[] => {
  if (getGrantedAllyAttack(ability)) return allyAttacks(ability, paid, world);
  // One that uses an ability of its target (e.g. Synaptic Link): the best of them, chosen once the target is
  if (isTargetAbilityBorrower(ability)) {
    const costs = [effectsOf(ability).find((e) => e.source === 'targetUnit')?.filter?.cost ?? []].flat();
    return aimsFor(ability, paid, world).flatMap((aim) => {
      const lender = aim.target ? paid.board[aim.target] : undefined;
      return (lender?.card.abilities || [])
        .filter((a) => costs.includes(getAbilityApCost(a)) && !isPromotedAbilityProvider(a) && !isTargetAbilityBorrower(a))
        .flatMap((a) => tryAbility({ ...a, cost: 0 }, paid, world).map(({ next }) => ({ aim, next })));
    });
  }
  const out: { aim: Aim; next: Sim }[] = [];
  for (const aim of aimsFor(ability, paid, world)) {
    const next = useAbility(paid, ability, aim, world);
    if (next) out.push({ aim, next });
  }
  return out;
};

const isTokenMaker = (a: CardAbility) => effectsOf(a).some((e) => e.type === 'createToken');

/** Everything the unit could do next, each tried out. */
const stepsFrom = (sim: Sim, world: CpuWorld, refused: Set<string>): Step[] => {
  const { board, hex } = sim;
  const unit = board[hex];
  if (!unit || sim.ended || unit.currentAp <= 0) return [];
  const out: Step[] = [];

  const moveCost = getUniversalMoveCost(unit, board);
  if (unit.currentAp >= moveCost && !isUnitMovementDisabled(unit) && canOmnipresenceUnitMove(unit) && !getUniversalMoveBar(unit)) {
    const omni = hasMagicalOmnipresence(unit);
    (omni ? getHexesInRange(hex, 1, 2) : getSurroundingHexes(hex)).forEach((to) => {
      if (board[to] || refused.has(`move:${to}`)) return;
      const paid = withUnit(board, hex, { currentAp: unit.currentAp - moveCost });
      const next = relocate(paid, hex, [to], world, omni);
      out.push({ plan: { kind: 'move', to }, next: { ...sim, board: next, hex: next[to] ? to : '' } });
    });
  }

  for (const printed of expandVariableCostAbilities([...(unit.card.abilities || []), ...(unit.grantedAbilities || [])])) {
    const ability = withCurrentCost(printed, unit);
    const cost = getAbilityApCost(ability);
    const key = String(printed.baseAbilityId || printed.id);
    if (isUnitMovementDisabled(unit) && isTargetedAbility(ability) && effectsOf(ability).some((e) => e.type === 'move' && e.target === 'self' && e.tile === 'target')) continue;
    if (refused.has(key) || key === world.heldBack || unit.currentAp < cost) continue;
    if (!canUseAbilityThisTurn(unit, printed).allowed || getAuraAbilityBlock(unit, printed, board)) continue;
    if (isTokenMaker(printed) && isTokenLimitReached(printed, board, world.me)) continue;
    const paid = pay(sim, ability, cost);
    if (isPromotedAbilityProvider(ability)) {
      for (const q of getQualifyingPromotedAbilities(ability, providerCards(ability, unit), unit)) {
        if (refused.has(`${key}:${q.ability.id}`) || isPromotedAbilityProvider(q.ability)) continue;
        // (its own limits still count, e.g. once per turn)
        if (!canUseAbilityThisTurn(unit, q.ability).allowed) continue;
        if (isTokenMaker(q.ability) && isTokenLimitReached(q.ability, board, world.me)) continue;
        const used = buildProviderExecutable(ability, q.ability, { cost: 0, parentUsedBefore: Boolean(unit.usedTurnCounts?.[key]) });
        const both = withUnit(paid.board, hex, { usedTurnCounts: recordAbilityUse(paid.board[hex].usedTurnCounts || {}, q.ability) });
        tryAbility(used, { ...paid, board: both }, world).forEach(({ aim, next }) =>
          out.push({ plan: { kind: 'ability', ability: printed, promotedId: q.ability.id, clicks: aim.clicks, finish: aim.finish }, next })
        );
      }
      continue;
    }
    tryAbility(ability, paid, world).forEach(({ aim, next }) => out.push({ plan: { kind: 'ability', ability: printed, clicks: aim.clicks, finish: aim.finish }, next }));
  }
  return out;
};

// ---- Looking ahead ----

export interface CpuThought {
  plan: CpuPlan;
  gain: number; // how much better the board is after the line it found than if it did nothing
}

const MAX_THINKING = 200; // ms, for one unit's action (and for choosing between units, all of them together)

/** Tells apart the boards it looks at: where everyone is, and how they are. */
const digest = (s: Sim): string =>
  `${s.hex}/${s.board[s.hex]?.currentAp}/${s.ended}/${Math.round(s.extra)}|${Object.keys(s.board)
    .sort()
    .map((h) => `${h}${s.board[h].instanceId.slice(-4)}${s.board[h].damageCounters}.${s.board[h].armour}`)
    .join()}`;

/**
 * What the unit on this tile should do now: the first action of the best line it can find. refused: what the game turned down
 * already this turn (an ability's id, 'provider:ability', or 'move:tile').
 */
export function planCpuAction(board: Board, hex: string, world: CpuWorld, refused: Set<string> = new Set(), width = 10, mustAct = false): CpuThought {
  punchCache = new Map();
  return lookAhead(board, hex, world, refused, width, mustAct);
}

const lookAhead = (board: Board, hex: string, world: CpuWorld, refused: Set<string>, width: number, mustAct: boolean, time = MAX_THINKING): CpuThought => {
  const started = Date.now();
  const base = evaluateBoard(board, world);
  let best: { score: number; first: CpuPlan } | null = null;
  let line: { sim: Sim; first: CpuPlan | null }[] = [{ sim: { board, hex, extra: 0, ended: false }, first: null }];
  const seen = new Set<string>();
  for (let depth = 0; depth < 5 && line.length > 0; depth++) {
    const found: { sim: Sim; first: CpuPlan; score: number }[] = [];
    for (const { sim, first } of line) {
      // (it doesn't keep the player waiting: the best line it has found by then)
      if (depth > 0 && Date.now() - started > time) break;
      for (const { plan, next } of stepsFrom(sim, world, refused)) {
        if (depth === 0 && world.mustMoveFirst && plan.kind !== 'move') continue;
        const key = digest(next);
        if (seen.has(key)) continue;
        seen.add(key);
        // (a little less for each action, so it doesn't fidget, and a little chance, so it isn't always the same)
        const score = evaluateBoard(next.board, world) + next.extra - 0.1 * (depth + 1) + world.random() * 0.4;
        found.push({ sim: next, first: first ?? plan, score });
      }
    }
    found.sort((a, b) => b.score - a.score);
    if (found[0] && (!best || found[0].score > best.score)) best = { score: found[0].score, first: found[0].first };
    line = found.filter((f) => f.sim.hex && !f.sim.ended && f.sim.board[f.sim.hex]?.currentAp > 0).slice(0, width);
  }
  if (!best || (!mustAct && best.score <= base + 0.3)) return { plan: { kind: 'end' }, gain: 0 };
  return { plan: best.first, gain: best.score - base };
};

/** Which unit takes the computer's turn: the one with the best line. */
export function planCpuUnit(candidates: string[], board: Board, world: CpuWorld): string | null {
  punchCache = new Map();
  let best: { hex: string; gain: number } | null = null;
  for (const hex of candidates) {
    const fresh: BattlefieldUnit = { ...refreshUnitForTurn(board[hex]), currentAp: getStartingApForTurn(board[hex], board).startingAp };
    const { gain } = lookAhead({ ...board, [hex]: fresh }, hex, world, new Set(), 4, true, MAX_THINKING / candidates.length);
    const score = gain - number(board[hex].damageOnTakingTurn) + world.random();
    if (!best || score > best.gain) best = { hex, gain: score };
  }
  return best?.hex ?? null;
}

/** Where to go with a free step (null: it's better where it is, or there's nowhere). */
export function planCpuFreeStep(board: Board, hex: string, tiles: string[], world: CpuWorld, mustMove: boolean): string | null {
  punchCache = new Map();
  const here = evaluateBoard(board, world);
  let best: { to: string; score: number } | null = null;
  for (const to of tiles) {
    if (board[to]) continue;
    const score = evaluateBoard(relocate(board, hex, [to], world), world);
    if (!best || score > best.score) best = { to, score };
  }
  return best && (mustMove || best.score > here + 0.2) ? best.to : null;
}

/** Whether pushing this unit away is worth it. */
export function shouldCpuPush(board: Board, from: string, target: string, tiles: number, world: CpuWorld): boolean {
  punchCache = new Map();
  return evaluateBoard(shove(board, from, target, tiles), world) > evaluateBoard(board, world);
}

/** Which of an ability's next targets to click, for a step its plan didn't cover: an attack's best target, else its best tile. */
export function planCpuClick(ability: CardAbility, legal: string[], board: Board, hex: string, world: CpuWorld): string | null {
  punchCache = new Map();
  const { me } = world;
  const attacks = damageOf(ability) > 0;
  const enemies = legal.filter((h) => board[h] && board[h].owner !== me);
  const empty = legal.filter((h) => !board[h]);
  const score = (h: string): number => {
    if (attacks && isAreaAttack(ability)) {
      const result = resolveAreaAttack(ability, hex, h, board, me, { apSpent: getApSpent(ability), targetHexes: [h] });
      return result ? evaluateBoard(result.updatedUnits, world) : -Infinity;
    }
    if (board[h]) return evaluateBoard(attacks ? strike(board, hex, h, ability, world) : withUnit(board, h, { damageCounters: Math.max(0, board[h].damageCounters - 4) }), world);
    return evaluateBoard(relocate(board, hex, [h], world, true), world);
  };
  const pool = attacks && isAreaAttack(ability) ? legal : enemies.length > 0 && attacks ? enemies : empty.length > 0 ? empty : legal;
  const best = pool.map((h) => ({ h, s: score(h) })).sort((a, b) => b.s - a.s)[0];
  if (!best) return null;
  // (an attack that would do its own side more harm than the player isn't made)
  return attacks && isAreaAttack(ability) && best.s <= evaluateBoard(board, world) ? null : best.h;
}

/** The best use of an ability it's already using (its cost paid), when no plan covers it: null when there is none. */
export function planCpuAim(ability: CardAbility, board: Board, hex: string, world: CpuWorld): { clicks: string[]; finish?: number } | null {
  punchCache = new Map();
  let best: { aim: Aim; score: number } | null = null;
  for (const { aim, next } of tryAbility(ability, { board, hex, extra: 0, ended: false }, world)) {
    const score = evaluateBoard(next.board, world) + next.extra;
    if (!best || score > best.score) best = { aim, score };
  }
  return best && { clicks: best.aim.clicks, finish: best.aim.finish };
}

/** Which tile or unit to choose when a card asks for one: the enemy it hurts most, else its own most hurt unit, else a tile. */
export function planCpuChoice(hexes: string[], board: Board, hex: string | null, world: CpuWorld): string | null {
  punchCache = new Map();
  const score = (h: string): number => {
    const u = board[h];
    if (u) return evaluateBoard(u.owner !== world.me ? hurt(board, h, 5) : withUnit(board, h, { damageCounters: Math.max(0, u.damageCounters - 5) }), world);
    return hex && board[hex] ? evaluateBoard(relocate(board, hex, [h], world, true), world) : 0;
  };
  const enemies = hexes.filter((h) => board[h] && board[h].owner !== world.me);
  return (enemies.length > 0 ? enemies : hexes).map((h) => ({ h, s: score(h) })).sort((a, b) => b.s - a.s)[0]?.h ?? null;
}

/** Whether the first hit of this attack is enough for its target, so that the next can go to another (e.g. Cloven Crash). */
export function firstHitKills(ability: CardAbility, board: Board, hex: string, target: string, scorchedTiles: CpuWorld['scorchedTiles']): boolean {
  const attacker = board[hex];
  const t = board[target];
  if (!attacker || !t) return false;
  const options = { attacker, target: t, ability, attackerHex: hex, targetHex: target, unitsOnBoard: board, scorchedTiles: scorchedTiles as any };
  const first = getAbilityHitStructure(ability, attacker, t, options).hits.slice(0, 1);
  return first.length > 0 && executeSequentialHits(first, t.armour, t.damageCounters, t.card.hp, ability.id, options).isDefeated;
}

/** How much damage an ability is good for, about (0: it isn't an attack). */
export const cpuDamageOf = damageOf;

/** Which promoted ability to use next, of the ones on offer. */
export function planCpuPromoted(
  provider: CardAbility,
  options: { ability: CardAbility }[],
  board: Board,
  hex: string,
  world: CpuWorld
): { id: string; clicks: string[]; finish?: number } | null {
  punchCache = new Map();
  let best: { id: string; clicks: string[]; finish?: number; score: number } | null = null;
  for (const { ability } of options) {
    const used = buildProviderExecutable(provider, ability, { cost: 0, parentUsedBefore: false });
    for (const { aim, next } of tryAbility(used, { board, hex, extra: 0, ended: false }, world)) {
      const score = evaluateBoard(next.board, world) + next.extra;
      if (!best || score > best.score) best = { id: ability.id, clicks: aim.clicks, finish: aim.finish, score };
    }
  }
  return best;
}

