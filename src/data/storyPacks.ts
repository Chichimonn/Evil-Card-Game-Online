// A pack of a set's cards, as a reward
// (a set with only basic units, e.g. Bridging the Gap: as many cards, all basic)
export const basicPack = (set: string) => [{ count: 5, set, basic: true }];
// (reroll: classes there should be fewer of, see StoryReward's random)
export const pack = (set: string, reroll?: { classes: string[]; times: number }) => [
  { count: 2, set, basic: false, reroll },
  { count: 3, set, basic: true, reroll }
];
