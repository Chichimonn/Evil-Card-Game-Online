import React, { useEffect, useState } from 'react';

/**
 * The HP and armour indicators over a unit's standee: the stat's icon (hand-drawn, in public/assets/icons) with the
 * number on top of it. Until an icon file is there (or if it fails to load), the number shows in a plain box outlined
 * in the stat's colour instead: red for HP, blue for armour.
 */
const ICONS = {
  hp: { src: '/assets/icons/hp.png', outline: 'border-red-500/70' },
  armour: { src: '/assets/icons/armour.png', outline: 'border-sky-400/70' }
} as const;

export type StatKind = keyof typeof ICONS;

// Whether each icon file loaded, worked out once per page load and shared by every standee
const found: Partial<Record<StatKind, boolean>> = {};
const checking: Partial<Record<StatKind, Promise<boolean>>> = {};
function checkIcon(kind: StatKind): Promise<boolean> {
  if (!checking[kind]) {
    checking[kind] = new Promise<boolean>((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img.naturalWidth > 0);
      img.onerror = () => resolve(false);
      img.src = ICONS[kind].src;
    }).then((ok) => (found[kind] = ok));
  }
  return checking[kind]!;
}

// How see-through the icon is (the number on it stays solid), so the unit shows through a little
const ICON_OPACITY = 0.7;

// (a dark edge all round, so the number reads on any icon)
const NUMBER_SHADOW = '0 0 2px #000, 0 0 2px #000, 1px 1px 0 #000, -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000';

export const StatIcon: React.FC<{
  kind: StatKind;
  value: number;
  // Shown as "value/outOf" on one line, still centred on the icon (e.g. HP out of the unit's printed HP while it's
  // hovered: wider than the icon, it reaches past both its sides evenly)
  outOf?: number;
  title?: string;
  className?: string;
}> = ({
  kind,
  value,
  outOf,
  title,
  className = ''
}) => {
  const [hasIcon, setHasIcon] = useState<boolean | undefined>(found[kind]);
  useEffect(() => {
    if (hasIcon !== undefined) return;
    let live = true;
    checkIcon(kind).then((ok) => live && setHasIcon(ok));
    return () => {
      live = false;
    };
  }, [kind, hasIcon]);

  const number = (
    <span className="relative text-white text-sm font-mono font-black leading-none whitespace-nowrap" style={{ textShadow: NUMBER_SHADOW }}>
      {outOf !== undefined ? `${value}/${outOf}` : value}
    </span>
  );

  if (hasIcon) {
    return (
      <div className={`relative w-8 h-8 flex items-center justify-center drop-shadow-lg ${className}`} title={title}>
        <img src={ICONS[kind].src} alt="" className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none" style={{ opacity: ICON_OPACITY }} />
        {number}
      </div>
    );
  }
  return (
    <div
      className={`min-w-8 h-8 px-1.5 rounded-md border-2 bg-stone-950/55 shadow-lg flex items-center justify-center ${ICONS[kind].outline} ${className}`}
      title={title}
    >
      {number}
    </div>
  );
};
