import type { CardItem } from '../types/card';
import type { StoryLevel, StoryReward } from './story';
import { MAX_COPIES } from '../utils/deckText';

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

/** A campaign in progress: the cards the player has, the deck they made of them, and the levels they've finished. */
export interface CampaignRun {
  owned: StoryDeckEntry[];
  deck: StoryDeckEntry[];
  completed: string[]; // level ids
  seenIntros?: string[]; // ids of the maps whose intro has played
  newCards?: StoryDeckEntry[]; // just won, and not shown to the player yet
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

/** The campaign in progress, else (the first time in) a new one. */
export function loadCampaign(): CampaignRun {
  try {
    const saved = JSON.parse(localStorage.getItem(CAMPAIGN_KEY) || 'null');
    if (isCardList(saved?.deck)) {
      return {
        deck: saved.deck,
        owned: isCardList(saved.owned) ? saved.owned : saved.deck,
        completed: Array.isArray(saved.completed) ? saved.completed : [],
        seenIntros: Array.isArray(saved.seenIntros) ? saved.seenIntros : [],
        ...(isCardList(saved.newCards) ? { newCards: saved.newCards } : {})
      };
    }
  } catch {
    // (unreadable: a new one)
  }
  return currentRun ?? startNewCampaign();
}

/**
 * Picks a level's reward cards. The random ones are all different, and never a card the reward always gives, one that's
 * sitting out, or one the player already has as many of as a deck can hold.
 */
export function rollReward(
  reward: StoryReward,
  owned: StoryDeckEntry[],
  allCards: CardItem[],
  random: () => number = Math.random
): StoryDeckEntry[] {
  const out = (reward.cards ?? []).map((e) => ({ ...e }));
  (reward.random ?? []).forEach(({ count, set, basic }) => {
    const pool = allCards.filter(
      (c) =>
        c.set === set &&
        Boolean(c.basic) === basic &&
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
  });
  return out;
}

/** Finishes a level: the first time, its reward cards join the player's (and wait in newCards to be shown). */
export function completeLevel(run: CampaignRun, level: StoryLevel, allCards: CardItem[]): CampaignRun {
  if (run.completed.includes(level.id)) return run;
  const won = level.reward ? rollReward(level.reward, run.owned, allCards) : [];
  const owned = run.owned.map((e) => ({ ...e }));
  won.forEach((r) => {
    const have = owned.find((e) => e.cardId === r.cardId);
    if (have) have.count += r.count;
    else owned.push({ ...r });
  });
  return saveCampaign({
    ...run,
    owned,
    completed: [...run.completed, level.id],
    ...(won.length > 0 ? { newCards: won } : {})
  });
}
