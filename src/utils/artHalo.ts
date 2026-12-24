import { useEffect, useState } from 'react';

/**
 * Card art cleanup: a white halo is drawn around the figure (see artHaloPixels.ts). Every art file is prepared ahead of
 * time when the game is built or the dev server starts (see vite.config.ts), so the first load only downloads it; art
 * without a prepared copy (e.g. not processed yet) is cleaned up here in the page, the same way.
 */
import { haloArtPixels, type ArtFrame } from './artHaloPixels';

// A picture ready to draw. (No frame: the art as it is, when it couldn't be cleaned up)
export interface HaloedPicture {
  src: string;
  frame?: ArtFrame;
}

// Prepared copies, by the art file's path under public/assets/art
declare const __HALOED_ART__: Record<string, HaloedPicture>;
const PREPARED: Record<string, HaloedPicture> = typeof __HALOED_ART__ === 'object' && __HALOED_ART__ ? __HALOED_ART__ : {};

// One processed copy per art path, shared by cards and standees
const processedArt = new Map<string, Promise<HaloedPicture | null>>();

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });
}

/** The art with its white halo: its prepared copy, or else cleaned up here in the page. */
async function processArt(src: string): Promise<HaloedPicture | null> {
  // Prepared ahead of time: just loaded
  const prepared = PREPARED[src.replace(/^\/assets\/art\//, '')];
  if (prepared) {
    try {
      await loadImage(prepared.src);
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
    if (!readCtx) return { src };
    readCtx.drawImage(img, 0, 0);
    const pixels = readCtx.getImageData(0, 0, read.width, read.height);
    const { data, frame } = haloArtPixels(pixels.data, read.width, read.height);
    const canvas = document.createElement('canvas');
    canvas.width = frame.width;
    canvas.height = frame.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { src };
    ctx.putImageData(new ImageData(data, frame.width, frame.height), 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    return blob ? { src: URL.createObjectURL(blob), frame } : { src };
  } catch {
    return null;
  }
}

/** The cleaned art for the first of these paths that loads, or null if none does. */
export function getProcessedArt(paths: string[]): Promise<HaloedPicture | null> {
  const key = paths.join('|');
  let pending = processedArt.get(key);
  if (!pending) {
    pending = (async () => {
      for (const path of Array.from(new Set(paths))) {
        const result = await processArt(path);
        if (result) return result;
      }
      return null;
    })();
    processedArt.set(key, pending);
  }
  return pending;
}

export type ProcessedArt = { status: 'pending' } | ({ status: 'ready' } & HaloedPicture) | { status: 'error' };

/**
 * Cleaned art for a card, trying each path in order (e.g. its own art file, then its declared art). Drawn with
 * CardFaceArt or StandeeArt (see components/HaloedArt).
 */
export function useProcessedArt(paths: string[]): ProcessedArt {
  const key = paths.join('|');
  const [state, setState] = useState<{ key: string; art: ProcessedArt }>({ key, art: { status: 'pending' } });

  useEffect(() => {
    let cancelled = false;
    getProcessedArt(key.split('|')).then((picture) => {
      if (cancelled) return;
      setState({ key, art: picture ? { status: 'ready', ...picture } : { status: 'error' } });
    });
    return () => {
      cancelled = true;
    };
  }, [key]);

  return state.key === key ? state.art : { status: 'pending' };
}
