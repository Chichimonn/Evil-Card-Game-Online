import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

/** Something a unit on the board says (id: a new one for each line, so the same words said twice pop up twice). */
export interface Speech {
  id: number;
  unitId: string; // the unit's instance id
  text: string;
}

/** How long a line stays up: long enough to read it. */
export const speechMs = (text: string): number => Math.max(2800, 1200 + text.length * 55);

// The bubble itself, and its tail: a turned square over its edge, with its two outer edges drawn
export const SPEECH_BOX =
  'relative px-4 py-2 rounded-2xl bg-stone-50 border-[3px] border-stone-950 text-stone-950 text-lg font-bold w-max max-w-80 text-center leading-snug shadow-xl animate-in fade-in zoom-in-50 duration-200';
export const SPEECH_TAIL = 'absolute w-3.5 h-3.5 bg-stone-50 border-r-[3px] border-b-[3px] border-stone-950';

// The gap between the bubble's tail and the top of the figure (room for the unit's badges)
const GAP_PX = 30;
const EDGE_PX = 8;
const TAIL_ROOM_PX = 22;

/**
 * A speech bubble over a unit on the board, on `layer` (the flat element over the board its badges are drawn on). Every
 * frame it's moved to where the unit's head shows on screen (see StandeeBadgeOverlay, which does the same). It keeps clear
 * of the panels over the board (marked data-over-board) and the top of the screen: with no room over the unit's head, it
 * goes beside it. It's unseen once its unit has left the board.
 */
export const SpeechBubble: React.FC<{ layer: HTMLElement | null; speech: Speech | null }> = ({ layer, speech }) => {
  const ref = useRef<HTMLDivElement>(null);
  const tailRef = useRef<HTMLSpanElement>(null);
  const unitId = speech?.unitId;

  useEffect(() => {
    if (!layer || !unitId) return;
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const el = ref.current;
      const tail = tailRef.current;
      if (!el || !tail) return;
      const doc = layer.ownerDocument;
      const anchor = doc.querySelector(`[data-badge-anchor="${CSS.escape(unitId)}"]`)?.getBoundingClientRect();
      if (!anchor || anchor.width === 0) {
        el.style.visibility = 'hidden';
        return;
      }
      const box = layer.getBoundingClientRect();
      // (the layer's own on-screen scale: the game's zoom for this screen)
      const own = layer.offsetWidth > 0 ? box.width / layer.offsetWidth : 1;
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const headX = (anchor.left + anchor.width / 2 - box.left) / own;
      const headY = (anchor.top - box.top) / own;
      const halfHead = anchor.width / 2 / own;
      const top = ((doc.querySelector('header')?.getBoundingClientRect().bottom ?? 0) - box.top) / own + EDGE_PX;

      const beside = headY - GAP_PX - h < top;
      const y = beside ? Math.max(top, headY + halfHead * 0.4 - h / 2) : headY - GAP_PX - h;
      // The room left between the panels at that height
      let min = EDGE_PX;
      let max = layer.offsetWidth - EDGE_PX;
      doc.querySelectorAll('[data-over-board]').forEach((p) => {
        const r = p.getBoundingClientRect();
        // (an empty one shows nothing)
        if (!p.firstElementChild || r.width === 0 || r.height === 0) return;
        if ((r.bottom - box.top) / own < y || (r.top - box.top) / own > y + h) return;
        if (r.left + r.width / 2 > box.left + box.width / 2) max = Math.min(max, (r.left - box.left) / own - EDGE_PX);
        else min = Math.max(min, (r.right - box.left) / own + EDGE_PX);
      });
      let x: number;
      if (beside) {
        const right = headX + halfHead + TAIL_ROOM_PX;
        const onLeft = right + w > max;
        x = onLeft ? headX - halfHead - TAIL_ROOM_PX - w : right;
        tail.style.left = onLeft ? 'calc(100% + 1.5px)' : '-1.5px';
        tail.style.top = '50%';
        tail.style.transform = `translate(-50%, -50%) rotate(${onLeft ? -45 : 135}deg)`;
      } else {
        x = Math.max(min, Math.min(max - w, headX - w / 2));
        tail.style.left = `${Math.min(w - 20, Math.max(20, headX - x)) - 3}px`;
        tail.style.top = 'calc(100% + 1.5px)';
        tail.style.transform = 'translate(-50%, -50%) rotate(45deg)';
      }
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      el.style.visibility = 'visible';
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [layer, unitId]);

  if (!layer || !speech) return null;
  return createPortal(
    <div ref={ref} key={speech.id} data-speech className="absolute left-0 top-0 z-10 pointer-events-none select-none" style={{ visibility: 'hidden' }}>
      <div
        role="status"
        className={`${SPEECH_BOX} origin-bottom`}
      >
        {speech.text}
        <span ref={tailRef} className={SPEECH_TAIL} />
      </div>
    </div>,
    layer
  );
};
