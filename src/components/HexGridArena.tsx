import React, { useMemo, useRef, useState } from 'react';
import { describeAttachments } from '../utils/fairyAttachments';
import { CardItem, CardAbility } from '../types/card';
import { BattlefieldUnit, PlayerId } from '../types/game';
import { BattlefieldCardStandee } from './BattlefieldCardStandee';
import { Attacker, useBattleFx } from './battleFx';
import { StandeeBadgeOverlay, StandeeBadgesProps } from './StandeeBadges';
import { getSurroundingHexes, getHexMovementDirection, isTileScorched } from '../utils/hexGridMath';
import { hasColdFeetEffect, ACTION_TAX, MOVE_TAX_REST_OF_TURN } from '../utils/turnRestrictions';
import { hasNoxiousBurstEffect } from '../utils/noxiousBurst';
import { getLeaderOfTheBunchBonusHp } from '../utils/leaderOfTheBunch';
import { isLockActive } from '../utils/turnLimits';

interface HexGridArenaProps {
  // The board is laid out this many times its usual size, and the camera shrinks it back: it's drawn from more pixels,
  // so it stays sharp tilted and zoomed (see App)
  supersample?: number;
  // A flat element over the board where the units' HP, armour and status badges are drawn (see StandeeBadges)
  badgeLayer?: HTMLElement | null;
  hexColors: Record<string, string>;
  selectedHex?: string | null;
  onHexClick?: (hexId: string) => void;
  unitsOnBoard: Record<string, BattlefieldUnit>;
  activeTurnUnitHex?: string | null;
  validMoveHexes?: string[];
  validAttackHexes?: string[];
  pendingTargetHexes?: string[];
  abilityRangeHexes?: string[];
  isStraightLineAbility?: boolean;
  validPromoteHexes?: string[];
  // While the Reinforce action is choosing a card: every tile a card in hand could go to (lit, pulsing)
  reinforcePreviewHexes?: string[];
  validFusionHexes?: string[];
  fusionSelectedHexes?: string[];
  validTributeHexes?: string[];
  tributeSacrificeHexes?: string[];
  customArtMap: Record<string, string>;
  selectedHandCard: CardItem | null;
  activePlayer: PlayerId;
  boardPitch?: number;
  boardYaw?: number;
  gamePhase?: 'setup' | 'playing' | 'ended';
  isMovingMode?: boolean;
  // (owner: whose unit it is, so the preview can mark an enemy's; onlyAbilityId: the one ability to show not greyed
  // out, for a unit off the board, see airborneTiles; hex: the tile it's on, or over)
  onHoverUnitCard?: (card: CardItem | null, owner?: PlayerId, onlyAbilityId?: string, hex?: string) => void;
  momentumChargeHex?: string | null;
  assistDeployHexes?: string[];
  scorchedTiles?: Record<string, { expiresOnTurnEndFor?: string; casterPlayer?: string }>;
  sealedReinforceHexes?: string[]; // tiles the active player can't Reinforce onto (e.g. enemy Sealed Gate)
  // Units off the board for a while (e.g. Bounce Up High), by the tile they come back down on: the tile is drawn as a red
  // warning, and hovering it shows the unit's card with the ability that explains it (abilityId) picked out
  airborneTiles?: Record<string, { unit: BattlefieldUnit; abilityId: string }>;
  // For how attacks look (see battleFx): the unit using an ability now, and the units that just left the board without dying
  attacker?: Attacker | null;
  leftAlive?: { current: Set<string> };
}

const NONE_LEFT = { current: new Set<string>() };

const COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']; // 8 columns (A-H)
const ROWS = [6, 5, 4, 3, 2, 1]; // 6 rows (1-6)

const EARTHY_OUTLINE = '#8e7960'; // Warm stone/ochre earthy stroke

// Dimensions
const H = 92;
const W = 106.23;
const colSpacing = W * 0.75;
const rowSpacing = H;

const marginX = 35;
const marginY = 45;
const totalWidth = 7 * colSpacing + W + marginX * 2;
const totalHeight = 5 * rowSpacing + H + H / 2 + marginY * 2;
// The board's width over its height (for a box the board's size, see App)
export const BOARD_ASPECT = totalWidth / totalHeight;
// The board's tiles as a picture (public/assets/board), drawn under the live tiles: sharper than drawing them in the page.
// The live tiles still draw every highlight over it, and the tiles' own colours stand in if it fails to load.
const BOARD_IMAGE = '/assets/board/board.webp';
// The widest the board is laid out, before the camera's zoom (Tailwind's max-w-6xl)
export const BOARD_MAX_WIDTH_REM = 72;

export const HexGridArena: React.FC<HexGridArenaProps> = ({
  supersample = 1,
  badgeLayer,
  hexColors,
  selectedHex,
  onHexClick,
  unitsOnBoard,
  activeTurnUnitHex,
  validMoveHexes = [],
  validAttackHexes = [],
  pendingTargetHexes = [],
  abilityRangeHexes = [],
  isStraightLineAbility = false,
  validPromoteHexes = [],
  reinforcePreviewHexes = [],
  validFusionHexes = [],
  fusionSelectedHexes = [],
  validTributeHexes = [],
  tributeSacrificeHexes = [],
  customArtMap,
  selectedHandCard,
  activePlayer,
  boardPitch = 35,
  boardYaw = 0,
  gamePhase = 'playing',
  isMovingMode = false,
  onHoverUnitCard,
  momentumChargeHex,
  assistDeployHexes = [],
  scorchedTiles,
  sealedReinforceHexes = [],
  airborneTiles = {},
  attacker = null,
  leftAlive = NONE_LEFT
}) => {


  // Precalculate all 48 hexes across all 8 columns and 6 rows
  const hexCells = useMemo(() => {
    const cells = [];

    for (let colIdx = 0; colIdx < COLUMNS.length; colIdx++) {
      const colLetter = COLUMNS[colIdx];
      const isShiftedDown = colIdx % 2 === 1;

      for (let rowIdx = 0; rowIdx < ROWS.length; rowIdx++) {
        const rowNum = ROWS[rowIdx];
        const hexId = `${colLetter}${rowNum}`;

        const cx = marginX + W / 2 + colIdx * colSpacing;
        const cy = marginY + H / 2 + rowIdx * rowSpacing + (isShiftedDown ? H / 2 : 0);

        const points = [
          `${cx - W / 4},${cy - H / 2}`,
          `${cx + W / 4},${cy - H / 2}`,
          `${cx + W / 2},${cy}`,
          `${cx + W / 4},${cy + H / 2}`,
          `${cx - W / 4},${cy + H / 2}`,
          `${cx - W / 2},${cy}`
        ].join(' ');

        cells.push({
          id: hexId,
          colLetter,
          rowNum,
          cx,
          cy,
          points,
          color: hexColors[hexId] || '#332b24',
          isRow1: rowNum === 1,
          isRow6: rowNum === 6
        });
      }
    }

    return cells;
  }, [hexColors, colSpacing, rowSpacing, H, W]);

  const cellsById = useMemo(() => {
    const map = new Map<string, typeof hexCells[0]>();
    hexCells.forEach((c) => map.set(c.id, c));
    return map;
  }, [hexCells]);

  // Whether the tiles' picture loaded (see BOARD_IMAGE): if not, the tiles draw their own colours and outlines
  const [boardImageOk, setBoardImageOk] = useState(true);

  // The board's centre: the corner D4, D3 and E3 share (the middle of their three centres)
  const boardCentre = useMemo(() => {
    const corner = ['D4', 'D3', 'E3'].map((id) => cellsById.get(id));
    if (corner.some((c) => !c)) return null;
    return { x: corner.reduce((t, c) => t + c!.cx, 0) / 3, y: corner.reduce((t, c) => t + c!.cy, 0) / 3 };
  }, [cellsById]);

  // From a tile's centre to the next one's, in each of the six directions (see chosenDirection), read off a middle tile
  const directionVectors = useMemo(() => {
    const out: Record<number, { x: number; y: number; angle: number }> = {};
    const from = cellsById.get('D3');
    getSurroundingHexes('D3').forEach((h) => {
      const to = cellsById.get(h);
      const dir = getHexMovementDirection('D3', h);
      if (!from || !to || dir === null) return;
      const x = to.cx - from.cx;
      const y = to.cy - from.cy;
      out[dir] = { x, y, angle: (Math.atan2(y, x) * 180) / Math.PI };
    });
    return out;
  }, [cellsById]);

  // Camera depth calculation for standees:
  // In isometric view with rotateX(boardPitch) and rotateZ(boardYaw),
  // projecting (cx, cy) onto the rotated viewing axis gives distance from camera.
  // Smaller depth = farther from camera (rendered first in DOM).
  // Larger depth = closer to camera (rendered last in DOM, so closest is drawn on top!).
  const getCameraDepth = useMemo(() => {
    const centerX = totalWidth / 2;
    const centerY = totalHeight / 2;
    const yawRad = (boardYaw * Math.PI) / 180;
    return (hexId: string) => {
      const cell = cellsById.get(hexId);
      if (!cell) return 0;
      const dx = cell.cx - centerX;
      const dy = cell.cy - centerY;
      return dx * Math.sin(yawRad) + dy * Math.cos(yawRad);
    };
  }, [cellsById, boardYaw, totalWidth, totalHeight]);

  // Standees sorted by distance from camera:
  // Farthest standees first, closest standees on top so their damage, armour, and badges are always visible!
  // (as attacks show them: a unit about to be hit still where it was, one just defeated still there, see battleFx)
  const fxUnits = useBattleFx({
    board: unitsOnBoard,
    attacker,
    active: gamePhase !== 'setup',
    leftAlive,
    layer: badgeLayer,
    centreOf: (hex) => {
      const cell = cellsById.get(hex);
      return cell ? { x: cell.cx, y: cell.cy } : null;
    }
  });
  const sortedUnits = useMemo(() => {
    const standing = Object.entries(unitsOnBoard)
      .filter(([, unit]) => !fxUnits[unit.instanceId])
      .concat(Object.values(fxUnits).map(({ hex, unit }) => [hex, unit]));
    return standing.sort(([hexA], [hexB]) => {
      const depthA = getCameraDepth(hexA);
      const depthB = getCameraDepth(hexB);
      const diff = depthA - depthB;
      if (Math.abs(diff) > 0.1) return diff;
      const cellA = cellsById.get(hexA);
      const cellB = cellsById.get(hexB);
      return (cellA?.cx || 0) - (cellB?.cx || 0);
    });
  }, [unitsOnBoard, fxUnits, getCameraDepth, cellsById]);

  // Click resolver: Always routes clicks to the actual hex tile under the cursor.
  // Fixes the persistent bug where clicking on or near standees clicked the wrong hex.
  // What the pointer is on: the board is tilted in 3D and the units stand up from it, and the browser's own
  // hit-testing there is unreliable (a click on a unit's figure can land on a tile behind it, and units on the far side
  // may never see the mouse). So the board asks what is drawn on top at the point and goes by that:
  //   - neighbouring units' figures overlap, so when one of the figures under the pointer is a valid target right now
  //     (e.g. the enemy behind your own unit, for a melee attack), it is that one;
  //   - otherwise the figure drawn on top means that unit, unless the tile under the pointer is an empty tile that can
  //     be acted on right now (a move, a placement, an empty-tile target), which the figure only stands in front of;
  //   - with no figure there, the tile under the pointer.
  const boardTargetAt = (x: number, y: number): { hex: string; isUnit: boolean } | null => {
    // Always the tile under the pointer: a unit is chosen by clicking its tile (the figures never take the mouse, so
    // one can't stand in front of another's tile)
    for (const el of document.elementsFromPoint(x, y)) {
      const id = el.getAttribute('data-hex-id') || el.closest?.('[data-hex-id]')?.getAttribute('data-hex-id');
      if (id) return { hex: id, isUnit: Boolean(unitsOnBoard[id]) };
    }
    return null;
  };
  const handleBoardClick = (e: React.MouseEvent) => {
    const t = boardTargetAt(e.clientX, e.clientY);
    if (!t) return;
    // (the tiles' and figures' own handlers would otherwise act on what the browser picked)
    e.stopPropagation();
    onHexClick?.(t.hex);
  };
  // The unit whose tile the pointer is over (its figure brightens, and its card shows in the preview)
  const hoveredHexRef = useRef<string | null>(null);
  const [hoveredUnitHex, setHoveredUnitHex] = useState<string | null>(null);

  // Each unit's badges, drawn on the flat layer over the board (in the same far-to-near order, so nearer ones sit on top)
  const unitBadges = sortedUnits.map(([hexId, unit]) => ({
    id: unit.instanceId,
    badges: {
      card: unit.card,
      damageCounters: unit.damageCounters,
      armour: unit.armour,
      currentAp: unit.currentAp,
      isActiveTurnUnit: activeTurnUnitHex === hexId,
      isHovered: hoveredUnitHex === hexId,
      // (its printed HP: without bonus HP, e.g. Leader of the Bunch's, which its card's HP counts)
      fullHp: unit.baseMaxHp ?? unit.card.hp,
      attachedCards: describeAttachments(unit).map((a) => ({ name: a.card.name, passiveName: a.passive?.name, active: a.active })),
      hasReflect: Boolean(unit.reflectStance),
      hasFlawlessParry: unit.reflectStance?.preventUpTo !== undefined,
      bonusRange: unit.bonusRangeThisTurn || 0,
      hasMoveTax: hasColdFeetEffect(unit, unitsOnBoard) && !unit.movedThisTurn,
      hasMoveTaxRestOfTurn: Boolean(unit.statuses?.includes(MOVE_TAX_REST_OF_TURN)),
      hasNoxiousBurst: hasNoxiousBurstEffect(unit),
      hasActionTax: Boolean(unit.statuses?.includes(ACTION_TAX)),
      hasOverloadLock: Object.values(unit.lockedAbilities || {}).some((lock) => isLockActive(lock as any)),
      hasCannotPromoteOrFuse: Boolean(unit.statuses?.includes('cannot_promote_or_fuse')),
      hasCannotMove: Boolean(unit.statuses?.includes('cannot_move')),
      hasSelfCannotMove: Boolean(unit.statuses?.includes('cant_move_self')),
      hasPassivesRemoved: Boolean(unit.statuses?.includes('passives_removed')),
      hasReactImmunity: Boolean(unit.statuses?.includes('immune_to_react')),
      isUntargetable: Boolean(unit.statuses?.includes('untargetable')),
      sharesArmour: Boolean(unit.statuses?.includes('shares_armour')),
      readiedAbilityName: unit.readySpell?.abilityName,
      hasDeathMark: Boolean(unit.deathMark || unit.statuses?.includes('death_mark')),
      leaderBonusHp: getLeaderOfTheBunchBonusHp(unit, unitsOnBoard)
    } as StandeeBadgesProps
  }));
  const handleBoardHover = (e: React.MouseEvent) => {
    const t = boardTargetAt(e.clientX, e.clientY);
    const hex = t && (unitsOnBoard[t.hex] || airborneTiles[t.hex]) ? t.hex : null;
    if (hex === hoveredHexRef.current) return;
    hoveredHexRef.current = hex;
    setHoveredUnitHex(hex && unitsOnBoard[hex] ? hex : null);
    const unit = hex ? unitsOnBoard[hex] : null;
    // (a unit standing under one off the board shows itself; the tile alone shows the one off the board)
    const above = hex && !unit ? airborneTiles[hex] : null;
    if (above) onHoverUnitCard?.(above.unit.card, above.unit.owner, above.abilityId, hex!);
    else onHoverUnitCard?.(unit ? unit.card : null, unit?.owner, undefined, hex || undefined);
  };
  const handleBoardLeave = () => {
    if (hoveredHexRef.current === null) return;
    hoveredHexRef.current = null;
    setHoveredUnitHex(null);
    onHoverUnitCard?.(null);
  };

  // Check if hand card is basic
  const isCardBasic = selectedHandCard ? (selectedHandCard.basic || selectedHandCard.reinforce?.mode === 'basic') : true;

  // Reinforcement phase check: throughout the setup phase; during play, only while a card is being reinforced (a unit's
  // Reinforce action: the unit taking the turn is passed in as none meanwhile)
  const isReinforcementPhase = gamePhase === 'setup' || (!activeTurnUnitHex && gamePhase === 'playing' && Boolean(selectedHandCard));

  return (
   <div className="w-full flex items-center justify-center px-2 pb-2 pt-0 relative select-none">
      {/* (the board in a box exactly its size, so a point on it can be marked out in the page: see boardCentre) */}
      <div className="relative w-full" style={{ maxWidth: `${BOARD_MAX_WIDTH_REM * supersample}rem` }}>
      <svg
        viewBox={`0 0 ${totalWidth} ${totalHeight}`}
        className="w-full h-auto drop-shadow-[0_15px_35px_rgba(0,0,0,0.9)] filter overflow-visible pointer-events-auto"
        preserveAspectRatio="xMidYMid meet"
        onClickCapture={handleBoardClick}
        onMouseMove={handleBoardHover}
        onMouseLeave={handleBoardLeave}
      >
        <defs>
          {/* A unit taking damage, red all over (see battleFx) */}
          <filter id="standee-hit" x="-30%" y="-30%" width="160%" height="160%" colorInterpolationFilters="sRGB">
            <feFlood floodColor="#ff0a0a" floodOpacity="0.7" />
            <feComposite in2="SourceAlpha" operator="in" result="red" />
            <feMerge>
              <feMergeNode in="SourceGraphic" />
              <feMergeNode in="red" />
            </feMerge>
          </filter>
          <filter id="hex-shadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#000" floodOpacity="0.75" />
          </filter>
        </defs>

        {/* Distinct Back Row Header Indicators on the Board */}
        {/* Row 6: Player 2 Back Row Header Badge */}
        <g className="pointer-events-none" transform={`rotate(180 ${totalWidth / 2} ${marginY - 23})`}>
          <rect
            x={marginX + 10}
            y={marginY - 34}
            width={totalWidth - (marginX * 2) - 20}
            height={22}
            rx={6}
            fill="#4c0519"
            stroke="#f43f5e"
            strokeWidth="1.5"
            strokeDasharray="4 2"
            opacity="0.85"
          />
          <text
            x={totalWidth / 2}
            y={marginY - 20}
            textAnchor="middle"
            fill="#fecdd3"
            fontSize="15"
            fontWeight="900"
            fontFamily="monospace, sans-serif"
            letterSpacing="0.2em"
          >
            ▲ PLAYER 2 BACK ROW  ▲
          </text>
        </g>

        {/* Row 1: Player 1 Back Row Footer Badge */}
        <g className="pointer-events-none">
          <rect
            x={marginX + 10}
            y={totalHeight - marginY + 12}
            width={totalWidth - (marginX * 2) - 20}
            height={22}
            rx={6}
            fill="#082f49"
            stroke="#38bdf8"
            strokeWidth="1.5"
            strokeDasharray="4 2"
            opacity="0.85"
          />
          <text
            x={totalWidth / 2}
            y={totalHeight - marginY + 26}
            textAnchor="middle"
            fill="#bae6fd"
            fontSize="15"
            fontWeight="900"
            fontFamily="monospace, sans-serif"
            letterSpacing="0.2em"
          >
            ▲ PLAYER 1 BACK ROW  ▲
          </text>
        </g>

        {/* LAYER 1: Base Hexagonal Polygons and Coordinates */}
        {/* The tiles' picture (see BOARD_IMAGE), under everything */}
        {boardImageOk && (
          <image
            href={BOARD_IMAGE}
            x={0}
            y={0}
            width={totalWidth}
            height={totalHeight}
            preserveAspectRatio="none"
            className="pointer-events-none"
            onError={() => setBoardImageOk(false)}
          />
        )}

        <g id="hex-base-layer">
          {hexCells.map((cell) => {
            const isSelected = selectedHex === cell.id;
            const unitOnHex = unitsOnBoard[cell.id];
            const isMoveTarget = validMoveHexes.includes(cell.id);
            const isAttackTarget = validAttackHexes.includes(cell.id);
            const isPendingTarget = pendingTargetHexes.includes(cell.id);
            const isAbilityRange = abilityRangeHexes.includes(cell.id);
            const isTileTarget = isAttackTarget && !unitOnHex;
            const isScorched = isTileScorched(cell.id, unitsOnBoard, scorchedTiles);
            // A unit off the board comes back down here (e.g. Bounce Up High): a red warning tile
            const isAirborneDrop = Boolean(airborneTiles[cell.id]);
            const isPromoteTarget = !activeTurnUnitHex && validPromoteHexes.includes(cell.id);
            const isReinforcePreview = reinforcePreviewHexes.includes(cell.id);
            const isFusionTarget = !activeTurnUnitHex && validFusionHexes.includes(cell.id);
            const isFusionSelected = !activeTurnUnitHex && fusionSelectedHexes.includes(cell.id);
            const isTributeTarget = !activeTurnUnitHex && validTributeHexes.includes(cell.id);
            const isTributeSelected = !activeTurnUnitHex && tributeSacrificeHexes.includes(cell.id);
            const isMomentumCharge = Boolean(momentumChargeHex && cell.id === momentumChargeHex);
            const isAssistDeploy = assistDeployHexes.includes(cell.id);
            const isSealed = sealedReinforceHexes.includes(cell.id);
            // Every tile a unit can be moved or placed on (a move, a free move, an Assist's tile) is drawn the one way:
            // green and pulsing. (A move tile that is also something else, e.g. an
            // attack target, is drawn as that.)
            const isMoveOption =
              isAssistDeploy ||
              (isMoveTarget &&
                !isMomentumCharge &&
                !isTributeSelected &&
                !isFusionSelected &&
                !isTributeTarget &&
                !isFusionTarget &&
                !isPendingTarget &&
                !isAttackTarget &&
                !isAbilityRange);
            // Show the seal while the player could be reinforcing
            const showSeal = isSealed && !activeTurnUnitHex && isReinforcementPhase;

            // Reinforcement phase indicator on unoccupied back row tiles (Row 1 for P1, Row 6 for P2) - only when no unit taking turn
            const isReinforceTile =
              !activeTurnUnitHex &&
              isReinforcementPhase &&
              !unitOnHex &&
              !isSealed &&
              ((activePlayer === 'player1' && cell.isRow1) || (activePlayer === 'player2' && cell.isRow6));

            // Allow reinforcing to ALL 8 tiles on player's back row (A1-H1 for P1, A6-H6 for P2) when basic card is selected in hand and no unit taking turn
            const isDeployTarget =
              !activeTurnUnitHex &&
              selectedHandCard &&
              isCardBasic &&
              !unitOnHex &&
              !isSealed &&
              ((activePlayer === 'player1' && cell.isRow1) || (activePlayer === 'player2' && cell.isRow6));

            // (over the board's picture, which has the outlines already, a plain tile draws none)
            let strokeColor = boardImageOk ? 'transparent' : EARTHY_OUTLINE;
            let strokeWidth = 1.25;

            // Distinguish Player Back Rows with subtle color outlines
            if (cell.isRow1 && !isAttackTarget && !isMoveTarget && !isDeployTarget && !isPromoteTarget && !isFusionTarget && !isTributeTarget && !isAbilityRange && !isReinforceTile && !isAssistDeploy && !isReinforcePreview) {
              strokeColor = boardImageOk ? 'transparent' : '#0284c7'; // Player 1 Row 1 cyan outline
              strokeWidth = 1.8;
            } else if (cell.isRow6 && !isAttackTarget && !isMoveTarget && !isDeployTarget && !isPromoteTarget && !isFusionTarget && !isTributeTarget && !isAbilityRange && !isReinforceTile && !isAssistDeploy && !isReinforcePreview) {
              strokeColor = boardImageOk ? 'transparent' : '#e11d48'; // Player 2 Row 6 crimson outline
              strokeWidth = 1.8;
            }

            if (isMoveOption) {
              strokeColor = '#10b981'; // Green: a tile the unit can be moved or placed on
              strokeWidth = 4.5;
            } else if (isReinforcePreview) {
              strokeColor = '#10b981'; // Green: a card in hand could be reinforced here
              strokeWidth = 4;
            } else if (isMomentumCharge) {
              strokeColor = '#f59e0b'; // Vibrant amber for Momentum Charge tile
              strokeWidth = 4.5;
            } else if (isTributeSelected) {
              strokeColor = '#e11d48'; // Crimson for selected tribute sacrifice
              strokeWidth = 4;
            } else if (isFusionSelected) {
              strokeColor = '#a855f7'; // Purple for selected fusion material
              strokeWidth = 4.5;
            } else if (isTributeTarget) {
              strokeColor = '#f97316'; // Orange for tribute sacrifice candidates
              strokeWidth = 3.5;
            } else if (isFusionTarget) {
              strokeColor = '#c084fc'; // Light purple for fusion material candidates
              strokeWidth = 3.5;
            } else if (isPendingTarget) {
              strokeColor = '#facc15'; // Yellow for chosen multi-targets awaiting confirm
              strokeWidth = 5;
            } else if (isAttackTarget) {
              const isFriendlyTarget = Boolean(unitOnHex && unitOnHex.owner === activePlayer);
              strokeColor = isFriendlyTarget ? '#10b981' : isTileTarget ? '#38bdf8' : '#ef4444'; // Green for friendly heal, sky blue for tile, red for enemy attack
              strokeWidth = 3.5;
            } else if (isAbilityRange) {
              strokeColor = isStraightLineAbility ? '#f59e0b' : '#38bdf8'; // Amber for straight-line abilities, Blue for circular range
              strokeWidth = isStraightLineAbility ? 3.5 : 3;
            } else if (isMoveTarget) {
              strokeColor = '#10b981';
              strokeWidth = 3;
            } else if (isReinforceTile) {
              // Green indicator throughout reinforcement phase
              strokeColor = '#10b981';
              strokeWidth = 3;
            } else if (isPromoteTarget) {
              strokeColor = '#f59e0b'; // Amber / Gold for Promote
              strokeWidth = 3.5;
            } else if (isFusionTarget) {
              strokeColor = '#c084fc'; // Purple for Fusion
              strokeWidth = 3.5;
            } else if (isDeployTarget) {
              strokeColor = '#10b981';
              strokeWidth = 3;
            } else if (isSelected) {
              strokeColor = '#38bdf8';
              strokeWidth = 2.5;
            } else if (isAirborneDrop) {
              strokeColor = '#dc2626'; // Red: a unit off the board lands here (see airborneTiles)
              strokeWidth = 3.5;
            } else if (isScorched) {
              strokeColor = '#ea580c'; // Fiery orange border for scorched tiles
              strokeWidth = 2;
            }

            return (
              <g
                key={cell.id}
                data-hex-id={cell.id}
                onClick={() => onHexClick?.(cell.id)}
                className="cursor-pointer group transition-all duration-200"
              >
                {/* Hexagon Body */}
                <polygon
                  data-hex-id={cell.id}
                  points={cell.points}
                  fill={boardImageOk ? 'transparent' : cell.color}
                  stroke={strokeColor}
                  strokeWidth={strokeWidth}
                  strokeLinejoin="round"
                  className={`transition-colors duration-200 ${
                    isMoveOption || isReinforcePreview
                      ? 'fill-emerald-950/80 brightness-140 animate-pulse'
                      : isMomentumCharge
                      ? 'fill-amber-950/90 brightness-150 animate-pulse'
                      : isFusionSelected
                      ? 'fill-purple-900/90 brightness-150'
                      : isTributeSelected
                      ? 'fill-rose-950/90 brightness-150'
                      : isTributeTarget
                      ? 'fill-orange-950/80 brightness-125'
                      : isPendingTarget
                      ? 'fill-yellow-900/80 brightness-150'
                      : isAttackTarget
                      ? isTileTarget
                        ? 'fill-sky-950/80 brightness-135'
                        : 'fill-red-950/70 brightness-125'
                      : isAbilityRange
                      ? isStraightLineAbility
                        ? 'fill-amber-950/80 brightness-135'
                        : 'fill-sky-950/70 brightness-125'
                      : isMoveTarget
                      ? 'fill-emerald-950/70 brightness-125'
                      : isReinforceTile
                      ? 'fill-emerald-950/70 brightness-125'
                      : isPromoteTarget
                      ? 'fill-amber-950/80 brightness-125'
                      : isFusionTarget
                      ? 'fill-purple-950/80 brightness-125'
                      : isDeployTarget
                      ? 'fill-emerald-950/70 brightness-125'
                      : isAirborneDrop
                      ? 'fill-red-800/80 brightness-125'
                      : isScorched
                      ? 'fill-orange-950/50 brightness-115'
                      : boardImageOk
                      ? // (over the board's picture: a light wash instead of brightening its own colour)
                        cell.isRow1 || cell.isRow6
                        ? 'hover:fill-white/10'
                        : 'group-hover:fill-white/10'
                      : cell.isRow1
                      ? 'hover:brightness-125'
                      : cell.isRow6
                      ? 'hover:brightness-125'
                      : 'group-hover:brightness-125'
                  }`}
                  filter="url(#hex-shadow)"
                />

                {/* Sealed Tile Icon (can't Reinforce here, e.g. enemy Sealed Gate) */}
                {showSeal && (
                  <text
                    x={cell.cx}
                    y={cell.cy + 14}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="13"
                    className="pointer-events-none select-none opacity-85"
                    transform={`rotate(${-boardYaw}, ${cell.cx}, ${cell.cy + 14})`}
                  >
                    🔒
                  </text>
                )}

                {/* The way a unit that travels by itself is heading (e.g. Cyclone) */}
                {unitOnHex?.chosenDirection !== undefined &&
                  directionVectors[unitOnHex.chosenDirection] && (
                    <polygon
                      points="0,-13 20,0 0,13"
                      transform={`translate(${cell.cx + directionVectors[unitOnHex.chosenDirection].x * 0.28}, ${
                        cell.cy + directionVectors[unitOnHex.chosenDirection].y * 0.28
                      }) rotate(${directionVectors[unitOnHex.chosenDirection].angle})`}
                      fill="#fbbf24"
                      stroke="#451a03"
                      strokeWidth={2.5}
                      strokeLinejoin="round"
                      className="pointer-events-none"
                    />
                  )}

                {/* A unit off the board lands here (e.g. Bounce Up High): a warning sign, upright for the viewer */}
                {isAirborneDrop && (
                  <g transform={`rotate(${-boardYaw}, ${cell.cx}, ${cell.cy})`} className="pointer-events-none select-none">
                    <polygon
                      points={`${cell.cx},${cell.cy - 15} ${cell.cx + 15},${cell.cy + 11} ${cell.cx - 15},${cell.cy + 11}`}
                      fill="#fbbf24"
                      stroke="#7f1d1d"
                      strokeWidth={2.5}
                      strokeLinejoin="round"
                    />
                    <text
                      x={cell.cx}
                      y={cell.cy + 3}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="17"
                      fontWeight="900"
                      fill="#7f1d1d"
                      fontFamily="sans-serif"
                    >
                      !
                    </text>
                  </g>
                )}

                {/* Scorched Tile Ember Flame Icon */}
                {isScorched && (
                  <text
                    x={cell.cx}
                    y={cell.cy - 10}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="13"
                    className="pointer-events-none select-none opacity-85"
                    transform={`rotate(${-boardYaw}, ${cell.cx}, ${cell.cy - 10})`}
                  >
                    🔥
                  </text>
                )}

                {/* Momentum Charge Surge Icon */}
                {isMomentumCharge && (
                  <g transform={`rotate(${-boardYaw}, ${cell.cx}, ${cell.cy - 8})`} className="pointer-events-none">
                    <text
                      x={cell.cx}
                      y={cell.cy - 12}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="14"
                      className="select-none"
                    >
                      ⚡
                    </text>
                    <text
                      x={cell.cx}
                      y={cell.cy + 2}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="9"
                      fontWeight="900"
                      fill="#fde047"
                      fontFamily="sans-serif"
                    >
                      CHARGE
                    </text>
                  </g>
                )}

                {/* Path Step Indicator (Drawn Paths, Multi-target, Charge, Flight) */}
                {isPendingTarget && (
                  <g transform={`rotate(${-boardYaw}, ${cell.cx}, ${cell.cy - 8})`} className="pointer-events-none select-none">
                    <circle cx={cell.cx} cy={cell.cy - 10} r="10" fill="#d97706" stroke="#fef08a" strokeWidth="1.5" />
                    <text
                      x={cell.cx}
                      y={cell.cy - 9.5}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="11"
                      fontWeight="900"
                      fill="#ffffff"
                      fontFamily="monospace, sans-serif"
                    >
                      {pendingTargetHexes.indexOf(cell.id) + 1}
                    </text>
                    {unitOnHex ? (
                      <text
                        x={cell.cx}
                        y={cell.cy + 5}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="8.5"
                        fontWeight="900"
                        fill="#fca5a5"
                        fontFamily="sans-serif"
                      >
                        HIT 8
                      </text>
                    ) : cell.id === pendingTargetHexes[pendingTargetHexes.length - 1] ? (
                      <text
                        x={cell.cx}
                        y={cell.cy + 5}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="8.5"
                        fontWeight="900"
                        fill="#fef08a"
                        fontFamily="sans-serif"
                      >
                        END
                      </text>
                    ) : null}
                  </g>
                )}

                {/* Coordinate label: Revolves around the center of its hex to ALWAYS face the camera flat on the tile */}
                <text
                  x={cell.cx}
                  y={cell.cy + 18}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={cell.isRow1 ? '#7dd3fc' : cell.isRow6 ? '#fda4af' : '#c7baa8'}
                  fontSize="12"
                  fontWeight="700"
                  fontFamily="monospace, ui-monospace, sans-serif"
                  letterSpacing="0.05em"
                  transform={`rotate(${-boardYaw}, ${cell.cx}, ${cell.cy})`}
                  className="pointer-events-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] opacity-70 group-hover:opacity-100 group-hover:fill-sky-300"
                >
                  {cell.id}
                </text>
              </g>
            );
          })}
        </g>

        {/* LAYER 2: TOP VISUAL LAYER FOR STANDEES (Sorted by distance from camera, closest on top) */}
        <g id="standees-top-layer">
          {sortedUnits.map(([hexId, unit]) => {
            const cell = cellsById.get(hexId);
            if (!cell) return null;

            const isSelected = selectedHex === hexId;
            const isActiveTurnUnit = activeTurnUnitHex === hexId;
            const isCurrentPlayerTurn = unit.owner === activePlayer;
            const depth = getCameraDepth(hexId);

            return (
              <foreignObject
                key={`standee-${unit.instanceId}-${hexId}`}
                x={cell.cx - 90}
                y={cell.cy - 165}
                width={180}
                height={180}
                className="overflow-visible pointer-events-none"
                style={{ zIndex: Math.round(depth + 1000) }}
              >
                <div
                  data-standee={unit.instanceId}
                  className="w-full h-full relative pointer-events-none flex items-end justify-center"
                >
                  <div className="pointer-events-none">
                    <BattlefieldCardStandee
                      card={unit.card}
                      owner={unit.owner}
                      isActiveTurnUnit={isActiveTurnUnit}
                      isSelected={isSelected}
                      isCurrentPlayerTurn={isCurrentPlayerTurn}
                      customArtUrl={customArtMap[unit.card.id]}
                      isHovered={hoveredUnitHex === hexId}
                      boardPitch={boardPitch}
                      boardYaw={boardYaw}
                      isFusionSelected={!activeTurnUnitHex && fusionSelectedHexes.includes(hexId)}
                      isTributeSelected={!activeTurnUnitHex && tributeSacrificeHexes.includes(hexId)}
                      badgeAnchorId={unit.instanceId}
                    />
                  </div>
                </div>
              </foreignObject>
            );
          })}
        </g>

        {/* LAYER 3: TOP INTERACTIVE TARGET OVERLAY LAYER */}
        {/* Ensures valid move targets, deploy targets, and attack targets are NEVER blocked by unit standees in front of or behind them */}
        <g id="interactive-target-overlay-layer">
          {hexCells.map((cell) => {
            const isMoveTarget = validMoveHexes.includes(cell.id);
            const isSealedTile = sealedReinforceHexes.includes(cell.id);
            const isReinforceTile =
              !activeTurnUnitHex &&
              isReinforcementPhase &&
              !unitsOnBoard[cell.id] &&
              !isSealedTile &&
              ((activePlayer === 'player1' && cell.isRow1) || (activePlayer === 'player2' && cell.isRow6));
            const isDeployTarget =
              !activeTurnUnitHex &&
              (selectedHandCard || isReinforceTile) &&
              !unitsOnBoard[cell.id] &&
              !isSealedTile &&
              ((activePlayer === 'player1' && cell.isRow1) || (activePlayer === 'player2' && cell.isRow6));
            const isAttackTarget = validAttackHexes.includes(cell.id);
            const isTributeTarget = !activeTurnUnitHex && validTributeHexes.includes(cell.id);
            const isFusionTarget = !activeTurnUnitHex && validFusionHexes.includes(cell.id);
            const isAssistDeploy = assistDeployHexes.includes(cell.id);

            if (!isMoveTarget && !isDeployTarget && !isAttackTarget && !isTributeTarget && !isFusionTarget && !isAssistDeploy) return null;

            return (
              <polygon
                key={`target-overlay-${cell.id}`}
                data-hex-id={cell.id}
                points={cell.points}
                fill="#000000"
                fillOpacity={0.001}
                stroke="transparent"
                strokeWidth={1}
                pointerEvents="all"
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  onHexClick?.(cell.id);
                }}
              />
            );
          })}
        </g>
      </svg>
      {/* The board's centre, where D4, D3 and E3 meet: the camera turns and zooms about it and starts centred on it (see
          App). A point in the page at that spot, for the page to find. */}
      {boardCentre && (
        <div
          data-board-centre
          className="absolute w-0 h-0 pointer-events-none"
          style={{ left: `${(boardCentre.x / totalWidth) * 100}%`, top: `${(boardCentre.y / totalHeight) * 100}%` }}
        />
      )}
      </div>
      <StandeeBadgeOverlay layer={badgeLayer} units={unitBadges} />
    </div>
  );
};
