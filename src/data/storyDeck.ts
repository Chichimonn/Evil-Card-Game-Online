import type { CardItem } from '../types/card';
import type { StoryLevel } from './story';
import { MAX_COPIES } from '../utils/deckText';
import { getCardClasses, hasClass, nameHasWord } from '../utils/unitClasses';

/**
 * The deck a campaign starts with: the fixed cards below, then 8 different cards picked from the pool. After each pick,
 * 2 cards of other classes are cut from what's left of the pool, so later picks lean toward the classes already picked.
 */
export interface StoryDeckEntry {
  cardId: string;
  count: number;
}

const FIXED_CARDS: StoryDeckEntry[] = [
  { cardId: 'training_fighter', count: 3 },
  { cardId: 'peasant_fighter', count: 3 },
  { cardId: 'coward_knight', count: 3 },
  { cardId: 'braggart_knight', count: 3 },
  { cardId: 'foolish_mage', count: 3 },
  { cardId: 'show_off_mage', count: 3 },
  { cardId: 'shoddy_engineer', count: 2 }
];

// How many copies each pick goes in as, in the order they're picked
const PICK_COPIES = [3, 3, 3, 3, 2, 2, 2, 2];
const CUTS_PER_PICK = 2;

// The pool, by class (cards of one class match each other)
export const STARTING_POOL: Record<string, string[]> = {
  Knight: ['sentinel_knight', 'javelin_knight', 'bastion_knight', 'greatsword_knight', 'polearm_knight'],
  Fighter: ['spear_fighter', 'dual_sword_fighter', 'duelist_fighter', 'halberd_fighter', 'chain_whip_fighter'],
  Mage: ['amethyst_mage', 'dravite_mage', 'prismatic_mage'],
  Plunderer: ['musket_plunderer', 'twinaxe_plunderer', 'quartermaster_plunderer'],
  Lancer: ['shield_lancer', 'phalanx_lancer'],
  Assassin: ['poisonblade_assassin', 'cutthroat_assassin'],
  Wildcat: ['stalking_wildcat'],
  Sage: ['archivist_sage'],
  Engineer: ['battle_engineer', 'chariot_engineer']
};

/** Rolls a new starting deck (random: a number from 0 up to 1, as Math.random). */
export function rollStartingDeck(random: () => number = Math.random): StoryDeckEntry[] {
  let pool = Object.entries(STARTING_POOL).flatMap(([cardClass, ids]) => ids.map((id) => ({ id, cardClass })));
  const takeFrom = (cards: typeof pool) => {
    const card = cards[Math.floor(random() * cards.length)];
    pool = pool.filter((c) => c !== card);
    return card;
  };
  const picks = PICK_COPIES.map((count) => {
    const pick = takeFrom(pool);
    for (let i = 0; i < CUTS_PER_PICK; i++) {
      const others = pool.filter((c) => c.cardClass !== pick.cardClass);
      if (others.length > 0) takeFrom(others);
    }
    return { cardId: pick.id, count };
  });
  return [...FIXED_CARDS, ...picks];
}

/** One copy of a starter card being replaced with one of these, the player's choice. */
export interface CardUpgrade {
  from: string;
  options: string[];
}

// A starter card with more kills than this has a copy replaced the next time the player gets a reward
const KILLS_BEFORE_UPGRADE = 5;
const UPGRADE_OPTIONS = 2;

/** A campaign in progress: the cards the player has, the deck they made of them, and the levels they've finished. */
export interface CampaignRun {
  owned: StoryDeckEntry[];
  deck: StoryDeckEntry[];
  completed: string[]; // level ids
  map?: string; // the id of the map they're on (none: the first)
  forks?: Record<string, string>; // the level taken at each fork the player has set off from
  given?: string[]; // ids of the levels whose conversation has given its cards
  seenIntros?: string[]; // ids of the maps whose intro has played
  newCards?: StoryDeckEntry[]; // just won, and not shown to the player yet
  untouched?: string[]; // ids of cards won and not clicked in the deck editor yet (marked New there), newest first
  kills?: Record<string, number>; // each starter card's kills (all its copies together) since one was last replaced
  upgrades?: CardUpgrade[]; // starter cards due to be replaced, waiting for the player to choose
  inBattle?: boolean; // a level's battle is being played (still set when the campaign is opened: it was left unfinished)
}

// The campaign in progress, on this device, and the decks saved in its deck editor
const CAMPAIGN_KEY = 'evil_cg_campaign';
export const CAMPAIGN_DECKS_KEY = 'evil_cg_campaign_decks';

const isCardList = (list: unknown): list is StoryDeckEntry[] =>
  Array.isArray(list) && list.length > 0 && list.every((e) => typeof e?.cardId === 'string' && typeof e?.count === 'number');

// (also kept here, for when there's no storage)
let currentRun: CampaignRun | null = null;

export function saveCampaign(run: CampaignRun): CampaignRun {
  currentRun = run;
  try {
    localStorage.setItem(CAMPAIGN_KEY, JSON.stringify(run));
  } catch {
    // (no storage: the run lasts until the page is closed)
  }
  return run;
}

/** Starts a new campaign with a newly rolled deck. */
export function startNewCampaign(): CampaignRun {
  try {
    localStorage.removeItem(CAMPAIGN_DECKS_KEY);
  } catch {
    // (no storage)
  }
  const deck = rollStartingDeck();
  return saveCampaign({ owned: deck, deck, completed: [] });
}

// The cards won in a campaign saved before it kept track of which are new, newest first: they come after the starting
// ones, and a starting one with more copies than it began with was won again
const getWonCardIds = (owned: StoryDeckEntry[]): string[] => {
  const startedWith = [...FIXED_CARDS.map((e) => e.count), ...PICK_COPIES];
  return owned
    .filter((e, i) => e.count > (startedWith[i] ?? 0))
    .map((e) => e.cardId)
    .reverse();
};

/** The campaign in progress, else (the first time in) a new one. */
export function loadCampaign(): CampaignRun {
  try {
    const saved = JSON.parse(localStorage.getItem(CAMPAIGN_KEY) || 'null');
    if (isCardList(saved?.deck)) {
      return {
        deck: saved.deck,
        owned: isCardList(saved.owned) ? saved.owned : saved.deck,
        completed: Array.isArray(saved.completed) ? saved.completed : [],
        ...(typeof saved.map === 'string' ? { map: saved.map } : {}),
        ...(saved.forks && typeof saved.forks === 'object' ? { forks: saved.forks } : {}),
        ...(Array.isArray(saved.given) ? { given: saved.given } : {}),
        seenIntros: Array.isArray(saved.seenIntros) ? saved.seenIntros : [],
        ...(isCardList(saved.newCards) ? { newCards: saved.newCards } : {}),
        untouched: Array.isArray(saved.untouched) ? saved.untouched : getWonCardIds(isCardList(saved.owned) ? saved.owned : []),
        ...(saved.kills && typeof saved.kills === 'object' ? { kills: saved.kills } : {}),
        ...(Array.isArray(saved.upgrades) ? { upgrades: saved.upgrades } : {}),
        ...(saved.inBattle === true ? { inBattle: true } : {})
      };
    }
  } catch {
    // (unreadable: a new one)
  }
  return currentRun ?? startNewCampaign();
}

/**
 * The campaign as the player comes to its map. It's a roguelike: losing a battle or leaving one ends the campaign, and a
 * new one starts. That includes closing or reloading the page partway through one, which is only found out here.
 */
export function openCampaign(): CampaignRun {
  const run = loadCampaign();
  return run.inBattle ? startNewCampaign() : run;
}

/** Marks that a level's battle has started, or has ended without a loss (e.g. a draw). */
export function setInBattle(inBattle: boolean): CampaignRun {
  return saveCampaign({ ...loadCampaign(), inBattle: inBattle || undefined });
}

const asksFor = (upgrade: CardItem, cls: string): boolean => ((upgrade.reinforce?.requirement ?? []) as string[][]).some((slot) => slot.includes(cls));

// Whether an upgrade can be made with a basic unit, going by what it asks for (a tribute that takes any units asks for nothing
// in particular, so it matches none)
const isUpgradeFor = (upgrade: CardItem, basic: CardItem): boolean =>
  ((upgrade.reinforce?.requirement ?? []) as string[][]).some((slot) => slot.some((word) => word === '*' || nameHasWord(basic, word)));

/**
 * Picks a level's reward cards. The random ones are all different, and never a card the reward always gives, one that's
 * sitting out, or one the player already has as many of as a deck can hold.
 */
export function rollReward(
  { reward = {}, battle }: Pick<StoryLevel, 'reward' | 'battle'>,
  { owned, deck }: Pick<CampaignRun, 'owned' | 'deck'>,
  allCards: CardItem[],
  joined: StoryDeckEntry[] = [],
  random: () => number = Math.random
): StoryDeckEntry[] {
  const out = [...(reward.cards ?? []), ...joined].map((e) => ({ ...e }));
  const used = (battle?.waves ?? []).flatMap((wave) => (Array.isArray(wave) ? wave.flatMap((e) => ('cardId' in e ? [e.cardId] : [])) : []));
  if (reward.enemyCards) {
    [...new Set(used)]
      .filter((id) => ![...owned, ...out].some((e) => e.cardId === id))
      .forEach((cardId) => out.push({ cardId, count: 1 }));
  }
  const addRandom = (count: number, fits: (c: CardItem) => boolean) => {
    const pool = allCards.filter(
      (c) =>
        fits(c) &&
        c.type !== 'token' &&
        !c.isWall &&
        !c.sittingOut &&
        !c.storyOnly &&
        !out.some((e) => e.cardId === c.id) &&
        (owned.find((e) => e.cardId === c.id)?.count ?? 0) < MAX_COPIES
    );
    for (let i = 0; i < count && pool.length > 0; i++) {
      out.push({ cardId: pool.splice(Math.floor(random() * pool.length), 1)[0].id, count: 1 });
    }
  };
  (reward.random ?? []).forEach(({ count, set, cls, basic, fought }) =>
    addRandom(count, (c) => (!fought || used.includes(c.id)) && (!set || c.set === set) && (!cls || (basic ? hasClass(c, cls) : asksFor(c, cls))) && Boolean(c.basic) === basic)
  );
  if (reward.upgrades) {
    const basics = allCards.filter((c) => c.basic && deck.some((e) => e.cardId === c.id));
    addRandom(reward.upgrades, (c) => !c.basic && basics.some((b) => isUpgradeFor(c, b)));
  }
  return out;
}

/**
 * What a starter card can be replaced with: `UPGRADE_OPTIONS` different cards of its class, from the starting pool, or once that
 * runs out from the main game's other basic units. Never one the player has as many of as a deck can hold, or one of
 * `taken` (already offered for another card at the same time).
 */
export function rollUpgradeOptions(
  from: string,
  owned: StoryDeckEntry[],
  allCards: CardItem[],
  taken: string[] = [],
  random: () => number = Math.random
): string[] {
  const cardClass = getCardClasses(allCards.find((c) => c.id === from))[0];
  if (!cardClass) return [];
  const fits = allCards.filter(
    (c) =>
      c.basic &&
      c.type !== 'token' &&
      !c.isWall &&
      !c.sittingOut &&
      !c.storyOnly &&
      hasClass(c, cardClass) &&
      !taken.includes(c.id) &&
      (owned.find((e) => e.cardId === c.id)?.count ?? 0) < MAX_COPIES
  );
  const inPool = (c: CardItem) => Boolean(STARTING_POOL[cardClass]?.includes(c.id));
  const out: string[] = [];
  [fits.filter(inPool), fits.filter((c) => !inPool(c))].forEach((cards) => {
    while (out.length < UPGRADE_OPTIONS && cards.length > 0) out.push(cards.splice(Math.floor(random() * cards.length), 1)[0].id);
  });
  return out;
}

/** The player chose what replaces the first starter card waiting: one copy of it, the one in their deck if it's there. */
export function chooseUpgrade(run: CampaignRun, to: string): CampaignRun {
  const [upgrade, ...rest] = run.upgrades ?? [];
  if (!upgrade?.options.includes(to)) return run;
  const swap = (list: StoryDeckEntry[]): StoryDeckEntry[] => {
    if (!list.some((e) => e.cardId === upgrade.from)) return list;
    const next = list.map((e) => (e.cardId === upgrade.from ? { ...e, count: e.count - 1 } : e.cardId === to ? { ...e, count: e.count + 1 } : e));
    if (!list.some((e) => e.cardId === to)) next.push({ cardId: to, count: 1 });
    return next.filter((e) => e.count > 0);
  };
  return saveCampaign({
    ...run,
    owned: swap(run.owned),
    deck: swap(run.deck),
    untouched: [to, ...(run.untouched ?? []).filter((id) => id !== to)],
    upgrades: rest.length > 0 ? rest : undefined
  });
}

/** Passes a level by, on the player's own answer: it's behind them, with nothing won. */
export const declineLevel = (run: CampaignRun, level: StoryLevel): CampaignRun =>
  run.completed.includes(level.id)
    ? run
    : saveCampaign({ ...run, completed: [...run.completed, level.id] });

const addCards = (owned: StoryDeckEntry[], cards: StoryDeckEntry[]): StoryDeckEntry[] => {
  const next = owned.map((e) => ({ ...e }));
  cards.forEach((c) => {
    const have = next.find((e) => e.cardId === c.cardId);
    if (have) have.count += c.count;
    else next.push({ ...c });
  });
  return next;
};
const markNew = (run: CampaignRun, ids: string[]) => [...ids, ...(run.untouched ?? []).filter((id) => !ids.includes(id))];

/** A level's conversation is over: the cards given in it are the player's, the first time. */
export function takeGivenCards(run: CampaignRun, level: StoryLevel): CampaignRun {
  const cards = (level.dialogue ?? []).flatMap((line) => line.gives ?? []);
  if (cards.length === 0 || run.given?.includes(level.id)) return run;
  return saveCampaign({
    ...run,
    owned: addCards(run.owned, cards),
    untouched: markNew(run, cards.map((e) => e.cardId)),
    given: [...(run.given ?? []), level.id]
  });
}

/**
 * Finishes a level: the first time, its reward cards join the player's (and wait in newCards to be shown), and starter
 * cards with enough kills come up to be replaced (see upgrades). battleKills: the kills in its battle, by the killer's card.
 */
export function completeLevel(
  before: CampaignRun,
  level: StoryLevel,
  allCards: CardItem[],
  battleKills: Record<string, number> = {},
  joined: StoryDeckEntry[] = [] // enemies who came over to the player's side in its battle
): CampaignRun {
  const kills = { ...(before.kills ?? {}) };
  FIXED_CARDS.forEach(({ cardId }) => {
    if (battleKills[cardId]) kills[cardId] = (kills[cardId] ?? 0) + battleKills[cardId];
  });
  const run: CampaignRun = { ...before, inBattle: undefined, kills };
  if (run.completed.includes(level.id)) return saveCampaign(run);
  const won = level.reward ? rollReward(level, run, allCards, joined) : [];
  const owned = addCards(run.owned, won);
  const wonIds = won.map((e) => e.cardId);
  const upgrades = [...(run.upgrades ?? [])];
  if (won.length > 0) {
    FIXED_CARDS.forEach(({ cardId }) => {
      if ((kills[cardId] ?? 0) <= KILLS_BEFORE_UPGRADE || !owned.some((e) => e.cardId === cardId)) return;
      const options = rollUpgradeOptions(cardId, owned, allCards, upgrades.flatMap((u) => u.options));
      // (nothing left to replace it with: it keeps its count)
      if (options.length === 0) return;
      upgrades.push({ from: cardId, options });
      kills[cardId] = 0;
    });
  }
  return saveCampaign({
    ...run,
    owned,
    ...(upgrades.length > 0 ? { upgrades } : {}),
    untouched: markNew(run, wonIds),
    completed: [...run.completed, level.id],
    ...(won.length > 0 ? { newCards: won } : {})
  });
}
