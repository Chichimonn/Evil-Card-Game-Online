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
