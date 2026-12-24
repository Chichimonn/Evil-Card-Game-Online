import type { StoryLine, StoryMap } from './story';
import { ONWARD_LINES } from './storyOnward';

// Who speaks is picked at random each time, from the friends who talk on "Onward!" tiles
const TOWER: StoryLine[] = [
  { text: 'There’s nothing here.' },
  { anyOf: Object.keys(ONWARD_LINES), text: 'Well, that’s anticlimactic! I guess we’ll just have to turn around…' }
];

const PICTURE = '/assets/art/story-mode/western-tower-map.png';

/**
 * The obsidian tower, west of Chapter 1's desert: a single place, which for now only turns the player back. (Its name isn't
 * shown to the player.)
 */
export const TOWER_MAP: StoryMap = {
  id: 'western_tower',
  name: 'Western Tower',
  isSideArea: true,
  image: PICTURE,
  // (the picture is 1298 x 717: this makes its red dot the size of the ones on the other maps, for the tiles to cover)
  width: 983,
  height: 543,
  tileWidth: 60,
  start: { x: 915, y: 294, colour: '#4c3c2f', name: 'Back to Chapter 1', leadsTo: 'chapter_1' },
  levels: [{ id: 'T1', x: 448, y: 397, colour: '#323633', background: PICTURE, dialogue: TOWER, turnsBack: 'chapter_1' }]
};
