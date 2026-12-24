import type { CardItem } from '../types/card';
import { unitCost } from '../game/endless';
import type { StoryLevel, StoryLine } from './story';
import { addCards, addKills, markNew, rollReward, saveCampaign, type CampaignRun } from './storyDeck';

/**
 * An arena on the map: an Endless battle that the player always loses in the end, without it ending their campaign. Once they've
 * been (whatever they answered), its tile is closed until they've finished some more levels.
 */
export interface StoryArena {
  every: number; // how many levels the player has to finish between visits
  again: StoryLine[]; // what's said on every visit after the first
  paid: StoryLine[]; // what's said as they come to, with prize money coming
  unpaid: StoryLine[]; // and with none
}

/** The last battle in an arena, whose prize the player hasn't been given yet. */
export interface ArenaResult {
  level: string; // its id
  beaten: number; // the Threat Level of the enemies killed, altogether
  lost: number; // and of the player's units that died
  cards: { cardId: string; count: number }[]; // left by the enemies
}

/** The levels finished, not counting shops, arenas and towns. */
const countLevels = (run: CampaignRun, levels: StoryLevel[]): number =>
  run.completed.filter((id) => !levels.some((l) => l.id === id && (l.shop || l.arena || l.town))).length + (run.replayed ?? 0);

/** Whether the player has to finish more levels before they can come back. */
export const isArenaClosed = (run: CampaignRun, level: StoryLevel, levels: StoryLevel[]): boolean => {
  const at = run.arenas?.[level.id];
  return Boolean(level.arena) && at !== undefined && countLevels(run, levels) - at < level.arena!.every;
};

/** The player has given their answer: that's this visit used, and the roads past it are open. */
export const visitArena = (run: CampaignRun, level: StoryLevel, levels: StoryLevel[]): CampaignRun =>
  saveCampaign({
    ...run,
    completed: run.completed.includes(level.id) ? run.completed : [...run.completed, level.id],
    arenas: { ...run.arenas, [level.id]: countLevels(run, levels) }
  });

export const getPrize = ({ beaten, lost }: Pick<ArenaResult, 'beaten' | 'lost'>): number => Math.max(0, beaten - lost);

/**
 * The battle is over. What it's worth is settled now, and kept until the player has come to (see collectPrize). enemies and allies:
 * the cards of the units that died on each side.
 */
export function finishArena(
  before: CampaignRun,
  level: StoryLevel,
  allCards: CardItem[],
  { enemies, allies, kills }: { enemies: CardItem[]; allies: CardItem[]; kills: Record<string, number> },
  random: () => number = Math.random
): CampaignRun {
  const run: CampaignRun = { ...before, inBattle: undefined, kills: addKills(before.kills, kills) };
  const wave = enemies.map((c) => ({ cardId: c.id, count: 1 }));
  const { cards, points } = rollReward({ reward: { drops: 'chance' }, battle: { waves: [wave] } }, run, allCards, [], random);
  const threat = (cards: CardItem[]) => cards.reduce((sum, c) => sum + unitCost(c), 0);
  return saveCampaign({ ...run, points, arenaResult: { level: level.id, beaten: threat(enemies), lost: threat(allies), cards } });
}

/** The prize money and the cards are the player's. */
export function collectPrize(run: CampaignRun): CampaignRun {
  if (!run.arenaResult) return run;
  const { beaten, lost, cards } = run.arenaResult;
  const gold = getPrize({ beaten, lost });
  return saveCampaign({
    ...run,
    arenaResult: undefined,
    owned: addCards(run.owned, cards),
    untouched: markNew(run, cards.map((e) => e.cardId)),
    ...(cards.length > 0 ? { newCards: cards } : {}),
    ...(gold > 0 ? { gold: (run.gold ?? 0) + gold, newGold: { waves: 0, overkills: 0, lost: 0, arena: { beaten, lost } } } : {})
  });
}
