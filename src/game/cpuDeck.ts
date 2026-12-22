import { CardAbility, CardItem } from '../types/card';
import { BattlefieldUnit, PlayerId } from '../types/game';
import { getAllStraightLinesFromHex, getSurroundingHexes, isStraightLineAbility } from '../utils/hexGridMath';
import { checkFusionMaterials, countUnmetTributeSlots, getValidPromoteTargets, isBasicMaterialUnit } from '../utils/reinforceRules';
import { distanceToNearestEnemy } from './cpuPlayer';
import { homeRow } from './endless';

/**
 * How the computer plays a real deck (a campaign level with an enemy deck): what to do in the starting phase, when to
 * reinforce, draw or play an Assist from its hand, and which card. Like cpuPlayer, this only decides; App carries it out
 * through the same handlers a player's clicks use, so every rule applies to it as well.
 */

type Board = Record<string, BattlefieldUnit>;
type Random = () => number;

/** A card in hand to reinforce, and the tiles to click for it, in order. */
export interface CpuReinforcePlan {
  handIdx: number;
  clicks: string[];
  gain: number; // how much better off it leaves the computer's side
  rescues: boolean; // it promotes a unit that is about to die
}

const COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const MAX_UNITS = 6; // it saves its cards once it has this many units
const MIN_SETUP_UNITS = 3;
const LOW_HP = 8;
const FULL_HAND = 6;

const pick = <T,>(list: T[], random: Random): T => list[Math.floor(random() * list.length)];
const hpLeft = (u: BattlefieldUnit) => u.card.hp - u.damageCounters;
const strength = (hp: number, ap: number) => hp + ap * 6;
const unitStrength = (u: BattlefieldUnit) => strength(hpLeft(u), u.card.ap);
const isBasicCard = (c: CardItem) => c.basic === true || c.reinforce?.mode === 'basic' || !c.reinforce;

/** How many units a player has that count (tokens and walls don't). */
export const countUnits = (board: Board, player: PlayerId): number =>
  Object.values(board).filter((u) => u.owner === player && u.card.type !== 'token' && !u.card.isWall).length;

const freeBackRow = (board: Board, me: PlayerId, sealed: Set<string>) =>
  COLUMNS.map((c) => `${c}${homeRow(me)}`).filter((h) => !board[h] && !sealed.has(h));

/** Every worthwhile way to reinforce a card from this hand now, best first. */
export function planCpuReinforcements(hand: CardItem[], board: Board, me: PlayerId, sealed: Set<string>, random: Random): CpuReinforcePlan[] {
  const plans: CpuReinforcePlan[] = [];
  const free = freeBackRow(board, me, sealed);
  // (a basic unit or a Tribute goes on the back row: near the enemy more often than not)
  const backRowTile = () =>
    free
      .map((h) => ({ h, d: distanceToNearestEnemy(h, board, me) }))
      .map(({ h, d }) => ({ h, d: (isFinite(d) ? d : 0) + random() * 3 }))
      .sort((a, b) => a.d - b.d)[0]?.h;
  const onOwnSide = (h: string) => (me === 'player1' ? Number(h.slice(1)) <= 3 : Number(h.slice(1)) >= 4);
  const mine = countUnits(board, me);

  hand.forEach((card, handIdx) => {
    const add = (clicks: string[], gain: number, rescues = false) => plans.push({ handIdx, clicks, gain: gain + random() * 6, rescues });
    const mode = card.reinforce?.mode;
    const value = strength(card.hp, card.ap);
    // (choosing which passive it copies is only a window for the player: see Faceless King)
    if ((card.passives || []).some((p) => (p.effects || []).some((e: any) => e.type === 'copyPassive'))) return;

    if (mode === 'promote') {
      getValidPromoteTargets(card, board, me)
        .filter((h) => !sealed.has(h) && board[h].card.type !== 'token')
        .forEach((h) => {
          const gain = value - unitStrength(board[h]);
          if (gain > 0) add([h], gain, hpLeft(board[h]) <= LOW_HP);
        });
    } else if (mode === 'fusion') {
      const check = checkFusionMaterials(card, board, me);
      check.validCombinations.forEach((combo) => {
        // (it goes on the tile of the last one clicked)
        const last = combo.hexes.find((h) => !sealed.has(h));
        if (!last || mine - combo.hexes.length + 1 < 2) return;
        // (15: one strong unit is worth more than its parts, as only one takes each turn)
        const gain = value - combo.totalDamage - combo.hexes.reduce((n, h) => n + unitStrength(board[h]), 0) + 15 * combo.hexes.length;
        if (gain > 0) add([...combo.hexes.filter((h) => h !== last), last], gain);
      });
    } else if (mode === 'tribute') {
      const count = card.reinforce?.count || 2;
      const tile = backRowTile();
      const weakest = Object.keys(board)
        .filter((h) => board[h].owner === me && isBasicMaterialUnit(board[h]) && onOwnSide(h))
        .sort((a, b) => unitStrength(board[a]) - unitStrength(board[b]));
      if (!tile || mine - count + 1 < 2 || weakest.length < count) return;
      // The weakest ones that cover what it asks for
      const chosen: string[] = [];
      const unmet = (hexes: string[]) => countUnmetTributeSlots(card, hexes.map((h) => board[h]));
      weakest.forEach((h) => {
        if (chosen.length < count && unmet([...chosen, h]) <= count - chosen.length - 1) chosen.push(h);
      });
      if (chosen.length < count || unmet(chosen) > 0) return;
      const gain = value - chosen.reduce((n, h) => n + unitStrength(board[h]), 0) + 15 * count;
      if (gain > 0) add([...chosen, tile], gain);
    } else if (isBasicCard(card)) {
      const tile = backRowTile();
      // (another body matters most when there are few)
      if (tile) add([tile], value + (mine <= 2 ? 15 : mine >= MAX_UNITS - 1 ? -20 : 0) - 10);
    }
  });
  return plans.sort((a, b) => b.gain - a.gain);
}

export type CpuSetupChoice = { kind: 'reinforce'; plan: CpuReinforcePlan } | { kind: 'cycle'; indices: number[] } | { kind: 'start' };

/**
 * The computer's turn in the starting phase. It puts units out about as fast as the player does: once they choose Start,
 * it does too, as long as it has as many units as they do and at least a few.
 */
export function chooseCpuSetup(
  hand: CardItem[],
  board: Board,
  me: PlayerId,
  sealed: Set<string>,
  hasCycled: boolean,
  playerStarted: boolean,
  random: Random
): CpuSetupChoice {
  const mine = countUnits(board, me);
  const theirs = countUnits(board, me === 'player1' ? 'player2' : 'player1');
  const enough = playerStarted ? Math.max(MIN_SETUP_UNITS, Math.min(theirs, MAX_UNITS)) : MAX_UNITS;
  if (mine >= enough) return { kind: 'start' };
  // Too few basic units to begin with: the others go back for new cards, all but one
  if (!hasCycled && hand.filter(isBasicCard).length + mine < MIN_SETUP_UNITS) {
    const others = hand.map((c, i) => ({ c, i })).filter(({ c }) => !isBasicCard(c));
    const back = others.slice(hand.some(isBasicCard) ? 1 : 0).map(({ i }) => i);
    if (back.length > 0) return { kind: 'cycle', indices: back };
  }
  // (more units first: setting up is free, so it's the time to get them out)
  const plans = planCpuReinforcements(hand, board, me, sealed, random);
  const plan = plans.find((p) => mine >= MIN_SETUP_UNITS || isBasicCard(hand[p.handIdx])) ?? (mine === 0 ? plans[0] : undefined);
  return plan ? { kind: 'reinforce', plan } : { kind: 'start' };
}

/** Whether to reinforce now rather than do something else, and with what (null: not now). */
export function chooseCpuReinforce(
  hand: CardItem[],
  board: Board,
  me: PlayerId,
  sealed: Set<string>,
  canAttack: boolean,
  random: Random
): CpuReinforcePlan | null {
  const plans = planCpuReinforcements(hand, board, me, sealed, random);
  if (plans.length === 0) return null;
  const mine = countUnits(board, me);
  const theirs = countUnits(board, me === 'player1' ? 'player2' : 'player1');
  const rescue = plans.find((p) => p.rescues);
  const best = mine <= 1 ? plans.find((p) => !board[p.clicks[p.clicks.length - 1]]) ?? plans[0] : rescue ?? plans[0];
  let chance = canAttack ? 0.15 : 0.55;
  if (mine < theirs) chance += 0.2;
  if (rescue) chance += 0.3;
  // (its last unit: one more, or the battle is lost with it)
  if (mine <= 1) chance = 0.9;
  else if (mine >= MAX_UNITS && isBasicCard(hand[best.handIdx])) chance = 0;
  return random() < chance ? best : null;
}

/** Whether to draw a card now: mostly with a small hand and nobody in reach. */
export function shouldCpuDraw(handSize: number, canAttack: boolean, random: Random): boolean {
  if (handSize >= FULL_HAND) return false;
  return random() < (canAttack ? (handSize === 0 ? 0.2 : 0.05) : handSize <= 1 ? 0.5 : 0.2);
}

export interface CpuAssistPlan {
  handIdx: number;
  card: CardItem;
  ability: CardAbility;
  hex: string; // the back row tile it comes in on
}

/**
 * An Assist to play from hand (an attack that is sure to have an enemy in reach from an empty tile of its back row): a
 * melee one beside an enemy, or a straight-line one with an enemy first in line. Never its last basic units.
 */
export function chooseCpuAssist(hand: CardItem[], board: Board, me: PlayerId, sealed: Set<string>, random: Random): CpuAssistPlan | null {
  if (hand.filter(isBasicCard).length < 2 || random() >= 0.6) return null;
  const isEnemy = (h: string) => Boolean(board[h] && board[h].owner !== me && !board[h].card.isWall);
  const plans: CpuAssistPlan[] = [];
  hand.forEach((card, handIdx) => {
    const ability = (card.abilities || []).find((a) => a.tags?.includes('assist') && (a.effects || []).some((e: any) => e.type === 'damage'));
    if (!ability) return;
    freeBackRow(board, me, sealed).forEach((hex) => {
      const reaches = ability.tags?.includes('melee')
        ? getSurroundingHexes(hex).some(isEnemy)
        : isStraightLineAbility(ability) &&
          getAllStraightLinesFromHex(hex).some((line) => {
            const first = line.find((h) => board[h]);
            return Boolean(first && isEnemy(first));
          });
      if (reaches) plans.push({ handIdx, card, ability, hex });
    });
  });
  return plans.length > 0 ? pick(plans, random) : null;
}
