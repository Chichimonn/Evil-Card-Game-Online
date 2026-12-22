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
 *   { ..., gives: [{ cardId: 'archer', count: 1 }] }          cards the player is given, shown right after this line
 *   { ..., choices: [{ label: 'Yes', lines: [...] }] }         the player answers, and the conversation goes on with those lines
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
  gives?: StoryDeckEntry[]; // (theirs once the conversation is over, whether or not they skipped to its end)
  choices?: StoryChoice[]; // (only on a level's last line)
}

/** An answer the player can give, and what's said then. */
export interface StoryChoice {
  label: string;
  lines: StoryLine[];
  declines?: boolean; // the level is passed by, for good: no battle and no reward
}

/** Units picked at random as in Endless: they cost this much altogether (see game/endless). */
export interface RolledWave {
  threat: number;
  basic?: boolean; // only basic units
  creatures?: boolean; // no humans
}
export type StoryWave = StoryDeckEntry[] | RolledWave;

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
  after?: string; // the level to finish before this one can be played
  fork?: string; // levels with the same one are a choice of paths: finishing one closes the others
  // The match it leads to: its waves of enemies, the next one coming in once the last is beaten (as in Endless). (None: the
  // level is only its conversation.)
  // charge: once only this many enemies are left, with no more waves to come, they use this ability, drawing its path. (Computer opponents use no other
  // ability that has a path to draw, here or in Endless.)
  // Or deck: the enemy plays a deck of its own, as a player does (see game/cpuDeck): both sides set up, then draw and
  // reinforce, and whoever has no units left loses.
  // allies: units (by card id) that start on the player's side, each in place of a card in their opening hand.
  // says: what one of the player's units (any one) says as a wave comes in (wave: 1 for the first)
  // deathCries: what an enemy says as it dies, and what one of the player's units then says. The next wave waits for them.
  battle?: {
    waves?: StoryWave[];
    deathCries?: { cardId: string; text: string; reply?: string }[];
    deck?: StoryDeckEntry[];
    allies?: string[];
    charge?: { abilityId: string; whenEnemiesLeft: number };
    says?: { wave: number; text: string }[];
  };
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
  // Where the player begins: a place on the map, with no level of its own
  start: { x: number; y: number; colour: string; name?: string };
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

const LEVEL_2: StoryLine[] = [
  { speaker: 'shoddy_engineer', text: 'Guys, I think we’ve really gone and done it now.' },
  { speaker: 'training_fighter', text: 'What? We won, didn’t we?' },
  { speaker: 'shoddy_engineer', text: 'Yeah, but at what cost? Don’t you think the king will keep sending guys? What chance do we stand?' },
  { speaker: 'braggart_knight', text: 'What, should we have yielded our home?' },
  { speaker: 'coward_knight', text: 'I’m scared now!' },
  { speaker: 'wooden_wall', text: '…' },
  { speaker: 'drakerider_paladin', side: 'right', text: 'Halt! By order of the king!' },
  { speaker: 'coward_knight', text: 'We surrender!' },
  { speaker: 'braggart_knight', text: 'No we don’t! Speak for yourself!' },
  { speaker: 'drakerider_paladin', text: 'Listen, I’m just used to saying that. They send me to supervise these types of outings.' },
  { speaker: 'drakerider_paladin', text: 'You guys better run if you don’t want more royal forces after you.' },
  { speaker: 'coward_knight', text: 'You’re not going to kill us?' },
  { speaker: 'drakerider_paladin', text: 'No! But just- Agh. Don’t say anything. Let that be the price you pay for your lives.' },
  { speaker: 'braggart_knight', text: 'Well, what now?', leave: ['drakerider_paladin'] },
  { speaker: 'shoddy_engineer', text: 'Looks like they’re on us!' },
  { speaker: 'coward_knight', text: 'Ahhhh!' },
  { speaker: 'wooden_wall', text: '…' },
  { speaker: 'frenzied_burster', side: 'right', text: 'Brugurglugrgrgle!' }
];

// The upper path's first level (3-1)
const LEVEL_3_HIGH: StoryLine[] = [
  { speaker: 'training_fighter', text: 'We need to hurry!' },
  { speaker: 'braggart_knight', text: 'Agreed. Fastest road is best.' },
  { speaker: 'peasant_fighter', text: 'Wait! I hear something.' },
  { speaker: 'skirmish_captain', side: 'right', text: 'Halt!' },
  { speaker: 'braggart_knight', text: 'Never!' },
  { speaker: 'training_fighter', text: 'This guy. Let me do the talking dude.' },
  { speaker: 'braggart_knight', text: 'Bu-' },
  { speaker: 'skirmish_captain', text: 'Think you can just kill the king’s own forces and get away with it? Men! To battle!' },
  { speaker: 'peasant_fighter', text: 'Come and get us!' }
];

// The lower path's first level (3-2)
const LEVEL_3_LOW: StoryLine[] = [
  { speaker: 'braggart_knight', text: 'Are you sure we should go this way?' },
  { speaker: 'training_fighter', text: 'Yes, you dingus. The royal forces are going to be after us! We can’t just take the main roads.' },
  { speaker: 'braggart_knight', text: 'Hey-' },
  { speaker: 'peasant_fighter', text: 'Guys, who is that?' },
  { speaker: 'happy_camper', side: 'right', text: 'Look at these village havers.' },
  { speaker: 'training_fighter', text: 'What?' },
  {
    speaker: 'happy_camper',
    text: 'Come over here and have a friggin sausage there buddy. Wouldn’t wanna spend so much time in your nice village that you forget to sit around the fire.'
  },
  { speaker: 'peasant_fighter', text: 'Is this guy alright?' },
  { speaker: 'happy_camper', text: 'Never been better!' },
  { speaker: 'training_fighter', text: 'Actually, all this talk about our village… We should tell him.' },
  { speaker: 'braggart_knight', text: 'We’ve been raided by the king’s forces.' },
  { speaker: 'happy_camper', text: 'I’ll come along with you, but fire wood is on you!' },
  { speaker: 'peasant_fighter', text: 'Alrighty then…', gives: [{ cardId: 'happy_camper', count: 1 }] },
  // (he's one of them now)
  { speaker: 'happy_camper', side: 'left', text: 'Forget the royals. That’s the least of your worries in these woods.' },
  { speaker: 'wooden_wall', text: '…' },
  { speaker: 'savage_grizzly', side: 'right', text: 'Sniff sniff' },
  { speaker: 'coward_knight', text: 'AHHH! A BEAR!' },
  { speaker: 'happy_camper', text: 'You guys make too much noise!' }
];

// The lower path's second level (4-2)
const LEVEL_4_LOW: StoryLine[] = [
  { speaker: 'happy_camper', text: 'Look! We’ve come upon a rare sight here in the deep woods!' },
  { speaker: 'training_fighter', text: 'What is it?' },
  { speaker: 'happy_camper', text: 'A fairy fountain! They’re always moving them around. Fairies don’t like to be easy to find.' },
  { speaker: 'bolstering_fairy', side: 'right', text: 'Travellers!' },
  { speaker: 'peasant_fighter', text: 'A real fairy!' },
  { speaker: 'bolstering_fairy', text: 'We are in need of your aid! A savage beast ahead is threatening our fountain.' },
  { speaker: 'braggart_knight', text: 'We’ll save you!' },
  {
    speaker: 'training_fighter',
    text: 'Will we though?',
    choices: [
      { label: 'Yes', lines: [{ speaker: 'braggart_knight', text: 'Of course! To battle!' }] },
      { label: 'No', declines: true, lines: [{ speaker: 'braggart_knight', text: 'Are you sure we shouldn’t have helped them?' }] }
    ]
  }
];

// A pack of a set's cards, as a reward
// (a set with only basic units, e.g. Bridging the Gap: as many cards, all basic)
const basicPack = (set: string) => [{ count: 5, set, basic: true }];
const pack = (set: string) => [
  { count: 2, set, basic: false },
  { count: 3, set, basic: true }
];

// What one of the player's units (any one still standing) says when an enemy kills another, in any campaign battle,
// and how often anyone does
export const REVENGE_CHANCE = 0.5;
export const REVENGE_LINES = ['You bastard!', 'You’ll pay for this!', 'Damn you!'];

// What a token left alone on the player's side (by its card's id) says as the battle is lost
export const LAST_WORDS: Record<string, string> = { wooden_wall: '…' };

export const COMING_SOON: StoryLine[] = [{ text: 'The rest of the story is coming soon. Stay tuned for more...' }];

export const INTRO_MAP: StoryMap = {
  id: 'intro',
  name: 'Chapter 0: Blood and Melons',
  image: '/assets/art/story-mode/intro-map.png',
  width: 1718,
  height: 944,
  intro: CHAPTER_0_INTRO,
  start: { x: 115, y: 234, colour: '#4a3022', name: 'Mountain Hideout' },
  levels: [
    {
      id: 'intro_1',
      name: 'Your Home Village',
      x: 236,
      y: 449,
      colour: '#293b2a',
      dialogue: LEVEL_1,
      battle: {
        waves: [[{ cardId: 'daring_cavalier', count: 3 }]],
        charge: { abilityId: 'mounted_charge', whenEnemiesLeft: 1 }
      },
      reward: {
        cards: [{ cardId: 'daring_cavalier', count: 1 }],
        random: pack('Realms of Man')
      }
    },
    {
      id: 'intro_2',
      name: 'The Start of the Road',
      x: 512,
      y: 464,
      colour: '#4f432e',
      after: 'intro_1',
      dialogue: LEVEL_2,
      battle: {
        waves: [
          [{ cardId: 'frenzied_burster', count: 1 }],
          [
            { cardId: 'crossbow_fighter', count: 2 },
            { cardId: 'frenzied_burster', count: 1 }
          ],
          [
            { cardId: 'halberd_fighter', count: 3 },
            { cardId: 'frenzied_burster', count: 2 }
          ]
        ],
        says: [{ wave: 1, text: 'What is that thing?' }]
      },
      reward: {
        cards: [{ cardId: 'frenzied_burster', count: 1 }],
        random: pack('Realms of Man')
      }
    },
    // The upper path
    {
      id: 'intro_3',
      name: 'The High Road',
      x: 774,
      y: 475,
      colour: '#323633',
      after: 'intro_2',
      fork: 'first_road',
      dialogue: LEVEL_3_HIGH,
      battle: {
        deck: [
          { cardId: 'crossbow_fighter', count: 3 },
          { cardId: 'dual_sword_fighter', count: 3 },
          { cardId: 'halberd_fighter', count: 3 },
          { cardId: 'spear_fighter', count: 3 },
          { cardId: 'duelist_fighter', count: 3 },
          { cardId: 'flaming_fighter', count: 3 },
          { cardId: 'frozen_fighter', count: 3 },
          { cardId: 'chain_whip_fighter', count: 3 },
          { cardId: 'tonfa_fighter', count: 3 },
          { cardId: 'combat_cook', count: 3 },
          { cardId: 'battle_engineer', count: 3 },
          { cardId: 'skirmish_captain', count: 3 },
          { cardId: 'frenzied_burster', count: 2 },
          { cardId: 'siege_mammoth', count: 2 }
        ]
      },
      reward: {
        cards: [{ cardId: 'skirmish_captain', count: 1 }],
        random: [...pack('Realms of Man'), ...basicPack('Bridging the Gap')]
      }
    },
    // The lower path
    {
      id: 'intro_4',
      name: 'The Longer Path',
      x: 600,
      y: 648,
      colour: '#543727',
      after: 'intro_2',
      fork: 'first_road',
      dialogue: LEVEL_3_LOW,
      battle: {
        waves: [[{ cardId: 'savage_grizzly', count: 1 }], [{ cardId: 'savage_grizzly', count: 2 }]],
        allies: ['happy_camper']
      },
      reward: {
        cards: [{ cardId: 'savage_grizzly', count: 1 }],
        random: pack('Realms of Man')
      }
    },
    {
      id: 'intro_5',
      name: 'Fairy Fountain',
      x: 791,
      y: 672,
      colour: '#2f4230',
      after: 'intro_4',
      dialogue: LEVEL_4_LOW,
      battle: {
        // (the beast, and then those that answer its call)
        waves: [
          [{ cardId: 'simian_sovereign', count: 1 }],
          { threat: 3, basic: true, creatures: true },
          { threat: 3, basic: true, creatures: true },
          { threat: 3, basic: true, creatures: true },
          { threat: 3, creatures: true },
          { threat: 3, creatures: true }
        ],
        deathCries: [{ cardId: 'simian_sovereign', text: 'OOOO! oOoOOO! OoOOOO!', reply: 'It’s calling for help!' }]
      },
      reward: {
        cards: [
          { cardId: 'bolstering_fairy', count: 1 },
          { cardId: 'simian_sovereign', count: 1 }
        ],
        random: pack('Realms of Man')
      }
    },
    { id: 'intro_6', x: 903, y: 606, colour: '#44352a' },
    // Where the paths meet again
    { id: 'intro_7', x: 1054, y: 480, colour: '#3e3524' },
    // To the desert
    { id: 'intro_8', x: 1263, y: 424, colour: '#2c302d' },
    { id: 'intro_9', x: 1359, y: 330, colour: '#524630' },
    // To the jungle
    { id: 'intro_10', x: 1206, y: 595, colour: '#3b4c3c' }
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
