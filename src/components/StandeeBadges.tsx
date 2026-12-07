import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { CardItem } from '../types/card';
import { StatIcon } from './StatIcon';

/**
 * A unit's HP, armour and status badges. They're drawn on a flat layer over the board (StandeeBadgeOverlay below), not
 * on the standee itself: the board is tilted back and shrunk to fit, and anything drawn on it gets drawn small and then
 * smeared, while the flat layer draws them sharp at whatever size they end up.
 */
export interface StandeeBadgesProps {
  card: CardItem;
  damageCounters: number;
  armour: number;
  currentAp: number;
  isActiveTurnUnit?: boolean;
  // The pointer is over the unit: its HP shows out of its printed HP (fullHp), for a quick read of how hurt it is
  isHovered?: boolean;
  fullHp?: number;
  // Cards attached to it (e.g. fairies): their names, and whether each one's bonus applies now
  attachedCards?: { name: string; passiveName?: string; active: boolean }[];
  hasReflect?: boolean;
  hasFlawlessParry?: boolean;
  bonusRange?: number;
  hasMoveTax?: boolean;
  // Must spend 1 more AP to move for the rest of this turn (e.g. after a melee attack on Icy Plate)
  hasMoveTaxRestOfTurn?: boolean;
  hasNoxiousBurst?: boolean;
  // Its first action next turn costs 1 more AP (e.g. Glacial Bolt, Terrifying Roar)
  hasActionTax?: boolean;
  hasOverloadLock?: boolean;
  hasCannotPromoteOrFuse?: boolean;
  hasCannotMove?: boolean;
  hasSelfCannotMove?: boolean;
  hasPassivesRemoved?: boolean;
  hasReactImmunity?: boolean;
  isUntargetable?: boolean;
  sharesArmour?: boolean; // e.g. Battered Shield: surrounding friendly units may use its armour
  readiedAbilityName?: string; // e.g. Ready Spell: the ability it may interrupt with
  hasDeathMark?: boolean;
  leaderBonusHp?: number;
}

export const StandeeBadges: React.FC<StandeeBadgesProps> = ({
  card,
  damageCounters,
  armour,
  currentAp,
  isActiveTurnUnit = false,
  isHovered = false,
  fullHp,
  attachedCards = [],
  hasReflect = false,
  hasFlawlessParry = false,
  bonusRange = 0,
  hasMoveTax = false,
  hasMoveTaxRestOfTurn = false,
  hasNoxiousBurst = false,
  hasActionTax = false,
  hasOverloadLock = false,
  hasCannotPromoteOrFuse = false,
  hasCannotMove = false,
  hasSelfCannotMove = false,
  hasPassivesRemoved = false,
  hasReactImmunity = false,
  isUntargetable = false,
  sharesArmour = false,
  readiedAbilityName,
  hasDeathMark = false,
  leaderBonusHp = 0
}) => (
  <>
      {/* HP left (its icon with the number on it). Its HP already counts any bonus it has right now (e.g. Leader of the
          Bunch, kept up to date as friendly units come and go: see utils/leaderOfTheBunch), so it needs no badge. */}
      <StatIcon
        kind="hp"
        value={Math.max(0, card.hp - damageCounters)}
        outOf={isHovered ? fullHp ?? card.hp : undefined}
        title={
          leaderBonusHp > 0
            ? `HP: ${card.hp - damageCounters} / ${card.hp} (including +${leaderBonusHp} from Leader of the Bunch)`
            : `HP: ${card.hp - damageCounters} / ${card.hp}`
        }
      />

      {/* Armour (if armoured: its icon with the number on it) */}
      {armour > 0 && <StatIcon kind="armour" value={armour} title={`Armour: ${armour}`} />}

      {/* Reflect / Flawless Parry Stance Badge */}
      {hasFlawlessParry ? (
        <div
          className="px-1.5 py-0.5 rounded-md bg-amber-950/95 border-2 border-amber-400 text-amber-200 text-xs font-mono font-black shadow-lg flex items-center gap-0.5 animate-pulse"
          title="Flawless Parry: Prevents up to 4 damage from the next attack. If attacker is within Range 1, reflects the attack back!"
        >
          ⚔️Parry (4+R1)
        </div>
      ) : hasReflect ? (
        <div
          className="px-1.5 py-0.5 rounded-md bg-cyan-950/95 border-2 border-cyan-400 text-cyan-200 text-xs font-mono font-black shadow-lg flex items-center gap-0.5 animate-pulse"
          title="Reflect Active: Reflects incoming attacks back at the attacker!"
        >
          🪞Reflect
        </div>
      ) : null}

      {/* Attached Cards Badge (e.g. fairies): bright while a bonus applies, dim while none does */}
      {attachedCards.length > 0 && (
        <div
          className={`px-1.5 py-0.5 rounded-md border-2 text-xs font-mono font-black shadow-lg ${
            attachedCards.some((a) => a.active)
              ? 'bg-emerald-950/90 border-emerald-400 text-emerald-200'
              : 'bg-stone-900/90 border-stone-500 text-stone-400'
          }`}
          title={`Attached: ${attachedCards
            .map((a) => `${a.name}${a.passiveName ? ` (${a.passiveName})` : ''}: ${a.active ? 'active' : 'no bonus right now'}`)
            .join(', ')}`}
        >
          🧚{attachedCards.length}
        </div>
      )}

      {/* Broaden Search / Bonus Range Badge */}
      {bonusRange > 0 && (
        <div
          className="px-1.5 py-0.5 rounded-md bg-teal-950/95 border-2 border-teal-400 text-teal-200 text-xs font-mono font-black shadow-lg flex items-center gap-0.5 animate-pulse"
          title={`Broaden Search: +${bonusRange} Range to abilities this turn!`}
        >
          🔭+{bonusRange}R
        </div>
      )}

      {/* Cold Feet / Gravity Move Tax Badge */}
      {hasMoveTax && (
        <div
          className="px-1.5 py-0.5 rounded-md bg-cyan-950/95 border-2 border-cyan-400 text-cyan-200 text-xs font-mono font-black shadow-lg flex items-center gap-0.5 animate-pulse"
          title="Cold Feet / Gravity: First move costs an additional 1 AP this turn"
        >
          ❄️Cold Feet
        </div>
      )}

      {/* Moving costs 1 more AP for the rest of this turn (e.g. Icy Plate) Badge */}
      {hasMoveTaxRestOfTurn && (
        <div
          className="px-1.5 py-0.5 rounded-md bg-cyan-950/95 border-2 border-cyan-400 text-cyan-200 text-xs font-mono font-black shadow-lg flex items-center gap-0.5 animate-pulse"
          title="Each move costs 1 more AP for the rest of this turn"
        >
          ❄️Move +1AP
        </div>
      )}

      {/* AP tax: starts its next turn with less AP (Noxious Burst; a first-action tax such as Glacial Bolt's or
          Terrifying Roar's, which comes to the same thing) Badge */}
      {(hasNoxiousBurst || hasActionTax) && (
        <div
          className="px-1.5 py-0.5 rounded-md bg-purple-950/95 border-2 border-purple-400 text-purple-200 text-xs font-mono font-black shadow-lg flex items-center gap-0.5 animate-pulse"
          title={[
            hasNoxiousBurst && 'Noxious Burst: starts its next turn with 1 less AP',
            hasActionTax && 'Its first action next turn costs 1 more AP (the same as starting with 1 less)'
          ]
            .filter(Boolean)
            .join(' / ')}
        >
          {hasNoxiousBurst ? '☠️' : '❄️'}-{(hasNoxiousBurst ? 1 : 0) + (hasActionTax ? 1 : 0)}AP
        </div>
      )}

      {/* Overload Gemstone Lock Badge */}
      {hasOverloadLock && (
        <div
          className="px-1.5 py-0.5 rounded-md bg-stone-900/95 border-2 border-amber-500 text-amber-300 text-xs font-mono font-black shadow-lg flex items-center gap-0.5"
          title="Overload Gemstone: Locked during this turn"
        >
          🔒Overload
        </div>
      )}

      {/* Cannot Promote or Fuse (Ice Lance) Badge */}
      {hasCannotPromoteOrFuse && (
        <div
          className="px-1.5 py-0.5 rounded-md bg-cyan-950/95 border-2 border-cyan-400 text-cyan-200 text-xs font-mono font-black shadow-lg flex items-center gap-0.5 animate-pulse"
          title="Ice Lance: Cannot be promoted or fused during this turn"
        >
          🧊Frostbound
        </div>
      )}

      {/* Cannot Move (Pincer Clamp) Badge */}
      {hasCannotMove && (
        <div
          className="px-1.5 py-0.5 rounded-md bg-amber-950/95 border-2 border-amber-500 text-amber-200 text-xs font-mono font-black shadow-lg flex items-center gap-0.5 animate-pulse"
          title="Pincer Clamp: Cannot move during this turn"
        >
          🦀Clamped
        </div>
      )}

      {/* Self Cannot Move (e.g. Human Cannonball) Badge */}
      {hasSelfCannotMove && (
        <div
          className="px-1.5 py-0.5 rounded-md bg-amber-950/95 border-2 border-amber-500 text-amber-200 text-xs font-mono font-black shadow-lg flex items-center gap-0.5 animate-pulse"
          title="Can't move until the end of the opponent's next turn"
        >
          ⛓️Can't move
        </div>
      )}

      {/* No passives (e.g. Silencing Strike) Badge */}
      {hasPassivesRemoved && (
        <div
          className="px-1.5 py-0.5 rounded-md bg-slate-950/95 border-2 border-slate-400 text-slate-200 text-xs font-mono font-black shadow-lg flex items-center gap-0.5 animate-pulse"
          title="Silenced: has no passives until the end of its owner's next turn"
        >
          🔇Silenced
        </div>
      )}

      {/* Can't be targeted by react effects (e.g. Runic Vanish) Badge */}
      {hasReactImmunity && (
        <div
          className="px-1.5 py-0.5 rounded-md bg-violet-950/95 border-2 border-violet-400 text-violet-200 text-xs font-mono font-black shadow-lg flex items-center gap-0.5 animate-pulse"
          title="Cannot be targeted by enemy react effects until the end of the opponent's next turn"
        >
          ✴️Untouchable
        </div>
      )}

      {/* Can't be targeted at all (e.g. Vanish) Badge */}
      {isUntargetable && (
        <div
          className="px-1.5 py-0.5 rounded-md bg-slate-900/95 border-2 border-slate-300 text-slate-100 text-xs font-mono font-black shadow-lg flex items-center gap-0.5 animate-pulse"
          title="Cannot be targeted until the end of the opponent's next turn"
        >
          👻Vanished
        </div>
      )}

      {/* Shares its armour with surrounding friendly units (e.g. Battered Shield) Badge */}
      {sharesArmour && (
        <div
          className="px-1.5 py-0.5 rounded-md bg-sky-950/95 border-2 border-sky-400 text-sky-100 text-xs font-mono font-black shadow-lg flex items-center gap-0.5"
          title="Surrounding friendly units may use this unit's armour until the end of the opponent's next turn"
        >
          🛡️Shared
        </div>
      )}

      {/* Readied ability to interrupt with (e.g. Ready Spell) Badge */}
      {readiedAbilityName && (
        <div
          className="px-1.5 py-0.5 rounded-md bg-violet-950/95 border-2 border-violet-400 text-violet-100 text-xs font-mono font-black shadow-lg flex items-center gap-0.5"
          title={`Ready: may use ${readiedAbilityName} for free to interrupt enemy abilities during the opponent's next turn`}
        >
          ⚡Ready
        </div>
      )}

      {/* Death Mark Badge */}
      {hasDeathMark && (
        <div
          className="px-1.5 py-0.5 rounded-md bg-rose-950/95 border-2 border-rose-500 text-rose-200 text-xs font-mono font-black shadow-lg flex items-center gap-0.5 animate-pulse"
          title="Death Mark: Next attack from caster deals +5 damage on first hit; Noxious Burst triggers on death"
        >
          💀Death Mark
        </div>
      )}

      {/* Only track/show AP while this unit is taking a turn */}
      {isActiveTurnUnit && (
        <div
          className="px-2 py-0.5 rounded-md bg-amber-950/90 border-2 border-amber-400 text-amber-300 text-sm font-mono font-black shadow-lg"
          title={`AP remaining: ${currentAp}`}
        >
          ⚡{currentAp}AP
        </div>
      )}
  </>
);

// The badges' size against how big the unit looks: 1 is the size they had drawn on the standee (a touch larger reads
// better now they're sharp), kept within a readable range however far the board is zoomed
const BADGE_SCALE = 1.25;
const MIN_BADGE_SCALE = 0.55;
const MAX_BADGE_SCALE = 1.15;
// How far down over the top of the figure the row sits (before scaling)
const BADGE_DROP_PX = 12;

/**
 * Draws each unit's badges on `layer` (a flat element over the board), each row kept just above its unit's head: every
 * frame it finds where the unit's anchor (see BattlefieldCardStandee) shows on screen, through the board's tilt, turn,
 * zoom and pan, and moves the row there, sized to how big the unit looks. Rows go in the order given (far units first),
 * so a nearer unit's badges sit on top.
 */
export const StandeeBadgeOverlay: React.FC<{
  layer: HTMLElement | null | undefined;
  units: { id: string; badges: StandeeBadgesProps }[];
}> = ({ layer, units }) => {
  const rows = useRef(new Map<string, HTMLDivElement>());
  const placed = useRef(new Map<string, string>());

  useEffect(() => {
    if (!layer) return;
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const box = layer.getBoundingClientRect();
      // (the layer's own on-screen scale: the game's zoom for this screen)
      const own = layer.offsetWidth > 0 ? box.width / layer.offsetWidth : 1;
      rows.current.forEach((row, id) => {
        const anchor = layer.ownerDocument.querySelector(`[data-badge-anchor="${CSS.escape(id)}"]`);
        let where = 'hidden';
        if (anchor) {
          const r = anchor.getBoundingClientRect();
          if (r.width > 0) {
            const x = (r.left + r.width / 2 - box.left) / own;
            const y = (r.top - box.top) / own;
            const size = Math.min(MAX_BADGE_SCALE, Math.max(MIN_BADGE_SCALE, (r.width / own / 100) * BADGE_SCALE));
            where = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${size.toFixed(3)}) translate(-50%, -100%) translateY(${BADGE_DROP_PX}px)`;
          }
        }
        if (placed.current.get(id) === where) return;
        placed.current.set(id, where);
        if (where === 'hidden') row.style.visibility = 'hidden';
        else {
          row.style.transform = where;
          row.style.visibility = 'visible';
        }
      });
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [layer]);

  if (!layer) return null;
  return createPortal(
    <>
      {units.map((u) => (
        <div
          key={u.id}
          ref={(el) => {
            if (el) rows.current.set(u.id, el);
            else {
              rows.current.delete(u.id);
              placed.current.delete(u.id);
            }
          }}
          className="absolute left-0 top-0 flex items-center gap-1.5 whitespace-nowrap pointer-events-none select-none"
          style={{ transformOrigin: '0 0', visibility: 'hidden' }}
        >
          <StandeeBadges {...u.badges} />
        </div>
      ))}
    </>,
    layer
  );
};
