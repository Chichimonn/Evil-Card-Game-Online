import { CardItem } from '../types/card';
import { AirborneUnit, BattlefieldUnit, PlayerId } from '../types/game';
import { MatchTallies } from '../utils/boardContext';
import { checkVersionMatch } from '../version';

/** Bump when the shape below changes, so an old save (or an out-of-date opponent) is recognised. */
export const GAME_STATE_VERSION = 1;

/**
 * Everything a match needs to continue from where it is, as plain JSON. App.tsx builds it from its state
 * (captureGameState) and can load one back (loadGameState).
 *
 * Known gap (online play, Phase 6): it holds both players' hands and decks, and each turn's handoff sends all of it,
 * because the receiving game needs them to carry on (its abilities can make the other player draw, discard or loot).
 * The screen shows only your own hand and keeps the other player's private messages out of view, but someone reading
 * their browser's memory or network traffic could still see the opponent's cards. Closing that needs a trusted server
 * (or cryptographic card dealing), which this peer-to-peer design doesn't have.
 *
 * It holds the lasting match state only. Choices in progress (targeting, popups, prompts) are not part of it:
 * capture the game when nothing is open (see isGameStateStable in App.tsx), e.g. between actions or at turn end.
 */
/** The universal actions limited to once per turn across all of a player's units, for the turn named by key. */
export interface TurnUniversals {
  key: string; // `${player}:${turnCount}`
  draw?: boolean;
  reinforce?: boolean;
  tagTeam?: boolean;
}

/**
 * A Tag-Team under way ("Choose another friendly unit. That unit may immediately use up to 2AP worth of actions for
 * free... Then, this unit gains 1AP."): the partner acts with a temporary AP budget, then the commander's turn goes on.
 */
export interface TagTeamState {
  commanderInstanceId: string;
  commanderName: string;
  partnerInstanceId: string;
  partnerName: string;
  // The partner's own AP before the Tag-Team, put back after it (its own next turn is unaffected)
  partnerSavedAp: number;
  partnerSavedStartingAp?: number;
  budget: number;
}

export interface GameState {
  version: number;
  // Which game made it (see src/version.ts): a state from a different game version can't be continued here
  gameVersion: string;
  buildId: string;

  // Deterministic randomness and ids (see utils/rng): the same state plus the same actions gives the same game
  rngState: number;
  nextInstanceId: number;
  turnStartKey: number;

  // Pregame setup (Rule 5)
  gamePhase: 'setup' | 'playing';
  initialFirstPlayer: PlayerId;
  setupConsecutiveStarts: number;
  hasCycled: Record<PlayerId, boolean>;

  // Turn
  activePlayer: PlayerId;
  turnCount: number;
  consecutivePasses: number;
  lastTurnUnitIds: Record<PlayerId, string | null>;
  activeTurnUnitHex: string | null;
  // The once-per-turn universal actions (Draw, Reinforce, Tag-Team) used this turn by any of the player's units
  turnUniversals?: TurnUniversals | null;
  // A Tag-Team under way: the partner is acting (it is activeTurnUnitHex) for the commander, who carries on after
  tagTeam?: TagTeamState | null;

  // Cards and board
  hands: Record<PlayerId, CardItem[]>;
  decks: Record<PlayerId, CardItem[]>;
  graveyards: Record<PlayerId, CardItem[]>;
  unitsOnBoard: Record<string, BattlefieldUnit>;
  scorchedTiles: Record<string, { expiresOnTurnEndFor: PlayerId; casterPlayer: PlayerId; skipTurnEnds?: number }>;
  hexColors: Record<string, string>;
  // Units off the board for a while, by the tile they come back down on (e.g. Bounce Up High)
  airborneUnits?: Record<string, AirborneUnit>;
  // Knockbacks and draws this turn, and which turns non-token units died on (see utils/boardContext)
  tallies?: MatchTallies;

  // Result
  // Rule 8.1.1: victory is not checked until at least 1 unit has been killed
  unitKilled?: boolean;
  winner: PlayerId | 'draw' | null;
  victoryReason: string;
}

export function serializeGameState(state: GameState): string {
  return JSON.stringify(state);
}

/** Reads a saved game state. Throws if it isn't one, or was made by a different version of the game. */
export function parseGameState(json: string): GameState {
  const state = JSON.parse(json) as GameState;
  if (!state || typeof state !== 'object' || !state.unitsOnBoard || !state.hands) {
    throw new Error('Not a saved game state.');
  }
  if (state.version !== GAME_STATE_VERSION) {
    throw new Error(`Game state version ${state.version} does not match this game (version ${GAME_STATE_VERSION}).`);
  }
  const match = checkVersionMatch({ gameVersion: state.gameVersion, buildId: state.buildId });
  if (!match.ok) throw new Error(match.reason);
  return state;
}
