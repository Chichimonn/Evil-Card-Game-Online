import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronsRight, Layers, RotateCcw, Swords } from 'lucide-react';
import { CardItem } from '../types/card';
import { COMING_SOON, INTRO_MAP, StageCharacter, StoryLevel, StoryLine, characterCardId, getStageAt } from '../data/story';
import { CAMPAIGN_DECKS_KEY, StoryDeckEntry, completeLevel, loadCampaign, saveCampaign, startNewCampaign } from '../data/storyDeck';
import { CardThumbnail } from './CardThumbnail';
import { STORY_TOKENS } from '../data/storyCards';
import { Deckbuilder } from './Deckbuilder';
import { useProcessedArt } from '../utils/artHalo';
import { getCardArtPaths } from '../utils/cardArt';
import { playCardDrawSound } from '../utils/audio';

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
  place: number; // 0 nearest the edge, then further in
  spacing: number; // how far apart they stand, in % of the screen's width
}> = ({ card, id, customArtUrl, side, present, speaking, place, spacing }) => {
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
        filter: speaking ? 'none' : 'brightness(0.5)'
      }}
    >
      {art.status === 'ready' ? (
        <img
          src={art.src}
          alt={card?.name ?? id}
          draggable={false}
          className="w-full h-full object-contain object-bottom drop-shadow-[0_12px_24px_rgba(0,0,0,0.7)]"
        />
      ) : art.status === 'error' ? (
        <span className="mb-10 px-4 py-3 rounded-xl bg-stone-900 border-2 border-stone-700 font-title text-xl text-stone-200">{card?.name ?? id}</span>
      ) : null}
    </div>
  );
};

/**
 * The campaign (see data/story): the map with a tile on each level, and the conversation that plays when one is chosen,
 * with the dialogue window sliding up from the bottom and the characters popping in and out at the sides.
 */
export const StoryMode: React.FC<StoryModeProps> = ({ onClose, allCards, customArtMap, onBattle }) => {
  const map = INTRO_MAP;
  // The conversation. Kept after it closes, so its last line stays in the window as that slides away.
  const [level, setLevel] = useState<StoryLevel | null>(null);
  const [talking, setTalking] = useState(false);
  const [index, setIndex] = useState(0);
  const [letters, setLetters] = useState(0);

  // The campaign in progress: its deck is rolled the first time in. The player only gets to see and edit it once they've
  // finished a level.
  const [run, setRun] = useState(loadCampaign);
  const canEditDeck = run.completed.length > 0;
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const editorRun = useMemo(
    () => ({
      cards: toEditorCards(run.owned),
      deck: toEditorCards(run.deck),
      savedDecksKey: CAMPAIGN_DECKS_KEY,
      onUseDeck: (deck: { id: string; quantity: number }[]) =>
        setRun((prev) => saveCampaign({ ...prev, deck: deck.map((e) => ({ cardId: e.id, count: e.quantity })) }))
    }),
    [run]
  );

  // The map's own intro: its name first, then the conversation (level is null through it)
  const [titleShown, setTitleShown] = useState(() => Boolean(map.intro) && !run.seenIntros?.includes(map.id));

  const lines = (level ? level.dialogue ?? COMING_SOON : map.intro) ?? NO_LINES;
  const line = lines[index];
  const text = line?.text ?? '';
  const stage = useMemo(() => (talking ? getStageAt(lines, index) : []), [talking, lines, index]);
  // Everyone in the whole conversation, waiting off screen from the start (so their art is ready when they pop in)
  const cast = useMemo(() => {
    const all = new Map<string, StageCharacter>();
    lines.forEach((_, i) => getStageAt(lines, i).forEach((c) => all.set(`${c.side}:${c.id}`, c)));
    return [...all.values()];
  }, [lines]);
  // (tokens, e.g. the Wooden Wall, aren't among the cards)
  const cardOf = (id: string) => [...allCards, ...STORY_TOKENS].find((c) => c.id === characterCardId(id));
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

  const startLevel = (l: StoryLevel) => {
    playCardDrawSound();
    if (l.dialogue?.length === 0) {
      if (l.battle) setBattleOffer(l);
      return;
    }
    setLevel(l);
    setIndex(0);
    setLetters(0);
    setTalking(true);
  };

  const startIntro = useCallback(() => {
    setTitleShown(false);
    setLevel(null);
    setIndex(0);
    setLetters(0);
    setTalking(true);
  }, []);
  // The conversation is stopped short: back to the map (the intro counts as seen all the same)
  const leaveConversation = useCallback(() => {
    setTalking(false);
    if (!level) setRun(saveCampaign({ ...run, seenIntros: [...(run.seenIntros ?? []), map.id] }));
  }, [level, run, map.id]);

  // A level's match, offered once its conversation is over: the player can still turn back
  const [battleOffer, setBattleOffer] = useState<StoryLevel | null>(null);

  // The conversation is over (or skipped): on to the level's match, or without one that finishes the level
  const finishLevel = useCallback(() => {
    if (!level) {
      leaveConversation();
      return;
    }
    setTalking(false);
    // (not written yet: nothing to finish)
    if (!level.dialogue) return;
    if (level.battle) setBattleOffer(level);
    else setRun(completeLevel(run, level, allCards));
  }, [level, run, allCards, leaveConversation]);

  // Cards just won, shown until the player moves on (they're already theirs)
  const newCards = run.newCards;
  const closeReward = useCallback(() => setRun(saveCampaign({ ...run, newCards: undefined })), [run]);

  // A click (or Enter, or Space): the rest of the line at once, then the next line, then the end
  const advance = useCallback(() => {
    if (letters < text.length) {
      setLetters(text.length);
    } else if (index + 1 < lines.length) {
      setIndex(index + 1);
      setLetters(0);
    } else {
      finishLevel();
    }
  }, [letters, text, index, lines, finishLevel]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // (typing in the deck editor: Escape there is the text box's own)
        if (isEditorOpen) {
          if (!(e.target as HTMLElement).closest?.('input, textarea')) setIsEditorOpen(false);
        }
        else if (newCards) closeReward();
        else if (battleOffer) setBattleOffer(null);
        else if (talking) leaveConversation();
        else onClose();
      } else if (titleShown && (e.key === 'Enter' || e.key === ' ')) {
        if ((e.target as HTMLElement).closest?.('button')) return;
        e.preventDefault();
        startIntro();
      } else if (talking && (e.key === 'Enter' || e.key === ' ')) {
        // (a focused button takes its own key press)
        if ((e.target as HTMLElement).closest?.('button')) return;
        e.preventDefault();
        advance();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [talking, advance, onClose, titleShown, startIntro, leaveConversation, isEditorOpen, newCards, closeReward, battleOffer]);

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
        {map.levels.map((l) => (
          <g key={l.id} transform={`translate(${l.x}, ${l.y})`}>
            <g
              role="button"
              tabIndex={talking ? -1 : 0}
              aria-label={l.name ?? 'Level'}
              data-story-level={l.id}
              onClick={() => !talking && startLevel(l)}
              onKeyDown={(e) => {
                if (talking || (e.key !== 'Enter' && e.key !== ' ')) return;
                e.preventDefault();
                // (or the same press would also move the conversation on)
                e.stopPropagation();
                startLevel(l);
              }}
              className="group cursor-pointer outline-none transition-transform duration-200 hover:scale-115 focus-visible:scale-115"
            >
              {l.name && <title>{l.name}</title>}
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
      </svg>

      <button
        onClick={onClose}
        className="absolute top-4 left-4 z-10 flex items-center gap-1.5 px-4 py-2 rounded-xl bg-stone-900/90 hover:bg-stone-800 border border-stone-700 text-stone-100 text-sm font-bold shadow-lg cursor-pointer transition-colors"
      >
        <ChevronLeft className="w-4 h-4" />
        <span>Leave</span>
      </button>
      {canEditDeck && (
        <button
          onClick={() => setIsEditorOpen(true)}
          className="absolute top-4 right-4 z-10 flex items-center gap-1.5 px-4 py-2 rounded-xl bg-stone-900/90 hover:bg-stone-800 border border-stone-700 text-stone-100 text-sm font-bold shadow-lg cursor-pointer transition-colors"
        >
          <Layers className="w-4 h-4" />
          <span>Deck editor</span>
        </button>
      )}
      {/* (for testing, on the dev server only: a new campaign with a new deck) */}
      {import.meta.env.DEV && (
        <button
          onClick={() => {
            setRun(startNewCampaign());
            setTitleShown(Boolean(map.intro));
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
                speaking={place >= 0 && line?.speaker === c.id}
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
                {line.name ?? cardOf(line.speaker)?.name ?? line.speaker}
              </div>
            )}
            {/* (the letters still to come are there but unseen, so words don't jump to the next line as they type out) */}
            <p className={`h-full overflow-y-auto text-xl leading-relaxed text-stone-100 ${line?.speaker ? '' : 'italic text-stone-300'}`}>
              {text.slice(0, letters)}
              <span className="opacity-0">{text.slice(letters)}</span>
            </p>
            <button
              onClick={(e) => {
                e.stopPropagation();
                finishLevel();
              }}
              tabIndex={talking ? 0 : -1}
              className="absolute bottom-2 left-6 flex items-center gap-1 px-2 py-1 rounded-lg text-xs text-stone-400 hover:text-stone-100 hover:bg-stone-800 cursor-pointer transition-colors"
            >
              <ChevronsRight className="w-3.5 h-3.5" />
              <span>Skip</span>
            </button>
            <span className={`absolute bottom-2 right-6 text-amber-300 transition-opacity ${letters >= text.length ? 'opacity-100 animate-bounce' : 'opacity-0'}`}>▼</span>
          </div>
        </div>
      </div>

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

      {/* Into the level's match, or back to the map */}
      {battleOffer?.battle && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-black/60 animate-in fade-in duration-200" role="dialog" aria-label="Battle">
          <div className="w-full max-w-md rounded-2xl bg-stone-900 border-2 border-[#8e7960] shadow-2xl p-6 flex flex-col items-center gap-4 text-center">
            <Swords className="w-10 h-10 text-amber-300" />
            <h2 className="font-title text-3xl text-amber-200">{battleOffer.name ?? 'Battle'}</h2>
            <p className="text-lg text-stone-200">
              Against {battleOffer.battle.enemies.map((e) => `${cardOf(e.cardId)?.name ?? e.cardId}${e.count > 1 ? ` ×${e.count}` : ''}`).join(', ')}
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setBattleOffer(null)}
                className="px-5 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200 text-sm font-bold cursor-pointer transition-colors"
              >
                Not yet
              </button>
              <button
                autoFocus
                onClick={() => onBattle(battleOffer, run.deck)}
                className="px-7 py-2.5 rounded-xl bg-red-800 hover:bg-red-700 border border-red-600 text-red-50 text-sm font-bold cursor-pointer transition-colors"
              >
                Fight
              </button>
            </div>
          </div>
        </div>
      )}

      {/* The cards just won */}
      {newCards && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-black/75 animate-in fade-in duration-300" role="dialog" aria-label="Reward">
          <div className="max-h-full max-w-full rounded-2xl bg-stone-900 border-2 border-[#8e7960] shadow-2xl flex flex-col items-center overflow-hidden">
            <h2 className="pt-5 font-title text-4xl text-amber-200">New cards!</h2>
            <p className="pb-4 text-sm text-stone-400">They're yours for the rest of this campaign. Add them to your deck in the deck editor.</p>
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
