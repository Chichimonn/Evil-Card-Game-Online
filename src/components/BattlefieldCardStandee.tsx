import React from 'react';
import { CardItem, CardAbility } from '../types/card';
import { PlayerId } from '../types/game';
import { useProcessedArt } from '../utils/artHalo';
import { unitCost } from '../game/endless';

/**
 * How big a unit's standee stands, by its threat level (the cards that go into it: see unitCost): Threat 1 (basic
 * units, tokens) 0.9x, Threat 2 (promoted) 1x, Threat 3 (Fusion 2, Tribute 2) 1.1x, Threat 4 or more 1.2x.
 */
export function getStandeeScale(card: CardItem): number {
  const threat = card.type === 'token' ? 1 : Math.max(1, Math.min(4, unitCost(card)));
  return 0.8 + threat * 0.1;
}

// The art is laid out at this many times its on-board size and shrunk back down, so the board's zoom and 3D tilt
// shrink a large picture instead of stretching a small one (which looks fuzzy)
const ART_SUPERSAMPLE = 2;

interface BattlefieldCardStandeeProps {
  card: CardItem;
  owner: PlayerId;
  isActiveTurnUnit?: boolean;
  isSelected?: boolean;
  isCurrentPlayerTurn?: boolean;
  customArtUrl?: string;
  // The pointer is over its tile (the board goes by tiles: the figure itself never takes the mouse)
  isHovered?: boolean;
  boardPitch: number;
  boardYaw: number;
  onHoverUnitCard?: (card: CardItem | null, owner?: PlayerId) => void;
  isFusionSelected?: boolean;
  isTributeSelected?: boolean;
  // Marks where its badges go (see StandeeBadges): the unit's instance id
  badgeAnchorId?: string;
}

export const BattlefieldCardStandee: React.FC<BattlefieldCardStandeeProps> = ({
  card,
  owner,
  isActiveTurnUnit = false,
  isSelected = false,
  isCurrentPlayerTurn = false,
  customArtUrl,
  isHovered = false,
  boardPitch,
  boardYaw,
  onHoverUnitCard,
  isFusionSelected = false,
  isTributeSelected = false,
  badgeAnchorId,
}) => {

  // Art to try, in order (custom art alone when given), with the white halo drawn around the figure and its feet moved
  // to the bottom edge, so it stands on the middle of its pedestal
  const art = useProcessedArt(
    customArtUrl ? [customArtUrl] : [`/assets/art/${card.id}.png`, `/assets/${card.art || `art/${card.id}.png`}`],
    true
  );

  const isPlayer1 = owner === 'player1';

  return (
    <div className="w-full h-full relative flex flex-col items-center justify-end select-none pointer-events-none">
      {/* 3D Rotated Standee Body (Crisp native resolution positioned precisely on hex center) */}
      <div
        className="w-[140px] h-[170px] relative flex flex-col items-center justify-end pointer-events-none"
        style={{
          transformOrigin: '50% 100%',
          transform: `rotateZ(${-boardYaw}deg) rotateX(${-(boardPitch - 75)}deg) scale(${getStandeeScale(card)})`,
          transformStyle: 'preserve-3d',
          WebkitFontSmoothing: 'antialiased',
          backfaceVisibility: 'hidden'
        }}
      >
        {/* Ground Pedestal / Base Ring on Hex (Player Color) */}
        <div
          className={`w-20 h-5 rounded-full absolute bottom-0 border-2 shadow-2xl transition-all ${
            isActiveTurnUnit
              ? 'bg-amber-400/90 border-amber-200 ring-4 ring-amber-400/60 animate-pulse'
              : isSelected
              ? 'bg-sky-400/90 border-white ring-2 ring-sky-300'
              : isPlayer1
              ? 'bg-sky-950/90 border-sky-400 shadow-sky-950/80'
              : 'bg-rose-950/90 border-rose-500 shadow-rose-950/80'
          }`}
        />

        {/* High-Resolution PNG card art container: its bottom (the figure's feet) on the middle of the pedestal. Not clipped,
            so a halo reaching past the art's edge shows in full. */}
        <div
          className={`w-[116px] h-[162px] mb-[10px] rounded-xl flex items-center justify-center relative transition-all drop-shadow-[0_16px_32px_rgba(0,0,0,0.95)] ${
            isFusionSelected
              ? 'ring-4 ring-purple-400 shadow-purple-500/80 scale-105 animate-pulse'
              : isTributeSelected
              ? 'ring-4 ring-rose-500 shadow-rose-500/80 scale-105 animate-pulse'
              : isHovered
              ? 'brightness-110 scale-105'
              : ''
          }`}
          style={{
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden'
          }}
        >
          {art.status === 'pending' ? null : art.status === 'ready' ? (
            // (no will-change or translateZ here: those freeze the art as a picture at its first size, which the board's
            // zoom then stretches; and smooth scaling, not "optimize-contrast", so shrinking the art doesn't make it grainy)
            <div
              className="absolute bottom-0 left-1/2 pointer-events-none"
              style={{
                width: `${ART_SUPERSAMPLE * 100}%`,
                height: `${ART_SUPERSAMPLE * 100}%`,
                transform: `translateX(-50%) scale(${1 / ART_SUPERSAMPLE})`,
                transformOrigin: '50% 100%'
              }}
            >
              <img
                src={art.src}
                alt={card.name}
                decoding="async"
                className="w-full h-full object-contain object-bottom pointer-events-none select-none"
                style={{ imageRendering: 'auto', WebkitBackfaceVisibility: 'hidden' }}
              />
            </div>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-stone-900/95 border-2 border-stone-700/80 rounded-lg p-2 text-center">
              <span className="text-sm font-serif font-bold text-stone-200 leading-tight line-clamp-2">
                {card.name}
              </span>
              <span className="text-[10px] font-mono text-stone-500 mt-2">
                {card.id}.png
              </span>
            </div>
          )}
        </div>

        {/* Where its HP, armour and status badges go (just above its head): they are drawn on a flat layer over the
            board, following this point, so they stay sharp however the board is tilted or zoomed (see StandeeBadges).
            100px wide, so the layer can tell how big the unit looks from here. */}
        {badgeAnchorId && (
          <div data-badge-anchor={badgeAnchorId} className="absolute top-0 left-1/2 -translate-x-1/2 w-[100px] h-0 pointer-events-none" />
        )}
      </div>
    </div>
  );
};
