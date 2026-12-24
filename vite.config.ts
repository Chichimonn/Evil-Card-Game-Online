import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';
import {haloArtPixels, type ArtFrame} from './src/utils/artHaloPixels';

const ART_DIR = path.resolve(import.meta.dirname, 'public/assets/art');
// The pictures ranged attacks throw, named after their card (see src/utils/projectileArt)
const PROJECTILE_DIR = path.resolve(import.meta.dirname, 'public/assets/projectiles');
const SRC_DIR = path.resolve(import.meta.dirname, 'src');
// The card art with its white halo, made ahead of time (see prepareHaloedArt). Outside ART_DIR, so writing it doesn't
// restart the dev server or change the art's stamps; not kept in git (each build makes it again).
const HALOED_DIR = path.resolve(import.meta.dirname, 'public/assets/art-haloed');

/**
 * Whether file is inside dir. By path.relative, not by comparing the text: on Windows the watcher may name the same
 * folder with a different drive letter case or slashes (c:/users/... vs C:\Users\...), which a text comparison misses.
 */
const isInside = (file: string, dir: string): boolean => {
  const rel = path.relative(dir, path.resolve(file));
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
};

/**
 * A fingerprint of the card art and set backgrounds (every file under public/assets/art: its path, size and time
 * modified). Saved card images are drawn again when it changes, so new or replaced art shows up. It is kept apart from
 * the build fingerprint below, so adding art never makes two players' versions mismatch.
 */
function computeArtId(): string {
  const hash = crypto.createHash('sha256');
  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, {withFileTypes: true}).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else {
        const stat = fs.statSync(full);
        hash.update(`${path.relative(ART_DIR, full).split(path.sep).join('/')}|${stat.size}|${stat.mtimeMs}\n`);
      }
    }
  };
  walk(ART_DIR);
  return hash.digest('hex').slice(0, 12);
}

/** Each projectile picture's stamp (its size and time modified), by its card's id. */
function computeProjectileArt(): Record<string, string> {
  if (!fs.existsSync(PROJECTILE_DIR)) return {};
  return Object.fromEntries(
    fs.readdirSync(PROJECTILE_DIR).filter((f) => f.endsWith('.png')).map((f) => {
      const stat = fs.statSync(path.join(PROJECTILE_DIR, f));
      return [f.slice(0, -4), `${stat.size}-${Math.round(stat.mtimeMs)}`];
    })
  );
}

/**
 * Each art file's stamp (its size and time modified), by its path under public/assets/art, e.g. "skeleton_fighter.png".
 * A saved card face is drawn again when the stamp of its art or set background changes (see src/context/CardImageContext).
 */
function computeArtStamps(): Record<string, string> {
  const stamps: Record<string, string> = {};
  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else {
        const stat = fs.statSync(full);
        stamps[path.relative(ART_DIR, full).split(path.sep).join('/')] = `${stat.size}-${Math.round(stat.mtimeMs)}`;
      }
    }
  };
  walk(ART_DIR);
  return stamps;
}

/**
 * A fingerprint of the code and styles that draw a card face: CardView and every file it imports (followed through their
 * own imports), the stylesheet and the card fonts. Saved card faces are drawn again when it changes; a change anywhere
 * else in the game leaves them alone.
 */
function computeFaceCodeId(): string {
  const srcDir = path.resolve(import.meta.dirname, 'src');
  const seen = new Set<string>();
  const queue = [path.join(srcDir, 'components/CardView.tsx')];
  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    const text = fs.readFileSync(file, 'utf8');
    for (const m of text.matchAll(/(?:import|export)[^;]*?from\s+['"](\.[^'"]+)['"]/g)) {
      const base = path.resolve(path.dirname(file), m[1]);
      const found = ['.ts', '.tsx', '/index.ts', ''].map((ext) => base + ext).find((f) => fs.existsSync(f) && fs.statSync(f).isFile());
      if (found) queue.push(found);
    }
  }
  seen.add(path.join(srcDir, 'index.css'));
  const fontDir = path.resolve(import.meta.dirname, 'public/assets/fonts');
  const hash = crypto.createHash('sha256');
  [...seen]
    .map((f) => path.relative(srcDir, f).split(path.sep).join('/'))
    .sort()
    .forEach((rel) => {
      hash.update(rel);
      hash.update(fs.readFileSync(path.join(srcDir, rel), 'utf8').replace(/\r\n/g, '\n'));
    });
  if (fs.existsSync(fontDir)) {
    fs.readdirSync(fontDir)
      .sort()
      .forEach((f) => hash.update(`${f}|${fs.statSync(path.join(fontDir, f)).size}`));
  }
  return hash.digest('hex').slice(0, 12);
}

/**
 * While the dev server runs, adding, replacing or removing art, or editing the code or styles that draw a card face,
 * restarts it, so the fingerprints are worked out again and the changed faces are drawn again on the next refresh
 * (otherwise the browser keeps showing the faces it saved before the edit).
 */
function restartOnArtChange(): Plugin {
  return {
    name: 'restart-on-art-change',
    configureServer(server) {
      server.watcher.add([ART_DIR, PROJECTILE_DIR]);
      let timer: NodeJS.Timeout | null = null;
      let faceCodeId = computeFaceCodeId();
      const isFaceCodeChange = (file: string) => {
        if (!/\.(tsx?|css)$/.test(file) || !isInside(file, SRC_DIR)) return false;
        const id = computeFaceCodeId();
        if (id === faceCodeId) return false;
        faceCodeId = id;
        return true;
      };
      const onChange = (file: string) => {
        if (!isInside(file, ART_DIR) && !isInside(file, PROJECTILE_DIR) && !isFaceCodeChange(file)) return;
        // (a copy of several files at once restarts once)
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => server.restart(), 500);
      };
      server.watcher.on('add', onChange);
      server.watcher.on('change', onChange);
      server.watcher.on('unlink', onChange);
    }
  };
}

/**
 * A fingerprint of the game's code and card data (everything under src/), made when the app is built or the dev
 * server starts. Two copies of the game with any difference in their rules get different fingerprints, so online
 * players can tell they aren't running the same game (see src/version.ts). Line endings are normalised so the same
 * files give the same fingerprint on every operating system.
 */
function computeBuildId(): string {
  const srcDir = path.resolve(import.meta.dirname, 'src');
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx|js|jsx|json|css)$/.test(entry.name)) files.push(full);
    }
  };
  walk(srcDir);
  const hash = crypto.createHash('sha256');
  files
    .map((f) => path.relative(srcDir, f).split(path.sep).join('/'))
    .sort()
    .forEach((rel) => {
      hash.update(rel);
      hash.update(fs.readFileSync(path.join(srcDir, rel), 'utf8').replace(/\r\n/g, '\n'));
    });
  return hash.digest('hex').slice(0, 12);
}

/**
 * Prepares every card art file (the .png files in public/assets/art and its story-mode folder, not the battlefield background or story maps) with its white halo
 * (see src/utils/artHaloPixels.ts), as lossless WebP in public/assets/art-haloed: one picture, for card faces and
 * standees both. The first load then only downloads them, instead of working out each halo pixel by pixel in the page.
 * A manifest records each source file's content hash and where the art is in its picture, so only new or changed art is made again.
 * Returns each prepared file's URL and that, by its art path, for the page (see src/utils/artHalo.ts); art left
 * out (no sharp here, or it failed) is cleaned up in the page as before.
 */
type PreparedArt = {hash: string; frame: ArtFrame};
const HALO_FORMAT = 'one'; // (changed when the pictures are made differently, so they're all made again)
async function prepareHaloedArt(): Promise<Record<string, {src: string; frame: ArtFrame}>> {
  const out: Record<string, {src: string; frame: ArtFrame}> = {};
  let sharp: any = null;
  try {
    sharp = (await import('sharp')).default;
  } catch {
    console.warn('[art] sharp is not installed: card art is cleaned up in the page instead');
  }
  fs.mkdirSync(HALOED_DIR, {recursive: true});
  const manifestPath = path.join(HALOED_DIR, 'manifest.json');
  let manifest: Record<string, PreparedArt> = {};
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  } catch {
    // (none yet)
  }
  const next: Record<string, PreparedArt> = {};
  const sources = fs.existsSync(ART_DIR)
    ? fs.readdirSync(ART_DIR).filter((f) => /\.png$/i.test(f) && !['background.png', 'cardback.png'].includes(f.toLowerCase()))
    : [];
  // (story mode's own cards, named by their path: story-mode/<file>.png)
  const storyDir = path.join(ART_DIR, 'story-mode');
  if (fs.existsSync(storyDir)) {
    sources.push(...fs.readdirSync(storyDir).filter((f) => /\.png$/i.test(f) && !/map\.png$/i.test(f)).map((f) => `story-mode/${f}`));
  }
  let made = 0;
  const startedAt = Date.now();
  for (const file of sources) {
    const base = file.replace(/\.png$/i, '').replace('/', '__');
    const name = `${base}.webp`;
    let hash: string;
    try {
      hash = crypto.createHash('sha1').update(fs.readFileSync(path.join(ART_DIR, file))).digest('hex').slice(0, 12) + `-${HALO_FORMAT}`;
    } catch {
      continue; // (being written, e.g. by a paint program: next start)
    }
    let prepared = manifest[file];
    if (prepared?.hash !== hash || !prepared.frame || !fs.existsSync(path.join(HALOED_DIR, name))) {
      if (!sharp) continue;
      try {
        const {data, info} = await sharp(path.join(ART_DIR, file)).ensureAlpha().raw().toBuffer({resolveWithObject: true});
        const src = new Uint8Array(data.buffer, data.byteOffset, data.length);
        const img = haloArtPixels(src, info.width, info.height);
        await sharp(Buffer.from(img.data.buffer, img.data.byteOffset, img.data.length), {raw: {width: img.frame.width, height: img.frame.height, channels: 4}})
          .webp({lossless: true, effort: 4})
          .toFile(path.join(HALOED_DIR, name));
        prepared = {hash, frame: img.frame};
        made++;
      } catch (err) {
        console.warn(`[art] could not prepare ${file}:`, err);
        continue;
      }
    }
    next[file] = prepared;
    out[file] = {src: `/assets/art-haloed/${name}?v=${hash}`, frame: prepared.frame};
  }
  // Prepared copies of art that's gone (or made the way they used to be)
  for (const f of fs.readdirSync(HALOED_DIR)) {
    if (f === 'manifest.json') continue;
    const source = f.replace(/\.webp$/, '').replace('__', '/') + '.png';
    if (!next[sources.find((s) => s.toLowerCase() === source.toLowerCase()) || '']) fs.rmSync(path.join(HALOED_DIR, f), {force: true});
  }
  fs.writeFileSync(manifestPath, JSON.stringify(next, null, 1));
  if (made > 0) console.log(`[art] prepared ${made} art file(s) in ${((Date.now() - startedAt) / 1000).toFixed(1)}s`);
  return out;
}

export default defineConfig(async () => {
  const haloedArt = await prepareHaloedArt();
  return {
    plugins: [react(), tailwindcss(), restartOnArtChange()],
    define: {
      __BUILD_ID__: JSON.stringify(computeBuildId()),
      __ART_ID__: JSON.stringify(computeArtId()),
      __ART_STAMPS__: JSON.stringify(computeArtStamps()),
      __FACE_CODE_ID__: JSON.stringify(computeFaceCodeId()),
      __PROJECTILE_ART__: JSON.stringify(computeProjectileArt()),
      __HALOED_ART__: JSON.stringify(haloedArt),
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
  };
});
