import { useEffect, useState } from 'react';

/**
 * Card art cleanup: a white halo is drawn around the figure (see artHaloPixels.ts). Every art file is prepared ahead of
 * time when the game is built or the dev server starts (see vite.config.ts), so the first load only downloads it; art
 * without a prepared copy (e.g. not processed yet) is cleaned up here in the page, the same way.
 */
import { haloArtPixels } from './artHaloPixels';

// Prepared copies, by the art file's path under public/assets/art ("standee:" first for the bottom-aligned copy)
declare const __HALOED_ART__: Record<string, string>;
const PREPARED: Record<string, string> = typeof __HALOED_ART__ === 'object' && __HALOED_ART__ ? __HALOED_ART__ : {};

// One processed copy per art path (and per bottom alignment), shared by cards and standees
const processedArt = new Map<string, Promise<string | null>>();

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });
}

/** The art with its white halo, cleaned up here in the page (alignBottom: the standee copy, see haloArtPixels). */
async function processArt(src: string, alignBottom = false): Promise<string | null> {
  // Prepared ahead of time: just loaded
  const prepared = PREPARED[`${alignBottom ? 'standee:' : ''}${src.replace(/^\/assets\/art\//, '')}`];
  if (prepared) {
    try {
      await loadImage(prepared);
      return prepared;
    } catch {
      // (cleaned up here instead)
    }
  }
  try {
    const img = await loadImage(src);
    const read = document.createElement('canvas');
    read.width = img.naturalWidth;
    read.height = img.naturalHeight;
    const readCtx = read.getContext('2d', { willReadFrequently: true });
    if (!readCtx) return src;
    readCtx.drawImage(img, 0, 0);
    const pixels = readCtx.getImageData(0, 0, read.width, read.height);
    const out = haloArtPixels(pixels.data, read.width, read.height, alignBottom);
    const canvas = document.createElement('canvas');
    canvas.width = out.width;
    canvas.height = out.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return src;
    ctx.putImageData(new ImageData(out.data, out.width, out.height), 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    return blob ? URL.createObjectURL(blob) : src;
  } catch {
    return null;
  }
}

/** The cleaned art for the first of these paths that loads, or null if none does. */
export function getProcessedArt(paths: string[], alignBottom = false): Promise<string | null> {
  const key = `${alignBottom ? 'bottom:' : ''}${paths.join('|')}`;
  let pending = processedArt.get(key);
  if (!pending) {
    pending = (async () => {
      for (const path of Array.from(new Set(paths))) {
        const result = await processArt(path, alignBottom);
        if (result) return result;
      }
      return null;
    })();
    processedArt.set(key, pending);
  }
  return pending;
}

export type ProcessedArt = { status: 'pending' } | { status: 'ready'; src: string } | { status: 'error' };

/**
 * Cleaned art for a card, trying each path in order (e.g. its own art file, then its declared art). alignBottom: the
 * standee version, with the figure's feet on the bottom edge (see processArt).
 */
export function useProcessedArt(paths: string[], alignBottom = false): ProcessedArt {
  const key = paths.join('|');
  const [state, setState] = useState<{ key: string; art: ProcessedArt }>({ key, art: { status: 'pending' } });

  useEffect(() => {
    let cancelled = false;
    getProcessedArt(key.split('|'), alignBottom).then((src) => {
      if (cancelled) return;
      setState({ key, art: src ? { status: 'ready', src } : { status: 'error' } });
    });
    return () => {
      cancelled = true;
    };
  }, [key, alignBottom]);

  return state.key === key ? state.art : { status: 'pending' };
}
