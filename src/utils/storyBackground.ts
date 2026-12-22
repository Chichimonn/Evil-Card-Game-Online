import type { CardItem } from '../types/card';
import type { StoryLevel } from '../data/story';
import { getSetBackgroundPath } from '../components/CardView';

const DEFAULT_BACKGROUND = '/assets/art/background.png';

/** The picture a campaign level takes place in front of: its own, its set's, or the default one. */
export function getStoryBackgroundPath({ background }: StoryLevel): string {
  if (background?.startsWith('/')) return background;
  return (background && getSetBackgroundPath({ set: background } as CardItem)) || DEFAULT_BACKGROUND;
}
