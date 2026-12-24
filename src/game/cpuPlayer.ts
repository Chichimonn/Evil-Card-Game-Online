import { CardAbility } from '../types/card';
import { BattlefieldUnit, PlayerId } from '../types/game';
import { getHexDistance } from '../utils/hexGridMath';

/** Small checks shared by the computer opponent's two halves: cpuBrain (its units) and cpuDeck (its cards). */

type Board = Record<string, BattlefieldUnit>;

const enemyHexes = (board: Board, me: PlayerId) => Object.keys(board).filter((h) => board[h].owner !== me && !board[h].card.isWall);

/** Distance from a tile to the nearest enemy of `me` (Infinity when there are none). */
export const distanceToNearestEnemy = (hex: string, board: Board, me: PlayerId): number =>
  enemyHexes(board, me).reduce((best, h) => Math.min(best, getHexDistance(hex, h)), Infinity);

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
