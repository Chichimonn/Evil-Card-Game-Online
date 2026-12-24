import { cpuUnitPool, MAX_ALIKE, unitCost } from '../game/endless';
import type { CardItem } from '../types/card';
import { DECK_SIZE, MAX_COPIES } from '../utils/deckText';
import { nameHasWord } from '../utils/unitClasses';
import { isCreature } from './creatures';
import type { StoryChoice, StoryLevel, StoryLine, StoryMap, StoryWave } from './story';
import { ONWARD_LINES } from './storyOnward';
import { getOnwardPool, makeHarder } from './storyOnwardBattles';
import { addCards, addKills, markNew, saveCampaign, type CampaignRun, type StoryDeckEntry } from './storyDeck';
import { countLevels, rollStock, type ShopPlace, type StoryShop } from './storyShop';

/** What there is to do in a town. */
export type TownPlace = 'shop' | 'tavern' | 'fortune' | 'guild' | 'trade';

/**
 * A town on the map (see StoryLevel's town). The player has time for some of what's there, each once, then has to finish another
 * level before they can do more. A night at the tavern takes all the time there is.
 */
export interface StoryTown {
  background: string; // by day (a picture's path)
  night: string;
  time: number; // how many things there's time for
  welcome: string; // said over the choices, with all that time left
  more: string; // and with only one thing left
  leave: string; // the choice to do nothing (more)
  places: Record<TownPlace, string>; // what each choice is called
  shop: StoryShop;
  // (evening: up to when a friend of theirs, picked at random, is hit, and says so. Then whoever did it, picked at random too.)
  tavern: { evening: StoryLine[]; hit: string; foe: string; morning: string; won: string };
  fortune: { keeper: string; welcome: string; offer: string; told: string; refused: string };
  guild: StoryLine[];
  trade: { keeper: string };
}

/** The player's time in a town, since they last finished a level. */
export interface TownVisit {
  at: number; // how many levels they had finished (see countLevels)
  left: number; // how many things there's still time for
  done: TownPlace[];
  offers?: ShopPlace[]; // what the trading post has
}

/** The tavern's brawl, once it's over, until the player has come to. */
export interface BrawlResult {
  level: string; // the town's id
  won: boolean;
  foe: string; // its card id
}

export const FORTUNE_PRICE = 10;
export const FORTUNES = 3;
const FORTUNE_CARDS = 4;
export const TRADE_PRICE = 3; // cards given for one
const MOST_AP_TO_TRADE_FOR = 3;
export const BRAWL_GOLD = 3;

/** The player's time in a town as it stands: all of it, if they've finished a level since they were last there. */
export function getVisit(run: CampaignRun, level: StoryLevel, levels: StoryLevel[]): TownVisit {
  const at = countLevels(run, levels);
  const visit = run.towns?.[level.id];
  return visit?.at === at ? visit : { at, left: level.town?.time ?? 0, done: [] };
}

/** Whether there's no time left there until the player finishes another level. */
export const isTownClosed = (run: CampaignRun, level: StoryLevel, levels: StoryLevel[]): boolean =>
  Boolean(level.town) && getVisit(run, level, levels).left === 0;

/** The player has come to a town: the roads past it are open. */
export const enterTown = (run: CampaignRun, level: StoryLevel): CampaignRun =>
  run.completed.includes(level.id) ? run : saveCampaign({ ...run, completed: [...run.completed, level.id] });

/** The player does one of the things there. */
export function spendTime(before: CampaignRun, level: StoryLevel, levels: StoryLevel[], place: TownPlace, allCards: CardItem[]): CampaignRun {
  const run = enterTown(before, level);
  const visit = getVisit(run, level, levels);
  return saveCampaign({
    ...run,
    towns: {
      ...run.towns,
      [level.id]: {
        ...visit,
        left: place === 'tavern' ? 0 : Math.max(0, visit.left - 1),
        done: [...visit.done, place],
        ...(place === 'trade' ? { offers: rollStock({}, run, allCards, Math.random, { mostAp: MOST_AP_TO_TRADE_FOR }) } : {})
      }
    }
  });
}

// ---- The tavern ----

// Who picks a fight: any basic human the computer can play, but not one the player has as many of as a deck can hold
const getFoes = (run: CampaignRun, allCards: CardItem[]): CardItem[] => {
  const humans = cpuUnitPool(allCards).filter((c) => c.basic && !c.sittingOut && !c.storyOnly && !isCreature(c) && !(c.id in ONWARD_LINES));
  const wanted = humans.filter((c) => (run.owned.find((e) => e.cardId === c.id)?.count ?? 0) < MAX_COPIES);
  return wanted.length > 0 ? wanted : humans;
};

/** The conversation at a town: the first time, what's written for it, then always the choice of what to do. */
export function townDialogue(
  level: StoryLevel,
  run: CampaignRun,
  levels: StoryLevel[],
  allCards: CardItem[],
  random: () => number = Math.random
): StoryLine[] {
  const town = level.town!;
  const pick = <T,>(list: T[]): T => list[Math.floor(random() * list.length)];
  const { left, done } = getVisit(run, level, levels);
  const ally = pick(Object.keys(ONWARD_LINES));
  const foe = pick(getFoes(run, allCards)).id;
  const { tavern, fortune } = town;
  const lines: Record<TownPlace, StoryLine[]> = {
    shop: [],
    trade: [],
    fortune: [{ speaker: fortune.keeper, side: 'right', text: fortune.welcome }],
    guild: town.guild,
    tavern: [
      ...tavern.evening,
      { speaker: ally, side: 'left', text: tavern.hit },
      // (on the player's own side: far too close)
      { speaker: foe, side: 'left', text: tavern.foe }
    ]
  };
  const choices: StoryChoice[] = (Object.keys(town.places) as TownPlace[]).map((place) => ({
    label: town.places[place],
    lines: lines[place],
    visits: place,
    ...(place === 'tavern' ? { brawl: { ally, foe } } : {}),
    // (one quest at a time, and no trading away cards their deck needs)
    ...(done.includes(place) || (place === 'guild' && run.quest) || (place === 'trade' && !canTrade(run)) ? { closed: true } : {})
  }));
  return [
    ...(run.completed.includes(level.id) ? [] : level.dialogue ?? []),
    { text: left < town.time ? town.more : town.welcome, ...(run.completed.includes(level.id) ? {} : { background: town.background }), choices: [...choices, { label: town.leave, lines: [] }] }
  ];
}

/** The brawl: one of the player's friends against whoever picked the fight. */
export const getBrawl = (level: StoryLevel, { ally, foe }: { ally: string; foe: string }): StoryLevel => ({
  ...level,
  background: level.town!.night,
  battle: { waves: [[{ cardId: foe, count: 1 }]], allies: [ally], brawl: true }
});

/** The brawl is over. What came of it waits until the player has come to (see collectBrawl). */
export function finishBrawl(run: CampaignRun, level: StoryLevel, won: boolean, kills: Record<string, number>): CampaignRun {
  const wave = level.battle?.waves?.[0];
  const foe = Array.isArray(wave) && wave[0] && 'cardId' in wave[0] ? wave[0].cardId : '';
  return saveCampaign({ ...run, inBattle: undefined, kills: addKills(run.kills, kills), brawlResult: { level: level.id, won, foe } });
}

/** What's said the morning after. */
export const morningAfter = (town: StoryTown, { won }: BrawlResult): StoryLine[] => [
  { text: town.tavern.morning },
  ...(won ? [{ text: town.tavern.won }] : [])
];

/** The player finds what they won, if they did. */
export function collectBrawl(run: CampaignRun): CampaignRun {
  if (!run.brawlResult) return run;
  const { won, foe } = run.brawlResult;
  if (!won) return saveCampaign({ ...run, brawlResult: undefined });
  const isFull = (run.owned.find((e) => e.cardId === foe)?.count ?? 0) >= MAX_COPIES;
  const cards: StoryDeckEntry[] = foe && !isFull ? [{ cardId: foe, count: 1 }] : [];
  return saveCampaign({
    ...run,
    brawlResult: undefined,
    owned: addCards(run.owned, cards),
    untouched: markNew(run, cards.map((e) => e.cardId)),
    ...(cards.length > 0 ? { newCards: cards } : {}),
    gold: (run.gold ?? 0) + BRAWL_GOLD,
    newGold: { waves: 0, overkills: 0, lost: 0, found: BRAWL_GOLD }
  });
}

// ---- The fortune teller ----

/** The fortunes to choose from: what the next shop could have for sale. */
export const rollFortunes = (run: CampaignRun, allCards: CardItem[], random: () => number = Math.random): string[][] =>
  Array.from({ length: FORTUNES }, () => rollStock({}, run, allCards, random, { places: FORTUNE_CARDS }).flatMap((p) => p.cardId ?? []));

/** The player pays to be told that a fortune is theirs: the next shop they come to has those cards. */
export const buyFortune = (run: CampaignRun, cards: string[]): CampaignRun =>
  (run.gold ?? 0) < FORTUNE_PRICE ? run : saveCampaign({ ...run, gold: run.gold! - FORTUNE_PRICE, fortune: cards });

// ---- The guild hall ----

/** Where a quest can be: the "Onward!" places the player has been to, or could go to now. */
export function getQuestPlaces(run: CampaignRun, map: StoryMap): StoryLevel[] {
  const been = (id: string) => run.completed.includes(id);
  return map.levels.filter((l) => l.onward && (been(l.id) || map.roads?.some(([a, b]) => (a === l.id && been(b)) || (b === l.id && been(a)))));
}

export function takeQuest(run: CampaignRun, map: StoryMap, random: () => number = Math.random): CampaignRun {
  const places = getQuestPlaces(run, map);
  if (run.quest || places.length === 0) return run;
  return saveCampaign({ ...run, quest: places[Math.floor(random() * places.length)].id });
}

/** A quest's battle: in each wave, one of the enemies makes way for one a Threat Level higher. */
export const getQuestBattle = (battle: StoryLevel['battle'], area: string, allCards: CardItem[], random: () => number = Math.random): StoryLevel['battle'] =>
  battle && { ...battle, waves: battle.waves?.map((wave) => (Array.isArray(wave) ? makeHarder(wave, getOnwardPool(area, allCards), random) : wave)) };

/**
 * Who comes along on the player's next quest: the avatar of the last of the hardest fights they won (see StoryLevel's hardFight)
 * who hasn't yet. None, if there isn't one, or they have as many of them as a deck can hold. levels: every map's.
 */
export function getCompanion(run: CampaignRun, levels: StoryLevel[], allCards: CardItem[]): string | undefined {
  return run.completed
    .filter((id) => !run.declined?.includes(id))
    .flatMap((id) => levels.find((l) => l.id === id && l.hardFight)?.battle?.waves ?? [])
    .flatMap((wave) => (Array.isArray(wave) ? wave.flatMap((e) => ('cardId' in e ? [e.cardId] : [])) : []))
    .filter((id) => nameHasWord(allCards.find((c) => c.id === id), 'Avatar'))
    .reverse()
    .find((id) => !run.companions?.includes(id) && (run.owned.find((e) => e.cardId === id)?.count ?? 0) < MAX_COPIES);
}

/**
 * A quest's level with a beaten enemy who's there on the same quest: they join the player, for good and in the battle ahead. To
 * make up for it, there's one more basic unit of the area's in each wave.
 */
export function withCompanion(level: StoryLevel, companion: string, allCards: CardItem[], random: () => number = Math.random): StoryLevel {
  const basics = getOnwardPool(level.onward ?? '', allCards).filter((c) => unitCost(c) === 1);
  const oneMore = (wave: StoryWave): StoryWave => {
    if (!Array.isArray(wave)) return { ...wave, threat: wave.threat + 1 };
    const free = basics.filter((c) => wave.reduce((sum, e) => sum + ('cardId' in e && e.cardId === c.id ? e.count : 0), 0) < MAX_ALIKE);
    return free.length > 0 ? [...wave, { cardId: free[Math.floor(random() * free.length)].id, count: 1, extra: true }] : wave;
  };
  return {
    ...level,
    companion,
    dialogue: [
      ...(level.dialogue ?? []),
      { speaker: companion, side: 'right', text: 'What are you doing here?' },
      { anyOf: Object.keys(ONWARD_LINES), side: 'left', text: 'We could ask you the same!' },
      { speaker: companion, text: 'Were we given the same quest? Fine, I’ll join you. At least for now.', gives: [{ cardId: companion, count: 1 }] }
    ],
    battle: level.battle && { ...level.battle, allies: [companion], waves: level.battle.waves?.map(oneMore) }
  };
}

// ---- The trading post ----

/** Whether the player has enough cards to trade: they always need a whole deck. */
export const canTrade = (run: CampaignRun): boolean => run.owned.reduce((sum, e) => sum + e.count, 0) - TRADE_PRICE + 1 >= DECK_SIZE;

/**
 * Gives three of the player's cards (card ids, one for each copy) for one of the trading post's. Copies in their deck only go once
 * there are no others, and the deck is made up to its size again: with the new card first, then any others they have.
 */
export function tradeFor(run: CampaignRun, townId: string, index: number, given: string[], random: () => number = Math.random): CampaignRun {
  const visit = run.towns?.[townId];
  const offer = visit?.offers?.[index];
  const cardId = offer?.cardId;
  const countIn = (list: StoryDeckEntry[], id: string) => list.find((e) => e.cardId === id)?.count ?? 0;
  if (!visit || !offer || !cardId || offer.sold || given.length !== TRADE_PRICE || !canTrade(run)) return run;
  if (countIn(run.owned, cardId) >= MAX_COPIES || given.some((id) => given.filter((g) => g === id).length > countIn(run.owned, id))) return run;
  const left = run.owned.map((e) => ({ ...e, count: e.count - given.filter((id) => id === e.cardId).length })).filter((e) => e.count > 0);
  const owned = addCards(left, [{ cardId, count: 1 }]);
  let deck = run.deck.map((e) => ({ ...e, count: Math.min(e.count, countIn(owned, e.cardId)) })).filter((e) => e.count > 0);
  const size = (list: StoryDeckEntry[]) => list.reduce((sum, e) => sum + e.count, 0);
  for (let missing = size(run.deck) - size(deck); missing > 0; missing--) {
    const spare = owned.flatMap((e) => Array<string>(Math.max(0, e.count - countIn(deck, e.cardId))).fill(e.cardId));
    if (spare.length === 0) break;
    deck = addCards(deck, [{ cardId: spare.includes(cardId) ? cardId : spare[Math.floor(random() * spare.length)], count: 1 }]);
  }
  return saveCampaign({
    ...run,
    owned,
    deck,
    untouched: markNew(run, [cardId]).filter((id) => countIn(owned, id) > 0),
    towns: { ...run.towns, [townId]: { ...visit, offers: visit.offers!.map((p, i) => (i === index ? { ...p, sold: true } : p)) } }
  });
}
