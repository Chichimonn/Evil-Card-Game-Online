/**
 * The campaign's story: its maps, the levels on them, and what is said in each.
 *
 * Writing a conversation: a list of lines, shown one at a time in the dialogue window. Characters are cards, by id.
 *
 *   { speaker: 'spear_fighter', side: 'left', text: '...' }   they pop in on that side if they aren't there yet, and talk
 *   { speaker: 'spear_fighter', text: '...' }                 already there: no side needed (a newcomer goes left)
 *   { speaker: 'spear_fighter', name: '???', text: '...' }    talks under another name than the card's
 *   { text: '...' }                                           narration: nobody is talking
 *   { leave: ['spear_fighter'], text: '' }                    nobody says a thing: a moment for that, and it goes on by itself
 *   { ..., enter: [{ id: 'archer', side: 'right' }] }         others who pop in on this line without talking
 *   { ..., leave: ['spear_fighter'] }                         who pops out just before this line
 *   { ..., gives: [{ cardId: 'archer', count: 1 }] }          cards the player is given, shown right after this line
 *   { ..., takesGold: true }                                   all the player's gold is taken as this line comes (they get it back for finishing the level)
 *   { ..., choices: [{ label: 'Yes', lines: [...] }] }         the player answers, and the conversation goes on with those lines
 *
 *   { ..., startedAt: { J1: '...' } }                          what's said instead, if that's where the player started the chapter
 *   { ..., unlessDone: 'intro_10' }                            only said if the player hasn't finished that level
 *   { ..., ifMet: { id: 'crossroads_signkeeper', from: 1 } }   only said if they've met before (to: 0, only if they haven't)
 *
 * Two of the same card are told apart by a # after the id: 'daring_cavalier#1' and 'daring_cavalier#2'.
 * A side holds MAX_PER_SIDE at once: when another comes in, whoever there has been quiet the longest makes way for them.
 * Everyone still there pops out when the conversation ends.
 */
import type { StoryDeckEntry } from './storyDeck';
import type { StoryArena } from './storyArena';
import type { StoryShop } from './storyShop';
import type { StoryTown, TownPlace } from './storyTown';
import { CHAPTER_1_MAP } from './storyChapter1';
import { TOWER_MAP } from './storyTower';
import { DESERT_BACKGROUND } from './storyBackgrounds';
import { basicPack, pack } from './storyPacks';

export type StorySide = 'left' | 'right';

export interface StoryLine {
  text: string;
  startedAt?: Record<string, string>; // other text, by the level the player started the map at (see entrances)
  unlessDone?: string; // left out if the player has finished this level
  ifMet?: { id: string; from?: number; to?: number }; // left out unless the player has met this character (a card id) this many times before (see timesMet)
  // Left out unless this card came along with the player (and they still have it) at that level (they finished it without passing
  // it by), or without a level, as an enemy who came over to them in a battle (see surrender)
  ifJoined?: { level?: string; cardId: string };
  // Now and then (chance: 0 to 1) something else is said, about a subject picked at random that nobody has brought up yet in this
  // conversation. texts: how the first one to do so puts it, then how the ones after do ('{}' is where the subject goes).
  byChance?: { chance: number; texts: string[]; subjects: string[] };
  cutOff?: boolean; // the next line breaks in on this one, by itself, as soon as it's out
  speaker?: string;
  anyOf?: string[]; // in place of a speaker: one of these, picked at random each time the conversation is had
  with?: string[]; // others who say it in unison with the speaker
  side?: StorySide;
  name?: string;
  quiet?: boolean; // the speaker stays dimmed, as if they weren't the one talking
  outline?: boolean; // the speaker is only a dark shape, until they say a line without this
  enter?: { id: string; side: StorySide }[];
  leave?: string[];
  gives?: StoryDeckEntry[]; // (theirs once the conversation is over, whether or not they skipped to its end)
  takesGold?: boolean; // all the player's gold is stolen as this line comes, until they finish the level (also if they skip past it)
  choices?: StoryChoice[]; // (only on a level's last line, or on the last one said to an answer: another question)
  background?: string; // the picture behind the conversation changes to this one from here on (its path)
  notice?: string; // over the choices: something the player should know before they answer
}

/** An answer the player can give, and what's said then. */
export interface StoryChoice {
  label: string;
  lines: StoryLine[];
  declines?: boolean; // the level is passed by, for good (unless it's one the player mayReturn to): no battle and no reward
  settles?: StoryReward; // the level is finished without its battle, for this reward in place of the usual one
  visits?: TownPlace; // (in a town) what the player does there next
  brawl?: { ally: string; foe: string }; // (at its tavern) who fights whom, by card id
  closed?: boolean; // it can't be picked now
  goesTo?: string; // once the level is finished and its reward seen, on to this one (its id), as if the player had chosen it (unless they've finished it)
}

/** Units picked at random as in Endless: they cost this much altogether (see game/endless). */
export interface RolledWave {
  threat: number;
  basic?: boolean; // only basic units
  creatures?: boolean; // no humans
}
/** Part of a wave: this many different basic units of a class, picked at random. */
export interface RandomBasics {
  randomBasics: string; // the class
  count: number;
}
/** Part of a wave: these units. damage: how much they've already taken as they come in (for a lone unit that's too much for the player at full HP). */
export interface WaveUnits extends StoryDeckEntry {
  damage?: number;
  extra?: boolean; // on top of the rest: they always come (see thinWave)
}
export type StoryWave = (WaveUnits | RandomBasics)[] | RolledWave;

export interface StoryReward {
  cards?: StoryDeckEntry[]; // always these
  ifFull?: string; // a set: in place of each of those cards the player has as many of as a deck can hold, a random basic unit from it
  // And one of two cards: the first if the player owns at least this many basic units with this word in their names (every copy
  // counts, in their deck or not), else the other
  ifHas?: { basics: number; word: string; cardId: string; otherwise: string };
  // And this many different cards, picked from a set and/or a class (for upgrades, ones that ask for that class; fought: only ones its battle's waves or enemy deck had, not counting rolled ones)
  // newFirst: ones the player has none of come first. Once there are no more of those, it's any of them: one they have as many
  // of as a deck can hold is picked again, once, and if that's another of those there's no card.
  // reroll: one of any of these classes (or an upgrade that asks for one) is picked again, up to this many times. These are free:
  // the cards passed over aren't ones the player was denied, so they're worth no hidden points.
  // basic: only basic units, or only upgrades (none: either). creatures: no humans. not: none of these classes (or upgrades that ask for one)
  random?: { count: number; set?: string; cls?: string; not?: string[]; creatures?: boolean; basic?: boolean; fought?: boolean; newFirst?: boolean; reroll?: { classes: string[]; times: number } }[];
  packs?: number; // this many booster packs (see storyPacks), each of a different set picked at random
  drops?: boolean | 'chance'; // each enemy its battle's waves (the ones not rolled) had may leave its card (see getDropChance), and one of them, picked at random, always does (not with 'chance')
  enemyCards?: boolean; // one of each card its battle's waves (the ones not rolled) had that the player has none of
  unowned?: string; // one of every basic unit of this class that the player has none of
  topUp?: { cls: string; to: number }; // different random basic units of this class, until the player has this many (every copy of any of them counts)
  // This many different upgrades (promotes, fusions and tributes, of any set) that name something a basic unit in the player's deck is
  upgrades?: number;
  strong?: boolean; // and a 4 AP unit, as when the player has enough hidden points (see storyDeck's POINTS_FOR_BONUS)
  // This many different Tribute units that take this many basic units: ones that take any, or that ask for something a basic unit
  // the player has (in their deck or not) is
  tributes?: { count: number; of: number };
  // A 4 AP unit the player has none of, but could bring into play with basic units they have (in their deck or not). If they
  // have all of those, another copy of one; and if they can't hold any more of them, any other 4 AP unit. copiesOfFirst: how
  // many copies it is if they've no 4 AP unit at all yet. not: never these (card ids)
  usable4Ap?: { copiesOfFirst: number; not: string[] };
}

export interface StoryLevel {
  id: string;
  name?: string; // shown on hovering its tile, once it has one
  // Its tile's middle, in the map picture's own pixels (the red dot it covers)
  x: number;
  y: number;
  // The tile's colour: one of the board's earthy tones (see utils/earthyColors)
  colour: string;
  dialogue?: StoryLine[]; // (none: not written yet, so choosing it only says COMING_SOON, unless it's an onward one)
  // No story of its own: one of the player's friends says a line picked at random (see storyOnward), then there's a random
  // battle with the enemies of this area (see storyOnwardBattles)
  onward?: string;
  // It's a shop: there's no battle, and after its conversation (only the first time) the player can buy things
  shop?: StoryShop;
  // It's an arena, which the player can come back to: its battle is an endless one, and losing it doesn't end the campaign
  arena?: StoryArena;
  // It's a town, which the player can come back to: after its conversation (only the first time) they pick what to do there
  town?: StoryTown;
  companion?: string; // a beaten enemy (a card id) who comes along with the player here (see storyTown's withCompanion)
  quest?: boolean; // the player is here on a quest (see storyTown): it can be played again if it was finished before, and pays twice the gold
  after?: string | string[]; // the level to finish before this one can be played (several: any one of them)
  // (A level with no battle has its conversation in front of this, instead of the map)
  background?: string; // what its battle is fought on: a set, for that set's background, or a picture's path (without one, the default background)
  fork?: string; // levels with the same one are a choice of paths: setting off on one (its battle starting, or finishing it) closes the others for good
  peaceful?: { ifBeaten: string; dialogue: StoryLine[]; background?: string }; // if the player has beaten this level (its id; passing it by doesn't count), there's only this conversation here: no battle and no reward
  hardFight?: string; // one of its map's hardest fights, and the rebel faction it's against. The player isn't told: how many they've beaten is for later chapters to look back on
  mayReturn?: boolean; // passed by on the player's answer, it can still be played later (the roads past it are open meanwhile)
  turnsBack?: string; // there's only its conversation, after which the player is sent back to this map (its id). It's never finished: it's the same every time they come
  epilogue?: StoryLine[]; // what's said once its battle is won, before the reward is shown
  // The match it leads to: its waves of enemies, the next one coming in once the last is beaten (as in Endless), each a pool that
  // about two thirds of comes from (see thinWave). (None: the
  // level is only its conversation.)
  // heldBack: an ability its enemies don't use until this many of them are left, with no more waves to come: their last stand
  // noRangedPromotes: the cards under its waves' promoted (and fused) units are never ones with a ranged attack
  // Or deck: the enemy plays a deck of its own, as a player does (see game/cpuDeck): both sides set up, then draw and
  // reinforce, and whoever has no units left loses.
  // allies: units (by card id) that start on the player's side, each in place of a card in their opening hand.
  // says: what one of the player's units (any one) says as a wave comes in (wave: 1 for the first), or one of the wave's own
  // (byEnemy), and what the rest of that wave then says together (others). by: only this unit (a card id) says it. seesHuman: not
  // as the wave comes in, but once, as soon as the player has a human unit in play during it
  // deathCries: what an enemy says as it dies (wave: only in that one, 1 for the first), and what one of the player's units
  // then says. The next wave (or winning the battle, if it was the last enemy) waits for them.
  // firstIsAll: the first wave looks like the whole fight. It isn't numbered, and the ones after it count from 1. (Waves
  // before rolled ones are like that anyway.)
  // background: what it's fought on, if not the level's own (a picture's path).
  // ambush: (waits: the first wave is already there as the battle opens. And with a greeting, the first wave is already there as the battle opens, before anything is set up, and says it.) The first time the player's units come to a higher Threat Level than this altogether, the enemy says its line and
  // the player's hand is discarded. If that's while they're still setting up, the enemy is there at once and the game starts.
  // surrender: the first of these enemies left with less than this much HP says its line and is gone (it dies, but goes to no
  // graveyard). The player is given its card along with the reward if they win.
  // endless: as in Endless, its waves never stop, and none of the leaveOut units (card ids) come
  battle?: {
    waves?: StoryWave[];
    endless?: { leaveOut?: string[] };
    background?: string;
    ambush?: { greeting?: string; waits?: boolean; threatOver: number; text: string };
    surrender?: { cardId: string; belowHp: number; text: string };
    deathCries?: { cardId: string; text: string; reply?: string; wave?: number }[];
    firstIsAll?: boolean;
    deck?: StoryDeckEntry[];
    allies?: string[];
    brawl?: boolean; // one unit against another, with no cards: it starts by itself, and losing it doesn't end the campaign
    heldBack?: { abilityId: string; untilEnemiesLeft: number };
    noRangedPromotes?: boolean;
    says?: { wave: number; text: string; byEnemy?: boolean; others?: string; by?: string; seesHuman?: boolean }[];
  };
  // The cards it gives the first time it's finished
  reward?: StoryReward;
}

/** A way off a map, to another one (leadsTo: its id), once a level is finished (after: its id). */
export interface StoryExit {
  x: number;
  y: number;
  colour: string;
  name?: string;
  leadsTo: string;
  after: string;
}

/** What's said at a chapter's checkpoints, from the top: the last line is followed by where the way out leads. */
export interface StoryCheckpoint {
  exits: Record<string, string>; // where the next chapter starts, by the level's id
  thanks: string;
  next: string;
  about: string;
  asks: string; // answered with yes or no
  starts: string;
}

export interface StoryMap {
  id: string;
  name: string;
  image: string;
  width: number;
  height: number;
  tileWidth?: number; // for a map whose red dots are too big for the usual tiles to cover
  intro?: StoryLine[]; // plays by itself, after the map's name, the first time a campaign comes to it
  // Where the player begins: a place on the map, with no level of its own. Choosing it plays the intro again, or goes to
  // another map (leadsTo: its id).
  start: { x: number; y: number; colour: string; name?: string; leadsTo?: string };
  levels: StoryLevel[];
  // Which levels are joined, on a map whose roads make a web: finishing one opens all it's joined to, either way. (Without
  // these, each level's own "after" says what comes before it.)
  roads?: [string, string][];
  // The level the player starts at, by the level they finished on the map before. Its conversation is only for those who
  // start there: to anyone who comes to it later, there's nothing there (NOTHING_HERE).
  entrances?: { after: string; level: string }[];
  exits?: StoryExit[]; // ways off the map to other ones
  isSideArea?: boolean; // not a chapter: its name doesn't come up the first time there
  next?: string; // the map that follows, once a level that's one of its entrances is finished
  // The levels by its ways out are checkpoints: finishing one, or coming back to it, asks the player whether to save their
  // campaign there (see storyDeck's saveCheckpoint). They can play on either way.
  checkpoint?: StoryCheckpoint;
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
  { speaker: 'peasant_fighter', text: 'It’s just the chimneys! We- Oh damn. No, we should go check that out!' },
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
  { speaker: 'show_off_mage', text: 'You want our supplies? Come and get ’em!' },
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
  { speaker: 'braggart_knight', text: 'No, we don’t! Speak for yourself!' },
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
  { speaker: 'training_fighter', text: 'This guy. Let me do the talking, dude.' },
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
    text: 'Come over here and have a friggin’ sausage there, buddy. Wouldn’t wanna spend so much time in your nice village that you forget to sit around the fire.'
  },
  { speaker: 'peasant_fighter', text: 'Is this guy alright?' },
  { speaker: 'happy_camper', text: 'Never been better!' },
  { speaker: 'training_fighter', text: 'Actually, all this talk about our village… We should tell him.' },
  { speaker: 'braggart_knight', text: 'We’ve been raided by the king’s forces.' },
  { speaker: 'happy_camper', text: 'I’ll come along with you, but firewood is on you!' },
  { speaker: 'peasant_fighter', text: 'Alrighty then…', gives: [{ cardId: 'happy_camper', count: 1 }] },
  // (he's one of them now)
  { speaker: 'happy_camper', side: 'left', text: 'Forget the royals. That’s the least of your worries in these woods.' },
  { speaker: 'wooden_wall', text: '…' },
  { speaker: 'savage_grizzly', side: 'right', text: 'Sniff sniff.' },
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
    text: 'Will we, though?',
    choices: [
      { label: 'Yes', lines: [{ speaker: 'braggart_knight', text: 'Of course! To battle!' }] },
      { label: 'No', declines: true, lines: [{ speaker: 'braggart_knight', text: 'Are you sure we shouldn’t have helped them?' }] }
    ]
  }
];

// The lower path's last level (5-2)
const LEVEL_5_LOW: StoryLine[] = [
  { speaker: 'happy_camper', text: 'Normally I’d say this is as far as I’ll go, but I guess I’m with you guys now.' },
  { speaker: 'training_fighter', text: 'We appreciate your help in those woods.' },
  { speaker: 'happy_camper', text: 'Don’t mention it.' },
  { speaker: 'wooden_wall', text: '…' },
  { speaker: 'daring_cavalier', side: 'right', text: 'Found them!' },
  { speaker: 'show_off_mage', text: 'Damn it! We JUST stepped out of the woods!' },
  { speaker: 'crossbow_fighter', side: 'right', text: 'Save it for the judge!' },
  { speaker: 'show_off_mage', text: 'Huh?' }
];

// Where the paths meet again (4), whichever way the player goes on
const LEVEL_4_AMBUSH: StoryLine[] = [
  { speaker: 'drakerider_paladin#1', side: 'right', text: 'Not so fast!' },
  { speaker: 'drakerider_paladin#2', side: 'right', text: 'I told you that you had better run.' },
  { speaker: 'drakerider_paladin#1', text: 'You what?' },
  { speaker: 'drakerider_paladin#2', text: 'These are the ones that got away from me earlier.' },
  { text: 'As he says it, you can see him wink through the helmet.' },
  { speaker: 'drakerider_paladin#1', text: 'Well then. As supervisors of this mission, we can’t report a failure.' },
  { speaker: 'foolish_mage', text: 'Can’t we just go back and give them the melons?' },
  { speaker: 'coward_knight', text: 'The m-melons?' },
  { speaker: 'braggart_knight', text: 'No! It’s too late now. Besides, what would we eat?' },
  { speaker: 'drakerider_paladin#2', text: 'I’m sorry. Raise your guards!' }
];
// (which way they say changes nothing: the player picks the road itself on the map afterwards)
const LEVEL_4: StoryLine[] = [
  { speaker: 'shoddy_engineer', text: 'We need to make a decision here, team.' },
  { speaker: 'training_fighter', text: 'What is it?' },
  { speaker: 'shoddy_engineer', text: 'The path ahead! We can choose to either go through the desert, or go through the jungle.' },
  {
    speaker: 'braggart_knight',
    text: 'So? What should we do?',
    choices: [
      { label: 'Desert', lines: LEVEL_4_AMBUSH },
      { label: 'Jungle', lines: LEVEL_4_AMBUSH }
    ]
  }
];

// The jungle road's first level (5-J)
const LEVEL_5_JUNGLE: StoryLine[] = [
  { speaker: 'happy_camper', text: 'Chose the jungle, eh? That’s what I would’ve done.' },
  { speaker: 'braggart_knight', text: 'I’ll slay us a monkey to eat!' },
  { speaker: 'training_fighter', text: 'I’ll find water!' },
  { speaker: 'plant_knight', side: 'right', text: 'Not so fast!' },
  { speaker: 'braggart_knight', text: 'Trust me, buddy, you don’t wanna know what usually happens when someone says that.' },
  { speaker: 'plant_knight', text: 'Why?' },
  { speaker: 'coward_knight', text: 'Shouldn’t we hear her out?' },
  { speaker: 'plant_knight', text: 'We won’t hear it! Humans are a scourge on nature! We stand between you and the jungle!' },
  { speaker: 'peasant_fighter', text: 'Oh brother…' },
  { speaker: 'show_off_mage', text: 'Wait a second. What are you then?' },
  { speaker: 'plant_knight', text: 'I’m Plant Knight!' },
  { speaker: 'plant_lasher', side: 'right', text: '…!!!' },
  { speaker: 'jaw_plant', side: 'right', text: '…!!!' },
  { speaker: 'peasant_fighter', text: 'Never mind this talk! Let’s fight!' }
];

// The desert road's first level (5-D)
const LEVEL_5_DESERT: StoryLine[] = [
  { speaker: 'happy_camper', text: 'The desert? Why’d you choose this way?' },
  { speaker: 'peasant_fighter', text: 'I prefer this anyway.' },
  { speaker: 'coward_knight', text: 'Maybe since nobody lives out here, there’ll be no enemies.' },
  { speaker: 'spitfire_drake', side: 'right', text: 'GRRRR!' },
  { speaker: 'peasant_fighter', text: 'You had to say it…' },
  { speaker: 'braggart_knight', text: 'We can take this thing on!' },
  // (the joke: the drake reads its stage direction out as if it were a line)
  { speaker: 'spitfire_drake', text: 'Breathes fire like a drake…' },
  { speaker: 'foolish_mage', text: 'What?' }
];

// The desert road's second level (6-D)
const LEVEL_6_DESERT: StoryLine[] = [
  { speaker: 'peasant_fighter', text: 'I like the sand!' },
  { speaker: 'foolish_mage', text: 'Speak for yourself!' },
  { speaker: 'peasant_fighter', text: 'I did…' },
  { speaker: 'desert_cactus_plant#1', side: 'right', text: 'Prickle Prickle Prickle!' },
  { speaker: 'peasant_fighter', text: 'Did I speak too soon, though?' },
  { speaker: 'show_off_mage', text: 'Honestly? You might’ve…' },
  { speaker: 'desert_cactus_plant#1', text: 'Prickle!' },
  { speaker: 'desert_cactus_plant#2', side: 'right', text: 'Prickle!' },
  { speaker: 'desert_cactus_plant#3', side: 'right', text: 'Prickle!' }
];

// What one of the player's units (any one still standing) says when an enemy kills another, in any campaign battle,
// and how often anyone does
export const REVENGE_CHANCE = 0.5;
export const REVENGE_LINES = ['You bastard!', 'You’ll pay for this!', 'Damn you!'];

// What a token left alone on the player's side (by its card's id) says as the battle is lost
export const LAST_WORDS: Record<string, string> = { wooden_wall: '…' };

export const COMING_SOON: StoryLine[] = [{ text: 'The rest of the story is coming soon. Stay tuned for more...' }];
// At the place where others start the chapter (see entrances)
export const NOTHING_HERE: StoryLine[] = [{ text: 'There’s nothing here...' }];

export const INTRO_MAP: StoryMap = {
  id: 'intro',
  name: 'Chapter 0: Blood and Melons',
  image: '/assets/art/story-mode/intro-map.png',
  width: 1718,
  height: 944,
  intro: CHAPTER_0_INTRO,
  next: 'chapter_1',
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
        waves: [[{ cardId: 'daring_cavalier', count: 2 }]],
        noRangedPromotes: true,
        heldBack: { abilityId: 'mounted_charge', untilEnemiesLeft: 1 }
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
      background: 'Flutter of Fairies',
      x: 791,
      y: 672,
      colour: '#524630',
      after: 'intro_4',
      dialogue: LEVEL_4_LOW,
      battle: {
        // (the beast, and then those that answer its call)
        waves: [
          [{ cardId: 'simian_sovereign', count: 1, damage: 14 }],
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
    {
      id: 'intro_6',
      name: 'Out of the Woods',
      x: 903,
      y: 606,
      colour: '#44352a',
      after: 'intro_5',
      dialogue: LEVEL_5_LOW,
      battle: {
        waves: [
          [
            { cardId: 'daring_cavalier', count: 1 },
            { cardId: 'crossbow_fighter', count: 2 },
            { cardId: 'imbued_knight', count: 2 }
          ],
          [
            { cardId: 'daring_cavalier', count: 1 },
            { cardId: 'frenzied_burster', count: 1 },
            { cardId: 'crossbow_fighter', count: 2 },
            { cardId: 'halberd_fighter', count: 2 }
          ],
          [
            { cardId: 'daring_cavalier', count: 1 },
            { cardId: 'frenzied_burster', count: 2 },
            { cardId: 'crossbow_fighter', count: 1 },
            { cardId: 'imbued_knight', count: 1 },
            { cardId: 'halberd_fighter', count: 1 }
          ]
        ],
        heldBack: { abilityId: 'mounted_charge', untilEnemiesLeft: 1 }
      },
      reward: { enemyCards: true, upgrades: 5 }
    },
    // Where the paths meet again
    {
      id: 'intro_7',
      name: 'A Perilous Choice',
      x: 1054,
      y: 480,
      colour: '#3e3524',
      after: ['intro_6', 'intro_3'],
      dialogue: LEVEL_4,
      battle: {
        deck: [
          { cardId: 'arbalest_knight', count: 3 },
          { cardId: 'imbued_knight', count: 3 },
          { cardId: 'polearm_knight', count: 3 },
          { cardId: 'greatsword_knight', count: 3 },
          { cardId: 'javelin_knight', count: 3 },
          { cardId: 'battle_engineer', count: 3 },
          { cardId: 'longbow_knight', count: 2 },
          { cardId: 'twinaxe_plunderer', count: 3 },
          { cardId: 'powder_keg_plunderer', count: 3 },
          { cardId: 'vanguard_commander', count: 3 },
          { cardId: 'drakerider_paladin', count: 3 },
          { cardId: 'quartermaster_plunderer', count: 2 },
          { cardId: 'high_seas_captain', count: 2 },
          { cardId: 'daring_cavalier', count: 2 },
          { cardId: 'frenzied_burster', count: 2 }
        ],
        surrender: { cardId: 'drakerider_paladin', belowHp: 5, text: 'Wait! I never wanted this. I’ll join your cause.' }
      },
      reward: {
        cards: [{ cardId: 'vanguard_commander', count: 1 }],
        random: pack('Wrath of the Elements'),
        upgrades: 5
      }
    },
    // To the desert
    {
      id: 'intro_8',
      name: 'Valley Passage to the Desert',
      x: 1263,
      y: 424,
      colour: '#2c302d',
      after: 'intro_7',
      fork: 'second_road',
      dialogue: LEVEL_5_DESERT,
      background: DESERT_BACKGROUND,
      battle: {
        waves: [
          [{ cardId: 'spitfire_drake', count: 1 }],
          [
            { cardId: 'flaming_drakeling', count: 1 },
            { cardId: 'spitfire_drake', count: 1 }
          ],
          [
            { cardId: 'blood_drakeling', count: 2 },
            { cardId: 'flaming_drakeling', count: 1 },
            { cardId: 'carrion_drakeling', count: 2 }
          ],
          [
            { cardId: 'platinum_drakeling', count: 1 },
            { cardId: 'flaming_drakeling', count: 1 },
            { cardId: 'spitfire_drake', count: 2 }
          ]
        ]
      },
      reward: {
        cards: [{ cardId: 'spitfire_drake', count: 1 }],
        random: [{ count: 3, cls: 'Drakeling', basic: true, fought: true }, ...pack('Wrath of the Elements')]
      }
    },
    {
      id: 'intro_9',
      name: 'A Desert Welcome',
      x: 1359,
      y: 330,
      colour: '#524630',
      after: 'intro_8',
      dialogue: LEVEL_6_DESERT,
      background: DESERT_BACKGROUND,
      battle: {
        waves: [
          [{ cardId: 'desert_cactus_plant', count: 3 }],
          [
            { cardId: 'desert_scorpion', count: 2 },
            { cardId: 'desert_pack_wildcat', count: 1 },
            { cardId: 'desert_scarab', count: 1 }
          ],
          [
            { cardId: 'desert_cactus_plant', count: 1 },
            { cardId: 'desert_scorpion', count: 1 },
            { cardId: 'desert_pack_wildcat', count: 2 },
            { cardId: 'desert_scarab', count: 1 }
          ],
          [
            { cardId: 'ravenous_sandshark', count: 1 },
            { cardId: 'desert_scorpion', count: 2 },
            { cardId: 'desert_scarab', count: 1 }
          ],
          [
            { cardId: 'ravenous_sandshark', count: 2 },
            { cardId: 'desert_scorpion', count: 2 },
            { cardId: 'desert_scarab', count: 2 }
          ]
        ]
      },
      reward: {
        cards: [
          { cardId: 'desert_cactus_plant', count: 1 },
          { cardId: 'desert_scorpion', count: 1 },
          { cardId: 'desert_pack_wildcat', count: 1 }
        ],
        random: [
          { count: 2, cls: 'Desert', basic: true },
          { count: 2, cls: 'Desert', basic: false }
        ]
      }
    },
    // To the jungle
    {
      id: 'intro_10',
      name: 'A Warm Jungle Welcome',
      x: 1206,
      y: 595,
      colour: '#3b4c3c',
      after: 'intro_7',
      fork: 'second_road',
      dialogue: LEVEL_5_JUNGLE,
      battle: {
        waves: [
          [
            { cardId: 'plant_knight', count: 1 },
            { cardId: 'jaw_plant', count: 1 },
            { cardId: 'plant_lasher', count: 1 }
          ],
          [
            { cardId: 'plant_lasher', count: 3 },
            { cardId: 'elder_pine_treant', count: 1 }
          ],
          [
            { cardId: 'jaw_plant', count: 2 },
            { cardId: 'plant_lasher', count: 2 },
            { cardId: 'plant_knight', count: 2 },
            { cardId: 'lumbering_treeback', count: 1 }
          ],
          [
            { cardId: 'elder_pine_treant', count: 2 },
            { cardId: 'plant_knight', count: 2 },
            { randomBasics: 'Plant', count: 2 }
          ]
        ],
        heldBack: { abilityId: 'log_roll', untilEnemiesLeft: 1 }
      },
      reward: { random: [{ count: 5, cls: 'Plant', basic: true }, ...pack('Wrath of the Elements')] }
    }
  ]
};

export interface StageCharacter {
  id: string;
  side: StorySide;
}

const MAX_PER_SIDE = 3;

/** The card a character is (see the # in the notes above). */
export const characterCardId = (id: string) => id.split('#')[0];

/**
 * How many of each card (by its id) are seen in a level's scenes, before or after its battle, or speak in it: the player has met them,
 * so they're always there in the waves that have them (see thinWave).
 */
export function getSceneCast(level: StoryLevel): Record<string, number> {
  const seen = new Set<string>();
  const look = (lines: StoryLine[] = []) =>
    lines.forEach((l) => {
      [l.speaker, ...(l.with ?? []), ...(l.anyOf ?? []), ...(l.enter ?? []).map((e) => e.id)].forEach((id) => id && seen.add(id));
      l.choices?.forEach((c) => look(c.lines));
    });
  look(level.dialogue);
  look(level.epilogue);
  const cast: Record<string, number> = {};
  seen.forEach((id) => (cast[characterCardId(id)] = (cast[characterCardId(id)] ?? 0) + 1));
  const speakers = [...(level.battle?.deathCries ?? []).map((c) => c.cardId), ...(level.battle?.says ?? []).map((s) => s.by), level.battle?.surrender?.cardId];
  speakers.forEach((id) => id && (cast[id] = Math.max(1, cast[id] ?? 0)));
  return cast;
}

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
      const side = line.side ?? there?.side ?? 'left';
      [line.speaker, ...(line.with ?? [])].forEach((id) => add({ id, side }, at));
    }
  });
  return stage;
}

/** Every map, in the story's order. */
export const STORY_MAPS: StoryMap[] = [INTRO_MAP, CHAPTER_1_MAP, TOWER_MAP];

/**
 * How many times the player has met a character in this campaign, which they're never told: the finished levels (`completed`)
 * it was in the conversation of. (Not the ones it was only an enemy in, e.g. on an Onward! tile.)
 */
export const timesMet = (id: string, completed: string[]): number =>
  STORY_MAPS.flatMap((m) => m.levels).filter((l) => completed.includes(l.id) && l.dialogue?.some((line) => line.speaker === id || line.with?.includes(id))).length;

/** The lines of a conversation that are for this player, by the levels they'd finished before it. */
export const linesFor = (lines: StoryLine[], completed: string[]): StoryLine[] =>
  lines.filter(({ unlessDone, ifMet }) => {
    if (unlessDone && completed.includes(unlessDone)) return false;
    if (!ifMet) return true;
    const times = timesMet(ifMet.id, completed);
    return times >= (ifMet.from ?? 0) && times <= (ifMet.to ?? Infinity);
  });
