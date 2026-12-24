import React, { useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { CardItem } from '../types/card';
import type { StoryLevel } from '../data/story';
import type { CampaignRun } from '../data/storyDeck';
import { FORTUNE_PRICE, TRADE_PRICE, buyFortune, canTrade, rollFortunes, tradeFor } from '../data/storyTown';
import { MAX_COPIES } from '../utils/deckText';
import { playCardDrawSound } from '../utils/audio';
import { CardThumbnail } from './CardThumbnail';
import { Shopkeeper, TITLE_OUTLINE } from './StoryShopScreen';

interface TownScreenProps {
  level: StoryLevel; // the town
  run: CampaignRun;
  allCards: CardItem[];
  customArtMap: Record<string, string>;
  cardOf: (id: string) => CardItem | undefined; // (characters too)
  onRun: (run: CampaignRun) => void;
  onLeave: (said?: string) => void; // said: what's said to the player as they go
  leaveLabel: string;
}

const BUTTON =
  'py-1.5 bite bg-red-800 enabled:hover:bg-red-700 border border-red-600 font-title text-2xl leading-tight whitespace-nowrap text-amber-200 cursor-pointer transition-colors disabled:bg-stone-800 disabled:border-stone-700 disabled:text-stone-500 disabled:cursor-not-allowed';

/** What the town's places have in common with its shop: the picture behind, the way out, who keeps it, and the counter. */
const Counter: React.FC<{
  id: string;
  name: string;
  gold?: number;
  background: string;
  leaveLabel: string;
  onLeave: () => void;
  children: React.ReactNode;
  keeper: React.ReactNode;
}> = ({ id, name, gold, background, leaveLabel, onLeave, children, keeper }) => (
  <div data-story-town={id} role="dialog" aria-label={name} className="absolute inset-0 z-30 overflow-hidden bg-stone-950 animate-in fade-in duration-300">
    <img src={background} alt="" className="absolute inset-0 w-full h-full object-cover brightness-75" />
    <button
      onClick={onLeave}
      className="absolute top-4 left-4 z-10 flex items-center gap-1.5 px-4 py-2 bite bg-stone-900/90 hover:bg-stone-800 border border-stone-700 text-stone-100 text-sm font-bold shadow-lg cursor-pointer transition-colors"
    >
      <ChevronLeft className="w-4 h-4" />
      <span>{leaveLabel}</span>
    </button>
    {keeper}
    <div className="absolute inset-x-[2%] top-[30%] bottom-[3%] bite-lg bg-stone-900/95 border-2 border-[#8e7960] shadow-2xl flex flex-col px-6 pt-3 pb-4">
      <div className="flex items-baseline gap-6">
        <h2 className="font-title text-4xl text-amber-200">{name}</h2>
        {gold !== undefined && <span className="text-lg font-bold text-amber-200">Gold: {gold}</span>}
      </div>
      {children}
    </div>
  </div>
);

/**
 * The fortune teller: a few lists of cards, with not a word on what they are. Once the player picks one, they can pay to be told
 * that it's theirs: then it's what the next shop they come to has for sale.
 */
export const StoryFortuneScreen: React.FC<TownScreenProps> = ({ level, run, allCards, customArtMap, cardOf, onRun, onLeave, leaveLabel }) => {
  const { fortune, places, background } = level.town!;
  const [fortunes] = useState(() => rollFortunes(run, allCards));
  const [picked, setPicked] = useState<number | null>(null);
  const keeper = cardOf(fortune.keeper);
  return (
    <Counter
      id="fortune"
      name={places.fortune}
      gold={run.gold ?? 0}
      background={background}
      leaveLabel={leaveLabel}
      onLeave={() => onLeave()}
      keeper={keeper && <Shopkeeper card={keeper} bought={0} height="33%" asking={picked === null ? undefined : fortune.offer} />}
    >
      <div className="min-h-0 flex-1 flex items-stretch justify-evenly gap-5 pt-3">
        {fortunes.map((cards, i) => (
          <button
            key={i}
            data-town-fortune={i}
            aria-label={cards.map((id) => cardOf(id)?.name ?? id).join(', ')}
            disabled={picked !== null}
            onClick={() => {
              playCardDrawSound();
              setPicked(i);
            }}
            className={`min-w-0 flex-1 max-w-[52vh] bite-lg border-2 p-2 grid grid-cols-2 grid-rows-2 gap-2 place-items-center outline-none transition-all ${
              picked === i
                ? 'border-amber-300 bg-stone-800'
                : picked !== null
                  ? 'border-stone-700 opacity-30 grayscale'
                  : 'border-[#8e7960] bg-stone-950/60 hover:border-amber-400 hover:bg-stone-800 focus-visible:border-amber-400 cursor-pointer'
            }`}
          >
            {cards.map((id) => {
              const card = cardOf(id);
              return card ? (
                <div key={id} className="h-full min-h-0 max-w-full aspect-[5/7]">
                  <CardThumbnail card={card} customArtUrl={customArtMap[id]} />
                </div>
              ) : null;
            })}
          </button>
        ))}
      </div>
      {picked !== null && (
        <div className="pt-3 flex justify-center gap-5">
          <button
            data-town-answer="Yes"
            disabled={(run.gold ?? 0) < FORTUNE_PRICE}
            onClick={() => {
              playCardDrawSound();
              onRun(buyFortune(run, fortunes[picked]));
              onLeave(fortune.told);
            }}
            className={`${BUTTON} min-w-36`}
            style={TITLE_OUTLINE}
          >
            Yes ({FORTUNE_PRICE}g)
          </button>
          <button data-town-answer="No" onClick={() => onLeave(fortune.refused)} className={`${BUTTON} min-w-36`} style={TITLE_OUTLINE}>
            No
          </button>
        </div>
      )}
    </Counter>
  );
};

/** The trading post: a few cards, each for any three of the player's own. */
export const StoryTradeScreen: React.FC<TownScreenProps> = ({ level, run, allCards, customArtMap, cardOf, onRun, onLeave, leaveLabel }) => {
  const { trade, places, background } = level.town!;
  const [bought, setBought] = useState(0);
  // The card they want (its place), and the ones they'd give for it (a card id for each copy)
  const [wanted, setWanted] = useState<number | null>(null);
  const [given, setGiven] = useState<string[]>([]);
  const keeper = cardOf(trade.keeper);
  const offers = run.towns?.[level.id]?.offers ?? [];
  const copies = (id: string) => run.owned.find((e) => e.cardId === id)?.count ?? 0;
  const chosen = (id: string) => given.filter((g) => g === id).length;
  const stop = () => {
    setWanted(null);
    setGiven([]);
  };
  return (
    <Counter
      id="trade"
      name={places.trade}
      background={background}
      leaveLabel={leaveLabel}
      onLeave={() => onLeave()}
      keeper={keeper && <Shopkeeper card={keeper} bought={bought} height="31%" />}
    >
      {wanted === null ? (
        <div className="min-h-0 flex-1 flex items-center justify-evenly gap-4 pt-3">
          {offers.map((offer, i) => {
            const card = allCards.find((c) => c.id === offer.cardId);
            if (!card) return null;
            return (
              <div key={card.id} data-town-offer={card.id} className="min-w-0 flex-1 max-w-[min(260px,33vh)] flex flex-col items-center gap-4">
                <div className={`w-full aspect-[5/7] ${offer.sold ? 'opacity-25 grayscale' : ''}`}>
                  <CardThumbnail card={card} customArtUrl={customArtMap[card.id]} />
                </div>
                <button
                  disabled={offer.sold || copies(card.id) >= MAX_COPIES || !canTrade(run)}
                  aria-label={offer.sold ? `${card.name}, traded` : `Trade ${TRADE_PRICE} cards for ${card.name}`}
                  onClick={() => {
                    playCardDrawSound();
                    setWanted(i);
                  }}
                  className={`${BUTTON} w-full`}
                  style={TITLE_OUTLINE}
                >
                  {offer.sold ? 'Traded' : `Trade (${TRADE_PRICE} cards)`}
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <>
          <p className="text-lg text-stone-300">
            Choose {TRADE_PRICE} of your cards to trade for {cardOf(offers[wanted]?.cardId ?? '')?.name}: {given.length}/{TRADE_PRICE}
          </p>
          <div className="min-h-0 flex-1 overflow-y-auto mt-2 p-2 flex flex-wrap justify-center content-start gap-4">
            {run.owned.map(({ cardId, count }) => {
              const card = cardOf(cardId);
              const picks = chosen(cardId);
              return card ? (
                <button
                  key={cardId}
                  data-town-give={cardId}
                  aria-label={`${card.name}, ${picks} of ${count} chosen`}
                  // (another copy each time, then none of them again)
                  onClick={() => setGiven((g) => (picks < count && g.length < TRADE_PRICE ? [...g, cardId] : g.filter((id) => id !== cardId)))}
                  className={`relative w-[clamp(110px,10vw,170px)] aspect-[5/7] rounded-xl outline-none cursor-pointer ring-amber-300 hover:ring-2 focus-visible:ring-2 ${picks > 0 ? 'ring-4' : ''}`}
                >
                  <CardThumbnail card={card} customArtUrl={customArtMap[cardId]} />
                  <span className={`absolute -top-1 -right-1 z-10 px-2 bite border-2 text-base font-bold ${picks > 0 ? 'bg-amber-300 border-stone-950 text-stone-950' : 'bg-stone-950 border-[#8e7960] text-amber-200'}`}>
                    {picks > 0 ? `${picks}/${count}` : `×${count}`}
                  </span>
                </button>
              ) : null;
            })}
          </div>
          <div className="pt-3 flex justify-center gap-5">
            <button
              data-town-trade
              disabled={given.length !== TRADE_PRICE}
              onClick={() => {
                playCardDrawSound();
                onRun(tradeFor(run, level.id, wanted, given));
                setBought((n) => n + 1);
                stop();
              }}
              className={`${BUTTON} min-w-36`}
              style={TITLE_OUTLINE}
            >
              Trade
            </button>
            <button onClick={stop} className={`${BUTTON} min-w-36`} style={TITLE_OUTLINE}>
              Cancel
            </button>
          </div>
        </>
      )}
    </Counter>
  );
};
