import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CardAbility } from '../types/card';
import { BattlefieldUnit } from '../types/game';
import { isAreaAttack } from '../utils/areaAttacks';
import { playDamageSound, playMeleeSound, playShotSound } from '../utils/audio';
import { isMeleeAttackAbility } from '../utils/flowingStance';
import { getHexDistance, isStraightLineAbility } from '../utils/hexGridMath';
import { getProjectileArt } from '../utils/projectileArt';
import { isRangedAttackAbility } from '../utils/turnLimits';

/**
 * How attacks look on the board: a melee attacker bumps into its target, a ranged one sends a projectile over, and whoever
 * takes damage flashes red. It's all for show, worked out from what changed on the board, so the game never waits for it: the
 * units hit just keep their tile and the numbers they had until the hit lands, and one that was defeated stays for its flash.
 */

const FLASH_MS = 1000;
const FLASHES = 5;
// The bump: drawing back, then in, then home again
const BUMP_MS = 520;
const BUMP_HITS_AT = 0.4;
// How far from its target's tile the attacker stops, on the board (a tile away is 92)
const BUMP_GAP = 35;
// A projectile's flight, by how many tiles it crosses
const throwMs = (tiles: number) => Math.min(800, 340 + tiles * 70);
const lineMs = (tiles: number) => Math.min(520, 180 + tiles * 50);
// How high a throw goes, as a share of its length
const THROW_HEIGHT = 0.2;
const DOT_PX = 16;
const PICTURE_PX = 56;

type Board = Record<string, BattlefieldUnit>;
type Placed = { unit: BattlefieldUnit; hex: string };
export interface Attacker {
  id: string;
  ability: CardAbility;
}

const byId = (board: Board): Map<string, Placed> =>
  new Map(Object.entries(board).map(([hex, unit]) => [unit.instanceId, { unit, hex }]));

const fliesStraight = (ability: CardAbility) => isStraightLineAbility(ability) || (ability as any).pathRule === 'straight';
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const standee = (id: string) => document.querySelector<HTMLElement>(`[data-standee="${CSS.escape(id)}"]`);
const figure = (id: string) => standee(id)?.querySelector<HTMLElement>('[data-standee-body]') ?? null;

function flash(id: string) {
  const body = figure(id);
  if (!body) return;
  const red = 'url(#standee-hit)';
  const frames = calm()
    ? [{ filter: red }, { filter: red }]
    : Array.from({ length: FLASHES * 2 }, (_, i) => ({ filter: i % 2 ? 'none' : red, easing: 'step-end' })).concat({ filter: 'none', easing: 'step-end' });
  body.animate(frames, { duration: FLASH_MS });
}

function bump(id: string, by: { x: number; y: number }) {
  if (calm()) return;
  const at = (share: number) => `translate(${by.x * share}px, ${by.y * share}px)`;
  standee(id)?.animate(
    [
      { transform: at(0), easing: 'ease-out' },
      { transform: at(-0.18), offset: 0.22, easing: 'cubic-bezier(0.7, 0, 1, 0.6)' },
      { transform: at(1), offset: BUMP_HITS_AT, easing: 'ease-out' },
      { transform: at(0) }
    ],
    { duration: BUMP_MS }
  );
}

// The one hit is knocked a little the same way, and settles
function jolt(id: string, by: { x: number; y: number }) {
  if (calm()) return;
  standee(id)?.animate(
    [{ transform: 'none', easing: 'ease-out' }, { transform: `translate(${by.x * 0.2}px, ${by.y * 0.2}px)`, offset: 0.3 }, { transform: 'none' }],
    { duration: 260 }
  );
}

/** Flies from one unit to another over the board, on its flat layer (see StandeeBadges), following both as the camera moves. */
function launch(layer: HTMLElement, from: string, to: string, cardId: string, straight: boolean, duration: number) {
  const picture = getProjectileArt(cardId);
  const el = document.createElement(picture ? 'img' : 'div');
  el.setAttribute('data-projectile', cardId);
  el.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;visibility:hidden;';
  const asDot = () => {
    const dot = document.createElement('div');
    dot.style.cssText = `${el.style.cssText}width:${DOT_PX}px;height:${DOT_PX}px;border-radius:50%;background:#e11d1d;border:2px solid #000;box-sizing:border-box;`;
    return dot;
  };
  let shown: HTMLElement = el;
  if (picture) {
    (el as HTMLImageElement).src = picture;
    el.style.width = `${PICTURE_PX}px`;
    el.onerror = () => {
      const dot = asDot();
      if (shown.isConnected) shown.replaceWith(dot);
      shown = dot;
    };
  } else shown = asDot();
  layer.appendChild(shown);

  const start = performance.now();
  let ends: { a: DOMRect; b: DOMRect } | null = null;
  const tick = () => {
    const t = (performance.now() - start) / duration;
    if (t >= 1 || !layer.isConnected) {
      shown.remove();
      return;
    }
    const a = figure(from)?.getBoundingClientRect() ?? ends?.a;
    const b = figure(to)?.getBoundingClientRect() ?? ends?.b;
    if (a && b) {
      ends = { a, b };
      const box = layer.getBoundingClientRect();
      const own = layer.offsetWidth > 0 ? box.width / layer.offsetWidth : 1;
      const mid = (r: DOMRect) => ({ x: (r.left + r.width / 2 - box.left) / own, y: (r.top + r.height / 2 - box.top) / own });
      const p = mid(a);
      const q = mid(b);
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const height = straight ? 0 : Math.hypot(dx, dy) * THROW_HEIGHT;
      const x = p.x + dx * t;
      const y = p.y + dy * t - 4 * height * t * (1 - t);
      // (pointing the way it's going; going left, it's mirrored rather than turned upside down)
      const vy = dy - 4 * height * (1 - 2 * t);
      const left = dx < 0;
      const turn = Math.atan2(vy, Math.abs(dx) || 0.001) * (left ? -1 : 1);
      // (as big as the units look from here)
      const size = Math.max(0.5, (a.width + (b.width - a.width) * t) / own / 100);
      shown.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${turn}rad) scale(${left ? -size : size}, ${size})`;
      shown.style.visibility = 'visible';
    }
    requestAnimationFrame(tick);
  };
  tick();
}

/** Who was hit since the last board (taking damage, or losing armour to the attack), and who left it. */
function whatHappened(before: Map<string, Placed>, now: Map<string, Placed>, attacker: Attacker | null, leftAlive: Set<string>) {
  const hurt: string[] = [];
  // (a unit played by sacrificing others: those weren't hit)
  const arrived = new Set([...now].filter(([id, p]) => !before.has(id) && p.unit.card.type !== 'token').map(([, p]) => p.unit.owner));
  before.forEach((b, id) => {
    const n = now.get(id);
    if (n) {
      if (n.unit.damageCounters > b.unit.damageCounters) hurt.push(id);
      else if (attacker && id !== attacker.id && n.unit.armour < b.unit.armour) hurt.push(id);
    } else if (!leftAlive.has(id) && !arrived.has(b.unit.owner)) hurt.push(id);
  });
  return hurt;
}

/** Who the attack was aimed at, of the units it hit (the others are hit by what the attack set off). */
function aimedAt(attacker: Attacker, from: Placed, before: Map<string, Placed>, now: Map<string, Placed>, hurt: string[]): string[] {
  const targetsOf = (p?: Placed) => new Set(Object.values(p?.unit.usedOnTargets || {}).flat());
  const had = targetsOf(before.get(attacker.id));
  const has = targetsOf(now.get(attacker.id));
  const struck = [...has].filter((id) => !had.has(id) && before.has(id));
  const hit = hurt.filter((id) => id !== attacker.id);
  if (hit.length === 0) {
    // (nothing got through, e.g. a parry: it's still an attack)
    return struck.filter((id) => before.get(id)!.unit.owner !== from.unit.owner);
  }
  if (isAreaAttack(attacker.ability)) return hit;
  const marked = hit.filter((id) => has.has(id));
  const pool = marked.length > 0 ? marked : hit;
  const newly = pool.filter((id) => struck.includes(id));
  const near = (id: string) => getHexDistance(from.hex, before.get(id)!.hex);
  return [...(newly.length > 0 ? newly : pool)].sort((a, b) => near(a) - near(b)).slice(0, attacker.ability.isMultiStage ? undefined : 1);
}

interface BattleFxOptions {
  board: Board;
  // The unit using an ability, and the ability, while it is
  attacker: Attacker | null;
  // Off until the match is under way
  active: boolean;
  // Units that left the board without dying, since the last change
  leftAlive: { current: Set<string> };
  layer: HTMLElement | null | undefined;
  // A tile's centre on the board
  centreOf: (hex: string) => { x: number; y: number } | null;
}

export interface ShownUnit {
  unit: BattlefieldUnit;
  hex: string;
}

/** Plays the effects of each change to the board. Returns the units as they should show meanwhile, by id (the rest as they are). */
export function useBattleFx({ board, attacker, active, leftAlive, layer, centreOf }: BattleFxOptions): Record<string, ShownUnit> {
  const [shown, setShown] = useState<Record<string, ShownUnit>>({});
  const boardRef = useRef<Board>(board);
  const activeRef = useRef(active);
  const attackerRef = useRef<Attacker | null>(null);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const holds = useRef(new Map<string, number>());

  const later = useCallback((ms: number, run: () => void) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      run();
    }, ms);
    timers.current.add(timer);
  }, []);
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  // Shows a unit as it was, until the returned function is called (the latest to ask for it counts)
  const show = useCallback((id: string, as: ShownUnit) => {
    const hold = (holds.current.get(id) ?? 0) + 1;
    holds.current.set(id, hold);
    setShown((prev) => ({ ...prev, [id]: as }));
    return () => {
      if (holds.current.get(id) === hold) setShown(({ [id]: _, ...rest }) => rest);
    };
  }, []);

  useLayoutEffect(() => {
    const previous = boardRef.current;
    const wasActive = activeRef.current;
    // (an attack often ends its ability in the same change as its damage: then it was the one in use until now)
    const by = attacker ?? attackerRef.current;
    attackerRef.current = attacker;
    boardRef.current = board;
    activeRef.current = active;
    if (previous === board || !active || !wasActive) return;
    const before = byId(previous);
    const now = byId(board);
    // (another match altogether, e.g. one that was saved)
    if (![...now.keys()].some((id) => before.has(id))) return;

    const hurt = whatHappened(before, now, by, leftAlive.current);
    const from = by && (now.get(by.id) ?? before.get(by.id));
    const melee = Boolean(by && isMeleeAttackAbility(by.ability));
    const ranged = Boolean(by && !melee && isRangedAttackAbility(by.ability));
    const targets = by && from && (melee || ranged) ? aimedAt(by, from, before, now, hurt) : [];

    // What to play, once this change is drawn (so a slow draw can't put the hit ahead of the attack), and when each hit lands
    const plays: (() => void)[] = [];
    const landing = new Map<string, number>();
    let landsAt = 0;
    if (by && from && targets.length > 0) {
      if (melee) {
        const a = centreOf(from.hex);
        const b = centreOf(before.get(targets[0])!.hex);
        // (one that ended up on its target's tile has already gone all the way)
        const long = a && b ? Math.hypot(b.x - a.x, b.y - a.y) : 0;
        if (a && b && long > 0) {
          const reach = (long - BUMP_GAP) / long;
          const way = { x: (b.x - a.x) * reach, y: (b.y - a.y) * reach };
          landsAt = calm() ? 0 : BUMP_MS * BUMP_HITS_AT;
          plays.push(() => {
            bump(by.id, way);
            later(landsAt, () => {
              playMeleeSound();
              jolt(targets[0], way);
            });
          });
        }
      } else if (layer) {
        const straight = fliesStraight(by.ability);
        plays.push(playShotSound);
        targets.forEach((id) => {
          const tiles = getHexDistance(from.hex, before.get(id)!.hex);
          const ms = straight ? lineMs(tiles) : throwMs(tiles);
          landing.set(id, ms);
          landsAt = Math.max(landsAt, ms);
          plays.push(() => launch(layer, by.id, id, from.unit.card.id, straight, ms));
        });
      }
    }

    hurt.forEach((id) => {
      const was = before.get(id)!;
      const is = now.get(id);
      const at = landing.get(id) ?? landsAt;
      // (on the tile it was hit on, unless someone else is there now)
      const letGo = !is
        ? show(id, was)
        : at > 0
          ? show(id, {
              hex: board[was.hex] ? is.hex : was.hex,
              unit: { ...is.unit, card: was.unit.card, damageCounters: was.unit.damageCounters, armour: was.unit.armour }
            })
          : null;
      plays.push(() => {
        if (letGo) later(is ? at : at + FLASH_MS, letGo);
        later(at, () => {
          playDamageSound();
          // (once it's drawn where it is now)
          onceDrawn(() => flash(id));
        });
      });
    });
    if (plays.length > 0) onceDrawn(() => plays.forEach((play) => play()));
  });

  return active ? shown : NOTHING;
}
const NOTHING: Record<string, ShownUnit> = {};

// Runs once what just changed is on the page (a page in the background draws nothing, so it doesn't wait there for long)
function onceDrawn(run: () => void) {
  let done = false;
  const go = () => {
    if (!done) run();
    done = true;
  };
  requestAnimationFrame(() => requestAnimationFrame(go));
  setTimeout(go, 250);
}
