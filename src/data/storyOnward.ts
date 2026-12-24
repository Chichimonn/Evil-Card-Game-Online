import type { StoryLine } from './story';

// (cutOffBy: they don't get to finish. Another of the friends, picked at random, breaks in with this.)
type OnwardLine = string | { text: string; cutOffBy: string };

/**
 * What the player's friends say on "Onward!" tiles: the places on the map with no story of their own, where one of them has a
 * line and the way is clear. Any number of lines each. (While nobody has any, those places say COMING_SOON.)
 */
export const ONWARD_LINES: Record<string, OnwardLine[]> = {
  coward_knight: ['Do we have to?', 'If you insist…'],
  braggart_knight: ['Let’s go, team!', 'This should be no problem!'],
  foolish_mage: ['What were we doing again?', 'Hey! Something shiny this way!'],
  show_off_mage: ['I’ll burn us a trail!', 'Anyone need some potion before we go on?'],
  training_fighter: ['I think we’re really starting to get the hang of this!', 'Our hard work is paying off!'],
  peasant_fighter: ['Let’s keep our eyes peeled ahead.', 'Careful ahead! Let’s stick together.'],
  shoddy_engineer: [
    { text: 'Y’know, technically-', cutOffBy: 'C’mon!' },
    { text: 'This is great! Now with this data we can-', cutOffBy: 'C’mon!' }
  ]
};

const textOf = (line: OnwardLine) => (typeof line === 'string' ? line : line.text);
const keyOf = (speaker: string, line: OnwardLine) => `${speaker}: ${textOf(line)}`;

/**
 * Picks who speaks (each as likely as the others), then one of their lines (likewise). A line isn't said again until its
 * speaker has said all of theirs. `said` is what has been said this campaign; the new one comes back with the conversation.
 */
export function rollOnwardLines(
  said: string[] = [],
  random: () => number = Math.random,
  allLines: Record<string, OnwardLine[]> = ONWARD_LINES
): { lines: StoryLine[]; said: string[] } | null {
  const pick = <T,>(list: T[]): T => list[Math.floor(random() * list.length)];
  const speakers = Object.keys(allLines).filter((id) => allLines[id].length > 0);
  if (speakers.length === 0) return null;
  const speaker = pick(speakers);
  const keys = allLines[speaker].map((line) => keyOf(speaker, line));
  const isUsedUp = keys.every((key) => said.includes(key));
  const line = pick(allLines[speaker].filter((l) => isUsedUp || !said.includes(keyOf(speaker, l))));
  const lines: StoryLine[] =
    typeof line === 'string'
      ? [{ speaker, text: line }]
      : [
          { speaker, text: line.text, cutOff: true },
          { speaker: pick(Object.keys(allLines).filter((id) => id !== speaker)), text: line.cutOffBy }
        ];
  return { lines, said: [...(isUsedUp ? said.filter((key) => !keys.includes(key)) : said), keyOf(speaker, line)] };
}
