/**
 * The campaign's story: its maps, the levels on them, and what is said in each.
 *
 * Writing a conversation: a list of lines, shown one at a time in the dialogue window. Characters are cards, by id.
 *
 *   { speaker: 'spear_fighter', side: 'left', text: '...' }   they pop in on that side if they aren't there yet, and talk
 *   { speaker: 'spear_fighter', text: '...' }                 already there: no side needed (a newcomer goes left)
 *   { speaker: 'spear_fighter', name: '???', text: '...' }    talks under another name than the card's
 *   { text: '...' }                                           narration: nobody is talking
 *   { ..., enter: [{ id: 'archer', side: 'right' }] }         others who pop in on this line without talking
 *   { ..., leave: ['spear_fighter'] }                         who pops out just before this line
 *
 * Two of the same card are told apart by a # after the id: 'daring_cavalier#1' and 'daring_cavalier#2'.
 * A side holds MAX_PER_SIDE at once: when another comes in, whoever there has been quiet the longest makes way for them.
 * Everyone still there pops out when the conversation ends.
 */
import type { StoryDeckEntry } from './storyDeck';

export type StorySide = 'left' | 'right';

export interface StoryLine {
  text: string;
  speaker?: string;
  side?: StorySide;
  name?: string;
  enter?: { id: string; side: StorySide }[];
  leave?: string[];
}

export interface StoryReward {
  cards?: StoryDeckEntry[]; // always these
  random?: { count: number; set: string; basic: boolean }[]; // and this many different cards, picked from a set
}

export interface StoryLevel {
  id: string;
  name?: string; // shown on hovering its tile, once it has one
  // Its tile's middle, in the map picture's own pixels (the red dot it covers)
  x: number;
  y: number;
  // The tile's colour: one of the board's earthy tones (see utils/earthyColors)
  colour: string;
  dialogue?: StoryLine[]; // (none: not written yet, so choosing it only says COMING_SOON)
  // The match it leads to: the enemies in it, all there from the start. (None: the level is only its conversation.)
  // charge: once only this many enemies are left, they use this ability, drawing its path. (Computer opponents use no other
  // ability that has a path to draw, here or in Endless.)
  battle?: { enemies: StoryDeckEntry[]; charge?: { abilityId: string; whenEnemiesLeft: number } };
  // The cards it gives the first time it's finished
  reward?: StoryReward;
}

export interface StoryMap {
  id: string;
  name: string;
  image: string;
  width: number;
  height: number;
  intro?: StoryLine[]; // plays by itself, after the map's name, the first time a campaign comes to it
  levels: StoryLevel[];
}

// ---- Chapter 0: Blood and Melons ----
const CHAPTER_0_INTRO: StoryLine[] = [
  { text: 'We start our journey here in the mountains, where you and your friends enjoy an ideal evening relaxing in your favourite hideaway.' },
  { text: 'Your village is one of the few peaceful ones in this realm, high in the southern mountains.' },
  { text: 'Here, the strongest among you hunt large game and forage melons from the jungle below.' },
  { text: 'However, the truth is, life is a little too good here. Some of the villagers, like you, loaf around more than anything.' },
  { speaker: 'show_off_mage', text: 'Ahh, it sure is nice to relax here in our mountain hideout. Anyone want some more Magic Potion?' },
  { speaker: 'training_fighter', text: 'Nah, I’m all good. I actually kind of have an uneasy feeling in my stomach right now.' },
  { speaker: 'wooden_wall', text: '…' },
  { speaker: 'shoddy_engineer', text: 'Guys, am I imagining it or is there more smoke than usual coming from the village?' },
  { speaker: 'peasant_fighter', text: 'It’s just the chimneys! We- Oh damn. No we should go check that out!' },
  { speaker: 'shoddy_engineer', text: 'That’s what I mean!' },
  { speaker: 'training_fighter', text: 'Let’s head back! Quickly!' }
];

const LEVEL_1: StoryLine[] = [
  { speaker: 'daring_cavalier#1', side: 'right', text: 'By order of the king, we claim these melons for the greater realm!' },
  { speaker: 'foolish_mage', text: 'But you can’t! These belong to our village! What else will we eat?' },
  { speaker: 'daring_cavalier#2', side: 'right', text: 'Silence! Even here, you are subjects of the king! How dare you refuse his demands?!' },
  { speaker: 'braggart_knight', text: 'By my sword, you won’t be taking anything!' },
  { speaker: 'peasant_fighter', text: 'Yeah!' },
  { speaker: 'training_fighter', text: 'Yeah!' },
  { speaker: 'wooden_wall', text: '…' },
  { speaker: 'show_off_mage', text: 'You want our supplies? Come and get ‘em!' },
  { speaker: 'daring_cavalier#1', text: 'Have at thee!' }
];

export const COMING_SOON: StoryLine[] = [{ text: 'The rest of the story is coming soon. Stay tuned for more...' }];

export const INTRO_MAP: StoryMap = {
  id: 'intro',
  name: 'Chapter 0: Blood and Melons',
  image: '/assets/art/story-mode/intro-map.png',
  width: 1718,
  height: 944,
  intro: CHAPTER_0_INTRO,
  levels: [
    {
      id: 'intro_1',
      x: 115,
      y: 234,
      colour: '#4a3022',
      dialogue: LEVEL_1,
      battle: {
        enemies: [{ cardId: 'daring_cavalier', count: 3 }],
        charge: { abilityId: 'mounted_charge', whenEnemiesLeft: 1 }
      },
      reward: {
        cards: [{ cardId: 'daring_cavalier', count: 1 }],
        random: [
          { count: 2, set: 'Realms of Man', basic: false },
          { count: 3, set: 'Realms of Man', basic: true }
        ]
      }
    },
    { id: 'intro_2', x: 236, y: 449, colour: '#293b2a' },
    { id: 'intro_3', x: 512, y: 464, colour: '#4f432e' },
    // The upper path
    { id: 'intro_4', x: 774, y: 475, colour: '#323633' },
    // The lower path
    { id: 'intro_5', x: 600, y: 648, colour: '#543727' },
    { id: 'intro_6', x: 791, y: 672, colour: '#2f4230' },
    { id: 'intro_7', x: 903, y: 606, colour: '#44352a' },
    // Where the paths meet again
    { id: 'intro_8', x: 1054, y: 480, colour: '#3e3524' },
    // To the desert
    { id: 'intro_9', x: 1263, y: 424, colour: '#2c302d' },
    { id: 'intro_10', x: 1359, y: 330, colour: '#524630' },
    // To the jungle
    { id: 'intro_11', x: 1206, y: 595, colour: '#3b4c3c' }
  ]
};

export interface StageCharacter {
  id: string;
  side: StorySide;
}

const MAX_PER_SIDE = 3;

/** The card a character is (see the # in the notes above). */
export const characterCardId = (id: string) => id.split('#')[0];

/** Who is on stage at a line: everyone who has come in by then (in the order they did) and not left. */
export function getStageAt(lines: StoryLine[], index: number): StageCharacter[] {
  let stage: StageCharacter[] = [];
  const lastActive = new Map<string, number>(); // the line each last came in or spoke on
  const add = (c: StageCharacter, at: number) => {
    lastActive.set(c.id, at);
    const there = stage.find((s) => s.id === c.id);
    if (there?.side === c.side) return;
    if (there) stage = stage.filter((s) => s !== there);
    const sameSide = stage.filter((s) => s.side === c.side);
    if (sameSide.length < MAX_PER_SIDE) {
      stage = [...stage, c];
      return;
    }
    // (into the place of the one who makes way, so nobody else has to shift)
    const quietest = sameSide.reduce((a, b) => (lastActive.get(b.id)! < lastActive.get(a.id)! ? b : a));
    stage = stage.map((s) => (s === quietest ? c : s));
  };
  lines.slice(0, index + 1).forEach((line, at) => {
    if (line.leave) stage = stage.filter((s) => !line.leave!.includes(s.id));
    line.enter?.forEach((c) => add(c, at));
    if (line.speaker) {
      const there = stage.find((s) => s.id === line.speaker);
      add({ id: line.speaker, side: line.side ?? there?.side ?? 'left' }, at);
    }
  });
  return stage;
}
