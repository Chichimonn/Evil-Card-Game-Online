import { CardItem } from '../types/card';

/**
 * Every class in the game, in rainbow order (each class's card colour is its place on the rainbow, see classColours).
 * A card's classes are read from its name, as a person would: the words of its name that are classes (e.g. "Flaming
 * Mage" is a Flaming and a Mage, "Elite Sniper" has no class). Cards carry no class tags.
 */
export const CLASSES = [
  'Fighter', // crimson
  'Blood', // dark red
  'Flaming', // red
  'Wildcat', // red-orange
  'Desert', // sandy beige
  'Plunderer', // orange-brown
  'Lancer', // bronze
  'Solar', // amber
  'Skeleton', // bone yellow
  'Lightning', // yellow
  'Ooze', // chartreuse
  'Plant', // green
  'Serpent', // dark green
  'Drakeling', // emerald
  'Alien', // teal
  'Illusion', // dark turquoise
  'Ghost', // cyan
  'Soul', // bright blue
  'Frozen', // ice blue
  'Nimbus', // sky blue
  'Ocean', // ocean blue
  'Knight', // steel blue
  'Warden', // dark grey
  'Smokescreen', // near-black grey
  'Lunar', // midnight blue
  'Mage', // indigo
  'Assassin', // violet
  'Sage', // purple
  'Fairy', // magenta
  'Engineer' // brass (own colour only)
];

/**
 * The words of a card's name, as written (e.g. "Order's Chosen": Order, s, Chosen). Matching a word is exact, spelling
 * and capitals: a class word is always its own word in a name, so one inside another word doesn't count (e.g. Phalanx
 * Greatooze is not an Ooze).
 */
export const nameWords = (card: Pick<CardItem, 'name'> | null | undefined): string[] =>
  (card?.name || '').split(/[^A-Za-z]+/).filter(Boolean);

/** Whether a card's name has this word (e.g. a requirement naming a unit, such as "Cook" for Combat Cook). */
export const nameHasWord = (card: Pick<CardItem, 'name'> | null | undefined, word: string): boolean =>
  nameWords(card).includes(word.trim());

/** A card's classes, in the order its name gives them (e.g. "Flaming Mage": Flaming, Mage). */
export function getCardClasses(card: Pick<CardItem, 'name'> | null | undefined): string[] {
  const out: string[] = [];
  nameWords(card).forEach((w) => {
    const cls = CLASSES.find((c) => c === w);
    if (cls && !out.includes(cls)) out.push(cls);
  });
  return out;
}

/** Whether a card is of this class (exactly as the class is written, e.g. 'Knight'). */
export const hasClass = (card: Pick<CardItem, 'name'> | null | undefined, cls: string): boolean =>
  getCardClasses(card).includes(cls.trim());
