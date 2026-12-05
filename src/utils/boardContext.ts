import { BattlefieldUnit, PlayerId } from '../types/game';
import { isTileScorched } from './hexGridMath';

/**
 * A read-only snapshot of board-wide state that rules deep inside the damage math need but aren't passed (e.g. "units
 * on scorched tiles", "the first ranged attack against this unit each turn"). App.tsx refreshes it on every render.
 */
interface BoardContext {
  scorchedTiles: Record<string, unknown>;
  unitsOnBoard: Record<string, BattlefieldUnit>;
  turnNumber: number;
  // The unit each player chose to take their last turn (rules: "took the last turn"), and each player's hand size
  lastTurnUnitIds?: Record<PlayerId, string | null>;
  handSizes?: Record<PlayerId, number>;
  // Units in play but off the board for now (e.g. Bounce Up High)
  offBoardUnits?: BattlefieldUnit[];
}

let context: BoardContext = { scorchedTiles: {}, unitsOnBoard: {}, turnNumber: 0 };

export function setBoardContext(next: BoardContext) {
  context = next;
}

export const getCurrentTurnNumber = (): number => context.turnNumber;

export const getCurrentScorchedTiles = (): Record<string, unknown> => context.scorchedTiles;

export const getCurrentUnitsOnBoard = (): Record<string, BattlefieldUnit> => context.unitsOnBoard;

/** Whether this unit took its controller's last turn (rules: "Took the last turn"). */
export const tookLastTurn = (unit: BattlefieldUnit): boolean => context.lastTurnUnitIds?.[unit.owner] === unit.instanceId;

/** How many units a player controls: on the board (tokens too), carried by another unit, or off the board for now. */
export const countUnitsControlledBy = (player: PlayerId): number =>
  [
    ...Object.values(context.unitsOnBoard).flatMap((u) => (u.carriedUnit ? [u, u.carriedUnit.unit] : [u])),
    ...(context.offBoardUnits || [])
  ].filter((u) => u.owner === player).length;

export const getHandSize = (player: PlayerId): number => context.handSizes?.[player] ?? 0;

/** Whether a tile is scorched right now (a scorched-tile entry, or next to a Raging Bonfire). */
export function isHexScorchedNow(hexId: string | null | undefined, units?: Record<string, BattlefieldUnit>): boolean {
  if (!hexId) return false;
  return isTileScorched(hexId, units || context.unitsOnBoard, context.scorchedTiles as any);
}

/**
 * Counts kept through the match that no single unit holds (saved with the game, see GameState.tallies):
 *   knockbacks: how many times knockback has been applied to a unit this turn (e.g. Super Rebound), by turn number
 *   drawn: the cards each player has drawn this turn, loot included (e.g. Coinpurse Swing)
 *   nonTokenDeaths: the turns on which a player's non-token unit died, and whose turn it was (e.g. Commandeer the
 *     Bounty: "if a friendly non-token unit died during your opponent's last turn"), the last few only
 */
export interface MatchTallies {
  turn: number;
  knockbacks: number;
  drawn: Record<PlayerId, number>;
  nonTokenDeaths: Record<PlayerId, { turn: number; duringTurnOf: PlayerId }[]>;
}

const emptyTallies = (turn: number, deaths?: MatchTallies['nonTokenDeaths']): MatchTallies => ({
  turn,
  knockbacks: 0,
  drawn: { player1: 0, player2: 0 },
  nonTokenDeaths: deaths || { player1: [], player2: [] }
});

let tallies: MatchTallies = emptyTallies(0);

// (the per-turn counts start again on a new turn; the deaths carry over)
const talliesFor = (turn: number): MatchTallies => {
  if (tallies.turn !== turn) tallies = emptyTallies(turn, tallies.nonTokenDeaths);
  return tallies;
};

export const getMatchTallies = (): MatchTallies => talliesFor(context.turnNumber);
export const setMatchTallies = (next: MatchTallies | null | undefined) => {
  tallies = next ? { ...emptyTallies(next.turn, next.nonTokenDeaths), ...next } : emptyTallies(0);
};

/** Knockback was applied to a unit (whether or not anything stopped it from moving). */
export function recordKnockbackApplied(turn: number) {
  talliesFor(turn).knockbacks += 1;
}
export const getKnockbacksThisTurn = (): number => talliesFor(context.turnNumber).knockbacks;

export function recordCardsDrawn(player: PlayerId, count: number, turn: number) {
  if (count > 0) talliesFor(turn).drawn[player] += count;
}
export const getCardsDrawnThisTurn = (player: PlayerId): number => talliesFor(context.turnNumber).drawn[player];

export function recordNonTokenDeath(player: PlayerId, turn: number, duringTurnOf: PlayerId) {
  const t = talliesFor(turn);
  t.nonTokenDeaths = { ...t.nonTokenDeaths, [player]: [...t.nonTokenDeaths[player], { turn, duringTurnOf }].slice(-6) };
}
/** Whether one of this player's non-token units died during their opponent's last turn (the turn before this one). */
export function friendlyNonTokenDiedDuringOpponentsLastTurn(player: PlayerId): boolean {
  const opponent: PlayerId = player === 'player1' ? 'player2' : 'player1';
  const deaths = talliesFor(context.turnNumber).nonTokenDeaths[player];
  // (their last turn: the latest turn before this one on which it was their turn, as far as the records show)
  return deaths.some((d) => d.duringTurnOf === opponent && d.turn === context.turnNumber - 1);
}
