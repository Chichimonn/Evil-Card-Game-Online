import { unitCost } from '../game/endless';
import type { CardItem } from '../types/card';
import type { StoryLevel, StoryReward } from './story';
import type { ArenaResult } from './storyArena';
import type { ShopStock } from './storyShop';
import type { BrawlResult, TownVisit } from './storyTown';
import { MAX_COPIES } from '../utils/deckText';
import { isCreature } from './creatures';
import { pack } from './storyPacks';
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

// Once a starter card has this many kills (all its copies' together), the copy in the player's deck, or one of them, is
// replaced the next time they get a reward
const KILLS_FOR_UPGRADE = 5;
const UPGRADE_OPTIONS = 2;

/** How a battle was won, for its gold. */
export interface BattleResult {
  deck?: boolean; // against an enemy with a deck of its own, who comes in no waves
  waves: number; // cleared
  overkills: number; // the waves in which an enemy was overkilled by OVERKILL_FOR_GOLD damage or more
  lost: number; // the player's units that died
  returned?: number; // gold stolen from the player before the battle, theirs again on top of what it's worth
  found?: number; // it's only this much, just found (see storyTown)
  quest?: boolean; // it was a quest: twice the gold
  arena?: { beaten: number; lost: number }; // in an arena: only the Threat Levels of the units beaten and lost count (see storyArena)
}

export const OVERKILL_FOR_GOLD = 3;
export const GOLD_FOR_WINNING = 3;

export const GOLD_FOR_DECK = 15;
export const LEAST_GOLD_FOR_DECK = 5;

/**
 * The gold for a battle won: 1 a wave, 1 more for each with an overkill, less 1 for each unit lost, and 3 on top (never less than
 * none). Against an enemy deck it's 15, less 1 for each unit lost, and never less than 5.
 */
export const getBattleGold = ({ deck, waves, overkills, lost, arena, found, quest }: BattleResult): number =>
  found ?? (quest ? 2 : 1) * (arena ? Math.max(0, arena.beaten - arena.lost) : deck ? Math.max(LEAST_GOLD_FOR_DECK, GOLD_FOR_DECK - lost) : Math.max(0, waves + overkills - lost + GOLD_FOR_WINNING));

/** A campaign in progress: the cards the player has, the deck they made of them, and the levels they've finished. */
export interface CampaignRun {
  id?: string; // which campaign this is, so it isn't taken back to one saved in another (none: started before they had one)
  owned: StoryDeckEntry[];
  deck: StoryDeckEntry[];
  completed: string[]; // level ids
  map?: string; // the id of the map they're on (none: the first)
  forks?: Record<string, string>; // the level taken at each fork the player has set off from
  given?: string[]; // ids of the levels whose conversation has given its cards
  seenIntros?: string[]; // ids of the maps whose intro has played
  checkpoints?: string[]; // ids of the levels whose checkpoint they've been asked at since finishing them (see StoryMap's checkpoint)
  gold?: number; // to spend (see getBattleGold)
  stolenGold?: number; // taken from them in a level's conversation, until they finish that level (see StoryLine's takesGold)
  newGold?: BattleResult; // the battle just won, whose gold (already in theirs) hasn't been shown to them yet
  newCards?: StoryDeckEntry[]; // just won, and not shown to the player yet
  untouched?: string[]; // ids of cards won and not clicked in the deck editor yet (marked New there), newest first
  kills?: Record<string, number>; // each starter card's kills (all its copies together) since one was last replaced
  upgrades?: CardUpgrade[]; // starter cards due to be replaced, waiting for the player to choose
  points?: number; // hidden from the player: see POINTS_FOR_BONUS
  onwardWaves?: number; // how many waves the last Onward! tile finished had
  joined?: string[]; // card ids of the enemies who came over to their side in a battle (owning the card doesn't tell: it can be won too)
  companions?: string[]; // card ids of the beaten enemies who have come along on a quest since (see storyTown)
  onwardSaid?: string[]; // what's been said on Onward! tiles (see storyOnward)
  items?: string[]; // bought in a shop, or found (see storyShop's SHOP_ITEMS)
  shops?: Record<string, ShopStock>; // what each shop visited has for sale, by its level's id
  declined?: string[]; // ids of the levels the player passed by, on their own answer (they count as finished too)
  arenas?: Record<string, number>; // how many levels the player had finished when they were last at each arena, by its level's id (see storyArena)
  arenaResult?: ArenaResult; // the arena battle just fought, whose prize the player hasn't been given yet
  towns?: Record<string, TownVisit>; // the player's time in each town, by its level's id (see storyTown)
  brawlResult?: BrawlResult; // the tavern brawl just fought, until the player has come to
  fortune?: string[]; // the fortune they paid for: the cards the next shop they come to will have
  quest?: string; // the level (its id) a quest from the guild hall is waiting at
  questsDone?: number; // how many quests they've finished
  replayed?: number; // how many of those were at a level they had finished before (each counts as another level finished: see storyShop's countLevels)
  epilogue?: string; // the level just won, whose epilogue hasn't been heard yet (its id)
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

// The campaign as it was at the checkpoint the player last saved at: a lost campaign goes back to it, and the next chapter starts from it
const CHECKPOINT_KEY = 'evil_cg_campaign_checkpoint';
// And as it was at the start of the chapter it's in, saved by itself (apart from the one above, which is the player's to replace)
const CHAPTER_START_KEY = 'evil_cg_campaign_chapter_start';

export interface CampaignCheckpoint {
  map: string; // the chapter's map (its id)
  level?: string; // the checkpoint (its level's id), which is also which way out of the chapter they take (none: a chapter's start)
  savedAt: string;
  run: CampaignRun;
  decks: string | null; // the decks saved in its deck editor, as they're stored
}

/**
 * Saves the campaign at a checkpoint, in place of the one saved before. It's a copy, apart from the campaign in progress: what
 * happens in that afterwards (playing on, losing it, starting another) leaves it alone, and losing goes back to it. False if it couldn't be saved.
 */
export function saveCheckpoint(run: CampaignRun, map: string, level: string): boolean {
  try {
    const checkpoint: CampaignCheckpoint = { map, level, savedAt: new Date().toISOString(), run, decks: localStorage.getItem(CAMPAIGN_DECKS_KEY) };
    localStorage.setItem(CHECKPOINT_KEY, JSON.stringify(checkpoint));
    return true;
  } catch {
    return false; // (no storage, or no room in it)
  }
}

/** Saves the campaign as it is at the start of a chapter after the first: a player who loses in it starts that chapter over. */
export function saveChapterStart(run: CampaignRun, map: string): void {
  try {
    const start: CampaignCheckpoint = { map, savedAt: new Date().toISOString(), run, decks: localStorage.getItem(CAMPAIGN_DECKS_KEY) };
    localStorage.setItem(CHAPTER_START_KEY, JSON.stringify(start));
  } catch {
    // (no storage, or no room in it: losing goes back to the last checkpoint, or to a new campaign)
  }
}

/** Starts a new campaign with a newly rolled deck. */
export function startNewCampaign(): CampaignRun {
  try {
    localStorage.removeItem(CAMPAIGN_DECKS_KEY);
  } catch {
    // (no storage)
  }
  const deck = rollStartingDeck();
  return saveCampaign({ id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, owned: deck, deck, completed: [] });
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

// A campaign out of storage, with only what's sound in it (null: there isn't one)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const readRun = (saved: any): CampaignRun | null =>
  !isCardList(saved?.deck)
    ? null
    : {
        deck: saved.deck,
        owned: isCardList(saved.owned) ? saved.owned : saved.deck,
        completed: Array.isArray(saved.completed) ? saved.completed : [],
        ...(typeof saved.id === 'string' ? { id: saved.id } : {}),
        ...(typeof saved.map === 'string' ? { map: saved.map } : {}),
        ...(saved.forks && typeof saved.forks === 'object' ? { forks: saved.forks } : {}),
        ...(Array.isArray(saved.given) ? { given: saved.given } : {}),
        seenIntros: Array.isArray(saved.seenIntros) ? saved.seenIntros : [],
        ...(Array.isArray(saved.checkpoints) ? { checkpoints: saved.checkpoints } : {}),
        ...(typeof saved.gold === 'number' ? { gold: saved.gold } : {}),
        ...(typeof saved.stolenGold === 'number' ? { stolenGold: saved.stolenGold } : {}),
        ...(saved.newGold && typeof saved.newGold === 'object' ? { newGold: saved.newGold } : {}),
        ...(isCardList(saved.newCards) ? { newCards: saved.newCards } : {}),
        untouched: Array.isArray(saved.untouched) ? saved.untouched : getWonCardIds(isCardList(saved.owned) ? saved.owned : []),
        ...(saved.kills && typeof saved.kills === 'object' ? { kills: saved.kills } : {}),
        ...(Array.isArray(saved.upgrades) ? { upgrades: saved.upgrades } : {}),
        ...(typeof saved.points === 'number' ? { points: saved.points } : {}),
        ...(typeof saved.onwardWaves === 'number' ? { onwardWaves: saved.onwardWaves } : {}),
        ...(Array.isArray(saved.joined) ? { joined: saved.joined } : {}),
        ...(Array.isArray(saved.companions) ? { companions: saved.companions } : {}),
        ...(Array.isArray(saved.onwardSaid) ? { onwardSaid: saved.onwardSaid } : {}),
        ...(Array.isArray(saved.items) ? { items: saved.items } : {}),
        ...(saved.shops && typeof saved.shops === 'object' ? { shops: saved.shops } : {}),
        ...(Array.isArray(saved.declined) ? { declined: saved.declined } : {}),
        ...(saved.arenas && typeof saved.arenas === 'object' ? { arenas: saved.arenas } : {}),
        ...(saved.arenaResult && typeof saved.arenaResult === 'object' ? { arenaResult: saved.arenaResult } : {}),
        ...(saved.towns && typeof saved.towns === 'object' ? { towns: saved.towns } : {}),
        ...(saved.brawlResult && typeof saved.brawlResult === 'object' ? { brawlResult: saved.brawlResult } : {}),
        ...(Array.isArray(saved.fortune) ? { fortune: saved.fortune } : {}),
        ...(typeof saved.quest === 'string' ? { quest: saved.quest } : {}),
        ...(typeof saved.questsDone === 'number' ? { questsDone: saved.questsDone } : {}),
        ...(typeof saved.replayed === 'number' ? { replayed: saved.replayed } : {}),
        ...(typeof saved.epilogue === 'string' ? { epilogue: saved.epilogue } : {}),
        ...(saved.inBattle === true ? { inBattle: true } : {})
      };

/** The campaign in progress, else (the first time in) a new one. */
export function loadCampaign(): CampaignRun {
  try {
    const run = readRun(JSON.parse(localStorage.getItem(CAMPAIGN_KEY) || 'null'));
    if (run) return run;
  } catch {
    // (unreadable: a new one)
  }
  return currentRun ?? startNewCampaign();
}

const readSave = (key: string): CampaignCheckpoint | null => {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    const run = readRun(saved?.run);
    return run && { ...saved, run: { ...run, inBattle: undefined } };
  } catch {
    return null;
  }
};

// What the campaign in progress goes back to if it's lost: its own last save, at a checkpoint or the start of a chapter. If it
// has none, the last checkpoint saved, though that's from another campaign.
const loadCheckpoint = (): CampaignCheckpoint | null => {
  const { id } = loadCampaign();
  const checkpoint = readSave(CHECKPOINT_KEY);
  const own = [checkpoint, readSave(CHAPTER_START_KEY)].filter((s): s is CampaignCheckpoint => s !== null && s.run.id === id);
  return own.sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)))[0] ?? checkpoint;
};

/** Whether there's a save for the campaign in progress to go back to if it's lost. */
export const hasCheckpoint = (): boolean => loadCheckpoint() !== null;

/**
 * A battle is lost: the player goes back to the campaign as it was last saved, at a checkpoint or the start of the chapter, without
 * anything they've done since. (With none saved, a new campaign starts.)
 */
export function loseCampaign(): CampaignRun {
  const checkpoint = loadCheckpoint();
  if (!checkpoint) return startNewCampaign();
  try {
    if (typeof checkpoint.decks === 'string') localStorage.setItem(CAMPAIGN_DECKS_KEY, checkpoint.decks);
    else localStorage.removeItem(CAMPAIGN_DECKS_KEY);
  } catch {
    // (no storage)
  }
  return saveCampaign(checkpoint.run);
}

/**
 * The campaign as the player comes to its map. It's a roguelike: losing a battle or leaving one ends the campaign, and a
 * new one starts, or the player goes back to their last save (see loseCampaign). That includes closing or reloading the page partway through one, which is only found out here.
 */
export function openCampaign(): CampaignRun {
  const run = loadCampaign();
  return run.inBattle ? loseCampaign() : run;
}

/** Marks that a level's battle has started, or has ended without a loss (e.g. a draw). */
export function setInBattle(inBattle: boolean): CampaignRun {
  return saveCampaign({ ...loadCampaign(), inBattle: inBattle || undefined });
}

// Units with this much AP or more are never a random reward: a level gives one only by naming it (or its enemies' cards)
const TOO_MUCH_AP_FOR_RANDOM = 4;

// Hidden points: a card the player would have been given, but has as many of as a deck can hold (with nothing else to give in
// its place), is worth its Threat Level. Once they have this many, the points go back to 0 and the next reward has a 4 AP unit too.
const POINTS_FOR_BONUS = 10;
// Which one that is: one from the same set as another card in the reward, else this one this often, else any other
const BONUS_CARD = 'simian_sovereign';
const BONUS_CARD_CHANCE = 0.2;

// Every this many quests, the reward has a 4 AP unit too
const QUESTS_FOR_STRONG = 2;

/** The chance that a defeated enemy leaves its card, where they can (see StoryReward's drops): 6%, less 1% for each Threat Level it has. */
export const getDropChance = (card: CardItem): number => Math.max(0, 6 - unitCost(card)) / 100;

const asksFor = (upgrade: CardItem, cls: string): boolean => ((upgrade.reinforce?.requirement ?? []) as string[][]).some((slot) => slot.includes(cls));

// Whether an upgrade can be made with a basic unit, going by what it asks for (a tribute that takes any units asks for nothing
// in particular, so it matches none)
const isUpgradeFor = (upgrade: CardItem, basic: CardItem): boolean =>
  ((upgrade.reinforce?.requirement ?? []) as string[][]).some((slot) => slot.some((word) => word === '*' || nameHasWord(basic, word)));

// Whether a fusion or tribute can be made out of basic units the player has: a different copy for each thing it asks for (a
// fusion that asks for one thing asks it of all of them), and any others for the rest
const canMakeFrom = (upgrade: CardItem, basics: CardItem[]): boolean => {
  const { mode, count = 0, requirement } = upgrade.reinforce ?? {};
  const asked = (requirement ?? []) as string[][];
  const slots = mode === 'fusion' && asked.length === 1 ? Array<string[]>(count).fill(asked[0]) : asked;
  const fill = (slot: number, left: CardItem[]): boolean =>
    slot === slots.length ||
    left.some((c, i) => slots[slot].some((word) => word === '*' || nameHasWord(c, word)) && fill(slot + 1, left.filter((_, k) => k !== i)));
  return basics.length >= count && fill(0, basics);
};

/**
 * Picks a level's reward cards. The random ones are all different, and never a card the reward always gives, a 4 AP unit,
 * one that's sitting out, or one the player already has as many of as a deck can hold. Also returns the player's hidden points
 * after it (see POINTS_FOR_BONUS).
 */
export function rollReward(
  { reward = {}, battle }: Pick<StoryLevel, 'reward' | 'battle'>,
  { owned, deck, points: pointsBefore = 0 }: Pick<CampaignRun, 'owned' | 'deck' | 'points'>,
  allCards: CardItem[],
  joined: StoryDeckEntry[] = [],
  random: () => number = Math.random
): { cards: StoryDeckEntry[]; points: number } {
  const out = joined.map((e) => ({ ...e }));
  const copies = (id: string) => owned.find((e) => e.cardId === id)?.count ?? 0;
  const isFull = (id: string) => copies(id) + (out.find((e) => e.cardId === id)?.count ?? 0) >= MAX_COPIES;
  const give = (cardId: string) => {
    const won = out.find((e) => e.cardId === cardId);
    if (won) won.count += 1;
    else out.push({ cardId, count: 1 });
  };
  const hasBonus = pointsBefore >= POINTS_FOR_BONUS;
  let points = hasBonus ? 0 : pointsBefore;
  const deny = (cardId: string) => {
    const card = allCards.find((c) => c.id === cardId);
    if (card) points += unitCost(card);
  };
  const pickFrom = (cards: CardItem[]): CardItem | undefined => cards.splice(Math.floor(random() * cards.length), 1)[0];
  const addRandom = (count: number, fits: (c: CardItem) => boolean, newFirst = false, rerolls = 0, isUnwanted?: (c: CardItem) => boolean) => {
    const fitting = allCards.filter(
      (c) =>
        fits(c) &&
        c.ap < TOO_MUCH_AP_FOR_RANDOM &&
        c.type !== 'token' &&
        !c.isWall &&
        !c.sittingOut &&
        !c.storyOnly &&
        !out.some((e) => e.cardId === c.id)
    );
    if (newFirst) {
      const unowned = fitting.filter((c) => copies(c.id) === 0);
      const others = fitting.filter((c) => copies(c.id) > 0);
      for (let i = 0; i < count; i++) {
        let card = pickFrom(unowned);
        if (!card) {
          const left = [...others];
          const first = pickFrom(left);
          card = first && copies(first.id) >= MAX_COPIES ? pickFrom(left) : first;
          if (!card || copies(card.id) >= MAX_COPIES) {
            if (first) deny(first.id);
            continue;
          }
          others.splice(others.indexOf(card), 1);
        }
        out.push({ cardId: card.id, count: 1 });
      }
      return;
    }
    const pool = fitting.filter((c) => copies(c.id) < MAX_COPIES);
    const full = fitting.filter((c) => copies(c.id) >= MAX_COPIES);
    for (let i = 0; i < count; i++) {
      let card = pickFrom(pool);
      // (the ones passed over go back once this pick is made, for the picks after it)
      const passedOver: CardItem[] = [];
      while (card && passedOver.length < rerolls && pool.length > 0 && isUnwanted?.(card)) {
        passedOver.push(card);
        card = pickFrom(pool);
      }
      pool.push(...passedOver);
      const denied = card ? undefined : pickFrom(full);
      if (card) out.push({ cardId: card.id, count: 1 });
      else if (denied) deny(denied.id);
    }
  };
  const replaced: string[] = [];
  (reward.cards ?? []).forEach((e) => {
    for (let i = 0; i < e.count; i++) {
      if (!isFull(e.cardId)) give(e.cardId);
      else if (reward.ifFull) replaced.push(e.cardId);
      else deny(e.cardId);
    }
  });
  replaced.forEach((cardId) => {
    const before = out.length;
    addRandom(1, (c) => c.set === reward.ifFull && Boolean(c.basic) && copies(c.id) < MAX_COPIES);
    if (out.length === before) deny(cardId);
  });
  if (reward.ifHas) {
    const { basics, word, cardId, otherwise } = reward.ifHas;
    const has = allCards.filter((c) => c.basic && nameHasWord(c, word)).reduce((sum, c) => sum + copies(c.id), 0);
    const id = has >= basics ? cardId : otherwise;
    (isFull(id) ? deny : give)(id);
  }
  const used = (battle?.waves ?? []).flatMap((wave) => (Array.isArray(wave) ? wave.flatMap((e) => ('cardId' in e ? [e.cardId] : [])) : []));
  const foughtIds = [...used, ...(battle?.deck ?? []).map((e) => e.cardId)];
  if (reward.enemyCards) {
    [...new Set(used)]
      .filter((id) => ![...owned, ...out].some((e) => e.cardId === id))
      .forEach((cardId) => out.push({ cardId, count: 1 }));
  }
  if (reward.drops) {
    const enemies = (battle?.waves ?? []).flatMap((wave) =>
      Array.isArray(wave) ? wave.flatMap((e) => ('cardId' in e ? Array<string>(e.count).fill(e.cardId) : [])) : []
    );
    const kept = enemies.filter((cardId) => {
      const card = allCards.find((c) => c.id === cardId);
      if (!card || random() >= getDropChance(card)) return true;
      (isFull(cardId) ? deny : give)(cardId);
      return false;
    });
    // And one more for certain, from any of the others the player has room for
    const left = reward.drops === 'chance' ? [] : kept.filter((cardId) => !isFull(cardId));
    if (left.length > 0) give(left[Math.floor(random() * left.length)]);
    else if (kept.length > 0 && reward.drops !== 'chance') deny(kept[Math.floor(random() * kept.length)]);
  }
  // (only sets with enough of both kinds of card to fill a pack)
  const inPacks = allCards.filter((c) => c.set && c.ap < TOO_MUCH_AP_FOR_RANDOM && c.type !== 'token' && !c.isWall && !c.sittingOut && !c.storyOnly);
  const packSets = [...new Set(inPacks.map((c) => c.set!))].filter((set) =>
    pack(set).every(({ count, basic }) => inPacks.filter((c) => c.set === set && Boolean(c.basic) === basic).length >= count)
  );
  const packs: NonNullable<StoryReward['random']> = [];
  for (let i = reward.packs ?? 0; i > 0 && packSets.length > 0; i--) packs.push(...pack(packSets.splice(Math.floor(random() * packSets.length), 1)[0]));
  [...(reward.random ?? []), ...packs].forEach(({ count, set, cls, not, creatures, basic, fought, newFirst, reroll }) => {
    const isOf = (c: CardItem, name: string) => (basic ? hasClass(c, name) : asksFor(c, name));
    addRandom(
      count,
      (c) => (!fought || foughtIds.includes(c.id)) && (!set || c.set === set) && (!cls || isOf(c, cls)) && !not?.some((name) => isOf(c, name)) && (!creatures || isCreature(c)) && (basic === undefined || Boolean(c.basic) === basic),
      newFirst,
      reroll?.times,
      reroll && ((c) => reroll.classes.some((name) => isOf(c, name)))
    );
  });
  if (reward.unowned) {
    allCards
      .filter((c) => c.basic && hasClass(c, reward.unowned!) && c.type !== 'token' && !c.isWall && !c.sittingOut && !c.storyOnly && copies(c.id) === 0)
      .forEach((c) => !out.some((e) => e.cardId === c.id) && give(c.id));
  }
  if (reward.topUp) {
    const { cls, to } = reward.topUp;
    const fits = (c?: CardItem) => Boolean(c?.basic && hasClass(c, cls));
    const have = [...owned, ...out].reduce((sum, e) => sum + (fits(allCards.find((c) => c.id === e.cardId)) ? e.count : 0), 0);
    if (have < to) addRandom(to - have, fits);
  }
  if (reward.upgrades) {
    const basics = allCards.filter((c) => c.basic && deck.some((e) => e.cardId === c.id));
    addRandom(reward.upgrades, (c) => !c.basic && basics.some((b) => isUpgradeFor(c, b)));
  }
  if (reward.tributes) {
    const { count, of } = reward.tributes;
    const basics = allCards.filter((c) => c.basic && copies(c.id) > 0);
    const canMake = (c: CardItem) => !c.reinforce?.requirement?.length || basics.some((b) => isUpgradeFor(c, b));
    addRandom(count, (c) => c.reinforce?.mode === 'tribute' && c.reinforce.count === of && canMake(c));
  }
  if (reward.usable4Ap) {
    const { copiesOfFirst, not } = reward.usable4Ap;
    const strong = allCards.filter((c) => c.ap >= TOO_MUCH_AP_FOR_RANDOM && c.type !== 'token' && !c.isWall && !c.sittingOut && !c.storyOnly);
    const basics = allCards.filter((c) => c.basic).flatMap((c) => Array<CardItem>(copies(c.id)).fill(c));
    const free = strong.filter((c) => !not.includes(c.id) && !isFull(c.id));
    const usable = free.filter((c) => canMakeFrom(c, basics));
    const unowned = usable.filter((c) => copies(c.id) === 0);
    const card = pickFrom([...(unowned.length > 0 ? unowned : usable.length > 0 ? usable : free)]);
    const isFirst = !strong.some((c) => copies(c.id) > 0);
    for (let i = isFirst ? copiesOfFirst : 1; card && i > 0; i--) give(card.id);
  }
  const bonuses: string[] = [];
  for (let i = (hasBonus ? 1 : 0) + (reward.strong ? 1 : 0); i > 0; i--) {
    const strong = allCards.filter((c) => !bonuses.includes(c.id) && c.ap >= TOO_MUCH_AP_FOR_RANDOM && c.type !== 'token' && !c.isWall && !c.sittingOut && !c.storyOnly);
    const sets = new Set(out.map((e) => allCards.find((c) => c.id === e.cardId)?.set));
    const matching = strong.filter((c) => c.set && sets.has(c.set));
    const others = strong.filter((c) => c.id !== BONUS_CARD);
    const isBonusCard = matching.length === 0 && random() < BONUS_CARD_CHANCE;
    const pool = matching.length > 0 ? matching : others;
    const first = isBonusCard ? strong.find((c) => c.id === BONUS_CARD) : pickFrom(pool);
    // (one they have enough of: another one, once, and if they have enough of that too it's worth points again)
    const card = first && isFull(first.id) ? pickFrom(pool) : first;
    if (card && !isFull(card.id)) {
      give(card.id);
      bonuses.push(card.id);
    } else if (first) deny(first.id);
  }
  return { cards: out, points };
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

/** Whether there's nothing more to do at a level (one the player passed by, but may return to, isn't finished). */
export const isFinished = (run: CampaignRun, level: StoryLevel): boolean =>
  run.completed.includes(level.id) && !(level.mayReturn && run.declined?.includes(level.id));

const without = (ids: string[] = [], id: string) => ids.filter((i) => i !== id);

/** Passes a level by, on the player's own answer: it's behind them, with nothing won. */
export const declineLevel = (run: CampaignRun, level: StoryLevel): CampaignRun =>
  isFinished(run, level)
    ? run
    : saveCampaign({ ...run, completed: [...without(run.completed, level.id), level.id], declined: [...without(run.declined, level.id), level.id] });

export const addCards = (owned: StoryDeckEntry[], cards: StoryDeckEntry[]): StoryDeckEntry[] => {
  const next = owned.map((e) => ({ ...e }));
  cards.forEach((c) => {
    const have = next.find((e) => e.cardId === c.cardId);
    if (have) have.count += c.count;
    else next.push({ ...c });
  });
  return next;
};
export const markNew = (run: CampaignRun, ids: string[]) => [...ids, ...(run.untouched ?? []).filter((id) => !ids.includes(id))];

/** Whether the cards given in a level's conversation aren't the player's yet. (One who comes along on a quest does so once, wherever it is.) */
export const canBeGiven = (run: CampaignRun, level: StoryLevel): boolean =>
  level.companion ? !run.companions?.includes(level.companion) : !run.given?.includes(level.id);

/** A level's conversation is over: the cards given in it are the player's, the first time. */
export function takeGivenCards(run: CampaignRun, level: StoryLevel): CampaignRun {
  const cards = (level.dialogue ?? []).flatMap((line) => line.gives ?? []);
  if (cards.length === 0 || !canBeGiven(run, level)) return run;
  return saveCampaign({
    ...run,
    owned: addCards(run.owned, cards),
    untouched: markNew(run, cards.map((e) => e.cardId)),
    ...(level.companion ? { companions: [...(run.companions ?? []), level.companion] } : { given: [...(run.given ?? []), level.id] })
  });
}

export const takesGold = (level: StoryLevel): boolean => Boolean(level.dialogue?.some((line) => line.takesGold));

/** All the player's gold is stolen, until they finish the level they're at. (Nothing happens if they have none.) */
export const stealGold = (run: CampaignRun): CampaignRun =>
  run.gold ? saveCampaign({ ...run, gold: 0, stolenGold: (run.stolenGold ?? 0) + run.gold }) : run;

/** Each starter card's kills with a battle's added (battleKills: by the killer's card). */
export function addKills(before: Record<string, number> = {}, battleKills: Record<string, number>): Record<string, number> {
  const kills = { ...before };
  FIXED_CARDS.forEach(({ cardId }) => {
    if (battleKills[cardId]) kills[cardId] = (kills[cardId] ?? 0) + battleKills[cardId];
  });
  return kills;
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
  joined: StoryDeckEntry[] = [], // enemies who came over to the player's side in its battle
  result?: BattleResult // how its battle went, for its gold (none: it had no battle)
): CampaignRun {
  const kills = addKills(before.kills, battleKills);
  const run: CampaignRun = { ...before, inBattle: undefined, kills };
  const isQuest = Boolean(level.quest) && run.quest === level.id;
  if (isFinished(run, level) && !isQuest) return saveCampaign(run);
  const questsDone = (run.questsDone ?? 0) + (isQuest ? 1 : 0);
  const reward = isQuest && questsDone % QUESTS_FOR_STRONG === 0 ? { ...level.reward, strong: true } : level.reward;
  const { cards: won, points } = reward ? rollReward({ ...level, reward }, run, allCards, joined) : { cards: [], points: run.points };
  const owned = addCards(run.owned, won);
  const wonIds = won.map((e) => e.cardId);
  const upgrades = [...(run.upgrades ?? [])];
  if (won.length > 0) {
    FIXED_CARDS.forEach(({ cardId }) => {
      if ((kills[cardId] ?? 0) < KILLS_FOR_UPGRADE || !run.deck.some((e) => e.cardId === cardId)) return;
      const options = rollUpgradeOptions(cardId, owned, allCards, upgrades.flatMap((u) => u.options));
      // (nothing left to replace it with: it keeps its count)
      if (options.length === 0) return;
      upgrades.push({ from: cardId, options });
      kills[cardId] = 0;
    });
  }
  const returned = (takesGold(level) && run.stolenGold) || 0;
  const isPaid = Boolean(result && level.reward);
  const paid = { ...result!, ...(isQuest ? { quest: true } : {}) };
  return saveCampaign({
    ...run,
    owned,
    ...(upgrades.length > 0 ? { upgrades } : {}),
    untouched: markNew(run, wonIds),
    completed: [...without(run.completed, level.id), level.id],
    ...(run.declined?.includes(level.id) ? { declined: without(run.declined, level.id) } : {}),
    ...(level.epilogue ? { epilogue: level.id } : {}),
    ...(points === undefined ? {} : { points }),
    ...(isPaid || returned ? { gold: (run.gold ?? 0) + returned + (isPaid ? getBattleGold(paid) : 0) } : {}),
    ...(returned ? { stolenGold: undefined } : {}),
    ...(isPaid ? { newGold: { ...paid, ...(returned ? { returned } : {}) } } : {}),
    ...(isQuest ? { quest: undefined, questsDone, ...(isFinished(run, level) ? { replayed: (run.replayed ?? 0) + 1 } : {}) } : {}),
    ...(level.onward && level.battle?.waves ? { onwardWaves: level.battle.waves.length } : {}),
    ...(joined.length > 0 ? { joined: [...(run.joined ?? []), ...joined.map((e) => e.cardId)] } : {}),
    ...(won.length > 0 ? { newCards: won } : {})
  });
}
