import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronsRight, Layers, RotateCcw } from 'lucide-react';
import { CardItem } from '../types/card';
import { COMING_SOON, INTRO_MAP, NOTHING_HERE, STORY_MAPS, StageCharacter, StoryChoice, StoryLevel, StoryLine, characterCardId, getStageAt } from '../data/story';
import { dialogueFor } from '../data/storyMeetings';
import { CAMPAIGN_DECKS_KEY, CampaignRun, StoryDeckEntry, chooseUpgrade, completeLevel, declineLevel, getBattleGold, GOLD_FOR_DECK, GOLD_FOR_WINNING, LEAST_GOLD_FOR_DECK, openCampaign, saveCampaign, startNewCampaign, stealGold, takeGivenCards, takesGold } from '../data/storyDeck';
import { rollOnwardLines } from '../data/storyOnward';
import { rollOnwardBattle } from '../data/storyOnwardBattles';
import { SHOP_ITEMS, visitShop } from '../data/storyShop';
import { CardThumbnail } from './CardThumbnail';
import { StoryShopScreen } from './StoryShopScreen';
import { STORY_PEOPLE, STORY_TOKENS } from '../data/storyCards';
import { Deckbuilder } from './Deckbuilder';
import { useProcessedArt } from '../utils/artHalo';
import { getCardArtPaths } from '../utils/cardArt';
import { playCardDrawSound } from '../utils/audio';
import { getStoryBackgroundPath } from '../utils/storyBackground';

interface StoryModeProps {
  onClose: () => void;
  allCards: CardItem[];
  customArtMap: Record<string, string>;
  onBattle: (level: StoryLevel, deck: StoryDeckEntry[]) => void; // the player goes into a level's match
}

// A level's tile: the board's flat-topped hexagon and stone outline (see HexGridArena), sized for the map: big enough to
// cover its red dot, small enough to leave the map's own labels readable
const TILE_W = 60;
const TILE_H = 52;
const TILE_POINTS = [
  [-TILE_W / 4, -TILE_H / 2],
  [TILE_W / 4, -TILE_H / 2],
  [TILE_W / 2, 0],
  [TILE_W / 4, TILE_H / 2],
  [-TILE_W / 4, TILE_H / 2],
  [-TILE_W / 2, 0]
]
  .map((p) => p.join(','))
  .join(' ');

const LETTER_MS = 18;
const SILENCE_MS = 1300; // how long a line with nothing said lasts
const CUT_OFF_MS = 350; // from a line's last letter to someone breaking in on it
const TRAVEL_MS = 900; // the marker's way to a level, before its conversation
const NO_LINES: StoryLine[] = [];
const toEditorCards = (cards: StoryDeckEntry[]) => cards.map((e) => ({ id: e.cardId, quantity: e.count }));

/** A character beside the dialogue window: their card's standee, off the side of the screen until they pop in. */
const StoryCharacter: React.FC<{
  card: CardItem | undefined;
  id: string;
  customArtUrl?: string;
  side: 'left' | 'right';
  present: boolean;
  speaking: boolean;
  outlined: boolean; // only a dark shape, not known yet
  place: number; // 0 nearest the edge, then further in
  spacing: number; // how far apart they stand, in % of the screen's width
}> = ({ card, id, customArtUrl, side, present, speaking, outlined, place, spacing }) => {
  const art = useProcessedArt(customArtUrl ? [customArtUrl] : card ? getCardArtPaths(card) : [`/assets/art/${characterCardId(id)}.png`], true);
  const away = side === 'left' ? '-130%' : '130%';
  return (
    <div
      aria-hidden={!present}
      className="absolute bottom-0 h-full w-[38%] flex items-end justify-center transition-all duration-500 ease-[cubic-bezier(0.34,1.4,0.64,1)] motion-reduce:transition-none"
      style={{
        [side]: `${place * spacing - (spacing < 17 ? 4 : 0)}%`,
        zIndex: speaking ? 20 : 10 - place,
        opacity: present ? 1 : 0,
        transform: `translateX(${present ? '0' : away}) scale(${speaking ? 1 : 0.92})`,
        transformOrigin: 'bottom',
        filter: outlined
          ? 'brightness(0) drop-shadow(0 0 2px #d6d3d1) drop-shadow(0 0 2px #d6d3d1)'
          : speaking
            ? 'none'
            : 'brightness(0.5)'
      }}
    >
      {art.status === 'ready' ? (
        <img
          src={art.src}
          alt={outlined ? '???' : card?.name ?? id}
          draggable={false}
          className="w-full h-full object-contain object-bottom drop-shadow-[0_12px_24px_rgba(0,0,0,0.7)]"
        />
      ) : art.status === 'error' ? (
        <span className="mb-10 px-4 py-3 rounded-xl bg-stone-900 border-2 border-stone-700 font-title text-xl text-stone-200">{card?.name ?? id}</span>
      ) : null}
    </div>
  );
};

const GOLD_FALL_MS = 900;
/** The player's gold, over a conversation in which it's stolen: it runs down to what's left. */
const FallingGold: React.FC<{ gold: number }> = ({ gold }) => {
  const [shown, setShown] = useState(gold);
  const from = useRef(gold);
  useEffect(() => {
    const start = performance.now();
    const before = from.current;
    if (before === gold) return;
    const timer = setInterval(() => {
      const done = Math.min(1, (performance.now() - start) / GOLD_FALL_MS);
      from.current = Math.round(before + (gold - before) * done);
      setShown(from.current);
      if (done === 1) clearInterval(timer);
    }, 30);
    return () => clearInterval(timer);
  }, [gold]);
  return (
    <span data-story-gold-falling className="absolute top-4 right-4 z-30 px-5 py-2 rounded-xl bg-stone-900/90 border border-stone-700 text-amber-200 text-xl font-bold shadow-lg">
      Gold: {shown}
    </span>
  );
};

/**
 * The campaign (see data/story): the map with a tile on each level, and the conversation that plays when one is chosen,
 * with the dialogue window sliding up from the bottom and the characters popping in and out at the sides.
 */
export const StoryMode: React.FC<StoryModeProps> = ({ onClose, allCards, customArtMap, onBattle }) => {
  // The conversation. Kept after it closes, so its last line stays in the window as that slides away.
  const [level, setLevel] = useState<StoryLevel | null>(null);
  const [talking, setTalking] = useState(false);
  const [index, setIndex] = useState(0);
  const [letters, setLetters] = useState(0);

  // The campaign in progress: its deck is rolled the first time in. The player only gets to see and edit it once they've
  // finished a level.
  const [run, setRun] = useState(openCampaign);
  const map = STORY_MAPS.find((m) => m.id === run.map) ?? INTRO_MAP;
  const canEditDeck = run.completed.length > 0;
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const editorRun = useMemo(
    () => ({
      cards: toEditorCards(run.owned),
      deck: toEditorCards(run.deck),
      savedDecksKey: CAMPAIGN_DECKS_KEY,
      newCardIds: run.untouched ?? [],
      onTouchCard: (id: string) =>
        setRun((prev) => (prev.untouched?.includes(id) ? saveCampaign({ ...prev, untouched: prev.untouched.filter((c) => c !== id) }) : prev)),
      onUseDeck: (deck: { id: string; quantity: number }[]) =>
        setRun((prev) => saveCampaign({ ...prev, deck: deck.map((e) => ({ cardId: e.id, count: e.quantity })) }))
    }),
    [run]
  );

  // The first time on a map: its name, then its intro if it has one (level is null through that)
  const [titleShown, setTitleShown] = useState(() => !run.seenIntros?.includes(map.id));

  // The player's answer, once they've given one: the conversation goes on with its lines
  const [answer, setAnswer] = useState<StoryChoice | null>(null);
  // (where the player started on this map, if it has more than one place for that)
  const entrance = map.levels.find((l) => map.entrances?.some((e) => e.level === l.id && run.completed.includes(e.after)));
  const lines = useMemo(() => {
    const base = (level ? level.dialogue ?? (map.levels.find((l) => l.id === level.id)?.dialogue ? NOTHING_HERE : COMING_SOON) : map.intro) ?? NO_LINES;
    const all = answer ? [...base, ...answer.lines] : base;
    return all.map((l) => (entrance && l.startedAt?.[entrance.id] ? { ...l, text: l.startedAt[entrance.id] } : l));
  }, [level, map, answer, entrance]);
  const line = lines[index];
  const choices = answer ? undefined : line?.choices;
  const text = line?.text ?? '';
  const stage = useMemo(() => (talking ? getStageAt(lines, index) : []), [talking, lines, index]);
  // Everyone in the whole conversation, waiting off screen from the start (so their art is ready when they pop in)
  const cast = useMemo(() => {
    const all = new Map<string, StageCharacter>();
    lines.forEach((_, i) => getStageAt(lines, i).forEach((c) => all.set(`${c.side}:${c.id}`, c)));
    return [...all.values()];
  }, [lines]);
  // (tokens, e.g. the Wooden Wall, and characters with no card aren't among the cards)
  const cardOf = (id: string) => [...allCards, ...STORY_TOKENS, ...STORY_PEOPLE].find((c) => c.id === characterCardId(id));
  // (still a dark shape on their latest line, or on their first if that's yet to come)
  const isOutlined = (id: string) => {
    const own = lines.filter((l) => l.speaker === id);
    return Boolean((lines.slice(0, index + 1).filter((l) => l.speaker === id).pop() ?? own[0])?.outline);
  };
  const nameOf = (id: string) => cardOf(id)?.name ?? id;
  // With people on both sides, three on one of them stand closer together, to keep clear of the others
  const hasBothSides = cast.some((c) => c.side === 'left') && cast.some((c) => c.side === 'right');
  const speakerSide = stage.find((c) => c.id === line?.speaker)?.side ?? cast.find((c) => c.id === line?.speaker)?.side ?? 'left';

  // The line types itself out
  useEffect(() => {
    if (!talking || letters >= text.length) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setLetters(text.length);
      return;
    }
    const timer = setTimeout(() => setLetters((n) => n + 1), LETTER_MS);
    return () => clearTimeout(timer);
  }, [talking, letters, text]);

  // Where the player is: the last level they finished, or where the map begins. On the way to a level, and through its
  // conversation, they're there instead. (Not when it's only a finished level's story again: they stay where they are.)
  const [travelling, setTravelling] = useState(false);
  const lastDoneId = [...run.completed].reverse().find((id) => map.levels.some((l) => l.id === id));
  const lastDone = map.levels.find((l) => l.id === lastDoneId);
  const place = lastDone ?? entrance ?? map.start;
  const isReplay = Boolean(level && run.completed.includes(level.id));
  const markerAt = level?.dialogue && !isReplay && (travelling || talking) ? level : place;
  const busy = talking || travelling;
  const isPinBelow = markerAt.y < 105;
  // (the other path of a fork, once one has been taken)
  const isPassedBy = (l: StoryLevel) =>
    Boolean(l.fork && run.forks?.[l.fork] && run.forks[l.fork] !== l.id) ||
    Boolean(l.fork && !run.completed.includes(l.id) && map.levels.some((o) => o.fork === l.fork && run.completed.includes(o.id)));
  const before = (l: StoryLevel): string[] => [l.after ?? []].flat();
  const isJoined = (a: string, b: string) => Boolean(map.roads?.some(([c, d]) => (a === c && b === d) || (a === d && b === c)));
  const isReached = (l: StoryLevel) =>
    map.roads
      ? l === entrance || run.completed.some((id) => isJoined(id, l.id))
      : l.after == null || before(l).some((id) => run.completed.includes(id));
  // (a finished level isn't played again, only its story: see finishLevel)
  const isDone = (l: StoryLevel) => run.completed.includes(l.id);
  const isLocked = (l: StoryLevel) => !isDone(l) && (!isReached(l) || isPassedBy(l));
  // Only some places are known by name: the ones finished, the ones open, and those one step along the road from the player
  // either way. (A level with none before it is a step from where the map begins.)
  const isNear = (l: StoryLevel) =>
    !isLocked(l) ||
    (map.roads ? isJoined((lastDone ?? entrance)?.id ?? '', l.id) : lastDone ? before(l).includes(lastDone.id) || before(lastDone).includes(l.id) : before(l).length === 0);
  const isStartNear = Boolean(map.start.leadsTo) || !lastDone || before(lastDone).length === 0;
  // The place under the pointer (or focused with the keyboard), whose name shows
  const [pointedAt, setPointedAt] = useState<{ x: number; y: number; name?: string } | null>(null);
  // Where that goes: under its tile, or over it near the bottom of the map, clear of the marker and of the map's sides
  const isMarked = pointedAt?.x === markerAt.x && pointedAt?.y === markerAt.y;
  const nameY = !pointedAt ? 0 : pointedAt.y > map.height - 75 ? pointedAt.y - (isMarked ? 112 : 42) : pointedAt.y + (isMarked && isPinBelow ? 140 : 66);
  const nameRoom = (pointedAt?.name?.length ?? 0) * 9 + 12;
  const nameX = Math.min(Math.max(pointedAt?.x ?? 0, nameRoom), map.width - nameRoom);
  const showsName = (place: { x: number; y: number; name?: string }) => ({
    onMouseEnter: () => setPointedAt(place),
    onMouseLeave: () => setPointedAt(null),
    onFocus: () => setPointedAt(place),
    onBlur: () => setPointedAt(null)
  });

  // The shop the player is in
  const [shopId, setShopId] = useState<string | null>(null);
  const shopLevel = map.levels.find((l) => l.id === shopId);
  // (coming to one finishes it as a level, which opens the roads past it)
  const enterShop = useCallback(
    (l: StoryLevel, from: CampaignRun) => {
      setRun(visitShop(completeLevel(from, l, allCards), l, map.levels, allCards));
      setPointedAt(null);
      setShopId(l.id);
    },
    [allCards, map.levels]
  );

  const isOthersStart = (l: StoryLevel) => l.id !== entrance?.id && Boolean(map.entrances?.some((e) => e.level === l.id));
  const startLevel = (chosen: StoryLevel) => {
    if (isLocked(chosen)) return;
    playCardDrawSound();
    // (a shop's conversation is only for the first time there)
    if (chosen.shop && (isDone(chosen) || !chosen.dialogue)) {
      enterShop(chosen, run);
      return;
    }
    // (where others start the chapter: what's said there isn't for this player)
    let l = { ...chosen, dialogue: isOthersStart(chosen) ? undefined : dialogueFor(chosen, run.completed) };
    const onward = l.onward ? rollOnwardLines(run.onwardSaid) : null;
    if (onward) {
      l = { ...l, dialogue: onward.lines, battle: rollOnwardBattle(l.onward!, allCards, run.onwardWaves) };
      setRun(saveCampaign({ ...run, onwardSaid: onward.said }));
    }
    setLevel(l);
    setAnswer(null);
    setIndex(0);
    setLetters(0);
    // (the marker goes there first, unless it's there already, or there's nothing there yet)
    if (l.dialogue && !isDone(l) && !(l.x === place.x && l.y === place.y)) setTravelling(true);
    else setTalking(true);
  };
  useEffect(() => {
    if (!travelling) return;
    const timer = setTimeout(() => {
      setTravelling(false);
      setTalking(true);
    }, TRAVEL_MS);
    return () => clearTimeout(timer);
  }, [travelling]);

  // Cards just given in the conversation, shown before it goes on
  const [given, setGiven] = useState<StoryDeckEntry[] | null>(null);

  // On to another map, or back to one: its name comes up the first time
  const goToMap = useCallback(
    (id: string) => {
      setRun(saveCampaign({ ...run, map: id }));
      setTitleShown(!run.seenIntros?.includes(id));
      setLevel(null);
      setAnswer(null);
      setPointedAt(null);
    },
    [run]
  );
  // The map after this one, once a level that leads there is finished
  const nextMap = STORY_MAPS.find((m) => m.id === map.next && m.entrances?.some((e) => run.completed.includes(e.after)));

  const startIntro = useCallback(() => {
    setTitleShown(false);
    if (!map.intro) {
      if (!run.seenIntros?.includes(map.id)) setRun(saveCampaign({ ...run, seenIntros: [...(run.seenIntros ?? []), map.id] }));
      return;
    }
    setLevel(null);
    setAnswer(null);
    setIndex(0);
    setLetters(0);
    setTalking(true);
  }, [map, run]);
  const chooseStart = () => {
    if (busy) return;
    if (!map.start.leadsTo) startIntro();
    else {
      playCardDrawSound();
      goToMap(map.start.leadsTo);
    }
  };
  // The conversation is stopped short: back to the map (the intro counts as seen all the same)
  const leaveConversation = useCallback(() => {
    setTalking(false);
    setGiven(null);
    if (!level && !run.seenIntros?.includes(map.id)) setRun(saveCampaign({ ...run, seenIntros: [...(run.seenIntros ?? []), map.id] }));
  }, [level, run, map.id]);

  // Where the player's answer takes them next (see StoryChoice's goesTo)
  const [headedTo, setHeadedTo] = useState<string | null>(null);

  // The conversation is over (or skipped): straight into the level's match, or without one that finishes the level
  const finishLevel = useCallback((given: StoryChoice | null = answer) => {
    if (!level) {
      leaveConversation();
      return;
    }
    setTalking(false);
    // (not written yet: nothing to finish. Or finished before: this was only its story again, so no battle and no cards.)
    if (!level.dialogue || run.completed.includes(level.id)) return;
    if (given?.goesTo) setHeadedTo(given.goesTo);
    if (given?.declines) {
      setRun(declineLevel(run, level));
      return;
    }
    const onRoad = level.fork ? saveCampaign({ ...run, forks: { ...run.forks, [level.fork]: level.id } }) : run;
    const withGiven = takeGivenCards(takesGold(level) ? stealGold(onRoad) : onRoad, level);
    if (level.shop) enterShop(level, withGiven);
    else if (level.battle) onBattle(level, withGiven.deck);
    else setRun(completeLevel(withGiven, level, allCards));
  }, [level, answer, run, allCards, leaveConversation, onBattle, enterShop]);

  const giveAnswer = (choice: StoryChoice) => {
    playCardDrawSound();
    // (nothing more is said)
    if (choice.lines.length === 0) {
      finishLevel(choice);
      return;
    }
    setAnswer(choice);
    setIndex(index + 1);
    setLetters(0);
  };
  // Skip: to the end, or to a question still to be answered
  const skip = () => {
    const asked = answer ? -1 : lines.findIndex((l) => l.choices);
    if (asked < 0) {
      finishLevel();
      return;
    }
    setIndex(asked);
    setLetters(lines[asked].text.length);
  };

  // Cards to show: those just given in the conversation (closing them goes on with it), or just won
  const newGold = given ? undefined : run.newGold;
  // (gold on its own, if the player has enough of every card there was)
  const newCards = given ?? run.newCards ?? (newGold ? [] : undefined);
  const closeReward = useCallback(() => {
    if (!given) {
      setRun(saveCampaign({ ...run, newCards: undefined, newGold: undefined }));
      return;
    }
    setGiven(null);
    if (index + 1 < lines.length) {
      setIndex(index + 1);
      setLetters(0);
    } else finishLevel();
  }, [run, given, index, lines, finishLevel]);

  // Then a starter card that has made enough kills, one at a time: the player picks what replaces it
  const upgrade = newCards ? undefined : run.upgrades?.[0];
  useEffect(() => {
    if (!headedTo || busy || newCards || upgrade) return;
    setHeadedTo(null);
    const next = map.levels.find((l) => l.id === headedTo);
    if (next && !isDone(next)) startLevel(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [headedTo, busy, newCards, upgrade]);
  // The map is finished, and its cards have been seen: straight on to the next one, the first time
  useEffect(() => {
    if (nextMap && !run.seenIntros?.includes(nextMap.id) && !busy && !newCards && !upgrade && !titleShown) goToMap(nextMap.id);
  }, [nextMap, run.seenIntros, busy, newCards, upgrade, titleShown, goToMap]);

  // A click (or Enter, or Space): the rest of the line at once, then the next line, then the end
  const advance = useCallback(() => {
    if (letters < text.length) {
      setLetters(text.length);
    } else if (choices) {
      // (it has to be answered)
      return;
    } else if (line?.gives && level && !run.given?.includes(level.id) && !run.completed.includes(level.id)) {
      playCardDrawSound();
      setGiven(line.gives);
    } else if (index + 1 < lines.length) {
      setIndex(index + 1);
      setLetters(0);
    } else {
      finishLevel();
    }
  }, [letters, text, line, choices, level, run.given, run.completed, index, lines, finishLevel]);

  // The player's gold is stolen (not when it's only a finished level's story again)
  const isRobbery = Boolean(level && takesGold(level) && !run.completed.includes(level.id));
  useEffect(() => {
    if (talking && isRobbery && line?.takesGold) setRun(stealGold);
  }, [talking, isRobbery, line]);

  // Nobody says a thing: it goes on by itself
  useEffect(() => {
    if (!talking || !line || line.text) return;
    const timer = setTimeout(advance, SILENCE_MS);
    return () => clearTimeout(timer);
  }, [talking, line, advance]);

  // Someone is cut off: the next line comes by itself too
  useEffect(() => {
    if (!talking || !line?.cutOff || letters < text.length) return;
    // (where lines don't type out, there's still the time to read it)
    const isInstant = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(advance, CUT_OFF_MS + (isInstant ? text.length * LETTER_MS * 2 : 0));
    return () => clearTimeout(timer);
  }, [talking, line, letters, text, advance]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // (typing in the deck editor: Escape there is the text box's own)
        if (isEditorOpen) {
          if (!(e.target as HTMLElement).closest?.('input, textarea')) setIsEditorOpen(false);
        }
        else if (newCards) closeReward();
        // (it has to be chosen)
        else if (upgrade) return;
        else if (shopId) setShopId(null);
        else if (travelling) setTravelling(false);
        else if (talking) leaveConversation();
        else onClose();
      } else if (titleShown && (e.key === 'Enter' || e.key === ' ')) {
        if ((e.target as HTMLElement).closest?.('button')) return;
        e.preventDefault();
        startIntro();
      } else if (talking && !given && (e.key === 'Enter' || e.key === ' ')) {
        // (a focused button takes its own key press)
        if ((e.target as HTMLElement).closest?.('button')) return;
        e.preventDefault();
        advance();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [talking, advance, onClose, titleShown, startIntro, leaveConversation, isEditorOpen, given, newCards, closeReward, upgrade, travelling, shopId]);

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-stone-950 animate-in fade-in duration-200" role="dialog" aria-label={map.name}>
      {/* The map, whole, with itself blurred behind it where the screen is another shape */}
      <img src={map.image} alt="" className="absolute inset-0 w-full h-full object-cover blur-xl scale-110 brightness-50" />
      <svg viewBox={`0 0 ${map.width} ${map.height}`} className="absolute inset-0 w-full h-full" aria-label="Level map">
        <defs>
          <filter id="story-tile-shadow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#000" floodOpacity="0.75" />
          </filter>
        </defs>
        <image href={map.image} width={map.width} height={map.height} />
        {/* Where it all begins: choosing it plays the intro again, or goes back to the map before */}
        <g transform={`translate(${map.start.x}, ${map.start.y})`}>
          <g
            role="button"
            tabIndex={busy ? -1 : 0}
            aria-label={(isStartNear && map.start.name) || 'Start'}
            data-story-start
            {...showsName(isStartNear ? map.start : { ...map.start, name: undefined })}
            onClick={chooseStart}
            onKeyDown={(e) => {
              if (busy || (e.key !== 'Enter' && e.key !== ' ')) return;
              e.preventDefault();
              e.stopPropagation();
              chooseStart();
            }}
            className="group cursor-pointer outline-none transition-transform duration-200 hover:scale-115 focus-visible:scale-115"
          >
            <polygon
              points={TILE_POINTS}
              fill={map.start.colour}
              strokeWidth={2.5}
              strokeLinejoin="round"
              filter="url(#story-tile-shadow)"
              className="stroke-[#8e7960] transition-colors duration-200 group-hover:stroke-amber-400 group-hover:brightness-125 group-focus-visible:stroke-amber-400"
            />
          </g>
        </g>
        {map.levels.map((l) => (
          <g key={l.id} transform={`translate(${l.x}, ${l.y})`}>
            <g
              role="button"
              tabIndex={busy ? -1 : 0}
              aria-label={(isNear(l) && l.name) || 'Level'}
              data-story-level={l.id}
              aria-disabled={isLocked(l)}
              {...showsName(isNear(l) ? l : { ...l, name: undefined })}
              onClick={() => !busy && startLevel(l)}
              onKeyDown={(e) => {
                if (busy || (e.key !== 'Enter' && e.key !== ' ')) return;
                e.preventDefault();
                // (or the same press would also move the conversation on)
                e.stopPropagation();
                startLevel(l);
              }}
              className={`group outline-none transition-transform duration-200 ${
                isLocked(l) ? 'cursor-not-allowed brightness-60' : 'cursor-pointer hover:scale-115 focus-visible:scale-115'
              }`}
            >
              <polygon
                points={TILE_POINTS}
                fill={l.colour}
                strokeWidth={2.5}
                strokeLinejoin="round"
                filter="url(#story-tile-shadow)"
                className="stroke-[#8e7960] transition-colors duration-200 group-hover:stroke-amber-400 group-hover:brightness-125 group-focus-visible:stroke-amber-400"
              />
            </g>
          </g>
        ))}
        {/* You are here (not on a map they've gone on from, which they only look back at) */}
        {!(nextMap && run.seenIntros?.includes(nextMap.id)) && (
        <g
          key={map.id}
          data-story-marker
          pointerEvents="none"
          className="transition-transform ease-in-out motion-reduce:transition-none"
          style={{ transform: `translate(${markerAt.x}px, ${markerAt.y}px)`, transitionDuration: `${TRAVEL_MS}ms` }}
        >
          <polygon points={TILE_POINTS} fill="none" strokeWidth={5} strokeLinejoin="round" className="stroke-amber-300 animate-pulse" />
          {/* (hanging below a place too near the top for it) */}
          <g filter="url(#story-tile-shadow)" transform={isPinBelow ? 'scale(1, -1)' : undefined}>
            <path d="M0,-6 C-8,-24 -20,-32 -20,-48 A20,20 0 1 1 20,-48 C20,-32 8,-24 0,-6 Z" strokeWidth={3} className="fill-red-700 stroke-amber-200" />
            <circle cy={-48} r={7} className="fill-amber-200" />
          </g>
          <text
            y={isPinBelow ? 96 : -78}
            textAnchor="middle"
            fontSize={24}
            strokeWidth={6}
            strokeLinejoin="round"
            paintOrder="stroke"
            className="font-title fill-amber-200 stroke-stone-950"
          >
            You are here
          </text>
        </g>
        )}
        {/* The name of the place pointed at, under its tile (over everything else on the map) */}
        {pointedAt?.name && !busy && (
          <text
            data-story-place
            x={nameX}
            y={nameY}
            textAnchor="middle"
            fontSize={38}
            strokeWidth={8}
            strokeLinejoin="round"
            paintOrder="stroke"
            pointerEvents="none"
            className="font-title fill-amber-200 stroke-stone-950 animate-in fade-in duration-150"
          >
            {pointedAt.name}
          </text>
        )}
      </svg>

      <button
        onClick={onClose}
        className="absolute top-4 left-4 z-10 flex items-center gap-1.5 px-4 py-2 rounded-xl bg-stone-900/90 hover:bg-stone-800 border border-stone-700 text-stone-100 text-sm font-bold shadow-lg cursor-pointer transition-colors"
      >
        <ChevronLeft className="w-4 h-4" />
        <span>Leave</span>
      </button>
      {nextMap && (
        <button
          data-story-next
          onClick={() => {
            if (busy) return;
            playCardDrawSound();
            goToMap(nextMap.id);
          }}
          className="absolute bottom-4 right-4 z-10 flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-stone-900/90 hover:bg-stone-800 border-2 border-[#8e7960] hover:border-amber-400 font-title text-2xl text-amber-200 shadow-lg cursor-pointer transition-colors"
        >
          <span>On to {nextMap.name.split(': ')[0]}</span>
          <ChevronRight className="w-5 h-5" />
        </button>
      )}
      {canEditDeck && !(isRobbery && talking) && (
        <div className="absolute top-4 right-4 z-10 flex items-center gap-3">
        {run.items && run.items.length > 0 && (
          <span data-story-items className="px-4 py-2 rounded-xl bg-stone-900/90 border border-stone-700 text-amber-200 text-sm font-bold shadow-lg">
            {run.items.map((id) => SHOP_ITEMS[id]?.name ?? id).join(', ')}
          </span>
        )}
        <span data-story-gold className="px-4 py-2 rounded-xl bg-stone-900/90 border border-stone-700 text-amber-200 text-sm font-bold shadow-lg">
          Gold: {run.gold ?? 0}
        </span>
        <button
          onClick={() => setIsEditorOpen(true)}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-stone-900/90 hover:bg-stone-800 border border-stone-700 text-stone-100 text-sm font-bold shadow-lg cursor-pointer transition-colors"
        >
          <Layers className="w-4 h-4" />
          <span>Deck editor</span>
        </button>
        </div>
      )}
      {/* (for testing, on the dev server only: a new campaign with a new deck) */}
      {import.meta.env.DEV && (
        <button
          onClick={() => {
            setRun(startNewCampaign());
            setTitleShown(true);
          }}
          title="Only on the dev server: start the campaign over with a new deck"
          className="absolute bottom-4 left-4 z-10 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900/80 hover:bg-stone-800 border border-stone-700 text-stone-400 text-xs cursor-pointer transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset run (dev)</span>
        </button>
      )}

      {/* The conversation, over the darkened map. A click anywhere moves it on. */}
      <div
        onClick={advance}
        className={`absolute inset-0 z-20 overflow-hidden transition-colors duration-300 ${talking ? 'bg-black/45 cursor-pointer' : 'bg-transparent pointer-events-none'}`}
      >
        {/* A level that's only a conversation has it in front of its area's picture */}
        {level?.dialogue && !level.battle && (
          <img
            data-story-backdrop
            src={getStoryBackgroundPath(level)}
            alt=""
            className={`absolute inset-0 w-full h-full object-cover brightness-75 transition-opacity duration-500 ${talking ? 'opacity-100' : 'opacity-0'}`}
          />
        )}
        {isRobbery && talking && <FallingGold gold={run.gold ?? 0} />}
        {/* (standing just behind the top edge of the dialogue window, whose height this follows) */}
        <div className="absolute inset-x-0 top-[3%] bottom-[calc(max(28%,10rem)-2.25rem)]">
          {cast.map((c) => {
            const sameSide = stage.filter((s) => s.side === c.side);
            const place = sameSide.findIndex((s) => s.id === c.id);
            return (
              <StoryCharacter
                key={`${c.side}:${c.id}`}
                id={c.id}
                card={cardOf(c.id)}
                customArtUrl={customArtMap[characterCardId(c.id)]}
                side={c.side}
                present={place >= 0}
                speaking={place >= 0 && (line?.speaker === c.id || Boolean(line?.with?.includes(c.id)))}
                  outlined={isOutlined(c.id)}
                place={Math.max(0, place)}
                spacing={hasBothSides && sameSide.length > 2 ? 12 : 17}
              />
            );
          })}
        </div>

        <div
          data-story-dialogue
          aria-hidden={!talking}
          className={`absolute inset-x-0 bottom-0 z-30 h-[28%] min-h-40 px-[4%] pb-4 transition-transform duration-400 ease-out motion-reduce:transition-none ${
            talking ? 'translate-y-0' : 'translate-y-[130%]'
          }`}
        >
          <div className="relative h-full max-w-6xl mx-auto rounded-2xl bg-stone-900/95 border-2 border-[#8e7960] shadow-2xl px-8 pt-8 pb-10">
            {line?.speaker && (
              <div
                className={`absolute -top-5 px-5 py-1 rounded-lg bg-stone-950 border-2 border-[#8e7960] font-title text-2xl text-amber-200 ${
                  speakerSide === 'left' ? 'left-6' : 'right-6'
                }`}
              >
                {line.name ?? [line.speaker, ...(line.with ?? [])].map(nameOf).join(', ')}
              </div>
            )}
            {/* (the letters still to come are there but unseen, so words don't jump to the next line as they type out) */}
            <p className={`h-full overflow-y-auto text-xl leading-relaxed text-stone-100 ${line?.speaker ? '' : 'italic text-stone-300'}`}>
              {text.slice(0, letters)}
              <span className="opacity-0">{text.slice(letters)}</span>
            </p>
            {choices && letters >= text.length && (
              <div className="absolute bottom-5 inset-x-0 flex justify-center gap-5 pointer-events-none animate-in fade-in slide-in-from-bottom-2 duration-200">
                {choices.map((choice) => (
                  <button
                    key={choice.label}
                    data-story-choice={choice.label}
                    onClick={(e) => {
                      e.stopPropagation();
                      giveAnswer(choice);
                    }}
                    className="pointer-events-auto min-w-36 px-8 py-2 rounded-xl bg-stone-950 hover:bg-stone-800 border-2 border-[#8e7960] hover:border-amber-400 focus-visible:border-amber-400 outline-none font-title text-2xl text-amber-200 cursor-pointer transition-colors"
                  >
                    {choice.label}
                  </button>
                ))}
              </div>
            )}
            <button
              onClick={(e) => {
                e.stopPropagation();
                skip();
              }}
              tabIndex={talking ? 0 : -1}
              className="absolute bottom-2 left-6 flex items-center gap-1 px-2 py-1 rounded-lg text-xs text-stone-400 hover:text-stone-100 hover:bg-stone-800 cursor-pointer transition-colors"
            >
              <ChevronsRight className="w-3.5 h-3.5" />
              <span>Skip</span>
            </button>
            <span className={`absolute bottom-2 right-6 text-amber-300 transition-opacity ${letters >= text.length && !choices ? 'opacity-100 animate-bounce' : 'opacity-0'}`}>▼</span>
          </div>
        </div>
      </div>

      {shopLevel && (
        <StoryShopScreen
          key={shopLevel.id}
          level={shopLevel}
          run={run}
          allCards={allCards}
          customArtMap={customArtMap}
          cardOf={cardOf}
          onRun={setRun}
          onLeave={() => setShopId(null)}
        />
      )}

      {/* The chapter's name, before its intro */}
      {titleShown && (
        <div
          onClick={startIntro}
          data-story-title
          className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-6 p-6 bg-black/80 text-center cursor-pointer animate-in fade-in duration-700"
        >
          {map.name.split(': ').map((part, i) => (
            <h1 key={part} className={i === 0 && map.name.includes(': ') ? 'font-title text-3xl text-stone-300' : 'font-title text-7xl text-amber-200'}>
              {part}
            </h1>
          ))}
          <span className="text-amber-300 text-xl animate-bounce">▼</span>
        </div>
      )}

      {/* The cards just won */}
      {newCards && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-black/75 animate-in fade-in duration-300" role="dialog" aria-label="Reward">
          <div className="max-h-full max-w-full rounded-2xl bg-stone-900 border-2 border-[#8e7960] shadow-2xl flex flex-col items-center overflow-hidden">
            <h2 className="pt-5 px-8 font-title text-4xl text-amber-200">{newCards.length === 0 ? 'Victory!' : newCards.length > 1 || newCards[0].count > 1 ? 'New cards!' : 'New card!'}</h2>
            {newCards.length > 0 && <p className="pb-4 px-8 text-sm text-stone-400">
              {given && level?.battle?.allies ? 'Yours for the rest of this campaign, and by your side in the battle ahead.' : "They're yours for the rest of this campaign. Add them to your deck in the deck editor."}
            </p>}
            <div className="min-h-0 w-full overflow-y-auto px-6 py-2 flex flex-wrap justify-center gap-5">
              {newCards.map((entry) => {
                const card = cardOf(entry.cardId);
                return card ? (
                  <div key={entry.cardId} data-story-reward={entry.cardId} className="relative w-[clamp(180px,14vw,260px)] aspect-[5/7]">
                    <CardThumbnail card={card} customArtUrl={customArtMap[card.id]} />
                    {entry.count > 1 && (
                      <span className="absolute top-1 right-1 z-10 px-2.5 py-0.5 rounded-lg bg-stone-950 border-2 border-[#8e7960] text-lg font-bold text-amber-200">
                        ×{entry.count}
                      </span>
                    )}
                  </div>
                ) : null;
              })}
            </div>
            {newGold && (
              <div data-story-new-gold className="pt-4 px-8 text-center">
                {newGold.returned ? <p className="font-title text-3xl text-amber-200">+{newGold.returned} gold</p> : null}
                <p className="font-title text-3xl text-amber-200">+{getBattleGold(newGold)} gold</p>
                <p className="text-sm text-stone-400">
                  {[
                    newGold.deck && `${GOLD_FOR_DECK} for beating an enemy deck`,
                    !newGold.deck && `${newGold.waves} for ${newGold.waves === 1 ? 'the wave' : 'waves'} cleared`,
                    !newGold.deck && newGold.overkills > 0 && `${newGold.overkills} for ${newGold.overkills === 1 ? 'a wave' : 'waves'} with an overkill`,
                    newGold.lost > 0 && `−${newGold.lost} for ${newGold.lost === 1 ? 'a unit' : 'units'} lost`,
                    !newGold.deck && `${GOLD_FOR_WINNING} for winning`,
                    newGold.deck && GOLD_FOR_DECK - newGold.lost < LEAST_GOLD_FOR_DECK && `but never less than ${LEAST_GOLD_FOR_DECK}`
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </p>
              </div>
            )}
            <button
              autoFocus
              onClick={closeReward}
              className="my-5 px-8 py-2.5 rounded-xl bg-red-800 hover:bg-red-700 border border-red-600 text-red-50 text-sm font-bold cursor-pointer transition-colors"
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {/* A starter card's replacement */}
      {upgrade && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-black/75 animate-in fade-in duration-300" role="dialog" aria-label="Replace a card">
          <div key={upgrade.from} className="max-h-full max-w-full rounded-2xl bg-stone-900 border-2 border-[#8e7960] shadow-2xl flex flex-col items-center overflow-hidden">
            <h2 className="pt-5 px-8 font-title text-4xl text-amber-200">{cardOf(upgrade.from)?.name ?? 'A card'} has proven itself!</h2>
            <p className="pb-4 px-8 text-sm text-stone-400">Choose a card to replace one copy of it.</p>
            <div className="min-h-0 w-full overflow-y-auto px-8 pt-2 pb-6 flex flex-wrap items-center justify-center gap-6">
              {cardOf(upgrade.from) && (
                <div className="w-[clamp(140px,10vw,190px)] aspect-[5/7] opacity-70">
                  <CardThumbnail card={cardOf(upgrade.from)!} customArtUrl={customArtMap[upgrade.from]} />
                </div>
              )}
              <ChevronsRight className="w-10 h-10 shrink-0 text-amber-300" />
              {upgrade.options.map((id) => {
                const card = cardOf(id);
                return card ? (
                  <button
                    key={id}
                    data-story-upgrade={id}
                    aria-label={`Choose ${card.name}`}
                    onClick={() => {
                      playCardDrawSound();
                      setRun(chooseUpgrade(run, id));
                    }}
                    className="w-[clamp(200px,17vw,300px)] aspect-[5/7] rounded-xl cursor-pointer outline-none ring-amber-300 transition-transform duration-200 hover:scale-104 hover:ring-4 focus-visible:scale-104 focus-visible:ring-4"
                  >
                    <CardThumbnail card={card} customArtUrl={customArtMap[id]} />
                  </button>
                ) : null;
              })}
            </div>
          </div>
        </div>
      )}

      {/* The deck editor: the main one, with only the cards of this campaign */}
      {isEditorOpen && (
        <div className="absolute inset-0 z-40 flex flex-col bg-stone-950 animate-in fade-in duration-200" role="dialog" aria-label="Deck editor">
          <img src="/assets/backgrounds/menu_background.webp" alt="" className="absolute inset-0 w-full h-full object-cover brightness-50" />
          <div className="relative px-6 pt-4">
            <button
              onClick={() => setIsEditorOpen(false)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-stone-900/90 hover:bg-stone-800 border border-stone-700 text-stone-100 text-sm font-bold shadow-lg cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back to the map</span>
            </button>
          </div>
          <Deckbuilder cards={allCards} run={editorRun} />
        </div>
      )}
    </div>
  );
};
