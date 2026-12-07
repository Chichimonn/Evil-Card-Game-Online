import React, { useRef, useState, useEffect, useLayoutEffect } from 'react';
import { CardItem } from '../types/card';
import { CardView } from './CardView';
import { useCardImages } from '../context/CardImageContext';

const CARD_BACK = '/assets/art/cardback.png';
// The turn: how long it takes, and how close the eye is (smaller is deeper: the near edge swings out toward you)
const FLIP_MS = 1500;
const FLIP_PERSPECTIVE = '700px';
// Cards whose faces arrive together turn one after another, this far apart, in the order they're shown (each claims its
// turn as it's laid out, which goes in page order: the gallery's order)
const FLIP_GAP_MS = 220;
let nextFlipAt = 0;
function claimFlipTime(): number {
  const at = Math.max(performance.now(), nextFlipAt);
  nextFlipAt = at + FLIP_GAP_MS;
  return at;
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

  // A card shown face down (its face not drawn yet) turns over when its face arrives, one after another in the order
  // they're shown: as each face is drawn, or in a quick run when they all come from the saved copies. Only a card in
  // view turns (one out of view just shows its face), and only once. (It turns even when the computer asks for reduced
  // motion: Windows does whenever its animation effects are off, as on many older computers.)
  const plainFace = !allowScrollAbilities && !customArtUrl;
  const [startedFaceDown] = useState(() => !preloadedImage);
  const [flip, setFlip] = useState<'waiting' | 'flipping' | 'done'>(() => (preloadedImage ? 'done' : 'waiting'));
  const flipRef = useRef<HTMLDivElement>(null);
  const turnerRef = useRef<HTMLDivElement>(null);
  const faceImgRef = useRef<HTMLImageElement>(null);
  const flipping = plainFace && startedFaceDown && Boolean(preloadedImage) && flip !== 'done';
  // Face down until its face picture is decoded (else it turns over to a blank face and the picture pops in at the end),
  // then it turns
  useLayoutEffect(() => {
    if (!flipping || flip !== 'waiting') return;
    if (!isInView(flipRef.current)) {
      setFlip('done');
      return;
    }
    const turnAt = claimFlipTime();
    let cancelled = false;
    let frame = 0;
    let wait: ReturnType<typeof setTimeout> | undefined;
    let turn: Animation | null = null;
    const img = faceImgRef.current;
    const decoded = img && typeof img.decode === 'function' ? img.decode() : Promise.resolve();
    decoded
      .catch(() => undefined)
      .then(() => new Promise<void>((resolve) => (wait = setTimeout(resolve, Math.max(0, turnAt - performance.now())))))
      .then(() => {
        if (cancelled) return;
        // Started on a frame the browser actually draws (two frames on, so the face-down card has been shown): a turn
        // timed from earlier could be over before the busy page draws its first frame, leaving only a pop
        frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(() => {
            const el = turnerRef.current;
            if (cancelled || !el || typeof el.animate !== 'function') {
              if (!cancelled) setFlip('done');
              return;
            }
            setFlip('flipping');
            turn = el.animate(
              [
                { transform: 'rotateY(180deg)' },
                { transform: 'rotateY(0deg)' }
              ],
              { duration: FLIP_MS, easing: 'cubic-bezier(0.45, 0, 0.25, 1)', fill: 'forwards' }
            );
            turn.finished.then(
              () => !cancelled && setFlip('done'),
              () => undefined
            );
          });
        });
      });
    return () => {
      cancelled = true;
      clearTimeout(wait);
      cancelAnimationFrame(frame);
      turn?.cancel();
    };
  }, [flipping, flip === 'done']);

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

  // Its face just arrived: the card turns over, from its back to its face (data-flipping: a gallery slot drops its dark
  // frame meanwhile, so the card turns in front of the page's background)
  if (flipping) {
    return (
      <div ref={flipRef} data-flipping className="w-full aspect-[5/7] relative select-none" style={{ perspective: FLIP_PERSPECTIVE }}>
        <div
          ref={turnerRef}
          className="absolute inset-0"
          style={{
            transformStyle: 'preserve-3d',
            // Face down until the turn (which then sets the transform itself)
            transform: 'rotateY(180deg)',
            // (its own layer, ready before the turn, so the browser runs the turn by itself while the page is busy
            // drawing the next face)
            willChange: 'transform'
          }}
        >
          <div className="absolute inset-0 overflow-hidden bg-black rounded-lg" style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}>
            <img ref={faceImgRef} src={preloadedImage} alt={card.name} className="w-full h-full object-contain pointer-events-none select-none" />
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

