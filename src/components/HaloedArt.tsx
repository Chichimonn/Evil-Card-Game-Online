import React from 'react';
import type { HaloedPicture } from '../utils/artHalo';

/**
 * The two ways a figure is drawn from its one halo'd picture (see utils/artHaloPixels): in a card's art window, and standing on
 * its feet.
 */

/** In a card's art window: as wide as the window and from its top down, with the picture's added margin outside it. */
export const CardFaceArt: React.FC<{ art: HaloedPicture; alt: string; cardId: string }> = ({ art, alt, cardId }) => {
  const f = art.frame;
  const x = f ? (f.margin / (f.width - f.margin * 2)) * 100 : 0;
  const y = f ? (f.margin / (f.height - f.margin * 2)) * 100 : 0;
  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* (marginTop: a percentage there is of the window's width, as the margin's size is) */}
      <img
        src={art.src}
        alt={alt}
        data-art-card-id={cardId}
        className="absolute top-0 max-w-none object-cover object-top"
        style={{ left: `${-x}%`, marginTop: `${-x}%`, width: `${100 + x * 2}%`, height: `${100 + y * 2}%` }}
      />
    </div>
  );
};

/** Standing: fitted inside its box, with the figure's feet on the bottom edge. */
export const StandeeArt: React.FC<{ art: HaloedPicture; alt: string; className?: string; style?: React.CSSProperties }> = ({ art, alt, className = '', style }) => {
  const f = art.frame;
  if (!f) return <img src={art.src} alt={alt} draggable={false} className={`object-contain object-bottom ${className}`} style={style} />;
  return (
    <svg
      role="img"
      aria-label={alt}
      viewBox={`0 ${-f.blankBelow} ${f.width} ${f.height}`}
      preserveAspectRatio="xMidYMax meet"
      className={className}
      style={{ aspectRatio: `${f.width} / ${f.height}`, ...style }}
    >
      <image href={art.src} width={f.width} height={f.height} />
    </svg>
  );
};
