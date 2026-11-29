/**
 * Card art cleanup on raw pixels (RGBA, 4 bytes a pixel), with nothing from the browser, so the same code runs in the
 * page (see artHalo.ts) and when the game is built or the dev server starts (see vite.config.ts, which prepares every
 * art file ahead of time so the first load doesn't have to).
 *
 * A white halo is drawn around the figure, so every background pixel within the halo radius of it becomes solid white.
 * This hides white fringes the background-removal tool left around a figure. Opaque pixels are never changed.
 */
// The halo is this fraction of the image's width thick (so it looks the same on large and small art), and at least the minimum
const HALO_WIDTH_FRACTION = 0.008;
const MIN_HALO_RADIUS = 3;
// Pixels above this alpha count as part of the figure
const OPAQUE_ALPHA = 128;

// Pixels above this alpha are not blank (for finding where the figure's feet are)
const VISIBLE_ALPHA = 32;

export const haloRadius = (artWidth: number) => Math.max(MIN_HALO_RADIUS, Math.round(artWidth * HALO_WIDTH_FRACTION));

/**
 * Paints solid white every non-opaque pixel within the radius of an opaque one: a round outline around the figure.
 * Per row, the horizontal distance to the nearest opaque pixel; then per column, the nearest of those by straight-line
 * distance. Only pixels within a square of the radius around the figure are checked.
 */
export function addWhiteHalo(data: Uint8ClampedArray | Uint8Array, width: number, height: number, radius = haloRadius(width)) {
  const r = radius;
  const far = r + 1;
  const opaque = new Uint8Array(width * height);
  for (let i = 0; i < width * height; i++) {
    opaque[i] = data[i * 4 + 3] > OPAQUE_ALPHA ? 1 : 0;
  }

  // Row pass: horizontal distance to the nearest opaque pixel (capped just past the radius)
  const rowDist = new Uint16Array(width * height).fill(far);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    let last = -Infinity;
    for (let x = 0; x < width; x++) {
      if (opaque[row + x]) last = x;
      rowDist[row + x] = Math.min(far, x - last);
    }
    last = Infinity;
    for (let x = width - 1; x >= 0; x--) {
      if (opaque[row + x]) last = x;
      rowDist[row + x] = Math.min(rowDist[row + x], far, last - x);
    }
  }

  // Column pass, on background pixels within the square of the figure only
  const rSq = r * r;
  const near = new Uint8Array(height);
  for (let x = 0; x < width; x++) {
    near.fill(0);
    let last = -Infinity;
    for (let y = 0; y < height; y++) {
      if (rowDist[y * width + x] <= r) last = y;
      if (y - last <= r) near[y] = 1;
    }
    last = Infinity;
    for (let y = height - 1; y >= 0; y--) {
      if (rowDist[y * width + x] <= r) last = y;
      if (last - y <= r) near[y] = 1;
    }
    for (let y = 0; y < height; y++) {
      if (!near[y] || opaque[y * width + x]) continue;
      let inHalo = false;
      for (let dy = -r; dy <= r && !inHalo; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        const dx = rowDist[ny * width + x];
        if (dx <= r && dx * dx + dy * dy <= rSq) inHalo = true;
      }
      if (!inHalo) continue;
      const p = (y * width + x) * 4;
      data[p] = 255;
      data[p + 1] = 255;
      data[p + 2] = 255;
      data[p + 3] = 255;
    }
  }
}

/** Rows of blank pixels below the lowest non-blank one. */
function blankRowsAtBottom(data: Uint8ClampedArray | Uint8Array, width: number, height: number): number {
  for (let y = height - 1; y >= 0; y--) {
    const row = y * width * 4;
    for (let x = 0; x < width; x++) {
      if (data[row + x * 4 + 3] > VISIBLE_ALPHA) return height - 1 - y;
    }
  }
  return 0;
}

/**
 * The art with its white halo, as new pixels. alignBottom (for standees): the image gets a margin of the halo's width on
 * every side, so the halo around a figure that reaches the edge of its art is drawn in full (spilling past the art's
 * edge), and the figure is moved down so its lowest non-blank pixel is on the bottom edge of the image; a standee drawn
 * bottom-aligned then stands on its platform.
 */
export function haloArtPixels(
  src: Uint8ClampedArray | Uint8Array,
  srcWidth: number,
  srcHeight: number,
  alignBottom = false
): { data: Uint8ClampedArray<ArrayBuffer>; width: number; height: number } {
  const radius = haloRadius(srcWidth);
  const margin = alignBottom ? radius + 1 : 0;
  const width = srcWidth + margin * 2;
  const height = srcHeight + margin * 2;
  const work = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < srcHeight; y++) {
    work.set(src.subarray(y * srcWidth * 4, (y + 1) * srcWidth * 4), ((y + margin) * width + margin) * 4);
  }
  addWhiteHalo(work, width, height, radius);
  const shift = alignBottom ? blankRowsAtBottom(work, width, height) : 0;
  if (shift === 0) return { data: work, width, height };
  // (moved down: the rows that fall off the bottom are blank)
  const out = new Uint8ClampedArray(width * height * 4);
  out.set(work.subarray(0, (height - shift) * width * 4), shift * width * 4);
  return { data: out, width, height };
}
