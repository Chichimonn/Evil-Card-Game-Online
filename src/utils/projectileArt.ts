/**
 * The picture a ranged attack throws: public/assets/projectiles/<card id>.png, named as the card's art is, and drawn flying to
 * the right (it's turned to fly the way it's going). A unit with no picture throws a red dot.
 */
declare const __PROJECTILE_ART__: Record<string, string>;
const PICTURES: Record<string, string> = typeof __PROJECTILE_ART__ === 'undefined' ? {} : __PROJECTILE_ART__;

export const getProjectileArt = (cardId: string): string | null =>
  PICTURES[cardId] ? `/assets/projectiles/${cardId}.png?v=${PICTURES[cardId]}` : null;
