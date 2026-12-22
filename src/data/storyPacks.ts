// A pack of a set's cards, as a reward
// (a set with only basic units, e.g. Bridging the Gap: as many cards, all basic)
export const basicPack = (set: string) => [{ count: 5, set, basic: true }];
export const pack = (set: string) => [
  { count: 2, set, basic: false },
  { count: 3, set, basic: true }
];
