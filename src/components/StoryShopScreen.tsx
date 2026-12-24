import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { CardItem } from '../types/card';
import type { StoryLevel } from '../data/story';
import type { CampaignRun } from '../data/storyDeck';
import { SHOP_ITEMS, buyFrom, getPrice, whyNotBuy } from '../data/storyShop';
import { useProcessedArt } from '../utils/artHalo';
import { getCardArtPaths } from '../utils/cardArt';
import { playCardDrawSound } from '../utils/audio';
import { getStoryBackgroundPath } from '../utils/storyBackground';
import { CardThumbnail } from './CardThumbnail';
import { SPEECH_BOX, SPEECH_TAIL, speechMs } from './SpeechBubble';
import { StandeeArt } from './HaloedArt';

// Title text with a dark outline, as a level's name has on the map
export const TITLE_OUTLINE: React.CSSProperties = { WebkitTextStroke: '6px #0c0a09', paintOrder: 'stroke' };

/**
 * The shopkeeper, at the top right over the counter's edge. They shake and say thanks when something's bought (bought: how many
 * things so far). asking: what they're saying meanwhile, for as long as it's given.
 */
export const Shopkeeper: React.FC<{ card: CardItem; thanks?: string; bought: number; asking?: string; height?: string }> = ({ card, thanks = '', bought, asking, height = '46%' }) => {
  const art = useProcessedArt(getCardArtPaths(card));
  const ref = useRef<HTMLDivElement>(null);
  const [saying, setSaying] = useState(false);
  useEffect(() => {
    if (!bought) return;
    setSaying(true);
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      ref.current?.animate(
        [0, -7, 6, -6, 5, -4, 3, 0].map((x) => ({ transform: `translateX(${x}px) rotate(${x / 4}deg)` })),
        { duration: 550, easing: 'ease-in-out' }
      );
    }
    const timer = setTimeout(() => setSaying(false), speechMs(thanks));
    return () => clearTimeout(timer);
  }, [bought, thanks]);
  return (
    <div className="absolute right-[1%] top-[1%] z-10 pointer-events-none select-none" style={{ height }}>
      <div ref={ref} data-shop-keeper className="h-full">
        {art.status === 'ready' ? (
          <StandeeArt art={art} alt={card.name} className="h-full w-auto max-w-none drop-shadow-[0_12px_24px_rgba(0,0,0,0.7)]" />
        ) : null}
      </div>
      {(asking || (saying && thanks)) && (
        <div key={bought} role="status" data-shop-speech className={`${SPEECH_BOX} !absolute right-[calc(100%+0.75rem)] top-[22%] origin-right`}>
          {asking ?? thanks}
          <span className={SPEECH_TAIL} style={{ left: 'calc(100% + 1.5px)', top: '50%', transform: 'translate(-50%, -50%) rotate(-45deg)' }} />
        </div>
      )}
    </div>
  );
};

/** An item for sale, on a card's place. (Without its picture, its name is all there is.) */
const ShopItem: React.FC<{ id: string }> = ({ id }) => {
  const { name, art: file } = SHOP_ITEMS[id];
  const art = useProcessedArt([file]);
  return (
    <div className="w-full h-full rounded-xl bg-stone-950 border-2 border-[#8e7960] flex flex-col items-center justify-center gap-3 p-3 text-center">
      {art.status === 'ready' && <img src={art.src} alt="" draggable={false} className="min-h-0 flex-1 w-full object-contain" />}
      <span className="font-title text-2xl text-amber-200">{name}</span>
    </div>
  );
};

/** A shop on the campaign map (see data/storyShop). */
export const StoryShopScreen: React.FC<{
  level: StoryLevel;
  run: CampaignRun;
  allCards: CardItem[];
  customArtMap: Record<string, string>;
  cardOf: (id: string) => CardItem | undefined; // (characters too)
  onRun: (run: CampaignRun) => void;
  onLeave: () => void;
  leaveLabel?: string;
}> = ({ level, run, allCards, customArtMap, cardOf, onRun, onLeave, leaveLabel = 'Back to the map' }) => {
  const [bought, setBought] = useState<{ count: number; item?: string }>({ count: 0 });
  const keeper = level.shop?.keeper;
  const keeperCard = keeper && cardOf(keeper.id);
  return (
    <div data-story-shop={level.id} role="dialog" aria-label={level.name} className="absolute inset-0 z-30 overflow-hidden bg-stone-950 animate-in fade-in duration-300">
      <img src={getStoryBackgroundPath({ ...level, background: level.shop?.background ?? level.background })} alt="" className="absolute inset-0 w-full h-full object-cover brightness-75" />
      <button
        onClick={onLeave}
        className="absolute top-4 left-4 z-10 flex items-center gap-1.5 px-4 py-2 bite bg-stone-900/90 hover:bg-stone-800 border border-stone-700 text-stone-100 text-sm font-bold shadow-lg cursor-pointer transition-colors"
      >
        <ChevronLeft className="w-4 h-4" />
        <span>{leaveLabel}</span>
      </button>
      {keeper && keeperCard && <Shopkeeper card={keeperCard} thanks={keeper.thanksFor?.[bought.item ?? ''] ?? keeper.thanks} bought={bought.count} />}

      <div className={`absolute inset-x-[2%] top-[30%] bottom-[3%] bite-lg bg-stone-900/95 border-2 border-[#8e7960] shadow-2xl flex flex-col pl-6 pt-3 pb-4 ${keeperCard ? 'pr-[max(9rem,24vh)]' : 'pr-6'}`}>
        <div className="flex items-baseline gap-6">
          <h2 className="font-title text-4xl text-amber-200">{level.name}</h2>
          <span data-shop-gold className="text-lg font-bold text-amber-200">Gold: {run.gold ?? 0}</span>
        </div>
        <div className="min-h-0 flex-1 flex items-center justify-evenly gap-4 pt-3">
          {(run.shops?.[level.id]?.places ?? []).map((place, i) => {
            const card = allCards.find((c) => c.id === place.cardId);
            if (!card && !(place.item && SHOP_ITEMS[place.item])) return null;
            const why = whyNotBuy(run, place, allCards);
            const name = card?.name ?? SHOP_ITEMS[place.item!].name;
            const hint = place.item && SHOP_ITEMS[place.item].hint;
            const price = getPrice(place, allCards);
            return (
              <div key={place.cardId ?? place.item} data-shop-place={place.cardId ?? place.item} className="min-w-0 flex-1 max-w-[min(260px,33vh)] flex flex-col items-center gap-4">
                <div className="group relative w-full aspect-[5/7] outline-none" tabIndex={hint ? 0 : undefined} aria-label={hint && `${name}: ${hint}`}>
                  <div className={`w-full h-full ${why === 'sold' ? 'opacity-25 grayscale' : ''}`}>
                    {card ? <CardThumbnail card={card} customArtUrl={customArtMap[card.id]} /> : <ShopItem id={place.item!} />}
                  </div>
                  {/* (written as a level's name is on the map, above the item: there's only the shopkeeper's hand up there) */}
                  {hint && (
                    <span
                      data-shop-hint
                      className="absolute right-0 bottom-full mb-1 z-20 w-max max-w-[min(46rem,52vw)] text-right text-balance leading-tight pointer-events-none font-title text-3xl text-amber-200 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus:opacity-100"
                      style={TITLE_OUTLINE}
                    >
                      {hint}
                    </span>
                  )}
                </div>
                <button
                  disabled={Boolean(why)}
                  aria-label={why === 'sold' ? `${name}, sold` : `Buy ${name} for ${price} gold`}
                  onClick={() => {
                    playCardDrawSound();
                    onRun(buyFrom(run, level.id, i, allCards));
                    setBought((b) => ({ count: b.count + 1, item: place.item }));
                  }}
                  className="w-full py-1.5 bite bg-red-800 enabled:hover:bg-red-700 border border-red-600 font-title text-2xl leading-tight whitespace-nowrap text-amber-200 cursor-pointer transition-colors disabled:bg-stone-800 disabled:border-stone-700 disabled:text-stone-500 disabled:cursor-not-allowed"
                  style={TITLE_OUTLINE}
                >
                  {why === 'sold' ? 'Sold' : `Buy (${price}g)`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
