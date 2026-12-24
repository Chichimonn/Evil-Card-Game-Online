import type { CardItem } from '../types/card';
import { MAX_COPIES } from '../utils/deckText';
import type { StoryLevel } from './story';
import { type CampaignRun, addCards, markNew, saveCampaign } from './storyDeck';

/** A shop on the campaign map, selling any card in the game: a place with no battle, where the player spends their gold (see StoryLevel's shop). */
export interface StoryShop {
  always?: string; // an item (see SHOP_ITEMS) that has one of its places until it's bought
  chance?: { item: string; of: number }; // an item that takes one of its places this often (0 to 1), each time it's restocked
  background?: string; // what it's like inside (as a level's background; none: its level's own)
  // Who keeps it: a character, who shows at the top right, and what they say when something's bought (thanksFor: when it's this item)
  keeper?: { id: string; thanks: string; thanksFor?: Record<string, string> };
}

/**
 * What's for sale besides cards. What they're for isn't told: the player only has them, for the rest of the campaign.
 * hint: shows while the item is pointed at in the shop, in the style of a level's name on the map.
 */
export const SHOP_ITEMS: Record<string, { name: string; price: number; art: string; hint?: string }> = {
  mysterious_jar: {
    name: 'Mysterious Jar',
    price: 125,
    art: '/assets/art/story-mode/mysterious_jar.png',
    hint: 'Does the strange insignia resemble anything?'
  },
  ornate_key: {
    name: 'Ornate Key',
    price: 175,
    art: '/assets/art/story-mode/ornate_key.png',
    hint: 'Almost impossibly ornate, unlike anything you’ve ever seen. Made of solid platinum with gems set in the handle.'
  }
};

const PLACES = 5;
// A card's price, by its AP
const CARD_PRICE = 30;
const PRICE_BY_AP: Record<number, number> = { 3: 50, 4: 99 };
export const getCardPrice = (card: CardItem): number => PRICE_BY_AP[card.ap] ?? CARD_PRICE;

// How likely each place is to hold a card with this much AP (out of 7). A 2 AP card is always a basic unit.
const AP_ODDS: { ap: number; weight: number }[] = [
  { ap: 2, weight: 4 },
  { ap: 3, weight: 2 },
  { ap: 4, weight: 1 }
];
// Not to be had before their time in the story
const NOT_FOR_SALE = ['drakerider_paladin', 'faceless_king'];

/** One of a shop's places: a card or an item. */
export interface ShopPlace {
  cardId?: string;
  item?: string;
  sold?: boolean;
}
export interface ShopStock {
  at: number; // how many levels the player had finished when it was stocked (see countLevels)
  places: ShopPlace[];
}

/** The levels finished, not counting shops and towns: each one more and the shops have new stock. */
export const countLevels = (run: CampaignRun, levels: StoryLevel[]): number =>
  run.completed.filter((id) => !levels.some((l) => l.id === id && (l.shop || l.town))).length + (run.replayed ?? 0);

/**
 * What a shop has for sale, all different. Each place's AP is rolled first (see AP_ODDS), then any card with that much. One the
 * player has as many of as a deck can hold is rolled again, once, for another with the same AP: that one stays, whatever it is.
 * places: how many there are. mostAp: no cards with more. fixed: cards (by id) that are there for certain.
 */
export function rollStock(
  shop: StoryShop,
  run: CampaignRun,
  allCards: CardItem[],
  random: () => number = Math.random,
  { places = PLACES, mostAp = Infinity, fixed = [] }: { places?: number; mostAp?: number; fixed?: string[] } = {}
): ShopPlace[] {
  const odds = AP_ODDS.filter((o) => o.ap <= mostAp);
  const cards = allCards.filter((c) => c.type !== 'token' && !c.isWall && !c.sittingOut && !c.storyOnly && !NOT_FOR_SALE.includes(c.id));
  const isForSale = (item: string) => !run.items?.includes(item);
  const items = [
    ...(shop.chance && isForSale(shop.chance.item) && random() < shop.chance.of ? [shop.chance.item] : []),
    ...(shop.always && isForSale(shop.always) ? [shop.always] : [])
  ];
  const isFull = (c: CardItem) => (run.owned.find((e) => e.cardId === c.id)?.count ?? 0) >= MAX_COPIES;
  const pick = (pool: CardItem[]): CardItem | undefined => pool[Math.floor(random() * pool.length)];
  const rollAp = () => {
    let left = random() * odds.reduce((sum, o) => sum + o.weight, 0);
    return (odds.find((o) => (left -= o.weight) < 0) ?? odds[0]).ap;
  };
  const picked = allCards.filter((c) => fixed.includes(c.id));
  for (let i = items.length + picked.length; i < places; i++) {
    const ap = rollAp();
    const pool = cards.filter((c) => c.ap === ap && !picked.includes(c));
    const first = pick(pool);
    const card = first && isFull(first) ? pick(pool.filter((c) => c !== first)) ?? first : first;
    if (card) picked.push(card);
  }
  // (the dearest last)
  picked.sort((a, b) => getCardPrice(a) - getCardPrice(b));
  return [...picked.map((c) => ({ cardId: c.id })), ...items.map((item) => ({ item }))];
}

/** The player comes to a shop: it has new stock if they've finished a level since it was last stocked, or paid for a fortune, else what was left. */
export function visitShop(run: CampaignRun, level: StoryLevel, levels: StoryLevel[], allCards: CardItem[]): CampaignRun {
  const at = countLevels(run, levels);
  if (!level.shop || (run.shops?.[level.id]?.at === at && !run.fortune)) return run;
  const places = rollStock(level.shop, run, allCards, Math.random, { fixed: run.fortune });
  return saveCampaign({ ...run, fortune: undefined, shops: { ...run.shops, [level.id]: { at, places } } });
}

export const getPrice = (place: ShopPlace, allCards: CardItem[]): number => {
  const card = allCards.find((c) => c.id === place.cardId);
  return card ? getCardPrice(card) : SHOP_ITEMS[place.item ?? '']?.price ?? 0;
};

/** Why the player can't buy it, or null if they can. */
export function whyNotBuy(run: CampaignRun, place: ShopPlace, allCards: CardItem[]): 'sold' | 'full' | 'gold' | null {
  if (place.sold || (place.item && run.items?.includes(place.item))) return 'sold';
  if (place.cardId && (run.owned.find((e) => e.cardId === place.cardId)?.count ?? 0) >= MAX_COPIES) return 'full';
  return (run.gold ?? 0) < getPrice(place, allCards) ? 'gold' : null;
}

/** Buys what's in one of a shop's places, which stays empty until the shop is restocked. */
export function buyFrom(run: CampaignRun, shopId: string, index: number, allCards: CardItem[]): CampaignRun {
  const stock = run.shops?.[shopId];
  const place = stock?.places[index];
  if (!stock || !place || whyNotBuy(run, place, allCards)) return run;
  return saveCampaign({
    ...run,
    gold: (run.gold ?? 0) - getPrice(place, allCards),
    ...(place.cardId ? { owned: addCards(run.owned, [{ cardId: place.cardId, count: 1 }]), untouched: markNew(run, [place.cardId]) } : {}),
    ...(place.item ? { items: [...(run.items ?? []), place.item] } : {}),
    shops: { ...run.shops, [shopId]: { ...stock, places: stock.places.map((p, i) => (i === index ? { ...p, sold: true } : p)) } }
  });
}
