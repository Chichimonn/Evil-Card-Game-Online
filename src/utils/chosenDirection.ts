import { BattlefieldUnit } from '../types/game';
import { CUBE_DIRECTIONS, cubeToOffset, getHexMovementDirection, getSurroundingHexes, offsetToCube, parseHexId, toHexId } from './hexGridMath';
import { getUnitPassives } from './unitPassives';
import { isUnitMovementDisabled } from './turnRestrictions';

/**
 * Units that travel by themselves in a chosen direction (e.g. the Cyclone token's True Force of Nature): a direction is
 * chosen as the unit enters, unless whatever created it chose one already (its chosenDirection, an index in
 * CUBE_DIRECTIONS), and at the start of each player's turn it moves that way:
 *   { type: 'chooseDirection', when: 'enters' },
 *   { type: 'moveInChosenDirection', distance: 1, damageToBlockingUnit, diesAtBoundary }
 */
export function needsDirectionChosen(unit: BattlefieldUnit): boolean {
  return unit.chosenDirection === undefined && getUnitPassives(unit).some((p) => (p.effects || []).some((e: any) => e.type === 'chooseDirection'));
}

/** The directions a unit on this tile can be sent in, by the tile each leads to. */
export const getDirectionChoices = (hex: string): { hex: string; direction: number }[] =>
  getSurroundingHexes(hex)
    .map((h) => ({ hex: h, direction: getHexMovementDirection(hex, h) }))
    .filter((c): c is { hex: string; direction: number } => c.direction !== null);

export type ChosenDirectionMove =
  | { kind: 'move'; to: string; source: string }
  | { kind: 'blocked'; by: string; damage: number; source: string }
  | { kind: 'dies'; source: string };

/** What a unit's turn-start move in its chosen direction comes to on this board, or null if it doesn't make one. */
export function getChosenDirectionMove(
  unit: BattlefieldUnit,
  hex: string,
  board: Record<string, BattlefieldUnit>
): ChosenDirectionMove | null {
  if (unit.chosenDirection === undefined || isUnitMovementDisabled(unit)) return null;
  for (const p of getUnitPassives(unit)) {
    const eff: any = (p.effects || []).find((e: any) => e.type === 'moveInChosenDirection');
    const at = parseHexId(hex);
    const dir = CUBE_DIRECTIONS[unit.chosenDirection];
    if (!eff || !at || !dir) continue;
    const c = offsetToCube(at.col, at.rowIdx);
    const o = cubeToOffset(c.q + dir.dq, c.r + dir.dr);
    if (o.col < 0 || o.col > 7 || o.rowNum < 1 || o.rowNum > 6) return eff.diesAtBoundary ? { kind: 'dies', source: p.name } : null;
    const to = toHexId(o.col, o.rowNum);
    return board[to]
      ? { kind: 'blocked', by: to, damage: eff.damageToBlockingUnit || 0, source: p.name }
      : { kind: 'move', to, source: p.name };
  }
  return null;
}
