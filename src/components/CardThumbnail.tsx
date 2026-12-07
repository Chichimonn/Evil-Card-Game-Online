import React, { useRef, useState, useEffect, useLayoutEffect } from 'react';
import { CardItem } from '../types/card';
import { CardView } from './CardView';
import { useCardImages } from '../context/CardImageContext';

const CARD_BACK = '/assets/art/cardback.png';
const FLIP_SECONDS = 0.6;

// The flip's keyframes, added to the page once (not in index.css: that stylesheet is part of the card faces' signature,
// so a change to it would draw every saved face again)
let flipCssAdded = false;
function addFlipCss() {
  if (flipCssAdded || typeof document === 'undefined') return;
  flipCssAdded = true;
  const style = document.createElement('style');
  style.textContent = '@keyframes card-thumb-flip { from { transform: rotateY(180deg); } to { transform: rotateY(0deg); } }';
  document.head.appendChild(style);
}

// Whether an element is (at least partly) in view
function isInView(el: Element | null): boolean {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.bottom > 0 && r.right > 0 && r.top < window.innerHeight && r.left < window.innerWidth;
}

export const CardThumbnail: React.FC<{
  card: CardItem;
  customArtUrl?: string;
  allowScrollAbilities?: boolean;
}> = ({ card, customArtUrl, allowScrollAbilities = false }) => {
  const { cardImages, isReady } = useCardImages();
  const preloadedImage = cardImages[card.id];

  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.4);

  // A card shown face down (its face not drawn yet) turns over when its face arrives: one at a time while faces are
  // drawn, or all together when they come from the saved copies. Only a card in view turns (one out of view, or with
  // reduced motion asked for, just shows its face), and only once.
  const plainFace = !allowScrollAbilities && !customArtUrl;
  const [startedFaceDown] = useState(() => !preloadedImage);
  const [flip, setFlip] = useState<'waiting' | 'flipping' | 'done'>(() => (preloadedImage ? 'done' : 'waiting'));
  const flipRef = useRef<HTMLDivElement>(null);
  const flipping = plainFace && startedFaceDown && Boolean(preloadedImage) && flip !== 'done';
  useLayoutEffect(() => {
    if (!flipping || flip !== 'waiting') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !isInView(flipRef.current)) {
      setFlip('done');
      return;
    }
    addFlipCss();
    setFlip('flipping');
  }, [flipping, flip]);

  useEffect(() => {
    if (preloadedImage && !allowScrollAbilities && !customArtUrl) return;
    if (!containerRef.current) return;
    const update = () => {
      if (containerRef.current) {
        setScale(containerRef.current.offsetWidth / 750);
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [preloadedImage, allowScrollAbilities, customArtUrl]);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!allowScrollAbilities) return;
    const scrollBox = containerRef.current?.querySelector('.card-abilities-scroll') as HTMLDivElement | null;
    if (scrollBox) {
      const { scrollTop, scrollHeight, clientHeight } = scrollBox;
      const canScrollDown = e.deltaY > 0 && scrollTop < scrollHeight - clientHeight - 1;
      const canScrollUp = e.deltaY < 0 && scrollTop > 1;
      if (canScrollDown || canScrollUp) {
        e.preventDefault();
        e.stopPropagation();
        scrollBox.scrollTop += e.deltaY * 0.85;
      }
    }
  };

  // Still loading and this card's face isn't drawn yet: the card back, until it is (a live card per gallery slot would
  // slow the drawing of the faces right down)
  if (!preloadedImage && !isReady && plainFace) {
    return (
      <div className="w-full aspect-[5/7] relative overflow-hidden bg-black flex items-center justify-center select-none rounded-lg" title={card.name}>
        <img src={CARD_BACK} alt={card.name} className="w-full h-full object-cover pointer-events-none select-none" />
      </div>
    );
  }

  // Its face just arrived: the card turns over, from its back to its face
  if (flipping) {
    return (
      <div ref={flipRef} className="w-full aspect-[5/7] relative select-none" style={{ perspective: '1400px' }}>
        <div
          className="absolute inset-0"
          style={{
            transformStyle: 'preserve-3d',
            // (waiting: drawn face down for the one frame before it is known to be in view)
            transform: flip === 'waiting' ? 'rotateY(180deg)' : undefined,
            animation: flip === 'flipping' ? `card-thumb-flip ${FLIP_SECONDS}s ease-in-out both` : undefined
          }}
          onAnimationEnd={() => setFlip('done')}
        >
          <div className="absolute inset-0 overflow-hidden bg-black rounded-lg" style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}>
            <img src={preloadedImage} alt={card.name} className="w-full h-full object-contain pointer-events-none select-none" />
          </div>
          <div
            className="absolute inset-0 overflow-hidden bg-black rounded-lg"
            style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
          >
            <img src={CARD_BACK} alt="" className="w-full h-full object-cover pointer-events-none select-none" />
          </div>
        </div>
      </div>
    );
  }

  // If pre-rendered full card image is available and scrollable abilities not requested, render image directly
  if (preloadedImage && plainFace) {
    return (
      <div className="w-full aspect-[5/7] relative overflow-hidden bg-black flex items-center justify-center select-none rounded-lg">
        <img
          src={preloadedImage}
          alt={card.name}
          className="w-full h-full object-contain pointer-events-none select-none"
          style={{
            imageRendering: 'auto',
            WebkitBackfaceVisibility: 'hidden',
            transform: 'translateZ(0)'
          }}
        />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      className="w-full aspect-[5/7] relative overflow-hidden bg-black flex items-center justify-center select-none"
      style={{
        imageRendering: 'auto',
        WebkitFontSmoothing: 'antialiased',
        MozOsxFontSmoothing: 'grayscale',
        transform: 'translateZ(0)'
      }}
    >
      <div
        style={{
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          width: '750px',
          height: '1050px',
          pointerEvents: allowScrollAbilities ? 'auto' : 'none',
          backfaceVisibility: 'hidden'
        }}
        className="absolute top-0 left-0"
      >
        <CardView card={card} customArtUrl={customArtUrl} scale={1} frameMode="overlay" />
      </div>
    </div>
  );
};

