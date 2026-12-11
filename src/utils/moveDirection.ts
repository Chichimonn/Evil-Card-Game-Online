import { BattlefieldUnit } from '../types/game';
import { getHexMovementDirection } from './hexGridMath';

/**
 * Records the direction a unit entered its tile by a move: the last step of the move (fromHex, then path, the tiles in
 * the order it went through them), into the tile it ends on (the path's last tile unless given). Read by "the direction
 * this unit last moved this turn" (e.g. Azure-Hot Point, Nine Eyes) through getLastMoveDirection.
 */
export function withEntryDirection(
  unit: BattlefieldUnit,
  fromHex: string | undefined,
  path: string[],
  turnNumber: number,
  endHex: string = path[path.length - 1]
): BattlefieldUnit {
  const full = [...(fromHex ? [fromHex] : []), ...path];
  const idx = full.lastIndexOf(endHex);
  if (idx <= 0) return unit;
  // (the last tile before it that isn't the same tile)
  let i = idx - 1;
  while (i >= 0 && full[i] === endHex) i--;
  if (i < 0) return unit;
  const dir = getHexMovementDirection(full[i], endHex);
  return dir === null ? unit : { ...unit, enteredFrom: { turn: turnNumber, hex: endHex, dir } };
}

/**
 * The direction this unit last moved this turn: the way it entered the tile it's on now, by a move this turn (null if it
 * hasn't moved this turn, or has since been put on another tile without moving, e.g. knocked back or placed).
 */
export function getLastMoveDirection(unit: BattlefieldUnit | null | undefined, hex: string | null | undefined, turnNumber: number): number | null {
  const e = unit?.enteredFrom;
  if (!e || !hex || e.turn !== turnNumber || e.hex !== hex) return null;
  return e.dir;
}
