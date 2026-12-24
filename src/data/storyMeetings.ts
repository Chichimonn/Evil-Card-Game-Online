import type { CampaignRun } from './storyDeck';
import { linesFor, timesMet, type StoryLevel, type StoryLine } from './story';

/**
 * What's added to a conversation, whichever one it turns out to be, when it's the player's nth meeting with a character (see
 * timesMet): these lines, right after the character's last one in it. The conversation then goes on as written.
 */
const MEETINGS: { id: string; time: number; lines: StoryLine[] }[] = [
  {
    id: 'crossroads_signkeeper',
    time: 3,
    lines: [
      { speaker: 'crossroads_signkeeper', text: 'Oh- One more thing!' },
      {
        speaker: 'crossroads_signkeeper#2',
        text: 'They stationed 2 of us here. Clerical error. I might as well come with you guys now.',
        gives: [{ cardId: 'crossroads_signkeeper', count: 1 }]
      }
    ]
  }
];

/** The same lines, with what's left to chance settled: who says them, and what's only said now and then (see StoryLine's anyOf and byChance). */
export function rollLines(lines: StoryLine[]): StoryLine[] {
  const said: string[] = [];
  return lines.map((written) => {
    const { anyOf, ...rest } = written;
    const line = anyOf?.length ? { ...rest, speaker: anyOf[Math.floor(Math.random() * anyOf.length)] } : written;
    const { chance, texts, subjects } = line.byChance ?? { chance: 0, texts: [], subjects: [] };
    const left = subjects.filter((s) => !said.includes(s));
    if (left.length === 0 || Math.random() >= chance) return line;
    const subject = left[Math.floor(Math.random() * left.length)];
    const text = texts[Math.min(said.length, texts.length - 1)].replace('{}', subject);
    said.push(subject);
    return { ...line, text };
  });
}

/** A level's conversation for this player, by the levels they've finished (one played again is said as it was the first time). */
export function dialogueFor(level: StoryLevel, { completed, declined, owned, joined }: CampaignRun): StoryLine[] | undefined {
  if (!level.dialogue) return undefined;
  const doneAt = completed.indexOf(level.id);
  const before = doneAt < 0 ? completed : completed.slice(0, doneAt);
  let lines = linesFor(level.dialogue, before).filter(
    ({ ifJoined }) =>
      !ifJoined ||
      (owned.some((e) => e.cardId === ifJoined.cardId) &&
        (ifJoined.level ? before.includes(ifJoined.level) && !declined?.includes(ifJoined.level) : Boolean(joined?.includes(ifJoined.cardId))))
  );
  MEETINGS.forEach(({ id, time, lines: added }) => {
    const last = lines.map((l) => l.speaker === id || Boolean(l.with?.includes(id))).lastIndexOf(true);
    if (last < 0 || timesMet(id, before) !== time - 1) return;
    // (those who come in stand with them, and leave when they do)
    const side = lines.find((l) => l.speaker === id && l.side)?.side ?? 'left';
    const others = [...new Set(added.flatMap((l) => (l.speaker && l.speaker !== id ? [l.speaker] : [])))];
    // (after a line the player answers, there's nothing more to say: before that one, then)
    const at = lines[last].choices ? last : last + 1;
    lines = [
      ...lines.slice(0, at),
      ...added.map((l) => ({ ...l, side })),
      ...lines.slice(at).map((l) => (l.leave?.includes(id) ? { ...l, leave: [...l.leave, ...others] } : l))
    ];
  });
  return lines;
}
