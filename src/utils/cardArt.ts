import { CardItem } from '../types/card';

/**
 * The art files a card tries, in order: the art named after the card's id, else the one its data names. Story mode's own
 * cards only have the one their data names (in art/story-mode).
 */
export const getCardArtPaths = (card: CardItem): string[] =>
  card.storyOnly && card.art
    ? [`/assets/${card.art}`]
    : [`/assets/art/${card.id}.png`, `/assets/${card.art || `art/${card.id}.png`}`];
