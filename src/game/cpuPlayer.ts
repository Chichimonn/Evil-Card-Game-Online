import { CardAbility } from '../types/card';
import { BattlefieldUnit, PlayerId } from '../types/game';
import { getHexDistance, getSurroundingHexes, isTargetedAbility } from '../utils/hexGridMath';
import {
  getChargeFlightSpec,
  getNextChargeFlightHexes,
  isChargeFlightAbility,
  validateChargeFlightPath
} from '../utils/chargeFlightAbility';
import { getPathSpec } from '../utils/paths';
import { isPromotedAbilityProvider } from '../utils/promotedAbilities';

/**
 * The computer opponent's choices (Endless). It acts at random, but favours attacking when it can. It plays through
 * the same handlers a player's clicks use (see the CPU driver in App.tsx); this file only decides what to do.
 */

export const CPU_ATTACK_CHANCE = 0.8;
export const CPU_APPROACH_CHANCE = 0.75;

type Board = Record<string, BattlefieldUnit>;

const enemyHexes = (board: Board, me: PlayerId) => Object.keys(board).filter((h) => board[h].owner !== me && !board[h].card.isWall);

/** Distance from a tile to the nearest enemy of `me` (Infinity when there are none). */
export const distanceToNearestEnemy = (hex: string, board: Board, me: PlayerId): number =>
  enemyHexes(board, me).reduce((best, h) => Math.min(best, getHexDistance(hex, h)), Infinity);

// Effects the computer has no use for: it has no hand or deck
const CARD_EFFECTS = ['draw', 'loot', 'lookTop', 'revealTop', 'scry', 'returnFromGraveyard', 'reinforce', 'putBottom'];

/**
 * Whether the computer can use this ability at all (it skips card effects and abilities drawn along a path). An Assist
 * ability is fine: its units use it from the board like any other (the computer never plays one from a hand).
 */
export function isCpuUsableAbility(ability: CardAbility): boolean {
  const effects = (ability.effects || []) as any[];
  if (effects.some((e) => CARD_EFFECTS.includes(e.type)) && !effects.some((e) => e.type === 'damage')) return false;
  if (isChargeFlightAbility(ability) || getPathSpec(ability) || (ability as any).usesPath) return false;
  return true;
}

/** An ability that makes a token (e.g. Stone Wall, Mushroom Sprouting, Pitch Camp): the computer can use its tokens. */
export const isTokenMakingAbility = (ability: CardAbility): boolean =>
  ((ability.effects || []) as any[]).some((e) => e.type === 'createToken');

/**
 * Whether a token ability's own limit on how many of its tokens may already be in play is reached (e.g. Stone Wall: "If
 * you have no Obstructing Wall token in play"), read as the game reads it: { if: 'noFriendlyToken:X' } (none) or
 * { if: 'friendlyTokensAtMost:X:N' } (N or fewer). The game refuses it then, so the computer doesn't pick it.
 */
export function isTokenLimitReached(ability: CardAbility, board: Board, me: PlayerId): boolean {
  const eff: any = ((ability.effects || []) as any[]).find((e) => e.type === 'createToken');
  if (!eff || typeof eff.if !== 'string') return false;
  const atMost = eff.if.match(/^friendlyTokensAtMost:[^:]+:(\d+)$/);
  const max = eff.if.startsWith('noFriendlyToken:') ? 0 : atMost ? parseInt(atMost[1], 10) : Infinity;
  const owned = Object.values(board).filter((u) => u.owner === me && u.card.id === eff.token).length;
  return owned > max;
}

export const isAttackAbility = (ability: CardAbility): boolean =>
  Boolean(ability.tags?.includes('melee')) ||
  ((ability.effects || []) as any[]).some((e) => e.type === 'damage' && e.target !== 'self' && e.area !== 'self') ||
  isPromotedAbilityProvider(ability);

/** Roughly whether an attack could reach an enemy from here (the engine checks for real once it is chosen). */
export function attackCouldReach(ability: CardAbility, hex: string, board: Board, me: PlayerId): boolean {
  const nearest = distanceToNearestEnemy(hex, board, me);
  if (!isFinite(nearest)) return false;
  if (!isTargetedAbility(ability)) {
    // Centred on the unit (e.g. Sunburst): an enemy next to it
    return getSurroundingHexes(hex).some((h) => board[h] && board[h].owner !== me);
  }
  const max = Array.isArray(ability.range) ? ability.range[ability.range.length - 1] : ability.tags?.includes('melee') ? 1 : 2;
  // Promoted-ability providers and straight lines may reach further than listed: try them when anything is near
  return nearest <= Math.max(max, isPromotedAbilityProvider(ability) ? 2 : max) + 1;
}

export type CpuAction =
  | { kind: 'ability'; ability: CardAbility }
  | { kind: 'move'; to: string }
  | { kind: 'end' };

/**
 * One action for the unit taking the turn: an attack most of the time when one could land, otherwise a step toward
 * the nearest enemy, another ability (including one that makes a token), or the end of its turn.
 */
export function chooseCpuAction(
  unit: BattlefieldUnit,
  hex: string,
  board: Board,
  usable: CardAbility[],
  canMove: boolean,
  random: () => number
): CpuAction {
  const me = unit.owner;
  const attacks = usable.filter((a) => isAttackAbility(a) && attackCouldReach(a, hex, board, me));
  // (anything else with no target, and abilities that make a token, aimed at a tile: see chooseCpuTarget)
  const others = usable.filter((a) => !isAttackAbility(a) && (!isTargetedAbility(a) || isTokenMakingAbility(a)));
  const nearest = distanceToNearestEnemy(hex, board, me);
  const steps = canMove ? getSurroundingHexes(hex).filter((h) => !board[h]) : [];
  const closer = steps.filter((h) => distanceToNearestEnemy(h, board, me) < nearest);

  if (attacks.length > 0 && random() < CPU_ATTACK_CHANCE) return { kind: 'ability', ability: attacks[Math.floor(random() * attacks.length)] };
  if (closer.length > 0 && nearest > 1 && random() < CPU_APPROACH_CHANCE) return { kind: 'move', to: closer[Math.floor(random() * closer.length)] };
  const options: CpuAction[] = [
    ...attacks.map((a) => ({ kind: 'ability' as const, ability: a })),
    ...others.map((a) => ({ kind: 'ability' as const, ability: a })),
    ...(nearest > 1 ? closer : steps).map((to) => ({ kind: 'move' as const, to }))
  ];
  if (options.length === 0) return { kind: 'end' };
  return options[Math.floor(random() * options.length)];
}

/**
 * Which of the legal target tiles to click: for a heal, a damaged friendly unit; for an attack on a unit, an enemy; for
 * a tile, the one with the most enemies on and around it (fewest friendly units). Null when nothing is worth it.
 */
export function chooseCpuTarget(
  ability: CardAbility,
  legal: string[],
  board: Board,
  me: PlayerId,
  random: () => number
): string | null {
  if (legal.length === 0) return null;
  const effects = (ability.effects || []) as any[];
  const heals = effects.some((e) => e.type === 'heal' && e.target === 'friendlyTarget');
  const friendlyOnly = ability.target === 'friendlyUnit';
  if (heals || friendlyOnly) {
    const allies = legal.filter((h) => board[h] && board[h].owner === me);
    const hurt = allies.filter((h) => board[h].damageCounters > 0);
    const pool = heals ? hurt : allies;
    return pool.length ? pool[Math.floor(random() * pool.length)] : null;
  }
  const scored = legal.map((h) => {
    const around = [h, ...getSurroundingHexes(h)];
    const enemies = around.filter((t) => board[t] && board[t].owner !== me).length;
    const allies = around.filter((t) => board[t] && board[t].owner === me).length;
    const onEnemy = board[h] && board[h].owner !== me ? 3 : 0;
    const onAlly = board[h] && board[h].owner === me ? -5 : 0;
    return { h, score: onEnemy + onAlly + enemies - allies * 0.5 + random() * 0.5 };
  });
  scored.sort((a, b) => b.score - a.score);
  // An attack with nothing hostile at the best spot isn't worth it, except one that only needs an empty tile (e.g. a move)
  const best = scored[0];
  const needsEnemy = isAttackAbility(ability) && ability.target !== 'emptyTile';
  if (needsEnemy && best.score < 1) return null;
  return best.h;
}

/** A path for a charge, how many enemies it goes over, and how good it is. */
export interface CpuChargePlan {
  path: string[];
  enemies: number;
  score: number;
}

/**
 * The best path for a charge from this tile (e.g. Mounted Charge), out of every legal one: over the most enemies, then
 * one that defeats them, then keeping off its own side's units. Null when none goes over an enemy.
 * Only for matches that let the computer charge (see the campaign's levels in data/story).
 */
export function planCpuCharge(
  ability: CardAbility,
  unit: BattlefieldUnit,
  hex: string,
  board: Board,
  random: () => number
): CpuChargePlan | null {
  const spec = getChargeFlightSpec(ability, unit);
  let best: CpuChargePlan | null = null;
  const scorePath = (path: string[]) => {
    let enemies = 0;
    let score = random() * 0.5; // (equal paths: any of them)
    path.slice(0, -1).forEach((h) => {
      const over = board[h];
      if (!over) return;
      if (over.owner === unit.owner) {
        if (!spec.damageEnemiesOnly) score -= 8;
        return;
      }
      if (over.card.isWall || over.card.type === 'token') {
        score += 1;
        return;
      }
      enemies += 1;
      score += 10;
      if (over.card.hp - over.damageCounters + over.armour <= spec.damage) score += 5;
    });
    if (enemies > 0 && (!best || score > best.score)) best = { path, enemies, score };
  };
  const draw = (path: string[]) => {
    if (validateChargeFlightPath(hex, path, spec, board).valid) scorePath(path);
    getNextChargeFlightHexes(hex, path, spec, board).forEach((h) => draw([...path, h]));
  };
  draw([]);
  return best;
}

/** The step to a surrounding tile that sets up the best charge from there, when it beats charging from here. */
export function planCpuStepToCharge(
  ability: CardAbility,
  unit: BattlefieldUnit,
  hex: string,
  board: Board,
  here: CpuChargePlan | null,
  random: () => number
): string | null {
  const { [hex]: _moving, ...others } = board;
  let best: { to: string; plan: CpuChargePlan } | null = null;
  for (const to of getSurroundingHexes(hex)) {
    if (board[to]) continue;
    const plan = planCpuCharge(ability, unit, to, { ...others, [to]: unit }, random);
    if (plan && plan.enemies > (here?.enemies ?? 0) && (!best || plan.score > best.plan.score)) best = { to, plan };
  }
  return best ? best.to : null;
}

/** Which unit takes the computer's turn: one with AP, more likely the closer it is to an enemy. */
export function chooseCpuUnit(candidates: string[], board: Board, me: PlayerId, random: () => number): string | null {
  if (candidates.length === 0) return null;
  const weights = candidates.map((h) => 1 / (1 + Math.max(0, distanceToNearestEnemy(h, board, me) - 1)));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = random() * total;
  for (let i = 0; i < candidates.length; i++) {
    r -= weights[i];
    if (r <= 0) return candidates[i];
  }
  return candidates[candidates.length - 1];
}
