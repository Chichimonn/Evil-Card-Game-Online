import React, { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { flushSync } from 'react-dom';
import { initialCardsData } from './data/cardsData';
import { CardItem, CardAbility, CardPassive } from './types/card';
import { AirborneUnit, BattlefieldUnit, PlayerId } from './types/game';
import { CardThumbnail } from './components/CardThumbnail';
import { CardPreview } from './components/CardPreview';
import { StandeePreview } from './components/StandeePreview';
import { CameraPanPad } from './components/CameraPanPad';
import { getSetBackgroundPath } from './components/CardView';
import { getTokenGalleryCards } from './utils/tokenCards';
import { Deckbuilder } from './components/Deckbuilder';
import { HexGridArena } from './components/HexGridArena';
import { DeckSelectModal, SelectableDeck, buildSelectableDecks } from './components/DeckSelectModal';
import { PlayModeModal } from './components/PlayModeModal';
import {
  ENDLESS_CPU,
  ENDLESS_PLAYER,
  WAVES_PER_ROUND,
  waveBudget,
  startsNewRound,
  cpuUnitPool,
  chooseWaveUnits,
  randomPromotedCards,
  freeHomeRowHexes,
  pullBackToOwnHalf
} from './game/endless';
import { isCpuUsableAbility, chooseCpuAction, chooseCpuTarget, chooseCpuUnit, distanceToNearestEnemy, isTokenLimitReached } from './game/cpuPlayer';
import { GraveyardZone } from './components/GraveyardZone';
import { CoinFlipModal } from './components/CoinFlipModal';
import { PlayerTurnPanel } from './components/PlayerTurnPanel';
import { FocusCardPanel, FocusAction, FocusSubActions } from './components/FocusCardPanel';
import { VictoryModal } from './components/VictoryModal';
import { TurnTransitionOverlay } from './components/TurnTransitionOverlay';
import { CycleModal } from './components/CycleModal';
import { AssistModal } from './components/AssistModal';
import { FieldNotesModal } from './components/FieldNotesModal';
import { ScryModal } from './components/ScryModal';
import { ResearchModal } from './components/ResearchModal';
import { LootModal } from './components/LootModal';
import { isFieldNotesAbility } from './utils/fieldNotes';
import { isModifyRangeAbility, getModifyRangeAmount, getUnitBonusRange } from './utils/rangeModifiers';
import { FacelessKingPassiveChoiceModal } from './components/FacelessKingPassiveChoiceModal';
import { generateEarthyHexColors } from './utils/earthyColors';
import { playCardDrawSound } from './utils/audio';
import { FLAVOUR_TEXT, SHOW_FLAVOUR_TEXT } from './data/flavourText';
import {
  getSurroundingHexes,
  getHexDistance,
  getHexesInRange,
  getAllStraightLinesFromHex,
  getStraightLineHexes,
  isStraightLineAbility,
  isAbilityTargetingEmptyTile,
  isAbilityTargetingAnyTile,
  isTargetedAbility,
  isTileScorched,
  getKnockbackDestination,
  parseHexId,
  offsetToCube,
  cubeToOffset,
  toHexId,
  getHexBehind,
  getTileBehindUnit,
  getTileBehindFor,
  isAttackFromBehind,
  getHexMovementDirection,
  CUBE_DIRECTIONS,
  getStraightLeapDistance
} from './utils/hexGridMath';
import {
  getValidPromoteTargets,
  checkFusionMaterials,
  formatFusionRequirements,
  FusionCombination,
  getSealedReinforceHexes,
  countUnmetTributeSlots,
  getForcedPromotionDamage,
  isBasicMaterialUnit
} from './utils/reinforceRules';
import {
  isImmuneToKnockback,
  cannotBeMovedByOthers,
  getOptionalKnockbackImmunityPassive,
  applyOptionalKnockbackImmunity,
  getAbilityKnockbackTiles,
  getAbilityOptionalKnockbackEffect,
  getProviderOptionalKnockback,
  getAttackerExtraKnockback
} from './utils/knockbackRules';
import { KnockbackChoiceModal } from './components/KnockbackChoiceModal';
import { ChoiceModal } from './components/ChoiceModal';
import { CardChoiceModal } from './components/CardChoiceModal';
import {
  getAbilityApCost,
  withCurrentCost,
  getApSpent,
  isPromotedAbilityProvider,
  getQualifyingPromotedAbilities,
  expandVariableCostAbilities,
  getProviderPreEffects,
  isRevealGatedProvider,
  buildProviderExecutable,
  providerUseKey,
  isArmourAbility,
  isTargetAbilityBorrower,
  getBorrowableCards
} from './utils/promotedAbilities';
import {
  ProviderChainState,
  ProviderChainSpec,
  getProviderChainSpec,
  canAddToChain,
  getChainCandidates,
  isChainTargetGone,
  isAttackAbility,
  buildOwnHitStep
} from './utils/providerChain';
import { applyTurnStartPassives } from './utils/turnStartPassives';
import { getChosenDirectionMove, getDirectionChoices, needsDirectionChosen } from './utils/chosenDirection';
import { canUseAbilityThisTurn, isOncePerTurn, canTriggerPassiveThisTurn, recordTurnUsage, recordAbilityUse, freeUseKey, getAttacksUsedThisTurn, isRangedAttackAbility, hasAttackedUnitThisTurn, UNIVERSAL_MOVE_KEY } from './utils/turnLimits';
import {
  getTargetTileScorch,
  getRepeatDamageScorch,
  getSecondMeleeAttackKnockback,
  getMeleeAttackHeal,
  meleeAttackHealFor,
  getFirstDamageHeal,
  getMeleeHitTrap
} from './utils/attackRiders';
import {
  getUnitPassives,
  isUnitMindless,
  getDrawBlock,
  resolveArmourUpTo,
  isImmuneToOwnAbilityDamage,
  hasFeedingFrenzy,
  checkAndTriggerEmbeddedPress,
  DamageEvent,
  isImmuneToReactEffects,
  suppressPassivesFor,
  clearPassiveSuppression,
  getTargetedRetaliation,
  isImmuneToNonDamageEffects,
  getDrawHeal,
  isImmuneToScorchDamage,
  getTargetedScryPassive,
  getOnAttackSelfArmour,
  getNextActionBuffPassives,
  getFirstAttackHealPerHit,
  PASSIVES_REMOVED_THIS_TURN
} from './utils/unitPassives';
import { syncLeaderOfTheBunch, hasLeaderOfTheBunch, getSurroundingFriendlyCount } from './utils/leaderOfTheBunch';
import {
  canAttachOnto,
  attachUnitOnto,
  getAttachPassive,
  getAttachBonuses,
  getAttachMaxHpBonus,
} from './utils/fairyAttachments';
import { getAbilityHitStructure, executeSequentialHits, AttackExecutionOptions, AttackHit, getAbilitySelfDamage, applyAttackerBonusPassives, reduceNonAttackDamage, getFalloffDamageBase } from './utils/attackLogic';
import {
  MultiStageState,
  MultiStageTargetInfo,
  isMultiStageAbility,
  getMultiStageTargetInfo,
  getReflectTargets,
  getReflectEffect,
  getClosestEmptySurroundingHexes,
  getMultiTargetSpec,
  getPerHitAdjustment,
  isAnchorSmash,
  getAddedTargets
} from './utils/multiStageAbilities';
import {
  checkMomentumCharge,
  getSameDirectionNextHex,
  getIntermediateHexes,
  hasEsotericPathways,
  getEsotericPathwaysHexes,
  hasMagicalOmnipresence,
  OMNIPRESENCE_MARK,
  canOmnipresenceUnitMove,
  getMagicalOmnipresenceHexes,
  getFirstMoveHopHexes,
  AMPHIBIAN_HOP_MARK,
  getMoveScorchEffect,
  getMoveThroughPassive,
  getLandingTilesAround,
  applyMoveOntoUnit,
  getTramplingMove,
  getMoveOverTokenPassive,
  getFirstMoveBonus,
  applyStraightLineMoveBuff
} from './utils/movementAbilities';
import {
  isChargeFlightAbility,
  getChargeFlightSpec,
  validateChargeFlightPath,
  extendChargeFlightPath
} from './utils/chargeFlightAbility';
import { useCardImages } from './context/CardImageContext';
import {
  Search,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Zap,
  Play,
  Volume2,
  VolumeX,
  Volume1,
  Lock,
  Compass,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  RotateCw,
  AlertCircle,
  Sparkles,
  Settings,
  BookOpen,
  HelpCircle,
  Newspaper,
  Globe
} from 'lucide-react';
import { FaqModal } from './components/FaqModal';
import { NewsModal } from './components/NewsModal';
import { CURRENT_NEWS, isNewsHidden } from './data/news';
import { sortNotice } from './utils/noticeText';
import { isAreaAttack, isSelfCentredArea, resolveAreaAttack } from './utils/areaAttacks';
import { withAttackStatuses, resolveSlowVenom, clearDamageMarks } from './utils/statusEffects';
import { applyDestroyBlast } from './utils/destroyPassives';
import { nextRandom, makeSeed, shuffleWith } from './utils/rng';
import { GameState, GAME_STATE_VERSION, serializeGameState, parseGameState } from './game/gameState';
import {
  LogEntry,
  LogKind,
  TurnHandoff,
  HandoffAck,
  buildHandoff,
  verifyHandoff,
  isAckFor,
  fingerprintState,
  canonicalJson,
  describeBoardChanges,
  describeCardChanges,
  describeActionEffects,
  boardLogSnapshot
} from './game/turnHandoff';
import GameLogPanel, { pulseInStep, SLOW_PULSE_SOFT_CSS } from './components/GameLogPanel';
import OnlineLobbyModal from './components/OnlineLobbyModal';
import { RoomConnection, RoomRole, RoomStatus, normalizeRoomCode } from './net/connection';
import { makeSecret, commitTo, checkReveal, combineSeed, seatsFromSeed } from './net/lobby';
import { ONLINE_SCENARIOS, applyOnlineScenario, applyTestBoard } from './dev/onlineScenarios';
import { NetMessage, DecisionKind } from './net/messages';
import { LOCAL_VERSION, formatVersion } from './version';
import { getReactAbilitySpec, getReactAbilityChoices, getReadiedAbility, buildReadiedUse } from './utils/readySpell';
import { TimedYesNoModal } from './components/TimedYesNoModal';
import { resolveEarthenShards } from './utils/passiveEffects';
import {
  applyAbilityStatuses,
  getUsableArmour,
  settleSharedArmour,
  applySelfArmourShare,
  applyCannotMoveThisTurn,
  canChooseUnitForTurn,
  expireTurnRestrictions,
  getUniversalMoveCost,
  MOVE_TAX,
  MOVE_TAX_REST_OF_TURN,
  isUnitMovementDisabled,
  hasSelfCannotMovePassive,
  CANNOT_MOVE,
  CANNOT_MOVE_NEXT_OWN_TURN_PENDING,
  MUST_MOVE_FIRST,
  getMustMoveFirstBlock,
  CANT_MOVE_SELF,
  applySelfCannotMove,
  TURN_DENIED,
  DRAW_TAX,
  MINDLESS,
  SELF_TURN_DENIED_PENDING,
  cannotUseExactCostStatus,

  getMoveBlockedMessage,
  hasColdFeetEffect,
  applyRemovePassives,
  ignoresReactEffects,
  ignoresPassives,
  applySelfReactImmunity,
  isSelfPlacementAbility,
  applySelfUntargetable,
  applySelfTimedPassives,
  isUntargetableBy,
  applyActionTax
} from './utils/turnRestrictions';
import {
  hasNoxiousBurstPassive,
  hasNoxiousBurstEffect,
  applyNoxiousBurst,
  getStartingApForTurn,
  consumeNoxiousBurstStatus,
  NOXIOUS_BURST
} from './utils/noxiousBurst';
import { getPathSpec, extendPath, validatePath, getSelfStraightLineMove, getChargeLineMove, getChargeLineChoices } from './utils/paths';
import {
  setBoardContext,
  getMatchTallies,
  setMatchTallies,
  recordKnockbackApplied,
  recordCardsDrawn,
  recordNonTokenDeath
} from './utils/boardContext';
import {
  dealPassiveDamage,
  PassiveDamage,
  getDamageTakenReactions,
  applyKillRewards,
  getDeathBlast,
  getKnockbackRiders,
  getMoveDamage,
  getMeleeHitSplash,
  getMeleeAttackAuraDamage,
  getTurnStartAdjacencyDamage,
  getUnscorchedHexes,
  getPullDestination,
  knockBackUnits,
  rotateUnitsAround,
  getAttackerArmourStrip,
  getMeleeTargetedAttackerKnockback,
  getMeleeTargetedSelfKnockback,
  getMeleeTargetedMoveTax,
  getAttackFreeMovePassive,
  countAttacksOnUnitThisTurn,
  getAfterAttackMove,
  logMoveDirections,
  getMovedThroughUnitArmour,
  getDrawReplacement
} from './utils/triggeredPassives';
import { evalAttackerCondition, markDamageCapUsed, attackBypassesAllArmour, evalDamageFormula, formulaDamageExceedsMax } from './utils/attackLogic';
import { getAttackerLootPassives, getArmourDamagedLootPassives, getProviderLoot } from './utils/attackLoots';
import { getAuraAbilityBlock, getAbilitiesUsedThisTurn, getSelfLockOf } from './utils/turnLimits';
import {
  applyUseLimitStatuses,
  addUseLimitStatus,
  applySelfKnockbackImmunity,
  applySelfCannotBeMoved,
  canUseReactEffects,
  CANNOT_USE_RANGED,
  ACTION_TAX,
  isPlaceBehindTargetAbility
} from './utils/turnRestrictions';
import { getExtraSameDirectionMove } from './utils/movementAbilities';
import { getAbilityRangePassiveBonus } from './utils/flowingStance';
import { getGrantedAllyAttack, getAllyAttackChoices } from './utils/multiStageAbilities';
import { STARTING_SCALE } from './utils/device';
import { compareCards } from './utils/cardSort';
import { COPYRIGHT_NOTICE } from './data/copyrightNotice';
import {
  hasFlowingStancePassive,
  isFlowingStanceActive,
  hasCephalopodReach,
  getEffectiveAbilityRange,
  isMeleeAttackAbility,
  isStatedMeleeAbility
} from './utils/flowingStance';
import { hasClass } from './utils/unitClasses';

// The newest set: the set of the last card in the card list (it names the current update, e.g. "Fury of the Skies")
const LATEST_SET = [...initialCardsData.cards].reverse().find((c) => c.set)?.set;

// How far the board tips back from facing straight up at the camera: lower looks down from higher, so the figures cover
// less of the tiles behind them (each unit is clicked by its tile)
const DEFAULT_PITCH = 24;
const DEFAULT_YAW = 0;    // Default yaw

// The rotate buttons step through these angles. The hexes are flat-topped, so at 0° an edge of each lies along the
// bottom of the screen, and a hexagon has an edge every 60°: 0° to 300° each bring the next edge flat to the screen
// (both players' starting angles, 0° and 180°, among them). 90° and 270° are the two side-on views, neither player's.
const YAW_STOPS = [0, 60, 90, 120, 180, 240, 270, 300];
const rotateYawToNextEdge = (yaw: number, direction: 1 | -1): number => {
  const y = ((yaw % 360) + 360) % 360;
  if (direction > 0) return YAW_STOPS.find((stop) => stop > y) ?? YAW_STOPS[0];
  return [...YAW_STOPS].reverse().find((stop) => stop < y) ?? YAW_STOPS[YAW_STOPS.length - 1];
};
const BASELINE_ZOOM = 100; // Baseline zoom is 100%
// Where the camera starts (and goes back to on Reset): a little below the middle, so the battlefield sits a little higher
// on the screen. Panning still reaches the same distance either way (MAX_CAMERA_PAN, from the middle).
const DEFAULT_CAMERA_PAN = { x: 0, y: 255 };

// Standee & Hand Hover Card Preview Component
const HoveredStandeeCardPreview: React.FC<{
  card: CardItem;
  customArtUrl?: string;
  preloadedCardImage?: string;
}> = ({ card, customArtUrl }) => {
  return (
    <CardPreview
      card={card}
      customArtUrl={customArtUrl}
    />
  );
};

type CardChoicePromptData = {
  title: string;
  message: string;
  options: { label: string; value: string; card?: CardItem; hex?: string }[];
  player?: PlayerId;
  // 'tile' | 'unit': the options with a hex are chosen by clicking them on the board (highlighted there)
  board?: 'tile' | 'unit';
};

export default function App() {
  const { cardImages } = useCardImages();
  const [cardsData, setCardsData] = useState(initialCardsData);
  const [selectedCardId, setSelectedCardId] = useState<string>('sentinel_knight');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'basic' | 'promote' | 'fusion' | 'tribute' | 'token'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  // The gallery's title, search and filter bar (stays at the top while scrolling; the arrow hides or shows it)
  // (hidden when the page loads, for a clean first look)
  const [isGalleryBarOpen, setIsGalleryBarOpen] = useState(false);
  // The top bar hidden in a match (its tab brings it back; it's always shown outside matches)
  const [isTopBarHidden, setIsTopBarHidden] = useState(false);
  // The match's big card (see FocusCardPanel): the hand card last hovered, or a unit hovered on the board while no unit
  // is taking the turn. Null: the unit taking the turn, if any.
  const [focusCard, setFocusCard] = useState<{ card: CardItem; owner?: PlayerId; onlyAbilityId?: string } | null>(null);
  // How tall the camera controls' contents are (0 while they're hidden): the panel they come out of is never shorter, so
  // neither gets squashed
  const cameraContentRef = useRef<HTMLDivElement>(null);
  const [cameraHeight, setCameraHeight] = useState(0);
  useLayoutEffect(() => {
    // (+ the box's padding and border)
    const h = cameraContentRef.current ? cameraContentRef.current.offsetHeight + 16 + 2 : 0;
    if (h !== cameraHeight) setCameraHeight(h);
  });
  // The height of the action menu (or, in setup, the setup controls) at the bottom right: the big card's column ends just
  // above it
  const actionMenuRef = useRef<HTMLDivElement>(null);
  const [actionMenuHeight, setActionMenuHeight] = useState(0);
  useLayoutEffect(() => {
    const el = actionMenuRef.current;
    if (!el) {
      setActionMenuHeight(0);
      return;
    }
    const update = () => setActionMenuHeight(el.offsetHeight);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  });
  // The version and set next to the title, behind a small arrow on their left (hidden at first, like the gallery bar)
  const [isVersionOpen, setIsVersionOpen] = useState(false);
  const [customArtMap, setCustomArtMap] = useState<Record<string, string>>({});
  const [activeTab, setActiveTab] = useState<'gallery' | 'deckbuilder' | 'play'>('gallery');
  const [hoveredCard, setHoveredCard] = useState<CardItem | null>(null);
  // The board unit being hovered, with its owner (an enemy's preview is outlined in red)
  // (onlyAbilityId: a unit off the board, shown with only the ability it's doing not greyed out, e.g. Bounce Up High)
  const [hoveredBoardUnit, setHoveredBoardUnit] = useState<{ card: CardItem; owner: PlayerId; onlyAbilityId?: string } | null>(null);
  const hoveredStandeeCard = hoveredCard;
  const setHoveredStandeeCard = setHoveredCard;
  // The other way round: hovering a full card (in the hand or the gallery) shows its standee in the preview area
  const [previewStandee, setPreviewStandee] = useState<{ card: CardItem; owner?: PlayerId } | null>(null);
  useEffect(() => setPreviewStandee(null), [activeTab]);

  // Deck Selection & Play Match State
  // The Play button first asks how to play (Hot Seat / Online), then Hot Seat goes on to deck selection
  const [isPlayModeOpen, setIsPlayModeOpen] = useState(false);
  const [isDeckSelectOpen, setIsDeckSelectOpen] = useState(false);
  const [activePlayDecks, setActivePlayDecks] = useState<{ player1: SelectableDeck; player2: SelectableDeck } | null>(null);

  // Coin Flip State (Rule 4)
  const [isCoinFlipOpen, setIsCoinFlipOpen] = useState(false);

  // Game Phase: 'setup' (Pregame Reinforcement Phase, Rule 5) vs 'playing' (Gameplay Turns, Rule 6)
  const [gamePhase, setGamePhase] = useState<'setup' | 'playing'>('setup');
  const [initialFirstPlayer, setInitialFirstPlayer] = useState<PlayerId>('player1');
  const [setupConsecutiveStarts, setSetupConsecutiveStarts] = useState(0);

  // Cycle tracking (Rule 5.2: Once per game during setup)
  const [p1HasCycled, setP1HasCycled] = useState(false);
  const [p2HasCycled, setP2HasCycled] = useState(false);
  const [isCycleModalOpen, setIsCycleModalOpen] = useState(false);

  // Turn System & Players State (Rule 6)
  const [activePlayer, setActivePlayer] = useState<PlayerId>('player1');
  const [turnCount, setTurnCount] = useState(1);
  const [consecutivePasses, setConsecutivePasses] = useState(0);
  const [lastTurnUnitIds, setLastTurnUnitIds] = useState<Record<PlayerId, string | null>>({ player1: null, player2: null });
  const [isTurnTransitioning, setIsTurnTransitioning] = useState(false);
  const [transitionPlayer, setTransitionPlayer] = useState<PlayerId>('player1');

  // Active unit taking the turn
  const [activeTurnUnitHex, setActiveTurnUnitHex] = useState<string | null>(null);
  const [draggedUnitHex, setDraggedUnitHex] = useState<string | null>(null);
  const [activeAbility, setActiveAbility] = useState<CardAbility | null>(null);
  const [multiStageState, setMultiStageState] = useState<MultiStageState | null>(null);
  // Tiles already chosen for an ability that creates a token on each of several target tiles (e.g. Trickery of Light)
  const [tokenTilesPicked, setTokenTilesPicked] = useState<string[]>([]);
  useEffect(() => {
    setTokenTilesPicked([]);
  }, [activeAbility]);
  // "Place the target on an empty tile surrounding this unit" (e.g. Drag and Drop): the unit chosen, while the tile to
  // place it on is being clicked on the board (the empty tiles around the unit using it are the only targets)
  const [dropCarry, setDropCarry] = useState<{ instanceId: string; name: string } | null>(null);
  useEffect(() => {
    setDropCarry(null);
  }, [activeAbility, activeTurnUnitHex]);
  // A number for each ability use: it goes up whenever a different ability (or the same one again, after being put down)
  // is being targeted, so all the damage one use deals shares a number (e.g. Scorching Tempo: "damages the same unit with
  // a second ability in a turn"; see markDamageDealtByActiveUnit)
  const abilityUseSerialRef = useRef<{ serial: number; ability: CardAbility | null }>({ serial: 0, ability: null });  {
    const inUse = activeAbility || multiStageState?.ability || null;
    if (inUse !== abilityUseSerialRef.current.ability) {
      abilityUseSerialRef.current = { serial: abilityUseSerialRef.current.serial + (inUse ? 1 : 0), ability: inUse };
    }
  }
  const [isMovingMode, setIsMovingMode] = useState<boolean>(false);
  // An ability with a choice of cost (e.g. cost [1, 2]) clicked on the big card: its costs are offered under it there
  const [costChoice, setCostChoice] = useState<CardAbility | null>(null);
  // (gone once an ability is being used, or another unit takes the turn)
  useEffect(() => {
    setCostChoice(null);
  }, [activeTurnUnitHex, activeAbility]);
  const [pendingMomentumCharge, setPendingMomentumCharge] = useState<{
    unitHex: string;
    nextHex: string;
    unit: BattlefieldUnit;
    apRemaining: number;
    sourceName?: string; // the passive offering it, when not Momentum Charge (e.g. Extreme Momentum)
  } | null>(null);
  // 8x6 Hexagonal Grid Earthy Terrain Colors
  const [hexColors, setHexColors] = useState<Record<string, string>>(() => generateEarthyHexColors());
  const [selectedHex, setSelectedHex] = useState<string | null>(null);

  // Board 3D Isometric View & Zoom State (Pitch locked to 35°, 45° step yaw)
  // Baseline zoom is 60%
  const boardPitch = DEFAULT_PITCH;
  const [boardYaw, setBoardYawState] = useState(DEFAULT_YAW);
  const [boardZoom, setBoardZoom] = useState(BASELINE_ZOOM);
  // Camera pan (screen pixels): the battlefield is drawn shifted the opposite way, so the view seems to move
  const [cameraPan, setCameraPan] = useState(DEFAULT_CAMERA_PAN);
  // A camera a player set up themselves on their turn (rotate, zoom, pan) is theirs: their later turns start with it
  // instead of the default view, until they press Reset. markCameraChange is called by the camera controls only, so the
  // game's own camera turns are never saved.
  type SavedCamera = { yaw: number; zoom: number; pan: { x: number; y: number } };
  const savedCamerasRef = useRef<Partial<Record<PlayerId, SavedCamera>>>({});
  const manualCameraChangeRef = useRef(false);
  const markCameraChange = () => {
    manualCameraChangeRef.current = true;
  };
  // The camera controls can be tucked away behind a small arrow, like the gallery bar and the version
  // (shown at first)
  const [isCameraOpen, setIsCameraOpen] = useState(true);
  // (open from the start: the game's notices are written there, see showNotification)
  const [isLogOpen, setIsLogOpen] = useState(true);
  const MAX_CAMERA_PAN = 900;
  const panCamera = (dx: number, dy: number) => {
    markCameraChange();
    setCameraPan((p) => ({
      x: Math.max(-MAX_CAMERA_PAN, Math.min(MAX_CAMERA_PAN, p.x + dx)),
      y: Math.max(-MAX_CAMERA_PAN, Math.min(MAX_CAMERA_PAN, p.y + dy))
    }));
  };
  // Which player this screen is: null in hot seat (both players), or 'player1'/'player2' online
  const [localPlayer, setLocalPlayer] = useState<PlayerId | null>(null);
  // The game's own camera turns (to the player whose turn it is, or to a defender deciding something). Online the
  // camera stays on this screen's side, so these do nothing; the rotate buttons still work.
  const setBoardYaw = (yaw: number) => {
    if (localPlayer) return;
    setBoardYawState(yaw);
  };
  const homeSide: PlayerId = localPlayer ?? activePlayer;
  useEffect(() => {
    if (localPlayer) setBoardYawState(localPlayer === 'player1' ? 0 : 180);
  }, [localPlayer]);
  const currentDefaultYaw = homeSide === 'player1' ? 0 : 180;
  // The angle the board is drawn at: boardYaw, but reached the shortest way round from where it was (the turn animates, and
  // 300° to 0° would otherwise spin back through 240°, 180°...: it goes on to 360° instead). Only how it's drawn;
  // boardYaw stays 0-359 everywhere else.
  const shownYawRef = useRef(boardYaw);
  const shownYaw = useMemo(() => {
    const prev = shownYawRef.current;
    const next = prev + ((((boardYaw - prev) % 360) + 540) % 360) - 180;
    shownYawRef.current = next;
    return next;
  }, [boardYaw]);
  useEffect(() => {
    if (!manualCameraChangeRef.current) return;
    manualCameraChangeRef.current = false;
    if (localPlayer) return;
    savedCamerasRef.current[activePlayer] = { yaw: boardYaw, zoom: boardZoom, pan: cameraPan };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardYaw, boardZoom, cameraPan]);
  const isRotated = boardYaw !== currentDefaultYaw || boardZoom !== BASELINE_ZOOM || cameraPan.x !== DEFAULT_CAMERA_PAN.x || cameraPan.y !== DEFAULT_CAMERA_PAN.y;

  // Battlefield background image, which the player cycles through (green arrows by the camera controls): the default
  // public/assets/art/background.png, then each set's background (its name as a file there, as on the cards), then no
  // image (black). One that can't be loaded shows as black. Only how it looks: each screen has its own.
  const BOARD_BACKGROUND_SRC = '/assets/art/background.png';
  const [bgImageSrc, setBgImageSrc] = useState<string | null>(null);
  const boardBackgroundChoices = useMemo(() => {
    const sets = Array.from(new Set(initialCardsData.cards.map((c) => c.set).filter((s): s is string => Boolean(s))));
    return [
      BOARD_BACKGROUND_SRC,
      ...sets.map((set) => getSetBackgroundPath({ set } as CardItem)).filter((p): p is string => Boolean(p)),
      null
    ];
  }, []);
  const [boardBackgroundIndex, setBoardBackgroundIndex] = useState(0);
  const cycleBoardBackground = (step: number) =>
    setBoardBackgroundIndex((i) => (i + step + boardBackgroundChoices.length) % boardBackgroundChoices.length);

  // Increases once per turn; turn-start passives are marked with it so they resolve only once in a turn
  const turnStartKeyRef = useRef(0);

  // Deterministic match randomness and ids (part of the saved game state): the same seed and the same actions always
  // give the same game, which online play relies on. Never use Math.random or Date.now for game results.
  const rngStateRef = useRef<number>(makeSeed());
  const nextInstanceIdRef = useRef(1);
  const matchRandom = (): number => {
    const r = nextRandom(rngStateRef.current);
    rngStateRef.current = r.state;
    return r.value;
  };
  // A unit or token id that is the same on every client replaying the same actions
  const newInstanceId = (prefix: string): string => {
    const n = nextInstanceIdRef.current;
    nextInstanceIdRef.current += 1;
    return `${prefix}_${n}`;
  };

  useEffect(() => {
    const src = boardBackgroundChoices[boardBackgroundIndex];
    if (!src) {
      setBgImageSrc(null);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => !cancelled && setBgImageSrc(src);
    img.onerror = () => !cancelled && setBgImageSrc(null);
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [boardBackgroundIndex, boardBackgroundChoices]);
  const boardBackgroundName = (() => {
    const src = boardBackgroundChoices[boardBackgroundIndex];
    if (!src) return 'No image';
    if (src === BOARD_BACKGROUND_SRC) return 'Default';
    return src.replace(/^.*\//, '').replace(/\.png$/, '').split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  })();

  // Player 1 & Player 2 Deck, Hand, Graveyard
  const [player1Hand, setPlayer1Hand] = useState<CardItem[]>([]);
  const [player1Deck, setPlayer1Deck] = useState<CardItem[]>([]);
  const [player1Graveyard, setPlayer1Graveyard] = useState<CardItem[]>([]);

  const [player2Hand, setPlayer2Hand] = useState<CardItem[]>([]);
  const [player2Deck, setPlayer2Deck] = useState<CardItem[]>([]);
  const [player2Graveyard, setPlayer2Graveyard] = useState<CardItem[]>([]);

  // Selected hand card index for deployment
  const [selectedHandIndex, setSelectedHandIndex] = useState<number | null>(null);
  const [draggedHandIndex, setDraggedHandIndex] = useState<number | null>(null);
  const [tributeSacrificeHexes, setTributeSacrificeHexes] = useState<string[]>([]);
  const [fusionSelectedHexes, setFusionSelectedHexes] = useState<string[]>([]);

  // Assist Ability State
  const [isAssistModalOpen, setIsAssistModalOpen] = useState(false);
  // While an Assist resolves, the deployed assist unit acts as the turn's unit for that one ability (through the
  // normal ability/attack code), then goes to the Graveyard and the turn returns to returnUnitHex.
  const [lockedAssist, setLockedAssist] = useState<{
    unitHex: string;
    unitInstanceId: string;
    card: CardItem;
    ability: CardAbility;
    returnUnitHex: string;
    returnUnitInstanceId: string;
    started: boolean; // the ability has been activated
  } | null>(null);
  const [pendingAssistDeployment, setPendingAssistDeployment] = useState<{
    card: CardItem;
    handIndex: number;
    ability: CardAbility;
  } | null>(null);

  // Field Notes State
  const [fieldNotesPending, setFieldNotesPending] = useState<{
    unitName: string;
    afterAp?: number;
  } | null>(null);

  // Units currently on the battlefield
  const [unitsOnBoard, setUnitsOnBoard] = useState<Record<string, BattlefieldUnit>>({});

  // Scorched Tiles (e.g. from Volatile Hexes or Echoing Incantation)
  const [scorchedTiles, setScorchedTiles] = useState<Record<string, { expiresOnTurnEndFor: PlayerId; casterPlayer: PlayerId; skipTurnEnds?: number }>>({});
  // Units off the board for a while (e.g. Bounce Up High), by the tile they come back down on (see AirborneUnit)
  const [airborneUnits, setAirborneUnits] = useState<Record<string, AirborneUnit>>({});
  const airborneUnitsRef = useRef(airborneUnits);
  airborneUnitsRef.current = airborneUnits;

  // Game End & Victory State (Rule 8)
  const [winner, setWinner] = useState<PlayerId | 'draw' | null>(null);
  // Rule 8.1.1: "Victory is not checked until at least 1 unit has been killed" (kept in a ref too, for checks made
  // within the same update)
  const [unitKilled, setUnitKilled] = useState(false);
  // ---- Endless (singleplayer, see game/endless.ts): the player (Player 1) against waves of computer units (Player 2) ----
  const [endlessMode, setEndlessMode] = useState(false);
  // The deck picker was opened for an Endless run
  const endlessDeckPickRef = useRef(false);
  const [isEndlessDeckSelect, setIsEndlessDeckSelect] = useState(false);
  // The wave in play (0 before the first one arrives)
  const [endlessWave, setEndlessWave] = useState(0);
  // The player's whole deck, shuffled back in every 10 waves
  const endlessDeckRef = useRef<CardItem[]>([]);
  const unitKilledRef = useRef(false);
  const [victoryReason, setVictoryReason] = useState<string>('');
  const [isVictoryOpen, setIsVictoryOpen] = useState(false);

  // Feedback Notification Message
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  // ---- Match log (online play, Phase 2): the readable record of the match, numbered without gaps. The turn handoff
  // carries the entries made since the last handoff; the snapshot, not the log, is what the game continues from.
  const [gameLog, setGameLog] = useState<LogEntry[]>([]);
  const gameLogRef = useRef<LogEntry[]>([]);
  const nextLogSeqRef = useRef(1);
  // (hidden: the text names cards only privateTo may see; others read publicText)
  type HiddenText = { privateTo: PlayerId; publicText: string };
  const appendLog = (kind: LogKind, text: string, player: PlayerId = activePlayer, turn: number = turnCount, hidden?: HiddenText) => {
    const entry: LogEntry = { seq: nextLogSeqRef.current, turn, player, kind, text, ...(hidden || {}) };
    nextLogSeqRef.current += 1;
    gameLogRef.current = [...gameLogRef.current, entry];
    setGameLog(gameLogRef.current);
  };
  const resetGameLog = () => {
    gameLogRef.current = [];
    nextLogSeqRef.current = 1;
    setGameLog([]);
  };

  // A short message over the battlefield for a few seconds (a newer one replaces it)
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashFeedback = (text: string) => {
    setFeedbackMessage(text);
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(() => setFeedbackMessage(null), 3000);
  };

  // (hidden: online, a message naming cards only one player may see shows its public wording on the other screen)
  // In a match (setup or play) notices go to the match log only, briefly (see utils/noticeText.ts): an instruction
  // (e.g. targeting) isn't logged at all; a refusal (why a click didn't work, e.g. "Cannot promote...") is logged for
  // the player who clicked only (it can name a card in their hand), and not on the Endless computer's turn (it tries
  // things). Before a match there's no log yet, so every notice shows over the battlefield.
  const showNotification = (msg: string, hidden?: HiddenText) => {
    const shownToThisScreen = (text: string, publicText?: string) =>
      hidden && localPlayer && hidden.privateTo !== localPlayer && publicText !== undefined ? publicText : text;
    if (gamePhase === 'setup' || gamePhase === 'playing') {
      const sorted = sortNotice(msg);
      if (sorted.kind === 'prompt') return;
      const publicSorted = hidden ? sortNotice(hidden.publicText) : null;
      if (sorted.kind === 'refusal') {
        if (endlessMode && activePlayer === ENDLESS_CPU) return;
        appendLog('note', sorted.text, activePlayer, turnCount, { privateTo: localPlayer ?? activePlayer, publicText: '' });
        return;
      }
      appendLog('note', sorted.text, activePlayer, turnCount, hidden ? { ...hidden, publicText: publicSorted!.text } : undefined);
      return;
    }
    flashFeedback(shownToThisScreen(msg, hidden?.publicText));
  };

  // Who decides a scry: its deck's owner, except Field Notes (whoever uses it, on either player's deck: player is then
  // the deck's owner)
  const scryDecider = (s: { player: PlayerId; isFieldNotes?: boolean }): PlayerId => (s.isFieldNotes ? activePlayer : s.player);

  // Audio state
  const [isMuted, setIsMuted] = useState(true);
  const [volume, setVolume] = useState(0.5);
  const [showVolumeDropdown, setShowVolumeDropdown] = useState(false);
  // The top bar's menu (gear) and the FAQ window it opens
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [isFaqOpen, setIsFaqOpen] = useState(false);
  // The news pop-up (see data/news.ts): open on the main screen when the app starts, unless the player ticked "Don't show
  // this again" for it (see isNewsHidden); the top bar's menu opens it again
  const [isNewsOpen, setIsNewsOpen] = useState(() => !isNewsHidden(CURRENT_NEWS.id));
  const [scryPending, setScryPending] = useState<{
    card: CardItem;
    player: PlayerId;
    unitName: string;
    isFieldNotes?: boolean;
    sourceTitle?: string;
    abilityName?: string;
    targetPlayer?: PlayerId;
    afterAp?: number;
  } | null>(null);
  const [researchPending, setResearchPending] = useState<{
    cards: CardItem[];
    player: PlayerId;
    sourceTitle: string;
    unitName: string;
    afterAp?: number;
    restOnTop?: boolean;
    offerReinforce?: boolean;
    unitHex?: string;
    drawsCard?: boolean; // the card is "drawn" (e.g. Foretell: "Draw one of them")
  } | null>(null);
  // Optional knockback immunity choice for the defending player (e.g. Hold the Gate)
  const [knockbackChoicePending, setKnockbackChoicePending] = useState<{
    hexId: string;
    defender: PlayerId;
    unitName: string;
    passive: CardPassive;
    attackerName: string;
    abilityName: string;
    tiles: number;
  } | null>(null);
  // The defender's answer, read when the attack click is replayed
  const knockbackDecisionRef = useRef<{ hexId: string; useImmunity: boolean } | null>(null);
  // In a multi-step attack the hit has already landed when the defender is asked: their answer runs this instead
  const knockbackChoiceCallbackRef = useRef<((useImmunity: boolean) => void) | null>(null);
  // Attacker's optional knockback (e.g. Deny Entry, Repulsion Spell): asked when the target is clicked
  const [attackKnockbackPrompt, setAttackKnockbackPrompt] = useState<{
    hexId: string;
    abilityName: string;
    targetName: string;
    message: string;
    options: { label: string; tiles: number }[]; // tiles 0 = no knockback
  } | null>(null);
  // Ready Spell (and any "ready an ability to interrupt with" react). A use of an ability is "committed" by its target
  // click, by activating an untargeted ability, or by choosing a non-attack promoted ability.
  type AbilityCommit =
    | { kind: 'hex'; hexId: string; abilityId: string; targetInstanceId?: string }
    | { kind: 'ability'; ability: CardAbility }
    | { kind: 'promoted'; promoted: CardAbility; parent: CardAbility }
    | { kind: 'move'; fromHex: string; toHex: string }
    | { kind: 'draw' };
  // Choosing which own ability to ready, as the ready ability is used
  const [readySpellChoice, setReadySpellChoice] = useState<{
    ability: CardAbility;
    cost: number;
    once: boolean;
    onAnyAction: boolean;
    options: CardAbility[];
  } | null>(null);
  // "Have [unit] use [ability]?" for an enemy with a readied ability, when the active player commits an ability
  const [readySpellPrompt, setReadySpellPrompt] = useState<{
    reactorHex: string;
    reactorInstanceId: string;
    reactorName: string;
    decider: PlayerId;
    abilityName: string;
    commit: AbilityCommit;
  } | null>(null);
  // Enemies already asked about the ability use being committed now (each is asked once per use)
  const readySpellAskedRef = useRef<{ key: string; asked: string[] } | null>(null);
  // While a readied ability interrupts: the reacting unit is the acting unit (as with an Assist), then the turn and the
  // interrupted ability's use are handed back
  const [readySpellReact, setReadySpellReact] = useState<{
    reactorHex: string;
    reactorInstanceId: string;
    reactorOwner: PlayerId;
    ability: CardAbility;
    started: boolean;
    returnPlayer: PlayerId;
    returnUnitInstanceId: string | null;
    savedAbility: CardAbility | null;
    savedMultiStage: MultiStageState | null;
    commit: AbilityCommit;
  } | null>(null);
  // The interrupted use, resumed once the turn is handed back
  const [readySpellResume, setReadySpellResume] = useState<{ commit: AbilityCommit; returnUnitInstanceId: string; player: PlayerId } | null>(null);
  // "The second hit may target a different unit" (e.g. Cloven Crash): asked when the first target is clicked.
  // Choosing the same target replays the click as a normal attack; a different one goes to a target pick.
  const [splitHitPrompt, setSplitHitPrompt] = useState<{ hexId: string; abilityName: string; targetName: string; candidates: string[] } | null>(null);
  // A choice a card asks for mid-ability (e.g. which attack Roar of the Pride's unit uses, Critical Forecast's ability)
  // An option may be a card (card: the choice shows the cards themselves, e.g. Reassemble's discard), or a tile or unit
  // on the board (hex: with board set, the choice is made by clicking it there, e.g. Reassemble's tile); others are buttons
  const [cardChoicePrompt, setCardChoicePrompt] = useState<CardChoicePromptData | null>(null);
  const cardChoiceCallbackRef = useRef<((value: string) => void) | null>(null);
  // (a choice asked while another is open waits its turn, e.g. several Reassembles, or Spirits' Protection after a loot)
  // (player: who answers it, when that isn't the player taking the turn, e.g. Reassemble on the opponent's turn)
  const cardChoiceQueueRef = useRef<{ prompt: CardChoicePromptData; onChoose: (value: string) => void }[]>([]);
  // Choices scheduled to be asked shortly (e.g. Spirits' Protection once the attack's damage has rendered)
  const deferredChoicesRef = useRef(0);
  const askCardChoice = (
    prompt: CardChoicePromptData,
    onChoose: (value: string) => void
  ) => {
    if (cardChoiceCallbackRef.current) {
      cardChoiceQueueRef.current.push({ prompt, onChoose });
      return;
    }
    cardChoiceCallbackRef.current = onChoose;
    setCardChoicePrompt(prompt);
  };
  // The open card choice is answered (by a click here, or by the other player's answer online)
  const answerCardChoice = (value: string) => {
    const cb = cardChoiceCallbackRef.current;
    const answered = cardChoicePrompt;
    cardChoiceCallbackRef.current = null;
    setCardChoicePrompt(null);
    if (answered) appendLog('choice', `${answered.title}: ${answered.options.find((o) => o.value === value)?.label ?? value}`, answered.player ?? activePlayer);
    cb?.(value);
    // Then the next waiting choice (after any follow-up choice this one asks for)
    setTimeout(() => {
      if (cardChoiceCallbackRef.current) return;
      const waiting = cardChoiceQueueRef.current.shift();
      if (waiting) askCardChoice(waiting.prompt, waiting.onChoose);
    });
  };
  const splitHitDecisionRef = useRef<{ abilityId: string; hexId: string } | null>(null);
  // The attacker's answer; kept until the attack resolves (a Hold the Gate prompt may replay the click again).
  // originHex is the tile the knockback pushes away from (the last path step for a ranged attack).
  const attackKnockbackDecisionRef = useRef<{
    abilityId: string;
    hexId: string;
    apply: boolean;
    tiles: number;
    originHex?: string;
  } | null>(null);
  // An attack click to replay after the next render (once path drawing state has cleared)
  const [pendingAttackReplayHex, setPendingAttackReplayHex] = useState<string | null>(null);
  // Bumped when an attack switches passives off (e.g. Silencing Strike); they come back on after that render commits,
  // so passive checks inside the attack's queued board updates also see them off
  const [passiveSuppressionTick, setPassiveSuppressionTick] = useState(0);
  useEffect(() => {
    if (passiveSuppressionTick > 0) clearPassiveSuppression();
  }, [passiveSuppressionTick]);
  // Reveal the top cards of your deck, then put each back on top or on the bottom in any order (e.g. Scroll-Bound Strike).
  // Each card is decided with the scry popup; if several go to the same place, their order is picked with the card-choice popup.
  type DeckArrangeState = {
    player: PlayerId;
    unitName: string;
    abilityName: string;
    afterAp?: number;
    cards: CardItem[]; // revealed cards, top first
    index: number; // next card to decide top/bottom for
    // The lists below hold positions in `cards` (two copies of a card can be the same object)
    tops: number[];
    bottoms: number[];
    orderedTops: number[]; // picked from the top down
    orderedBottoms: number[]; // picked from the very bottom up
  };
  const [deckArrangePending, setDeckArrangePending] = useState<DeckArrangeState | null>(null);
  // A provider ability that uses several promoted abilities in a row (e.g. Dual Casting, Guard the Payload, Villainous Combo)
  const [providerChain, setProviderChain] = useState<ProviderChainState | null>(null);
  // A move-through passive's extra move (e.g. Rabble Rouse). mustMove: the unit is passing through an enemy on
  // throughHex and has to land on one of the choices; otherwise it's optional and times out after 4 seconds.
  const [pendingRabbleMove, setPendingRabbleMove] = useState<{
    unitInstanceId: string;
    unitHex: string; // where the unit actually is on the board
    throughHex?: string; // the enemy's tile it is passing through
    choices: string[];
    mustMove: boolean;
    apRemaining: number;
    passiveName: string;
    // Night-Adder's Path: a unit on the chosen tile is knocked back 1 first, then it moves there if the tile is empty
    knockbackOccupant?: boolean;
    // "...then move this unit to an empty surrounding tile for free, then you loot 2" (e.g. Pirate's Curse)
    lootAfterLanding?: number;
    // More free tiles to offer after this one (e.g. Burning Trail: 2 additional tiles), and whether scorched tiles
    // hurt it while doing so
    moreTiles?: number;
    scorchImmune?: boolean;
  } | null>(null);
  const [rabbleSecondsLeft, setRabbleSecondsLeft] = useState(4);
  // A free Move granted by an ability (e.g. Shadow Cast: "Then, this unit may move 1 tile for free")
  // mustMove: the move is part of the ability (e.g. Shifting Strike: "Move 1 tile for free, then..."): no Skip
  const [pendingFreeMove, setPendingFreeMove] = useState<{ unitInstanceId: string; sourceName: string; mustMove?: boolean } | null>(null);
  // "At the start of your next turn, the unit chosen to take that turn may move 1 tile for free" (e.g. Underfoot Gust):
  // the ability that gave it, waiting for each player's next turn
  const [nextTurnFreeMove, setNextTurnFreeMove] = useState<Record<PlayerId, string | null>>({ player1: null, player2: null });
  // A provider chain's instant (untargeted) step, resolved once the provider's payment has rendered
  const [pendingChainInstant, setPendingChainInstant] = useState<CardAbility | null>(null);
  // A free ability to target once the pending free move is made or skipped (e.g. Shifting Strike: move, then attack)
  const abilityAfterFreeMoveRef = useRef<CardAbility | null>(null);
  // Mid-turn Reinforce granted by an ability (e.g. Foretell). The acting unit keeps its turn.
  const [abilityReinforcePending, setAbilityReinforcePending] = useState<{
    card: CardItem;
    unitHex: string;
    afterAp?: number;
    sourceTitle: string;
  } | null>(null);
  type LootPendingState = {
    player: PlayerId;
    count: number;
    sourceTitle: string;
    unitName: string;
    unitHex?: string;
    drawnCards: CardItem[];
    afterAp?: number;
    postLootCallback?: () => void;
  };
  type QueuedLoot = {
    player: PlayerId;
    amount: number;
    sourceTitle: string;
    unitName: string;
    opts?: {
      unitHex?: string;
      afterAp?: number;
      postLootCallback?: () => void;
    };
  };
  const [lootPending, setLootPending] = useState<LootPendingState | null>(null);
  const activeLootRef = useRef<LootPendingState | null>(null);
  const lootQueueRef = useRef<QueuedLoot[]>([]);
  // Popups triggered at the same moment (a loot, a reveal, a defender's scry, ...) wait here so only one shows at a time.
  // The player taking the turn resolves theirs first; when one player has several, they choose the order.
  type PopupContext = { p1Deck: CardItem[]; p2Deck: CardItem[]; p1Hand: CardItem[]; p2Hand: CardItem[] };
  type QueuedPopup = {
    key: number;
    decider: PlayerId; // the player who makes this popup's choice
    turnPlayer: PlayerId; // whose turn it was when it triggered
    label: string; // shown when the decider chooses the order
    // Builds and opens the popup from the decks and hands as they are when it opens (an earlier popup may have changed them)
    open: (ctx: PopupContext) => void;
  };
  const [popupQueue, setPopupQueue] = useState<QueuedPopup[]>([]);
  const popupKeyRef = useRef(0);
  const [popupOrderChoice, setPopupOrderChoice] = useState<{ decider: PlayerId; options: QueuedPopup[] } | null>(null);
  // A popup that ends the turn when it closes asks for it here; the turn ends once every queued popup is done
  const turnEndAfterPopupsRef = useRef(false);
  const [turnEndRequestTick, setTurnEndRequestTick] = useState(0);
  // The camera was turned to a non-turn player for their popups; it turns back once the queue is empty
  const popupYawChangedRef = useRef(false);
  const [facelessKingPendingChoice, setFacelessKingPendingChoice] = useState<{
    unitHex: string;
    unitName: string;
    promotedCards: CardItem[];
    nextAction: () => void;
  } | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const volumeDropdownRef = useRef<HTMLDivElement>(null);
  const gameMenuRef = useRef<HTMLDivElement>(null);

  // A click anywhere outside the menu closes it
  useEffect(() => {
    if (!isGameMenuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (gameMenuRef.current && !gameMenuRef.current.contains(e.target as HTMLElement)) setIsGameMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isGameMenuOpen]);

  useEffect(() => {
    const audio = new Audio('/assets/music/music.mp3');
    audio.loop = true;
    audio.volume = 0.5;
    audioRef.current = audio;

    return () => {
      audio.pause();
      audio.src = '';
    };
  }, []);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (volumeDropdownRef.current && !volumeDropdownRef.current.contains(e.target as HTMLElement)) {
        setShowVolumeDropdown(false);
      }
    };
    if (showVolumeDropdown) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [showVolumeDropdown]);

  // The volume button turns the music on (opening the volume slider) and off (closing it)
  const handleVolumeButtonClick = () => {
    if (isMuted) {
      setIsMuted(false);
      setShowVolumeDropdown(true);
      if (audioRef.current) {
        audioRef.current.volume = volume > 0 ? volume : 0.5;
        audioRef.current.play().catch((err) => {
          console.warn('Audio playback error:', err);
        });
      }
    } else {
      setIsMuted(true);
      setShowVolumeDropdown(false);
      if (audioRef.current) audioRef.current.pause();
    }
  };

  const handleSliderChange = (newVal: number) => {
    setVolume(newVal);
    if (newVal === 0) {
      setIsMuted(true);
      if (audioRef.current) audioRef.current.pause();
    } else {
      setIsMuted(false);
      if (audioRef.current) {
        audioRef.current.volume = newVal;
        if (audioRef.current.paused) audioRef.current.play().catch(() => {});
      }
    }
  };

  // All valid cards
  const allCardList = useMemo(() => {
    const list: CardItem[] = [];
    const seenIds = new Set<string>();

    const addUnique = (c: CardItem) => {
      if (c && c.id && !seenIds.has(c.id)) {
        seenIds.add(c.id);
        list.push(c);
      }
    };

    if (cardsData.cards && Array.isArray(cardsData.cards)) {
      cardsData.cards.forEach(addUnique);
    }
    return list;
  }, [cardsData]);
  // The cards players can see and build with: all but those sitting out for now (e.g. a unit held back for a later set)
  const playableCardList = useMemo(() => allCardList.filter((c) => !c.sittingOut), [allCardList]);

  // Active Hand depending on active player
  const activeHand = activePlayer === 'player1' ? player1Hand : player2Hand;
  // The hand on show (online: always this screen's own; hot seat: the player taking the turn), and the other one
  const shownHandPlayer: PlayerId = localPlayer ?? activePlayer;
  const shownHand = shownHandPlayer === 'player1' ? player1Hand : player2Hand;
  const hiddenHandPlayer: PlayerId = shownHandPlayer === 'player1' ? 'player2' : 'player1';
  const hiddenHandCount = (hiddenHandPlayer === 'player1' ? player1Hand : player2Hand).length;
  // Whether the unit taking the turn has done anything yet (until then the player may still switch to another unit, or
  // to placing a card from hand)
  const unitHasActed = (u: BattlefieldUnit | null | undefined): boolean =>
    Boolean(
      u &&
        (u.currentAp < (u.turnStartingAp ?? u.card.ap) ||
          u.usedUniversalDrawThisTurn ||
          u.lockedIn ||
          getAttacksUsedThisTurn(u) > 0 ||
          u.movedThisTurn ||
          Object.values(u.usedTurnCounts || {}).some((n) => n > 0))
    );
  const activeDeck = activePlayer === 'player1' ? player1Deck : player2Deck;

  // Filtered cards for Gallery
  // The gallery lists the tokens after the real cards (for viewing only: decks use playableCardList too)
  const galleryCards = useMemo(() => [...playableCardList, ...getTokenGalleryCards(cardsData)], [playableCardList, cardsData]);
  // Listed newest set first, then basic units, promotes, tributes and fusions, alphabetical within each; fairies
  // together after every other unit, and tokens last (see utils/cardSort)
  const filteredCards = useMemo(() => {
    return galleryCards.filter((card) => {
      if (categoryFilter === 'token' && card.type !== 'token') return false;
      if (categoryFilter === 'basic' && !card.basic) return false;
      if (categoryFilter === 'promote' && card.reinforce?.mode !== 'promote') return false;
      if (categoryFilter === 'fusion' && card.reinforce?.mode !== 'fusion') return false;
      if (categoryFilter === 'tribute' && card.reinforce?.mode !== 'tribute') return false;

      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesName = card.name.toLowerCase().includes(query);
        const matchesId = card.id.toLowerCase().includes(query);
        const matchesAbility = card.abilities?.some((a) =>
          a.name.toLowerCase().includes(query) || a.text.toLowerCase().includes(query)
        );
        const matchesPassive = card.passives?.some((p) =>
          p.name.toLowerCase().includes(query) || p.text.toLowerCase().includes(query)
        );
        return matchesName || matchesId || matchesAbility || matchesPassive;
      }
      return true;
    }).sort((a, b) => compareCards(a, b, { bySet: true }));
  }, [galleryCards, categoryFilter, searchQuery]);

  // Setup match once both players' decks are chosen -> Triggers Coin Flip (Rule 4)
  // (seed: online, the seed both players agreed on in the lobby; hot seat makes its own)
  const handleDecksSelected = (decks: { player1: SelectableDeck; player2: SelectableDeck }, seed?: number) => {
    setActivePlayDecks(decks);
    setIsDeckSelectOpen(false);

    // A new match starts its own random sequence and id counter (online, from the seed both players agreed on)
    rngStateRef.current = seed ?? makeSeed();
    nextInstanceIdRef.current = 1;
    turnStartKeyRef.current = 0;

    // Shuffle each player's chosen deck and deal their opening hand
    const p1Cards = shuffleWith(decks.player1.cardList, matchRandom);
    setPlayer1Hand(p1Cards.slice(0, 7));
    setPlayer1Deck(p1Cards.slice(7));
    setPlayer1Graveyard([]);

    const endless = endlessDeckPickRef.current;
    endlessDeckPickRef.current = false;
    setEndlessMode(endless);
    setEndlessWave(0);
    endlessDeckRef.current = endless ? decks.player1.cardList : [];
    endlessRoundResetRef.current = new Set();
    if (endless) {
      // (the computer never uses cards: no hand, no deck)
      setPlayer2Hand([]);
      setPlayer2Deck([]);
      setLocalPlayer(ENDLESS_PLAYER);
    } else {
      const p2Cards = shuffleWith(decks.player2.cardList, matchRandom);
      setPlayer2Hand(p2Cards.slice(0, 7));
      setPlayer2Deck(p2Cards.slice(7));
    }
    setPlayer2Graveyard([]);

    resetMatchRecord();
    setUnitsOnBoard({});
    // (a new match's tiles start unscorched: nothing carries over from the last one)
    setScorchedTiles({});
    setAirborneUnits({});
    setSelectedHandIndex(null);
    setDraggedHandIndex(null);
    setSelectedHex(null);
    setActiveTurnUnitHex(null);
    setDraggedUnitHex(null);
    setActiveAbility(null);
    setConsecutivePasses(0);
    setLastTurnUnitIds({ player1: null, player2: null });
    setNextTurnFreeMove({ player1: null, player2: null });
    setWinner(null);
    setUnitKilled(false);
    unitKilledRef.current = false;
    setIsVictoryOpen(false);
    setLockedAssist(null);
    setPendingAssistDeployment(null);
    setPendingMomentumCharge(null);
    setFieldNotesPending(null);
    setScryPending(null);
    setPopupQueue([]);
    setPopupOrderChoice(null);
    turnEndAfterPopupsRef.current = false;
    popupYawChangedRef.current = false;
    setIsAssistModalOpen(false);

    // Reset setup states
    setGamePhase('setup');
    setSetupConsecutiveStarts(0);
    setP1HasCycled(false);
    setP2HasCycled(false);

    setHexColors(generateEarthyHexColors(matchRandom));
    setBoardYaw(DEFAULT_YAW);
    setBoardZoom(BASELINE_ZOOM);
    setCameraPan(DEFAULT_CAMERA_PAN);
    savedCamerasRef.current = {};
    // Each match starts on a random battlefield background (any picture, not the plain black); the arrows by the camera
    // controls still change it. Only how it looks, and each screen has its own, so it isn't the match's seeded randomness.
    const pictureChoices = boardBackgroundChoices.map((src, i) => (src ? i : -1)).filter((i) => i >= 0);
    if (pictureChoices.length > 0) setBoardBackgroundIndex(pictureChoices[Math.floor(Math.random() * pictureChoices.length)]);

    setActiveTab('play');
    if (endless) {
      // Endless: no coin flip, the player goes first
      setIsCoinFlipOpen(false);
      handleCoinFlipComplete(ENDLESS_PLAYER);
      return;
    }
    // Open Coin Flip per Rule 4
    setIsCoinFlipOpen(true);
  };

  // Complete Coin Flip (Rule 4) -> Enter Pregame Reinforcement Phase (Rule 5)
  const handleCoinFlipComplete = (firstPlayer: PlayerId) => {
    // (both screens resolve the flip themselves: the first player taking over isn't a handoff)
    lastSetupPlayerRef.current = firstPlayer;
    setIsCoinFlipOpen(false);
    setInitialFirstPlayer(firstPlayer);
    setActivePlayer(firstPlayer);
    // Start camera at player 2 perspective if they are moving first (Rule 4/5)
    setBoardYaw(firstPlayer === 'player1' ? 0 : 180);
    setGamePhase('setup');
    setSetupConsecutiveStarts(0);
    setP1HasCycled(false);
    setP2HasCycled(false);
    setTurnCount(1);
    setMatchTallies(null);
    showNotification(`${firstPlayer === 'player1' ? 'Player 1' : 'Player 2'} won the coin flip and chose to go first! Pregame Reinforcement Phase begins (Rule 5).`);
  };

  // Handle "Start Game" action during pregame reinforcement setup (Rule 5)
  const handleSetupStartClick = () => {
    const nextStarts = setupConsecutiveStarts + 1;
    setSetupConsecutiveStarts(nextStarts);

    if (nextStarts >= 2) {
      // Both players agreed to start in a row!
      setGamePhase('playing');
      setActivePlayer(initialFirstPlayer);
      setBoardYaw(initialFirstPlayer === 'player1' ? 0 : 180);
      setTurnCount(1);
      setTransitionPlayer(initialFirstPlayer);
      setIsTurnTransitioning(true);

      // Pre-apply turn-start passives for Turn 1 immediately so units have their armour/heals ready
      turnStartKeyRef.current += 1;
      const firstTurnKey = turnStartKeyRef.current;
      setUnitsOnBoard((prevUnits) => {
        const { updatedUnits, logMessages } = applyTurnStartPassives(prevUnits, initialFirstPlayer, firstTurnKey);
        showNotification(
          logMessages.length > 0
            ? `Both players agreed to start! Gameplay begins! ${logMessages.join(' • ')}`
            : "Both players agreed to start! Pregame setup ends and gameplay begins!"
        );
        return updatedUnits;
      });
    } else {
      const next: PlayerId = activePlayer === 'player1' ? 'player2' : 'player1';
      setActivePlayer(next);
      setBoardYaw(next === 'player1' ? 0 : 180);
      showNotification(`${activePlayer === 'player1' ? 'Player 1' : 'Player 2'} chose Start! If ${next === 'player1' ? 'Player 1' : 'Player 2'} also chooses Start in a row, the game will begin.`);
    }
  };

  // Handle Cycle action during setup (Rule 5.2: Put chosen cards on bottom of deck, draw that many)
  const handleConfirmCycle = (selectedIndices: number[]) => {
    setIsCycleModalOpen(false);
    if (selectedIndices.length === 0) return;

    playCardDrawSound();

    // Draw exactly as many cards as were actually put back (a stale index past the end of the hand puts back nothing)
    if (activePlayer === 'player1') {
      const cycledCards: CardItem[] = [];
      const remainingHand: CardItem[] = [];
      player1Hand.forEach((card, idx) => {
        if (selectedIndices.includes(idx)) {
          cycledCards.push(card);
        } else {
          remainingHand.push(card);
        }
      });

      const count = cycledCards.length;
      // Draw new cards from the top of the current deck
      const drawnCards = player1Deck.slice(0, count);
      // Place all cycled cards onto the bottom of the deck
      const finalDeck = [...player1Deck.slice(count), ...cycledCards];

      setPlayer1Hand([...remainingHand, ...drawnCards]);
      setPlayer1Deck(finalDeck);
      setP1HasCycled(true);
    } else {
      const cycledCards: CardItem[] = [];
      const remainingHand: CardItem[] = [];
      player2Hand.forEach((card, idx) => {
        if (selectedIndices.includes(idx)) {
          cycledCards.push(card);
        } else {
          remainingHand.push(card);
        }
      });

      const count = cycledCards.length;
      // Draw new cards from the top of the current deck
      const drawnCards = player2Deck.slice(0, count);
      // Place all cycled cards onto the bottom of the deck
      const finalDeck = [...player2Deck.slice(count), ...cycledCards];

      setPlayer2Hand([...remainingHand, ...drawnCards]);
      setPlayer2Deck(finalDeck);
      setP2HasCycled(true);
    }

    setSetupConsecutiveStarts(0);
    const next: PlayerId = activePlayer === 'player1' ? 'player2' : 'player1';
    setActivePlayer(next);
    setBoardYaw(next === 'player1' ? 0 : 180);
    showNotification(`Cycled ${selectedIndices.length} card(s) to the bottom of the deck and drew ${selectedIndices.length} new card(s) from the top! It is now ${next === 'player1' ? 'Player 1' : 'Player 2'}'s setup turn.`);
  };

  const resetToOriginalPerspective = () => {
    setBoardYawState(currentDefaultYaw);
    setBoardZoom(BASELINE_ZOOM);
    setCameraPan(DEFAULT_CAMERA_PAN);
    delete savedCamerasRef.current[activePlayer];
  };

  // Check victory condition (Rule 8)
  const checkVictory = (currentUnits: Record<string, BattlefieldUnit>) => {
    // (a unit being carried, by a carriesUnitOnTile passive, is still its owner's)
    // (and so is a unit off the board for a while, e.g. Bounce Up High)
    const units = [
      ...Object.values(currentUnits).flatMap((u) => (u.carriedUnit ? [u, u.carriedUnit.unit] : [u])),
      ...Object.values(airborneUnitsRef.current)
        .map((a) => a.unit)
        .filter((a) => !Object.values(currentUnits).some((u) => u.instanceId === a.instanceId))
    ];
    const p1Units = units.filter((u) => u.owner === 'player1' && !u.card.isWall && u.card.type !== 'token');
    const p2Units = units.filter((u) => u.owner === 'player2' && !u.card.isWall && u.card.type !== 'token');

    // Rule 8.1.1: victory is not checked until at least 1 unit has been killed. Checks are made right after units are
    // defeated, so a unit (token or not) that was in play and is gone from this board, and not carried or engulfed by
    // another unit, counts as killed.
    if (!unitKilledRef.current) {
      const stillThere = new Set(units.map((u) => u.instanceId));
      Object.values(currentUnits).forEach((u) => {
        if (u.engulfedCard) stillThere.add(`engulfed:${u.engulfedCard.id}`);
      });
      const gone = Object.values(unitsOnBoard).some(
        (u) => !stillThere.has(u.instanceId) && !leftPlayAliveRef.current.has(u.instanceId) && !u.card.isWall
      );
      if (!gone) return;
      unitKilledRef.current = true;
      setUnitKilled(true);
    }
    if (endlessMode) {
      if (p1Units.length === 0) {
        const cleared = Math.max(0, endlessWave - 1);
        setWinner(ENDLESS_CPU);
        setVictoryReason(
          `Your last unit fell during wave ${endlessWave}. You cleared ${cleared} wave${cleared === 1 ? '' : 's'}.`
        );
        setIsVictoryOpen(true);
      }
      return;
    }
    {
      if (p1Units.length === 0 && p2Units.length > 0) {
        setWinner('player2');
        setVictoryReason('Player 1 has no non-token units left on the board.');
        setIsVictoryOpen(true);
        return;
      }
      if (p2Units.length === 0 && p1Units.length > 0) {
        setWinner('player1');
        setVictoryReason('Player 2 has no non-token units left on the board.');
        setIsVictoryOpen(true);
        return;
      }
      if (p1Units.length === 0 && p2Units.length === 0 && units.length > 0) {
        setWinner('draw');
        setVictoryReason('Both players have no non-token units left on the board.');
        setIsVictoryOpen(true);
        return;
      }
    }
  };

  // Leader of the Bunch passive dynamic HP sync
  // Dynamically checks the number of friendly units surrounding the unit with the passive every time a unit moves or board changes.
  // The unit with the passive has an updating HP increase of 1 per surrounding friendly unit (goes back down if the unit moves away from surrounding tiles).
  useEffect(() => {
    let hasChange = false;
    for (const [hex, unit] of Object.entries(unitsOnBoard)) {
      // (also extra HP from an attached card, e.g. Fortifying Harmony, gained or lost)
      const attachHp = getAttachMaxHpBonus(unit);
      if (hasLeaderOfTheBunch(unit) || attachHp > 0 || unit.baseMaxHp !== undefined) {
        const baseHp = unit.baseMaxHp ?? allCardList.find((c) => c.id === unit.card.id)?.hp ?? unit.card.hp;
        const surroundingCount = hasLeaderOfTheBunch(unit) ? getSurroundingFriendlyCount(hex, unit.owner, unitsOnBoard, unit.instanceId) : 0;
        const expectedHp = baseHp + surroundingCount + attachHp;
        if (unit.card.hp !== expectedHp || unit.baseMaxHp !== baseHp) {
          hasChange = true;
          break;
        }
      }
    }
    if (hasChange) {
      setUnitsOnBoard((prev) => {
        const syncRes = syncLeaderOfTheBunch(prev, allCardList);
        syncRes.logMessages.forEach((msg) => showNotification(msg));
        syncRes.defeatedUnits.forEach((defUnit) => {
          delete syncRes.updatedBoard[defUnit.hexId];
          if (defUnit.card.type !== 'token') {
            if (defUnit.owner === 'player1') {
              setPlayer1Graveyard((g) => [...g, defUnit.card]);
            } else {
              setPlayer2Graveyard((g) => [...g, defUnit.card]);
            }
          }
          showNotification(`👑 ${defUnit.card.name} lost its bonus HP and succumbed to its wounds!`);
        });
        checkVictory(syncRes.updatedBoard);
        return syncRes.updatedBoard;
      });
    }
  }, [unitsOnBoard, allCardList]);

  // Cards attached to a unit (e.g. the fairies) go to their owner's graveyard when that unit leaves play. They stay
  // while they are on any unit on the board (a promoted or fused unit keeps them), so this compares the attached cards
  // on the board before and after each change. Only this screen's own play counts (not a loaded board).
  const attachedTrackRef = useRef<{ counts: Map<CardItem, { owner: PlayerId; n: number }>; gen: number; turn: number }>({
    counts: new Map(),
    gen: 0,
    turn: 0
  });
  const attachLoadGenRef = useRef(0);
  useEffect(() => {
    const counts = new Map<CardItem, { owner: PlayerId; n: number }>();
    const add = (u: BattlefieldUnit) =>
      (u.attachedCards || []).forEach((c) => counts.set(c, { owner: u.owner, n: (counts.get(c)?.n || 0) + 1 }));
    Object.values(unitsOnBoard).forEach((u) => {
      add(u);
      if (u.carriedUnit) add(u.carriedUnit.unit);
    });
    const prev = attachedTrackRef.current;
    if (prev.gen === attachLoadGenRef.current && gamePhase === 'playing' && turnCount >= prev.turn) {
      const gone: Record<PlayerId, CardItem[]> = { player1: [], player2: [] };
      prev.counts.forEach((v, card) => {
        for (let i = counts.get(card)?.n || 0; i < v.n; i++) gone[v.owner].push(card);
      });
      if (gone.player1.length) setPlayer1Graveyard((g) => [...g, ...gone.player1]);
      if (gone.player2.length) setPlayer2Graveyard((g) => [...g, ...gone.player2]);
      const names = [...gone.player1, ...gone.player2].map((c) => c.name);
      if (names.length) showNotification(`🧚 ${names.join(', ')} went to the graveyard with the unit ${names.length > 1 ? 'they were' : 'it was'} attached to.`);
    }
    attachedTrackRef.current = { counts, gen: attachLoadGenRef.current, turn: turnCount };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unitsOnBoard]);

  // A card in a graveyard is its printed card: extra max HP it had in play (e.g. Leader of the Bunch, an attached
  // Fortifying Harmony) is gone
  useEffect(() => {
    const restore = (g: CardItem[]) => {
      let changed = false;
      const out = g.map((c) => {
        const printed = allCardList.find((x) => x.id === c.id);
        if (printed && printed.hp !== c.hp) {
          changed = true;
          return { ...c, hp: printed.hp };
        }
        return c;
      });
      return changed ? out : g;
    };
    if (restore(player1Graveyard) !== player1Graveyard) setPlayer1Graveyard(restore);
    if (restore(player2Graveyard) !== player2Graveyard) setPlayer2Graveyard(restore);
  }, [player1Graveyard, player2Graveyard, allCardList]);

  // Units healed this turn (their damage went down), for "if that unit is damaged and was not healed this turn"
  // (e.g. Mending Harmony). Read at the end of the turn; a loaded board starts over.
  const healedThisTurnRef = useRef<{ turn: number; gen: number; ids: Set<string>; damage: Map<string, number> }>({
    turn: 0,
    gen: 0,
    ids: new Set(),
    damage: new Map()
  });
  useEffect(() => {
    const t = healedThisTurnRef.current;
    const fresh = t.gen !== attachLoadGenRef.current;
    if (t.turn !== turnCount || fresh) t.ids = new Set();
    Object.values(unitsOnBoard).forEach((u) => {
      const before = t.damage.get(u.instanceId);
      if (!fresh && before !== undefined && u.damageCounters < before) t.ids.add(u.instanceId);
    });
    healedThisTurnRef.current = {
      turn: turnCount,
      gen: attachLoadGenRef.current,
      ids: t.ids,
      damage: new Map(Object.values(unitsOnBoard).map((u) => [u.instanceId, u.damageCounters]))
    };
  }, [unitsOnBoard, turnCount]);

  // "At the start of each of your turns, look at the top card of your deck. You may put it on the bottom of your deck"
  // (e.g. Prescient Harmony, attached): asked once the new turn has started on this screen (see
  // handleTurnTransitionComplete), once per unit it is attached to
  const turnStartScryRef = useRef<PlayerId | null>(null);
  useEffect(() => {
    const player = turnStartScryRef.current;
    if (!player || player !== activePlayer || gamePhase !== 'playing') return;
    turnStartScryRef.current = null;
    Object.values(unitsOnBoard).forEach((u) => {
      if (u.owner !== player) return;
      getAttachBonuses(u, 'scry').forEach((b) => {
        enqueuePopup(player, `${b.passive.name}: Scry 1`, (ctx) => {
          const d = player === 'player1' ? ctx.p1Deck : ctx.p2Deck;
          if (d.length > 0) setScryPending({ card: d[0], player, unitName: u.card.name, abilityName: b.passive.name, sourceTitle: `${b.passive.name}: Scry 1` });
        });
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePlayer, turnCount]);

  // Helper to draw a card for a player (handles Sanguine Offering, Loot, etc.)
  // "Whenever this unit draws a card, this unit heals N damage" (e.g. Tapestry of Fate). Queued and applied once the
  // current action's own board update has rendered (it may set this unit's damage outright). This depends only on
  // the order of state updates, never on a timer, so a replayed game heals at the same point.
  const [pendingDrawHeals, setPendingDrawHeals] = useState<{ instanceId: string; heal: number; name: string }[]>([]);
  const healOnDraw = (unit: BattlefieldUnit | null | undefined, cards: number) => {
    const heal = getDrawHeal(unit, cards);
    if (!unit || heal <= 0) return;
    setPendingDrawHeals((q) => [...q, { instanceId: unit.instanceId, heal, name: unit.card.name }]);
  };
  useEffect(() => {
    if (pendingDrawHeals.length === 0) return;
    const heals = pendingDrawHeals;
    setPendingDrawHeals([]);
    setUnitsOnBoard((prev) => {
      let next = prev;
      heals.forEach(({ instanceId, heal }) => {
        const entry = Object.entries(next).find(([, u]) => u.instanceId === instanceId);
        if (!entry || entry[1].damageCounters <= 0) return;
        const [hex, u] = entry;
        next = { ...next, [hex]: { ...u, damageCounters: Math.max(0, u.damageCounters - heal) } };
      });
      return next;
    });
    heals.forEach(({ name, heal }) => showNotification(`${name} drew and healed up to ${heal} damage.`));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingDrawHeals]);

  // "Whenever your opponent draws a card, this unit armours up to the number of cards in that player's hand, to a maximum
  // of 5 armour" (e.g. Indomitable Spirit): trigger 'opponentDrawsCard', { type: 'armour', target: 'self', upTo: {
  // perCardInDrawerHand, max } }. Counted at each draw (drawCardForPlayer and the Universal Draw Action); draws made
  // together are applied once, with the hand size after all of them.
  const handSizesRef = useRef<Record<PlayerId, number>>({ player1: 0, player2: 0 });
  handSizesRef.current = { player1: player1Hand.length, player2: player2Hand.length };
  const deckSizesRef = useRef<Record<PlayerId, number>>({ player1: 0, player2: 0 });
  deckSizesRef.current = { player1: player1Deck.length, player2: player2Deck.length };
  const drawBatchRef = useRef<Record<PlayerId, { base: number; count: number } | null>>({ player1: null, player2: null });
  const noteCardDrawn = (player: PlayerId) => {
    if (gamePhase !== 'playing') return;
    // (counted for "the cards you drew this turn", e.g. Coinpurse Swing)
    if (deckSizesRef.current[player] > (drawBatchRef.current[player]?.count || 0)) recordCardsDrawn(player, 1, turnCount);
    const batch = drawBatchRef.current[player];
    if (batch) {
      if (deckSizesRef.current[player] > batch.count) batch.count += 1;
      return;
    }
    if (deckSizesRef.current[player] <= 0) return;
    drawBatchRef.current[player] = { base: handSizesRef.current[player], count: 1 };
    queueMicrotask(() => {
      const done = drawBatchRef.current[player];
      drawBatchRef.current[player] = null;
      if (!done) return;
      const handSize = done.base + done.count;
      // The armour each such unit armours up to, by its id
      const upToFor = (u: BattlefieldUnit): { upTo: number; name: string } | null => {
        if (u.owner === player) return null;
        for (const p of getUnitPassives(u)) {
          if (p.trigger !== 'opponentDrawsCard') continue;
          const eff: any = (p.effects || []).find((e: any) => e.type === 'armour' && typeof e.upTo?.perCardInDrawerHand === 'number');
          if (eff) return { upTo: Math.min(eff.upTo.max ?? Infinity, eff.upTo.perCardInDrawerHand * handSize), name: p.name };
        }
        return null;
      };
      const notes = Object.values(unitsOnBoardRef.current).flatMap((u) => {
        const r = upToFor(u);
        return r && r.upTo > u.armour ? [`${u.card.name}'s ${r.name}: armoured up to ${r.upTo}`] : [];
      });
      if (notes.length === 0) return;
      setUnitsOnBoard((prev) => {
        let next = prev;
        Object.entries(prev).forEach(([h, u]) => {
          const r = upToFor(u);
          if (r && r.upTo > u.armour) next = { ...next, [h]: { ...u, armour: r.upTo } };
        });
        return next;
      });
      showNotification(`🛡️ ${notes.join(' • ')}`);
    });
  };

  const drawCardForPlayer = (playerId: PlayerId) => {
    noteCardDrawn(playerId);
    if (playerId === 'player1') {
      setPlayer1Deck((prevDeck) => {
        if (prevDeck.length === 0) return prevDeck;
        const [drawn, ...rest] = prevDeck;
        setPlayer1Hand((h) => [...h, drawn]);
        return rest;
      });
    } else {
      setPlayer2Deck((prevDeck) => {
        if (prevDeck.length === 0) return prevDeck;
        const [drawn, ...rest] = prevDeck;
        setPlayer2Hand((h) => [...h, drawn]);
        return rest;
      });
    }
  };

  // Helper to process damage events and trigger passives like Embedded Press
  // "Up to once per turn, when this unit becomes the target of a melee attack, create an Apparition token on an empty
  // surrounding tile" (e.g. Spirits' Protection): { trigger: 'self.targetedByMeleeAttack', limits: { oncePerTurn },
  // effects: [{ type: 'createToken', token, tile: 'emptySurroundingSelf' }] }. It triggers when targeted; once the
  // attack's damage is done, the unit's owner chooses the empty tile around it (around the tile it was on, if it died).
  const offerMeleeTargetedTokens = (targetInstanceId: string) => {
    const hex = Object.keys(unitsOnBoard).find((h) => unitsOnBoard[h].instanceId === targetInstanceId);
    if (!hex) return;
    const unit = unitsOnBoard[hex];
    getUnitPassives(unit).forEach((p) => {
      if (p.trigger !== 'self.targetedByMeleeAttack') return;
      const eff: any = (p.effects || []).find((e: any) => e.type === 'createToken' && e.tile === 'emptySurroundingSelf');
      if (!eff) return;
      const key = p.id || p.name;
      if ((p as any).limits?.oncePerTurn && unit.passiveTurnMarks?.[key] === turnCount) return;
      const tokenDef = (cardsData.tokens || []).find((t) => t.id === eff.token);
      if (!tokenDef) return;
      setUnitsOnBoard((prev) => {
        const h = Object.keys(prev).find((k) => prev[k].instanceId === targetInstanceId);
        if (!h) return prev;
        return { ...prev, [h]: { ...prev[h], passiveTurnMarks: { ...(prev[h].passiveTurnMarks || {}), [key]: turnCount } } };
      });
      const ask = () => {
        deferredChoicesRef.current -= 1;
        const board = unitsOnBoardRef.current;
        const centre = Object.keys(board).find((k) => board[k].instanceId === targetInstanceId) || hex;
        const tiles = getSurroundingHexes(centre).filter((t) => !board[t]);
        if (tiles.length === 0) {
          showNotification(`👻 ${p.name}: there's no empty tile around ${unit.card.name} for ${tokenDef.name}.`);
          return;
        }
        askCardChoice(
          {
            title: `${p.name} (${unit.owner === 'player1' ? 'Player 1' : 'Player 2'})`,
            message: `${unit.card.name} was targeted by a melee attack. Choose the empty tile around it to create ${tokenDef.name} on.`,
            player: unit.owner,
            board: 'tile',
            options: tiles.map((t) => ({ label: t, value: t, hex: t }))
          },
          (spot) => {
            if (unitsOnBoardRef.current[spot]) {
              deferredChoicesRef.current += 1;
              setTimeout(ask);
              return;
            }
            const token: BattlefieldUnit = {
              instanceId: newInstanceId(`token_${tokenDef.id}`),
              card: { ...tokenDef, type: 'token' },
              owner: unit.owner,
              hexId: spot,
              damageCounters: 0,
              armour: 0,
              currentAp: 0,
              promotedCards: []
            };
            setUnitsOnBoard((prev) => (prev[spot] ? prev : { ...prev, [spot]: token }));
            askEnteringDirections([token]);
            showNotification(`👻 ${p.name}: ${unit.card.name} created ${tokenDef.name} on ${spot}.`);
          }
        );
      };
      // (after the attack's damage has rendered)
      deferredChoicesRef.current += 1;
      setTimeout(ask, 50);
    });
  };

  // Puts down the unit the unit on carrierHex is carrying (a carriesUnitOnTile passive): on the last empty tile it left, else an
  // empty tile around it. With no empty tile, it stays carried.
  const putDownCarriedUnit = (board: Record<string, BattlefieldUnit>, carrierHex: string): Record<string, BattlefieldUnit> => {
    const carrier = board[carrierHex];
    const c = carrier?.carriedUnit;
    if (!c) return board;
    const spot = [c.lastLeftHex, ...getSurroundingHexes(carrierHex)].find((h): h is string => Boolean(h) && h !== carrierHex && !board[h!]);
    if (!spot) return board;
    showNotification(`🎭 ${c.sourceName}: ${carrier.card.name} put ${c.unit.card.name} down on ${spot}.`);
    return { ...board, [carrierHex]: { ...carrier, carriedUnit: undefined }, [spot]: { ...c.unit, hexId: spot } };
  };

  // The unit taking the turn dealt the damage in these events: it "has dealt damage this turn" (e.g. Combat Roll), and
  // its "whenever an enemy unit is damaged by this one" passives apply to the enemies hit (e.g. Ear Ringer:
  // { trigger: 'self.damagesEnemyUnit', effects: [{ type: 'increaseDrawCost', target: 'damagedUnit' }] })
  const markDamageDealtByActiveUnit = (
    events: DamageEvent[],
    board: Record<string, BattlefieldUnit>
  ): Record<string, BattlefieldUnit> => {
    if (!activeTurnUnit) return board;
    const dealerHex = Object.keys(board).find((h) => board[h].instanceId === activeTurnUnit.instanceId);
    const hitEvents = events.filter(
      (ev) =>
        (ev.damageAmount === undefined || ev.damageAmount > 0) &&
        !ev.notByTurnUnit &&
        ev.hexId !== dealerHex &&
        ev.instanceId !== activeTurnUnit.instanceId
    );
    const hitHexes = hitEvents.map((ev) => ev.hexId);
    if (hitHexes.length === 0) return board;
    let next = board;
    if (dealerHex) {
      // ...and which units it damaged (e.g. Deep Freeze: "only against a target that this unit has dealt damage to"),
      // by the event's unit when it says (a knockback may have moved it off its tile), else whoever is on the tile
      const ids = new Set(next[dealerHex].damagedIdsThisTurn || []);
      const enemyIds = new Set(next[dealerHex].damagedEnemyIdsThisTurn || []);
      const meleeIds = new Set(next[dealerHex].meleeDamagedIdsThisTurn || []);
      // (units an earlier ability use of it damaged this turn, with the tile each was hit on now)
      const useSerial = abilityUseSerialRef.current.serial;
      const byUse = { ...(next[dealerHex].damagedByUseThisTurn || {}) };
      const repeats: { id: string; hex: string }[] = [];
      // (each ability use on each unit, once however many hits it took, e.g. Particle Blaster; and the last unit it damaged,
      // e.g. Inescapable Genjutsu)
      let lastDamagedId = next[dealerHex].lastDamagedIdThisTurn;
      hitEvents.forEach((ev) => {
        const id = ev.instanceId || next[ev.hexId]?.instanceId;
        if (!id) return;
        if (byUse[id] !== undefined && byUse[id] !== useSerial && !repeats.some((r) => r.id === id)) repeats.push({ id, hex: ev.hexId });
        if (byUse[id] === undefined) byUse[id] = useSerial;
        ids.add(id);
        lastDamagedId = id;
        // (an enemy unit, e.g. Electric Spoils; with a melee attack, e.g. Barbed Tip)
        const owner = ev.damagedUnitOwner || next[ev.hexId]?.owner;
        if (owner && owner !== activeTurnUnit.owner) enemyIds.add(id);
        if (!ev.nonAttack && isMeleeAttackAbility(abilityUseSerialRef.current.ability)) meleeIds.add(id);
      });
      next = {
        ...next,
        [dealerHex]: {
          ...next[dealerHex],
          dealtDamageThisTurn: true,
          damagedIdsThisTurn: Array.from(ids),
          damagedByUseThisTurn: byUse,
          damagedEnemyIdsThisTurn: Array.from(enemyIds),
          meleeDamagedIdsThisTurn: Array.from(meleeIds),
          lastDamagedIdThisTurn: lastDamagedId
        }
      };
      // "If this unit damages the same unit with a second ability in a turn, the tile that unit is on becomes scorched"
      // (e.g. Scorching Tempo): the tile it's on now (where it was hit, if this damage defeated it)
      const repeatScorch = repeats.length ? getRepeatDamageScorch(next[dealerHex]) : null;
      if (repeatScorch) {
        const owner = next[dealerHex].owner;
        const opponent: PlayerId = owner === 'player1' ? 'player2' : 'player1';
        repeats.forEach(({ id, hex }) => {
          const tile = Object.keys(next).find((h) => next[h].instanceId === id) || hex;
          setScorchedTiles((prev) => ({
            ...prev,
            [tile]: { expiresOnTurnEndFor: repeatScorch.duration === 'untilEndOfTurn' ? owner : opponent, casterPlayer: owner }
          }));
          showNotification(`🔥 ${repeatScorch.name}: ${tile} is scorched!`);
        });
      }
    }
    // "Whenever this unit deals damage for the first time each turn, deal 4 damage to all enemy units surrounding the unit
    // that took the damage" (e.g. Overcharged): { trigger: 'self.dealsDamageFirstTimeEachTurn', effects: [{ type: 'damage',
    // area: 'enemyUnitsSurroundingDamagedUnit', amount }] }, around the first unit damaged (where it is now, or where it
    // was if it died)
    if (dealerHex && !board[dealerHex].dealtDamageThisTurn) {
      const first = hitEvents[0];
      const at = (first.instanceId && Object.keys(next).find((h) => next[h].instanceId === first.instanceId)) || first.hexId;
      const burst = getUnitPassives(next[dealerHex])
        .filter((p) => p.trigger === 'self.dealsDamageFirstTimeEachTurn')
        .flatMap((p) =>
          ((p.effects || []) as any[])
            .filter((e) => e.type === 'damage' && e.area === 'enemyUnitsSurroundingDamagedUnit' && typeof e.amount === 'number')
            .flatMap((e) =>
              getSurroundingHexes(at)
                .filter((h) => next[h] && next[h].owner !== activeTurnUnit.owner)
                .map((h) => ({ hex: h, amount: e.amount as number, source: p.name }))
            )
        );
      if (burst.length > 0) next = resolvePassiveDamage(next, burst);
    }
    const dealer = (dealerHex && next[dealerHex]) || activeTurnUnit;
    const drawTax = getUnitPassives(dealer).some(
      (p) => p.trigger === 'self.damagesEnemyUnit' && (p.effects || []).some((e: any) => e.type === 'increaseDrawCost')
    );
    if (drawTax) {
      hitHexes.forEach((h) => {
        const u = next[h];
        if (!u || u.owner === dealer.owner || isImmuneToNonDamageEffects(u, true) || u.statuses?.includes(DRAW_TAX)) return;
        next = { ...next, [h]: { ...u, statuses: [...(u.statuses || []), DRAW_TAX] } };
      });
    }
    return next;
  };

  const applyDamageEventsAndPassives = (
    events: DamageEvent[],
    board: Record<string, BattlefieldUnit>
  ): Record<string, BattlefieldUnit> => {
    if (!events || events.length === 0) return board;
    const { updatedUnits: pressed, triggeredMessages } = checkAndTriggerEmbeddedPress(
      events,
      board,
      drawCardForPlayer
    );
    const updatedUnits = markDamageDealtByActiveUnit(events, pressed);
    triggeredMessages.forEach((msg) => showNotification(msg));
    // "Whenever this unit takes damage (from an attack)" reactions of the damaged units that are still in play
    // (e.g. Reactive Splatter, Conductive Sludge: damage to the enemies around it; Adaptive Mucus: armour up to 3).
    // The damage they deal is passive damage: it reaches Embedded Press but sets off no further reactions.
    let next = updatedUnits;
    const splash: PassiveDamage[] = [];
    const notes: string[] = [];
    events.forEach((ev) => {
      if (ev.damageAmount !== undefined && ev.damageAmount <= 0) return;
      const u = next[ev.hexId];
      if (!u) return;
      const r = getDamageTakenReactions(u, ev.hexId, next, !ev.nonAttack);
      splash.push(...r.damage);
      if (r.armourUpTo > u.armour) {
        next = { ...next, [ev.hexId]: { ...u, armour: r.armourUpTo } };
        notes.push(`${r.armourSource}: ${u.card.name} armoured up to ${r.armourUpTo}`);
      }
    });
    if (splash.length > 0) {
      const res = dealPassiveDamage(next, splash);
      next = checkAndTriggerEmbeddedPress(res.events, res.board, drawCardForPlayer).updatedUnits;
      sendToGraveyard(res.defeated);
      notes.push(...res.log);
    }
    if (notes.length > 0) showNotification(`⚡ ${notes.join(' • ')}`);
    return next;
  };

  // Puts defeated units' cards in their owner's graveyard (tokens just leave play)
  const addCardToGraveyard = (owner: PlayerId, card: CardItem) => {
    if (owner === 'player1') setPlayer1Graveyard((g) => [...g, card]);
    else setPlayer2Graveyard((g) => [...g, card]);
  };
  // Takes back the last copy of a card just put in a graveyard (e.g. Soul Lantern places it under the killer instead)
  const takeCardFromGraveyard = (owner: PlayerId, cardId: string) => {
    const take = (g: CardItem[]) => {
      const i = g.map((c) => c.id).lastIndexOf(cardId);
      return i < 0 ? g : [...g.slice(0, i), ...g.slice(i + 1)];
    };
    if (owner === 'player1') setPlayer1Graveyard(take);
    else setPlayer2Graveyard(take);
  };

  const sendToGraveyard = (units: BattlefieldUnit[]) => {
    units.forEach((u) => {
      if (u.card.type === 'token') return;
      if (u.owner === 'player1') setPlayer1Graveyard((g) => [...g, u.card]);
      else setPlayer2Graveyard((g) => [...g, u.card]);
    });
  };

  // Attaching (e.g. the fairies' Harmony passives): `mover` moved onto the friendly unit on `toHex` (by `via`: the Move
  // action, or a moving ability such as Fairy Flutter). It leaves play onto that unit, which ends the turn. It can only
  // attach to a unit that meets the requirement, and its bonus then applies while it stays attached (see
  // utils/fairyAttachments).
  const attachMoverOnto = (fromHex: string, toHex: string, mover: BattlefieldUnit, via: string) => {
    const target = unitsOnBoard[toHex];
    if (!target) return;
    const attach = getAttachPassive(mover.card);
    setUnitsOnBoard((prev) => (prev[fromHex]?.instanceId === mover.instanceId && prev[toHex] ? attachUnitOnto(prev, fromHex, toHex) : prev));
    setActiveTurnUnitHex(null);
    setSelectedHex(toHex);
    playCardDrawSound();
    const state = attach ? ` ${attach.passive.name} now applies to it.` : '';
    showNotification(`🧚 ${mover.card.name} (${via}) attached to ${target.card.name} on ${toHex}.${state}`);
    appendLog('move', `${mover.card.name} attached to ${target.card.name} (${via})`, mover.owner);
    switchTurn(false);
  };

  // Damage from passives (moving, knockback riders, splashes, ...) resolved on a board: graveyard, Embedded Press and
  // "takes damage" reactions included. Use inside a setUnitsOnBoard updater.
  const resolvePassiveDamage = (board: Record<string, BattlefieldUnit>, requests: PassiveDamage[]) => {
    if (requests.length === 0) return board;
    const res = dealPassiveDamage(board, requests);
    sendToGraveyard(res.defeated);
    if (res.log.length > 0) showNotification(`⚡ ${res.log.join(' • ')}`);
    const after = applyDamageEventsAndPassives(res.events, res.board);
    checkVictory(after);
    return after;
  };

  // "When this unit applies knockback to an enemy unit" (e.g. Heavy Air, Fanning the Flames), and who knocked it back
  // this turn (e.g. Crescent Blade). Call with the board after the knockback; attacker is the unit that applied it.
  // Knockback was applied to a unit (even if something stopped it moving): counted for the turn (e.g. Super Rebound) and
  // marked on the unit (e.g. Stored Momentum: "if it has been knocked back this turn"). A unit immune to it wasn't.
  const noteKnockback = (board: Record<string, BattlefieldUnit>, knockedInstanceId: string): Record<string, BattlefieldUnit> => {
    const hex = Object.keys(board).find((h) => board[h].instanceId === knockedInstanceId);
    if (!hex || isImmuneToKnockback(board[hex])) return board;
    recordKnockbackApplied(turnCount);
    return { ...board, [hex]: { ...board[hex], knockedBackOnTurn: turnCount } };
  };

  const applyKnockbackRiders = (
    board0: Record<string, BattlefieldUnit>,
    attacker: BattlefieldUnit | null | undefined,
    knockedInstanceId: string
  ): Record<string, BattlefieldUnit> => {
    const board = noteKnockback(board0, knockedInstanceId);
    if (!attacker) return board;
    const hex = Object.keys(board).find((h) => board[h].instanceId === knockedInstanceId);
    if (!hex || board[hex].owner === attacker.owner) return board;
    let next: Record<string, BattlefieldUnit> = {
      ...board,
      [hex]: { ...board[hex], knockedBackBy: { instanceId: attacker.instanceId, turn: turnCount } }
    };
    const riders = getKnockbackRiders(attacker);
    if (riders.actionTax) {
      const u = next[hex];
      if (!u.statuses?.includes(ACTION_TAX)) next = { ...next, [hex]: { ...u, statuses: [...(u.statuses || []), ACTION_TAX] } };
    }
    if (riders.scorchLanding) {
      const opponent: PlayerId = attacker.owner === 'player1' ? 'player2' : 'player1';
      setScorchedTiles((prev) => ({ ...prev, [hex]: { expiresOnTurnEndFor: opponent, casterPlayer: attacker.owner } }));
    }
    if (riders.names.length > 0) {
      showNotification(
        `🌬️ ${attacker.card.name}'s ${riders.names.join(' & ')}: ${next[hex].card.name}${
          riders.actionTax ? ' must spend 1 more AP on its first action if it takes the next turn' : ''
        }${riders.scorchLanding ? `; ${hex} is scorched` : ''}.`
      );
    }
    if (riders.damage > 0) next = resolvePassiveDamage(next, [{ hex, amount: riders.damage, source: riders.names.join(' & ') }]);
    return next;
  };

  // Damage from a move (e.g. Sloshing Step, Living Squall, Static Fur) for the unit that moved along `path`
  // (fromHex: where the move started, for the directions it went in, e.g. Conductive Charge)
  const applyMoveTriggers = (
    board: Record<string, BattlefieldUnit>,
    moverInstanceId: string,
    path: string[],
    fromHex?: string,
    followed = false,
    turnPlayer: PlayerId = activePlayer
  ): Record<string, BattlefieldUnit> => {
    const hex = Object.keys(board).find((h) => board[h].instanceId === moverInstanceId);
    if (!hex || path.length === 0) return board;
    const { newDirections, log } = logMoveDirections(board[hex], fromHex, path, turnCount);
    let mover = { ...board[hex], moveDirectionLog: log };
    // A unit carrying another (a carriesUnitOnTile passive) remembers the last empty tile it left, to put that unit down there
    if (mover.carriedUnit && fromHex) {
      const left = [fromHex, ...path.slice(0, -1)].filter((h) => h !== hex && !board[h]);
      if (left.length > 0) mover = { ...mover, carriedUnit: { ...mover.carriedUnit, lastLeftHex: left[left.length - 1] } };
    }
    let next: Record<string, BattlefieldUnit> = { ...board, [hex]: mover };
    // "When this unit moves, before moving, it deals 4 damage to all surrounding units that it has damaged with a melee
    // attack this turn" (e.g. Barbed Tip): { trigger: 'self.moves', effects: [{ type: 'damage', amount, timing:
    // 'beforeMoving', area: 'unitsSurroundingSelfDamagedBySelfWithMeleeAttackThisTurn' }] }, around the tile it left
    if (fromHex && !followed) {
      const hitIds = mover.meleeDamagedIdsThisTurn || [];
      const before: PassiveDamage[] = [];
      getUnitPassives(mover).forEach((p) => {
        if (p.trigger !== 'self.moves') return;
        ((p.effects || []) as any[]).forEach((e) => {
          if (e.type !== 'damage' || e.timing !== 'beforeMoving' || typeof e.amount !== 'number') return;
          if (e.area !== 'unitsSurroundingSelfDamagedBySelfWithMeleeAttackThisTurn') return;
          getSurroundingHexes(fromHex).forEach((h) => {
            const u = next[h];
            if (u && u.instanceId !== moverInstanceId && hitIds.includes(u.instanceId)) before.push({ hex: h, amount: e.amount, source: p.name });
          });
        });
      });
      if (before.length > 0) next = resolvePassiveDamage(next, before);
    }
    const moverNow = next[hex];
    if (!moverNow) return next;
    next = resolvePassiveDamage(next, getMoveDamage(moverNow, path, next, moverNow.owner === turnPlayer, newDirections));
    // "If the target moves during your opponent's next turn, it takes 6 damage for each tile moved" (e.g. Glue Gun)
    const glue = next[hex]?.moveDamageMark;
    if (glue && glue.duringTurnOf === turnPlayer) {
      next = resolvePassiveDamage(next, [{ hex, amount: glue.perTile * path.length, source: glue.sourceName }]);
    }
    // Lock-Step on the mover: the unit that put it there follows, step for step in the same directions, stopping at
    // the first occupied (or off-board) tile
    const lockerId = mover.lockStepBy;
    const lockerHex = lockerId && !followed ? Object.keys(next).find((h) => next[h].instanceId === lockerId) : undefined;
    if (lockerHex && fromHex && next[hex]) {
      const steps: string[] = [];
      let cur = lockerHex;
      let prev = fromHex;
      for (const h of path) {
        const dir = getHexMovementDirection(prev, h);
        prev = h;
        if (dir === null) break;
        const p = parseHexId(cur);
        if (!p) break;
        const c = offsetToCube(p.col, p.rowIdx);
        const o = cubeToOffset(c.q + CUBE_DIRECTIONS[dir].dq, c.r + CUBE_DIRECTIONS[dir].dr);
        if (o.col < 0 || o.col > 7 || o.rowNum < 1 || o.rowNum > 6) break;
        const to = toHexId(o.col, o.rowNum);
        if (next[to]) break;
        steps.push(to);
        cur = to;
      }
      if (steps.length > 0) {
        const locker = next[lockerHex];
        next = { ...next };
        delete next[lockerHex];
        next[cur] = { ...locker, hexId: cur };
        showNotification(`🔗 Lock-Step: ${locker.card.name} followed ${mover.card.name} to ${cur}.`);
        next = applyMoveTriggers(next, locker.instanceId, steps, lockerHex, true, turnPlayer);
      }
    }
    return next;
  };

  // Switch Turn to Other Player (Rule 6) with pause and overlap transition
  const switchTurn = (isPass = false) => {
    // An Assist is free: running out of the assist unit's own AP (or it being defeated) never ends the real turn.
    // The assist finishes on its own and hands the turn back.
    if (lockedAssist) return;
    // A readied ability interrupting (e.g. Ready Spell) never ends the real turn: it hands the turn back when done
    if (readySpellReact) return;
    if (pendingAssistDeployment) {
      showNotification("Pending Assist deployment: Place unit on back row or click Cancel Assist.");
      return;
    }
  const unitThatTookTurn = activeTurnUnitHex ? unitsOnBoard[activeTurnUnitHex] : null;
    setLastTurnUnitIds((prev) => ({ ...prev, [activePlayer]: unitThatTookTurn ? unitThatTookTurn.instanceId : null }));
    setActiveTurnUnitHex(null);
    setDraggedUnitHex(null);
    setActiveAbility(null);
    setMultiStageState(null);
    setSelectedHandIndex(null);
    setSelectedHex(null);
    setIsMovingMode(false);
    setPendingMomentumCharge(null);
    setPendingAssistDeployment(null);
    setFieldNotesPending(null);
    setTributeSacrificeHexes([]);
    setAbilityReinforcePending(null);
    setProviderChain(null);
    setPendingFreeMove(null);
    setPendingRabbleMove(null);
    multiStepAttackRef.current = null;

    const nextPasses = isPass ? consecutivePasses + 1 : 0;
    setConsecutivePasses(nextPasses);

    if (nextPasses >= 10) {
      setWinner('draw');
      setVictoryReason('Both players passed 10 consecutive times (Rule 6.2.8).');
      setIsVictoryOpen(true);
      return;
    }

    const nextPlayer: PlayerId = activePlayer === 'player1' ? 'player2' : 'player1';
    setTransitionPlayer(nextPlayer);
    appendLog('turn', isPass ? 'passed' : `ended the turn${unitThatTookTurn ? ` (${unitThatTookTurn.card.name})` : ''}`);

    // Expire scorched tiles that ended on active player's turn
    setScorchedTiles((prev) => {
      const next: Record<string, { expiresOnTurnEndFor: PlayerId; casterPlayer: PlayerId; skipTurnEnds?: number }> = {};
      Object.entries(prev).forEach(([hex, s]) => {
        if (s.expiresOnTurnEndFor !== activePlayer) {
          next[hex] = s;
        } else if (s.skipTurnEnds && s.skipTurnEnds > 0) {
          // "Until the end of your next turn": this turn's end doesn't count yet
          next[hex] = { ...s, skipTurnEnds: s.skipTurnEnds - 1 };
        }
      });
      return next;
    });

    // Units off the board (e.g. Bounce Up High) come back down as this player's turn ends: a unit on the tile is killed,
    // then the one landing takes its damage
    const landings = Object.entries(airborneUnits).filter(([, a]) => a.returnsOnTurnEndOf === activePlayer);
    if (landings.length > 0) {
      setAirborneUnits((prev) => {
        const next = { ...prev };
        landings.forEach(([h]) => delete next[h]);
        return next;
      });
    }

    // Apply Turn Start Passives for EACH turn start (Rule: Turn Start passives on their player's and opponent's turns).
    // The new turn gets a new key, so each unit's turn-start passives resolve once in it.
    turnStartKeyRef.current += 1;
    const nextTurnKey = turnStartKeyRef.current;
    setUnitsOnBoard((prevUnits) => {
      landings.forEach(([hex, a]) => {
        let board = { ...prevUnits };
        const under = board[hex];
        if (under) {
          if (a.killUnitOnTile) {
            delete board[hex];
            sendToGraveyard([under]);
            showNotification(`💥 ${a.unit.card.name} came back down on ${hex} and killed ${under.card.name} (${a.abilityName}).`);
          } else {
            // (nothing to make room: it lands on the nearest empty tile instead)
            const spot = getSurroundingHexes(hex).find((h) => !board[h]);
            if (!spot) {
              showNotification(`${a.unit.card.name} had nowhere to come back down, and is lost.`);
              sendToGraveyard([a.unit]);
              prevUnits = board;
              return;
            }
            board[spot] = { ...a.unit, hexId: spot };
            prevUnits = a.selfDamage > 0 ? resolvePassiveDamage(board, [{ hex: spot, amount: a.selfDamage, source: a.abilityName, notByTurnUnit: true }]) : board;
            return;
          }
        } else {
          showNotification(`⬇️ ${a.unit.card.name} came back down on ${hex} (${a.abilityName}).`);
        }
        board[hex] = { ...a.unit, hexId: hex };
        board = a.selfDamage > 0 ? resolvePassiveDamage(board, [{ hex, amount: a.selfDamage, source: a.abilityName, notByTurnUnit: true }]) : board;
        if (under) checkVictory(board);
        prevUnits = board;
      });
      // A unit carrying another (a carriesUnitOnTile passive) puts it down on the last empty tile it left
      Object.keys(prevUnits).forEach((h) => {
        if (prevUnits[h]?.carriedUnit) prevUnits = putDownCarriedUnit(prevUnits, h);
      });
      // Clear inspiring grantedAbilities, reset tookDamageThisTurn, and expire finished reflect stances at end of turn
      const cleanedUnits: Record<string, BattlefieldUnit> = {};
      Object.entries(prevUnits).forEach(([hex, u]) => {
        let unitToUpdate = u;
        // "At the end of this unit's turn, if it used N abilities this turn, it armours up to M" (e.g. Waxing Momentum):
        // trigger 'self.endOfOwnTurn', { type: 'armour', target: 'self', upTo, if: 'self.abilitiesUsedThisTurn>=N' }
        // Also { if: 'self.attackedThisTurn' } (e.g. Eerie Presence: "if it attacked this turn")
        // "During your next turn, this unit can't use this ability" (Overload Gemstone): locked through its controller's
        // next turn, whichever unit takes it, then lifted (see expireLockedAbilities). Set here for every way it can be
        // used (each use is recorded under its key, whatever its promoted attack resolved as).
        if (unitThatTookTurn && u.instanceId === unitThatTookTurn.instanceId && u.owner === activePlayer) {
          // (each ability used this turn that locks itself: see getSelfLockOf)
          const locks = Object.entries(u.usedTurnCounts || {})
            .filter(([, n]) => n > 0)
            .map(([key]) => getSelfLockOf(u, key))
            .filter(Boolean) as { abilityId: string; name: string }[];
          locks.forEach((lock) => {
            unitToUpdate = {
              ...unitToUpdate,
              lockedAbilities: {
                ...(unitToUpdate.lockedAbilities || {}),
                [lock.abilityId]: {
                  abilityId: lock.abilityId,
                  sourceAbilityName: lock.name,
                  lockedForPlayer: u.owner,
                  turnsRemaining: 2,
                  // the turn that is ending: locked on this player's next turn only (see isLockActive)
                  usedOnTurn: turnCount
                }
              }
            };
          });
        }
        if (unitThatTookTurn && u.instanceId === unitThatTookTurn.instanceId) {
          getUnitPassives(u).forEach((p) => {
            if (p.trigger !== 'self.endOfOwnTurn') return;
            const eff: any = (p.effects || []).find((e: any) => e.type === 'armour' && typeof e.upTo === 'number');
            const need = typeof eff?.if === 'string' ? eff.if.match(/^self\.abilitiesUsedThisTurn>=(\d+)$/) : null;
            if (!eff || (need && getAbilitiesUsedThisTurn(u) < parseInt(need[1], 10)) || unitToUpdate.armour >= eff.upTo) return;
            if (eff.if === 'self.attackedThisTurn' && getAttacksUsedThisTurn(u) === 0) return;
            unitToUpdate = { ...unitToUpdate, armour: eff.upTo };
            showNotification(`${u.card.name}'s ${p.name}: armoured up to ${eff.upTo}.`);
          });
        }
        // "At the end of each of your turns, if this unit did not take that turn, armour up to N" (e.g. Patient Watch):
        // trigger 'ownerTurnEnd', { type: 'armour', target: 'self', upTo, if: 'self.didNotTakeTurn' }
        if (u.owner === activePlayer && (!unitThatTookTurn || u.instanceId !== unitThatTookTurn.instanceId)) {
          getUnitPassives(u).forEach((p) => {
            if (p.trigger !== 'ownerTurnEnd') return;
            const eff: any = (p.effects || []).find(
              (e: any) => e.type === 'armour' && typeof e.upTo === 'number' && e.if === 'self.didNotTakeTurn'
            );
            if (!eff || unitToUpdate.armour >= eff.upTo) return;
            unitToUpdate = { ...unitToUpdate, armour: eff.upTo };
            showNotification(`${u.card.name}'s ${p.name}: armoured up to ${eff.upTo}.`);
          });
        }
        // "At the end of each of your turns, if that unit is damaged and was not healed this turn, it heals 1 damage"
        // (e.g. Mending Harmony, attached)
        if (u.owner === activePlayer && unitToUpdate.damageCounters > 0) {
          const healed = healedThisTurnRef.current;
          const wasHealed = healed.turn === turnCount && healed.ids.has(u.instanceId);
          const mend = getAttachBonuses(unitToUpdate, 'heal').find((b) => b.effect.trigger === 'ownerTurnEnd');
          if (mend && !wasHealed) {
            const amount = typeof mend.effect.amount === 'number' ? mend.effect.amount : 1;
            unitToUpdate = { ...unitToUpdate, damageCounters: Math.max(0, unitToUpdate.damageCounters - amount) };
            showNotification(`🧚 ${mend.passive.name} (${mend.card.name}): ${u.card.name} heals ${amount} damage.`);
          }
        }
        if (unitToUpdate.tookDamageThisTurn || unitToUpdate.movedThisTurn || unitToUpdate.movedDirectionsThisTurn) {
          unitToUpdate = { ...unitToUpdate, tookDamageThisTurn: false, movedThisTurn: false, movedDirectionsThisTurn: undefined, movesThisTurn: undefined };
        }
        if (unitToUpdate.tilesMovedThisTurn) {
          unitToUpdate = { ...unitToUpdate, tilesMovedThisTurn: undefined };
        }
        // "On a turn when it has killed an enemy unit" (e.g. Relentless Rage) is over
        if (unitToUpdate.killedEnemyThisTurn) {
          unitToUpdate = { ...unitToUpdate, killedEnemyThisTurn: undefined };
        }
        if (unitToUpdate.bonusRangeThisTurn) {
          unitToUpdate = { ...unitToUpdate, bonusRangeThisTurn: undefined };
        }
        // "That unit's passives have no effect this turn" (e.g. Posthumous Prerogative) and "this turn" ability bars
        if (unitToUpdate.statuses?.includes(PASSIVES_REMOVED_THIS_TURN)) {
          unitToUpdate = { ...unitToUpdate, statuses: unitToUpdate.statuses.filter((s) => s !== PASSIVES_REMOVED_THIS_TURN) };
        }
        // "If this unit has dealt damage this turn" (e.g. Combat Roll) and "until the end of the turn" marks on a target
        // (e.g. Parasitic Enzyme) are over
        if (unitToUpdate.dealtDamageThisTurn || unitToUpdate.damagedIdsThisTurn || unitToUpdate.attackerMark) {
          unitToUpdate = {
            ...unitToUpdate,
            dealtDamageThisTurn: undefined,
            damagedIdsThisTurn: undefined,
            damagedByUseThisTurn: undefined,
            damagedEnemyIdsThisTurn: undefined,
            meleeDamagedIdsThisTurn: undefined,
            lastDamagedIdThisTurn: undefined,
            attackerMark: undefined
          };
        }
        // Passives given for a while (e.g. Smokebomb Exit: until the end of your opponent's next turn)
        if (unitToUpdate.timedPassives?.some((t) => t.expiresOnTurnEndFor === activePlayer)) {
          const left = unitToUpdate.timedPassives.filter((t) => t.expiresOnTurnEndFor !== activePlayer);
          unitToUpdate = { ...unitToUpdate, timedPassives: left.length ? left : undefined };
        }
        // "...this turn" counts and choices (e.g. Three Curses' kills, Synthetic Blades taken) are over
        if (unitToUpdate.unitsKilledThisTurn || unitToUpdate.optedInPassivesThisTurn) {
          unitToUpdate = { ...unitToUpdate, unitsKilledThisTurn: undefined, optedInPassivesThisTurn: undefined };
        }
        // "...during your opponent's next turn" (e.g. Glue Gun): lapses when that turn ends
        if (unitToUpdate.moveDamageMark && unitToUpdate.moveDamageMark.duringTurnOf === activePlayer) {
          unitToUpdate = { ...unitToUpdate, moveDamageMark: undefined };
        }
        // "...until the end of your opponent's next turn" (e.g. Ethereal Guard): lapses when that opponent's turn ends
        if (unitToUpdate.attackDamageReduction && unitToUpdate.attackDamageReduction.setOnTurnOf !== activePlayer) {
          unitToUpdate = { ...unitToUpdate, attackDamageReduction: undefined };
        }
        // Lock-Step on this unit lasts through its controller's next turn
        if (unitToUpdate.lockStepBy && unitToUpdate.owner === activePlayer) {
          unitToUpdate = { ...unitToUpdate, lockStepBy: undefined };
        }
        // Knockback immunity (Hold the Gate on the opponent's turn, Brace for Impact on its own) lasts through a turn of
        // its opponent: it lapses when that turn ends
        if (unitToUpdate.knockbackImmuneThisTurn && unitToUpdate.owner !== activePlayer) {
          unitToUpdate = { ...unitToUpdate, knockbackImmuneThisTurn: undefined };
        }
        // A ward (e.g. Moonlight Ward) lasts until the end of its giver's opponent's next turn
        if (unitToUpdate.attackWard && unitToUpdate.owner !== activePlayer) {
          unitToUpdate = { ...unitToUpdate, attackWard: undefined };
        }
        // "...this turn" buffs for the next attack / armour ability (e.g. Perfect Form) lapse
        if (unitToUpdate.nextAttackBonus || unitToUpdate.nextArmourAbilityBonus) {
          unitToUpdate = { ...unitToUpdate, nextAttackBonus: null, nextArmourAbilityBonus: null };
        }
        if (unitToUpdate.cannotInflictKnockbackNextOwnTurn && unitToUpdate.owner === activePlayer) {
          unitToUpdate = { ...unitToUpdate, cannotInflictKnockbackNextOwnTurn: undefined };
        }
        // A readied ability (e.g. Ready Spell) lapses at the end of the opponent's turn it was readied for
        if (unitToUpdate.readySpell && unitToUpdate.readySpell.expiresOnTurnEndFor === activePlayer) {
          unitToUpdate = { ...unitToUpdate, readySpell: null };
        }
        if (unitToUpdate.reflectStance && unitToUpdate.reflectStance.expiresOnTurnEndFor === activePlayer) {
          unitToUpdate = { ...unitToUpdate, reflectStance: null };
        }
        if (unitToUpdate.readyStance && unitToUpdate.readyStance.expiresOnTurnEndFor === activePlayer) {
          unitToUpdate = { ...unitToUpdate, readyStance: null };
        }
        if (unitToUpdate.deathMark || unitToUpdate.statuses?.includes('death_mark')) {
          unitToUpdate = {
            ...unitToUpdate,
            deathMark: undefined,
            statuses: unitToUpdate.statuses?.filter((s) => s !== 'death_mark')
          };
        }
        if (unitToUpdate.grantedAbilities && unitToUpdate.grantedAbilities.length > 0) {
          cleanedUnits[hex] = { ...unitToUpdate, grantedAbilities: undefined };
        } else {
          cleanedUnits[hex] = unitToUpdate;
        }
      });
      // "When this unit's turn ends, if the last unit it damaged during that turn took the last turn, your opponent cannot
      // choose it to take their next turn unless it is their last non-token unit. If it is ... and it takes the next turn,
      // it takes N damage" (e.g. Inescapable Genjutsu): trigger 'self.endOfOwnTurn', on 'lastUnitDamagedThisTurn' with
      // if 'target.tookLastTurn', a denyTurnSelection (the usual turn denial, which already lets a last non-token unit be
      // chosen) and a delayedDamage when 'targetTakesNextTurn' (dealt as it is chosen, like Flame Blast's)
      const turnTaker = unitThatTookTurn ? Object.values(prevUnits).find((u) => u.instanceId === unitThatTookTurn.instanceId) : null;
      if (turnTaker?.lastDamagedIdThisTurn) {
        const victimHex = Object.keys(cleanedUnits).find((h) => cleanedUnits[h].instanceId === turnTaker.lastDamagedIdThisTurn);
        const victim = victimHex ? cleanedUnits[victimHex] : null;
        getUnitPassives(turnTaker).forEach((p) => {
          if (p.trigger !== 'self.endOfOwnTurn' || !victim || !victimHex) return;
          const effs = ((p.effects || []) as any[]).filter((e) => e.target === 'lastUnitDamagedThisTurn');
          if (effs.length === 0) return;
          const holds = (e: any) => e.if !== 'target.tookLastTurn' || lastTurnUnitIds[victim.owner] === victim.instanceId;
          let marked = cleanedUnits[victimHex];
          effs.forEach((e) => {
            if (!holds(e)) return;
            if (e.type === 'denyTurnSelection' && !marked.statuses?.includes(TURN_DENIED)) {
              marked = { ...marked, statuses: [...(marked.statuses || []), TURN_DENIED] };
            }
            if (e.type === 'delayedDamage' && e.when === 'targetTakesNextTurn' && typeof e.amount === 'number') {
              marked = { ...marked, damageOnTakingTurn: (marked.damageOnTakingTurn || 0) + e.amount };
            }
            // "...the last unit it damaged this turn cannot move during its controller's next turn" (e.g. Ethereal Tangle):
            // an enemy's next turn is the coming one; a friendly unit's is after that (held until this turn ends)
            if (e.type === 'cannotMove' && e.duration === 'controllersNextTurn') {
              const status = victim.owner === turnTaker.owner ? CANNOT_MOVE_NEXT_OWN_TURN_PENDING : CANNOT_MOVE;
              if (!marked.statuses?.includes(status)) marked = { ...marked, statuses: [...(marked.statuses || []), status] };
            }
          });
          if (marked !== cleanedUnits[victimHex]) {
            cleanedUnits[victimHex] = marked;
            const denies = effs.some((e) => e.type === 'denyTurnSelection');
            showNotification(
              denies
                ? `🌀 ${p.name}: ${victim.card.name} can't be chosen to take the next turn unless it's the last non-token unit (then it takes ${
                    effs.find((e) => e.type === 'delayedDamage')?.amount ?? 0
                  } damage as it takes the turn).`
                : `⛓️ ${p.name}: ${victim.card.name} can't move during its controller's next turn.`
            );
          }
        });
      }
      // "This turn" damage marks (Target Acquired) lapse with the turn
      const venom = resolveSlowVenom(clearDamageMarks(expireTurnRestrictions(cleanedUnits, activePlayer)), nextPlayer);
      venom.defeated.forEach((u) => {
        if (u.card.type === 'token') return;
        if (u.owner === 'player1') setPlayer1Graveyard((g) => [...g, u.card]);
        else setPlayer2Graveyard((g) => [...g, u.card]);
      });
      const { updatedUnits, logMessages } = applyTurnStartPassives(venom.updatedUnits, nextPlayer, nextTurnKey);
      const allLogs = [...venom.logMessages, ...logMessages];
      if (allLogs.length > 0) {
        showNotification(`Turn Start (${nextPlayer === 'player1' ? 'P1' : 'P2'}): ${allLogs.join(' • ')}`);
      }
      if (venom.defeated.length > 0) checkVictory(updatedUnits);
      return updatedUnits;
    });

    setIsTurnTransitioning(true);
  };

  // "At the start of each player's turn, ... move this unit 1 tile in the chosen direction. If a unit blocks this unit from
  // moving, this unit deals 18 damage to that unit. If this unit would move into the board boundary, it dies" (e.g.
  // Cyclone): once per turn (turnKey), after every unit's turn-start armour. See utils/chosenDirection.
  const moveUnitsInChosenDirection = (
    board: Record<string, BattlefieldUnit>,
    turnPlayer: PlayerId,
    turnKey: number
  ): Record<string, BattlefieldUnit> => {
    let next = board;
    const ids = Object.values(board)
      .filter((u) => u.chosenDirection !== undefined && u.chosenDirectionKey !== turnKey)
      .map((u) => u.instanceId);
    ids.forEach((id) => {
      const hex = Object.keys(next).find((h) => next[h].instanceId === id);
      if (!hex) return;
      const unit: BattlefieldUnit = { ...next[hex], chosenDirectionKey: turnKey };
      next = { ...next, [hex]: unit };
      const move = getChosenDirectionMove(unit, hex, next);
      if (!move) return;
      if (move.kind === 'dies') {
        next = { ...next };
        delete next[hex];
        sendToGraveyard([unit]);
        showNotification(`🌪️ ${unit.card.name} left the board from ${hex} and is gone (${move.source}).`);
        checkVictory(next);
      } else if (move.kind === 'blocked') {
        // "If this unit would take damage from a Cyclone, instead the Cyclone applies knockback 1 counterclockwise around it
        // to this unit. If this unit does not move this way, then it still takes the damage" (e.g. Instinctual Sidestep):
        // { type: 'sidestepDamage', from: 'token:cyclone', rotation }
        const blocker = next[move.by];
        const sidestep = getUnitPassives(blocker).find((p) =>
          (p.effects || []).some((e: any) => e.type === 'sidestepDamage' && e.from === `token:${unit.card.id}`)
        );
        if (sidestep) {
          const rotation = (sidestep.effects as any[]).find((e) => e.type === 'sidestepDamage').rotation;
          const rot = rotateUnitsAround(next, hex, [move.by], rotation, (u) => isImmuneToKnockback(u));
          if (rot.moved.length > 0) {
            next = noteKnockback(rot.board, blocker.instanceId);
            showNotification(`💨 ${sidestep.name}: ${blocker.card.name} was knocked to ${rot.moved[0].to} instead of taking ${move.damage} damage from ${unit.card.name}.`);
            return;
          }
        }
        next = resolvePassiveDamage(next, [{ hex: move.by, amount: move.damage, source: `${unit.card.name}'s ${move.source}`, notByTurnUnit: true }]);
      } else {
        next = { ...next };
        delete next[hex];
        next[move.to] = { ...unit, hexId: move.to };
        showNotification(`🌪️ ${unit.card.name} moved from ${hex} to ${move.to}.`);
        if (!isImmuneToScorchDamage(unit) && (isTileScorched(hex, next, scorchedTiles) || isTileScorched(move.to, next, scorchedTiles))) {
          next = resolvePassiveDamage(next, [{ hex: move.to, amount: 4, source: 'Scorched tile', notByTurnUnit: true }]);
        }
        next = applyMoveTriggers(next, id, [move.to], hex, false, turnPlayer);
      }
    });
    return next;
  };

  // "When this unit enters, if there was no direction chosen when creating it, choose a direction" (e.g. Cyclone): its
  // controller clicks the tile next to it that lies that way (an occupied one too). then: once every one is chosen.
  const askEnteringDirections = (units: BattlefieldUnit[], then?: () => void) => {
    const unit = units.find(needsDirectionChosen);
    if (!unit || !unit.hexId) {
      then?.();
      return;
    }
    const rest = units.slice(units.indexOf(unit) + 1);
    askCardChoice(
      {
        title: unit.card.name,
        message: `Choose the direction ${unit.card.name} on ${unit.hexId} will move in.`,
        player: unit.owner,
        board: 'tile',
        options: getDirectionChoices(unit.hexId).map((c) => ({ label: c.hex, value: String(c.direction), hex: c.hex }))
      },
      (value) => {
        setUnitsOnBoard((prev) => {
          const h = Object.keys(prev).find((k) => prev[k].instanceId === unit.instanceId);
          return h ? { ...prev, [h]: { ...prev[h], chosenDirection: parseInt(value, 10) } } : prev;
        });
        askEnteringDirections(rest, then);
      }
    );
  };

  const handleTurnTransitionComplete = () => {
    appendLog('turn', 'turn starts', transitionPlayer, gamePhase === 'playing' ? turnCount + 1 : 1);
    // Once the new turn has settled, its state is handed over (see the turn handoff below)
    handoffPendingRef.current = true;
    turnStartScryRef.current = gamePhase === 'playing' ? transitionPlayer : null;
    setActivePlayer(transitionPlayer);
    setTurnCount((prev) => (gamePhase === 'playing' ? prev + 1 : 1));
    setIsTurnTransitioning(false);
    playCardDrawSound();

    // Automatically shift perspective so that player's back row is closest to camera
    // Player 1 back row is Row 1 (closest at 0deg)
    // Player 2 back row is Row 6 (closest at 180deg)
    // (a player who set up their own camera gets it back instead, until they press Reset)
    const targetYaw = transitionPlayer === 'player1' ? 0 : 180;
    const savedCamera = localPlayer ? undefined : savedCamerasRef.current[transitionPlayer];
    if (savedCamera) {
      setBoardYawState(savedCamera.yaw);
      setBoardZoom(savedCamera.zoom);
      setCameraPan(savedCamera.pan);
    } else {
      setBoardYaw(targetYaw);
      if (!localPlayer) {
        setBoardZoom(BASELINE_ZOOM);
        setCameraPan(DEFAULT_CAMERA_PAN);
      }
    }

    // Re-verify Turn Start Passives: only units not yet resolved this turn (same turn key) are affected
    const currentTurnKey = turnStartKeyRef.current;
    setUnitsOnBoard((prevUnits) => {
      const { updatedUnits, logMessages } = applyTurnStartPassives(prevUnits, transitionPlayer, currentTurnKey);
      if (logMessages.length > 0) {
        showNotification(`Turn Start (${transitionPlayer === 'player1' ? 'P1' : 'P2'}): ${logMessages.join(' • ')}`);
      }
      return moveUnitsInChosenDirection(updatedUnits, transitionPlayer, currentTurnKey);
    });
  };

  // Active unit taking a turn (Rule 6.2)
  const activeTurnUnit = activeTurnUnitHex ? unitsOnBoard[activeTurnUnitHex] || null : null;
  const turnUnitHasActed = unitHasActed(activeTurnUnit);
  // What the big card shows: the unit taking the turn (always, once it has acted), else the card in focus
  const focusIsTurnUnit = Boolean(activeTurnUnit && (!focusCard || turnUnitHasActed));
  const shownFocus: { card: CardItem; owner?: PlayerId; onlyAbilityId?: string } | null = focusIsTurnUnit
    ? { card: activeTurnUnit!.card, owner: activeTurnUnit!.owner }
    : focusCard;
  // While a unit is taking the turn, an enemy unit hovered on the board shows on the big card for as long as it's
  // hovered (a preview only: no actions); the turn unit comes back as soon as the cursor moves off it
  const focusPeek =
    activeTurnUnit && hoveredBoardUnit && hoveredBoardUnit.owner !== activeTurnUnit.owner ? hoveredBoardUnit : null;
  // (a new player's turn starts with nothing in focus: in hot seat, the last player's hand card isn't left showing)
  useEffect(() => {
    setFocusCard(null);
  }, [activePlayer]);

  // Board-wide state the damage rules read (scorched tiles, this turn's number)
  setBoardContext({
    scorchedTiles,
    unitsOnBoard,
    turnNumber: turnCount,
    lastTurnUnitIds,
    handSizes: { player1: player1Hand.length, player2: player2Hand.length },
    offBoardUnits: Object.values(airborneUnits).map((a) => a.unit)
  });

  // The unit taking the turn can be moved (e.g. Bouncy Membrane's knockback) or defeated (e.g. a splash passive) by
  // another unit's passive: follow it to its new tile, or end the turn if it is gone
  const activeTurnUnitIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (activeTurnUnit) {
      activeTurnUnitIdRef.current = activeTurnUnit.instanceId;
      return;
    }
    if (!activeTurnUnitHex || gamePhase !== 'playing' || isTurnTransitioning) return;
    const id = activeTurnUnitIdRef.current;
    const movedTo = id ? Object.keys(unitsOnBoard).find((h) => unitsOnBoard[h].instanceId === id) : undefined;
    if (movedTo) {
      setActiveTurnUnitHex(movedTo);
      setSelectedHex(movedTo);
      return;
    }
    setActiveTurnUnitHex(null);
    setSelectedHex(null);
    switchTurn(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unitsOnBoard, activeTurnUnitHex]);

  // "When this unit dies, you may discard a card. If this unit is a Skeleton, and you do, reinforce it again immediately
  // from your graveyard for free. When this unit is reinforced this way, place N damage on it" (e.g. Reassemble):
  // { trigger: 'self.dies', effects: [{ type: 'reassemble', if: 'self.isSkeleton', discard: 1, damage: N }] }. Its owner
  // picks a card to discard (or declines), then an empty tile on their back row. A unit that isn't a Skeleton (e.g.
  // Faceless King carrying the passive) may still discard, but is not reinforced.
  // (the board as last rendered, for choices answered later)
  const unitsOnBoardRef = useRef(unitsOnBoard);
  unitsOnBoardRef.current = unitsOnBoard;
  const handsRef = useRef({ player1: player1Hand, player2: player2Hand });
  handsRef.current = { player1: player1Hand, player2: player2Hand };
  const getReassembleEffect = (unit: BattlefieldUnit): any | null => {
    for (const p of getUnitPassives(unit)) {
      if (p.trigger !== 'self.dies') continue;
      const e: any = (p.effects || []).find((x: any) => x.type === 'reassemble');
      if (e) return e;
    }
    return null;
  };
  const getReassembleDamage = (unit: BattlefieldUnit): number | null => {
    const e = getReassembleEffect(unit);
    return e ? (typeof e.damage === 'number' ? e.damage : 0) : null;
  };
  // "If this unit is a Skeleton" (if: 'self.isSkeleton'): its card has the Skeleton class
  const reassembleRises = (unit: BattlefieldUnit): boolean => {
    const e = getReassembleEffect(unit);
    if (!e) return false;
    if (e.if === 'self.isSkeleton') return hasClass(unit.card, 'Skeleton');
    return true;
  };
  // (several at once are offered one after another, each with the hand and board as they are by then)
  const offerReassemble = (queue: BattlefieldUnit[]) => {
    const [dead, ...rest] = queue;
    if (!dead) return;
    const next = () => {
      deferredChoicesRef.current += 1;
      setTimeout(() => {
        deferredChoicesRef.current -= 1;
        offerReassemble(rest);
      });
    };
    const owner = dead.owner;
    const damage = getReassembleDamage(dead) ?? 0;
    const hand = handsRef.current[owner];
    const backRow = owner === 'player1' ? 1 : 6;
    const card = dead.card;
    if (hand.length === 0) {
      showNotification(`Reassemble: ${card.name} died, but its owner has no card to discard.`);
      next();
      return;
    }
    const DECLINE = '__decline__';
    const rises = reassembleRises(dead);
    askCardChoice(
      {
        title: `Reassemble: ${card.name}`,
        player: owner,
        message: rises
          ? `${card.name} died. Discard a card to reinforce it again from your graveyard for free, with ${damage} damage on it?`
          : `${card.name} died. You may discard a card, but it isn't a Skeleton, so it won't be reinforced.`,
        options: [...hand.map((c, i) => ({ label: `Discard ${c.name}`, value: String(i), card: c })), { label: "Don't discard", value: DECLINE }]
      },
      (v) => {
        const discarded = v === DECLINE ? undefined : hand[parseInt(v, 10)];
        if (!discarded) {
          next();
          return;
        }
        const setHand = owner === 'player1' ? setPlayer1Hand : setPlayer2Hand;
        const setGrave = owner === 'player1' ? setPlayer1Graveyard : setPlayer2Graveyard;
        // Not a Skeleton: the discard happens, nothing is reinforced
        if (!rises) {
          setHand((h) => {
            const at = h.indexOf(discarded);
            return at < 0 ? h : [...h.slice(0, at), ...h.slice(at + 1)];
          });
          setGrave((g) => [...g, discarded]);
          showNotification(`Reassemble: discarded ${discarded.name}; ${card.name} isn't a Skeleton, so it stays in the graveyard.`);
          next();
          return;
        }
        const board = unitsOnBoardRef.current;
        // (not a tile its owner can't Reinforce onto, e.g. in range 1 of an enemy Sealed Gate)
        const sealed = getSealedReinforceHexes(owner, board);
        const tiles = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map((c) => `${c}${backRow}`).filter((h) => !board[h] && !sealed.has(h));
        if (tiles.length === 0) {
          showNotification(`Reassemble: there's no empty tile on your back row it can be reinforced on, so ${card.name} stays in the graveyard.`);
          next();
          return;
        }
        setHand((h) => {
          const at = h.indexOf(discarded);
          return at < 0 ? h : [...h.slice(0, at), ...h.slice(at + 1)];
        });
        setGrave((g) => [...g, discarded]);
        const place = (tile: string) => {
          setGrave((g) => {
            const at = g.findIndex((c) => c.id === card.id);
            return at < 0 ? g : [...g.slice(0, at), ...g.slice(at + 1)];
          });
          setUnitsOnBoard((b) => {
            if (b[tile]) return b;
            const next = {
              ...b,
              [tile]: {
                instanceId: newInstanceId('unit'),
                card,
                owner,
                hexId: tile,
                damageCounters: damage,
                armour: 0,
                currentAp: card.ap,
                promotedCards: []
              } as BattlefieldUnit
            };
            return next;
          });
          playCardDrawSound();
          showNotification(`Reassemble: discarded ${discarded.name}; ${card.name} is reinforced on ${tile} with ${damage} damage.`);
          next();
        };
        if (tiles.length === 1) place(tiles[0]);
        else
          setTimeout(() =>
            askCardChoice(
              {
                title: `Reassemble: ${card.name}`,
                message: `Choose the empty tile on your back row to reinforce ${card.name} on.`,
                options: tiles.map((t) => ({ label: t, value: t, hex: t })),
                player: owner,
                board: 'tile'
              },
              place
            )
          );
      }
    );
  };

  // "When this unit dies" (e.g. Firebird's Death Knell): a unit with such a passive that left the board (and wasn't
  // moved, or engulfed) died; its blast goes off around the tile it was on
  const lastBoardRef = useRef<Record<string, { unit: BattlefieldUnit; hex: string }>>({});
  const leftPlayAliveRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const prev = lastBoardRef.current;
    const now: Record<string, { unit: BattlefieldUnit; hex: string }> = {};
    Object.entries(unitsOnBoard).forEach(([h, u]) => (now[u.instanceId] = { unit: u, hex: h }));
    lastBoardRef.current = now;
    if (gamePhase !== 'playing') return;
    // (and "When this unit dies, the enemy unit under it takes its place" (e.g. Engulf): under its owner's control, at
    // full HP)
    const blasts: { hex: string; unit: BattlefieldUnit }[] = [];
    const released: { hex: string; unit: BattlefieldUnit }[] = [];
    const reassembling: BattlefieldUnit[] = [];
    const dropped: { hex: string; unit: BattlefieldUnit }[] = [];
    Object.entries(prev).forEach(([id, p]) => {
      // "When this unit dies, place all of the cards under it in their owner's graveyards as well" (e.g. Soul Lantern)
      if (!now[id] && p.unit.soulCards?.length) p.unit.soulCards.forEach((s) => addCardToGraveyard(s.owner, s.card));
      // (a unit carrying another that leaves play, a carriesUnitOnTile passive, puts it down where it was)
      if (!now[id] && p.unit.carriedUnit) dropped.push(p);
      if (now[id] || leftPlayAliveRef.current.has(id)) return;
      // (a unit off the board for a while, e.g. Bounce Up High, or carried by another, is still in play)
      const offBoard =
        Object.values(airborneUnitsRef.current).some((a) => a.unit.instanceId === id) ||
        Object.values(unitsOnBoard).some((u) => u.carriedUnit?.unit.instanceId === id);
      if (p.unit.card.type !== 'token' && !offBoard) recordNonTokenDeath(p.unit.owner, turnCount, activePlayer);
      if (getDeathBlast(p.unit, p.hex, unitsOnBoard).length > 0) blasts.push(p);
      if (p.unit.engulfedCard && p.unit.engulfedOwner) released.push(p);
      if (p.unit.card.type !== 'token' && getReassembleDamage(p.unit) !== null) reassembling.push(p.unit);
    });
    leftPlayAliveRef.current.clear();
    if (reassembling.length > 0) offerReassemble(reassembling);
    if (blasts.length === 0 && released.length === 0 && dropped.length === 0) return;
    setUnitsOnBoard((b) => {
      let next = b;
      dropped.forEach((d) => {
        const c = d.unit.carriedUnit!;
        const spot = [d.hex, c.lastLeftHex, ...getSurroundingHexes(d.hex)].find((h): h is string => Boolean(h) && !next[h!]);
        if (!spot) {
          showNotification(`${c.unit.card.name} had nowhere to be put down when ${d.unit.card.name} left play, and is lost.`);
          return;
        }
        next = { ...next, [spot]: { ...c.unit, hexId: spot } };
        showNotification(`🎭 ${c.sourceName}: ${c.unit.card.name} was put down on ${spot}.`);
      });
      released.forEach((d) => {
        // (its tile taken in the meantime: the nearest one free around it)
        const spot = [d.hex, ...getSurroundingHexes(d.hex)].find((h) => !next[h]);
        if (!spot) return;
        const card = d.unit.engulfedCard!;
        next = {
          ...next,
          [spot]: {
            instanceId: newInstanceId(card.id),
            card,
            owner: d.unit.engulfedOwner!,
            hexId: spot,
            damageCounters: 0,
            armour: 0,
            currentAp: 0,
            promotedCards: []
          }
        };
        showNotification(`${card.name} breaks free from ${d.unit.card.name} and takes its place on ${spot}.`);
      });
      blasts.forEach((d) => (next = resolvePassiveDamage(next, getDeathBlast(d.unit, d.hex, next))));
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unitsOnBoard]);

  // 'self.takesDamage' draws (e.g. Blood Sage's Sanguine Offering: "Whenever this unit takes damage, draw 1 card. This
  // may only happen once on each player's turn."): read from the board, so any source of damage counts (attacks,
  // its own abilities, auras, splashes, scorched tiles, reflected or retaliating damage, ...). Taking damage is
  // gaining damage counters (a hit its armour soaks up entirely is not damage taken). Limited by the turn number
  // (both players' turns count), so it can happen once on each player's turn.
  const lastDamageRef = useRef<Record<string, number>>({});
  useEffect(() => {
    const prev = lastDamageRef.current;
    const now: Record<string, number> = {};
    Object.values(unitsOnBoard).forEach((u) => (now[u.instanceId] = u.damageCounters));
    lastDamageRef.current = now;
    if (gamePhase !== 'playing') return;
    const draws: { hex: string; key: string; unit: BattlefieldUnit; amount: number; name: string }[] = [];
    Object.entries(unitsOnBoard).forEach(([hex, u]) => {
      if (!(u.instanceId in prev) || u.damageCounters <= prev[u.instanceId]) return;
      getUnitPassives(u).forEach((p) => {
        if (p.trigger !== 'self.takesDamage') return;
        const draw: any = (p.effects || []).find((e: any) => e.type === 'draw');
        if (!draw) return;
        const key = p.id || p.name;
        const limited = Boolean(p.limits?.oncePerPlayerTurn || p.limits?.oncePerTurn);
        if (limited && u.passiveTurnMarks?.[key] === turnCount) return;
        draws.push({ hex, key, unit: u, amount: draw.amount || 1, name: p.name });
      });
    });
    if (draws.length === 0) return;
    draws.forEach((d) => {
      for (let i = 0; i < d.amount; i++) drawCardForPlayer(d.unit.owner);
      healOnDraw(d.unit, d.amount);
      showNotification(`🩸 ${d.name}: ${d.unit.card.name} took damage, so ${d.unit.owner === 'player1' ? 'Player 1' : 'Player 2'} draws ${d.amount} card${d.amount === 1 ? '' : 's'}.`);
    });
    setUnitsOnBoard((b) => {
      let next = b;
      draws.forEach((d) => {
        const h = Object.keys(next).find((x) => next[x].instanceId === d.unit.instanceId);
        if (!h) return;
        const u = next[h];
        next = { ...next, [h]: { ...u, passiveTurnMarks: { ...(u.passiveTurnMarks || {}), [d.key]: turnCount } } };
      });
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unitsOnBoard]);

  // Passives that follow what the unit taking the turn has done so far this turn:
  //   'self.usesThirdAbilityOfTurn' armour (e.g. Midnight Calm: armours up to 3 once it has used 3 abilities),
  //   Critical Forecast's chosen ability: once used, a free copy is granted for the rest of the turn,
  //   'self.gainsArmourFirstTimeEachTurn' useAbility (e.g. Self-Contained Formation: the first armour it gains on its
  //   turn grants a free use of a 1AP promoted ability, as a granted provider for this turn)
  const lastArmourRef = useRef<{ id: string; armour: number } | null>(null);
  // A free promoted ability offered on gaining armour (e.g. Self-Contained Formation): the provider it is used through,
  // and the promoted abilities it may be, for a unit whose passive hasn't triggered yet this turn (null otherwise)
  const getArmourFreeUse = (u: BattlefieldUnit) => {
    for (const p of getUnitPassives(u)) {
      if (p.trigger !== 'self.gainsArmourFirstTimeEachTurn') continue;
      const key = p.id || p.name;
      const use: any = (p.effects || []).find((e: any) => e.type === 'useAbility');
      if (!use) continue;
      const provider: CardAbility = {
        id: `${key}_free_use`,
        name: p.name,
        cost: 0,
        text: p.text,
        limits: { oncePerTurn: true },
        effects: [{ ...use, free: true }]
      } as CardAbility;
      const options = getQualifyingPromotedAbilities(provider, u.promotedCards, u).filter(
        (q) => canUseAbilityThisTurn(u, q.ability).allowed
      );
      if (options.length === 0) return null;
      return { key, provider, options };
    }
    return null;
  };
  // ...and whether it is about to trigger: the unit hasn't used it this turn and is gaining armour
  const isArmourFreeUsePending = (u: BattlefieldUnit, armourAfter: number) => {
    if (armourAfter <= u.armour) return false;
    const free = getArmourFreeUse(u);
    return Boolean(free && u.passiveTurnMarks?.[free.key] !== turnCount);
  };
  // The turn waits for that free ability when the armour used the unit's last AP: it ends once all of it is done
  const armourFreeUseEndTurnRef = useRef(false);
  useEffect(() => {
    if (!armourFreeUseEndTurnRef.current) return;
    if (!activeTurnUnit || gamePhase !== 'playing') {
      armourFreeUseEndTurnRef.current = false;
      return;
    }
    if (
      activeAbility ||
      multiStageState ||
      providerChain ||
      cardChoicePrompt ||
      anyPopupOpen ||
      popupQueue.length > 0 ||
      pendingFreeMove ||
      pendingRabbleMove ||
      pendingMomentumCharge ||
      pendingAttackReplayHex ||
      isTurnTransitioning
    ) {
      return;
    }
    armourFreeUseEndTurnRef.current = false;
    if (activeTurnUnit.currentAp <= 0) switchTurn(false);
  });
  useEffect(() => {
    if (!activeTurnUnit || !activeTurnUnitHex || activeTurnUnit.owner !== activePlayer || gamePhase !== 'playing') {
      lastArmourRef.current = activeTurnUnit ? { id: activeTurnUnit.instanceId, armour: activeTurnUnit.armour } : null;
      return;
    }
    const u = activeTurnUnit;
    const hex = activeTurnUnitHex;
    const marks = u.passiveTurnMarks || {};
    const patch: Partial<BattlefieldUnit> = {};
    const notes: string[] = [];
    let armourFreeUse: ReturnType<typeof getArmourFreeUse> = null;
    getUnitPassives(u).forEach((p) => {
      const key = p.id || p.name;
      if (p.trigger === 'self.usesThirdAbilityOfTurn' && marks[key] !== turnCount && getAbilitiesUsedThisTurn(u) >= 3) {
        const eff: any = (p.effects || []).find((e: any) => e.type === 'armour' && typeof e.upTo === 'number');
        patch.passiveTurnMarks = { ...(patch.passiveTurnMarks || marks), [key]: turnCount };
        if (eff && u.armour < eff.upTo) {
          patch.armour = eff.upTo;
          notes.push(`${p.name}: armoured up to ${eff.upTo}`);
        }
      }
      const prevArmour = lastArmourRef.current?.id === u.instanceId ? lastArmourRef.current.armour : u.armour;
      if (p.trigger === 'self.gainsArmourFirstTimeEachTurn' && marks[key] !== turnCount && u.armour > prevArmour) {
        patch.passiveTurnMarks = { ...(patch.passiveTurnMarks || marks), [key]: turnCount };
        const free = getArmourFreeUse(u);
        if (free) armourFreeUse = free;
      }
    });
    // Critical Forecast: the chosen ability was just used for the first time this turn
    const forecastId = u.forecastAbilityId;
    if (forecastId && marks.forecast === turnCount && marks.forecastGranted !== turnCount && (u.usedTurnCounts?.[forecastId] || 0) >= 1) {
      const original = u.card.abilities?.find((a) => a.id === forecastId);
      patch.passiveTurnMarks = { ...(patch.passiveTurnMarks || marks), forecastGranted: turnCount };
      if (original) {
        const copy: CardAbility = {
          ...original,
          id: `forecast_${original.id}`,
          name: `${original.name} (Forecast)`,
          cost: 0,
          limits: { oncePerTurn: true }
        };
        patch.grantedAbilities = [...(patch.grantedAbilities || u.grantedAbilities || []), copy];
        notes.push(`Critical Forecast: use ${original.name} an additional time for free (under its card)`);
      }
    }
    // Bonuses from cards attached to it (e.g. the fairies' Harmony passives), once during each of its turns:
    //   place: it may place itself on an empty surrounding tile for free (Agile Harmony)
    //   repeatAttack: after it uses a 1AP attack, it may use that attack again for free, dealing 2 less on the first hit
    //   (to a minimum of 1) (Echoing Harmony)
    // Both are granted as free abilities (boxes under its card) for the rest of the turn.
    getAttachBonuses(u).forEach((b) => {
      const markKey = `attach_${b.key}`;
      if ((patch.passiveTurnMarks || marks)[markKey] === turnCount) return;
      if (b.effect.type === 'place') {
        patch.passiveTurnMarks = { ...(patch.passiveTurnMarks || marks), [markKey]: turnCount };
        const place: CardAbility = {
          id: `${b.key}_place`,
          name: b.passive.name,
          cost: 0,
          text: 'Place this unit on an empty surrounding tile for free.',
          range: [1, 1],
          rangeText: '1',
          target: 'emptyTile',
          targetText: 'empty tile target',
          limits: { oncePerTurn: true },
          effects: [{ type: 'place', target: 'self', tile: 'target' }]
        } as CardAbility;
        patch.grantedAbilities = [...(patch.grantedAbilities || u.grantedAbilities || []), place];
        notes.push(`${b.passive.name} (${b.card.name}): you may place it on an empty surrounding tile for free (under its card)`);
      }
      if (b.effect.type === 'repeatAttack') {
        const cost = b.effect.appliesTo?.attackCost ?? 1;
        const used = (u.card.abilities || []).find(
          (a) => a.cost === cost && (u.usedTurnCounts?.[a.id] || 0) >= 1 && (a.effects || []).some((e: any) => e.type === 'damage')
        );
        if (!used) return;
        const mod: any = (b.effect.modifiers || []).find((m: any) => m.scope === 'firstHit');
        patch.passiveTurnMarks = { ...(patch.passiveTurnMarks || marks), [markKey]: turnCount };
        const copy: CardAbility = {
          ...used,
          id: `${b.key}_${used.id}`,
          name: `${used.name} (${b.passive.name})`,
          cost: 0,
          limits: { oncePerTurn: true },
          ...(mod && typeof mod.addAmount === 'number' && mod.addAmount < 0
            ? { firstHitPenalty: { amount: -mod.addAmount, min: mod.minAmount ?? 0, source: b.passive.name } }
            : {})
        } as CardAbility;
        patch.grantedAbilities = [...(patch.grantedAbilities || u.grantedAbilities || []), copy];
        notes.push(`${b.passive.name} (${b.card.name}): use ${used.name} again for free${mod ? `, dealing ${-mod.addAmount} less on the first hit` : ''} (under its card)`);
      }
    });
    lastArmourRef.current = { id: u.instanceId, armour: patch.armour ?? u.armour };
    if (Object.keys(patch).length === 0) return;
    setUnitsOnBoard((prev) => (prev[hex]?.instanceId === u.instanceId ? { ...prev, [hex]: { ...prev[hex], ...patch } } : prev));
    if (notes.length > 0) showNotification(`✨ ${u.card.name}: ${notes.join(' • ')}.`);
    // "The first time this unit gains armour each turn, it may use a 1AP ability from among the promoted units for free"
    // (e.g. Self-Contained Formation): chosen now, before anything else, from the promoted cards' abilities (or none).
    // With no AP left, the turn ends once the free ability is done (or declined).
    // (set inside the loop above, which TypeScript can't follow)
    const freeUseNow = armourFreeUse as ReturnType<typeof getArmourFreeUse>;
    if (freeUseNow) {
      const { provider, options } = freeUseNow;
      if (u.currentAp <= 0) armourFreeUseEndTurnRef.current = true;
      askCardChoice(
        {
          title: provider.name,
          message: `${u.card.name} gained armour: use one of these abilities from its promoted cards for free?`,
          options: [
            ...options.map((q) => ({ label: `${q.ability.name} (${q.cardName})`, value: q.ability.id })),
            { label: "Don't use one", value: 'cancel' }
          ]
        },
        (value) => {
          const chosen = options.find((q) => q.ability.id === value);
          if (!chosen) {
            showNotification(`${provider.name}: no ability used.`);
            return;
          }
          handlePromotedAbilitySelect(chosen.ability, provider);
        }
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTurnUnit, activeTurnUnitHex, turnCount]);

  // "As soon as a scorched tile is surrounding this unit, it is no longer scorched" (e.g. Deep Freeze)
  useEffect(() => {
    const frozen = getUnscorchedHexes(unitsOnBoard);
    if (frozen.size === 0 || !Object.keys(scorchedTiles).some((h) => frozen.has(h))) return;
    setScorchedTiles((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((h) => frozen.has(h) && delete next[h]);
      return next;
    });
  }, [unitsOnBoard, scorchedTiles]);

  // Legal Hex Targets for Moving (Rule 6.2.2) - strictly surrounding tiles (range 1), or Range 2 for Magical Omnipresence, plus Esoteric Pathways wraparound tiles
  const validMoveHexes = useMemo(() => {
    // A pending move-through extra move (Rabble Rouse) shows its landing tiles as the move targets
    if (pendingRabbleMove) return pendingRabbleMove.choices;
    if (!isMovingMode || !activeTurnUnitHex) return [];
    const unit = unitsOnBoard[activeTurnUnitHex];
    if (!unit || unit.owner !== activePlayer || isUnitMovementDisabled(unit)) return [];
    // Magical Omnipresence: 1 move per turn limit
    if (!canOmnipresenceUnitMove(unit)) return [];
    // (a free move waiting to be taken, e.g. Talon Swoop's, needs no AP: the unit may have none left)
    const isFreeMove = Boolean(pendingFreeMove && pendingFreeMove.unitInstanceId === unit.instanceId);
    if (!isFreeMove && unit.currentAp < getUniversalMoveCost(unit, unitsOnBoard)) return [];
    if (activeAbility) return []; // Suppress movement tiles while targeting an ability

    let moveHexes: string[] = [];
    if (hasMagicalOmnipresence(unit) && !(pendingFreeMove && pendingFreeMove.unitInstanceId === unit.instanceId)) {
      // The first move it spends AP on is a placement on any empty tile within Range 1-2 instead
      moveHexes = getMagicalOmnipresenceHexes(activeTurnUnitHex, unitsOnBoard);
    } else {
      moveHexes = getSurroundingHexes(activeTurnUnitHex).filter((hexId) => !unitsOnBoard[hexId]);
    }

    if (hasEsotericPathways(unit)) {
      const esotericHexes = getEsotericPathwaysHexes(activeTurnUnitHex, unitsOnBoard);
      for (const hex of esotericHexes) {
        if (!moveHexes.includes(hex)) {
          moveHexes.push(hex);
        }
      }
    }

    // Amphibian Agility: the first move of the turn may be a placement on an empty tile further out
    if (!isFreeMove) {
      getFirstMoveHopHexes(unit, activeTurnUnitHex, unitsOnBoard).forEach((h) => {
        if (!moveHexes.includes(h)) moveHexes.push(h);
      });
    }
    // Trampling Path: an adjacent enemy's tile can be chosen
    if (getTramplingMove(unit)) {
      getSurroundingHexes(activeTurnUnitHex).forEach((h) => {
        const o = unitsOnBoard[h];
        if (o && o.owner !== unit.owner && !moveHexes.includes(h)) moveHexes.push(h);
      });
    }
    // Move-through passive (Rabble Rouse): on the first move of the turn, an adjacent enemy can be moved into
    // if there is an empty tile around it to land on
    // (a flying passive, e.g. Aerial Apex, works on every move and over any unit or obstacle)
    const moveThrough = getMoveThroughPassive(unit, turnCount);
    if (moveThrough?.throughUnits && (moveThrough.everyMove || !unit.movedThisTurn)) {
      getSurroundingHexes(activeTurnUnitHex).forEach((h) => {
        const occupant = unitsOnBoard[h];
        if (!occupant || (!moveThrough.anyUnit && occupant.owner === unit.owner) || moveHexes.includes(h)) return;
        if (getLandingTilesAround(h, activeTurnUnitHex, unitsOnBoard).length > 0) moveHexes.push(h);
      });
    }
    // Moving over a token (e.g. Semipermeability: Illusory Walls), when it can be moved off to an empty tile
    const overToken = getMoveOverTokenPassive(unit);
    if (overToken) {
      getSurroundingHexes(activeTurnUnitHex).forEach((h) => {
        const o = unitsOnBoard[h];
        if (!o || o.card.id !== overToken.token || moveHexes.includes(h) || cannotBeMovedByOthers(o)) return;
        if (getSurroundingHexes(h).some((s) => !unitsOnBoard[s] && s !== activeTurnUnitHex)) moveHexes.push(h);
      });
    }
    // Attaching (e.g. a fairy's Harmony passive): a surrounding friendly unit's tile, to attach to that unit
    getSurroundingHexes(activeTurnUnitHex).forEach((h) => {
      if (!moveHexes.includes(h) && canAttachOnto(unit, unitsOnBoard[h])) moveHexes.push(h);
    });
    return moveHexes;
  }, [isMovingMode, activeTurnUnitHex, unitsOnBoard, activePlayer, activeAbility, pendingRabbleMove, turnCount, pendingFreeMove]);

  const handleUniversalMoveClick = () => {
    // (an interrupting readied ability, e.g. Ready Spell, is the only thing the reacting unit may do)
    if (lockedAssist || pendingAssistDeployment || providerChain || readySpellReact) {
      showNotification("Please resolve your active choice first.");
      return;
    }
    if (!activeTurnUnit) return;
    if (isUnitMovementDisabled(activeTurnUnit)) {
      showNotification(getMoveBlockedMessage(activeTurnUnit));
      return;
    }
    // A free move waiting to be taken (e.g. Strike and Withdraw's): Move keeps move mode on for it, rather than turning
    // it off (the free move's Skip is how to pass it up)
    if (pendingFreeMove && pendingFreeMove.unitInstanceId === activeTurnUnit.instanceId) {
      setActiveAbility(null);
      setIsMovingMode(true);
      showNotification(`${pendingFreeMove.sourceName}: click a highlighted tile to move 1 tile for free, or click Skip.`);
      return;
    }
    if (!canOmnipresenceUnitMove(activeTurnUnit)) {
      showNotification("Magical Omnipresence: This unit may only move once per turn (already moved this turn).");
      return;
    }
    const moveCost = getUniversalMoveCost(activeTurnUnit, unitsOnBoard);
    if (activeTurnUnit.currentAp < moveCost) {
      showNotification(`Not enough AP to move (Requires ${moveCost} AP).`);
      return;
    }
    setActiveAbility(null);
    // Turning move mode on starts a run of moves (see the effect below); turning it off ends the run
    moveRunRef.current = isMovingMode ? null : { unitId: activeTurnUnit.instanceId, hex: activeTurnUnitHex };
    setIsMovingMode((prev) => {
      const next = !prev;
      if (next) {
        const hasOmni = hasMagicalOmnipresence(activeTurnUnit);
        const hasEsoteric = hasEsotericPathways(activeTurnUnit);
        let msg = `Move Mode: Click any highlighted surrounding tile to move (${moveCost} AP).`;
        if (hasOmni) {
          msg = `Move Mode (Magical Omnipresence): Click any highlighted tile within Range 1-2 to place this unit there (${moveCost} AP). It can't move again this turn.`;
        } else if (hasEsoteric) {
          msg = `Move Mode: Click any highlighted tile to move (${moveCost} AP). Wraparound movement active via Esoteric Pathways.`;
        }
        showNotification(msg);
      }
      return next;
    });
  };

  // After a move made with the Move button, move mode comes back on by itself, as if Move were pressed again, for as
  // long as the unit can still move and nothing else has been chosen. Choosing anything else ends the run: an ability,
  // Draw, a card from hand, an Assist, or Move again (to cancel).
  const moveRunRef = useRef<{ unitId: string; hex: string | null } | null>(null);
  useEffect(() => {
    const run = moveRunRef.current;
    if (!run) return;
    if (!activeTurnUnit || activeTurnUnit.instanceId !== run.unitId || activeAbility || multiStageState || providerChain || selectedHandIndex !== null || isAssistModalOpen || lockedAssist) {
      moveRunRef.current = null;
      return;
    }
    // (only once a move has actually happened, and once it and anything it set off are done)
    if (isMovingMode || activeTurnUnitHex === run.hex) return;
    if (pendingFreeMove || pendingRabbleMove || pendingMomentumCharge || anyPopupOpen || popupQueue.length > 0 || cardChoicePrompt || isTurnTransitioning || readySpellReact) return;
    run.hex = activeTurnUnitHex;
    const canMoveAgain =
      gamePhase === 'playing' &&
      !isUnitMovementDisabled(activeTurnUnit) &&
      canOmnipresenceUnitMove(activeTurnUnit) &&
      activeTurnUnit.currentAp >= getUniversalMoveCost(activeTurnUnit, unitsOnBoard);
    if (!canMoveAgain) {
      moveRunRef.current = null;
      return;
    }
    setIsMovingMode(true);
  });

  // Likewise an ability that needs a target: once it's been used, it's selected again by itself, as if its button were
  // pressed again, for as long as the unit can still use it and nothing else has been chosen. Clicking away (cancelling
  // it) or choosing anything else ends the run. (Not for abilities used for free through another one, and not for the
  // computer, which picks each action itself.)
  // committedAt: when a target was clicked for it (or a multi-stage step taken): it's being used, so the run waits for
  // the use to be recorded rather than taking the ability's deselection for a cancel (some attacks finish a moment after
  // they deselect, e.g. Cloudsplitter Glaive's mirrored damage). borrowed: an ability used through another (e.g. Floating
  // Weapon's choice of melee attack): that same choice is selected again, through the one borrowing it (ability).
  const abilityRunRef = useRef<{
    unitId: string;
    ability: CardAbility;
    usesBefore: number;
    committedAt?: number;
    borrowed?: CardAbility;
  } | null>(null);

  // What a provider does once the ability it used has resolved, from its useAbility's after list (e.g. Oldest Trick:
  // "Then, if an enemy unit moved during that ability, loot 1"; Guardian Swoop: "Then, if this unit moved during that
  // ability, friendly units surrounding it armour up to 2"):
  //   { type: 'loot', amount, if: 'enemyUnitMovedDuringIt' }
  //   { type: 'armour', target: 'friendlyUnitsSurroundingSelf', upTo, if: 'selfMovedDuringIt' }
  // Where every unit stood is noted as the provider is used; once nothing is being targeted or chosen any more and the
  // provider's use has been recorded, the board is compared (a cancelled use does nothing).
  // "Choose a direction. Move this unit and each friendly unit surrounding it 1 tile in that direction. Then deal 9 damage
  // to a surrounding enemy unit. Then, if this ability dealt damage and at least 1 other friendly unit was blocked from
  // moving during it, it hits the same unit again for 4 damage" (e.g. Call of Cock-a-Doodle-Duty). The move is made as
  // the direction is chosen (handleAbilityClick); its strikes come here, on the board as it then is:
  //   { type: 'move', target: 'selfAndFriendlyUnitsSurroundingSelf', distance: 1, direction: 'chosen', free: true }
  //   { type: 'damage', amount, target: 'chosenEnemyUnitSurroundingSelf' }
  //   { type: 'damage', amount, target: 'sameUnit', if: 'dealtDamageAndOtherFriendlyBlocked' }
  const groupMoveStrikeRef = useRef<{
    stage: 'strike' | 'again';
    unitId: string;
    ability: CardAbility;
    blockedOthers: boolean;
    targetId?: string;
    cost: number;
    newAp: number;
  } | null>(null);
  useEffect(() => {
    const p = groupMoveStrikeRef.current;
    if (!p) return;
    if (activeAbility || multiStageState || providerChain || pendingFreeMove || anyPopupOpen || popupQueue.length > 0 || cardChoicePrompt || readySpellReact) return;
    groupMoveStrikeRef.current = null;
    const end = () => {
      if (p.cost > 0 && p.newAp <= 0) switchTurn(false);
    };
    if (!activeTurnUnit || !activeTurnUnitHex || activeTurnUnit.instanceId !== p.unitId) {
      end();
      return;
    }
    const effs = (p.ability.effects || []) as any[];
    const strike = effs.find((e) => e.type === 'damage' && e.target === 'chosenEnemyUnitSurroundingSelf');
    const again = effs.find((e) => e.type === 'damage' && e.target === 'sameUnit');
    if (p.stage === 'again') {
      const h = Object.keys(unitsOnBoard).find((k) => unitsOnBoard[k].instanceId === p.targetId);
      if (h && again) {
        const name = unitsOnBoard[h].card.name;
        const res = applyAttackDamageToHex(h, again.amount, p.ability, { targeted: true });
        showNotification(`${p.ability.name}: a friendly unit was blocked, so it hit ${name} again for ${res.damageDealt}${res.isDefeated ? ' (Defeated!)' : ''}.`);
      }
      end();
      return;
    }
    const enemies = getSurroundingHexes(activeTurnUnitHex).filter((h) => unitsOnBoard[h] && unitsOnBoard[h].owner !== activeTurnUnit.owner);
    if (!strike || enemies.length === 0) {
      showNotification(`${p.ability.name}: no enemy unit surrounds ${activeTurnUnit.card.name} to strike.`);
      end();
      return;
    }
    askCardChoice(
      {
        title: p.ability.name,
        message: `Choose a surrounding enemy unit to deal ${strike.amount} damage to.`,
        player: activeTurnUnit.owner,
        board: 'tile',
        options: enemies.map((h) => ({ label: `${unitsOnBoard[h].card.name} (${h})`, value: h, hex: h }))
      },
      (h) => {
        const victim = unitsOnBoard[h];
        if (!victim) {
          end();
          return;
        }
        const res = applyAttackDamageToHex(h, strike.amount, p.ability, { targeted: true });
        showNotification(`${activeTurnUnit.card.name}'s ${p.ability.name} dealt ${res.damageDealt} damage to ${victim.card.name}${res.isDefeated ? ' (Defeated!)' : ''}.`);
        if (again && res.damageDealt > 0 && p.blockedOthers && !res.isDefeated) {
          groupMoveStrikeRef.current = { ...p, stage: 'again', targetId: victim.instanceId };
          return;
        }
        end();
      }
    );
  });
  const providerAfterRef = useRef<{
    unitId: string;
    parent: CardAbility;
    usesBefore: number;
    startHexes: Record<string, string>;
  } | null>(null);
  const noteProviderAfter = (unit: BattlefieldUnit, parent: CardAbility) => {
    const use: any = (parent.effects || []).find((e: any) => e.type === 'useAbility');
    if (!Array.isArray(use?.after) || use.after.length === 0) {
      providerAfterRef.current = null;
      return;
    }
    const startHexes: Record<string, string> = {};
    Object.entries(unitsOnBoard).forEach(([h, u]) => (startHexes[u.instanceId] = h));
    providerAfterRef.current = {
      unitId: unit.instanceId,
      parent,
      usesBefore: unit.usedTurnCounts?.[parent.id] || 0,
      startHexes
    };
  };
  useEffect(() => {
    const pending = providerAfterRef.current;
    if (!pending) return;
    if (activeAbility || multiStageState || providerChain || pendingChainInstant) return;
    if (pendingFreeMove || pendingRabbleMove || pendingMomentumCharge || anyPopupOpen || popupQueue.length > 0 || cardChoicePrompt || readySpellReact) return;
    providerAfterRef.current = null;
    const board = unitsOnBoardRef.current;
    const hex = Object.keys(board).find((h) => board[h].instanceId === pending.unitId);
    const unit = hex ? board[hex] : null;
    // (used, rather than cancelled: its use count went up)
    if (!unit || !hex || (unit.usedTurnCounts?.[pending.parent.id] || 0) <= pending.usesBefore) return;
    const use: any = (pending.parent.effects || []).find((e: any) => e.type === 'useAbility');
    const nowHexes: Record<string, string> = {};
    Object.entries(board).forEach(([h, u]) => (nowHexes[u.instanceId] = h));
    const moved = (id: string) => Boolean(pending.startHexes[id] && nowHexes[id] && pending.startHexes[id] !== nowHexes[id]);
    const enemyMoved = Object.values(board).some((u) => u.owner !== unit.owner && moved(u.instanceId));
    const selfMoved = moved(unit.instanceId);
    ((use?.after || []) as any[]).forEach((e) => {
      if (e.if === 'enemyUnitMovedDuringIt' && !enemyMoved) return;
      if (e.if === 'selfMovedDuringIt' && !selfMoved) return;
      if (e.type === 'loot' && typeof e.amount === 'number') {
        triggerLoot(unit.owner, e.amount, pending.parent.name, unit.card.name, { unitHex: hex });
      } else if (e.type === 'armour' && e.target === 'friendlyUnitsSurroundingSelf' && typeof e.upTo === 'number') {
        const names: string[] = [];
        setUnitsOnBoard((prev) => {
          const at = Object.keys(prev).find((h) => prev[h].instanceId === unit.instanceId);
          if (!at) return prev;
          let next = prev;
          getSurroundingHexes(at).forEach((h) => {
            const u = next[h];
            if (!u || u.owner !== unit.owner || isImmuneToNonDamageEffects(u) || u.armour >= e.upTo) return;
            next = { ...next, [h]: { ...u, armour: e.upTo } };
          });
          return next;
        });
        getSurroundingHexes(hex).forEach((h) => {
          const u = board[h];
          if (u && u.owner === unit.owner && u.armour < e.upTo) names.push(u.card.name);
        });
        showNotification(
          names.length > 0
            ? `${pending.parent.name}: ${unit.card.name} moved, so ${names.join(', ')} armoured up to ${e.upTo}.`
            : `${pending.parent.name}: ${unit.card.name} moved, but no surrounding friendly unit needed armour.`
        );
      }
    });
  });
  useEffect(() => {
    const run = abilityRunRef.current;
    if (!run) return;
    // (still targeting it, or something it set off is still open)
    if (activeAbility || multiStageState || providerChain) return;
    if (pendingFreeMove || pendingRabbleMove || pendingMomentumCharge || anyPopupOpen || popupQueue.length > 0 || cardChoicePrompt || isTurnTransitioning || readySpellReact) return;
    // Used (its count went up), rather than cancelled. A use committed by a target click may take a moment to be
    // recorded: wait for it (a few seconds at most)
    const used = Boolean(activeTurnUnit) && (activeTurnUnit!.usedTurnCounts?.[run.ability.id] || 0) > run.usesBefore;
    if (!used && run.committedAt && Date.now() - run.committedAt < 3000 && activeTurnUnit?.instanceId === run.unitId) return;
    abilityRunRef.current = null;
    if (!used || !activeTurnUnit || activeTurnUnit.instanceId !== run.unitId || isMovingMode || selectedHandIndex !== null || isAssistModalOpen || lockedAssist) return;
    if (gamePhase !== 'playing' || (endlessMode && activePlayer === ENDLESS_CPU)) return;
    const canUseAgain =
      activeTurnUnit.currentAp >= getAbilityApCost(withCurrentCost(run.ability, activeTurnUnit)) &&
      // (also false while it's locked, e.g. Overload Gemstone)
      canUseAbilityThisTurn(activeTurnUnit, run.ability).allowed &&
      (!run.borrowed ||
        (canUseAbilityThisTurn(activeTurnUnit, run.borrowed).allowed &&
          getQualifyingPromotedAbilities(run.ability, activeTurnUnit.promotedCards, activeTurnUnit).some((q) => q.ability.id === run.borrowed!.id)));
    if (!canUseAgain) return;
    if (run.borrowed) handlePromotedAbilitySelect(run.borrowed, run.ability);
    else handleAbilityClick(run.ability);
  });
  // A target clicked (or a multi-stage step taken) for the ability being run: it's being used
  const commitAbilityRun = () => {
    if (abilityRunRef.current && !abilityRunRef.current.committedAt) abilityRunRef.current.committedAt = Date.now();
  };

  // Multi-Stage Target Information (prompts and legal hexes for current stage)
  const multiStageTargetInfo = useMemo(() => {
    if (!multiStageState) return null;
    return getMultiStageTargetInfo(multiStageState, unitsOnBoard, activePlayer);
  }, [multiStageState, unitsOnBoard, activePlayer]);

  // Tiles an ability reaches from a hex (the range indicator), outside of any multi-stage step
  const getAbilityRangeHexesFrom = (ability: CardAbility, sourceHex: string, attackerUnit: BattlefieldUnit | null): string[] => {
    // No range, but tiles around chosen units (e.g. Light-Speed Relocation: "an empty tile surrounding a friendly unit, or
    // an empty tile surrounding an enemy unit that this unit has damaged this turn"): { targetTiles: { surrounding:
    // ['friendlyUnits' (other than this one), 'enemyUnitsDamagedBySelfThisTurn'] } }
    const around: string[] | undefined = (ability as any).targetTiles?.surrounding;
    if (Array.isArray(around) && attackerUnit) {
      const damaged = new Set(attackerUnit.damagedEnemyIdsThisTurn || []);
      const tiles = new Set<string>();
      Object.entries(unitsOnBoard).forEach(([h, u]) => {
        if (u.instanceId === attackerUnit.instanceId) return;
        const friendly = u.owner === attackerUnit.owner;
        const qualifies =
          (around.includes('friendlyUnits') && friendly) ||
          (around.includes('enemyUnitsDamagedBySelfThisTurn') && u.owner !== attackerUnit.owner && damaged.has(u.instanceId));
        if (qualifies) getSurroundingHexes(h).forEach((t) => tiles.add(t));
      });
      tiles.delete(sourceHex);
      return [...tiles];
    }
    // Reckless Leap: show a line of 2 tiles in each straight line direction
    if (getStraightLeapDistance(ability) !== null) {
      const lines = getAllStraightLinesFromHex(sourceHex);
      const leap: any = ((ability.effects || []) as any[]).find((e: any) => e.type === 'move');
      const leapTiles: number = typeof leap?.distance === 'number' ? leap.distance : leap?.distance?.max ?? 1;
      return lines.map((line) => line.slice(0, leapTiles)).flat();
    }

    // Straight-line abilities show range indicators in the 6 straight lines of hexes in each direction
    if (isStraightLineAbility(ability)) {
      const lineMax = Array.isArray(ability.range) && ability.range.length > 1 ? ability.range[1] : undefined;
      return getAllStraightLinesFromHex(sourceHex).map((line) => (lineMax ? line.slice(0, lineMax) : line)).flat();
    }

    if (isChargeFlightAbility(ability)) {
      const spec = getChargeFlightSpec(ability);
      const maxL = Math.max(...spec.possiblePathLengths);
      return getHexesInRange(sourceHex, 1, maxL);
    }

    const pathSpec = getPathSpec(ability);
    if (pathSpec) {
      // (a path that must come back round, e.g. Complete Circuit: how far out it can go and still deal damage)
      return getHexesInRange(sourceHex, 1, pathSpec.loop ? 5 : pathSpec.maxLength);
    }

    const bonusRange = getUnitBonusRange(attackerUnit);

    if (
      (!ability.effects?.some((e) => e.type === 'damage') &&
        // (not one that targets a unit in range, then places it around this unit, e.g. Drag and Drop)
        ability.target !== 'friendlyUnit' &&
        ability.target !== 'anyUnit' &&
        ability.effects?.some((e) => e.tile === 'chosenEmptySurrounding' || e.tile === 'chosenEmptySurroundingSelf'))
    ) {
      if (bonusRange > 0) {
        return getHexesInRange(sourceHex, 1, 1 + bonusRange);
      }
      return getSurroundingHexes(sourceHex);
    }

    const { minRange, maxRange } = getEffectiveAbilityRange(ability, attackerUnit);
    const inRange = getHexesInRange(sourceHex, minRange, maxRange);
    // "If this unit has moved this turn, its melee attacks have an additional 1 range against targets in the direction
    // moved and the 2 other directions on either side of it" (e.g. Nine Eyes): { type: 'modifyRange', appliesTo:
    // 'meleeAttacks', amount, if: 'self.movedThisTurn', directions: 'lastMovedAndEitherSide' }. Read as the straight
    // lines in those 3 directions.
    const dirs = attackerUnit?.movedDirectionsThisTurn || [];
    if (attackerUnit?.movedThisTurn && dirs.length > 0 && isStatedMeleeAbility(ability)) {
      const lastDir = dirs[dirs.length - 1];
      getUnitPassives(attackerUnit).forEach((p) =>
        (p.effects || []).forEach((e: any) => {
          if (e.type !== 'modifyRange' || e.appliesTo !== 'meleeAttacks' || e.directions !== 'lastMovedAndEitherSide') return;
          const extra = typeof e.amount === 'number' ? e.amount : 1;
          const src = parseHexId(sourceHex);
          if (!src) return;
          const c = offsetToCube(src.col, src.rowIdx);
          [lastDir - 1, lastDir, lastDir + 1].forEach((d) => {
            const v = CUBE_DIRECTIONS[(d + 6) % 6];
            for (let k = maxRange + 1; k <= maxRange + extra; k++) {
              const o = cubeToOffset(c.q + v.dq * k, c.r + v.dr * k);
              if (o.col < 0 || o.col > 7 || o.rowNum < 1 || o.rowNum > 6) break;
              const h = toHexId(o.col, o.rowNum);
              if (!inRange.includes(h)) inRange.push(h);
            }
          });
        })
      );
    }
    // "This unit's ranged attacks can always target a unit it has damaged this turn, regardless of range" (e.g. Mark of
    // Predation): { type: 'ignoreRange', for: 'rangedAttacks', target: 'unitsDamagedBySelfThisTurn' }. A ranged attack is
    // a damaging ability with a range that isn't melee (so "Range 1" counts, e.g. Nemesis Whirlwind).
    if (
      attackerUnit &&
      !isStatedMeleeAbility(ability) &&
      Array.isArray(ability.range) &&
      ability.range.length > 0 &&
      ability.effects?.some((e: any) => e.type === 'damage' && e.target !== 'self') &&
      getUnitPassives(attackerUnit).some((p) =>
        (p.effects || []).some((e: any) => e.type === 'ignoreRange' && e.for === 'rangedAttacks' && e.target === 'unitsDamagedBySelfThisTurn')
      )
    ) {
      const damaged = new Set(attackerUnit.damagedIdsThisTurn || []);
      Object.entries(unitsOnBoard).forEach(([h, u]) => {
        if (damaged.has(u.instanceId) && h !== sourceHex && !inRange.includes(h)) inRange.push(h);
      });
    }
    return inRange;
  };

  // Ability Range Hexes (Range indicator showing reachable tiles for the ability)
  // "Then, use a ... from among the promoted cards against the target" (e.g. Gemstone Hammer): while the borrowed ability
  // is being used, the only tile it may be used on is the provider's target's (wherever that is, whatever the borrowed
  // ability's own range). null when no such ability is being used; '' when its target is gone (or was never set).
  const lockedChainTargetHex = useMemo((): string | null => {
    const chain = providerChain;
    if (!chain?.spec.afterOwnHit || !activeAbility?.inProviderChain || activeAbility.id === `${chain.parent.id}__own_hit`) return null;
    if (!chain.targetInstanceId) return '';
    return Object.keys(unitsOnBoard).find((h) => unitsOnBoard[h].instanceId === chain.targetInstanceId) || '';
  }, [providerChain, activeAbility, unitsOnBoard]);

  const dropSpots = useMemo(
    () => (dropCarry && activeTurnUnitHex ? getSurroundingHexes(activeTurnUnitHex).filter((h) => !unitsOnBoard[h]) : null),
    [dropCarry, activeTurnUnitHex, unitsOnBoard]
  );

  const abilityRangeHexes = useMemo(() => {
    if (!activeAbility) return [];
    if (dropSpots) return dropSpots;
    if (lockedChainTargetHex !== null) return lockedChainTargetHex ? [lockedChainTargetHex] : [];
    const sourceHex = lockedAssist ? lockedAssist.unitHex : activeTurnUnitHex;
    if (!sourceHex) return [];

    // For multi-stage abilities, range highlighting adapts to the active stage
    if (multiStageState) {
      if (multiStageState.ability.id === 'realm_warp' && multiStageState.stage === 2 && multiStageState.targets[0]) {
        return getSurroundingHexes(multiStageState.targets[0]);
      }
      if (multiStageState.ability.id === 'spirit_away' && multiStageState.stage === 3 && multiStageState.targets[1]) {
        return getSurroundingHexes(multiStageState.targets[1]);
      }
      if (
        multiStageState.ability.id === 'swooping_pounce' &&
        multiStageState.stage === 2 &&
        multiStageState.targets[0]
      ) {
        return getSurroundingHexes(multiStageState.targets[0]);
      }
      if (multiStageState.ability.id === 'sidestepping_crush') {
        if (multiStageState.stage === 1) {
          return getSurroundingHexes(sourceHex);
        } else if (multiStageState.stage === 2 && multiStageState.casterHex) {
          return getSurroundingHexes(multiStageState.casterHex);
        }
      }
      if (multiStageState.metadata?.tiebreakEmptyHexes && multiStageState.metadata.tiebreakEmptyHexes.length > 0) {
        return multiStageState.metadata.tiebreakEmptyHexes;
      }
      if (multiStageState.metadata?.flailTileBehind) {
        return [multiStageState.metadata.flailTileBehind];
      }
      if (multiStageState.metadata?.vaultTiles) {
        return multiStageState.metadata.vaultTiles;
      }
    }

    const attackerUnit = lockedAssist
      ? unitsOnBoard[lockedAssist.unitHex]
      : (activeTurnUnitHex ? unitsOnBoard[activeTurnUnitHex] : null);
    return getAbilityRangeHexesFrom(activeAbility, sourceHex, attackerUnit);
  }, [activeAbility, activeTurnUnitHex, lockedAssist, unitsOnBoard]);

  // Hovering an ability on the big card previews its range (only abilities that have one; nothing otherwise).
  // Only drawn on the board: targeting always uses abilityRangeHexes.
  const [hoveredActionAbility, setHoveredActionAbility] = useState<CardAbility | null>(null);
  // The menu can go away under the mouse (e.g. the turn ends), so a new acting unit starts with no preview
  useEffect(() => {
    setHoveredActionAbility(null);
  }, [activeTurnUnitHex]);
  const previewRangeHexes = useMemo(() => {
    if (activeAbility || !hoveredActionAbility || !activeTurnUnitHex) return [];
    const hasRange =
      (Array.isArray(hoveredActionAbility.range) && hoveredActionAbility.range.length > 0) ||
      isStraightLineAbility(hoveredActionAbility) ||
      isChargeFlightAbility(hoveredActionAbility) ||
      Boolean(getPathSpec(hoveredActionAbility));
    if (!hasRange) return [];
    return getAbilityRangeHexesFrom(hoveredActionAbility, activeTurnUnitHex, unitsOnBoard[activeTurnUnitHex] || null);
  }, [activeAbility, hoveredActionAbility, activeTurnUnitHex, unitsOnBoard]);

  // The tiles an ability could be aimed at from sourceHex, given its range tiles (before the "can't be targeted" checks:
  // see filterTargetableHexes). Asked of the ability in use (rawValidAttackHexes) and of abilities not yet chosen (which
  // of the unit's options to pulse, see pulsingActionKeys), so both follow the same rules.
  const getAbilityTargetHexes = (
    activeAbility: CardAbility,
    sourceHex: string,
    attackerUnit: BattlefieldUnit | null,
    abilityRangeHexes: string[]
  ): string[] => {
    const canTargetFriendly = hasFeedingFrenzy(attackerUnit);

    const allowEmpty =
      Boolean((activeAbility as any).allowEmptyTileTarget);

    const isReactEffect =
      activeAbility.tags?.includes('react') ||
      Boolean((activeAbility as any).isReactEffect);

    // Reckless Leap: empty tiles within a line of 2 tiles in each straight line direction
    if (getStraightLeapDistance(activeAbility) !== null) {
      const lines = getAllStraightLinesFromHex(sourceHex);
      const legalHexes: string[] = [];
      lines.forEach((line) => {
        const leapEff: any = ((activeAbility.effects || []) as any[]).find((e: any) => e.type === 'move');
        const twoTiles = line.slice(0, typeof leapEff?.distance === 'number' ? leapEff.distance : leapEff?.distance?.max ?? 1);
        twoTiles.forEach((hexId) => {
          if (!unitsOnBoard[hexId]) {
            legalHexes.push(hexId);
          }
        });
      });
      return legalHexes;
    }

    // 1. Straight-line abilities: First unit on each of the 6 lines (or empty hexes if allowEmpty)
    if (isStraightLineAbility(activeAbility)) {
      // A range on a straight-line ability caps how far each line reaches (e.g. Belch Flames: first unit within 3)
      // (plus range from passives, e.g. Root Conduction). A minimum range (e.g. Barbed Tether: 2-3) means a first unit
      // closer than that blocks the line.
      const lineMax =
        Array.isArray(activeAbility.range) && activeAbility.range.length > 1
          ? activeAbility.range[1] + getAbilityRangePassiveBonus(attackerUnit)
          : undefined;
      const lineMin = Array.isArray(activeAbility.range) && activeAbility.range.length > 1 ? activeAbility.range[0] : 1;
      const lines = getAllStraightLinesFromHex(sourceHex).map((line) => (lineMax ? line.slice(0, lineMax) : line));
      const enemyTargets: string[] = [];
      // One that hits every unit in the line (e.g. Quartz Ray) isn't stopped by an ally: any line with an enemy in it
      // can be fired along, by clicking any unit in it (the allies in the way are hit too)
      if (activeAbility.effects?.some((e) => e.type === 'damage' && (e as any).area === 'allUnitsInLine')) {
        lines.forEach((line) => {
          const reach: string[] = [];
          for (const [lineIdx, hexId] of line.entries()) {
            const u = unitsOnBoard[hexId];
            if (!u || lineIdx + 1 < lineMin) continue;
            if (isReactEffect && isImmuneToReactEffects(u)) break;
            reach.push(hexId);
          }
          if (reach.some((h) => unitsOnBoard[h].owner !== activePlayer)) enemyTargets.push(...reach);
        });
        return enemyTargets;
      }
      lines.forEach((line) => {
        for (const [lineIdx, hexId] of line.entries()) {
          const u = unitsOnBoard[hexId];
          if (u) {
            if (isReactEffect && isImmuneToReactEffects(u)) {
              break;
            }
            if (lineIdx + 1 < lineMin) break;
            if (u.owner !== activePlayer || (canTargetFriendly && hexId !== sourceHex)) {
              enemyTargets.push(hexId);
            }
            break;
          } else if (allowEmpty) {
            enemyTargets.push(hexId);
          }
        }
      });
      return enemyTargets;
    }

    // 2. Abilities targeting an empty tile (e.g. Stone Wall, Build Structure, Pitch Camp, Shade Step, Vanish)
    if (isAbilityTargetingEmptyTile(activeAbility)) {
      // (not one already chosen for a token, e.g. Trickery of Light's first tile)
      return abilityRangeHexes.filter(
        (hexId) =>
          !unitsOnBoard[hexId] &&
          !tokenTilesPicked.includes(hexId) &&
          // "empty scorched tile target" (e.g. Fiery Emergence)
          (!(activeAbility as any).tileMustBeScorched || isTileScorched(hexId, unitsOnBoard, scorchedTiles))
      );
    }

    // 3. Abilities targeting a specific unit type (e.g. Reinforce Structure targeting Obstructing Wall)
    if (activeAbility.target === 'obstructingWall') {
      return abilityRangeHexes.filter((hexId) => {
        const u = unitsOnBoard[hexId];
        // (an Obstructing Wall token only, not any wall: e.g. not an Illusory Wall)
        return u && u.card.id === 'obstructing_wall';
      });
    }

    // "Place this unit on the tile behind the target" (e.g. Shadow Emergence): any other unit with an empty tile behind
    // it (from its opponent's perspective)
    if (isPlaceBehindTargetAbility(activeAbility)) {
      return abilityRangeHexes.filter((hexId) => {
        const u = unitsOnBoard[hexId];
        if (!u || hexId === sourceHex) return false;
        // "Targets empty tile behind an enemy unit", behind as the player using it sees it
        if (u.owner === activePlayer) return false;
        const behind = getTileBehindFor(hexId, activePlayer);
        return Boolean(behind && !unitsOnBoard[behind]);
      });
    }

    // Friendly Unit targeting (e.g. Broaden Search, Soothing Sap)
    if (activeAbility.target === 'friendlyUnit') {
      return abilityRangeHexes.filter((hexId) => {
        const u = unitsOnBoard[hexId];
        return u && u.owner === activePlayer && hexId !== sourceHex;
      });
    }
    // Friendly or enemy unit targeting (e.g. Tree's Bounty: damages an enemy, heals a friendly)
    if (activeAbility.target === 'anyUnit' && !activeAbility.isMultiStage) {
      return abilityRangeHexes.filter((hexId) => Boolean(unitsOnBoard[hexId]) && hexId !== sourceHex);
    }

    // 4. Abilities targeting ANY tile (e.g. Exploding Fireball, Powder Charge, Rain of Arrows, Acidic Bile, Starburst, Human Cannonball)
    if (isAbilityTargetingAnyTile(activeAbility)) {
      return abilityRangeHexes;
    }

    // 5. Standard unit attack abilities: Enemy units within ability range (plus friendly units if Feeding Frenzy)
    // If ability only targets self (e.g. self-damage like Profane Insight), valid target is self
    if (
      getAbilitySelfDamage(activeAbility) > 0 &&
      !activeAbility.tags?.includes('melee') &&
      !activeAbility.tags?.includes('ranged') &&
      !isAreaAttack(activeAbility)
    ) {
      return [sourceHex];
    }

    const hexesWithTargets: string[] = [];
    abilityRangeHexes.forEach((hexId) => {
      const unit = unitsOnBoard[hexId];
      if (unit) {
        if (isReactEffect && isImmuneToReactEffects(unit)) {
          return;
        }
        if (unit.owner !== activePlayer) {
          hexesWithTargets.push(hexId);
        } else if (canTargetFriendly && hexId !== sourceHex) {
          hexesWithTargets.push(hexId);
        }
      } else if (allowEmpty) {
        hexesWithTargets.push(hexId);
      }
    });
    return hexesWithTargets;
  };

  // Legal Hex Targets for Active Ability (Units or Tiles)
  const rawValidAttackHexes = useMemo(() => {
    if (!activeAbility) return [];
    const sourceHex = lockedAssist ? lockedAssist.unitHex : activeTurnUnitHex;
    if (!sourceHex) return [];
    // 0. Multi-stage abilities: return valid targets for the current stage
    if (multiStageTargetInfo) return multiStageTargetInfo.validHexes;
    const attackerUnit = lockedAssist
      ? unitsOnBoard[lockedAssist.unitHex]
      : (activeTurnUnitHex ? unitsOnBoard[activeTurnUnitHex] : null);
    return getAbilityTargetHexes(activeAbility, sourceHex, attackerUnit, abilityRangeHexes);
  }, [activeAbility, activeTurnUnitHex, lockedAssist, abilityRangeHexes, unitsOnBoard, activePlayer, multiStageTargetInfo, tokenTilesPicked]);

  // A unit that can't be targeted right now (e.g. after Vanish) can't be picked by an enemy's ability. Abilities aimed
  // at a tile still hit whatever is on it.
  // The tiles among hexes the ability may really be aimed at: a unit that can't be targeted right now (e.g. after
  // Vanish) can't be picked, and an ability's own "use only against..." rules (Chew Up, Deep Freeze, from behind,
  // surrounding a token). inMultiStage: hexes are a multi-stage ability's step (its own rules already applied).
  const filterTargetableHexes = (
    ability: CardAbility | null,
    hexes: string[],
    attacker: BattlefieldUnit | null,
    attackerHex: string | null,
    inMultiStage: boolean
  ): string[] =>
    hexes.filter((h) => {
      if (isUntargetableBy(unitsOnBoard[h], activePlayer)) return false;
      // "Basic unit target" (e.g. Engulf in Winds)
      if (!inMultiStage && (ability as any)?.targetMustBeBasic) {
        const card = unitsOnBoard[h]?.card;
        if (!card || !(card.basic === true || card.reinforce?.mode === 'basic')) return false;
      }
      // "Use only against targets that this unit has already attacked this turn" (e.g. Chew Up)
      if (!inMultiStage && ability?.requires === 'target.attackedBySelfThisTurn') {
        return Boolean(unitsOnBoard[h] && hasAttackedUnitThisTurn(attacker, unitsOnBoard[h].instanceId));
      }
      // "Use this ability only against a target that this unit has dealt damage to this turn" (e.g. Deep Freeze)
      if (!inMultiStage && ability?.requires === 'target.damagedBySelfThisTurn') {
        return Boolean(unitsOnBoard[h] && (attacker?.damagedIdsThisTurn || []).includes(unitsOnBoard[h].instanceId));
      }
      // "Use only if this attack is (not) made from the tile behind the target" (e.g. Gleeful Execution, Carve a Smile)
      if (!inMultiStage && attacker && attackerHex && unitsOnBoard[h] && (ability?.requires === 'selfOnTileBehindTarget' || ability?.requires === '!selfOnTileBehindTarget')) {
        const behind = isAttackFromBehind(attackerHex, h, unitsOnBoard[h].owner, ability);
        return ability.requires === 'selfOnTileBehindTarget' ? behind : !behind;
      }
      // "A unit surrounding a Toadstool" (e.g. Spray of Spores): next to one of your tokens of that kind
      const tokenReq = !inMultiStage && ability?.requires?.match(/^target\.surroundingFriendlyToken:(.+)$/);
      if (tokenReq) {
        return getSurroundingHexes(h).some(
          (s) => unitsOnBoard[s] && unitsOnBoard[s].owner === activePlayer && unitsOnBoard[s].card.id === tokenReq[1]
        );
      }
      return true;
    });

  const validAttackHexes = useMemo(() => {
    // (the tile to place a chosen unit on, e.g. Drag and Drop: the empty tiles around the unit using it)
    if (dropSpots) return dropSpots;
    // (a borrowed ability locked to its provider's target, e.g. Gemstone Hammer's: only that target)
    if (lockedChainTargetHex !== null) return lockedChainTargetHex ? [lockedChainTargetHex] : [];
    const targetsTile = isAbilityTargetingAnyTile(activeAbility) || Boolean(multiStageTargetInfo?.isTileTarget);
    if (targetsTile) return rawValidAttackHexes;
    const attacker = activeTurnUnitHex ? unitsOnBoard[activeTurnUnitHex] : null;
    return filterTargetableHexes(activeAbility, rawValidAttackHexes, attacker, activeTurnUnitHex, Boolean(multiStageTargetInfo));
  }, [rawValidAttackHexes, activeAbility, multiStageTargetInfo, unitsOnBoard, activePlayer, activeTurnUnitHex, lockedChainTargetHex, dropSpots]);

  // Promote and Fusion Target Calculations
  const selectedCardForReinforce = selectedHandIndex !== null ? activeHand[selectedHandIndex] : null;

  // Tiles the active player can't Reinforce onto (e.g. an enemy Sealed Gate's range 1)
  const sealedReinforceHexes = useMemo(
    () => getSealedReinforceHexes(activePlayer, unitsOnBoard),
    [activePlayer, unitsOnBoard]
  );

  const validPromoteHexes = useMemo(() => {
    if (activeTurnUnitHex && !abilityReinforcePending) return [];
    if (!selectedCardForReinforce || selectedCardForReinforce.reinforce?.mode !== 'promote') return [];
    // Promoting puts the new unit on the promoted unit's tile
    return getValidPromoteTargets(selectedCardForReinforce, unitsOnBoard, activePlayer).filter(
      (h) => !sealedReinforceHexes.has(h)
    );
  }, [activeTurnUnitHex, abilityReinforcePending, selectedCardForReinforce, unitsOnBoard, activePlayer, sealedReinforceHexes]);

  const fusionCheck = useMemo(() => {
    if (activeTurnUnitHex && !abilityReinforcePending) return null;
    if (!selectedCardForReinforce || selectedCardForReinforce.reinforce?.mode !== 'fusion') return null;
    return checkFusionMaterials(selectedCardForReinforce, unitsOnBoard, activePlayer);
  }, [activeTurnUnitHex, abilityReinforcePending, selectedCardForReinforce, unitsOnBoard, activePlayer]);

  const validFusionHexes = useMemo(() => {
    if (!fusionCheck || !fusionCheck.canFuse) return [];
    if (fusionSelectedHexes.length > 0) {
      // Find candidate hexes that can form a valid combination with all currently selected hexes
      const matchingCombos = fusionCheck.validCombinations.filter((c) =>
        fusionSelectedHexes.every((h) => c.hexes.includes(h))
      );
      const candidates = new Set<string>();
      matchingCombos.forEach((c) => c.hexes.forEach((h) => candidates.add(h)));
      return Array.from(candidates);
    }
    return fusionCheck.materialHexes;
  }, [fusionCheck, fusionSelectedHexes]);

  // Tribute Target Calculations: 2 basic units on your side of the board to sacrifice to the Graveyard
  const validTributeHexes = useMemo(() => {
    if (activeTurnUnitHex && !abilityReinforcePending) return [];
    if (!selectedCardForReinforce || selectedCardForReinforce.reinforce?.mode !== 'tribute') return [];
    // Once all its sacrifices are chosen, the empty tile on your back row it is placed on (Rule: Tribute)
    if (tributeSacrificeHexes.length >= (selectedCardForReinforce.reinforce?.count || 2)) {
      const backRow = activePlayer === 'player1' ? 1 : 6;
      return ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
        .map((c) => `${c}${backRow}`)
        .filter((h) => !unitsOnBoard[h] && !sealedReinforceHexes.has(h));
    }
    return Object.entries(unitsOnBoard)
      .filter(([hexId, u]) => {
        if (u.owner !== activePlayer || u.card.isWall) return false;
        const isBasic = isBasicMaterialUnit(u);
        if (!isBasic) return false;
        const rowNum = parseInt(hexId.slice(1), 10);
        return activePlayer === 'player1' ? (rowNum >= 1 && rowNum <= 3) : (rowNum >= 4 && rowNum <= 6);
      })
      .map(([hexId]) => hexId);
  }, [activeTurnUnitHex, abilityReinforcePending, selectedCardForReinforce, unitsOnBoard, activePlayer, tributeSacrificeHexes, sealedReinforceHexes]);

  // The hand cards that can be played now, during the pregame setup phase only (they swell gently, like the turn's
  // options on the big card): a basic unit with an empty back-row tile to go on, or a Promote, Fusion or Tribute unit
  // whose requirements are in play (by the same checks placing it makes, sealed tiles included). By index in the hand.
  const setupPlayableHandIndexes: Set<number> = useMemo(() => {
    const out = new Set<number>();
    if (gamePhase !== 'setup' || shownHandPlayer !== activePlayer) return out;
    if (localPlayer !== null && localPlayer !== activePlayer) return out;
    if (lockedAssist || pendingAssistDeployment || abilityReinforcePending) return out;
    const isP1 = activePlayer === 'player1';
    const backRow = isP1 ? 1 : 6;
    const emptyBackRow = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
      .map((c) => `${c}${backRow}`)
      .filter((h) => !unitsOnBoard[h] && !sealedReinforceHexes.has(h));
    // (a Tribute's sacrifices: friendly basic units on your side of the board)
    const friendlyBasics = Object.entries(unitsOnBoard)
      .filter(([hexId, u]) => {
        if (u.owner !== activePlayer || u.card.isWall) return false;
        const isBasic = isBasicMaterialUnit(u);
        if (!isBasic) return false;
        const rowNum = parseInt(hexId.slice(1), 10);
        return isP1 ? rowNum >= 1 && rowNum <= 3 : rowNum >= 4 && rowNum <= 6;
      })
      .map(([, u]) => u);
    shownHand.forEach((card, idx) => {
      const mode = card.reinforce?.mode;
      let playable = false;
      if (mode === 'promote') {
        playable = getValidPromoteTargets(card, unitsOnBoard, activePlayer).some((h) => !sealedReinforceHexes.has(h));
      } else if (mode === 'fusion') {
        const f = checkFusionMaterials(card, unitsOnBoard, activePlayer);
        playable = f.canFuse && f.materialHexes.some((h) => !sealedReinforceHexes.has(h));
      } else if (mode === 'tribute') {
        playable =
          emptyBackRow.length > 0 &&
          friendlyBasics.length >= (card.reinforce?.count || 2) &&
          countUnmetTributeSlots(card, friendlyBasics) === 0;
      } else {
        const isBasic = card.basic || mode === 'basic' || !card.reinforce;
        playable = Boolean(isBasic) && emptyBackRow.length > 0;
      }
      if (playable) out.add(idx);
    });
    return out;
  }, [gamePhase, shownHandPlayer, activePlayer, localPlayer, lockedAssist, pendingAssistDeployment, abilityReinforcePending, unitsOnBoard, sealedReinforceHexes, shownHand]);

  // A pulsing hand card's swell keeps the timing it started with (in step with the turn banner), so re-rendering the
  // hand never makes it jump; each card is keyed by its place and id
  const handPulseDelaysRef = useRef<Record<string, string>>({});
  const handPulseStyle = (key: string, on: boolean): React.CSSProperties => {
    if (!on) {
      delete handPulseDelaysRef.current[key];
      return {};
    }
    if (!handPulseDelaysRef.current[key]) handPulseDelaysRef.current[key] = String(pulseInStep().animationDelay);
    return { animationDelay: handPulseDelaysRef.current[key] };
  };

  // Assist Deployment Hexes: Unoccupied tiles on active player's back row (Row 1 for P1, Row 6 for P2)
  const boardChoiceHexes = (kind: 'tile' | 'unit'): string[] =>
    cardChoicePrompt?.board === kind && isMyDecision(cardChoicePrompt.player ?? activePlayer)
      ? cardChoicePrompt.options.map((o) => o.hex).filter((h): h is string => Boolean(h))
      : [];

  const assistDeployHexes = useMemo(() => {
    if (!pendingAssistDeployment) return [];
    const isP1 = activePlayer === 'player1';
    const backRowHexes = isP1
      ? ['A1', 'B1', 'C1', 'D1', 'E1', 'F1', 'G1', 'H1']
      : ['A6', 'B6', 'C6', 'D6', 'E6', 'F6', 'G6', 'H6'];
    return backRowHexes.filter((h) => !unitsOnBoard[h] && !sealedReinforceHexes.has(h));
  }, [pendingAssistDeployment, activePlayer, unitsOnBoard, sealedReinforceHexes]);

  // Scorches the tile a unit just left if a passive says so for this move number (e.g. Elemental Wake on moves 2 and 3).
  // Returns a note for the move notification.
  const scorchTileLeftByMove = (unit: BattlefieldUnit, fromHex: string, moveNumber: number): string => {
    const scorch = getMoveScorchEffect(unit, moveNumber);
    if (!scorch) return '';
    const opponent: PlayerId = unit.owner === 'player1' ? 'player2' : 'player1';
    setScorchedTiles((prev) => ({
      ...prev,
      [fromHex]: {
        expiresOnTurnEndFor: scorch.duration === 'untilEndOfTurn' ? unit.owner : opponent,
        casterPlayer: unit.owner
      }
    }));
    return ` ${scorch.passiveName}: ${fromHex} is scorched!`;
  };

  // Whether a card in hand could be reinforced right now (basic, promote, fusion or tribute)
  const canReinforceCardNow = (card: CardItem, player: PlayerId): boolean => {
    const mode = card.reinforce?.mode;
    const sealed = getSealedReinforceHexes(player, unitsOnBoard);
    if (mode === 'promote') return getValidPromoteTargets(card, unitsOnBoard, player).some((h) => !sealed.has(h));
    if (mode === 'fusion') {
      const check = checkFusionMaterials(card, unitsOnBoard, player);
      return check.canFuse && check.validCombinations.some((c) => c.hexes.some((h: string) => !sealed.has(h)));
    }
    if (mode === 'tribute') {
      const requiredTributeCount = card.reinforce?.count || 2;
      const friendlyBasics = Object.entries(unitsOnBoard).filter(([hexId, u]) => {
        if (u.owner !== player || u.card.isWall) return false;
        const isB = isBasicMaterialUnit(u);
        if (!isB) return false;
        const rowNum = parseInt(hexId.slice(1), 10);
        return player === 'player1' ? rowNum >= 1 && rowNum <= 3 : rowNum >= 4 && rowNum <= 6;
      });
      return friendlyBasics.length >= requiredTributeCount && countUnmetTributeSlots(card, friendlyBasics.map(([, u]) => u)) === 0;
    }
    const backRow = player === 'player1' ? '1' : '6';
    return ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].some(
      (col) => !unitsOnBoard[`${col}${backRow}`] && !sealed.has(`${col}${backRow}`)
    );
  };

  // Ability-granted Reinforce (e.g. Foretell): select the card in hand and let the normal reinforce flow place it
  const startAbilityReinforce = (
    card: CardItem,
    handIdx: number,
    player: PlayerId,
    unitHex: string,
    afterAp: number | undefined,
    sourceTitle: string
  ) => {
    if (!canReinforceCardNow(card, player)) {
      showNotification(`${sourceTitle}: ${card.name} cannot be reinforced right now, so it stays in your hand.`, {
        privateTo: player,
        publicText: `${sourceTitle}: the card can't be reinforced right now, so it stays in hand.`
      });
      if (afterAp !== undefined && afterAp <= 0) endTurnAfterPopups();
      return;
    }
    const mode = card.reinforce?.mode || 'basic';
    const hint =
      mode === 'promote'
        ? 'click a highlighted friendly unit to promote'
        : mode === 'fusion'
        ? 'click your fusion material units'
        : mode === 'tribute'
        ? `click ${card.reinforce?.count || 2} basic units on your side to sacrifice`
        : 'click an empty tile on your back row';
    setActiveAbility(null);
    setMultiStageState(null);
    setIsMovingMode(false);
    setFusionSelectedHexes([]);
    setTributeSacrificeHexes([]);
    setSelectedHandIndex(handIdx);
    setAbilityReinforcePending({ card, unitHex, afterAp, sourceTitle });
    showNotification(`${sourceTitle}: You may Reinforce ${card.name} now (${hint}), or click Skip.`);
  };

  // Ends an ability-granted Reinforce and hands control back to the unit taking the turn.
  // If that unit was used up by the reinforce (promoted or fused), its turn ends.
  const finishAbilityReinforce = (consumedHexes: string[] = []) => {
    const pending = abilityReinforcePending;
    setAbilityReinforcePending(null);
    setSelectedHandIndex(null);
    setDraggedHandIndex(null);
    setFusionSelectedHexes([]);
    setTributeSacrificeHexes([]);
    if (!pending) return;
    if (consumedHexes.includes(pending.unitHex)) {
      showNotification(`The unit that used ${pending.sourceTitle} was used to reinforce, so its turn ends.`);
      switchTurn(false);
      return;
    }
    setSelectedHex(pending.unitHex);
    if (pending.afterAp !== undefined && pending.afterAp <= 0) endTurnAfterPopups();
  };

  // "When you reinforce this card / when this card promotes a unit with damage on it, discard a card. If you can't, this
  // card goes to the graveyard (the units stay)" (e.g. Solid Ribcage, Heartless Gestalt): { type: 'discardOrFail',
  // trigger }. The source passive's name, if the card has one for this trigger.
  // ("A passive that refers to reinforcing this card applies while it is in your hand, but not during setup")
  const getDiscardCost = (card: CardItem, trigger: string): string | null =>
    gamePhase === 'setup'
      ? null
      : (card.passives || []).find((p) => (p.effects || []).some((e: any) => e.type === 'discardOrFail' && e.trigger === trigger))?.name || null;
  // Asks the player to discard one of these cards (the cost is already known to be payable)
  const askDiscard = (owner: PlayerId, cards: CardItem[], title: string, why: string) => {
    askCardChoice(
      { title, message: `${why}: discard a card.`, options: cards.map((c, i) => ({ label: `Discard ${c.name}`, value: String(i), card: c })), player: owner },
      (v) => {
        const card = cards[parseInt(v, 10)];
        if (!card) return;
        const setHand = owner === 'player1' ? setPlayer1Hand : setPlayer2Hand;
        setHand((h) => {
          const at = h.indexOf(card);
          return at < 0 ? h : [...h.slice(0, at), ...h.slice(at + 1)];
        });
        (owner === 'player1' ? setPlayer1Graveyard : setPlayer2Graveyard)((g) => [...g, card]);
        showNotification(`${title}: discarded ${card.name}.`);
      }
    );
  };

  // Reinforce Card from Hand (Basic to Back Row, Promote onto Target Unit, Fusion with Materials)
  const handleDeployCardToHex = (hexId: string, handIdx: number) => {
    if (activeTurnUnitHex && !abilityReinforcePending) {
      showNotification("Cannot reinforce while a unit is taking a turn. Finish or pass turn first.");
      return;
    }
    // An ability-granted Reinforce returns to the acting unit instead of ending the turn
    const finishIfAbilityReinforce = (consumedHexes: string[]): boolean => {
      if (!abilityReinforcePending) return false;
      finishAbilityReinforce(consumedHexes);
      return true;
    };

    const isP1 = activePlayer === 'player1';
    const cardToPlace = activeHand[handIdx];
    if (!cardToPlace) return;

    // Special Case 1: PROMOTE (Rule / Glossary)
    if (cardToPlace.reinforce?.mode === 'promote') {
      const promoteTargets = getValidPromoteTargets(cardToPlace, unitsOnBoard, activePlayer);
      const rawReq = cardToPlace.reinforce.requirement?.[0]?.join(', ') || 'required unit';
      const reqStr = rawReq === '*' ? 'any friendly unit' : rawReq;

      if (promoteTargets.length === 0) {
        showNotification(`Cannot promote ${cardToPlace.name}: You have no friendly unit on the board matching (${reqStr}).`);
        return;
      }

      if (!promoteTargets.includes(hexId)) {
        if (unitsOnBoard[hexId]?.statuses?.includes('cannot_promote_or_fuse')) {
          showNotification(`Cannot promote ${unitsOnBoard[hexId]?.card.name}: Frozen by Ice Lance (cannot be promoted or fused during this turn).`);
          return;
        }
        showNotification(`Invalid target for promote. Click a friendly unit matching (${reqStr}) to promote it into ${cardToPlace.name}.`);
        return;
      }

      const targetUnit = unitsOnBoard[hexId];
      if (!targetUnit) return;
      if (sealedReinforceHexes.has(hexId)) {
        showNotification(`Cannot promote ${targetUnit.card.name}: ${hexId} is sealed (an enemy Sealed Gate stops reinforcing within range 1).`);
        return;
      }
      // Promoting a damaged unit may cost a discard (e.g. Heartless Gestalt); without one, the card is lost
      const promoteDiscard = targetUnit.damageCounters > 0 ? getDiscardCost(cardToPlace, 'self.promotesDamagedUnit') : null;
      const otherHandCards = activeHand.filter((_, i) => i !== handIdx);
      if (promoteDiscard && otherHandCards.length === 0) {
        (isP1 ? setPlayer1Hand : setPlayer2Hand)((prev) => prev.filter((_, idx) => idx !== handIdx));
        (isP1 ? setPlayer1Graveyard : setPlayer2Graveyard)((g) => [...g, cardToPlace]);
        setSelectedHandIndex(null);
        setDraggedHandIndex(null);
        showNotification(`${promoteDiscard}: you had no card to discard, so ${cardToPlace.name} goes to the graveyard (${targetUnit.card.name} stays).`);
        if (!finishIfAbilityReinforce([])) switchTurn(false);
        return;
      }
      // Promoting through Forced Metamorphosis into a card that doesn't promote an Ooze
      const forcedDamage = getForcedPromotionDamage(cardToPlace, targetUnit);
      // (the unit it promoted leaves play alive: no "when this unit dies" passives)
      leftPlayAliveRef.current.add(targetUnit.instanceId);

      playCardDrawSound();

      // Promotion does NOT send units to the graveyard!
      if (isP1) {
        setPlayer1Hand((prev) => prev.filter((_, idx) => idx !== handIdx));
      } else {
        setPlayer2Hand((prev) => prev.filter((_, idx) => idx !== handIdx));
      }

      // Promote unit takes the previous unit's hex, keeping promoted cards information
      const promotedUnit: BattlefieldUnit = {
        instanceId: newInstanceId('unit'),
        card: cardToPlace,
        owner: activePlayer,
        hexId,
        damageCounters: forcedDamage,
        armour: 0,
        currentAp: cardToPlace.ap,
        promotedCards: [...(targetUnit.promotedCards || []), targetUnit.card],
        // Cards attached to it (e.g. a fairy) stay attached to the promoted unit
        ...(targetUnit.attachedCards?.length ? { attachedCards: targetUnit.attachedCards } : {})
      };

      setUnitsOnBoard((prev) => {
        const next = { ...prev, [hexId]: promotedUnit };
        if (forcedDamage >= cardToPlace.hp) {
          delete next[hexId];
          sendToGraveyard([promotedUnit]);
          checkVictory(next);
        }
        return next;
      });

      setSelectedHandIndex(null);
      setDraggedHandIndex(null);
      showNotification(
        `${targetUnit.card.name} was promoted into ${cardToPlace.name}!${forcedDamage > 0 ? ` Forced Metamorphosis deals it ${forcedDamage} damage.` : ''}`
      );
      if (promoteDiscard) askDiscard(activePlayer, otherHandCards, promoteDiscard, `${cardToPlace.name} promoted a damaged unit`);

      const proceedTurn = () => {
        if (finishIfAbilityReinforce([hexId])) return;
        if (gamePhase === 'setup') {
          setSetupConsecutiveStarts(0);
          const next = activePlayer === 'player1' ? 'player2' : 'player1';
          setActivePlayer(next);
          setBoardYaw(next === 'player1' ? 0 : 180);
        } else {
          switchTurn(false);
        }
      };

      // Perfect Synthesis for Faceless King: choose 1 passive from promoted cards
      if (cardToPlace.id === 'faceless_king' || cardToPlace.name === 'Faceless King') {
        const promoCards = promotedUnit.promotedCards || [];
        const hasPassives = promoCards.some((c) => c.passives && c.passives.length > 0);
        if (hasPassives) {
          setFacelessKingPendingChoice({
            unitHex: hexId,
            unitName: cardToPlace.name,
            promotedCards: promoCards,
            nextAction: proceedTurn
          });
          return;
        }
      }

      proceedTurn();
      return;
    }

    // Special Case 3: FUSION (Rule / Glossary)
    if (cardToPlace.reinforce?.mode === 'fusion') {
      const fCheck = checkFusionMaterials(cardToPlace, unitsOnBoard, activePlayer);
      if (!fCheck.canFuse) {
        showNotification(fCheck.reason || `Cannot fuse ${cardToPlace.name}: You must control (${fCheck.requiredMaterials.join(' + ')}) in play on your side.`);
        return;
      }

      if (!validFusionHexes.includes(hexId)) {
        if (unitsOnBoard[hexId]?.statuses?.includes('cannot_promote_or_fuse')) {
          showNotification(`Cannot use ${unitsOnBoard[hexId]?.card.name} as fusion material: Frozen by Ice Lance (cannot be promoted or fused during this turn).`);
          return;
        }
        showNotification(`Click one of your valid fusion material units (${fCheck.requiredMaterials.join(', ')}) to summon ${cardToPlace.name}.`);
        return;
      }

      const requiredFusionCount = cardToPlace.reinforce?.count || (Array.isArray(cardToPlace.reinforce?.requirement) ? cardToPlace.reinforce.requirement.length : 2);

      // Deselect if already clicked in multi-select mode
      if (fusionSelectedHexes.includes(hexId)) {
        setFusionSelectedHexes((prev) => prev.filter((h) => h !== hexId));
        showNotification(`Deselected fusion material on ${hexId}. Click a material unit to fuse.`);
        return;
      }

      let combo: FusionCombination | undefined;

      // Every fusion is made the same way, however many ways there are to make it: the player clicks each of its
      // materials, and the fused unit goes on the tile of the one clicked last
      {
        if (fusionSelectedHexes.length < requiredFusionCount - 1) {
          const nextSelected = [...fusionSelectedHexes, hexId];
          setFusionSelectedHexes(nextSelected);
          showNotification(
            `Selected ${nextSelected.length}/${requiredFusionCount} fusion materials (${unitsOnBoard[hexId]?.card.name || 'material'}). Click ${
              requiredFusionCount - nextSelected.length
            } more material unit(s) to fuse for ${cardToPlace.name}: it goes on the tile of the one you click last.`
          );
          return;
        }

        const allSelected = [...fusionSelectedHexes, hexId];
        combo = fCheck.validCombinations.find((c) =>
          allSelected.every((h) => c.hexes.includes(h))
        );

        if (!combo) {
          showNotification("Selected units do not form a valid adjacent fusion combination. Try selecting an adjacent material unit.");
          return;
        }
      }

      if (!combo) return;
      // The fused unit is placed on the material clicked last: that tile must not be sealed
      if (sealedReinforceHexes.has(hexId)) {
        const openMaterial = combo.hexes.find((h: string) => !sealedReinforceHexes.has(h));
        showNotification(
          openMaterial
            ? `${hexId} is sealed (enemy Sealed Gate), and the fused unit goes on the material clicked last: click a material outside its range last, e.g. ${openMaterial} (click a selected one again to deselect it).`
            : `Cannot fuse here: every material tile is sealed by an enemy Sealed Gate.`
        );
        return;
      }

      // Reinforcing it may cost a discard (e.g. Solid Ribcage, Posthumous Prerogative); without one, the card is lost
      const fuseDiscard = getDiscardCost(cardToPlace, 'self.reinforced');
      const otherHandCards = activeHand.filter((_, i) => i !== handIdx);
      if (fuseDiscard && otherHandCards.length === 0) {
        (isP1 ? setPlayer1Hand : setPlayer2Hand)((prev) => prev.filter((_, idx) => idx !== handIdx));
        (isP1 ? setPlayer1Graveyard : setPlayer2Graveyard)((g) => [...g, cardToPlace]);
        setFusionSelectedHexes([]);
        setSelectedHandIndex(null);
        setDraggedHandIndex(null);
        showNotification(`${fuseDiscard}: you had no card to discard, so ${cardToPlace.name} goes to the graveyard (the units stay).`);
        if (!finishIfAbilityReinforce([])) switchTurn(false);
        return;
      }
      // (the fused units leave play alive)
      combo.hexes.forEach((h: string) => unitsOnBoard[h] && leftPlayAliveRef.current.add(unitsOnBoard[h].instanceId));

      playCardDrawSound();

      // Collect all cards from the fused units to keep associated information for abilities (Rule: promoted cards)
      // Fusion does NOT send cards to the graveyard
      const allPromotedCards: CardItem[] = [];
      // (cards attached to the fused units, e.g. fairies, stay attached to the fused unit)
      const fusedAttached: CardItem[] = [];
      combo.hexes.forEach((mHex: string) => {
        const u = unitsOnBoard[mHex];
        if (u) {
          if (u.promotedCards && u.promotedCards.length > 0) {
            allPromotedCards.push(...u.promotedCards);
          }
          allPromotedCards.push(u.card);
          fusedAttached.push(...(u.attachedCards || []));
        }
      });

      // Remove fused card from hand (materials are NOT sent to graveyard)
      if (isP1) {
        setPlayer1Hand((prev) => prev.filter((_, idx) => idx !== handIdx));
      } else {
        setPlayer2Hand((prev) => prev.filter((_, idx) => idx !== handIdx));
      }

      // Fused unit placed at hexId with carried-over combined damage and kept promoted cards
      const fusedUnit: BattlefieldUnit = {
        instanceId: newInstanceId('unit'),
        card: cardToPlace,
        owner: activePlayer,
        hexId,
        damageCounters: combo.totalDamage,
        armour: 0,
        currentAp: cardToPlace.ap,
        promotedCards: allPromotedCards,
        ...(fusedAttached.length ? { attachedCards: fusedAttached } : {})
      };

      setUnitsOnBoard((prev) => {
        const next = { ...prev };
        combo.hexes.forEach((mHex: string) => {
          delete next[mHex];
        });
        next[hexId] = fusedUnit;
        return next;
      });

      setFusionSelectedHexes([]);
      setSelectedHandIndex(null);
      setDraggedHandIndex(null);
      showNotification(`Fused ${allPromotedCards.map((c) => c.name).join(' and ')} to summon ${cardToPlace.name} (carried over ${combo.totalDamage} damage, ${allPromotedCards.length} promoted cards kept)!`);
      if (fuseDiscard) askDiscard(activePlayer, otherHandCards, fuseDiscard, `You reinforced ${cardToPlace.name}`);

      const consumedFusionHexes = [...combo.hexes, hexId];
      const proceedTurn = () => {
        if (finishIfAbilityReinforce(consumedFusionHexes)) return;
        if (gamePhase === 'setup') {
          setSetupConsecutiveStarts(0);
          const next = activePlayer === 'player1' ? 'player2' : 'player1';
          setActivePlayer(next);
          setBoardYaw(next === 'player1' ? 0 : 180);
        } else {
          switchTurn(false);
        }
      };

      // Perfect Synthesis for Faceless King: choose 1 passive from promoted cards
      if (cardToPlace.id === 'faceless_king' || cardToPlace.name === 'Faceless King') {
        const hasPassives = allPromotedCards.some((c) => c.passives && c.passives.length > 0);
        if (hasPassives) {
          setFacelessKingPendingChoice({
            unitHex: hexId,
            unitName: cardToPlace.name,
            promotedCards: allPromotedCards,
            nextAction: proceedTurn
          });
          return;
        }
      }

      proceedTurn();
      return;
    }

    // Special Case 4: TRIBUTE (Rule / Glossary)
    // Selecting a tribute unit prompts sending required basic units (3 for Simian Sovereign, 2 for others) from your side of the board to your graveyard
    if (cardToPlace.reinforce?.mode === 'tribute') {
      const requiredTributeCount = cardToPlace.reinforce?.count || 2;
      const tributeReqText = (cardToPlace.reinforce?.requirement || []).map((opts) => opts.join('/')).join(', ');
      const tributeBackRow = isP1 ? 1 : 6;
      const emptyBackRow = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
        .map((c) => `${c}${tributeBackRow}`)
        .filter((h) => !unitsOnBoard[h] && !sealedReinforceHexes.has(h));
      const choosingTile = tributeSacrificeHexes.length >= requiredTributeCount;
      if (emptyBackRow.length === 0) {
        showNotification(`Cannot reinforce ${cardToPlace.name}: a Tribute unit is placed on an empty tile on your back row (Row ${tributeBackRow}), and there are none.`);
        return;
      }
      if (!choosingTile && (validTributeHexes.length < requiredTributeCount || countUnmetTributeSlots(cardToPlace, validTributeHexes.map((h) => unitsOnBoard[h]).filter(Boolean)) > 0)) {
        showNotification(
          `Cannot reinforce ${cardToPlace.name}: You must control at least ${requiredTributeCount} friendly Basic units on your side of the board (${isP1 ? 'Rows 1-3' : 'Rows 4-6'}) to sacrifice to your Graveyard${tributeReqText ? ` (including ${tributeReqText})` : ''}.`
        );
        return;
      }

      if (tributeSacrificeHexes.includes(hexId)) {
        setTributeSacrificeHexes((prev) => prev.filter((h) => h !== hexId));
        showNotification(`Deselected sacrifice unit on ${hexId}. Click a basic unit on your side to sacrifice.`);
        return;
      }

      if (!validTributeHexes.includes(hexId)) {
        showNotification(
          choosingTile
            ? `Click an empty tile on your back row (Row ${tributeBackRow}) to place ${cardToPlace.name} on (or click a chosen unit to deselect it).`
            : `Must click a friendly Basic unit on your side of the board (${isP1 ? 'Rows 1-3' : 'Rows 4-6'}) to sacrifice.`
        );
        return;
      }

      // The picks left must still be able to cover the class requirement (e.g. "at least one must be Flaming")
      if (!choosingTile) {
        const picked = [...tributeSacrificeHexes, hexId].map((h) => unitsOnBoard[h]).filter(Boolean);
        if (countUnmetTributeSlots(cardToPlace, picked) > requiredTributeCount - picked.length) {
          showNotification(`${cardToPlace.name} needs ${tributeReqText} among its sacrifices. Choose a unit that matches.`);
          return;
        }
      }

      if (!choosingTile) {
        const nextSacrifices = [...tributeSacrificeHexes, hexId];
        setTributeSacrificeHexes(nextSacrifices);
        showNotification(
          nextSacrifices.length < requiredTributeCount
            ? `Selected ${nextSacrifices.length}/${requiredTributeCount} basic units to sacrifice (${unitsOnBoard[hexId].card.name}). Click another basic unit on your side to sacrifice to Graveyard.`
            : `Selected ${nextSacrifices.length}/${requiredTributeCount} basic units to sacrifice. Now click an empty tile on your back row (Row ${tributeBackRow}) to place ${cardToPlace.name} on.`
        );
        return;
      }

      {
        // Rule (Tribute): "choosing an empty tile on your back row and [number] friendly basic units ... Send them to
        // the graveyard, then place this card on that tile"
        const allSacrificeHexes = [...tributeSacrificeHexes];
        const sacrificedUnits = allSacrificeHexes.map((h) => unitsOnBoard[h]).filter(Boolean);
        if (sacrificedUnits.length < requiredTributeCount) return;

        playCardDrawSound();

        const sacrificedCards = sacrificedUnits.flatMap((u) => [
          u.card,
          ...(u.promotedCards || [])
        ]);

        // Send required basic units from your side of the board to your graveyard
        if (isP1) {
          setPlayer1Graveyard((g) => [...g, ...sacrificedCards]);
          setPlayer1Hand((prev) => prev.filter((_, idx) => idx !== handIdx));
        } else {
          setPlayer2Graveyard((g) => [...g, ...sacrificedCards]);
          setPlayer2Hand((prev) => prev.filter((_, idx) => idx !== handIdx));
        }

        // Place the tribute unit on the chosen empty back-row tile
        const deployHex = hexId;
        const tributeUnit: BattlefieldUnit = {
          instanceId: newInstanceId('unit'),
          card: cardToPlace,
          owner: activePlayer,
          hexId: deployHex,
          damageCounters: 0,
          armour: 0,
          currentAp: cardToPlace.ap
        };

        setUnitsOnBoard((prev) => {
          const next = { ...prev };
          allSacrificeHexes.forEach((h) => {
            delete next[h];
          });
          next[deployHex] = tributeUnit;
          return next;
        });

        setSelectedHandIndex(null);
        setTributeSacrificeHexes([]);
        setSelectedHex(deployHex);
        showNotification(
          `Sacrificed ${sacrificedUnits.map((u) => u.card.name).join(' and ')} to the Graveyard to summon Tribute unit ${cardToPlace.name} onto ${deployHex}!`
        );

        // Complete reinforcement turn
        if (finishIfAbilityReinforce(allSacrificeHexes)) return;
        if (gamePhase === 'setup') {
          setSetupConsecutiveStarts(0);
          const next = activePlayer === 'player1' ? 'player2' : 'player1';
          setActivePlayer(next);
          setBoardYaw(next === 'player1' ? 0 : 180);
        } else {
          switchTurn(false);
        }
        return;
      }
    }

    // Case 5: BASIC REINFORCE ONLY
    const isBasic = cardToPlace.basic || cardToPlace.reinforce?.mode === 'basic' || !cardToPlace.reinforce;
    if (!isBasic) {
      showNotification(
        `${cardToPlace.name} is a ${cardToPlace.reinforce?.mode || 'non-basic'} unit and cannot be reinforced directly onto the back row. Only Basic units can be reinforced to the back row.`
      );
      return;
    }

    // Must be placed on empty tile on player's back row
    const isBackRow = isP1 ? hexId.endsWith('1') : hexId.endsWith('6');
    if (!isBackRow) {
      showNotification(`Basic units must be reinforced onto your back row (${isP1 ? 'Row 1' : 'Row 6'}).`);
      return;
    }

    if (unitsOnBoard[hexId]) {
      showNotification('Hex is already occupied by a unit.');
      return;
    }
    if (sealedReinforceHexes.has(hexId)) {
      showNotification(`Cannot reinforce onto ${hexId}: it is sealed by an enemy Sealed Gate (range 1).`);
      return;
    }

    // Normal Reinforce during Setup Phase (Rule 5)
    if (gamePhase === 'setup') {
      playCardDrawSound();

      const newUnit: BattlefieldUnit = {
        instanceId: newInstanceId('unit'),
        card: cardToPlace,
        owner: activePlayer,
        hexId,
        damageCounters: 0,
        armour: 0,
        currentAp: cardToPlace.ap
      };

      setUnitsOnBoard((prev) => ({
        ...prev,
        [hexId]: newUnit
      }));

      if (isP1) {
        setPlayer1Hand((prev) => prev.filter((_, idx) => idx !== handIdx));
      } else {
        setPlayer2Hand((prev) => prev.filter((_, idx) => idx !== handIdx));
      }

      setSelectedHandIndex(null);
      setDraggedHandIndex(null);
      setSelectedHex(null);
      setActiveTurnUnitHex(null);
      setDraggedUnitHex(null);
      setActiveAbility(null);
      setSetupConsecutiveStarts(0);

      const next = activePlayer === 'player1' ? 'player2' : 'player1';
      setActivePlayer(next);
      setBoardYaw(next === 'player1' ? 0 : 180);
      showNotification(`Reinforced ${cardToPlace.name}! Now ${next === 'player1' ? 'Player 1' : 'Player 2'}'s setup turn.`);
      return;
    }

    // Normal Reinforce during Gameplay Phase (Rule 6)
    playCardDrawSound();

    const newUnit: BattlefieldUnit = {
      instanceId: newInstanceId('unit'),
      card: cardToPlace,
      owner: activePlayer,
      hexId,
      damageCounters: 0,
      armour: 0,
      currentAp: cardToPlace.ap
    };

    setUnitsOnBoard((prev) => ({
      ...prev,
      [hexId]: newUnit
    }));

    if (isP1) {
      setPlayer1Hand((prev) => prev.filter((_, idx) => idx !== handIdx));
    } else {
      setPlayer2Hand((prev) => prev.filter((_, idx) => idx !== handIdx));
    }

    if (abilityReinforcePending) {
      showNotification(`${abilityReinforcePending.sourceTitle}: Reinforced ${cardToPlace.name} onto ${hexId}!`);
      finishAbilityReinforce([]);
      return;
    }

    setSelectedHandIndex(null);
    setDraggedHandIndex(null);
    setSelectedHex(null);
    setActiveTurnUnitHex(null);
    setDraggedUnitHex(null);
    setActiveAbility(null);
    showNotification(`Reinforced ${cardToPlace.name} onto ${hexId}!`);

    // Reinforcing completes the player's gameplay turn (Rule 6)
    switchTurn(false);
  };

  // ---- Main attack rules for multi-step attacks ----
  // Filled in as a multi-step attack hits, read once when it finishes (Steal Plate, Perfect Form, turn end)
  const multiStepAttackRef = useRef<{ attacked: boolean; anyTargetArmoured: boolean; attackerDefeated: boolean; defenderScryOpened: boolean } | null>(null);
  const noteMultiStepAttack = (patch: { anyTargetArmoured?: boolean; attackerDefeated?: boolean; defenderScryOpened?: boolean }) => {
    const cur = multiStepAttackRef.current || { attacked: true, anyTargetArmoured: false, attackerDefeated: false, defenderScryOpened: false };
    multiStepAttackRef.current = {
      attacked: true,
      anyTargetArmoured: cur.anyTargetArmoured || Boolean(patch.anyTargetArmoured),
      attackerDefeated: cur.attackerDefeated || Boolean(patch.attackerDefeated),
      defenderScryOpened: cur.defenderScryOpened || Boolean(patch.defenderScryOpened)
    };
  };

  // A targeted defender's scry (e.g. Preemptive Counter) during a multi-step attack: once per attack, camera to the defender
  const openDefenderScryForMultiStep = (tgt: BattlefieldUnit, scryName: string) => {
    if (multiStepAttackRef.current?.defenderScryOpened) return;
    const deck = tgt.owner === 'player1' ? player1Deck : player2Deck;
    if (deck.length === 0) return;
    enqueuePopup(tgt.owner, `${scryName}: Scry 1`, (ctx) => {
      const d = tgt.owner === 'player1' ? ctx.p1Deck : ctx.p2Deck;
      if (d.length === 0) return;
      setScryPending({ card: d[0], player: tgt.owner, unitName: tgt.card.name, sourceTitle: `${scryName}: Scry 1`, abilityName: scryName });
    });
    noteMultiStepAttack({ defenderScryOpened: true });
  };

  // Damage dealt back to the acting unit by a multi-step attack's target (Ready Stance, Reflective Armour)
  const applyRecoilToActiveUnit = (amount: number) => {
    if (!activeTurnUnit || amount <= 0) return;
    let armour = activeTurnUnit.armour;
    let counters = activeTurnUnit.damageCounters;
    const absorbed = Math.min(armour, amount);
    armour -= absorbed;
    counters += amount - absorbed;
    const defeated = counters >= activeTurnUnit.card.hp;
    if (defeated) noteMultiStepAttack({ attackerDefeated: true });
    const id = activeTurnUnit.instanceId;
    setUnitsOnBoard((prev) => {
      const hex = Object.keys(prev).find((h) => prev[h].instanceId === id);
      if (!hex) return prev;
      const cur = prev[hex];
      let next = { ...prev };
      const curAbsorbed = Math.min(cur.armour, amount);
      const curCounters = cur.damageCounters + amount - curAbsorbed;
      if (curCounters >= cur.card.hp) {
        delete next[hex];
        if (cur.card.type !== 'token') {
          if (cur.owner === 'player1') setPlayer1Graveyard((g) => [...g, cur.card]);
          else setPlayer2Graveyard((g) => [...g, cur.card]);
        }
      } else {
        next[hex] = { ...cur, armour: cur.armour - curAbsorbed, damageCounters: curCounters, tookDamageThisTurn: true };
      }
      next = applyDamageEventsAndPassives([{ hexId: hex, damagedUnitOwner: cur.owner, damageAmount: amount, nonAttack: true }], next);
      checkVictory(next);
      return next;
    });
  };

  // Once per multi-step attack, as it finishes: the attacker's "when this unit attacks" rules (Steal Plate) and its
  // next-action buffs (Perfect Form). Returns what happened during the attack.
  const applyMultiStepAttackerHooks = (unit: BattlefieldUnit, ability?: CardAbility | null) => {
    const info = multiStepAttackRef.current;
    multiStepAttackRef.current = null;
    if (!info?.attacked || info.attackerDefeated) return info;
    afterRangedAttackMade(unit, ability);
    const onAttack = getOnAttackSelfArmour(unit, info.anyTargetArmoured);
    if (onAttack.upTo > 0) {
      setUnitsOnBoard((prev) => {
        const hex = Object.keys(prev).find((h) => prev[h].instanceId === unit.instanceId);
        if (!hex) return prev;
        return { ...prev, [hex]: { ...prev[hex], armour: Math.max(prev[hex].armour, onAttack.upTo) } };
      });
    }
    afterAttackUsed(unit);
    return info;
  };

  // Pushes a unit `tiles` tiles away from originHex on the current board (multi-step attacks' knockback)
  // "The first time this unit becomes the target of a melee attack each turn, the attacker must spend an additional 1AP to
  // move for the rest of the turn" (e.g. Icy Plate): the target is marked for this turn, the attacker taxed
  const applyMeleeTargetedMoveTax = (target: BattlefieldUnit, attacker: BattlefieldUnit) => {
    const tax = getMeleeTargetedMoveTax(target);
    if (!tax || target.instanceId === attacker.instanceId) return;
    if (tax.oncePerTurn && target.passiveTurnMarks?.[tax.key] === turnCount) return;
    setUnitsOnBoard((prev) => {
      const tHex = Object.keys(prev).find((h) => prev[h].instanceId === target.instanceId);
      const aHex = Object.keys(prev).find((h) => prev[h].instanceId === attacker.instanceId);
      let next = prev;
      if (tHex) {
        next = { ...next, [tHex]: { ...next[tHex], passiveTurnMarks: { ...(next[tHex].passiveTurnMarks || {}), [tax.key]: turnCount } } };
      }
      if (aHex && !next[aHex].statuses?.includes(MOVE_TAX_REST_OF_TURN)) {
        next = { ...next, [aHex]: { ...next[aHex], statuses: [...(next[aHex].statuses || []), MOVE_TAX_REST_OF_TURN] } };
      }
      return next;
    });
    showNotification(`❄️ ${target.card.name}'s ${tax.name}: ${attacker.card.name} must spend 1 more AP to move for the rest of this turn.`);
  };

  const knockBackUnit = (instanceId: string, originHex: string, tiles: number, attacker?: BattlefieldUnit | null) => {
    setUnitsOnBoard((prev) => {
      const hex = Object.keys(prev).find((h) => prev[h].instanceId === instanceId);
      if (!hex) return prev;
      const dest = getKnockbackDestination(originHex, hex, tiles, prev);
      let next = { ...prev };
      if (dest.tilesMoved > 0 && dest.finalHex !== hex) {
        const u = next[hex];
        delete next[hex];
        next[dest.finalHex] = { ...u, hexId: dest.finalHex };
      }
      // "When this unit applies knockback to an enemy" riders (e.g. Heavy Air), even when it couldn't move
      return applyKnockbackRiders(next, attacker ?? activeTurnUnit, instanceId);
    });
  };

  // What an ability does, from its effects, for the abilities resolved by their own steps below:
  //   armourGift: "Armour up to 4. A friendly unit surrounding this one may also armour up to 3" (e.g. Rally Stance)
  //   preventReact: "the next time ... prevent up to 7 damage ... deals up to that much damage to the attacker" (e.g.
  //     Ready Stance, Flawless Parry): a setReact with preventDamage
  //   lookTopTake: "Look at the top 2 cards of your deck. Put one into your hand and the other on the bottom" (e.g. Deep
  //     Research): a lookTop with a set count and toHand
  //   selfHealOnly: "This unit heals 2 damage ..." (e.g. Roast a Marshmallow): only heals on itself
  //   targetMark: "This turn, this unit's attacks against that unit deal an additional 5 damage" (e.g. Death Mark): an
  //     applyStatus carrying a damageBonus against that target
  const abilityKind = (ab: CardAbility | null | undefined) => {
    const effects = ((ab?.effects || []) as any[]);
    return {
      armourGift: effects.some((e) => e.type === 'armour' && e.target === 'friendlySurroundingSelf' && e.optional),
      preventReact: effects.some((e) => e.type === 'setReact' && (e.effects || []).some((x: any) => x.type === 'preventDamage')),
      lookTopTake: effects.some((e) => e.type === 'lookTop' && typeof e.count === 'number' && typeof e.toHand === 'number'),
      selfHealOnly: effects.length > 0 && effects.every((e) => e.type === 'heal' && e.target === 'self'),
      targetMark: effects.some(
        (e) => e.type === 'applyStatus' && (e.effects || []).some((x: any) => x.type === 'damageBonus' && x.appliesTo === 'ownAttacksAgainstTarget')
      )
    };
  };
  // An ability's own damage, from its data: its first damage effect's amount (e.g. Sidestepping Crush's 8, Grappling
  // Hook's 5), and the damage it deals to the enemy units it moves through (e.g. Lead the Charge's damageToEnemiesMovedThrough)
  const getAbilityDamage = (ab: CardAbility): number => {
    const eff: any = ((ab.effects || []) as any[]).find(
      (e: any) => e.type === 'damage' && e.target !== 'self' && e.target !== 'attacker' && typeof e.amount === 'number'
    );
    return eff ? eff.amount : 0;
  };
  const getMovedThroughDamage = (ab: CardAbility): number => {
    const mv: any = ((ab.effects || []) as any[]).find((e: any) => e.type === 'move');
    const amount = mv?.damageToEnemiesMovedThrough ?? mv?.damageToEnemiesMovedOver ?? mv?.damageToUnitsMovedOver;
    return typeof amount === 'number' ? amount : 0;
  };
  // An armour effect's amount or upTo (target: 'self', 'placedUnit', ...)
  const getAbilityArmour = (ab: CardAbility, target: string): { amount: number; upTo: number } => {
    const eff: any = ((ab.effects || []) as any[]).find((e: any) => e.type === 'armour' && (e.target || 'self') === target);
    return { amount: typeof eff?.amount === 'number' ? eff.amount : 0, upTo: typeof eff?.upTo === 'number' ? eff.upTo : 0 };
  };

  // "Target another enemy unit within Range 1-4" (e.g. Coin Plink): its repeatAbility's newTarget 'anotherEnemyWithinRange:1-4'
  const getRepeatTargetRange = (ab: CardAbility): [number, number] => {
    const rep: any = ((ab.effects || []) as any[]).find((e: any) => e.type === 'repeatAbility');
    const m = String(rep?.newTarget || '').match(/WithinRange:(\d+)-(\d+)/);
    return m ? [parseInt(m[1], 10), parseInt(m[2], 10)] : [1, 1];
  };

  // Damage application helper for multi-stage abilities.
  // targeted: false for units merely passed over (charges, flights), which don't trigger "when targeted" rules.
  const applyAttackDamageToHex = (
    tgtHex: string,
    rawDmg: number,
    ab: CardAbility,
    opts?: { customArmourReduction?: number; targetUnitOverride?: BattlefieldUnit; previousHex?: string; targeted?: boolean; hits?: number }
  ): { isDefeated: boolean; damageDealt: number; newArmour: number; newDamageCounters: number; armourRemoved: number } => {
    const tgt = opts?.targetUnitOverride || unitsOnBoard[tgtHex];
    if (!tgt || !activeTurnUnitHex || !activeTurnUnit) {
      return { isDefeated: false, damageDealt: 0, newArmour: 0, newDamageCounters: 0, armourRemoved: 0 };
    }
    const targeted = opts?.targeted !== false;
    const isOtherUnit = tgt.instanceId !== activeTurnUnit.instanceId;
    const isFriendly = tgt.owner === activeTurnUnit.owner;
    const isHealingHit = isFriendly && hasFeedingFrenzy(activeTurnUnit);
    const isMeleeHit = isMeleeAttackAbility(ab) && getHexDistance(activeTurnUnitHex, tgtHex) <= 1;
    // Immune to non-damage effects (Machine Heart): armour removal before the damage is blocked
    const immuneBeforeHit = isOtherUnit && isImmuneToNonDamageEffects(tgt);
    // "When targeted" armour + scry (e.g. Preemptive Counter)
    const scry = targeted && !isFriendly ? getTargetedScryPassive(tgt, isMeleeHit, turnCount) : null;

    let initialArmour = tgt.armour + (scry?.armour || 0);
    let armourRemoved = 0;
    if (opts?.customArmourReduction && !immuneBeforeHit) {
      armourRemoved = Math.min(initialArmour, opts.customArmourReduction);
      initialArmour = Math.max(0, initialArmour - opts.customArmourReduction);
    }

    const attackOptions: AttackExecutionOptions = {
      attacker: activeTurnUnit,
      target: { ...tgt, armour: initialArmour },
      ability: ab,
      attackerHex: activeTurnUnitHex,
      targetHex: tgtHex,
      unitsOnBoard
    };

    // The attacker's "its attacks deal more" bonuses (Twinsoul, Drakescale, Perfect Form, Predictive Strike, ...)
    // (opts.hits: an attack that hits several times, each for rawDmg, e.g. Coin Plink)
    let hits: AttackHit[] = Array.from({ length: Math.max(1, opts?.hits || 1) }, (_, i) => ({ hitIndex: i + 1, damage: rawDmg }));
    applyAttackerBonusPassives(hits, ab, activeTurnUnit, tgt, attackOptions);
    // Ready Stance against a melee hit: prevent up to N and deal that much back
    let readyStanceReturn = 0;
    let usedReadyStance = false;
    // (a target that can't use react effects right now, e.g. after Jolting Bite, can't use its stances)
    const tgtCanReact = canUseReactEffects(tgt);
    if (targeted && !isFriendly && tgt.readyStance && (isMeleeHit || tgt.readyStance.anyAttack) && !ignoresReactEffects(ab) && tgtCanReact) {
      let left = tgt.readyStance.preventUpTo;
      hits = hits.map((h) => {
        const cut = Math.min(left, h.damage);
        left -= cut;
        return { ...h, damage: h.damage - cut };
      });
      const prevented = tgt.readyStance.preventUpTo - left;
      usedReadyStance = true;
      readyStanceReturn = isImmuneToReactEffects(activeTurnUnit) ? 0 : prevented;
    }
    // Reflect stances against a targeted hit, as in a single-target attack. Only this hit is affected: the rest of a
    // multi-step attack goes on. Flawless Parry (preventUpTo) prevents up to N, then reflects the hit if the attacker
    // is within range 1; Fortress Stance / Gird for Battle reflect the whole hit (the target takes none of it).
    let reflectReturn = 0;
    let usedReflectStance = false;
    const stance = tgt.reflectStance;
    if (targeted && !isFriendly && stance && !ignoresReactEffects(ab) && tgtCanReact) {
      const dist = getHexDistance(activeTurnUnitHex, tgtHex);
      const isRangedHit = Boolean(ab.tags?.includes('ranged')) || dist > 1;
      const attackerImmune = isImmuneToReactEffects(activeTurnUnit);
      const hitTotal = hits.reduce((s, h) => s + h.damage, 0);
      if (stance.preventUpTo !== undefined) {
        let left = stance.preventUpTo;
        hits = hits.map((h) => {
          const cut = Math.min(left, h.damage);
          left -= cut;
          return { ...h, damage: h.damage - cut };
        });
        usedReflectStance = true;
        if (dist <= 1 && !attackerImmune) reflectReturn = hitTotal;
        showNotification(
          `⚔️ ${tgt.card.name}'s ${stance.sourceAbilityName} prevented ${stance.preventUpTo - left} damage${
            reflectReturn > 0 ? ` and reflected the hit back for ${reflectReturn}` : ''
          }!`
        );
      } else if (
        stance.triggerType === 'all' ||
        (stance.triggerType === 'ranged' && isRangedHit) ||
        (stance.triggerType === 'range1' && dist === 1)
      ) {
        usedReflectStance = Boolean(stance.once);
        hits = hits.map((h) => ({ ...h, damage: 0 }));
        if (!attackerImmune) reflectReturn = hitTotal;
        showNotification(
          attackerImmune
            ? `🪞 ${tgt.card.name}'s ${stance.sourceAbilityName} reflected the hit, but ${activeTurnUnit.card.name} can't be targeted by react effects.`
            : `🪞 ${tgt.card.name}'s ${stance.sourceAbilityName} reflected the hit back at ${activeTurnUnit.card.name} for ${hitTotal}!`
        );
      }
    }
    // Armour a surrounding friendly unit shares with the target (e.g. Battered Shield): used after its own
    const sharedUsable =
      isFriendly || isHealingHit || ab.effects?.some((e: any) => e.type === 'damage' && e.bypassArmour)
        ? null
        : getUsableArmour({ ...unitsOnBoard, [tgtHex]: tgt }, tgtHex);
    const sharedAmount = sharedUsable ? sharedUsable.total - sharedUsable.own : 0;
    const exec = executeSequentialHits(
      hits,
      initialArmour + sharedAmount,
      tgt.damageCounters,
      tgt.card.hp,
      ab.id,
      attackOptions
    );
    // The target's own armour goes first; the rest comes off the sharing unit
    const totalArmourLost = Math.max(0, initialArmour + sharedAmount - exec.finalArmour);
    const ownArmourLost = Math.min(initialArmour, totalArmourLost);
    const sharedArmourLost = Math.min(sharedAmount, totalArmourLost - ownArmourLost);
    const tgtFinalArmour = sharedAmount > 0 ? initialArmour - ownArmourLost : exec.finalArmour;

    const damageDealt = exec.hitResults.reduce((s, h) => s + h.damage, 0);
    const armourDealt = totalArmourLost;
    // Statuses from the hit (Clamped, Slow Venom, Silenced, ...), unless the target is immune and took no damage
    const blockStatuses = isHealingHit || isFriendly || (immuneBeforeHit && damageDealt === 0);
    const silences = damageDealt > 0 && Boolean(ab.effects?.some((e: any) => e.type === 'removePassives'));
    const tgtWithMarks: BattlefieldUnit = {
      ...tgt,
      readyStance: usedReadyStance ? null : tgt.readyStance,
      reflectStance: usedReflectStance ? null : tgt.reflectStance,
      passiveTurnMarks: scry ? { ...(tgt.passiveTurnMarks || {}), [scry.key]: turnCount } : tgt.passiveTurnMarks
    };
    const tgtAfterStatuses = blockStatuses
      ? tgtWithMarks
      : applyRemovePassives(
          applyAbilityStatuses(withAttackStatuses(tgtWithMarks, activeTurnUnit, exec.hitResults), ab, lastTurnUnitIds, activeTurnUnit),
          ab,
          silences
        );
    const tgtLimited = markDamageCapUsed(
      blockStatuses ? tgtAfterStatuses : applyUseLimitStatuses(tgtAfterStatuses, ab, damageDealt > 0),
      exec.damageCapKey
    );
    // Damage back to the attacker: Ready Stance, and "when targeted" retaliation (e.g. Reflective Armour)
    const retaliation =
      targeted && !isFriendly
        ? getTargetedRetaliation(tgt, !isMeleeAttackAbility(ab), damageDealt > 0, {
            distance: getHexDistance(activeTurnUnitHex, tgtHex),
            attacker: activeTurnUnit,
            rawFirstHit: hits[0]?.damage,
            armourLost: ownArmourLost
          }).amount
        : 0;
    // Armour the target's passive strips from a melee attacker (e.g. Corrosive Sludge)
    const armourStrip = targeted && !isFriendly ? getAttackerArmourStrip(tgt, isMeleeHit, damageDealt) : null;
    // Melee splash around the target (e.g. Conductive Strikes) and a melee-targeted knockback on the attacker (e.g. Bouncy Membrane)
    const hitSplash =
      targeted && isOtherUnit && !isFriendly && isMeleeHit && exec.hitResults.length > 0
        ? getMeleeHitSplash(
            activeTurnUnit,
            tgtHex,
            tgt.owner,
            isAttackFromBehind(activeTurnUnitHex, tgtHex, tgt.owner, ab),
            unitsOnBoard,
            exec.hitResults.filter((h) => h.damage > 0).length
          ).filter((r) => r.hex !== tgtHex)
        : [];
    if (targeted && isOtherUnit && isMeleeAttackAbility(ab)) applyMeleeTargetedMoveTax(tgt, activeTurnUnit);
    const bounce = targeted && !isFriendly && isMeleeHit && damageDealt > 0 ? getMeleeTargetedAttackerKnockback(tgt) : null;
    if (isOtherUnit) noteMultiStepAttack({ anyTargetArmoured: tgt.armour > 0 });
    if (scry) openDefenderScryForMultiStep(tgt, scry.name);
    if (targeted && !isFriendly && isMeleeHit) offerMeleeTargetedTokens(tgt.instanceId);

    setUnitsOnBoard((prev) => {
      let next = { ...prev };
      if (opts?.previousHex && opts.previousHex !== tgtHex) {
        delete next[opts.previousHex];
      }
      if (exec.isDefeated) {
        delete next[tgtHex];
        if (tgt.card.type !== 'token') {
          if (tgt.owner === 'player1') {
            setPlayer1Graveyard((g) => [...g, tgt.card]);
          } else {
            setPlayer2Graveyard((g) => [...g, tgt.card]);
          }
        }
        next = applyDestroyTriggers(activeTurnUnit, tgt, tgtHex, next);
        if (activeTurnUnit && hasNoxiousBurstPassive(activeTurnUnit) && tgt.owner !== activeTurnUnit.owner) {
          const nb = applyNoxiousBurst(activeTurnUnit, tgt, tgtHex, next);
          next = nb.updatedBoard;
          if (nb.affectedUnits.length > 0) {
            showNotification(
              `☠️ Noxious Burst triggered! ${tgt.card.name} was slain under Death Mark; surrounding units (${nb.affectedUnits.map((u) => u.card.name).join(', ')}) lose 1AP if they take the next turn!`
            );
          }
        }
      } else {
        next[tgtHex] = {
          ...tgtLimited,
          hexId: tgtHex,
          armour: tgtFinalArmour,
          damageCounters: exec.finalDamageCounters,
          tookDamageThisTurn: tgt.tookDamageThisTurn || damageDealt > 0
        };
      }
      if (sharedArmourLost > 0 && sharedUsable?.sharerHex && next[sharedUsable.sharerHex]) {
        const sharer = next[sharedUsable.sharerHex];
        next[sharedUsable.sharerHex] = { ...sharer, armour: Math.max(0, sharer.armour - sharedArmourLost) };
      }
      const isHealing = tgt.owner === activePlayer && hasFeedingFrenzy(activeTurnUnit);
      if (!isHealing && (damageDealt > 0 || armourDealt > 0)) {
        next = applyDamageEventsAndPassives(
          [{ hexId: tgtHex, damagedUnitOwner: tgt.owner, damageAmount: damageDealt + armourDealt, instanceId: tgt.instanceId }],
          next
        );
      }
      checkVictory(next);
      return next;
    });

    // The target's "when its armour takes damage" loot (e.g. Iron Clout)
    if (armourDealt > 0 && isOtherUnit && !isFriendly) lootOnArmourDamaged([{ unit: tgt, armourLost: armourDealt }]);

    if (damageDealt > 0 && activeTurnUnit) {
      let msLootAmount = 0;
      let msLootTitle = '';
      // The attacker's loot passives (e.g. Short Fuse, Spoils, Twin Fury, Iron Clout, Magnetized Plunder): see
      // getAttackerLootPassives
      getAttackerLootPassives(activeTurnUnit, {
        dealtDamage: true,
        damagedEnemy: !isFriendly,
        dealtToArmour: armourDealt > 0,
        ranged: !isMeleeHit
      }).forEach(({ passive, amount }) => {
        if (!canTriggerPassiveThisTurn(activeTurnUnit, passive)) return;
        recordTurnUsage(activeTurnUnit, passive.id || passive.name);
        if (amount > msLootAmount) {
          msLootAmount = amount;
          msLootTitle = passive.name;
        }
      });
      if (msLootAmount > 0) {
        triggerLoot(activePlayer, msLootAmount, msLootTitle, activeTurnUnit.card.name, {
          unitHex: activeTurnUnitHex
        });
      }
    }
    if (activeTurnUnit && activeTurnUnitHex && isOtherUnit && !isFriendly) {
      getAttackLoots(
        activeTurnUnit,
        activeTurnUnitHex,
        null,
        { dealtDamage: damageDealt > 0, killedEnemy: exec.finalDamageCounters >= tgt.card.hp },
        unitsOnBoard
      ).forEach((l) => triggerLoot(l.player, l.amount, l.title, activeTurnUnit.card.name));
    }

    // First-attack heal per hit (e.g. Bloodrush): the attack counter only advances when the multi-step attack
    // finishes, so every hit of this attack counts. Heals come before any damage dealt back.
    // Also a melee attack's per-hit heal (e.g. Draining Touch) and the first damage dealt each turn (e.g. Burn Fuel).
    const firstHeal = isOtherUnit ? getFirstAttackHealPerHit(activeTurnUnit) : null;
    const drainHeal = isOtherUnit && !isHealingHit && isMeleeHit ? getMeleeAttackHeal(activeTurnUnit) : null;
    // (the flat heal once per use of the ability, however many of its hits land on separate units)
    const drainUseKey = `${turnCount}:${activeTurnUnit.instanceId}:${ab.id}`;
    const drainFlatNow = Boolean(drainHeal && drainHeal.flat > 0 && drainUseRef.current !== drainUseKey);
    if (drainFlatNow) drainUseRef.current = drainUseKey;
    const fuelHeal = isOtherUnit && !isHealingHit && damageDealt > 0 ? getFirstDamageHeal(activeTurnUnit, turnCount) : null;
    const healAmount =
      (firstHeal ? firstHeal.perHit * exec.hitResults.length : 0) +
      meleeAttackHealFor(drainHeal, exec.hitResults.length, drainFlatNow) +
      (fuelHeal ? fuelHeal.amount : 0);
    if (healAmount > 0 || fuelHeal) {
      const attackerId = activeTurnUnit.instanceId;
      setUnitsOnBoard((prev) => {
        const hex = Object.keys(prev).find((h) => prev[h].instanceId === attackerId);
        if (!hex) return prev;
        return {
          ...prev,
          [hex]: {
            ...prev[hex],
            damageCounters: Math.max(0, prev[hex].damageCounters - healAmount),
            ...(fuelHeal ? { passiveTurnMarks: { ...(prev[hex].passiveTurnMarks || {}), [fuelHeal.markKey]: turnCount } } : {})
          }
        };
      });
    }
    // "When this unit is hit by a melee attack, the attacker cannot move during your opponent's next turn" (e.g. Trapping Teeth)
    const hitTrap = targeted && isOtherUnit && !isFriendly && isMeleeHit && exec.hitResults.length > 0 ? getMeleeHitTrap(tgt) : null;
    if (hitTrap) {
      const trappedId = activeTurnUnit.instanceId;
      setUnitsOnBoard((prev) => {
        const hex = Object.keys(prev).find((h) => prev[h].instanceId === trappedId);
        return hex ? { ...prev, [hex]: applyCannotMoveThisTurn(prev[hex]) } : prev;
      });
      showNotification(`🪤 ${tgt.card.name}'s ${hitTrap}: ${activeTurnUnit.card.name} can't move for the rest of this turn or during its next turn.`);
    }

    const recoil = readyStanceReturn + retaliation + reflectReturn;
    if (recoil > 0) {
      applyRecoilToActiveUnit(recoil);
      showNotification(`${tgt.card.name} dealt ${recoil} damage back to ${activeTurnUnit.card.name}.`);
    }
    if (armourStrip || hitSplash.length > 0 || bounce) {
      const attackerId = activeTurnUnit.instanceId;
      setUnitsOnBoard((prev) => {
        let next = prev;
        const cHex = Object.keys(next).find((h) => next[h].instanceId === attackerId);
        if (armourStrip && cHex) next = { ...next, [cHex]: { ...next[cHex], armour: Math.max(0, next[cHex].armour - armourStrip.amount) } };
        next = resolvePassiveDamage(next, hitSplash);
        const aHex = Object.keys(next).find((h) => next[h].instanceId === attackerId);
        if (bounce && aHex && !isImmuneToKnockback(next[aHex])) {
          const dest = getKnockbackDestination(next[tgtHex] ? tgtHex : tgtHex, aHex, bounce.tiles, next);
          if (dest.tilesMoved > 0 && dest.finalHex !== aHex) {
            const u = next[aHex];
            next = { ...next };
            delete next[aHex];
            next[dest.finalHex] = { ...u, hexId: dest.finalHex };
            showNotification(`${tgt.card.name}'s ${bounce.name} knocked ${u.card.name} back to ${dest.finalHex}.`);
          }
          next = noteKnockback(next, attackerId);
        }
        return next;
      });
    }

    // Knockback on a targeted hit, as in a single-target attack: the attack's own knockback (plus the attacker's
    // automatic extra tiles, e.g. Sendoff) and a waiting next-attack knockback (e.g. Unstoppable Charge). A defender
    // with an optional immunity (e.g. Hold the Gate) is asked first. Later steps target the unit where it lands.
    const immuneAfterHit = immuneBeforeHit && damageDealt === 0;
    // (a target that is knocked back by every melee attack, e.g. Extreme Bounciness, is so even by a friendly one)
    // (not on top of a knockback the ability applies itself after this hit, e.g. Rolling Reaper: that one already moves it)
    const bouncesSelf =
      isMeleeAttackAbility(ab) && !ab.effects?.some((e: any) => e.type === 'knockback') ? getMeleeTargetedSelfKnockback(tgt) : 0;
    if (targeted && isOtherUnit && (!isFriendly || bouncesSelf > 0) && !exec.isDefeated && !immuneAfterHit && !activeTurnUnit.cannotInflictKnockbackNextOwnTurn) {
      const ownKb = isFriendly ? 0 : getAbilityKnockbackTiles(ab);
      const kbTiles = Math.max(
        ownKb > 0 ? ownKb + getAttackerExtraKnockback(activeTurnUnit).automatic : 0,
        isFriendly ? 0 : activeTurnUnit.nextAttackBonus?.knockbackOnLastHit || 0,
        bouncesSelf
      );
      const meleeOrAdjacent = isMeleeAttackAbility(ab) || getHexDistance(activeTurnUnitHex, tgtHex) === 1;
      if (kbTiles > 0 && meleeOrAdjacent && !isImmuneToKnockback(tgt)) {
        const originHex = activeTurnUnitHex;
        const holdPassive = getOptionalKnockbackImmunityPassive(tgt, activePlayer);
        if (holdPassive) {
          knockbackChoiceCallbackRef.current = (useImmunity: boolean) => {
            if (useImmunity) {
              setUnitsOnBoard((prev) => {
                const h = Object.keys(prev).find((k) => prev[k].instanceId === tgt.instanceId);
                return h ? { ...prev, [h]: applyOptionalKnockbackImmunity(prev[h], holdPassive) } : prev;
              });
              showNotification(`${tgt.card.name} used ${holdPassive.name}: immune to knockback until the end of this turn.`);
            } else {
              knockBackUnit(tgt.instanceId, originHex, kbTiles);
            }
          };
          setKnockbackChoicePending({
            hexId: tgtHex,
            defender: tgt.owner,
            unitName: tgt.card.name,
            passive: holdPassive,
            attackerName: activeTurnUnit.card.name,
            abilityName: ab.name,
            tiles: kbTiles
          });
          setBoardYaw(tgt.owner === 'player1' ? 0 : 180);
        } else {
          knockBackUnit(tgt.instanceId, originHex, kbTiles);
        }
      }
    }

    return {
      isDefeated: exec.isDefeated,
      damageDealt,
      newArmour: tgtFinalArmour,
      newDamageCounters: exec.finalDamageCounters,
      armourRemoved
    };
  };

  // Finishes multi-stage ability execution: spends AP, records 1/turn limit, checks turn end
  // An attack made by a friendly unit that isn't taking the turn (e.g. Roar of the Pride's free 1AP melee attack): its own
  // damage, bonuses, statuses and knockback against the target, resolved on the board. The attacking unit spends nothing.
  const resolveAllyAttack = (allyHex: string, allyAbilityId: string, targetHex: string) => {
    const ally = unitsOnBoard[allyHex];
    const target = unitsOnBoard[targetHex];
    const ab = ally?.card.abilities?.find((a) => a.id === allyAbilityId);
    if (!ally || !target || !ab) return;
    const options: AttackExecutionOptions = {
      attacker: ally,
      target,
      ability: ab,
      attackerHex: allyHex,
      targetHex,
      unitsOnBoard,
      scorchedTiles
    };
    const structure = getAbilityHitStructure(ab, ally, target, options);
    const hits = structure.hits.length > 0 ? structure.hits : [{ hitIndex: 1, damage: 0 }];
    const exec = executeSequentialHits(hits, target.armour, target.damageCounters, target.card.hp, ab.id, options);
    const dealt = exec.hitResults.reduce((sum, h) => sum + h.damage, 0);
    // (plus "all melee attacks apply knockback 1 to this unit if it is the target", e.g. Extreme Bounciness)
    const kbTiles = Math.max(getAbilityKnockbackTiles(ab), isMeleeAttackAbility(ab) ? getMeleeTargetedSelfKnockback(target) : 0);
    setUnitsOnBoard((prev) => {
      let next = { ...prev };
      if (exec.isDefeated) {
        delete next[targetHex];
        sendToGraveyard([target]);
        next = applyDestroyTriggers(ally, target, targetHex, next, ab);
      } else {
        next[targetHex] = markDamageCapUsed(
          applyUseLimitStatuses(
            applyAbilityStatuses(withAttackStatuses(target, ally, exec.hitResults), ab, lastTurnUnitIds, ally),
            ab,
            dealt > 0
          ),
          exec.damageCapKey
        );
        next[targetHex] = {
          ...next[targetHex],
          armour: exec.finalArmour,
          damageCounters: exec.finalDamageCounters,
          tookDamageThisTurn: target.tookDamageThisTurn || dealt > 0
        };
        if (kbTiles > 0 && !isImmuneToKnockback(target)) {
          const dest = getKnockbackDestination(allyHex, targetHex, kbTiles, next);
          if (dest.tilesMoved > 0 && dest.finalHex !== targetHex) {
            const u = next[targetHex];
            delete next[targetHex];
            next[dest.finalHex] = { ...u, hexId: dest.finalHex };
          }
          next = applyKnockbackRiders(next, ally, target.instanceId);
        }
      }
      if (dealt > 0) next = applyDamageEventsAndPassives([{ hexId: targetHex, damagedUnitOwner: target.owner, damageAmount: dealt }], next);
      checkVictory(next);
      return next;
    });
    // Loot from the attack, as for any other (e.g. a Shared Spoils surrounding the ally that attacked)
    if (target.owner !== ally.owner) {
      getAttackLoots(ally, allyHex, ab, { dealtDamage: dealt > 0, killedEnemy: exec.isDefeated }, unitsOnBoard).forEach((l) =>
        triggerLoot(l.player, l.amount, l.title, ally.card.name)
      );
    }
    playCardDrawSound();
    showNotification(
      `${ally.card.name} used ${ab.name} for free on ${target.card.name}: ${dealt} damage${exec.isDefeated ? ' (defeated!)' : ''}.`
    );
  };

  /**
   * "Place this unit on the target tile. Then, if it is not alone on its tile, deal 16 damage to the other unit on that
   * tile. Then, if that unit is still alive, place it on an empty surrounding tile" (e.g. Smothering Crash; Whirlpool Dive
   * first applies knockback 1 clockwise around this unit, which may push a unit onto its empty target tile):
   *   { type: 'knockback', target: 'allUnitsSurroundingSelf', distance: 1, rotation } (optional, first),
   *   { type: 'place', target: 'self', tile: 'target' },
   *   { type: 'damage', amount, target: 'otherUnitOnSelfTile' },
   *   { type: 'place', target: 'otherUnitOnSelfTile', tile: 'chosenEmptyTileSurroundingSelf', otherwise? }.
   * Two units can't share a tile on this board, so while they "share" it the other unit stays on it and this unit waits
   * where it was; it lands once the other unit is placed around it (this unit's controller picks the tile, this unit's
   * old tile counting as empty) or dies. With no empty tile and otherwise 'tradeRemainingHpUntilOneDies', starting with
   * the other unit, each deals the other damage equal to its remaining HP until at least one of them dies.
   */
  const resolveCrashLanding = (ability: CardAbility, targetHex: string, cost: number) => {
    if (!activeTurnUnit || !activeTurnUnitHex) return;
    const caster = activeTurnUnit;
    const casterId = caster.instanceId;
    const casterHex = activeTurnUnitHex;
    const effects = (ability.effects || []) as any[];
    const spin = effects.find((e) => e.type === 'knockback' && e.target === 'allUnitsSurroundingSelf' && e.rotation);
    const crush = effects.find((e) => e.type === 'damage' && e.target === 'otherUnitOnSelfTile');
    const placeOther = effects.find((e) => e.type === 'place' && e.target === 'otherUnitOnSelfTile');
    const newAp = Math.max(0, caster.currentAp - cost);
    const newCounts = recordAbilityUse(caster.usedTurnCounts || {}, ability);
    const notes: string[] = [];
    let board: Record<string, BattlefieldUnit> = { ...unitsOnBoard, [casterHex]: { ...caster, currentAp: newAp, usedTurnCounts: newCounts } };
    // Knockback 1 clockwise around this unit (all at once, as Clockwise Sweep's)
    if (spin) {
      const rot = rotateUnitsAround(board, casterHex, getSurroundingHexes(casterHex), spin.rotation, (u) => isImmuneToKnockback(u));
      board = rot.board;
      rot.moved.forEach(({ to }) => {
        const u = board[to];
        if (u) board = applyKnockbackRiders(board, caster, u.instanceId);
      });
      if (rot.moved.length > 0) {
        notes.push(`knocked ${rot.moved.map(({ to }) => board[to]?.card.name).filter(Boolean).join(', ')} ${spin.rotation === 'clockwise' ? 'clockwise' : 'counter-clockwise'}`);
      }
    }
    const other = board[targetHex] && board[targetHex].instanceId !== casterId ? board[targetHex] : null;
    // (lands this unit on the target tile, if it's free and this unit is still in play)
    const land = (b: Record<string, BattlefieldUnit>): Record<string, BattlefieldUnit> => {
      const from = Object.keys(b).find((h) => b[h].instanceId === casterId);
      if (!from || (b[targetHex] && b[targetHex].instanceId !== casterId)) return b;
      const next = { ...b };
      const me = next[from];
      delete next[from];
      next[targetHex] = { ...me, hexId: targetHex };
      return next;
    };
    const finish = (note: string) => {
      playCardDrawSound();
      setActiveAbility(null);
      showNotification(`${caster.card.name} used ${ability.name}${notes.length ? ` (${notes.join('; ')})` : ''}: ${note} (${cost} AP spent).`);
      appendLog('move', `${caster.card.name} used ${ability.name} on ${targetHex}`);
      if (cost > 0 && newAp <= 0) switchTurn(false);
    };
    if (!other) {
      setUnitsOnBoard(land(board));
      setActiveTurnUnitHex(targetHex);
      setSelectedHex(targetHex);
      finish(`placed on ${targetHex}`);
      return;
    }
    // Not alone: the damage to the other unit (this unit's ability, not a targeted attack)
    setUnitsOnBoard(board);
    const amount = typeof crush.amount === 'number' ? crush.amount : 0;
    const hit = applyAttackDamageToHex(targetHex, amount, ability, { targetUnitOverride: other, targeted: false });
    notes.push(`landed on ${other.card.name} for ${hit.damageDealt} damage${hit.isDefeated ? ' (defeated!)' : ''}`);
    if (hit.isDefeated) {
      setUnitsOnBoard((prev) => land(prev));
      setActiveTurnUnitHex(targetHex);
      setSelectedHex(targetHex);
      finish(`placed on ${targetHex}`);
      return;
    }
    const otherId = other.instanceId;
    // An empty tile around the target tile for the other unit (this unit's old tile is empty once it lands)
    const spots = getSurroundingHexes(targetHex).filter((h) => !board[h] || board[h].instanceId === casterId);
    if (spots.length > 0) {
      askCardChoice(
        {
          title: ability.name,
          message: `Choose the empty tile around ${targetHex} to place ${other.card.name} on.`,
          player: activePlayer,
          board: 'tile',
          options: spots.map((h) => ({ label: h, value: h, hex: h }))
        },
        (spot) => {
          setUnitsOnBoard((prev) => {
            const oHex = Object.keys(prev).find((h) => prev[h].instanceId === otherId);
            const cHex = Object.keys(prev).find((h) => prev[h].instanceId === casterId);
            if (!cHex) return prev;
            const next = { ...prev };
            const me = next[cHex];
            delete next[cHex];
            if (oHex) {
              const o = next[oHex];
              delete next[oHex];
              if (!next[spot]) next[spot] = { ...o, hexId: spot };
              else next[oHex] = o;
            }
            if (next[targetHex]) {
              next[cHex] = me;
              return next;
            }
            next[targetHex] = { ...me, hexId: targetHex };
            return next;
          });
          setActiveTurnUnitHex(targetHex);
          setSelectedHex(targetHex);
          finish(`placed on ${targetHex}, and ${other.card.name} on ${spot}`);
        }
      );
      return;
    }
    if (placeOther?.otherwise === 'tradeRemainingHpUntilOneDies') {
      // Starting with the other unit, each deals the other damage equal to its remaining HP until one of them dies
      setUnitsOnBoard((prev) => {
        let next = prev;
        const find = (id: string) => Object.keys(next).find((h) => next[h].instanceId === id);
        for (let turn = 0; turn < 20; turn++) {
          const oHex = find(otherId);
          const cHex = find(casterId);
          if (!oHex || !cHex) break;
          const [fromHex, toHex] = turn % 2 === 0 ? [oHex, cHex] : [cHex, oHex];
          const dealer = next[fromHex];
          next = resolvePassiveDamage(next, [
            { hex: toHex, amount: Math.max(0, dealer.card.hp - dealer.damageCounters), source: `${dealer.card.name} (${ability.name})` }
          ]);
        }
        return find(otherId) ? next : land(next);
      });
      finish(`there was no empty tile around ${targetHex} for ${other.card.name}, so they traded blows until one of them died`);
      return;
    }
    finish(`there was no empty tile around ${targetHex} for ${other.card.name}, so ${caster.card.name} stays where it was`);
  };

  const finishMultiStageAbility = (overrideCasterHex?: string) => {
    if (!multiStageState || !activeTurnUnit) {
      setActiveAbility(null);
      setMultiStageState(null);
      return;
    }
    const cHex = overrideCasterHex || activeTurnUnitHex;
    const cost = getAbilityApCost(multiStageState.ability);
    const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
    const currentCounts = activeTurnUnit.usedTurnCounts || {};
    const nextCounts = recordAbilityUse(currentCounts, multiStageState.ability);

    if (cHex) {
      setUnitsOnBoard((prev) => {
        const next = { ...prev };
        if (next[cHex]) {
          next[cHex] = {
            ...next[cHex],
            currentAp: newAp,
            usedTurnCounts: nextCounts
          };
        }
        return next;
      });
    }

    playCardDrawSound();
    setActiveAbility(null);
    setMultiStageState(null);

    // Once-per-attack rules for multi-step attacks (Steal Plate, Perfect Form), then turn end
    const attackInfo = applyMultiStepAttackerHooks(activeTurnUnit, multiStageState.ability);
    if (attackInfo?.attackerDefeated) {
      setActiveTurnUnitHex(null);
      setSelectedHex(null);
      switchTurn(false);
      return;
    }
    if (cost > 0 && newAp <= 0) {
      // A defender's scry may still be open or queued (e.g. Preemptive Counter): the turn ends once they choose
      if (attackInfo?.defenderScryOpened) endTurnAfterPopups();
      else switchTurn(false);
    }
  };

  // Generic multi-target resolution: every chosen target is hit at once, with damage
  // adjusted for the final target count (e.g. Greatcleave, Anchor Smash: -1 per extra target).
  const resolveMultiTargetAttack = () => {
    if (!multiStageState || !activeTurnUnit || !activeTurnUnitHex) return;
    const { ability, targets, metadata } = multiStageState;
    
    // Support abilities (Rally Stance): armour self, plus the optionally chosen friendly unit(s)
    if (getMultiTargetSpec(ability)?.side === 'friendly') {
      const armourEffects = ((ability.effects as any[]) || []).filter(
        (e: any) => e.type === 'armour' && typeof e.upTo === 'number'
      );
      const selfUp = armourEffects.find((e: any) => e.target === 'self')?.upTo ?? 0;
      const friendUp = armourEffects.find((e: any) => e.target === 'friendlySurroundingSelf')?.upTo ?? 0;
      setUnitsOnBoard((prev) => {
        const next = { ...prev };
        if (next[activeTurnUnitHex]) {
          next[activeTurnUnitHex] = { ...next[activeTurnUnitHex], armour: Math.max(next[activeTurnUnitHex].armour, selfUp) };
        }
        targets.forEach((h) => {
          if (next[h]) next[h] = { ...next[h], armour: Math.max(next[h].armour, friendUp) };
        });
        return next;
      });
      finishMultiStageAbility();
      showNotification(
        `${activeTurnUnit.card.name} used ${ability.name}: armour up to ${selfUp}${
          targets.length ? `, and ${targets.map((h) => unitsOnBoard[h]?.card.name).join(', ')} armour up to ${friendUp}` : ''
        }.`
      );
      return;
    }
    if (targets.length === 0) {
      showNotification('Select at least one target first.');
      return;
    }
    // Units each adjacent to at least 1 other chosen one (e.g. Wound-Up Swipe), once there are 2 or more
    {
      const adjSpec = getMultiTargetSpec(ability);
      if (
        adjSpec?.eachSurroundingAnother &&
        !adjSpec.tiles &&
        targets.length > 1 &&
        targets.some((t) => !targets.some((o) => o !== t && getHexDistance(o, t) === 1))
      ) {
        showNotification(`${ability.name}: each target must be adjacent to at least one other target.`);
        return;
      }
    }
    // Tile targets (e.g. Colossal Hedgehog: "Deals 3 damage to units on all target tiles. Hits 3 times." on 3 tiles each
    // surrounding another): every unit on a chosen tile takes the hits
    const tileSpec = getMultiTargetSpec(ability);
    if (tileSpec?.tiles) {
      if (tileSpec.min && targets.length < tileSpec.min) {
        showNotification(`${ability.name}: choose ${tileSpec.min} tiles.`);
        return;
      }
      if (tileSpec.eachSurroundingAnother && targets.some((t) => !targets.some((o) => o !== t && getHexDistance(o, t) === 1))) {
        showNotification(`${ability.name}: each tile must surround at least one other chosen tile.`);
        return;
      }
      if (tileSpec.noneSurroundingAnother && targets.some((t) => targets.some((o) => o !== t && getHexDistance(o, t) === 1))) {
        showNotification(`${ability.name}: no chosen tile may surround another.`);
        return;
      }
      // Damage read by the area rules on every chosen tile (e.g. Laser Artillery: 4, then hits again for 3)
      if (
        targets.length > 0 &&
        ability.effects?.some((e: any) => e.type === 'damage' && (e.area === 'targetTiles' || e.area === 'allUnitsOnPathToEachTargetTile'))
      ) {
        setMultiStageState(null);
        executeAreaAbility(ability, targets[0], { targetHexes: targets });
        return;
      }
      const dmgEff: any = ability.effects?.find((e: any) => e.type === 'damage');
      const perHit = typeof dmgEff?.amount === 'number' ? dmgEff.amount : 0;
      const hits = typeof dmgEff?.hits === 'number' ? dmgEff.hits : 1;
      const hitNames: string[] = [];
      targets.forEach((h) => {
        if (!unitsOnBoard[h] || h === activeTurnUnitHex) return;
        hitNames.push(unitsOnBoard[h].card.name);
        applyAttackDamageToHex(h, perHit, ability, { hits });
      });
      showNotification(
        `${activeTurnUnit.card.name} used ${ability.name} on ${targets.join(', ')}: ${
          hitNames.length > 0 ? `${hits} hits of ${perHit} on ${hitNames.join(', ')}` : 'no units there'
        }.`
      );
      finishMultiStageAbility();
      return;
    }
    const adjust = getPerHitAdjustment(ability, targets.length);
    const hitSource: CardAbility = (isAnchorSmash(ability) && metadata?.promotedMeleeAbility) || ability;

    let nextBoard: Record<string, BattlefieldUnit> = { ...unitsOnBoard };
    const defeated: BattlefieldUnit[] = [];
    const summaries: string[] = [];
    const multiDamageEvents: DamageEvent[] = [];
    // Damage the targets deal back (Ready Stance, Reflective Armour), applied to the attacker after all hits
    let multiRecoil = 0;
    // Hits landed across all targets (for "per hit" effects like Bloodrush)
    let multiHitsLanded = 0;
    // (damage dealt to enemy targets, for the ability's own heal below)
    let multiEnemyDamage = 0;
    const multiFirstHeal = getFirstAttackHealPerHit(activeTurnUnit);

    targets.forEach((hex) => {
      const tgt = unitsOnBoard[hex];
      if (!tgt) return;

      const targetDist = getHexDistance(activeTurnUnitHex, hex);
      const isRanged = ability.tags?.includes('ranged') || targetDist > 1 || ability.text?.toLowerCase().includes('ranged');
      const isFriendlyTarget = tgt.owner === activePlayer;

      // Check Flawless Parry (prevent up to 4 damage, reflect if attacker within range 1)
      if (!isFriendlyTarget && tgt.reflectStance?.preventUpTo !== undefined) {
        const parryMax = tgt.reflectStance.preventUpTo;
        const structure = getAbilityHitStructure(hitSource, activeTurnUnit, tgt);
        let leftP = parryMax;
        const reducedHits = structure.hits.map((h) => {
          const cut = Math.min(leftP, h.damage + adjust);
          leftP -= cut;
          return { ...h, damage: Math.max(0, h.damage + adjust - cut) };
        });
        const parryPrevented = parryMax - leftP;
        const updatedTgtNoStance = { ...tgt, reflectStance: null };

        if (targetDist <= 1 && !isImmuneToReactEffects(activeTurnUnit)) {
          // Attacker is in range 1: reflect back at attacker, and target takes reduced hits
          const hitStructure = getAbilityHitStructure(hitSource, tgt, activeTurnUnit);
          const reflectedHits: AttackHit[] = hitStructure.hits.map((h) => ({
            ...h,
            damage: Math.max(1, h.damage + adjust)
          }));
          const reflectedExec = executeSequentialHits(reflectedHits, activeTurnUnit.armour, activeTurnUnit.damageCounters, activeTurnUnit.card.hp, ability.id, {
            attacker: tgt,
            target: activeTurnUnit,
            ability,
            attackerHex: hex,
            targetHex: activeTurnUnitHex,
            unitsOnBoard
          });
          const dealtBack = reflectedExec.hitResults.reduce((sum, h) => sum + h.damage, 0);
          if (dealtBack > 0) {
            multiDamageEvents.push({
              hexId: activeTurnUnitHex,
              damagedUnitOwner: activeTurnUnit.owner,
              damageAmount: dealtBack
            });
          }
          if (reflectedExec.isDefeated) {
            delete nextBoard[activeTurnUnitHex];
            defeated.push(activeTurnUnit);
          } else {
            nextBoard[activeTurnUnitHex] = {
              ...activeTurnUnit,
              armour: reflectedExec.finalArmour,
              damageCounters: reflectedExec.finalDamageCounters
            };
          }

          // Target takes reduced damage
          const targetExec = executeSequentialHits(reducedHits, tgt.armour, tgt.damageCounters, tgt.card.hp, ability.id, {
            attacker: activeTurnUnit,
            target: tgt,
            ability,
            attackerHex: activeTurnUnitHex,
            targetHex: hex,
            unitsOnBoard
          });
          const targetDmg = targetExec.hitResults.reduce((sum, h) => sum + h.damage, 0);
          if (targetDmg > 0) {
            multiDamageEvents.push({
              hexId: hex,
              damagedUnitOwner: tgt.owner,
              damageAmount: targetDmg,
              instanceId: tgt.instanceId
            });
          }
          if (targetExec.isDefeated) {
            delete nextBoard[hex];
            defeated.push(tgt);
          } else {
            nextBoard[hex] = {
              ...updatedTgtNoStance,
              armour: targetExec.finalArmour,
              damageCounters: targetExec.finalDamageCounters
            };
          }
          summaries.push(`⚔️ FLAWLESS PARRY! ${tgt.card.name} prevented ${parryPrevented} damage and reflected ${ability.name} back at attacker for ${dealtBack} damage!${reflectedExec.isDefeated ? ' (Attacker Defeated!)' : ''}`);
          return;
        } else {
          // Attacker is outside Range 1 or Nightbound (cannot be targeted by react effects): target takes reduced damage, no reflect
          const targetExec = executeSequentialHits(reducedHits, tgt.armour, tgt.damageCounters, tgt.card.hp, ability.id, {
            attacker: activeTurnUnit,
            target: tgt,
            ability,
            attackerHex: activeTurnUnitHex,
            targetHex: hex,
            unitsOnBoard
          });
          const targetDmg = targetExec.hitResults.reduce((sum, h) => sum + h.damage, 0);
          if (targetDmg > 0) {
            multiDamageEvents.push({
              hexId: hex,
              damagedUnitOwner: tgt.owner,
              damageAmount: targetDmg,
              instanceId: tgt.instanceId
            });
          }
          if (targetExec.isDefeated) {
            delete nextBoard[hex];
            defeated.push(tgt);
          } else {
            nextBoard[hex] = {
              ...updatedTgtNoStance,
              armour: targetExec.finalArmour,
              damageCounters: targetExec.finalDamageCounters
            };
          }
          const reason = isImmuneToReactEffects(activeTurnUnit)
            ? `(${activeTurnUnit.card.name} is Nightbound: cannot be targeted by react effects so attack was not reflected).`
            : `(Attacker was outside Range 1).`;
          summaries.push(`🛡️ ${tgt.card.name}'s Flawless Parry prevented ${parryPrevented} damage! ${reason}`);
          return;
        }
      }

      const triggersReflect =
        Boolean(!isFriendlyTarget &&
        tgt.reflectStance &&
        tgt.reflectStance.preventUpTo === undefined &&
        (tgt.reflectStance.triggerType === 'all' ||
          (tgt.reflectStance.triggerType === 'ranged' && isRanged) ||
          (tgt.reflectStance.triggerType === 'range1' && targetDist === 1)));

      if (triggersReflect) {
        nextBoard[hex] = { ...tgt, reflectStance: tgt.reflectStance?.once ? null : tgt.reflectStance };
        if (isImmuneToReactEffects(activeTurnUnit)) {
          summaries.push(`🪞 REFLECT! ${tgt.card.name}'s reflect triggered, but ${activeTurnUnit.card.name} is Nightbound (cannot be targeted by react effects)! No damage dealt.`);
          return;
        }
        // Target reflects ability back at activeTurnUnit!
        const hitStructure = getAbilityHitStructure(hitSource, tgt, activeTurnUnit);
        const hits: AttackHit[] = hitStructure.hits.map((h) => ({
          ...h,
          damage: Math.max(1, h.damage + adjust)
        }));
        const reflectedExec = executeSequentialHits(hits, activeTurnUnit.armour, activeTurnUnit.damageCounters, activeTurnUnit.card.hp, ability.id, {
          attacker: tgt,
          target: activeTurnUnit,
          ability,
          attackerHex: hex,
          targetHex: activeTurnUnitHex,
          unitsOnBoard
        });
        const dealtBack = reflectedExec.hitResults.reduce((sum, h) => sum + h.damage, 0);
        if (dealtBack > 0) {
          multiDamageEvents.push({
            hexId: activeTurnUnitHex,
            damagedUnitOwner: activeTurnUnit.owner,
            damageAmount: dealtBack
          });
        }
        nextBoard[hex] = { ...tgt, reflectStance: tgt.reflectStance?.once ? null : tgt.reflectStance };
        if (reflectedExec.isDefeated) {
          delete nextBoard[activeTurnUnitHex];
          defeated.push(activeTurnUnit);
        } else {
          nextBoard[activeTurnUnitHex] = {
            ...activeTurnUnit,
            armour: reflectedExec.finalArmour,
            damageCounters: reflectedExec.finalDamageCounters
          };
        }
        summaries.push(`🪞 REFLECT! ${tgt.card.name} reflected ${ability.name} back at attacker for ${dealtBack} damage!${reflectedExec.isDefeated ? ' (Attacker Defeated!)' : ''}`);
        return;
      }

      // Main attack rules per target (as in a single-target attack)
      const isMeleeHit = isMeleeAttackAbility(hitSource) && targetDist <= 1;
      const immuneBeforeHit = isImmuneToNonDamageEffects(tgt);
      const scry = !isFriendlyTarget ? getTargetedScryPassive(tgt, isMeleeHit, turnCount) : null;
      const startArmour = tgt.armour + (scry?.armour || 0);
      const structure = getAbilityHitStructure(hitSource, activeTurnUnit, tgt);
      let hits: AttackHit[] = structure.hits.map((h) => ({
        ...h,
        damage: Math.max(1, h.damage + adjust)
      }));
      let usedReadyStance = false;
      if (!isFriendlyTarget && tgt.readyStance && (isMeleeHit || tgt.readyStance.anyAttack) && !ignoresReactEffects(ability)) {
        let left = tgt.readyStance.preventUpTo;
        hits = hits.map((h) => {
          const cut = Math.min(left, h.damage);
          left -= cut;
          return { ...h, damage: h.damage - cut };
        });
        usedReadyStance = true;
        if (!isImmuneToReactEffects(activeTurnUnit)) multiRecoil += tgt.readyStance.preventUpTo - left;
      }
      // Armour a surrounding friendly unit shares with the target (e.g. Battered Shield): used after its own
      const usable = isFriendlyTarget || ability.effects?.some((e: any) => e.type === 'damage' && e.bypassArmour)
        ? { own: startArmour, total: startArmour, sharerHex: null }
        : { ...getUsableArmour(nextBoard, hex), own: startArmour };
      usable.total = startArmour + (usable.sharerHex ? nextBoard[usable.sharerHex].armour : 0);
      const exec = executeSequentialHits(hits, usable.total, tgt.damageCounters, tgt.card.hp, ability.id, {
        attacker: activeTurnUnit,
        target: { ...tgt, armour: usable.total },
        ability,
        attackerHex: activeTurnUnitHex,
        targetHex: hex,
        unitsOnBoard
      });
      const settled = settleSharedArmour(nextBoard, usable, exec.finalArmour);
      Object.assign(nextBoard, settled.units);
      const dealt = exec.hitResults.reduce((sum, h) => sum + h.damage, 0);
      multiHitsLanded += exec.hitResults.length;
      if (!isFriendlyTarget) multiEnemyDamage += dealt;
      if (!isFriendlyTarget) {
        // (its own armour goes first, before any a surrounding unit shares with it)
        const ownArmourLostHere = Math.min(startArmour, Math.max(0, usable.total - exec.finalArmour));
        multiRecoil += getTargetedRetaliation(tgt, !isMeleeAttackAbility(hitSource), dealt > 0, {
          distance: getHexDistance(activeTurnUnitHex, hex),
          attacker: activeTurnUnit,
          rawFirstHit: hits[0]?.damage,
          armourLost: ownArmourLostHere
        }).amount;
        noteMultiStepAttack({ anyTargetArmoured: tgt.armour > 0 });
        if (scry) openDefenderScryForMultiStep(tgt, scry.name);
      }
      if (exec.isDefeated) {
        delete nextBoard[hex];
        defeated.push(tgt);
      } else {
        const marked: BattlefieldUnit = {
          ...tgt,
          readyStance: usedReadyStance ? null : tgt.readyStance,
          passiveTurnMarks: scry ? { ...(tgt.passiveTurnMarks || {}), [scry.key]: turnCount } : tgt.passiveTurnMarks
        };
        const blockStatuses = isFriendlyTarget || (immuneBeforeHit && dealt === 0);
        const withStatuses = blockStatuses
          ? marked
          : applyRemovePassives(
              applyAbilityStatuses(withAttackStatuses(marked, activeTurnUnit, exec.hitResults), ability, lastTurnUnitIds, activeTurnUnit),
              ability,
              dealt > 0 && Boolean(ability.effects?.some((e: any) => e.type === 'removePassives'))
            );
        nextBoard[hex] = {
          ...withStatuses,
          armour: settled.ownArmour,
          damageCounters: exec.finalDamageCounters,
          tookDamageThisTurn: tgt.tookDamageThisTurn || dealt > 0
        };
      }
      if (tgt.owner === activePlayer && hasFeedingFrenzy(activeTurnUnit)) {
        const healed = Math.max(0, tgt.damageCounters - exec.finalDamageCounters);
        summaries.push(`${tgt.card.name} healed ${healed} damage via Feeding Frenzy (now 💥${exec.finalDamageCounters}/${tgt.card.hp} counters)`);
      } else {
        if (dealt > 0) {
          multiDamageEvents.push({
            hexId: hex,
            damagedUnitOwner: tgt.owner,
            damageAmount: dealt,
            instanceId: tgt.instanceId
          });
        }
        summaries.push(`${tgt.card.name} ${exec.isDefeated ? `took ${dealt} (defeated)` : `took ${dealt}`}`);
      }
    });

    // First-attack heal per hit (e.g. Bloodrush), before any damage dealt back
    const multiHeal = multiFirstHeal ? multiFirstHeal.perHit * multiHitsLanded : 0;
    if (multiHeal > 0 && nextBoard[activeTurnUnitHex]) {
      const c = nextBoard[activeTurnUnitHex];
      nextBoard[activeTurnUnitHex] = { ...c, damageCounters: Math.max(0, c.damageCounters - multiHeal) };
      summaries.push(`${multiFirstHeal!.name} healed ${Math.min(multiHeal, c.damageCounters)}`);
    }
    // "When this unit uses a melee attack, it heals 3 damage" (e.g. Draining Touch): once for the whole attack
    const multiDrain = isMeleeAttackAbility(ability) && multiHitsLanded > 0 ? getMeleeAttackHeal(activeTurnUnit) : null;
    const multiDrainHeal = meleeAttackHealFor(multiDrain, multiHitsLanded);
    if (multiDrainHeal > 0 && nextBoard[activeTurnUnitHex]) {
      const c = nextBoard[activeTurnUnitHex];
      nextBoard[activeTurnUnitHex] = { ...c, damageCounters: Math.max(0, c.damageCounters - multiDrainHeal) };
      summaries.push(`${multiDrain!.name} healed ${Math.min(multiDrainHeal, c.damageCounters)}`);
    }
    // The attack's own self heal, once per use however many targets it hit (e.g. Overgrowth Spores: "This unit heals 5
    // damage"), as for a single target: { amount: 'totalDamageDealt' } heals the damage dealt, { if: 'damageDealt' }
    // only if it dealt any
    const ownHealEff: any = ability.effects?.find((e: any) => e.type === 'heal' && e.target === 'self');
    const ownHeal =
      !ownHealEff || (ownHealEff.if === 'damageDealt' && multiEnemyDamage <= 0)
        ? 0
        : ownHealEff.amount === 'totalDamageDealt'
        ? multiEnemyDamage
        : typeof ownHealEff.amount === 'number'
        ? ownHealEff.amount
        : 0;
    if (ownHeal > 0 && nextBoard[activeTurnUnitHex]) {
      const c = nextBoard[activeTurnUnitHex];
      nextBoard[activeTurnUnitHex] = { ...c, damageCounters: Math.max(0, c.damageCounters - ownHeal) };
      summaries.push(`${activeTurnUnit.card.name} healed ${Math.min(ownHeal, c.damageCounters)}`);
    }
    const multiSelfDmg = getAbilitySelfDamage(ability, activeTurnUnit) + multiRecoil;
    if (multiRecoil > 0) summaries.push(`${multiRecoil} damage dealt back to ${activeTurnUnit.card.name}`);
    if (multiSelfDmg > 0 && nextBoard[activeTurnUnitHex]) {
      multiDamageEvents.push({
        hexId: activeTurnUnitHex,
        damagedUnitOwner: activeTurnUnit.owner,
        damageAmount: multiSelfDmg
      });
      const caster = nextBoard[activeTurnUnitHex];
      let casterArmour = caster.armour;
      let casterCounters = caster.damageCounters;
      let rem = multiSelfDmg;
      if (casterArmour > 0) {
        const abs = Math.min(casterArmour, rem);
        casterArmour -= abs;
        rem -= abs;
      }
      casterCounters += rem;
      const casterDef = casterCounters >= caster.card.hp;
      if (casterDef) {
        delete nextBoard[activeTurnUnitHex];
        defeated.push(caster);
      } else {
        nextBoard[activeTurnUnitHex] = {
          ...caster,
          armour: casterArmour,
          damageCounters: casterCounters,
          tookDamageThisTurn: true
        };
      }
      summaries.push(`${caster.card.name} took ${multiSelfDmg} self-damage${casterDef ? ' (defeated)' : ''}`);
    }

    if (multiDamageEvents.length > 0) {
      nextBoard = applyDamageEventsAndPassives(multiDamageEvents, nextBoard);
    }
    // Damage that comes with making a melee attack, once for the whole attack (e.g. Reverberation Wave, Electric Aura)
    if (isMeleeAttackAbility(hitSource) && nextBoard[activeTurnUnitHex]) {
      nextBoard = resolvePassiveDamage(nextBoard, getMeleeAttackAuraDamage(activeTurnUnit, nextBoard));
    }

    setUnitsOnBoard(nextBoard);
    // Loot from the attack, as for any other (e.g. Dead Shot, a surrounding Shared Spoils): it dealt damage when an enemy
    // took some
    if (activeTurnUnit && activeTurnUnitHex) {
      const multiDealtDamage = multiDamageEvents.some(
        (ev) => ev.damagedUnitOwner && ev.damagedUnitOwner !== activeTurnUnit.owner && (ev.damageAmount ?? 1) > 0
      );
      const multiKilledEnemy = defeated.some((u) => u.owner !== activeTurnUnit.owner);
      getAttackLoots(activeTurnUnit, activeTurnUnitHex, ability, { dealtDamage: multiDealtDamage, killedEnemy: multiKilledEnemy }, nextBoard).forEach(
        (l) => triggerLoot(l.player, l.amount, l.title, activeTurnUnit.card.name)
      );
    }
    defeated.forEach((u) => {
      if (u.card.type === 'token') return;
      if (u.owner === 'player1') setPlayer1Graveyard((g) => [...g, u.card]);
      else setPlayer2Graveyard((g) => [...g, u.card]);
    });
    checkVictory(nextBoard);

    finishMultiStageAbility();
    if (defeated.some((u) => u.instanceId === activeTurnUnit.instanceId)) {
      setActiveTurnUnitHex(null);
      switchTurn(false);
    }
    showNotification(
      `${activeTurnUnit.card.name} used ${ability.name} on ${targets.length} target(s)${
        adjust !== 0 ? ` (${adjust > 0 ? '+' : ''}${adjust} damage per hit)` : ''
      }: ${summaries.join(', ')}.`
    );
  };

  const resolveLeadTheChargeMove = () => {
    if (!multiStageState || !activeTurnUnit || !activeTurnUnitHex) return;
    const { ability, targets, casterHex } = multiStageState;
    const chargePath = targets;
    const finalHex = chargePath.length > 0 ? chargePath[chargePath.length - 1] : casterHex;

    if (finalHex !== casterHex && unitsOnBoard[finalHex]) {
      showNotification(`Final tile ${finalHex} must be unoccupied.`);
      return;
    }

    const intermediateTiles = chargePath.slice(0, -1);
    let movedThroughUnit = false;
    const passThroughLogs: string[] = [];

    for (const midHex of intermediateTiles) {
      const unitOnTile = unitsOnBoard[midHex];
      if (unitOnTile) {
        movedThroughUnit = true;
        if (unitOnTile.owner !== activePlayer) {
          // Charged through, not targeted
          const res = applyAttackDamageToHex(midHex, getMovedThroughDamage(ability), ability, { targeted: false });
          passThroughLogs.push(
            `charged through ${unitOnTile.card.name} for ${getMovedThroughDamage(ability)} damage${res.isDefeated ? ' (Defeated!)' : ''}`
          );
        }
      }
    }

    const passives = getUnitPassives(activeTurnUnit);
    // "After moving over an enemy unit, this unit gains N armour" (e.g. Break the Line): trigger 'self.movedThroughUnit'
    const bonusArmour = movedThroughUnit ? getMovedThroughUnitArmour(passives) : 0;

    let currentArmour = activeTurnUnit.armour + bonusArmour;
    let currentDamageCounters = activeTurnUnit.damageCounters;
    let isDefeatedByScorch = false;

    let boardAfterMove: Record<string, BattlefieldUnit> = { ...unitsOnBoard };

    if (finalHex !== casterHex) {
      const isImmuneToScorch =
        isImmuneToScorchDamage(activeTurnUnit);
      const wasScorched = isTileScorched(finalHex, unitsOnBoard, scorchedTiles);
      if (!isImmuneToScorch && wasScorched) {
        const scorchDmg = reduceNonAttackDamage(activeTurnUnit, 4);
        if (currentArmour >= scorchDmg) {
          currentArmour -= scorchDmg;
        } else {
          currentDamageCounters += scorchDmg - currentArmour;
          currentArmour = 0;
        }
        isDefeatedByScorch = currentDamageCounters >= activeTurnUnit.card.hp;
      }

      delete boardAfterMove[casterHex];
      if (isDefeatedByScorch) {
        if (activeTurnUnit.card.type !== 'token') {
          if (activeTurnUnit.owner === 'player1') setPlayer1Graveyard((g) => [...g, activeTurnUnit.card]);
          else setPlayer2Graveyard((g) => [...g, activeTurnUnit.card]);
        }
      } else {
        boardAfterMove[finalHex] = {
          ...activeTurnUnit,
          hexId: finalHex,
          armour: currentArmour,
          damageCounters: currentDamageCounters
        };
      }
      setUnitsOnBoard(boardAfterMove);

      if (isDefeatedByScorch) {
        setActiveTurnUnitHex(null);
        setSelectedHex(null);
        setActiveAbility(null);
        setMultiStageState(null);
        showNotification(`${activeTurnUnit.card.name} charged onto a scorched tile, took 4 damage, and was defeated!`);
        switchTurn(false);
        return;
      }

      setActiveTurnUnitHex(finalHex);
      setSelectedHex(finalHex);
    } else if (bonusArmour > 0) {
      boardAfterMove[casterHex] = {
        ...activeTurnUnit,
        armour: currentArmour
      };
      setUnitsOnBoard(boardAfterMove);
    }

    const surrEnemies = getSurroundingHexes(finalHex).filter((h) => {
      const u = boardAfterMove[h];
      return u && u.owner !== activePlayer;
    });

    if (surrEnemies.length > 0) {
      setMultiStageState({
        ability,
        casterHex: finalHex,
        stage: 2,
        targets: [],
        // (the charge has happened: cancelling now skips the attack but still uses the ability, see handleCancelMultiStage)
        metadata: { chargeDone: true }
      });
      showNotification(
        `Lead the Charge: ${finalHex !== casterHex ? `Charged to ${finalHex}! ` : ''}${
          passThroughLogs.length ? passThroughLogs.join(', ') + '. ' : ''
        }${bonusArmour > 0 ? 'Break the Line: +2 armour! ' : ''}Now click an adjacent enemy to deal 5 damage.`
      );
    } else {
      finishMultiStageAbility(finalHex);
      showNotification(
        `Lead the Charge: ${finalHex !== casterHex ? `Charged to ${finalHex}! ` : ''}${
          passThroughLogs.length ? passThroughLogs.join(', ') + '. ' : ''
        }${bonusArmour > 0 ? 'Break the Line: +2 armour! ' : ''}(No adjacent enemy to attack).`
      );
    }
  };

  // "This unit may move over other units. If this unit moves over another unit, [effects], then move this unit to an
  // empty surrounding tile for free" (the ghosts, Aerial Apex) on a move of more than 1 tile (e.g. Treasure Trail,
  // Spitfire Landing): each unit on hexes gets the passive's effects (its damage, and e.g. armour, loot, turn denial), as
  // on a 1-tile move onto it. Returns the board (the defeated removed), the mover with its own effects, and the loot.
  const resolveMoveOverPassive = (
    board: Record<string, BattlefieldUnit>,
    mover: BattlefieldUnit,
    hexes: string[],
    passive: NonNullable<ReturnType<typeof getMoveThroughPassive>>
  ) => {
    const next = { ...board };
    let m = mover;
    let loot = 0;
    const notes: string[] = [];
    const events: DamageEvent[] = [];
    const defeated: BattlefieldUnit[] = [];
    for (const h of hexes) {
      const u = next[h];
      if (!u || u.instanceId === mover.instanceId) continue;
      const onto = applyMoveOntoUnit(m, u, passive.onMoveOntoUnit, lastTurnUnitIds, passive.name, TURN_DENIED);
      m = onto.mover;
      loot += onto.loot;
      notes.push(...onto.notes);
      let other = onto.other;
      const dmg = !passive.damageEnemiesOnly || u.owner !== mover.owner ? passive.damage : 0;
      if (dmg > 0) {
        const absorbed = Math.min(other.armour, dmg);
        const counters = other.damageCounters + dmg - absorbed;
        if (counters >= other.card.hp) {
          delete next[h];
          defeated.push(other);
          notes.push(`${dmg} damage to ${u.card.name} (defeated)`);
          continue;
        }
        other = { ...other, armour: other.armour - absorbed, damageCounters: counters, tookDamageThisTurn: true };
        notes.push(`${dmg} damage to ${u.card.name}`);
        events.push({ hexId: h, damagedUnitOwner: u.owner, damageAmount: dmg, nonAttack: true, instanceId: u.instanceId });
      }
      next[h] = other;
    }
    return { board: next, mover: m, loot, notes, events, defeated };
  };

  // landHex: where a path that ends on a unit lands (around it), once chosen
  const resolveChargeFlightExecution = (landHex?: string) => {
    if (!multiStageState || !activeTurnUnit || !activeTurnUnitHex) return;
    const { ability, targets, casterHex } = multiStageState;
    const spec = getChargeFlightSpec(ability, unitsOnBoard[casterHex]);
    // A passive that lets it move over units (e.g. Pirate's Curse, using Treasure Trail)
    const overPassive = spec.passOver ? getMoveThroughPassive(activeTurnUnit, turnCount) : null;

    // Validate path legality
    const check = validateChargeFlightPath(casterHex, targets, spec, unitsOnBoard);
    if (!check.valid) {
      showNotification(check.reason || `Invalid path for ${ability.name}.`);
      return;
    }

    const cost = getAbilityApCost(ability);
    if (activeTurnUnit.currentAp < cost) {
      showNotification(`Not enough AP to use ${ability.name} (Requires ${cost} AP, has ${activeTurnUnit.currentAp} AP).`);
      return;
    }

    // A path that ends on a friendly unit this one attaches to (e.g. Fairy Flutter onto an ally): it attaches there
    const pathEnd = targets[targets.length - 1];
    if (unitsOnBoard[pathEnd] && canAttachOnto(activeTurnUnit, unitsOnBoard[pathEnd])) {
      setActiveAbility(null);
      setMultiStageState(null);
      attachMoverOnto(casterHex, pathEnd, activeTurnUnit, ability.name);
      return;
    }

    // A path move that then strikes the unit in the last direction travelled (e.g. Lightning Joust): the move-then-strike
    // rules take it from here
    if (ability.effects?.some((e: any) => (e.type === 'damage' || e.type === 'knockback') && e.target === 'unitInLastDirectionMoved')) {
      setMultiStageState(null);
      startMoveThenStrike(ability, targets, 'direction', { anyUnit: true });
      return;
    }
    // ...or then strikes a surrounding unit of its choice, friend or foe (e.g. Rolling Reaper: "Then, deal 4 damage to a
    // surrounding unit")
    if (ability.effects?.some((e: any) => e.type === 'damage' && e.target === 'chosenUnitInMeleeRange')) {
      setMultiStageState(null);
      startMoveThenStrike(ability, targets, 'choose', { anyUnit: true });
      return;
    }

    // Ending on a unit it may move over: its passive's effects, then it lands on an empty tile around it, clicked on the
    // board
    if (unitsOnBoard[pathEnd] && overPassive && !landHex) {
      const landing = getSurroundingHexes(pathEnd).filter((h) => !unitsOnBoard[h] || h === casterHex);
      if (landing.length === 0) {
        showNotification(`${ability.name}: there's no empty tile around ${unitsOnBoard[pathEnd].card.name} to land on.`);
        return;
      }
      askCardChoice(
        {
          title: overPassive.name,
          message: `${activeTurnUnit.card.name} moves over ${unitsOnBoard[pathEnd].card.name}: choose the empty tile around it to land on.`,
          player: activePlayer,
          board: 'tile',
          options: landing.map((h) => ({ label: h, value: h, hex: h }))
        },
        (land) => resolveChargeFlightExecution(land)
      );
      return;
    }

    const finalHex = landHex && unitsOnBoard[pathEnd] ? landHex : targets[targets.length - 1];
    const intermediateTiles = targets.slice(0, -1);
    const damageAmount = spec.damage; // Configurable variable (default 8)
    // The passive's effects on each unit moved over (and the one ended on)
    const overHexes = targets.filter((h) => unitsOnBoard[h]);
    const overRes = overPassive && overHexes.length > 0 ? resolveMoveOverPassive(unitsOnBoard, activeTurnUnit, overHexes, overPassive) : null;
    const pathMover = overRes ? overRes.mover : activeTurnUnit;

    // Damage all units moved over
    const passThroughLogs: string[] = [];
    const damageEvents: DamageEvent[] = [];

    // (only enemies, when the move says so, e.g. Sky Slither; they may also leave their tile scorched, e.g. Twisting
    // Dragontrail: until your next turn)
    const scorchedOver: string[] = [];
    // A status for each enemy moved over (e.g. Haunting Dive's move tax), unless it ignores non-damage effects
    const statusedOver: string[] = [];
    for (const midHex of intermediateTiles) {
      const unitOnTile = unitsOnBoard[midHex];
      // Scorching the tile of a unit moved over doesn't need the move to deal damage (e.g. Blue Flare Dragontrail)
      if (unitOnTile && (spec.scorchAllMovedOver || (spec.scorchTilesMovedOver && unitOnTile.owner !== activePlayer))) {
        scorchedOver.push(midHex);
      }
      if (unitOnTile && spec.statusOnEnemiesMovedOver && unitOnTile.owner !== activePlayer) statusedOver.push(unitOnTile.instanceId);
      if (unitOnTile && damageAmount > 0 && (!spec.damageEnemiesOnly || unitOnTile.owner !== activePlayer)) {
        // Moved over, not targeted
        const res = applyAttackDamageToHex(midHex, damageAmount, ability, { targeted: false });
        passThroughLogs.push(
          `charged through ${unitOnTile.card.name} for ${damageAmount} damage${res.isDefeated ? ' (Defeated!)' : ''}`
        );
        damageEvents.push({
          hexId: midHex,
          damagedUnitOwner: unitOnTile.owner,
          damageAmount: res.damageDealt
        });
      }
    }

    if (scorchedOver.length > 0) {
      const scorchOpponent: PlayerId = activePlayer === 'player1' ? 'player2' : 'player1';
      setScorchedTiles((prev) => {
        const next = { ...prev };
        scorchedOver.forEach((h) => (next[h] = { expiresOnTurnEndFor: scorchOpponent, casterPlayer: activePlayer }));
        return next;
      });
      passThroughLogs.push(`scorched ${scorchedOver.join(', ')}`);
    }
    if (statusedOver.length > 0 && spec.statusOnEnemiesMovedOver) {
      const status = spec.statusOnEnemiesMovedOver;
      setUnitsOnBoard((prev) => {
        const next = { ...prev };
        Object.keys(next).forEach((h) => {
          const u = next[h];
          if (!statusedOver.includes(u.instanceId) || isImmuneToNonDamageEffects(u, true)) return;
          if (!(u.statuses || []).includes(status)) next[h] = { ...u, statuses: [...(u.statuses || []), status] };
        });
        return next;
      });
    }
    // Self armour with the move (e.g. Prowl: "Move exactly 2 tiles. Armour up to 2.")
    const pathArmour: any = ability.effects?.find((e: any) => e.type === 'armour' && e.target === 'self' && typeof e.upTo === 'number');

    // Move the active unit to finalHex
    const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
    const currentCounts = activeTurnUnit.usedTurnCounts || {};
    const newCounts = recordAbilityUse(currentCounts, ability);

    // Check scorch on destination
    const passives = getUnitPassives(activeTurnUnit);
    const isImmuneToScorch =
      isImmuneToScorchDamage(activeTurnUnit);
    const wasScorched = isTileScorched(finalHex, unitsOnBoard, scorchedTiles);

    let currentArmour = pathMover.armour;
    let currentDamageCounters = activeTurnUnit.damageCounters;
    let isDefeatedByScorch = false;

    if (!isImmuneToScorch && wasScorched) {
      const scorchDmg = reduceNonAttackDamage(activeTurnUnit, 4);
      if (currentArmour >= scorchDmg) {
        currentArmour -= scorchDmg;
      } else {
        currentDamageCounters += scorchDmg - currentArmour;
        currentArmour = 0;
      }
      isDefeatedByScorch = currentDamageCounters >= activeTurnUnit.card.hp;
    }

    if (overRes) sendToGraveyard(overRes.defeated);
    setUnitsOnBoard((prev) => {
      let next = { ...prev };
      delete next[casterHex];
      if (overRes) {
        overHexes.forEach((h) => {
          if (overRes.board[h]) next[h] = overRes.board[h];
          else delete next[h];
        });
        if (overRes.events.length > 0) next = applyDamageEventsAndPassives(overRes.events, next);
        if (overRes.defeated.length > 0) checkVictory(next);
      }

      if (isDefeatedByScorch) {
        if (activeTurnUnit.card.type !== 'token') {
          if (activeTurnUnit.owner === 'player1') setPlayer1Graveyard((g) => [...g, activeTurnUnit.card]);
          else setPlayer2Graveyard((g) => [...g, activeTurnUnit.card]);
        }
      } else {
        next[finalHex] = {
          ...pathMover,
          hexId: finalHex,
          currentAp: newAp,
          usedTurnCounts: newCounts,
          armour: pathArmour ? Math.max(currentArmour, pathArmour.upTo) : currentArmour,
          damageCounters: currentDamageCounters,
          movedThisTurn: true,
          movesThisTurn: (activeTurnUnit.movesThisTurn || 0) + 1,
          tilesMovedThisTurn: (activeTurnUnit.tilesMovedThisTurn || 0) + targets.length,
          ...(wasScorched && !isImmuneToScorch ? { tookDamageThisTurn: true } : {})
        };
      }
      return isDefeatedByScorch
        ? next
        : applyMoveTriggers(next, activeTurnUnit.instanceId, finalHex !== targets[targets.length - 1] ? [...targets, finalHex] : targets, casterHex);
    });

    playCardDrawSound();
    setActiveAbility(null);
    setMultiStageState(null);

    if (isDefeatedByScorch) {
      multiStepAttackRef.current = null;
      setActiveTurnUnitHex(null);
      setSelectedHex(null);
      showNotification(
        `${activeTurnUnit.card.name} used ${ability.name} to move to scorched tile ${finalHex}, took 4 damage, and was defeated!`
      );
      switchTurn(false);
      return;
    }

    setActiveTurnUnitHex(finalHex);
    setSelectedHex(finalHex);

    if (overRes && overRes.notes.length > 0) passThroughLogs.push(`${overPassive!.name}: ${overRes.notes.join('; ')}`);
    if (finalHex !== targets[targets.length - 1]) passThroughLogs.push(`landed on ${finalHex}`);
    const logSummary = passThroughLogs.length > 0 ? passThroughLogs.join(', ') : 'No units moved over';
    showNotification(
      `🏇 ${activeTurnUnit.card.name} executed ${ability.name}! Path: ${targets.join(' → ')} (${targets.length} tiles). ${logSummary}.`
    );

    // "Each time it moves a tile this way, deal 1 damage to all surrounding enemy units" (e.g. Predatory Glide): { type:
    // 'damage', area: 'enemyUnitsSurroundingEachTileMoved', amount }, once for every tile of the path it steps onto,
    // to each enemy around that tile (one moved over is on the tile, not around it, for that step)
    const stepEff: any = ability.effects?.find(
      (e: any) => e.type === 'damage' && e.area === 'enemyUnitsSurroundingEachTileMoved' && typeof e.amount === 'number'
    );
    if (stepEff && !isDefeatedByScorch) {
      const perHex: Record<string, number> = {};
      const steps = finalHex !== targets[targets.length - 1] ? [...targets, finalHex] : targets;
      steps.forEach((stepHex) => {
        getSurroundingHexes(stepHex).forEach((h) => {
          const u = unitsOnBoard[h];
          if (!u || h === casterHex || u.owner === activeTurnUnit.owner) return;
          perHex[h] = (perHex[h] || 0) + stepEff.amount;
        });
      });
      const requests = Object.entries(perHex).map(([hex, amount]) => ({ hex, amount, source: ability.name }));
      if (requests.length > 0) setUnitsOnBoard((prev) => resolvePassiveDamage(prev, requests));
    }
    // "...must leave this unit alone on its tile. Then, deal 4 damage to all surrounding enemy units" (e.g. Wrathful
    // Twister): the move's thenDamageEnemiesSurroundingSelf, to each enemy around where it ends up (this unit's damage:
    // it counts as having dealt damage to them this turn)
    const afterMoveDamage = (ability.effects?.find((e: any) => e.type === 'move') as any)?.thenDamageEnemiesSurroundingSelf;
    if (typeof afterMoveDamage === 'number' && afterMoveDamage > 0 && !isDefeatedByScorch) {
      const around: string[] = [];
      getSurroundingHexes(finalHex).forEach((h) => {
        const u = unitsOnBoard[h];
        if (!u || h === casterHex || u.instanceId === activeTurnUnit.instanceId || u.owner === activeTurnUnit.owner) return;
        const res = applyAttackDamageToHex(h, afterMoveDamage, ability, { targeted: false });
        around.push(`${u.card.name} ${res.damageDealt}${res.isDefeated ? ' (Defeated!)' : ''}`);
      });
      if (around.length > 0) showNotification(`🌪️ ${ability.name}: ${afterMoveDamage} damage to the enemies around ${finalHex}: ${around.join(', ')}.`);
    }

    // Once-per-attack rules if it hit anything (Steal Plate, Perfect Form)
    applyMultiStepAttackerHooks(activeTurnUnit, ability);

    // (a loot from the passive comes after the move, e.g. Pirate's Curse; the turn waits for it)
    if (overRes && overRes.loot > 0) {
      triggerLoot(activeTurnUnit.owner, overRes.loot, overPassive!.name, activeTurnUnit.card.name, { unitHex: finalHex, afterAp: newAp });
    } else if (newAp <= 0) {
      switchTurn(false);
    }
  };

  const handleFinishMultiStage = () => {
    if (multiStageState) {
      // Knockback path for a ranged optional knockback (e.g. Repulsion Spell): the path must end on the target
      const kbPath = (multiStageState.ability as any).knockbackPathFor as
        | { hexId: string; tiles: number; attackAbilityId: string }
        | undefined;
      if (kbPath) {
        const path = multiStageState.targets;
        const spec = getPathSpec(multiStageState.ability);
        const check = spec ? validatePath(multiStageState.casterHex, path, spec) : { valid: false, reason: 'Invalid path.' };
        if (!check.valid) {
          showNotification(check.reason || 'Invalid path.');
          return;
        }
        if (path[path.length - 1] !== kbPath.hexId) {
          showNotification('The path must end on the target.');
          return;
        }
        const originHex = path.length > 1 ? path[path.length - 2] : multiStageState.casterHex;
        attackKnockbackDecisionRef.current = {
          abilityId: kbPath.attackAbilityId,
          hexId: kbPath.hexId,
          apply: true,
          tiles: kbPath.tiles,
          originHex
        };
        setMultiStageState(null);
        setPendingAttackReplayHex(kbPath.hexId);
        return;
      }
      if (isChargeFlightAbility(multiStageState.ability)) {
        resolveChargeFlightExecution();
        return;
      }
      if (multiStageState.ability.id === 'lead_the_charge' && multiStageState.stage === 1) {
        resolveLeadTheChargeMove();
        return;
      }
      if (
        (multiStageState.ability.id === 'jab_and_backstep' || multiStageState.ability.id === 'deft_swipe') &&
        multiStageState.stage === 2
      ) {
        finishMultiStageAbility();
        showNotification(`${activeTurnUnit?.card.name || 'Unit'} chose to stay in place.`);
        return;
      }
      const pathSpecForFinish = getPathSpec(multiStageState.ability);
      // A move-then-strike that may move 0 tiles (e.g. Pouncing Ambush): finishing with no path strikes from here
      const strikesFromHere =
        multiStageState.targets.length === 0 &&
        multiStageState.ability.effects?.some((e: any) => e.type === 'damage' && e.target === 'chosenEnemyInMeleeRange');
      if (pathSpecForFinish && strikesFromHere) {
        const pathAbility = multiStageState.ability;
        setMultiStageState(null);
        startMoveThenStrike(pathAbility, [], 'choose');
        return;
      }
      if (pathSpecForFinish) {
        const check = validatePath(multiStageState.casterHex, multiStageState.targets, pathSpecForFinish);
        if (!check.valid) {
          showNotification(check.reason || 'Invalid path.');
          return;
        }
        const chosenPath = multiStageState.targets;
        const pathAbility = multiStageState.ability;
        setMultiStageState(null);
        // A straight-line move followed by a chosen melee strike (e.g. Pouncing Ambush)
        if (pathAbility.effects?.some((e: any) => e.type === 'damage' && e.target === 'chosenEnemyInMeleeRange')) {
          startMoveThenStrike(pathAbility, chosenPath, 'choose');
          return;
        }
        executeAreaAbility(pathAbility, chosenPath[chosenPath.length - 1], { path: chosenPath });
        return;
      }
    }
    if (multiStageState && getMultiTargetSpec(multiStageState.ability)) {
      resolveMultiTargetAttack();
      return;
    }
    finishMultiStageAbility();
    showNotification('Targeting completed.');
  };

  const handleCancelMultiStage = () => {
    // A reflected attack's free use (e.g. Reflective Beam after destroying an Illusory Wall): skipping it still uses the
    // ability and spends its AP
    if (multiStageState && multiStageState.metadata?.reflectFrom && getReflectEffect(multiStageState.ability)) {
      const name = multiStageState.ability.name;
      finishMultiStageAbility(multiStageState.casterHex);
      showNotification(`${name}: the free use is skipped; the ability is used.`);
      return;
    }
    // A chain that has already hit (e.g. Arc Lightning): stopping early still uses the ability and spends its AP
    if (
      multiStageState &&
      multiStageState.targets.length > 0 &&
      multiStageState.ability.effects?.some((e: any) => e.type === 'damage' && e.chain) &&
      activeTurnUnit
    ) {
      const hitIds = multiStageState.metadata?.chainHitIds || [];
      const casterId = activeTurnUnit.instanceId;
      const abilityKey = String(multiStageState.ability.baseAbilityId || multiStageState.ability.id);
      const name = multiStageState.ability.name;
      finishMultiStageAbility(multiStageState.casterHex);
      setUnitsOnBoard((prev) => {
        const h = Object.keys(prev).find((k) => prev[k].instanceId === casterId);
        if (!h) return prev;
        const used = prev[h].usedOnTargets || {};
        return { ...prev, [h]: { ...prev[h], usedOnTargets: { ...used, [abilityKey]: [...(used[abilityKey] || []), ...hitIds] } } };
      });
      showNotification(`${name}: the chain stops after ${hitIds.length} unit(s); the ability is used.`);
      return;
    }
    // A move-then-strike has already moved: cancelling skips the strike, but the ability is still used
    if (multiStageState?.metadata?.strikeCandidates) {
      finishMultiStageAbility(multiStageState.casterHex);
      showNotification(`${multiStageState.ability.name}: strike skipped.`);
      return;
    }
    // Lead the Charge after its charge: the unit has moved (and may have hit units on the way), so the ability is used
    if (multiStageState?.metadata?.chargeDone) {
      finishMultiStageAbility(multiStageState.casterHex);
      showNotification(`${multiStageState.ability.name}: attack skipped after the charge; the ability is used.`);
      return;
    }
    if (multiStageState?.ability.id === 'sidestepping_crush' && multiStageState.stage === 2) {
      finishMultiStageAbility(multiStageState.casterHex);
      showNotification('Sidestepping Crush: Finished after move and armour gain (attack skipped).');
      return;
    }
    attackKnockbackDecisionRef.current = null;
    setActiveAbility(null);
    setMultiStageState(null);
    showNotification('Targeting cancelled.');
  };

  // ---- Move-then-strike: this unit moves (along `path`), then strikes. mode 'direction': the enemy on the next tile in
  // the direction moved, if any (e.g. Leap Strike); 'choose': an enemy in melee range of where it lands (e.g. Pouncing
  // Ambush). The strike resolves through the multi-step attack rules once the move has rendered; the ability's AP is
  // spent when it finishes, whether or not anything was hit.
  const getStrikeDamage = (ability: CardAbility): number => {
    const eff: any = ability.effects?.find(
      (e: any) =>
        e.type === 'damage' &&
        (e.target === 'enemyInDirectionMoved' ||
          e.target === 'unitInDirectionMoved' ||
          e.target === 'chosenEnemyInMeleeRange' ||
          e.target === 'chosenUnitInMeleeRange' ||
          e.if === 'targetMoved')
    );
    return typeof eff?.amount === 'number' ? eff.amount : 0;
  };

  const startMoveThenStrike = (
    ability: CardAbility,
    path: string[],
    mode: 'direction' | 'choose',
    opts?: { strikeHex?: string; anyUnit?: boolean }
  ) => {
    // "Moves up to N tiles" may be 0 tiles (e.g. Pouncing Ambush strikes from where it stands; Silver Charge into an
    // adjacent enemy, given as strikeHex)
    if (!activeTurnUnit || !activeTurnUnitHex || (path.length === 0 && mode !== 'choose' && !opts?.strikeHex)) return;
    const from = activeTurnUnitHex;
    const dest = path.length > 0 ? path[path.length - 1] : from;
    const moveEff: any = ability.effects?.find((e: any) => e.type === 'move' && e.target === 'self');
    // Units in the way are only passed over when the move ignores them (e.g. Rift Leap)
    const passedOver = path.slice(0, -1).filter((h) => unitsOnBoard[h]);
    const canPass = () => Boolean(moveEff?.ignoreUnitsInWay);
    if (unitsOnBoard[dest] && dest !== from) {
      showNotification(`${ability.name}: the move must end on an empty tile.`);
      return;
    }
    if (passedOver.length > 0 && !canPass()) {
      showNotification(`${ability.name}: the move must be onto empty tiles, with no units in the way.`);
      return;
    }
    if (path.length > 0 && isUnitMovementDisabled(activeTurnUnit)) {
      showNotification(getMoveBlockedMessage(activeTurnUnit));
      return;
    }
    const lastFrom = path.length > 1 ? path[path.length - 2] : from;
    // (anyUnit: friendly units are struck too, e.g. Lightning Joust's "the unit in the last direction travelled")
    const isEnemyAt = (h: string | null) =>
      Boolean(
        h &&
          unitsOnBoard[h] &&
          (opts?.anyUnit || unitsOnBoard[h].owner !== activePlayer) &&
          !isUntargetableBy(unitsOnBoard[h], activePlayer)
      );
    const candidates =
      opts?.strikeHex
        ? [opts.strikeHex].filter((h) => isEnemyAt(h))
        : mode === 'direction'
        ? [getSameDirectionNextHex(lastFrom, dest)].filter((h): h is string => isEnemyAt(h))
        : getSurroundingHexes(dest).filter((h) => h !== from && isEnemyAt(h));
    const tilesMoved = path.length;
    // Armour that comes before the move (e.g. Skillful Joust: "Armour up to 2, then move ...")
    const preArmour: any =
      ability.effects && ability.effects.findIndex((e: any) => e.type === 'armour') < ability.effects.findIndex((e: any) => e.type === 'move')
        ? ability.effects.find((e: any) => e.type === 'armour' && e.target === 'self' && typeof e.upTo === 'number')
        : null;
    if (tilesMoved > 0 || preArmour) {
      const moverId = activeTurnUnit.instanceId;
      setUnitsOnBoard((prev) => {
        const u = prev[from];
        if (!u) return prev;
        let next = { ...prev };
        delete next[from];
        next[dest] = {
          ...u,
          hexId: dest,
          armour: preArmour ? Math.max(u.armour, preArmour.upTo) : u.armour,
          ...(tilesMoved > 0
            ? {
                movedThisTurn: true,
                movesThisTurn: (u.movesThisTurn || 0) + 1,
                tilesMovedThisTurn: (u.tilesMovedThisTurn || 0) + tilesMoved
              }
            : {})
        };
        return tilesMoved > 0 ? applyMoveTriggers(next, moverId, path, from) : next;
      });
    }
    setActiveTurnUnitHex(dest);
    setSelectedHex(dest);
    setMultiStageState({
      ability,
      casterHex: dest,
      stage: 2,
      targets: path,
      metadata: { strikeCandidates: candidates, autoStrike: mode === 'direction' }
    });
    if (mode === 'choose' && candidates.length > 0) {
      showNotification(
        `${ability.name}: ${tilesMoved > 0 ? `moved to ${dest}` : 'stayed in place'}. Click ${opts?.anyUnit ? 'a surrounding unit' : 'an enemy in melee range'} to strike.`
      );
    }
  };

  // Resolves a move-then-strike that needs no choice (nothing to hit, or the one unit in the direction moved)
  useEffect(() => {
    const m = multiStageState?.metadata;
    if (!multiStageState || !m?.strikeCandidates || activeTurnUnitHex !== multiStageState.casterHex) return;
    const ability = multiStageState.ability;
    // "Then, apply knockback 1 to a surrounding unit in the last direction moved (if there is one)" with no damage (e.g.
    // Springy Gum): it is pushed straight on, away from this unit, as any knockback
    const pushEff: any = ability.effects?.find((e: any) => e.type === 'knockback' && e.target === 'unitInLastDirectionMoved');
    const pushOnly = Boolean(pushEff) && !ability.effects?.some((e: any) => e.type === 'damage');
    if (m.strikeCandidates.length === 0) {
      finishMultiStageAbility(multiStageState.casterHex);
      showNotification(`${ability.name}: ${pushOnly ? 'no unit to knock back' : 'no enemy to strike'}.`);
      return;
    }
    if (m.autoStrike && pushOnly) {
      const pushed = unitsOnBoard[m.strikeCandidates[0]];
      const tiles = typeof pushEff.distance === 'number' ? pushEff.distance : 1;
      if (pushed) {
        const immune = isImmuneToKnockback(pushed) || (pushed.owner !== activePlayer && isImmuneToNonDamageEffects(pushed));
        if (immune) showNotification(`${ability.name}: ${pushed.card.name} can't be knocked back.`);
        else {
          knockBackUnit(pushed.instanceId, multiStageState.casterHex, tiles);
          showNotification(`${ability.name}: knockback ${tiles} to ${pushed.card.name}.`);
        }
      }
      finishMultiStageAbility(multiStageState.casterHex);
      return;
    }
    if (m.autoStrike) {
      // "For each tile moved this way, deals N damage" (e.g. Skillful Joust): one hit per tile moved
      // ...or "deal N damage per tile moved" (e.g. Lightning Joust): one hit of N per tile
      const strikeEff: any = ability.effects?.find(
        (e: any) =>
          e.type === 'damage' &&
          (e.target === 'enemyInDirectionMoved' || e.target === 'unitInDirectionMoved' || e.target === 'unitInLastDirectionMoved')
      );
      const tiles = multiStageState.targets.length;
      const perTile = typeof strikeEff?.hits?.perTileMoved === 'number' ? strikeEff.hits.perTileMoved * tiles : null;
      // (plus a flat amount, e.g. Rocket-Powered Thrust: "deals 4 damage to that unit plus another 3 damage for each tile moved
      // this way": { perTileMoved: 3, plus: 4 })
      const perTileAmount =
        typeof strikeEff?.amount?.perTileMoved === 'number'
          ? strikeEff.amount.perTileMoved * tiles + (typeof strikeEff.amount.plus === 'number' ? strikeEff.amount.plus : 0)
          : null;
      if (perTile === 0 || perTileAmount === 0) showNotification(`${ability.name}: it didn't move, so no damage is dealt.`);
      else
        applyAttackDamageToHex(
          m.strikeCandidates[0],
          perTileAmount ?? getStrikeDamage(ability),
          ability,
          perTile ? { hits: perTile } : undefined
        );
      finishMultiStageAbility(multiStageState.casterHex);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [multiStageState, activeTurnUnitHex]);

  // Tiles moved this turn from any move source (e.g. Lance Thrust's "for each tile this unit has moved"): a turn player's unit that
  // changed tile adds the distance, unless the move already counted its own path length (curved paths, e.g. Spitfire)
  const lastUnitTilesRef = useRef<Record<string, { hex: string; cardId: string; tiles: number }>>({});
  useEffect(() => {
    const prevSnap = lastUnitTilesRef.current;
    const added: Record<string, number> = {};
    const snap: Record<string, { hex: string; cardId: string; tiles: number }> = {};
    Object.entries(unitsOnBoard).forEach(([hex, u]) => {
      const p = prevSnap[u.instanceId];
      const tiles = u.tilesMovedThisTurn || 0;
      if (p && p.hex !== hex && p.cardId === u.card.id && u.owner === activePlayer && tiles === p.tiles) {
        added[u.instanceId] = getHexDistance(p.hex, hex);
      }
      snap[u.instanceId] = { hex, cardId: u.card.id, tiles: tiles + (added[u.instanceId] || 0) };
    });
    lastUnitTilesRef.current = snap;
    if (Object.keys(added).length === 0) return;
    setUnitsOnBoard((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((h) => {
        const extra = added[next[h].instanceId];
        if (extra) next[h] = { ...next[h], tilesMovedThisTurn: (next[h].tilesMovedThisTurn || 0) + extra };
      });
      return next;
    });
  }, [unitsOnBoard, activePlayer]);

  // Answer to "the second hit may target a different unit" (e.g. Cloven Crash)
  const handleSplitHitChoice = (value: string) => {
    const prompt = splitHitPrompt;
    setSplitHitPrompt(null);
    if (!prompt || !activeAbility || !activeTurnUnitHex) return;
    if (value === 'same') {
      // Both hits on the first target: a normal attack
      splitHitDecisionRef.current = { abilityId: activeAbility.id, hexId: prompt.hexId };
      setPendingAttackReplayHex(prompt.hexId);
      return;
    }
    setMultiStageState({
      ability: activeAbility,
      casterHex: activeTurnUnitHex,
      stage: 2,
      targets: [prompt.hexId],
      metadata: { splitHitCandidates: prompt.candidates }
    });
    showNotification(`${activeAbility.name}: the first hit targets ${prompt.targetName}. Click the unit the second hit targets.`);
  };

  // Multi-Stage Ability Step Handler
  const handleMultiStageStep = (hexId: string) => {
    if (!multiStageState || !activeTurnUnitHex || !activeTurnUnit) return;
    const { ability, stage, targets, metadata } = multiStageState;
    commitAbilityRun();

    // Move-then-strike (e.g. Pouncing Ambush): strike the chosen enemy in melee range, then finish
    if (metadata?.strikeCandidates) {
      if (metadata.autoStrike) return;
      if (!metadata.strikeCandidates.includes(hexId)) {
        showNotification(`${ability.name}: click a highlighted enemy in melee range.`);
        return;
      }
      applyAttackDamageToHex(hexId, getStrikeDamage(ability), ability);
      // "...and apply knockback N to that unit" (e.g. Rolling Reaper): pushed straight away from this unit, if it survived
      // the hit, as any knockback (e.g. Gust of Wind)
      const strikeKnockback: any = ability.effects?.find((e: any) => e.type === 'knockback' && e.target === 'hitUnit');
      const struck = unitsOnBoard[hexId];
      if (strikeKnockback && struck) {
        const casterHex = multiStageState.casterHex;
        const tiles = typeof strikeKnockback.distance === 'number' ? strikeKnockback.distance : 1;
        const immune = isImmuneToKnockback(struck) || (struck.owner !== activePlayer && isImmuneToNonDamageEffects(struck));
        if (immune) showNotification(`${ability.name}: ${struck.card.name} can't be knocked back.`);
        else
          setUnitsOnBoard((prev) => {
            const at = Object.keys(prev).find((h) => prev[h].instanceId === struck.instanceId);
            const caster = prev[casterHex];
            if (!at || !caster) return prev;
            const dest = getKnockbackDestination(casterHex, at, tiles, prev);
            if (dest.tilesMoved <= 0 || dest.finalHex === at) return prev;
            const next = { ...prev };
            const u = next[at];
            delete next[at];
            next[dest.finalHex] = { ...u, hexId: dest.finalHex };
            return applyKnockbackRiders(next, caster, struck.instanceId);
          });
      }
      // "...and N damage to all other enemy units surrounding this unit" (e.g. Pouncing Arc)
      const othersEff: any = ability.effects?.find(
        (e: any) => e.type === 'damage' && e.area === 'otherEnemyUnitsSurroundingSelf' && typeof e.amount === 'number'
      );
      if (othersEff) {
        getSurroundingHexes(multiStageState.casterHex)
          .filter((h) => h !== hexId && unitsOnBoard[h] && unitsOnBoard[h].owner !== activePlayer)
          .forEach((h) => applyAttackDamageToHex(h, othersEff.amount, ability, { targeted: false }));
      }
      finishMultiStageAbility(multiStageState.casterHex);
      return;
    }

    // A reflected attack (e.g. Reflective Beam): it hits the clicked unit; a free use (from a destroyed Illusory Wall's
    // tile, as though this unit were there: it does not move) hits again for 2. Destroying an Illusory Wall, yours or an
    // enemy's, uses it again for free from that wall's tile. The AP is spent once, when it ends.
    const reflectEff: any = getReflectEffect(ability);
    if (reflectEff) {
      const casterHex = multiStageState.casterHex;
      const from = metadata?.reflectFrom || casterHex;
      const tgt = unitsOnBoard[hexId];
      if (!tgt || !getReflectTargets(ability, from, casterHex, unitsOnBoard, activePlayer).includes(hexId)) {
        showNotification(`${ability.name}: click a highlighted enemy unit or Illusory Wall.`);
        return;
      }
      const free = Boolean(metadata?.reflectFrom);
      const base = typeof reflectEff.amount === 'number' ? reflectEff.amount : 0;
      const first = applyAttackDamageToHex(hexId, base, ability);
      let destroyed = first.isDefeated;
      const extra = free && typeof reflectEff.reflect.freeUseExtraHit === 'number' ? reflectEff.reflect.freeUseExtraHit : 0;
      if (extra > 0 && !destroyed) {
        const second = applyAttackDamageToHex(hexId, extra, ability, {
          targeted: false,
          targetUnitOverride: { ...tgt, armour: first.newArmour, damageCounters: first.newDamageCounters }
        });
        destroyed = second.isDefeated;
      }
      if (destroyed && tgt.card.id === reflectEff.reflect.onDestroying) {
        const boardAfter = { ...unitsOnBoard };
        delete boardAfter[hexId];
        if (getReflectTargets(ability, hexId, casterHex, boardAfter, activePlayer).length > 0) {
          setMultiStageState({ ...multiStageState, targets: [...targets, hexId], metadata: { ...(metadata || {}), reflectFrom: hexId } });
          showNotification(
            `${ability.name}: destroyed ${tgt.card.name}! Use it again for free from ${hexId}: click a target in range (it hits again for ${reflectEff.reflect.freeUseExtraHit ?? 0}).`
          );
          return;
        }
        showNotification(`${ability.name}: destroyed ${tgt.card.name}, but there is nothing in range of ${hexId} to use it on again.`);
      }
      finishMultiStageAbility(casterHex);
      return;
    }

    // A chain (e.g. Arc Lightning): hit the clicked unit, then choose another enemy surrounding it for 1 damage less,
    // until it would deal no damage or there's no new unit to choose; each unit only once per turn
    const chainEff: any = ability.effects?.find((e: any) => e.type === 'damage' && e.chain);
    if (chainEff) {
      const valid = getMultiStageTargetInfo(multiStageState, unitsOnBoard, activePlayer).validHexes;
      const hitUnitHere = unitsOnBoard[hexId];
      if (!valid.includes(hexId) || !hitUnitHere) {
        showNotification(`${ability.name}: click a highlighted enemy unit.`);
        return;
      }
      const base = typeof chainEff.amount === 'number' ? chainEff.amount : 0;
      const step = typeof chainEff.chain.decreaseBy === 'number' ? chainEff.chain.decreaseBy : 1;
      const amount = base - targets.length * step;
      applyAttackDamageToHex(hexId, amount, ability, { targeted: targets.length === 0 });
      const abilityKey = String(ability.baseAbilityId || ability.id);
      const hitBefore = activeTurnUnit.usedOnTargets?.[abilityKey] || [];
      const hitIds = [...(metadata?.chainHitIds || []), hitUnitHere.instanceId];
      const nextAmount = amount - step;
      const candidates =
        nextAmount > 0
          ? getSurroundingHexes(hexId).filter((h) => {
              const u = unitsOnBoard[h];
              return (
                u &&
                u.owner !== activePlayer &&
                !hitIds.includes(u.instanceId) &&
                !(chainEff.chain.eachUnitOncePerTurn && hitBefore.includes(u.instanceId))
              );
            })
          : [];
      if (candidates.length === 0) {
        const casterId = activeTurnUnit.instanceId;
        finishMultiStageAbility(multiStageState.casterHex);
        setUnitsOnBoard((prev) => {
          const h = Object.keys(prev).find((k) => prev[k].instanceId === casterId);
          if (!h) return prev;
          const used = prev[h].usedOnTargets || {};
          return { ...prev, [h]: { ...prev[h], usedOnTargets: { ...used, [abilityKey]: [...(used[abilityKey] || []), ...hitIds] } } };
        });
        showNotification(`${ability.name}: hit ${hitIds.length} unit(s); the chain ends (${nextAmount <= 0 ? 'no damage left' : 'no new unit to choose'}).`);
        return;
      }
      setMultiStageState({
        ...multiStageState,
        targets: [...targets, hexId],
        metadata: { ...(metadata || {}), chainCandidates: candidates, chainHitIds: hitIds }
      });
      showNotification(`${ability.name}: dealt ${amount} to ${hitUnitHere.card.name}. Choose another enemy surrounding it (${nextAmount} damage).`);
      return;
    }

    // Charge line (e.g. Silver Charge): the tile to stop on, or an enemy further along the line to charge
    const chargeLine = getChargeLineMove(ability);
    if (chargeLine && targets.length === 0) {
      const choice = getChargeLineChoices(multiStageState.casterHex, chargeLine.maxTiles, unitsOnBoard, activePlayer, chargeLine.anyUnit).get(hexId);
      if (!choice) {
        showNotification(`${ability.name}: click a highlighted tile or ${chargeLine.anyUnit ? 'unit' : 'enemy'} in a straight line.`);
        return;
      }
      setMultiStageState(null);
      startMoveThenStrike(ability, choice.path, 'direction', {
        ...(choice.strike ? { strikeHex: hexId } : {}),
        anyUnit: chargeLine.anyUnit
      });
      return;
    }

    // A friendly basic unit's free attack (e.g. Roar of the Pride): the unit, its attack (asked if it has several), then
    // the target
    const allySpec = getGrantedAllyAttack(ability);
    if (allySpec) {
      if (!metadata?.allyHex || !metadata.allyAbilityId) {
        const ally = unitsOnBoard[hexId];
        const choices = ally ? getAllyAttackChoices(ally, allySpec) : [];
        if (!ally || choices.length === 0) {
          showNotification(`${ability.name}: click a highlighted friendly basic unit.`);
          return;
        }
        const pick = (abilityId: string) =>
          setMultiStageState((st) => (st ? { ...st, stage: 2, metadata: { ...(st.metadata || {}), allyHex: hexId, allyAbilityId: abilityId } } : st));
        if (choices.length === 1) pick(choices[0].id);
        else {
          askCardChoice(
            {
              title: ability.name,
              message: `Which attack does ${ally.card.name} use?`,
              options: choices.map((a) => ({ label: a.name, value: a.id }))
            },
            pick
          );
        }
        return;
      }
      resolveAllyAttack(metadata.allyHex, metadata.allyAbilityId, hexId);
      finishMultiStageAbility();
      return;
    }

    // Burst from Underneath: push the target onto the chosen tile, take its old tile, then strike it
    if (metadata?.pushChoices && metadata.pushTargetHex) {
      if (!metadata.pushChoices.includes(hexId)) {
        showNotification(`${ability.name}: click a highlighted empty tile around the target.`);
        return;
      }
      const targetHex = metadata.pushTargetHex;
      const target = unitsOnBoard[targetHex];
      const casterFrom = activeTurnUnitHex;
      if (!target) {
        finishMultiStageAbility();
        return;
      }
      // "Deals N damage. Apply knockback 1 to the target in a chosen direction" (e.g. Overpowering Gust): the hit, then
      // the push onto the chosen tile if it survived
      if (!ability.effects?.some((e: any) => e.type === 'place')) {
        const dmgEff: any = ability.effects?.find((e: any) => e.type === 'damage');
        const res = applyAttackDamageToHex(targetHex, typeof dmgEff?.amount === 'number' ? dmgEff.amount : 0, ability);
        if (!res.isDefeated) {
          const pusher = activeTurnUnit;
          setUnitsOnBoard((prev) => {
            const t = prev[targetHex];
            if (!t || t.instanceId !== target.instanceId || prev[hexId]) return prev;
            const next = { ...prev };
            delete next[targetHex];
            next[hexId] = { ...t, hexId };
            return applyKnockbackRiders(next, pusher, t.instanceId);
          });
          showNotification(`${ability.name}: dealt ${res.damageDealt} damage and pushed ${target.card.name} to ${hexId}.`);
        }
        finishMultiStageAbility();
        return;
      }
      setUnitsOnBoard((prev) => {
        const t = prev[targetHex];
        const c = prev[casterFrom];
        if (!t || !c) return prev;
        const next = { ...prev };
        delete next[casterFrom];
        next[hexId] = { ...t, hexId };
        next[targetHex] = { ...c, hexId: targetHex };
        return next;
      });
      setActiveTurnUnitHex(targetHex);
      setSelectedHex(targetHex);
      setMultiStageState({
        ...multiStageState,
        casterHex: targetHex,
        stage: 3,
        metadata: { strikeCandidates: [hexId], autoStrike: true }
      });
      showNotification(`${ability.name}: pushed ${target.card.name} to ${hexId} and burst up from ${targetHex}!`);
      return;
    }
    // Burst from Underneath, first click: the target (an enemy in range). If it can't be pushed, nothing happens.
    if (ability.effects?.some((e: any) => e.type === 'knockback' && e.direction === 'chosen')) {
      const target = unitsOnBoard[hexId];
      if (!target || target.owner === activePlayer) {
        showNotification(`${ability.name}: click an enemy unit in range.`);
        return;
      }
      const choices = isImmuneToKnockback(target) ? [] : getSurroundingHexes(hexId).filter((h) => !unitsOnBoard[h]);
      if (choices.length === 0) {
        // A hit that pushes after it still lands (e.g. Overpowering Gust); a push that comes first does nothing
        const dmgEff: any = ability.effects?.find((e: any) => e.type === 'damage' && !e.if);
        if (dmgEff && !ability.effects?.some((e: any) => e.type === 'place')) {
          applyAttackDamageToHex(hexId, typeof dmgEff.amount === 'number' ? dmgEff.amount : 0, ability);
          finishMultiStageAbility();
          showNotification(`${ability.name}: ${target.card.name} can't be pushed.`);
          return;
        }
        finishMultiStageAbility();
        showNotification(`${ability.name}: ${target.card.name} can't be pushed, so nothing happens.`);
        return;
      }
      setMultiStageState({ ...multiStageState, stage: 2, targets: [hexId], metadata: { pushTargetHex: hexId, pushChoices: choices } });
      return;
    }

    // Split hits (e.g. Cloven Crash): one hit on the first target, one on this different unit, each through the
    // main attack rules, then the attack finishes like any multi-step attack
    if (metadata?.splitHitCandidates) {
      if (!metadata.splitHitCandidates.includes(hexId)) {
        showNotification(`${ability.name}: click a highlighted unit for the second hit.`);
        return;
      }
      const dmgEff: any = ability.effects?.find((e: any) => e.type === 'damage');
      const perHit = typeof dmgEff?.amount === 'number' ? dmgEff.amount : 0;
      applyAttackDamageToHex(targets[0], perHit, ability);
      applyAttackDamageToHex(hexId, perHit, ability);
      finishMultiStageAbility();
      return;
    }

    // Charge / Flight path mode: sequential path selection with turn and legality checking
    if (isChargeFlightAbility(ability)) {
      const spec = getChargeFlightSpec(ability, unitsOnBoard[multiStageState.casterHex]);
      // (a path is carried out with its Confirm button only: clicking its last tile again takes that tile back)
      const res = extendChargeFlightPath(multiStageState.casterHex, targets, hexId, spec, unitsOnBoard);
      if (res.error) {
        showNotification(res.error);
        return;
      }

      setMultiStageState({
        ...multiStageState,
        stage: res.newPath.length + 1,
        targets: res.newPath
      });
      return;
    }

    // Path abilities: each click builds the path
    const pathSpecForStep = getPathSpec(ability);
    if (pathSpecForStep) {
      const newPath = extendPath(multiStageState.casterHex, multiStageState.targets, hexId, pathSpecForStep);
      const nextState: MultiStageState = { ...multiStageState, stage: newPath.length + 1, targets: newPath };
      setMultiStageState(nextState);
      const nextInfo = getMultiStageTargetInfo(nextState, unitsOnBoard, activePlayer);
      showNotification(nextInfo.promptMessage);
      return;
    }
    const abilityId = ability.id || '';
    const cost = getAbilityApCost(ability);

    // Abilities whose only effect on the clicked unit is non-damage (swaps, placements, armour gifts) can't pick another
    // unit, friendly or enemy, that is immune to non-damage effects (Machine Heart)
    // (e.g. Tactical Swap, Nexus Displacement, Spirit Away, Realm Warp, Buddy Tag, Rally Stance: no damage effect at all)
    const onlyNonDamageOnClicked = !((ability.effects || []) as any[]).some((e: any) => e.type === 'damage');
    const clickedUnit = unitsOnBoard[hexId];
    if (
      onlyNonDamageOnClicked &&
      clickedUnit &&
      clickedUnit.instanceId !== activeTurnUnit.instanceId &&
      isImmuneToNonDamageEffects(clickedUnit)
    ) {
      showNotification(`${clickedUnit.card.name} is immune to non-damage effects right now, so ${ability.name} can't affect it.`);
      return;
    }

    // 0. Rally Stance special resolution: resolve immediately upon clicking an adjacent ally
    if (abilityKind(ability).armourGift) {
      const friendUnit = unitsOnBoard[hexId];
      if (!friendUnit || friendUnit.owner !== activePlayer) return;
      const selfUp = getArmourUpTo(ability, 'self');
      const friendUp = getArmourUpTo(ability, 'friend');
      const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
      const currentCounts = activeTurnUnit.usedTurnCounts || {};
      const nextCounts = recordAbilityUse(currentCounts, ability);

      setUnitsOnBoard((prev) => {
        const next = { ...prev };
        if (next[activeTurnUnitHex]) {
          next[activeTurnUnitHex] = {
            ...next[activeTurnUnitHex],
            armour: Math.max(next[activeTurnUnitHex].armour, selfUp),
            currentAp: newAp,
            usedTurnCounts: nextCounts
          };
        }
        if (next[hexId]) {
          next[hexId] = {
            ...next[hexId],
            armour: Math.max(next[hexId].armour, friendUp)
          };
        }
        return next;
      });

      playCardDrawSound();
      setActiveAbility(null);
      setMultiStageState(null);
      showNotification(
        `${activeTurnUnit.card.name} used ${ability.name}! (Armoured up to ${selfUp}, and ${friendUnit.card.name} armoured up to ${friendUp}! ${cost} AP spent, ${newAp} AP remaining).`
      );
      if (!afterArmourAbilityUsed(activeTurnUnit, ability, newAp) && cost > 0 && newAp <= 0) {
        switchTurn(false);
      }
      return;
    }

    // Generic multi-target abilities: only collect targets here; damage resolves on Confirm
    const multiSpec = getMultiTargetSpec(ability);
    if (multiSpec) {
      if (targets.includes(hexId)) {
        setMultiStageState({ ...multiStageState, targets: targets.filter((h) => h !== hexId) });
        return;
      }
      if (multiSpec.max !== null && targets.length >= multiSpec.max) {
        showNotification(`${ability.name} can only target up to ${multiSpec.max} units. Deselect one or confirm.`);
        return;
      }
      setMultiStageState({ ...multiStageState, targets: [...targets, hexId] });
      return;
    }

    // 1. Realm Warp (Fateweaver Sage)
    if (abilityId === 'realm_warp') {
      if (stage === 1) {
        setMultiStageState({
          ...multiStageState,
          stage: 2,
          targets: [hexId]
        });
        showNotification(`Realm Warp (Stage 1/2): Selected destination tile ${hexId}. Now click a surrounding unit to place onto ${hexId}.`);
        return;
      }
      if (stage === 2) {
        const destHex = targets[0];
        const unitToWarp = unitsOnBoard[hexId];
        if (!unitToWarp) return;
        const isFriendly = unitToWarp.owner === activePlayer;
        const newArmour = isFriendly ? Math.max(unitToWarp.armour, getAbilityArmour(ability, 'placedUnit').upTo) : unitToWarp.armour;
        const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
        const nextCounts = recordAbilityUse(activeTurnUnit.usedTurnCounts || {}, ability);
        const isWarpingSelf = hexId === activeTurnUnitHex;
        const casterHex = activeTurnUnitHex;

        setUnitsOnBoard((prev) => {
          const next = { ...prev };
          delete next[hexId];
          if (isWarpingSelf) {
            next[destHex] = {
              ...unitToWarp,
              hexId: destHex,
              armour: newArmour,
              currentAp: newAp,
              usedTurnCounts: nextCounts
            };
          } else {
            next[destHex] = {
              ...unitToWarp,
              hexId: destHex,
              armour: newArmour
            };
            if (next[casterHex]) {
              next[casterHex] = {
                ...next[casterHex],
                currentAp: newAp,
                usedTurnCounts: nextCounts
              };
            }
          }
          return next;
        });

        if (isWarpingSelf) {
          setActiveTurnUnitHex(destHex);
          setSelectedHex(destHex);
        }

        playCardDrawSound();
        showNotification(
          `Fateweaver Sage used Realm Warp! Placed ${unitToWarp.card.name} onto ${destHex}${
            isFriendly ? ` and granted armour up to ${getAbilityArmour(ability, 'placedUnit').upTo}!` : '!'
          } (${cost} AP spent, ${newAp} AP remaining).`
        );
        setActiveAbility(null);
        setMultiStageState(null);
        if (cost > 0 && newAp <= 0) switchTurn(false);
        return;
      }
    }

    // 1.5. Swooping Pounce (Corrosive Wyvern) & Vaulting Strike (Skirmish Captain)
    // Stage 1: Choose target unit in range
    // Stage 2: Choose empty tile surrounding target; caster placed on tile. If target is enemy, deals damage (10 for Swooping Pounce, 6 for Vaulting Strike)!
    // Vaulting Strike: the attack, then you may place this unit on an empty tile surrounding the target
    if (abilityId === 'vaulting_strike') {
      if (stage === 1) {
        const targetUnit = unitsOnBoard[hexId];
        if (!targetUnit) return;
        const amount = getAbilityDamage(ability);
        const res = applyAttackDamageToHex(hexId, amount, ability);
        const vaultTiles = getSurroundingHexes(hexId).filter((h) => !unitsOnBoard[h]);
        const dealtNote = `Vaulting Strike dealt ${res.damageDealt} damage to ${targetUnit.card.name}${res.isDefeated ? ' (defeated!)' : ''}.`;
        if (vaultTiles.length === 0) {
          showNotification(`${dealtNote} No empty tile surrounding the target to land on.`);
          finishMultiStageAbility();
          return;
        }
        setMultiStageState({ ...multiStageState, stage: 2, targets: [hexId], metadata: { vaultTiles } });
        showNotification(`${dealtNote} You may click an empty tile surrounding the target to land there, or click 'Stay Here'.`);
        return;
      }
      if (stage === 2) {
        setUnitsOnBoard((prev) => {
          const next = { ...prev };
          const cur = next[activeTurnUnitHex] || activeTurnUnit;
          delete next[activeTurnUnitHex];
          next[hexId] = { ...cur, hexId };
          return next;
        });
        setActiveTurnUnitHex(hexId);
        setSelectedHex(hexId);
        showNotification(`${activeTurnUnit.card.name} vaulted to ${hexId}.`);
        finishMultiStageAbility(hexId);
        return;
      }
    }

    if (abilityId === 'swooping_pounce') {
      const dmgAmount = getAbilityDamage(ability);
      const verb = 'pounce';
      const pastVerb = 'swooped';
      const emoji = '🦅';

      if (stage === 1) {
        const targetUnit = unitsOnBoard[hexId];
        if (!targetUnit) return;
        const surrEmpty = getSurroundingHexes(hexId).filter((h) => !unitsOnBoard[h] || h === activeTurnUnitHex);
        if (surrEmpty.length === 0) {
          showNotification(`No empty surrounding tiles around ${targetUnit.card.name} to ${verb} onto!`);
          return;
        }
        setMultiStageState({
          ...multiStageState,
          stage: 2,
          targets: [hexId],
          metadata: { targetUnitHex: hexId }
        });
        showNotification(
          `${ability.name} (Stage 2/2): Selected ${targetUnit.card.name}. Now click an empty tile surrounding ${targetUnit.card.name} to place ${activeTurnUnit.card.name}.`
        );
        return;
      }
      if (stage === 2) {
        const targetHex = targets[0];
        const targetUnit = unitsOnBoard[targetHex];
        const destHex = hexId;
        const fromHex = activeTurnUnitHex;

        // Move active turn unit to destHex
        const passives = getUnitPassives(activeTurnUnit);
        const wasScorched = isTileScorched(destHex, unitsOnBoard, scorchedTiles);
        const isImmuneToScorch = isImmuneToScorchDamage(activeTurnUnit);

        let scorchDmg = (!isImmuneToScorch && wasScorched && destHex !== fromHex) ? 4 : 0;
        let finalArmour = activeTurnUnit.armour;
        let finalDamageCounters = activeTurnUnit.damageCounters;

        if (scorchDmg > 0) {
          if (finalArmour >= scorchDmg) {
            finalArmour -= scorchDmg;
          } else {
            finalDamageCounters += (scorchDmg - finalArmour);
            finalArmour = 0;
          }
        }
        const isCasterDefeated = scorchDmg > 0 && finalDamageCounters >= activeTurnUnit.card.hp;

        setUnitsOnBoard((prev) => {
          const next = { ...prev };
          if (destHex !== fromHex) {
            delete next[fromHex];
          }
          if (isCasterDefeated) {
            if (activeTurnUnit.card.type !== 'token') {
              if (activeTurnUnit.owner === 'player1') setPlayer1Graveyard((g) => [...g, activeTurnUnit.card]);
              else setPlayer2Graveyard((g) => [...g, activeTurnUnit.card]);
            }
          } else {
            const moveDir = getHexMovementDirection(fromHex, destHex);
            const nextMovedDirections =
              moveDir !== null
                ? [...(activeTurnUnit.movedDirectionsThisTurn || []), moveDir]
                : activeTurnUnit.movedDirectionsThisTurn || [];
            next[destHex] = {
              ...activeTurnUnit,
              hexId: destHex,
              armour: finalArmour,
              damageCounters: finalDamageCounters,
              movedThisTurn: true,
              movedDirectionsThisTurn: nextMovedDirections,
              movesThisTurn: (activeTurnUnit.movesThisTurn || 0) + 1
            };
          }
          return next;
        });

        if (isCasterDefeated) {
          setActiveTurnUnitHex(null);
          setSelectedHex(null);
          finishMultiStageAbility();
          showNotification(`${activeTurnUnit.card.name} landed on a scorched tile, took 4 damage, and was defeated!`);
          switchTurn(false);
          return;
        }

        if (destHex !== fromHex) scorchTileLeftByMove(activeTurnUnit, fromHex, (activeTurnUnit.movesThisTurn || 0) + 1);
        setActiveTurnUnitHex(destHex);
        setSelectedHex(destHex);

        // Then, if the target is an enemy, deals 10 damage
        let damageMsg = '';
        if (targetUnit && targetUnit.owner !== activePlayer) {
          const res = applyAttackDamageToHex(targetHex, dmgAmount, ability);
          damageMsg = ` and dealt ${res.damageDealt} damage to ${targetUnit.card.name}${res.isDefeated ? ' (Defeated!)' : ''}`;
        }

        finishMultiStageAbility(destHex);
        showNotification(
          `${emoji} ${activeTurnUnit.card.name} ${pastVerb} onto ${destHex} surrounding ${targetUnit?.card.name || 'target'}${damageMsg}! (${cost} AP spent).`
        );
        return;
      }
    }

    // 1.6. Sidestepping Crush (Carapace Crusher)
    // Stage 1: Move 1 tile in an unused direction, gain 2 armour.
    // If surrounding enemies exist, advance to Stage 2 to deal 8 damage. Otherwise, finish.
    if (abilityId === 'sidestepping_crush') {
      if (stage === 1) {
        const destHex = hexId;
        const fromHex = activeTurnUnitHex;
        const moveDir = getHexMovementDirection(fromHex, destHex);

        const passives = getUnitPassives(activeTurnUnit);
        const wasScorched = isTileScorched(destHex, unitsOnBoard, scorchedTiles);
        const isImmuneToScorch =
          isImmuneToScorchDamage(activeTurnUnit);

        let scorchDmg = !isImmuneToScorch && wasScorched && destHex !== fromHex ? 4 : 0;
        let finalArmour = activeTurnUnit.armour;
        let finalDamageCounters = activeTurnUnit.damageCounters;

        if (scorchDmg > 0) {
          if (finalArmour >= scorchDmg) {
            finalArmour -= scorchDmg;
          } else {
            finalDamageCounters += scorchDmg - finalArmour;
            finalArmour = 0;
          }
        }
        const isCasterDefeated = scorchDmg > 0 && finalDamageCounters >= activeTurnUnit.card.hp;

        // Gain 2 armour
        if (!isCasterDefeated) {
          finalArmour += getAbilityArmour(ability, 'self').amount;
        }

        const nextMovedDirections =
          moveDir !== null
            ? [...(activeTurnUnit.movedDirectionsThisTurn || []), moveDir]
            : activeTurnUnit.movedDirectionsThisTurn || [];

        const updatedCaster: BattlefieldUnit = {
          ...activeTurnUnit,
          hexId: destHex,
          armour: finalArmour,
          damageCounters: finalDamageCounters,
          movedThisTurn: true,
          movedDirectionsThisTurn: nextMovedDirections,
          movesThisTurn: (activeTurnUnit.movesThisTurn || 0) + 1
        };

        setUnitsOnBoard((prev) => {
          const next = { ...prev };
          if (destHex !== fromHex) {
            delete next[fromHex];
          }
          if (isCasterDefeated) {
            if (activeTurnUnit.card.type !== 'token') {
              if (activeTurnUnit.owner === 'player1') setPlayer1Graveyard((g) => [...g, activeTurnUnit.card]);
              else setPlayer2Graveyard((g) => [...g, activeTurnUnit.card]);
            }
          } else {
            next[destHex] = updatedCaster;
          }
          return next;
        });

        if (isCasterDefeated) {
          setActiveTurnUnitHex(null);
          setSelectedHex(null);
          finishMultiStageAbility();
          showNotification(`${activeTurnUnit.card.name} landed on a scorched tile, took 4 damage, and was defeated!`);
          switchTurn(false);
          return;
        }

        if (destHex !== fromHex) scorchTileLeftByMove(activeTurnUnit, fromHex, updatedCaster.movesThisTurn!);
        setActiveTurnUnitHex(destHex);
        setSelectedHex(destHex);

        // Check if any surrounding enemies exist from destHex
        const surrHexes = getSurroundingHexes(destHex);
        const surrEnemies = surrHexes.filter((h) => {
          const u = unitsOnBoard[h];
          return u && (u.owner !== activePlayer || (hasFeedingFrenzy(updatedCaster) && h !== destHex));
        });

        if (surrEnemies.length > 0) {
          setMultiStageState({
            ...multiStageState,
            casterHex: destHex,
            stage: 2,
            targets: [destHex]
          });
          showNotification(
            `🦀 Sidestepping Crush (Stage 2/2): Moved to ${destHex} and gained ${getAbilityArmour(ability, 'self').amount} armour (now 🛡️${finalArmour}). Now click a surrounding enemy unit to deal ${getAbilityDamage(ability)} damage!`
          );
          return;
        } else {
          // No surrounding enemies, finish ability
          finishMultiStageAbility(destHex);
          showNotification(
            `🦀 ${activeTurnUnit.card.name} used Sidestepping Crush: Moved to ${destHex} and gained ${getAbilityArmour(ability, 'self').amount} armour (now 🛡️${finalArmour}), but no enemies are surrounding to crush. (${cost} AP spent).`
          );
          return;
        }
      }

      if (stage === 2) {
        const targetHex = hexId;
        const targetUnit = unitsOnBoard[targetHex];
        if (!targetUnit) return;

        const res = applyAttackDamageToHex(targetHex, getAbilityDamage(ability), ability);
        finishMultiStageAbility(multiStageState.casterHex);
        showNotification(
          `🦀 ${activeTurnUnit.card.name} crushed ${targetUnit.card.name} for ${res.damageDealt} damage${res.isDefeated ? ' (Defeated!)' : ''}! (${cost} AP spent).`
        );
        return;
      }
    }

    // 2. Tactical Swap (Vanguard Commander)
    if (abilityId === 'tactical_swap') {
      const targetUnit = unitsOnBoard[hexId];
      if (!targetUnit) return;
      const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
      const nextCounts = recordAbilityUse(activeTurnUnit.usedTurnCounts || {}, ability);

      setUnitsOnBoard((prev) => {
        const next = { ...prev };
        next[activeTurnUnitHex] = {
          ...targetUnit,
          hexId: activeTurnUnitHex
        };
        next[hexId] = {
          ...activeTurnUnit,
          hexId,
          currentAp: newAp,
          usedTurnCounts: nextCounts
        };
        return next;
      });

      setActiveTurnUnitHex(hexId);
      setSelectedHex(hexId);
      playCardDrawSound();
      showNotification(`Vanguard Commander swapped positions with ${targetUnit.card.name} via Tactical Swap! (${cost} AP spent).`);
      setActiveAbility(null);
      setMultiStageState(null);
      if (cost > 0 && newAp <= 0) switchTurn(false);
      return;
    }

    // 3. Nexus Displacement (Nexus Sorcerer)
    if (abilityId === 'nexus_displacement') {
      if (stage === 1) {
        setMultiStageState({
          ...multiStageState,
          stage: 2,
          targets: [hexId]
        });
        showNotification(
          `Nexus Displacement (Stage 1/2): Selected ${unitsOnBoard[hexId]?.card.name}. Now click an enemy unit in range 1-3 to swap positions.`
        );
        return;
      }
      if (stage === 2) {
        const hex1 = targets[0];
        const hex2 = hexId;
        const unit1 = unitsOnBoard[hex1];
        const unit2 = unitsOnBoard[hex2];
        if (!unit1 || !unit2) return;
        const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
        const nextCounts = recordAbilityUse(activeTurnUnit.usedTurnCounts || {}, ability);

        setUnitsOnBoard((prev) => {
          const next = { ...prev };
          next[hex1] = { ...unit2, hexId: hex1 };
          next[hex2] = { ...unit1, hexId: hex2 };
          if (next[activeTurnUnitHex]) {
            next[activeTurnUnitHex] = {
              ...next[activeTurnUnitHex],
              currentAp: newAp,
              usedTurnCounts: nextCounts
            };
          }
          return next;
        });

        playCardDrawSound();
        showNotification(
          `Nexus Sorcerer used Nexus Displacement! Swapped positions of ${unit1.card.name} and ${unit2.card.name} (ignoring units in the way)! (${cost} AP spent).`
        );
        setActiveAbility(null);
        setMultiStageState(null);
        if (cost > 0 && newAp <= 0) switchTurn(false);
        return;
      }
    }

    // 4. Grappling Hook (Corsair Saboteur)
    if (abilityId === 'grappling_hook') {
      if (stage === 1) {
        const targetUnit = unitsOnBoard[hexId];
        if (!targetUnit) return;
        // A unit immune to non-damage effects (Machine Heart) "cannot be moved": this unit moves to it instead
        const pullBlocked =
          targetUnit.instanceId !== activeTurnUnit.instanceId &&
          (isImmuneToNonDamageEffects(targetUnit) || cannotBeMovedByOthers(targetUnit));
        const closestEmpty = pullBlocked ? [] : getClosestEmptySurroundingHexes(activeTurnUnitHex, hexId, unitsOnBoard);

        if (closestEmpty.length > 1) {
          setMultiStageState({
            ...multiStageState,
            stage: 2,
            targets: [hexId],
            metadata: { tiebreakEmptyHexes: closestEmpty, targetUnitHex: hexId }
          });
          showNotification(`Grappling Hook (Stage 2): Multiple closest empty tiles available. Choose which tile to pull ${targetUnit.card.name} onto.`);
          return;
        }

        if (closestEmpty.length === 1) {
          const destHex = closestEmpty[0];
          setUnitsOnBoard((prev) => {
            const next = { ...prev };
            delete next[hexId];
            next[destHex] = { ...targetUnit, hexId: destHex };
            return next;
          });
          applyAttackDamageToHex(destHex, getAbilityDamage(ability), ability);
          finishMultiStageAbility();
          return;
        }

        const targetClosest = getClosestEmptySurroundingHexes(hexId, activeTurnUnitHex, unitsOnBoard);
        if (targetClosest.length > 1) {
          setMultiStageState({
            ...multiStageState,
            stage: 2,
            targets: [hexId],
            metadata: { tiebreakEmptyHexes: targetClosest, targetUnitHex: hexId, movingCaster: true }
          });
          showNotification(`Grappling Hook (Stage 2): Target cannot be moved! Choose which tile surrounding target Corsair Saboteur moves onto.`);
          return;
        }
        if (targetClosest.length === 1) {
          const casterDest = targetClosest[0];
          setUnitsOnBoard((prev) => {
            const next = { ...prev };
            delete next[activeTurnUnitHex];
            next[casterDest] = { ...activeTurnUnit, hexId: casterDest };
            return next;
          });
          setActiveTurnUnitHex(casterDest);
          setSelectedHex(casterDest);
          applyAttackDamageToHex(hexId, getAbilityDamage(ability), ability);
          finishMultiStageAbility(casterDest);
          return;
        }

        applyAttackDamageToHex(hexId, getAbilityDamage(ability), ability);
        finishMultiStageAbility();
        return;
      }

      if (stage === 2) {
        const destHex = hexId;
        const targetHex = metadata?.targetUnitHex!;
        const targetUnit = unitsOnBoard[targetHex];

        if (metadata?.movingCaster) {
          setUnitsOnBoard((prev) => {
            const next = { ...prev };
            delete next[activeTurnUnitHex];
            next[destHex] = { ...activeTurnUnit, hexId: destHex };
            return next;
          });
          setActiveTurnUnitHex(destHex);
          setSelectedHex(destHex);
          applyAttackDamageToHex(targetHex, getAbilityDamage(ability), ability);
          finishMultiStageAbility(destHex);
        } else if (targetUnit) {
          setUnitsOnBoard((prev) => {
            const next = { ...prev };
            delete next[targetHex];
            next[destHex] = { ...targetUnit, hexId: destHex };
            return next;
          });
          applyAttackDamageToHex(destHex, getAbilityDamage(ability), ability);
          finishMultiStageAbility();
        }
        return;
      }
    }

    // 5. Spirit Away (Tempest Roc)
    if (abilityId === 'spirit_away') {
      if (stage === 1) {
        const clickedUnit = unitsOnBoard[hexId];
        if (clickedUnit && hexId !== activeTurnUnitHex) {
          setMultiStageState({
            ...multiStageState,
            stage: 2,
            targets: [hexId],
            metadata: { carriedUnitHex: hexId }
          });
          showNotification(`Spirit Away (Stage 2): Carried ${clickedUnit.card.name}. Now click an empty tile in range 1-3 to fly to.`);
          return;
        }
        setUnitsOnBoard((prev) => {
          const next = { ...prev };
          delete next[activeTurnUnitHex];
          next[hexId] = { ...activeTurnUnit, hexId };
          return next;
        });
        setActiveTurnUnitHex(hexId);
        setSelectedHex(hexId);
        showNotification(`Tempest Roc flew to ${hexId} via Spirit Away!`);
        finishMultiStageAbility(hexId);
        return;
      }

      if (stage === 2) {
        const destHex = hexId;
        const carriedHex = metadata?.carriedUnitHex!;
        const carriedUnit = unitsOnBoard[carriedHex];

        setUnitsOnBoard((prev) => {
          const next = { ...prev };
          delete next[activeTurnUnitHex];
          next[destHex] = { ...activeTurnUnit, hexId: destHex };
          return next;
        });
        setActiveTurnUnitHex(destHex);
        setSelectedHex(destHex);

        const surrEmpty = getSurroundingHexes(destHex).filter((h) => !unitsOnBoard[h] && h !== carriedHex);
        if (surrEmpty.length > 0 && carriedUnit) {
          setMultiStageState({
            ...multiStageState,
            stage: 3,
            targets: [carriedHex, destHex],
            metadata: { carriedUnitHex: carriedHex }
          });
          showNotification(`Spirit Away (Stage 3): Flew to ${destHex}. Now click an empty tile surrounding Tempest Roc to place ${carriedUnit.card.name}.`);
          return;
        }
        finishMultiStageAbility(destHex);
        return;
      }

      if (stage === 3) {
        const placeHex = hexId;
        const carriedHex = metadata?.carriedUnitHex!;
        const carriedUnit = unitsOnBoard[carriedHex];
        const destHex = targets[1];
        if (carriedUnit) {
          setUnitsOnBoard((prev) => {
            const next = { ...prev };
            delete next[carriedHex];
            next[placeHex] = { ...carriedUnit, hexId: placeHex };
            return next;
          });
        }
        showNotification(`Tempest Roc completed Spirit Away! Flew to ${destHex} and placed ${carriedUnit?.card.name || 'unit'} on ${placeHex}!`);
        finishMultiStageAbility(destHex);
        return;
      }
    }

    // 8. Umbral Flail (Shadowguard)
    if (abilityId === 'umbral_flail') {
      if (stage === 1) {
        applyAttackDamageToHex(hexId, getAbilityDamage(ability), ability);
        const tgtUnit = unitsOnBoard[hexId];
        const behindHex = tgtUnit ? getTileBehindFor(hexId, activePlayer) : getHexBehind(activeTurnUnitHex, hexId);
        if (behindHex && !unitsOnBoard[behindHex]) {
          setMultiStageState({
            ...multiStageState,
            stage: 2,
            targets: [hexId],
            metadata: { flailTileBehind: behindHex }
          });
          showNotification(`${ability.name} dealt ${getAbilityDamage(ability)} damage! You may click tile ${behindHex} behind target to move Shadowguard there, or click 'Stay Here'.`);
          return;
        }
        finishMultiStageAbility();
        return;
      }
      if (stage === 2) {
        setUnitsOnBoard((prev) => {
          const next = { ...prev };
          delete next[activeTurnUnitHex];
          next[hexId] = { ...activeTurnUnit, hexId };
          return next;
        });
        setActiveTurnUnitHex(hexId);
        setSelectedHex(hexId);
        showNotification(`Shadowguard moved to ${hexId} behind the target via Umbral Flail!`);
        finishMultiStageAbility(hexId);
        return;
      }
    }

    // 9. Boarding Hook (Dreadnought Privateer)
    if (abilityId === 'boarding_hook') {
      if (stage === 1) {
        const targetUnit = unitsOnBoard[hexId];
        if (!targetUnit) return;
        // A unit immune to non-damage effects (Machine Heart) isn't pulled; the 6 damage still lands
        const hookBlocked = targetUnit.instanceId !== activeTurnUnit.instanceId && isImmuneToNonDamageEffects(targetUnit);
        const closestEmpty = hookBlocked ? [] : getClosestEmptySurroundingHexes(activeTurnUnitHex, hexId, unitsOnBoard);

        if (closestEmpty.length > 1) {
          setMultiStageState({
            ...multiStageState,
            stage: 2,
            targets: [hexId],
            metadata: { tiebreakEmptyHexes: closestEmpty, targetUnitHex: hexId }
          });
          showNotification(`Boarding Hook (Stage 2): Multiple closest empty tiles available. Choose which tile to pull ${targetUnit.card.name} onto.`);
          return;
        }

        const destHex = closestEmpty[0] || hexId;
        const res = applyAttackDamageToHex(destHex, getAbilityDamage(ability), ability, {
          targetUnitOverride: { ...targetUnit, hexId: destHex },
          previousHex: hexId
        });
        const rmNote = res.armourRemoved > 0 ? `Removed ${res.armourRemoved} armour. ` : '';
        const movedNote = destHex !== hexId ? `pulled ${targetUnit.card.name} to ${destHex} and ` : '';
        showNotification(
          `Boarding Hook ${movedNote}dealt ${res.damageDealt} damage! ${rmNote}${
            res.isDefeated ? `${targetUnit.card.name} defeated!` : `(💥${res.newDamageCounters}/${targetUnit.card.hp} counters placed)`
          }`
        );
        finishMultiStageAbility();
        return;
      }

      if (stage === 2) {
        const destHex = hexId;
        const targetHex = metadata?.targetUnitHex!;
        const targetUnit = unitsOnBoard[targetHex];
        if (targetUnit) {
          const res = applyAttackDamageToHex(destHex, getAbilityDamage(ability), ability, {
            targetUnitOverride: { ...targetUnit, hexId: destHex },
            previousHex: targetHex
          });
          const rmNote = res.armourRemoved > 0 ? `Removed ${res.armourRemoved} armour. ` : '';
          showNotification(
            `Boarding Hook pulled ${targetUnit.card.name} to chosen tile ${destHex} and dealt ${res.damageDealt} damage! ${rmNote}${
              res.isDefeated ? `${targetUnit.card.name} defeated!` : `(💥${res.newDamageCounters}/${targetUnit.card.hp} counters placed)`
            }`
          );
        }
        finishMultiStageAbility();
        return;
      }
    }

    // 10. Buddy Tag (Sparring Partners)
    if (abilityId === 'buddy_tag') {
      const targetUnit = unitsOnBoard[hexId];
      if (!targetUnit) return;
      const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
      const nextCounts = recordAbilityUse(activeTurnUnit.usedTurnCounts || {}, ability);

      setUnitsOnBoard((prev) => {
        const next = { ...prev };
        next[activeTurnUnitHex] = { ...targetUnit, hexId: activeTurnUnitHex };
        next[hexId] = { ...activeTurnUnit, hexId, currentAp: newAp, usedTurnCounts: nextCounts };
        return next;
      });

      setActiveTurnUnitHex(hexId);
      setSelectedHex(hexId);
      playCardDrawSound();
      showNotification(`Sparring Partners switched positions with ${targetUnit.card.name} via Buddy Tag! (${cost} AP spent).`);
      setActiveAbility(null);
      setMultiStageState(null);
      if (cost > 0 && newAp <= 0) switchTurn(false);
      return;
    }

    // 11. Coin Plink (The Cyclotron)
    if (abilityId === 'coin_plink') {
      // Its damage and hits come from its data (1 damage, 3 hits)
      const plinkEff: any = ability.effects?.find((e: any) => e.type === 'damage');
      const res = applyAttackDamageToHex(hexId, plinkEff?.amount ?? 1, ability, { hits: plinkEff?.hits ?? 1 });
      if (res.isDefeated) {
        const chain = (metadata?.killCount || 0) + 1;
        const remainingEnemies = getHexesInRange(activeTurnUnitHex, ...getRepeatTargetRange(ability)).filter(
          (h) => unitsOnBoard[h] && unitsOnBoard[h].owner !== activePlayer && h !== hexId
        );
        if (remainingEnemies.length > 0) {
          setMultiStageState({
            ...multiStageState,
            stage: 2,
            targets: [...targets, hexId],
            metadata: { killCount: chain }
          });
          showNotification(`Coin Plink killed target (Chain ${chain})! Target another enemy in range 1-4 for free (0 AP), or finish.`);
          return;
        }
      }
      finishMultiStageAbility();
      return;
    }

    // 12. Jab and Backstep (Crossbow Fighter)
    if (abilityId === 'jab_and_backstep') {
      if (stage === 1) {
        const res = applyAttackDamageToHex(hexId, getAbilityDamage(ability), ability);
        playCardDrawSound();

        const currentHex = activeTurnUnitHex;
        const surrEmpty = getSurroundingHexes(currentHex).filter((h) => {
          if (res.isDefeated && h === hexId) return true;
          return !unitsOnBoard[h];
        });

        if (surrEmpty.length > 0) {
          setMultiStageState({
            ...multiStageState,
            stage: 2,
            targets: [hexId],
            metadata: { tiebreakEmptyHexes: surrEmpty }
          });
          showNotification(
            `Jab and Backstep dealt ${res.damageDealt} damage! Click an empty surrounding tile to move 1 tile for free, or click 'Stay Here'.`
          );
          return;
        }

        finishMultiStageAbility();
        showNotification(`Jab and Backstep dealt ${res.damageDealt} damage! (No empty surrounding tiles to backstep into).`);
        return;
      }

      if (stage === 2) {
        const fromHex = activeTurnUnitHex;
        const toHex = hexId;

        const passives = getUnitPassives(activeTurnUnit);
        const wasScorched = isTileScorched(toHex, unitsOnBoard, scorchedTiles);
        const isImmuneToScorch = isImmuneToScorchDamage(activeTurnUnit);

        let scorchDmg = (!isImmuneToScorch && wasScorched) ? 4 : 0;
        let finalArmour = activeTurnUnit.armour;
        let finalDamageCounters = activeTurnUnit.damageCounters;

        if (scorchDmg > 0) {
          if (finalArmour >= scorchDmg) {
            finalArmour -= scorchDmg;
          } else {
            finalDamageCounters += (scorchDmg - finalArmour);
            finalArmour = 0;
          }
        }
        const isDefeated = scorchDmg > 0 && finalDamageCounters >= activeTurnUnit.card.hp;

        setUnitsOnBoard((prev) => {
          const next = { ...prev };
          delete next[fromHex];
          if (isDefeated) {
            if (activeTurnUnit.card.type !== 'token') {
              if (activeTurnUnit.owner === 'player1') setPlayer1Graveyard((g) => [...g, activeTurnUnit.card]);
              else setPlayer2Graveyard((g) => [...g, activeTurnUnit.card]);
            }
          } else {
            next[toHex] = {
              ...activeTurnUnit,
              hexId: toHex,
              armour: finalArmour,
              damageCounters: finalDamageCounters
            };
          }
          checkVictory(next);
          return next;
        });

        if (isDefeated) {
          setActiveTurnUnitHex(null);
          setSelectedHex(null);
          setActiveAbility(null);
          setMultiStageState(null);
          showNotification(`${activeTurnUnit.card.name} moved onto a scorched tile, took 4 damage, and was defeated!`);
          switchTurn(false);
          return;
        }

        setActiveTurnUnitHex(toHex);
        setSelectedHex(toHex);
        playCardDrawSound();
        showNotification(`${activeTurnUnit.card.name} moved 1 tile to ${toHex} for free via Jab and Backstep!`);
        finishMultiStageAbility(toHex);
        return;
      }
    }

    // 13. Deft Swipe (Cutthroat Assassin)
    if (abilityId === 'deft_swipe') {
      if (stage === 1) {
        const targetUnit = unitsOnBoard[hexId];
        const wasFromBehind = isAttackFromBehind(activeTurnUnitHex, hexId, targetUnit?.owner, ability);
        const res = applyAttackDamageToHex(hexId, getAbilityDamage(ability), ability);
        playCardDrawSound();

        if (wasFromBehind) {
          const currentHex = activeTurnUnitHex;
          const surrEmpty = getSurroundingHexes(currentHex).filter((h) => {
            if (res.isDefeated && h === hexId) return true;
            return !unitsOnBoard[h];
          });

          if (surrEmpty.length > 0) {
            setMultiStageState({
              ...multiStageState,
              stage: 2,
              targets: [hexId],
              metadata: { tiebreakEmptyHexes: surrEmpty }
            });
            showNotification(
              `Deft Swipe dealt ${res.damageDealt} damage from behind! Click an empty surrounding tile to move 1 tile for free, or click 'Stay Here'.`
            );
            return;
          }
        }

        finishMultiStageAbility();
        showNotification(
          `Deft Swipe dealt ${res.damageDealt} damage!${
            wasFromBehind ? ' (From behind, but no empty surrounding tiles to move into).' : ''
          }`
        );
        return;
      }

      if (stage === 2) {
        const fromHex = activeTurnUnitHex;
        const toHex = hexId;

        const passives = getUnitPassives(activeTurnUnit);
        const wasScorched = isTileScorched(toHex, unitsOnBoard, scorchedTiles);
        const isImmuneToScorch = isImmuneToScorchDamage(activeTurnUnit);

        let scorchDmg = (!isImmuneToScorch && wasScorched) ? 4 : 0;
        let finalArmour = activeTurnUnit.armour;
        let finalDamageCounters = activeTurnUnit.damageCounters;

        if (scorchDmg > 0) {
          if (finalArmour >= scorchDmg) {
            finalArmour -= scorchDmg;
          } else {
            finalDamageCounters += (scorchDmg - finalArmour);
            finalArmour = 0;
          }
        }
        const isDefeated = scorchDmg > 0 && finalDamageCounters >= activeTurnUnit.card.hp;

        setUnitsOnBoard((prev) => {
          const next = { ...prev };
          delete next[fromHex];
          if (isDefeated) {
            if (activeTurnUnit.card.type !== 'token') {
              if (activeTurnUnit.owner === 'player1') setPlayer1Graveyard((g) => [...g, activeTurnUnit.card]);
              else setPlayer2Graveyard((g) => [...g, activeTurnUnit.card]);
            }
          } else {
            next[toHex] = {
              ...activeTurnUnit,
              hexId: toHex,
              armour: finalArmour,
              damageCounters: finalDamageCounters
            };
          }
          checkVictory(next);
          return next;
        });

        if (isDefeated) {
          setActiveTurnUnitHex(null);
          setSelectedHex(null);
          setActiveAbility(null);
          setMultiStageState(null);
          showNotification(`${activeTurnUnit.card.name} moved onto a scorched tile, took 4 damage, and was defeated!`);
          switchTurn(false);
          return;
        }

        setActiveTurnUnitHex(toHex);
        setSelectedHex(toHex);
        playCardDrawSound();
        showNotification(`${activeTurnUnit.card.name} moved 1 tile to ${toHex} for free via Deft Swipe!`);
        finishMultiStageAbility(toHex);
        return;
      }
    }

    // 14. Lead the Charge (Halberd Fighter)
    if (abilityId === 'lead_the_charge') {
      if (stage === 1) {
        if (targets.length > 0 && targets[targets.length - 1] === hexId) {
          setMultiStageState({
            ...multiStageState,
            targets: targets.slice(0, -1)
          });
          return;
        }
        // (an earlier tile of the path: back to it, the rest unselected)
        if (targets.includes(hexId)) {
          setMultiStageState({
            ...multiStageState,
            targets: targets.slice(0, targets.indexOf(hexId) + 1)
          });
          return;
        }

        if (targets.length === 0) {
          const dist = getHexDistance(activeTurnUnitHex, hexId);
          if (dist === 2 && !unitsOnBoard[hexId]) {
            const inters = getIntermediateHexes(activeTurnUnitHex, hexId);
            const enemyInter = inters.find((h) => unitsOnBoard[h] && unitsOnBoard[h].owner !== activePlayer);
            const bestInter = enemyInter || inters[0];
            if (bestInter) {
              setMultiStageState({
                ...multiStageState,
                targets: [bestInter, hexId]
              });
              return;
            }
          }
          setMultiStageState({
            ...multiStageState,
            targets: [hexId]
          });
          return;
        }

        if (targets.length === 1) {
          setMultiStageState({
            ...multiStageState,
            targets: [...targets, hexId]
          });
          return;
        }
        return;
      }

      if (stage === 2) {
        const res = applyAttackDamageToHex(hexId, getAbilityDamage(ability), ability);
        playCardDrawSound();
        showNotification(`Lead the Charge dealt ${res.damageDealt} damage to ${unitsOnBoard[hexId]?.card.name || 'enemy'}!`);
        finishMultiStageAbility(activeTurnUnitHex);
        return;
      }
    }

  };

  // Handle clicking hexes on the board
  // Putting a selected hand card back down without clicking anything on the board: Escape, or a right-click anywhere.
  // (not while a reinforce is something you're locked into, e.g. an ability's Reinforce or an Assist placement)
  useEffect(() => {
    if (selectedHandIndex === null || abilityReinforcePending || pendingAssistDeployment) return;
    const unselect = () => {
      setSelectedHandIndex(null);
      setFusionSelectedHexes([]);
      setTributeSacrificeHexes([]);
      showNotification('Card unselected.');
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') unselect();
    };
    const onContext = (e: MouseEvent) => {
      e.preventDefault();
      unselect();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('contextmenu', onContext);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('contextmenu', onContext);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedHandIndex, abilityReinforcePending, pendingAssistDeployment]);

  const handleHexClick = (hexId: string) => {
    // A choice of a tile or unit on the board (e.g. Reassemble's tile, Spirits' Protection's tile): click it
    if (cardChoicePrompt?.board && isMyDecision(cardChoicePrompt.player ?? activePlayer)) {
      const picked = cardChoicePrompt.options.find((o) => o.hex === hexId);
      if (picked) answerCardChoice(picked.value);
      else showNotification(`${cardChoicePrompt.title}: click a highlighted ${cardChoicePrompt.board === 'unit' ? 'unit' : 'tile'}.`);
      return;
    }
    if (attackKnockbackPrompt) {
      showNotification(`Choose whether ${attackKnockbackPrompt.abilityName} applies knockback first.`);
      return;
    }
    // Waiting on the defending player's knockback immunity choice (the replayed attack click passes through)
    if (knockbackChoicePending && !knockbackDecisionRef.current) {
      showNotification(`Waiting for ${knockbackChoicePending.defender === 'player1' ? 'Player 1' : 'Player 2'} to decide on ${knockbackChoicePending.passive.name}.`);
      return;
    }

    // Case 0.1: Momentum Charge pending
    if (pendingMomentumCharge) {
      if (hexId === pendingMomentumCharge.nextHex) {
        handleExecuteMomentumCharge(hexId);
        return;
      }
      if (hexId === pendingMomentumCharge.unitHex) {
        handleDeclineMomentumCharge();
        return;
      }
      showNotification(
        `⚡ Momentum Charge active: Click ${pendingMomentumCharge.nextHex} to surge for free, or click 'Stay Here'.`
      );
      return;
    }

    // Case 0.15: Move-through passive's extra move pending (Rabble Rouse)
    if (pendingRabbleMove) {
      if (pendingRabbleMove.choices.includes(hexId)) {
        handleExecuteRabbleMove(hexId);
        return;
      }
      if (!pendingRabbleMove.mustMove && hexId === pendingRabbleMove.unitHex) {
        handleDeclineRabbleMove('skip');
        return;
      }
      showNotification(
        pendingRabbleMove.mustMove
          ? `${pendingRabbleMove.passiveName}: choose a highlighted empty tile around ${pendingRabbleMove.throughHex} to land on.`
          : `${pendingRabbleMove.passiveName}: click a highlighted tile to move again, or click Skip.`
      );
      return;
    }

    // Case 0.2: Pending Assist Deployment tile selection
    if (pendingAssistDeployment) {
      const isP1 = activePlayer === 'player1';
      const backRowHexes = isP1
        ? ['A1', 'B1', 'C1', 'D1', 'E1', 'F1', 'G1', 'H1']
        : ['A6', 'B6', 'C6', 'D6', 'E6', 'F6', 'G6', 'H6'];
      const validTiles = backRowHexes.filter((h) => !unitsOnBoard[h] && !sealedReinforceHexes.has(h));

      if (!validTiles.includes(hexId)) {
        showNotification(
          `Assist: Click an unoccupied tile on your back row (${isP1 ? 'Row 1' : 'Row 6'}) to place ${pendingAssistDeployment.card.name}, or click Cancel Assist.`
        );
        return;
      }

      handleDeployAssistToHex(hexId);
      return;
    }

    // Case 0.3: Ability-granted Reinforce pending (e.g. Foretell) but its card is no longer selected
    if (abilityReinforcePending && selectedHandIndex === null) {
      showNotification(`${abilityReinforcePending.sourceTitle}: Reinforce ${abilityReinforcePending.card.name} or click Skip first.`);
      return;
    }

    const isP1 = activePlayer === 'player1';
    const isBackRow = isP1 ? hexId.endsWith('1') : hexId.endsWith('6');

    // In the middle of something else (targeting an ability, a multi-step choice, moving): a click is for that,
    // never a reinforce, even on an empty back-row tile
    const isMidAction = Boolean(activeAbility || multiStageState || isMovingMode || pendingFreeMove);

    // Case 1: Deploying card from hand (an ability-granted reinforce, e.g. Foretell, still places its card)
    if (selectedHandIndex !== null && activeHand[selectedHandIndex] && (abilityReinforcePending || !isMidAction)) {
      if (activeTurnUnitHex && !abilityReinforcePending) {
        showNotification("Cannot reinforce while a unit is taking a turn. Finish or pass turn first.");
        setSelectedHandIndex(null);
        return;
      }
      handleDeployCardToHex(hexId, selectedHandIndex);
      return;
    }

    // Direct click on unoccupied back row tile: a reminder to choose a card first. Only when you could reinforce
    // right now (no unit taking a turn, nothing in progress); otherwise the click goes on to whatever you're doing.
    if (isBackRow && !unitsOnBoard[hexId] && !activeTurnUnitHex && !isMidAction) {
      if (sealedReinforceHexes.has(hexId)) {
        showNotification(`${hexId} is sealed by an enemy Sealed Gate (range 1): you can't reinforce onto it.`);
        setSelectedHex(hexId);
        return;
      }
      // (nothing is picked for you: reinforcing is always choosing a card in your hand, then where it goes)
      showNotification(`To reinforce onto ${hexId}, select a unit card in your hand first, then click the tile.`);
      return;
    }

    // In Setup Phase: Unit actions/passives are inactive per Rule 5.3
    if (gamePhase === 'setup') {
      const unitOnHex = unitsOnBoard[hexId];
      if (unitOnHex) {
        showNotification("Unit abilities and movement are inactive during the pregame setup phase (Rule 5.3). Both players must choose 'Start' to begin gameplay.");
      }
      return;
    }


    // Case 2: Moving active unit via menu select then click on tile
    if (isMovingMode && activeTurnUnitHex && activeTurnUnit && validMoveHexes.includes(hexId)) {
      handleUnitMove(activeTurnUnitHex, hexId);
      setIsMovingMode(false);
      return;
    }

    // Case 3: Executing Ability on target (Unit or Tile)
    // (a borrowed ability locked to its provider's target, e.g. Gemstone Hammer's: that tile only)
    if (activeAbility && lockedChainTargetHex !== null && hexId !== lockedChainTargetHex) {
      showNotification(`${providerChain?.parent.name}: ${activeAbility.name} can only be used against ${providerChain?.targetName || 'its target'}.`);
      return;
    }
    // Using abilities on a target in range places damage counters, creates tokens, moves units, and spends AP
    // A straight-line ability's paths are set (its six lines): clicking anywhere along one of them is clicking that
    // line's target (the nearest unit it can hit there), when it has one, without having to click the unit itself
    if (activeAbility && activeTurnUnitHex && !multiStageState && isStraightLineAbility(activeAbility) && !validAttackHexes.includes(hexId)) {
      const line = getAllStraightLinesFromHex(activeTurnUnitHex).find((l) => l.includes(hexId));
      const lineTarget = line?.find((h) => validAttackHexes.includes(h));
      if (lineTarget) hexId = lineTarget;
    }
    const isTargetLegal = isStraightLineAbility(activeAbility)
      ? validAttackHexes.includes(hexId)
      : (validAttackHexes.includes(hexId) || (abilityRangeHexes.includes(hexId) && isAbilityTargetingAnyTile(activeAbility)));

    if (activeAbility && !isTargetLegal) {
      if (dropCarry) {
        showNotification(`${activeAbility.name}: click a highlighted empty tile around ${activeTurnUnit?.card.name || 'this unit'} to place ${dropCarry.name} on.`);
        return;
      }
      if (multiStageTargetInfo) {
        showNotification(multiStageTargetInfo.promptMessage);
        return;
      }
      if (getStraightLeapDistance(activeAbility) !== null) {
        showNotification(`You must click a highlighted empty tile within ${getStraightLeapDistance(activeAbility)} tiles in a straight line for ${activeAbility.name}.`);
      } else if (isStraightLineAbility(activeAbility)) {
        showNotification(
          activeAbility.effects?.some((e) => e.type === 'damage' && (e as any).area === 'allUnitsInLine')
            ? `${activeAbility.name} fires along a straight line with an enemy unit in it: click any unit in that line.`
            : `${activeAbility.name} can only target the first enemy unit in an unobstructed straight line.`
        );
      } else if (isAbilityTargetingEmptyTile(activeAbility)) {
        showNotification(`You must click a highlighted empty tile in range of ${activeAbility.name}.`);
      } else if (activeAbility.target === 'obstructingWall') {
        showNotification("You must click an adjacent Obstructing Wall token.");
      } else if (activeAbility.requires === 'target.damagedBySelfThisTurn' && unitsOnBoard[hexId]) {
        showNotification(`${activeAbility.name} can only target a unit that ${activeTurnUnit?.card.name || 'this unit'} has dealt damage to this turn.`);
      } else {
        showNotification("Target is out of range for this ability.");
      }
      return;
    }
    // (a legal target for the ability selected: it's being used, see abilityRunRef)
    if (activeAbility) commitAbilityRun();

    if (
      activeAbility &&
      activeTurnUnitHex &&
      activeTurnUnit &&
      isTargetLegal
    ) {
      if (isPromotedAbilityProvider(activeAbility) && !activeAbility.id.includes('__') && !activeAbility.id.startsWith('anchor_smash')) {
        showNotification(
          `Please select a qualifying ability from among the promoted cards (under it on the card) to use with ${activeAbility.name} first!`
        );
        return;
      }

      const cost = getAbilityApCost(activeAbility);
      if (activeTurnUnit.currentAp < cost) {
        showNotification(`Not enough AP to use ${activeAbility.name} (Requires ${cost} AP, has ${activeTurnUnit.currentAp} AP).`);
        return;
      }

      // The tile for a chosen unit (e.g. Drag and Drop): it's placed there
      if (dropCarry) {
        const carriedHex = Object.keys(unitsOnBoard).find((h) => unitsOnBoard[h].instanceId === dropCarry.instanceId);
        const ability = activeAbility;
        const caster = activeTurnUnit;
        const casterHex = activeTurnUnitHex;
        const carriedName = dropCarry.name;
        setDropCarry(null);
        setActiveAbility(null);
        if (!carriedHex || unitsOnBoard[hexId]) {
          showNotification(`${ability.name}: ${carriedName} can't be placed there.`);
          return;
        }
        const newAp = Math.max(0, caster.currentAp - cost);
        const nextCounts = recordAbilityUse(caster.usedTurnCounts || {}, ability);
        setUnitsOnBoard((prev) => {
          const from = Object.keys(prev).find((h) => prev[h].instanceId === dropCarry.instanceId);
          const next = { ...prev };
          if (next[casterHex]) next[casterHex] = { ...next[casterHex], currentAp: newAp, usedTurnCounts: nextCounts };
          if (!from || next[hexId]) return next;
          const u = next[from];
          delete next[from];
          next[hexId] = { ...u, hexId };
          return next;
        });
        playCardDrawSound();
        showNotification(`${caster.card.name} used ${ability.name}: placed ${carriedName} on ${hexId}. (${cost} AP spent, ${newAp} AP remaining).`);
        appendLog('move', `${carriedName} placed on ${hexId} (${ability.name})`);
        if (cost > 0 && newAp <= 0) switchTurn(false);
        return;
      }

      // An enemy's readied ability (e.g. Ready Spell) may interrupt this use before it takes effect. A multi-step
      // ability is used on its first step.
      const isCommitStep =
        !multiStageState || (multiStageState.targets.length === 0 && !multiStageState.metadata?.splitHitCandidates);
      if (
        isCommitStep &&
        offerReadySpellInterrupt({ kind: 'hex', hexId, abilityId: activeAbility.id, targetInstanceId: unitsOnBoard[hexId]?.instanceId })
      ) {
        return;
      }

      // Subcase 3.0: Multi-stage abilities
      if (multiStageState) {
        handleMultiStageStep(hexId);
        return;
      }

      // Subcase 3.002: this unit lands on the target tile, crushing whatever is there (e.g. Whirlpool Dive, Smothering Crash)
      if (activeAbility.effects?.some((e: any) => e.type === 'damage' && e.target === 'otherUnitOnSelfTile')) {
        resolveCrashLanding(activeAbility, hexId, cost);
        return;
      }

      // Subcase 3.003: "Create a Cyclone on the target's tile, choosing the direction toward this unit. The target is now
      // under the Cyclone. That unit is no longer in play. When that Cyclone dies, the unit under it takes its place" (e.g.
      // Engulf in Winds): { type: 'createToken', token, tile: 'targetUnitTile', direction: 'towardSelf', putsTargetUnder }.
      // Under it as an engulfed unit is (see Engulf), so it comes back the same way.
      const engulfToken: any = activeAbility.effects?.find((e: any) => e.type === 'createToken' && e.tile === 'targetUnitTile' && e.putsTargetUnder);
      if (engulfToken) {
        const target = unitsOnBoard[hexId];
        const tokenDef = (cardsData.tokens || []).find((t) => t.id === engulfToken.token);
        if (!target || !tokenDef) return;
        if (isTokenLimitReached(activeAbility, unitsOnBoard, activePlayer)) {
          showNotification(`You already control a ${tokenDef.name}, so ${activeAbility.name} would do nothing.`);
          return;
        }
        if (isImmuneToNonDamageEffects(target)) {
          showNotification(`${target.card.name} is immune to non-damage effects right now, so ${activeAbility.name} can't affect it.`);
          return;
        }
        const casterHex = activeTurnUnitHex;
        const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
        const newCounts = recordAbilityUse(activeTurnUnit.usedTurnCounts || {}, activeAbility);
        const token: BattlefieldUnit = {
          instanceId: newInstanceId(`token_${tokenDef.id}`),
          card: { ...tokenDef, type: 'token' },
          owner: activePlayer,
          hexId,
          damageCounters: 0,
          armour: 0,
          currentAp: 0,
          promotedCards: [],
          engulfedCard: target.card,
          engulfedOwner: target.owner,
          chosenDirection: getHexMovementDirection(hexId, casterHex) ?? undefined
        };
        leftPlayAliveRef.current.add(target.instanceId);
        setUnitsOnBoard((prev) => {
          if (prev[hexId]?.instanceId !== target.instanceId) return prev;
          const next = { ...prev, [hexId]: token };
          if (next[casterHex]) next[casterHex] = { ...next[casterHex], currentAp: newAp, usedTurnCounts: newCounts };
          checkVictory(next);
          return next;
        });
        playCardDrawSound();
        setActiveAbility(null);
        showNotification(
          `${activeTurnUnit.card.name} used ${activeAbility.name}: ${target.card.name} is under a ${tokenDef.name} on ${hexId} until it dies. (${cost} AP spent, ${newAp} AP remaining).`
        );
        askEnteringDirections([token], () => {
          if (cost > 0 && newAp <= 0) switchTurn(false);
        });
        return;
      }

      // Subcase 3.004: "Look at the top X cards of your deck, where X is the number of enemy units on or surrounding the
      // target tile. Put one into your hand and the rest on the bottom of your deck" (e.g. Chart the Field):
      // { type: 'lookTop', count: 'enemyUnitsOnOrSurroundingTargetTile', toHand: 1, restTo: 'bottomOfDeck' }
      const chartEff: any = activeAbility.effects?.find(
        (e: any) => e.type === 'lookTop' && e.count === 'enemyUnitsOnOrSurroundingTargetTile'
      );
      if (chartEff) {
        const deck = activePlayer === 'player1' ? player1Deck : player2Deck;
        const x = [hexId, ...getSurroundingHexes(hexId)].filter((h) => unitsOnBoard[h] && unitsOnBoard[h].owner !== activePlayer).length;
        const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
        const nextCounts = recordAbilityUse(activeTurnUnit.usedTurnCounts || {}, activeAbility);
        const casterHex = activeTurnUnitHex;
        setUnitsOnBoard((prev) =>
          prev[casterHex] ? { ...prev, [casterHex]: { ...prev[casterHex], currentAp: newAp, usedTurnCounts: nextCounts } } : prev
        );
        setActiveAbility(null);
        const looked = deck.slice(0, x);
        if (looked.length === 0) {
          showNotification(
            `${activeTurnUnit.card.name} used ${activeAbility.name} on ${hexId}: ${x === 0 ? 'no enemy units there' : 'your deck is empty'}, so there's nothing to look at. (${cost} AP spent, ${newAp} AP remaining).`
          );
          if (cost > 0 && newAp <= 0) switchTurn(false);
          return;
        }
        playCardDrawSound();
        setResearchPending({ cards: looked, player: activePlayer, sourceTitle: activeAbility.name, unitName: activeTurnUnit.card.name, afterAp: newAp });
        showNotification(`${activeTurnUnit.card.name} used ${activeAbility.name}: ${x} enemy unit(s) near ${hexId}. Choose 1 of the top ${looked.length} cards for your hand.`);
        return;
      }

      // Subcase 3.005: a ward on a friendly target (e.g. Moonlight Ward): { type: 'wardNextAttack', target: 'friendlyTarget',
      // preventUpTo }. "Until the end of your opponent's next turn, the next time that unit would take damage from an
      // attack, prevent up to N of that damage. This effect does not stack."
      const wardEff: any = activeAbility.effects?.find((e: any) => e.type === 'wardNextAttack' && typeof e.preventUpTo === 'number');
      if (wardEff && unitsOnBoard[hexId] && unitsOnBoard[hexId].owner === activePlayer) {
        const warded = unitsOnBoard[hexId];
        const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
        const nextCounts = recordAbilityUse(activeTurnUnit.usedTurnCounts || {}, activeAbility);
        const casterHex = activeTurnUnitHex;
        setUnitsOnBoard((prev) => {
          const next = { ...prev };
          if (next[hexId] && (next[hexId].attackWard?.amount || 0) < wardEff.preventUpTo) {
            next[hexId] = { ...next[hexId], attackWard: { amount: wardEff.preventUpTo, source: activeAbility.name } };
          }
          if (next[casterHex]) next[casterHex] = { ...next[casterHex], currentAp: newAp, usedTurnCounts: nextCounts };
          return next;
        });
        playCardDrawSound();
        setActiveAbility(null);
        showNotification(
          `🌙 ${activeTurnUnit.card.name} used ${activeAbility.name} on ${warded.card.name}: the next time it would take damage from an attack, up to ${wardEff.preventUpTo} is prevented. (${cost} AP spent, ${newAp} AP remaining).`
        );
        if (cost > 0 && newAp <= 0) switchTurn(false);
        return;
      }

      // Subcase 3.0055: "Move the target unit up to 3 tiles for free" (e.g. Detailed Directions, friendly target):
      // { type: 'move', target: 'friendlyTarget', distance: { max: 3 }, free: true }. Its tiles are chosen one at a time
      // on the board, each an empty tile next to where it is now; it may stop early.
      const moveTargetEff: any = activeAbility.effects?.find((e: any) => e.type === 'move' && e.target === 'friendlyTarget');
      if (moveTargetEff && unitsOnBoard[hexId] && unitsOnBoard[hexId].owner === activePlayer && hexId !== activeTurnUnitHex) {
        const mover = unitsOnBoard[hexId];
        const ability = activeAbility;
        const caster = activeTurnUnit;
        const casterHex = activeTurnUnitHex;
        const maxTiles: number =
          typeof moveTargetEff.distance === 'number' ? moveTargetEff.distance : moveTargetEff.distance?.max ?? 1;
        const newAp = Math.max(0, caster.currentAp - cost);
        const nextCounts = recordAbilityUse(caster.usedTurnCounts || {}, ability);
        setUnitsOnBoard((prev) =>
          prev[casterHex] ? { ...prev, [casterHex]: { ...prev[casterHex], currentAp: newAp, usedTurnCounts: nextCounts } } : prev
        );
        setActiveAbility(null);
        playCardDrawSound();
        const done = (moved: number) => {
          showNotification(
            `${caster.card.name} used ${ability.name}: ${mover.card.name} ${moved > 0 ? `moved ${moved} tile${moved === 1 ? '' : 's'}` : 'stayed where it was'}. (${cost} AP spent, ${newAp} AP remaining).`
          );
          if (cost > 0 && newAp <= 0) switchTurn(false);
        };
        if (isUnitMovementDisabled(mover)) {
          showNotification(`${ability.name}: ${mover.card.name} can't move right now.`);
          done(0);
          return;
        }
        const stepFrom = (at: string, left: number, moved: number) => {
          const board = unitsOnBoardRef.current;
          const choices = getSurroundingHexes(at).filter((h) => !board[h] || board[h].instanceId === mover.instanceId);
          if (left <= 0 || choices.length === 0 || !Object.values(board).some((u) => u.instanceId === mover.instanceId)) {
            done(moved);
            return;
          }
          askCardChoice(
            {
              title: ability.name,
              message: `Move ${mover.card.name} 1 tile (${left} left), or stop.`,
              player: activePlayer,
              board: 'tile',
              options: [...choices.map((h) => ({ label: h, value: h, hex: h })), { label: 'Stop here', value: '' }]
            },
            (to) => {
              if (!to) {
                done(moved);
                return;
              }
              setUnitsOnBoard((prev) => {
                const from = Object.keys(prev).find((h) => prev[h].instanceId === mover.instanceId);
                if (!from || prev[to]) return prev;
                const next = { ...prev };
                const u = next[from];
                delete next[from];
                next[to] = { ...u, hexId: to };
                return applyMoveTriggers(next, mover.instanceId, [to], from);
              });
              appendLog('move', `${mover.card.name} moved to ${to} (${ability.name})`);
              setTimeout(() => stepFrom(to, left - 1, moved + 1), 0);
            }
          );
        };
        stepFrom(hexId, maxTiles, 0);
        return;
      }

      // Subcase 3.006: "Place the target on an empty tile surrounding this unit" (e.g. Drag and Drop, melee, can target
      // friendly): { type: 'place', unit: 'target' (any unit) | 'friendlyTarget', tile: 'chosenEmptySurroundingSelf' }.
      // The unit is clicked, then the tile, on the board (see dropCarry).
      const dropEff: any = activeAbility.effects?.find(
        (e: any) => e.type === 'place' && (e.unit === 'friendlyTarget' || e.unit === 'target') && e.tile === 'chosenEmptySurroundingSelf'
      );
      if (
        dropEff &&
        unitsOnBoard[hexId] &&
        !unitsOnBoard[hexId].card.isWall &&
        (dropEff.unit === 'target' || unitsOnBoard[hexId].owner === activePlayer) &&
        hexId !== activeTurnUnitHex
      ) {
        const carried = unitsOnBoard[hexId];
        const casterHex = activeTurnUnitHex;
        const spots = getSurroundingHexes(casterHex).filter((h) => !unitsOnBoard[h]);
        if (spots.length === 0) {
          showNotification(`${activeAbility.name}: there is no empty tile around ${activeTurnUnit.card.name}.`);
          return;
        }
        if (isImmuneToNonDamageEffects(carried)) {
          showNotification(`${carried.card.name} is immune to non-damage effects right now, so it can't be placed.`);
          return;
        }
        setDropCarry({ instanceId: carried.instanceId, name: carried.card.name });
        showNotification(`${activeAbility.name}: click a highlighted empty tile around ${activeTurnUnit.card.name} to place ${carried.card.name} on.`);
        return;
      }

      // Subcase 3.01: Healing a friendly target (e.g. Soothing Sap, or Tree's Bounty used on a friendly unit)
      const friendlyHealEff: any = activeAbility.effects?.find((e: any) => e.type === 'heal' && e.target === 'friendlyTarget');
      const clickedUnit = unitsOnBoard[hexId];
      if (friendlyHealEff && clickedUnit && clickedUnit.owner === activePlayer) {
        if (clickedUnit.instanceId !== activeTurnUnit.instanceId && isImmuneToNonDamageEffects(clickedUnit)) {
          showNotification(`${clickedUnit.card.name} is immune to non-damage effects right now, so it can't be healed.`);
          return;
        }
        const healAmount = typeof friendlyHealEff.amount === 'number' ? friendlyHealEff.amount : 0;
        // "Deals 3 damage. Then, if the target is friendly, that unit heals 6 damage" (e.g. Sandwich Lob): a damage effect
        // with no enemy-only condition on an ability that can target either side hits the friendly unit first
        const friendlyHitEff: any =
          activeAbility.target === 'anyUnit' && clickedUnit.instanceId !== activeTurnUnit.instanceId
            ? activeAbility.effects?.find((e: any) => e.type === 'damage' && !e.if && typeof e.amount === 'number')
            : null;
        const hitAmount = friendlyHitEff ? friendlyHitEff.amount * (typeof friendlyHitEff.hits === 'number' ? friendlyHitEff.hits : 1) : 0;
        const hitAbsorbed = Math.min(clickedUnit.armour, hitAmount);
        const countersAfterHit = clickedUnit.damageCounters + hitAmount - hitAbsorbed;
        const killedByHit = hitAmount > 0 && countersAfterHit >= clickedUnit.card.hp;
        const healed = killedByHit ? 0 : Math.min(healAmount, countersAfterHit);
        const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
        const nextCounts = recordAbilityUse(activeTurnUnit.usedTurnCounts || {}, activeAbility);
        const casterHex = activeTurnUnitHex;
        setUnitsOnBoard((prev) => {
          let next = { ...prev };
          if (next[hexId] && hitAmount > 0) {
            if (killedByHit) {
              sendToGraveyard([next[hexId]]);
              delete next[hexId];
            } else {
              next[hexId] = { ...next[hexId], armour: next[hexId].armour - hitAbsorbed, damageCounters: countersAfterHit, tookDamageThisTurn: true };
              next = applyDamageEventsAndPassives(
                [{ hexId, damagedUnitOwner: clickedUnit.owner, damageAmount: hitAmount - hitAbsorbed }],
                next
              );
            }
          }
          if (next[hexId]) next[hexId] = { ...next[hexId], damageCounters: Math.max(0, next[hexId].damageCounters - healAmount) };
          if (next[casterHex]) next[casterHex] = { ...next[casterHex], currentAp: newAp, usedTurnCounts: nextCounts };
          if (killedByHit) checkVictory(next);
          return next;
        });
        playCardDrawSound();
        setActiveAbility(null);
        showNotification(
          `💚 ${activeTurnUnit.card.name} used ${activeAbility.name} on ${clickedUnit.card.name}: ${
            hitAmount > 0 ? `dealt ${hitAmount}${hitAbsorbed ? ` (${hitAbsorbed} to armour)` : ''}, ` : ''
          }${killedByHit ? `${clickedUnit.card.name} was defeated` : `healed ${healed} damage`}. (${cost} AP spent, ${newAp} AP remaining).`
        );
        if (cost > 0 && newAp <= 0) switchTurn(false);
        return;
      }

      // Subcase 3.02: "Move 1 tile. Then, if there is an enemy unit in the direction moved, deal N to it" (e.g. Leap Strike)
      if (
        !clickedUnit &&
        activeAbility.effects?.some((e: any) => e.type === 'damage' && e.target === 'enemyInDirectionMoved')
      ) {
        startMoveThenStrike(activeAbility, [hexId], 'direction');
        return;
      }
      // ...or "Move 1 tile. Then, deal N damage to a surrounding enemy unit" (e.g. Pouncing Arc)
      if (
        !clickedUnit &&
        activeAbility.effects?.some((e: any) => e.type === 'move' && e.target === 'self' && e.tile === 'target') &&
        activeAbility.effects?.some((e: any) => e.type === 'damage' && e.target === 'chosenEnemyInMeleeRange')
      ) {
        startMoveThenStrike(activeAbility, [hexId], 'choose');
        return;
      }

      // "Apply knockback N" with no damage (e.g. Gust of Wind): pushes the target straight away from this unit, at any
      // range the ability reaches
      const pushOnlyEff: any =
        !activeAbility.effects?.some((e: any) => e.type === 'damage') &&
        activeAbility.effects?.find((e: any) => e.type === 'knockback' && e.direction !== 'chosen');
      if (pushOnlyEff && clickedUnit) {
        const tiles = typeof pushOnlyEff.distance === 'number' ? pushOnlyEff.distance : 1;
        const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
        const nextCounts = recordAbilityUse(activeTurnUnit.usedTurnCounts || {}, activeAbility);
        const casterHex = activeTurnUnitHex;
        const caster = activeTurnUnit;
        const immune = isImmuneToKnockback(clickedUnit) || (clickedUnit.owner !== caster.owner && isImmuneToNonDamageEffects(clickedUnit));
        setUnitsOnBoard((prev) => {
          let next = { ...prev };
          if (next[casterHex]) next[casterHex] = { ...next[casterHex], currentAp: newAp, usedTurnCounts: nextCounts };
          if (immune || !next[hexId]) return next;
          const dest = getKnockbackDestination(casterHex, hexId, tiles, next);
          if (dest.tilesMoved > 0 && dest.finalHex !== hexId) {
            const u = next[hexId];
            delete next[hexId];
            next[dest.finalHex] = { ...u, hexId: dest.finalHex };
          }
          return applyKnockbackRiders(next, next[casterHex] || caster, clickedUnit.instanceId);
        });
        playCardDrawSound();
        setActiveAbility(null);
        showNotification(
          `${caster.card.name} used ${activeAbility.name} on ${clickedUnit.card.name}${immune ? `, but it can't be knocked back` : `: knockback ${tiles}`}. (${cost} AP spent, ${newAp} AP remaining).`
        );
        if (cost > 0 && newAp <= 0) switchTurn(false);
        return;
      }

      // "Place this unit on the tile behind the target" (e.g. Shadow Emergence)
      if (isPlaceBehindTargetAbility(activeAbility) && clickedUnit) {
        const behind = clickedUnit.owner === activePlayer ? null : getTileBehindFor(hexId, activePlayer);
        if (!behind || unitsOnBoard[behind]) {
          showNotification(`${activeAbility.name}: the tile behind ${clickedUnit.card.name} must be empty.`);
          return;
        }
        const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
        const nextCounts = recordAbilityUse(activeTurnUnit.usedTurnCounts || {}, activeAbility);
        const casterHex = activeTurnUnitHex;
        setUnitsOnBoard((prev) => {
          const u = prev[casterHex];
          if (!u) return prev;
          const next = { ...prev };
          delete next[casterHex];
          next[behind] = { ...u, hexId: behind, currentAp: newAp, usedTurnCounts: nextCounts };
          return next;
        });
        setActiveTurnUnitHex(behind);
        setSelectedHex(behind);
        playCardDrawSound();
        setActiveAbility(null);
        showNotification(`${activeTurnUnit.card.name} used ${activeAbility.name}: placed behind ${clickedUnit.card.name} on ${behind}. (${cost} AP spent, ${newAp} AP remaining).`);
        if (cost > 0 && newAp <= 0) switchTurn(false);
        return;
      }

      // "Place this unit on the target tile. If you place it directly behind an enemy, deal N damage to that enemy"
      // (e.g. Thunderstep): the enemy whose tile behind it (from its opponent's perspective) is where this unit lands
      const behindStrike: any = activeAbility.effects?.find((e: any) => e.type === 'damage' && e.target === 'enemyThisUnitIsBehind');
      if (
        behindStrike &&
        !clickedUnit &&
        activeAbility.effects?.some((e: any) => e.type === 'place' && e.target === 'self' && e.tile === 'target')
      ) {
        const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
        const nextCounts = recordAbilityUse(activeTurnUnit.usedTurnCounts || {}, activeAbility);
        const casterHex = activeTurnUnitHex;
        const victimHex = getSurroundingHexes(hexId).find((h) => {
          const u = unitsOnBoard[h];
          return u && u.owner !== activePlayer && getTileBehindUnit(h, u.owner) === hexId;
        });
        setUnitsOnBoard((prev) => {
          const u = prev[casterHex];
          if (!u) return prev;
          const next = { ...prev };
          delete next[casterHex];
          next[hexId] = { ...u, hexId, currentAp: newAp, usedTurnCounts: nextCounts };
          return next;
        });
        setActiveTurnUnitHex(hexId);
        setSelectedHex(hexId);
        playCardDrawSound();
        setActiveAbility(null);
        showNotification(
          `${activeTurnUnit.card.name} used ${activeAbility.name}: placed on ${hexId}${victimHex ? `, behind ${unitsOnBoard[victimHex].card.name}` : ''}. (${cost} AP spent, ${newAp} AP remaining).`
        );
        if (victimHex && typeof behindStrike.amount === 'number') {
          const strikeAbility = activeAbility;
          const victimId = unitsOnBoard[victimHex].instanceId;
          setUnitsOnBoard((prev) => {
            const h = Object.keys(prev).find((k) => prev[k].instanceId === victimId);
            return h ? resolvePassiveDamage(prev, [{ hex: h, amount: behindStrike.amount, source: strikeAbility.name }]) : prev;
          });
        }
        if (cost > 0 && newAp <= 0) switchTurn(false);
        return;
      }

      // Subcase 3.05: Range modification abilities (e.g. Broaden Search)
      if (isModifyRangeAbility(activeAbility)) {
        const targetUnit = unitsOnBoard[hexId];
        if (!targetUnit || targetUnit.owner !== activePlayer) {
          showNotification(`${activeAbility.name} must target a friendly unit.`);
          return;
        }
        if (targetUnit.instanceId !== activeTurnUnit.instanceId && isImmuneToNonDamageEffects(targetUnit)) {
          showNotification(`${targetUnit.card.name} is immune to non-damage effects right now, so ${activeAbility.name} can't affect it.`);
          return;
        }

        const rangeBonus = getModifyRangeAmount(activeAbility);
        const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
        const currentCounts = activeTurnUnit.usedTurnCounts || {};
        const newCounts = recordAbilityUse(currentCounts, activeAbility);

        setUnitsOnBoard((prev) => {
          const next = { ...prev };
          next[hexId] = {
            ...targetUnit,
            bonusRangeThisTurn: (targetUnit.bonusRangeThisTurn || 0) + rangeBonus
          };
          const caster = next[activeTurnUnitHex];
          if (caster) {
            next[activeTurnUnitHex] = {
              ...caster,
              currentAp: newAp,
              usedTurnCounts: newCounts,
              ...(hexId === activeTurnUnitHex
                ? { bonusRangeThisTurn: (caster.bonusRangeThisTurn || 0) + rangeBonus }
                : {})
            };
          }
          return next;
        });

        playCardDrawSound();
        setActiveAbility(null);
        showNotification(
          `🔭 ${activeTurnUnit.card.name} used ${activeAbility.name} on ${targetUnit.card.name} (+${rangeBonus} range to abilities this turn).`
        );

        if (cost > 0 && newAp <= 0) {
          switchTurn(false);
        }
        return;
      }

      // "Move any unit surrounding the target tile onto it" (e.g. Yanking Chain): { type: 'move', unit:
      // 'chosenUnitSurroundingTarget', tile: 'target' }. The empty tile first, then the unit (friend, foe or this one);
      // it is a move, so a unit that can't move (or can't be moved by others) stays out, and its move triggers apply
      const yankEff: any = activeAbility.effects?.find(
        (e: any) => e.type === 'move' && e.unit === 'chosenUnitSurroundingTarget' && e.tile === 'target'
      );
      if (yankEff) {
        if (unitsOnBoard[hexId]) {
          showNotification(`${activeAbility.name} must target an empty tile.`);
          return;
        }
        const yankAbility = activeAbility;
        const caster = activeTurnUnit;
        const candidates = getSurroundingHexes(hexId).filter((h) => {
          const u = unitsOnBoard[h];
          if (!u) return false;
          if (u.instanceId === caster.instanceId) return !isUnitMovementDisabled(u);
          if (cannotBeMovedByOthers(u) || isUnitMovementDisabled(u)) return false;
          return !(u.owner !== caster.owner && isImmuneToNonDamageEffects(u));
        });
        if (candidates.length === 0) {
          showNotification(`${yankAbility.name}: no unit surrounding ${hexId} can be moved onto it.`);
          return;
        }
        askCardChoice(
          {
            title: yankAbility.name,
            message: `Choose the unit surrounding ${hexId} to move onto it.`,
            player: activePlayer,
            board: 'tile',
            options: candidates.map((h) => ({ label: `${unitsOnBoard[h].card.name} (${h})`, value: h, hex: h }))
          },
          (from) => {
            const moving = unitsOnBoard[from];
            if (!moving) return;
            const newAp = Math.max(0, caster.currentAp - cost);
            const newCounts = recordAbilityUse(caster.usedTurnCounts || {}, yankAbility);
            setUnitsOnBoard((prev) => {
              const at = Object.keys(prev).find((k) => prev[k].instanceId === moving.instanceId);
              if (!at || prev[hexId]) return prev;
              let next = { ...prev };
              const u = next[at];
              delete next[at];
              next[hexId] = { ...u, hexId };
              const cHex = Object.keys(next).find((k) => next[k].instanceId === caster.instanceId);
              if (cHex) next[cHex] = { ...next[cHex], currentAp: newAp, usedTurnCounts: newCounts };
              next = applyMoveTriggers(next, u.instanceId, [hexId], at);
              checkVictory(next);
              return next;
            });
            playCardDrawSound();
            setActiveAbility(null);
            showNotification(`${caster.card.name} used ${yankAbility.name}: moved ${moving.card.name} onto ${hexId}. (${cost} AP spent, ${newAp} AP remaining).`);
            if (cost > 0 && newAp <= 0) switchTurn(false);
          }
        );
        return;
      }

      // Subcase 3.1: Token creation abilities, from their createToken effect (Stone Wall, Build Structure, Pitch Camp,
      // Mushroom Sprouting): the token comes from the card data's token list, and the effect's `if` limits how many of
      // yours may already be in play ('noFriendlyToken:X' = none, 'friendlyTokensAtMost:X:N' = N or fewer)
      const createTokenEff: any = activeAbility.effects?.find((e: any) => e.type === 'createToken');
      if (createTokenEff) {
        const tokenId: string = createTokenEff.token;
        const tokenDef = (cardsData.tokens || []).find((t) => t.id === tokenId);
        if (!tokenDef) {
          showNotification(`${activeAbility.name}: unknown token "${tokenId}".`);
          return;
        }
        const owned = Object.values(unitsOnBoard).filter((u) => u.owner === activePlayer && u.card.id === tokenId).length;
        const cond: string = typeof createTokenEff.if === 'string' ? createTokenEff.if : '';
        const atMost = cond.match(/^friendlyTokensAtMost:[^:]+:(\d+)$/);
        const maxAlreadyInPlay = cond.startsWith('noFriendlyToken:') ? 0 : atMost ? parseInt(atMost[1], 10) : Infinity;
        if (owned > maxAlreadyInPlay) {
          showNotification(
            maxAlreadyInPlay === 0
              ? `You already have a ${tokenDef.name} token in play! Only 1 can be in play at a time.`
              : `You already have ${owned} ${tokenDef.name} tokens in play (this needs ${maxAlreadyInPlay} or fewer).`
          );
          return;
        }

        // "Create an Illusory Wall token on each empty tile surrounding the target" (e.g. Stuck in a Box):
        // { tile: 'eachEmptyTileSurroundingTarget' }
        if (createTokenEff.tile === 'eachEmptyTileSurroundingTarget') {
          const spots = getSurroundingHexes(hexId).filter((h) => !unitsOnBoard[h]);
          const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
          const newCounts = recordAbilityUse(activeTurnUnit.usedTurnCounts || {}, activeAbility);
          const made: BattlefieldUnit[] = spots.map((h) => ({
            instanceId: newInstanceId(`token_${tokenId}`),
            card: { ...tokenDef, type: 'token' },
            owner: activePlayer,
            hexId: h,
            damageCounters: 0,
            armour: 0,
            currentAp: 0,
            promotedCards: []
          }));
          const casterHexNow = activeTurnUnitHex;
          setUnitsOnBoard((prev) => {
            const next = { ...prev };
            made.forEach((t) => {
              if (!next[t.hexId!]) next[t.hexId!] = t;
            });
            if (next[casterHexNow]) next[casterHexNow] = { ...next[casterHexNow], currentAp: newAp, usedTurnCounts: newCounts };
            return next;
          });
          playCardDrawSound();
          setActiveAbility(null);
          showNotification(
            `${activeTurnUnit.card.name} used ${activeAbility.name}: ${made.length > 0 ? `created ${made.length} ${tokenDef.name} token${made.length === 1 ? '' : 's'} around ${unitsOnBoard[hexId]?.card.name || hexId}` : `there was no empty tile around ${unitsOnBoard[hexId]?.card.name || hexId}`} (${cost === 0 ? 'Free' : `${cost} AP spent`}, ${newAp} AP remaining).`
          );
          askEnteringDirections(made, () => {
            if (cost > 0 && newAp <= 0) switchTurn(false);
          });
          return;
        }

        if (unitsOnBoard[hexId]) {
          showNotification("Tokens must be placed on an empty tile.");
          return;
        }

        // "Create an Illusory Wall token on each target tile" with 2 empty tile targets (e.g. Trickery of Light):
        // { count: N } on the createToken effect. The tiles are clicked one by one; once N are chosen (or every empty
        // tile in range is, if there are fewer), a token goes on each.
        const tokenCount: number = typeof createTokenEff.count === 'number' ? createTokenEff.count : 1;
        if (tokenTilesPicked.includes(hexId)) {
          showNotification(`${activeAbility.name}: choose a different empty tile.`);
          return;
        }
        const tokenHexes = [...tokenTilesPicked, hexId];
        const emptyInRange = abilityRangeHexes.filter((h) => !unitsOnBoard[h]).length;
        if (tokenHexes.length < Math.min(tokenCount, emptyInRange)) {
          setTokenTilesPicked(tokenHexes);
          showNotification(`${activeAbility.name}: tile ${tokenHexes.length} chosen. Choose another empty tile.`);
          return;
        }
        setTokenTilesPicked([]);

        const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
        const currentCounts = activeTurnUnit.usedTurnCounts || {};
        const newCounts = recordAbilityUse(currentCounts, activeAbility);

        const tokenUnits: BattlefieldUnit[] = tokenHexes.map((h) => ({
          instanceId: newInstanceId(`token_${tokenId}`),
          card: { ...tokenDef, type: 'token' },
          owner: activePlayer,
          hexId: h,
          damageCounters: 0,
          armour: 0,
          currentAp: 0,
          promotedCards: []
        }));
        const tokenUnit = tokenUnits[0];
        setUnitsOnBoard((prev) => {
          const next = { ...prev };
          tokenUnits.forEach((t) => {
            if (!next[t.hexId!]) next[t.hexId!] = t;
          });
          if (next[activeTurnUnitHex]) {
            next[activeTurnUnitHex] = {
              ...next[activeTurnUnitHex],
              currentAp: newAp,
              usedTurnCounts: newCounts
            };
          }
          return next;
        });

        playCardDrawSound();
        setActiveAbility(null);
        showNotification(
          `${activeTurnUnit.card.name} created ${tokenUnits.length > 1 ? `${tokenUnits.length} ${tokenUnit.card.name} tokens on ${tokenHexes.join(' and ')}` : `${tokenUnit.card.name} on ${hexId}`}! (${cost === 0 ? 'Free' : `${cost} AP spent`}, ${newAp} AP remaining).`
        );

        // (the turn waits for a direction to be chosen, e.g. Cyclone)
        askEnteringDirections(tokenUnits, () => {
          if (cost > 0 && newAp <= 0) switchTurn(false);
        });
        return;
      }

      // Subcase 3.2: Reinforce Structure (targets Obstructing Wall token)
      if (activeAbility.target === 'obstructingWall') {
        const wall = unitsOnBoard[hexId];
        if (!wall || wall.card.id !== 'obstructing_wall') {
          showNotification("Must target an Obstructing Wall token.");
          return;
        }
        const wallArmourEff: any = ((activeAbility.effects || []) as any[]).find((e: any) => e.type === 'armour');
        const wallGain: number = typeof wallArmourEff?.amount === 'number' ? wallArmourEff.amount : 0;
        const wallCap: number = typeof wallArmourEff?.cap === 'number' ? wallArmourEff.cap : Infinity;
        const newArmour = Math.min(wallCap, wall.armour + wallGain);
        const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
        const currentCounts = activeTurnUnit.usedTurnCounts || {};
        const newCounts = recordAbilityUse(currentCounts, activeAbility);

        setUnitsOnBoard((prev) => ({
          ...prev,
          [hexId]: {
            ...wall,
            armour: newArmour
          },
          [activeTurnUnitHex]: {
            ...activeTurnUnit,
            currentAp: newAp,
            usedTurnCounts: newCounts
          }
        }));

        playCardDrawSound();
        setActiveAbility(null);
        showNotification(
          `${activeTurnUnit.card.name} reinforced ${wall.card.name} on ${hexId} (+${wallGain} armour, now ${newArmour} armour).`
        );

        if (cost > 0 && newAp <= 0) {
          switchTurn(false);
        }
        return;
      }

      // Subcase 3.25: Reckless Leap
      // "Move this unit 2 tiles in the same direction for free. Then, this unit takes 3 damage."
      // "The effect of reckless leap should show a line of 2 tiles in each straight line direction, and clicking one should move the unit to that tile along the connecting ones before the 3 self damage is dealt."
      if (getStraightLeapDistance(activeAbility) !== null) {
        if (unitsOnBoard[hexId]) {
          showNotification(`${activeAbility.name} must land on an empty tile.`);
          return;
        }

        const allLines = getAllStraightLinesFromHex(activeTurnUnitHex);
        let connectingPath: string[] = [];
        for (const line of allLines) {
          const leapEff: any = ((activeAbility.effects || []) as any[]).find((e: any) => e.type === 'move');
        const twoTiles = line.slice(0, typeof leapEff?.distance === 'number' ? leapEff.distance : leapEff?.distance?.max ?? 1);
          const idx = twoTiles.indexOf(hexId);
          if (idx !== -1) {
            connectingPath = twoTiles.slice(0, idx + 1);
            break;
          }
        }

        if (connectingPath.length === 0) {
          showNotification(`${activeAbility.name} can only move up to ${getStraightLeapDistance(activeAbility)} tiles in a straight line direction.`);
          return;
        }

        const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
        const currentCounts = activeTurnUnit.usedTurnCounts || {};
        const newCounts = recordAbilityUse(currentCounts, activeAbility);

        const passives = getUnitPassives(activeTurnUnit);

        // Check moving through units (Break the Line: After moving through a unit, this unit gains 2 armour)
        let movedThroughUnit = false;
        if (connectingPath.length > 1) {
          for (let i = 0; i < connectingPath.length - 1; i++) {
            const midHex = connectingPath[i];
            if (unitsOnBoard[midHex]) {
              movedThroughUnit = true;
            }
          }
        }
        // "After moving over an enemy unit, this unit gains N armour" (e.g. Break the Line): trigger 'self.movedThroughUnit'
        const bonusArmour = movedThroughUnit ? getMovedThroughUnitArmour(passives) : 0;

        // Check scorched tile damage along the connecting path:
        // "units moving onto or off of a scorched tile take 4 damage"
        const isImmuneToScorch =
          isImmuneToScorchDamage(activeTurnUnit);

        let scorchDamage = 0;
        if (!isImmuneToScorch) {
          let prevHex = activeTurnUnitHex;
          for (const stepHex of connectingPath) {
            const fromScorched = isTileScorched(prevHex, unitsOnBoard, scorchedTiles);
            const toScorched = isTileScorched(stepHex, unitsOnBoard, scorchedTiles);
            if (fromScorched || toScorched) {
              scorchDamage += reduceNonAttackDamage(activeTurnUnit, 4);
            }
            prevHex = stepHex;
          }
        }

        // Apply scorch damage while moving along connecting tiles
        let currentArmour = activeTurnUnit.armour + bonusArmour;
        let currentCounters = activeTurnUnit.damageCounters;
        if (scorchDamage > 0) {
          let rem = scorchDamage;
          if (currentArmour > 0) {
            const abs = Math.min(currentArmour, rem);
            currentArmour -= abs;
            rem -= abs;
          }
          currentCounters += rem;
        }

        const defeatedByScorch = currentCounters >= activeTurnUnit.card.hp;

        // Move unit to destination tile FIRST ("move the unit to that tile along the connecting ones before the 3 self damage is dealt")
        const selfDmg = getAbilitySelfDamage(activeAbility, activeTurnUnit);
        let finalArmour = currentArmour;
        let finalCounters = currentCounters;
        let defeatedBySelfDmg = false;

        if (!defeatedByScorch) {
          // Unit reached target tile, now 3 self damage is dealt
          let remSelf = selfDmg;
          if (finalArmour > 0) {
            const abs = Math.min(finalArmour, remSelf);
            finalArmour -= abs;
            remSelf -= abs;
          }
          finalCounters += remSelf;
          defeatedBySelfDmg = finalCounters >= activeTurnUnit.card.hp;
        }

        const isDefeated = defeatedByScorch || defeatedBySelfDmg;

        setUnitsOnBoard((prev) => {
          const next = { ...prev };
          delete next[activeTurnUnitHex];
          if (isDefeated) {
            if (activeTurnUnit.card.type !== 'token') {
              if (activeTurnUnit.owner === 'player1') {
                setPlayer1Graveyard((g) => [...g, activeTurnUnit.card]);
              } else {
                setPlayer2Graveyard((g) => [...g, activeTurnUnit.card]);
              }
            }
          } else {
            const moveDir = getHexMovementDirection(activeTurnUnitHex, hexId);
            const nextMovedDirections =
              moveDir !== null
                ? [...(activeTurnUnit.movedDirectionsThisTurn || []), moveDir]
                : activeTurnUnit.movedDirectionsThisTurn || [];
            next[hexId] = {
              ...activeTurnUnit,
              hexId,
              armour: finalArmour,
              damageCounters: finalCounters,
              tookDamageThisTurn: true,
              currentAp: newAp,
              usedTurnCounts: newCounts,
              movedThisTurn: true,
              movedDirectionsThisTurn: nextMovedDirections,
              movesThisTurn: (activeTurnUnit.movesThisTurn || 0) + 1
            };
          }
          let finalMoveNext = next;
          const damageEvents: DamageEvent[] = [];
          if (scorchDamage > 0) {
            damageEvents.push({ hexId, damagedUnitOwner: activeTurnUnit.owner, damageAmount: scorchDamage });
          }
          if (!defeatedByScorch && selfDmg > 0) {
            damageEvents.push({ hexId, damagedUnitOwner: activeTurnUnit.owner, damageAmount: selfDmg, nonAttack: true });
          }
          if (damageEvents.length > 0) {
            finalMoveNext = applyDamageEventsAndPassives(damageEvents, next);
          }
          checkVictory(finalMoveNext);
          return finalMoveNext;
        });

        playCardDrawSound();
        setActiveAbility(null);

        if (defeatedByScorch) {
          setActiveTurnUnitHex(null);
          setSelectedHex(null);
          showNotification(
            `${activeTurnUnit.card.name} leaped along connecting tiles to ${hexId} via ${activeAbility.name}, but was defeated by scorched tiles (took ${scorchDamage} damage)!`
          );
          switchTurn(false);
          return;
        }
        if (!defeatedBySelfDmg) scorchTileLeftByMove(activeTurnUnit, activeTurnUnitHex, (activeTurnUnit.movesThisTurn || 0) + 1);

        const pathDesc = connectingPath.length > 1
          ? `along connecting tile ${connectingPath[0]} to ${hexId}`
          : `to ${hexId}`;
        const scorchNote = scorchDamage > 0 ? ` (took ${scorchDamage} scorched tile damage)` : '';
        // (a "while damaged, its attacks deal more" passive, e.g. Savage Grizzly's Enrage: damageBonus if 'self.hasDamage')
        const enragePassive = getUnitPassives(activeTurnUnit).find((p) =>
          ((p.effects || []) as any[]).some((e: any) => e.type === 'damageBonus' && e.if === 'self.hasDamage')
        );
        const enrageAmount: number =
          ((enragePassive?.effects || []) as any[]).find((e: any) => e.type === 'damageBonus' && e.if === 'self.hasDamage')?.amount ?? 0;
        const enrageNote = enragePassive ? ` (${enragePassive.name}: +${enrageAmount} damage per hit on attacks!)` : '';
        const defeatedNote = isDefeated ? ' (Defeated!)' : '';

        showNotification(
          `🐾 ${activeTurnUnit.card.name} moved ${pathDesc} via ${activeAbility.name}, then took ${selfDmg} self-damage!${scorchNote}${enrageNote}${defeatedNote} (${cost} AP spent).`
        );

        if (isDefeated) {
          setActiveTurnUnitHex(null);
          setSelectedHex(null);
          switchTurn(false);
          return;
        }

        setActiveTurnUnitHex(hexId);
        setSelectedHex(hexId);

        if (cost > 0 && newAp <= 0) {
          switchTurn(false);
        }
        return;
      }

      // Subcase 3.3: Abilities that put this unit on an empty target tile (Shade Step, Vanish, Runic Vanish)
      if (isSelfPlacementAbility(activeAbility)) {
        if (unitsOnBoard[hexId]) {
          showNotification("Must target an empty tile.");
          return;
        }
        // A move (not a place) is stopped by "cannot move" and counts as this unit moving (e.g. Spectral Retreat)
        const isMoveNotPlace = Boolean(activeAbility.effects?.some((e: any) => e.type === 'move' && e.target === 'self' && e.tile === 'target'));
        if (isMoveNotPlace && isUnitMovementDisabled(activeTurnUnit)) {
          showNotification(getMoveBlockedMessage(activeTurnUnit));
          return;
        }
        const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
        const currentCounts = activeTurnUnit.usedTurnCounts || {};
        const newCounts = recordAbilityUse(currentCounts, activeAbility);

        const selfDmg = getAbilitySelfDamage(activeAbility, activeTurnUnit);
        let finalArmour = activeTurnUnit.armour;
        let finalCounters = activeTurnUnit.damageCounters;
        if (selfDmg > 0) {
          let rem = selfDmg;
          if (finalArmour > 0) {
            const abs = Math.min(finalArmour, rem);
            finalArmour -= abs;
            rem -= abs;
          }
          finalCounters += rem;
        }
        const isDefeated = finalCounters >= activeTurnUnit.card.hp;

        // Self armour that comes with the placement (e.g. Runic Vanish: "This unit gains 2 armour")
        const placeArmourEff: any = activeAbility.effects?.find((e: any) => e.type === 'armour' && e.target === 'self');
        if (placeArmourEff && !isDefeated) {
          finalArmour =
            typeof placeArmourEff.upTo === 'number'
              ? Math.max(finalArmour, placeArmourEff.upTo)
              : finalArmour + (typeof placeArmourEff.amount === 'number' ? placeArmourEff.amount : 0);
        }
        const gainsReactImmunity = Boolean(
          activeAbility.effects?.some((e: any) => e.type === 'cannotBeTargeted' && e.target === 'self' && String(e.by || '').toLowerCase().includes('react'))
        );
        const becomesUntargetable = Boolean(
          activeAbility.effects?.some((e: any) => e.type === 'cannotBeTargeted' && e.target === 'self' && !e.by)
        );
        const placementEndsTurn =
          Boolean(activeAbility.effects?.some((e: any) => e.type === 'endTurn')) ||
          (activeAbility.text || '').toLowerCase().includes("unit's turn ends");

        setUnitsOnBoard((prev) => {
          const next = { ...prev };
          delete next[activeTurnUnitHex];
          if (isDefeated) {
            if (activeTurnUnit.card.type !== 'token') {
              if (activeTurnUnit.owner === 'player1') {
                setPlayer1Graveyard((g) => [...g, activeTurnUnit.card]);
              } else {
                setPlayer2Graveyard((g) => [...g, activeTurnUnit.card]);
              }
            }
          } else {
            // Runic Vanish: immune to react effects; Vanish: can't be targeted at all (both until the opponent's next turn ends)
            // Smokebomb Exit: a passive for a while
            next[hexId] = applySelfTimedPassives(applySelfUntargetable(
              applySelfReactImmunity(
                {
                  ...activeTurnUnit,
                  hexId,
                  armour: finalArmour,
                  damageCounters: finalCounters,
                  tookDamageThisTurn: activeTurnUnit.tookDamageThisTurn || selfDmg > 0,
                  currentAp: newAp,
                  usedTurnCounts: newCounts,
                  ...(isMoveNotPlace
                    ? {
                        movedThisTurn: true,
                        movesThisTurn: (activeTurnUnit.movesThisTurn || 0) + 1,
                        tilesMovedThisTurn: (activeTurnUnit.tilesMovedThisTurn || 0) + getHexDistance(activeTurnUnitHex, hexId)
                      }
                    : {})
                },
                activeAbility
              ),
              activeAbility
            ), activeAbility);
          }
          let finalMoveNext = isMoveNotPlace && !isDefeated ? applyMoveTriggers(next, activeTurnUnit.instanceId, [hexId], activeTurnUnitHex) : next;
          if (selfDmg > 0) {
            finalMoveNext = applyDamageEventsAndPassives(
              [{ hexId: activeTurnUnitHex, damagedUnitOwner: activeTurnUnit.owner, damageAmount: selfDmg, nonAttack: true }],
              next
            );
          }
          checkVictory(finalMoveNext);
          return finalMoveNext;
        });

        playCardDrawSound();
        setActiveAbility(null);
        showNotification(
          `${activeTurnUnit.card.name} moved to ${hexId} via ${activeAbility.name}${selfDmg > 0 ? ` and took ${selfDmg} self-damage` : ''}${
            placeArmourEff && !isDefeated ? ` (armour now ${finalArmour})` : ''
          }${gainsReactImmunity && !isDefeated ? "; it can't be targeted by enemy react effects until the end of your opponent's next turn" : ''}${
            becomesUntargetable && !isDefeated ? "; it can't be targeted until the end of your opponent's next turn" : ''
          }${
            !isDefeated
              ? ((activeAbility.effects || []) as any[])
                  .filter((e) => e.type === 'grantPassive' && e.target === 'self' && e.passive)
                  .map((e) => `; ${e.passive.name}: ${e.passive.text}`)
                  .join('')
              : ''
          }${placementEndsTurn && !isDefeated ? '. Its turn ends' : ''}${isDefeated ? ' (Defeated!)' : ''} (${cost} AP spent).`
        );

        if (isDefeated) {
          setActiveTurnUnitHex(null);
          setSelectedHex(null);
          switchTurn(false);
          return;
        }

        setActiveTurnUnitHex(hexId);
        setSelectedHex(hexId);

        // "Then, this unit and up to 1 surrounding friendly unit both armour up to 4" (e.g. Defender's Swoop): { type:
        // 'armour', target: 'chosenSurroundingFriendlyUnit', upTo, optional }. A friendly unit around where it landed (not
        // one immune to other units' non-damage effects); the turn waits for the choice.
        const endsAfterPlacement = placementEndsTurn || (cost > 0 && newAp <= 0);
        const giftArmour: any = activeAbility.effects?.find(
          (e: any) => e.type === 'armour' && e.target === 'chosenSurroundingFriendlyUnit' && typeof e.upTo === 'number'
        );
        const giftHexes = giftArmour
          ? getSurroundingHexes(hexId).filter(
              (h) =>
                h !== activeTurnUnitHex &&
                unitsOnBoard[h] &&
                unitsOnBoard[h].owner === activePlayer &&
                !isImmuneToNonDamageEffects(unitsOnBoard[h])
            )
          : [];
        if (giftArmour && giftHexes.length > 0) {
          const giftName = activeAbility.name;
          askCardChoice(
            {
              title: giftName,
              message: `Choose up to 1 friendly unit surrounding ${activeTurnUnit.card.name} to armour up to ${giftArmour.upTo} too.`,
              player: activePlayer,
              board: 'tile',
              options: [...giftHexes.map((h) => ({ label: `${unitsOnBoard[h].card.name} (${h})`, value: h, hex: h })), { label: 'None', value: '__none__' }]
            },
            (v) => {
              if (v !== '__none__') {
                const chosenId = unitsOnBoard[v]?.instanceId;
                setUnitsOnBoard((prev) => {
                  const h = Object.keys(prev).find((k) => prev[k].instanceId === chosenId);
                  return h ? { ...prev, [h]: { ...prev[h], armour: Math.max(prev[h].armour, giftArmour.upTo) } } : prev;
                });
                showNotification(`${giftName}: ${unitsOnBoard[v]?.card.name} armoured up to ${giftArmour.upTo}.`);
              }
              if (endsAfterPlacement) switchTurn(false);
            }
          );
          return;
        }
        // "This unit's turn ends" (e.g. Vanish)
        if (endsAfterPlacement) {
          switchTurn(false);
        }
        return;
      }
      // Subcase 3.35: Area attacks (tile or unit targeted)
      if (isAreaAttack(activeAbility)) {
        executeAreaAbility(activeAbility, hexId);
        return;
      }
      // Subcase 3.36: Self-targeting damage ability (e.g. Profane Insight clicked directly on caster's hex)
      if (hexId === activeTurnUnitHex && getAbilitySelfDamage(activeAbility) > 0) {
        const selfDmg = getAbilitySelfDamage(activeAbility, activeTurnUnit);
        let finalArmour = activeTurnUnit.armour;
        let finalCounters = activeTurnUnit.damageCounters;
        let rem = selfDmg;
        if (finalArmour > 0) {
          const abs = Math.min(finalArmour, rem);
          finalArmour -= abs;
          rem -= abs;
        }
        finalCounters += rem;
        const isDefeated = finalCounters >= activeTurnUnit.card.hp;

        const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
        const currentCounts = activeTurnUnit.usedTurnCounts || {};
        const newCounts = recordAbilityUse(currentCounts, activeAbility);

        let drewCard = false;
        const unitPassives = getUnitPassives(activeTurnUnit);
        // "Whenever this unit takes damage, draw N cards" (e.g. Sanguine Offering): trigger 'self.takesDamage', a draw effect
        const sanguine = unitPassives.find(
          (p) => p.trigger === 'self.takesDamage' && ((p.effects || []) as any[]).some((e: any) => e.type === 'draw' && typeof e.amount === 'number')
        );
        if (sanguine && canTriggerPassiveThisTurn(activeTurnUnit, sanguine)) {
          const pKey = sanguine.id || sanguine.name;
          newCounts[pKey] = (newCounts[pKey] || 0) + 1;
          const drawCount: number = ((sanguine.effects || []) as any[]).find((e: any) => e.type === 'draw').amount;
          for (let i = 0; i < drawCount; i++) drawCardForPlayer(activeTurnUnit.owner);
          healOnDraw(activeTurnUnit, drawCount);
          drewCard = true;
        }

        setUnitsOnBoard((prev) => {
          const next = { ...prev };
          if (isDefeated) {
            delete next[activeTurnUnitHex];
            if (activeTurnUnit.card.type !== 'token') {
              if (activeTurnUnit.owner === 'player1') {
                setPlayer1Graveyard((g) => [...g, activeTurnUnit.card]);
              } else {
                setPlayer2Graveyard((g) => [...g, activeTurnUnit.card]);
              }
            }
          } else {
            next[activeTurnUnitHex] = {
              ...activeTurnUnit,
              armour: finalArmour,
              damageCounters: finalCounters,
              tookDamageThisTurn: true,
              currentAp: newAp,
              usedTurnCounts: newCounts
            };
          }
          let finalSelfNext = next;
          if (selfDmg > 0) {
            finalSelfNext = applyDamageEventsAndPassives(
              [{ hexId: activeTurnUnitHex, damagedUnitOwner: activeTurnUnit.owner, damageAmount: selfDmg, nonAttack: true }],
              next
            );
          }
          checkVictory(finalSelfNext);
          return finalSelfNext;
        });

        playCardDrawSound();
        setActiveAbility(null);
        showNotification(
          `${activeTurnUnit.card.name} used ${activeAbility.name} and dealt ${selfDmg} damage to itself!${drewCard ? ' Sanguine Offering triggered (drew 1 card)!' : ''}${isDefeated ? ' (Defeated!)' : ''} (${cost === 0 ? 'Free' : `${cost} AP spent`}).`
        );

        if (isDefeated) {
          setActiveTurnUnitHex(null);
          setSelectedHex(null);
          switchTurn(false);
          return;
        }

        if (cost > 0 && newAp <= 0) {
          switchTurn(false);
        }
        return;
      }
      // Non-attack abilities that only put a "next turn" status on the target unit (e.g. Terrifying Roar)
      const isTargetStatusAbility =
        !activeAbility.effects?.some((e: any) => e.type === 'damage') &&
        Boolean(
          activeAbility.effects?.some(
            (e: any) =>
              (e.type === 'increaseActionCost' && e.target === 'target') ||
              // e.g. Tornado Sphere: "Your opponent cannot choose the target to take their next turn"
              (e.type === 'denyTurnSelection' && e.target !== 'self') ||
              // e.g. Induce Fear: the target gets Mindless during the opponent's next turn
              (e.type === 'giveMindless' && (e.target === 'hitUnit' || e.target === 'target'))
          )
        );
      if (isTargetStatusAbility) {
        const targetUnit = unitsOnBoard[hexId];
        if (!targetUnit) {
          showNotification(`${activeAbility.name}: click a unit to target.`);
          return;
        }
        if (targetUnit.instanceId !== activeTurnUnit.instanceId && isImmuneToNonDamageEffects(targetUnit)) {
          showNotification(`${targetUnit.card.name} is immune to non-damage effects right now.`);
          return;
        }
        const cost = getAbilityApCost(activeAbility);
        if (activeTurnUnit.currentAp < cost) {
          showNotification(`Not enough AP to use ${activeAbility.name} (Requires ${cost} AP, has ${activeTurnUnit.currentAp} AP).`);
          return;
        }
        const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
        const nextCounts = recordAbilityUse(activeTurnUnit.usedTurnCounts || {}, activeAbility);
        const updatedTarget = applyUseLimitStatuses(applyAbilityStatuses(targetUnit, activeAbility, lastTurnUnitIds, activeTurnUnit), activeAbility, false);
        setUnitsOnBoard((prev) => {
          const next = { ...prev, [hexId]: updatedTarget };
          const casterHex = activeTurnUnitHex;
          const caster = hexId === casterHex ? updatedTarget : prev[casterHex] || activeTurnUnit;
          next[casterHex] = { ...caster, currentAp: newAp, usedTurnCounts: nextCounts };
          return next;
        });
        playCardDrawSound();
        setActiveAbility(null);
        showNotification(
          `${activeTurnUnit.card.name} used ${activeAbility.name} on ${targetUnit.card.name}: ${
            activeAbility.effects?.some((e: any) => e.type === 'denyTurnSelection')
              ? "your opponent can't choose it to take their next turn unless it is their last non-token unit"
              : activeAbility.effects?.some((e: any) => e.type === 'giveMindless')
              ? "it is Mindless (can't use the Universal Draw Action) during your opponent's next turn"
              : 'if it takes its next turn, its first action costs 1 more AP'
          }. (${cost} AP spent, ${newAp} AP remaining).`
        );
        if (cost > 0 && newAp <= 0) {
          switchTurn(false);
        }
        return;
      }
      // "Use a 1AP or 2AP ability of the target as this ability for free" (e.g. Synaptic Link): pick one of the target's
      // (and the cards under it), then use it as a provider's free ability
      if (isTargetAbilityBorrower(activeAbility)) {
        const targetUnit = unitsOnBoard[hexId];
        if (!targetUnit || hexId === activeTurnUnitHex) {
          showNotification(`${activeAbility.name}: click a unit in range.`);
          return;
        }
        const cards = getBorrowableCards(activeAbility, targetUnit);
        const choices = getQualifyingPromotedAbilities(activeAbility, cards, activeTurnUnit);
        if (choices.length === 0) {
          showNotification(`${activeAbility.name}: ${targetUnit.card.name} has no ability it can use this way.`);
          return;
        }
        const parent = activeAbility;
        askCardChoice(
          {
            title: parent.name,
            message: `Choose an ability of ${targetUnit.card.name} to use as ${parent.name} for free.`,
            options: choices.map((c, i) => ({ label: `${c.ability.name} (${c.cardName})`, value: String(i) }))
          },
          (v) => {
            const pick = choices[parseInt(v, 10)];
            if (!pick) return;
            setActiveAbility(null);
            handlePromotedAbilitySelect(pick.ability, parent, cards);
          }
        );
        return;
      }
      // "Move the target unit 1 tile closer to this one if able" with no damage (e.g. Stage Hook): { type: 'pull',
      // target: 'hitUnit', distance, asMove: true }. A move: a unit that cannot move stays, and move triggers apply.
      const hookEff: any = activeAbility.effects?.find((e: any) => e.type === 'pull' && e.target === 'hitUnit');
      if (hookEff && !activeAbility.effects?.some((e: any) => e.type === 'damage')) {
        const targetUnit = unitsOnBoard[hexId];
        if (!targetUnit || hexId === activeTurnUnitHex) {
          showNotification(`${activeAbility.name}: click a unit in range.`);
          return;
        }
        const cost = getAbilityApCost(activeAbility);
        if (activeTurnUnit.currentAp < cost) {
          showNotification(`Not enough AP to use ${activeAbility.name} (Requires ${cost} AP, has ${activeTurnUnit.currentAp} AP).`);
          return;
        }
        const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
        const nextCounts = recordAbilityUse(activeTurnUnit.usedTurnCounts || {}, activeAbility);
        const blocked =
          (targetUnit.owner !== activePlayer && isImmuneToNonDamageEffects(targetUnit)) ||
          cannotBeMovedByOthers(targetUnit);
        const dest = blocked
          ? hexId
          : getPullDestination(activeTurnUnitHex, hexId, typeof hookEff.distance === 'number' ? hookEff.distance : 1, unitsOnBoard);
        const casterHex = activeTurnUnitHex;
        // "Then, if the target was moved this way and is now surrounding this unit, armour up to N" (e.g. Waxing Pull)
        const pullArmourEff: any = activeAbility.effects?.find(
          (e: any) => e.type === 'armour' && e.target === 'self' && e.if === 'pulledUnitNowSurroundingSelf' && typeof e.upTo === 'number'
        );
        const pullArmour = pullArmourEff && dest !== hexId && getHexDistance(casterHex, dest) === 1 ? pullArmourEff.upTo : 0;
        setUnitsOnBoard((prev) => {
          let next = { ...prev, [casterHex]: { ...prev[casterHex], currentAp: newAp, usedTurnCounts: nextCounts } };
          if (pullArmour > next[casterHex].armour) next[casterHex] = { ...next[casterHex], armour: pullArmour };
          if (dest !== hexId && next[hexId] && !next[dest]) {
            const u = next[hexId];
            delete next[hexId];
            next[dest] = { ...u, hexId: dest };
            if (hookEff.asMove) next = applyMoveTriggers(next, u.instanceId, [dest], hexId);
          }
          return next;
        });
        if (dest !== hexId) getPullLoots(activeTurnUnit, targetUnit).forEach((l) => triggerLoot(l.player, l.amount, l.title, activeTurnUnit.card.name));
        playCardDrawSound();
        setActiveAbility(null);
        showNotification(
          `${activeTurnUnit.card.name} used ${activeAbility.name}: ${
            dest !== hexId ? `moved ${targetUnit.card.name} to ${dest}` : `${targetUnit.card.name} couldn't be moved closer`
          }${pullArmour > activeTurnUnit.armour ? `, armoured up to ${pullArmour}` : ''}. (${cost} AP spent, ${newAp} AP remaining).`
        );
        if (cost > 0 && newAp <= 0) switchTurn(false);
        return;
      }
      // Subcase 3.38: Death Mark (Blight Phantom)
      if (abilityKind(activeAbility).targetMark) {
        const targetUnit = unitsOnBoard[hexId];
        if (!targetUnit) {
          showNotification(`You must click an enemy unit to place ${activeAbility.name}.`);
          return;
        }
        if (targetUnit.owner === activePlayer) {
          showNotification(`${activeAbility.name} must target an enemy unit.`);
          return;
        }
        if (isImmuneToNonDamageEffects(targetUnit)) {
          showNotification(`${targetUnit.card.name} is immune to non-damage effects right now, so it can't be marked.`);
          return;
        }
        const cost = getAbilityApCost(activeAbility);
        if (activeTurnUnit.currentAp < cost) {
          showNotification(`Not enough AP to use ${activeAbility.name} (Requires ${cost} AP, has ${activeTurnUnit.currentAp} AP).`);
          return;
        }
        const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
        const currentCounts = activeTurnUnit.usedTurnCounts || {};
        const nextCounts = recordAbilityUse(currentCounts, activeAbility);

        // (the damageBonus on the status it applies, e.g. "deal an additional 5 damage on the first hit")
        const markBonus: number =
          ((activeAbility.effects || []) as any[])
            .flatMap((e: any) => (e.type === 'applyStatus' ? e.effects || [] : []))
            .find((e: any) => e.type === 'damageBonus' && typeof e.amount === 'number')?.amount ?? 0;
        const updatedTarget: BattlefieldUnit = {
          ...targetUnit,
          deathMark: {
            casterInstanceId: activeTurnUnit.instanceId,
            casterOwner: activePlayer,
            bonusDamage: markBonus
          },
          statuses: targetUnit.statuses?.includes('death_mark')
            ? targetUnit.statuses
            : [...(targetUnit.statuses || []), 'death_mark']
        };

        setUnitsOnBoard((prev) => ({
          ...prev,
          [hexId]: updatedTarget,
          [activeTurnUnitHex]: {
            ...activeTurnUnit,
            currentAp: newAp,
            usedTurnCounts: nextCounts
          }
        }));

        playCardDrawSound();
        setActiveAbility(null);
        showNotification(
          `💀 ${activeTurnUnit.card.name} placed ${activeAbility.name} on ${targetUnit.card.name}! This turn, ${activeTurnUnit.card.name}'s attacks against that unit deal +${markBonus} damage on the first hit (does not stack). (${cost} AP spent, ${newAp} AP remaining).`
        );

        if (cost > 0 && newAp <= 0) {
          switchTurn(false);
        }
        return;
      }
      // Subcase 3.39: Echoing Incantation targeting empty tile
      const isEchoEmptyTarget =
        !unitsOnBoard[hexId] &&
        Boolean(
          (activeAbility as any).allowEmptyTileTarget
        );

      if (isEchoEmptyTarget) {
        const cost = getAbilityApCost(activeAbility);
        if (activeTurnUnit.currentAp < cost) {
          showNotification(
            `Not enough AP to use ${activeAbility.name} (Requires ${cost} AP, has ${activeTurnUnit.currentAp} AP).`
          );
          return;
        }

        const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
        const currentCounts = activeTurnUnit.usedTurnCounts || {};
        const nextCounts: Record<string, number> = { ...currentCounts };
        const keysToRecord = new Set<string>();
        if (activeAbility.id) keysToRecord.add(String(activeAbility.id));
        // The promoted ability used for free (its 1/Turn limit is per ability, across providers)
        if (activeAbility.promotedAbilityId) keysToRecord.add(freeUseKey(activeAbility.promotedAbilityId));
        if (activeAbility.name) keysToRecord.add(String(activeAbility.name));
        // A cost variant or provider executable also counts toward its base ability (unless the provider was already
        // recorded when it prepaid). The promoted ability's own id isn't recorded: using it for free through a
        // provider is one ability use (the provider), not two.
        if (typeof activeAbility.parentAbilityId === 'string' && !activeAbility.prepaidByParent) {
          keysToRecord.add(activeAbility.parentAbilityId);
        }
        if (activeAbility.id?.includes('__') && !(activeAbility.parentAbilityId && activeAbility.prepaidByParent)) {
          keysToRecord.add(activeAbility.id.split('__')[0]);
        }
        keysToRecord.forEach((k) => {
          nextCounts[k] = (nextCounts[k] || 0) + 1;
        });

        // Armour gain per AP spent or flat armour from ability
        let finalCasterArmour = activeTurnUnit.armour;
        const armourEff = activeAbility.effects?.find(
          (e: any) => e.type === 'armour' && (e.target === 'self' || !e.target)
        );
        if (armourEff) {
          if (
            typeof armourEff.amount === 'object' &&
            armourEff.amount !== null &&
            typeof (armourEff.amount as any).perAP === 'number'
          ) {
            finalCasterArmour += (armourEff.amount as any).perAP * getApSpent(activeAbility);
          } else if (typeof armourEff.amount === 'number') {
            finalCasterArmour += armourEff.amount;
          } else if (typeof armourEff.upTo === 'number') {
            finalCasterArmour = Math.max(finalCasterArmour, armourEff.upTo);
          }
        }

        // Apply recoil / self-damage if any
        const recoilMatch = activeAbility.text.match(/deals?\s+(\d+)\s+damage\s+to\s+itself/i);
        const selfDmg =
          recoilMatch && !isImmuneToOwnAbilityDamage(activeTurnUnit) ? parseInt(recoilMatch[1], 10) : getAbilitySelfDamage(activeAbility, activeTurnUnit);
        let casterCounters = activeTurnUnit.damageCounters;
        let casterTookDamage = false;
        if (selfDmg > 0) {
          casterTookDamage = true;
          let rem = selfDmg;
          if (finalCasterArmour > 0) {
            const abs = Math.min(finalCasterArmour, rem);
            finalCasterArmour -= abs;
            rem -= abs;
          }
          casterCounters += rem;
        }
        const casterDefeated = casterCounters >= activeTurnUnit.card.hp;

        // Cast as though an enemy unit was on that tile:
        // Leyline Invoker Volatile Hexes: "Whenever an attack from this unit deals damage to a unit, the tile that unit is on becomes scorched until the end of your opponent's next turn"
        const unitPassives = getUnitPassives(activeTurnUnit);
        const hasVolatileHexes = unitPassives.some((p) =>
          p.effects?.some((e: any) => e.type === 'scorchTile' && e.tile === 'damagedUnitTile')
        );

        const opponent: PlayerId = activePlayer === 'player1' ? 'player2' : 'player1';
        if (hasVolatileHexes) {
          setScorchedTiles((prev) => ({
            ...prev,
            [hexId]: {
              expiresOnTurnEndFor: opponent,
              casterPlayer: activePlayer
            }
          }));
        }

        setUnitsOnBoard((prev) => {
          const next = { ...prev };
          if (casterDefeated) {
            delete next[activeTurnUnitHex];
            if (activeTurnUnit.card.type !== 'token') {
              if (activeTurnUnit.owner === 'player1') {
                setPlayer1Graveyard((g) => [...g, activeTurnUnit.card]);
              } else {
                setPlayer2Graveyard((g) => [...g, activeTurnUnit.card]);
              }
            }
          } else {
            next[activeTurnUnitHex] = {
              ...activeTurnUnit,
              armour: finalCasterArmour,
              damageCounters: casterCounters,
              tookDamageThisTurn: activeTurnUnit.tookDamageThisTurn || casterTookDamage,
              currentAp: newAp,
              usedTurnCounts: nextCounts,
              attacksUsedThisTurn: (activeTurnUnit.attacksUsedThisTurn || 0) + 1
            };
          }
          let finalNext = next;
          if (selfDmg > 0) {
            finalNext = applyDamageEventsAndPassives(
              [{ hexId: activeTurnUnitHex, damagedUnitOwner: activeTurnUnit.owner, damageAmount: selfDmg, nonAttack: true }],
              next
            );
          }
          checkVictory(finalNext);
          return finalNext;
        });

        playCardDrawSound();
        setActiveAbility(null);
        const vhNote = hasVolatileHexes
          ? ` Volatile Hexes triggered: Tile ${hexId} is scorched until the end of opponent's next turn!`
          : '';
        showNotification(
          `${activeTurnUnit.card.name} cast ${activeAbility.name} on empty tile ${hexId}!${vhNote} (${cost} AP spent, ${newAp} AP remaining).`
        );

        if (casterDefeated) {
          setActiveTurnUnitHex(null);
          setSelectedHex(null);
          switchTurn(false);
          return;
        }

        if (cost > 0 && newAp <= 0) {
          switchTurn(false);
        }
        return;
      }
      // Subcase 3.4: Target unit attack execution
      let targetUnit = unitsOnBoard[hexId];
      if (targetUnit) {
        const isReactAbility =
          activeAbility.tags?.includes('react') ||
          Boolean((activeAbility as any).isReactEffect);
        if (isReactAbility && isImmuneToReactEffects(targetUnit)) {
          showNotification(`${targetUnit.card.name} cannot be targeted by react effects (Nightbound)!`);
          return;
        }

        // Same-target chains (e.g. Guard the Payload "against the target", Fend Off): the first attack locks the target
        if (activeAbility.inProviderChain && providerChain?.spec.sameTargetForAttacks) {
          if (providerChain.targetInstanceId && targetUnit.instanceId !== providerChain.targetInstanceId) {
            showNotification(`${providerChain.parent.name}: every attack must target ${providerChain.targetName || 'the same unit'}.`);
            return;
          }
          if (!providerChain.targetInstanceId) {
            const lockedId = targetUnit.instanceId;
            const lockedName = targetUnit.card.name;
            setProviderChain((c) => (c ? { ...c, targetInstanceId: lockedId, targetName: lockedName } : c));
          }
        }

        // "The second hit may target a different unit" (e.g. Cloven Crash): ask first, if another enemy is in range
        const splitHitEff: any = activeAbility.effects?.find(
          (e: any) => e.type === 'damage' && e.secondHitMayTargetDifferentUnit
        );
        const splitDecided =
          splitHitDecisionRef.current?.hexId === hexId && splitHitDecisionRef.current?.abilityId === activeAbility.id;
        if (splitHitEff && !splitDecided && targetUnit.owner !== activeTurnUnit.owner) {
          const { minRange, maxRange } = getEffectiveAbilityRange(activeAbility, activeTurnUnit);
          const candidates = getHexesInRange(activeTurnUnitHex, minRange, maxRange).filter((h) => {
            const u = unitsOnBoard[h];
            return h !== hexId && u && u.owner !== activeTurnUnit.owner && !isUntargetableBy(u, activePlayer);
          });
          if (candidates.length > 0) {
            setSplitHitPrompt({ hexId, abilityName: activeAbility.name, targetName: targetUnit.card.name, candidates });
            return;
          }
        }
        if (splitDecided) splitHitDecisionRef.current = null;

        // Attacker's optional knockback from the provider (e.g. Deny Entry, Repulsion Spell): ask before resolving.
        // Skipped when the attack already knocks back on its own.
        const attackKbDecision =
          attackKnockbackDecisionRef.current?.hexId === hexId && attackKnockbackDecisionRef.current?.abilityId === activeAbility.id
            ? attackKnockbackDecisionRef.current
            : null;
        // Optional extra knockback from the attacker's passives (e.g. Sendoff: "you may have it apply 1 additional tile")
        const providerOptionalKb = getProviderOptionalKnockback(activeAbility, activeTurnUnit);
        // The attack's own conditional knockback (e.g. Disembowel: "If this attack is made from behind ... you may have it
        // apply knockback 1"): automatic when not optional, otherwise offered when its condition holds
        const conditionalKb = getAbilityOptionalKnockbackEffect(activeAbility);
        // "If this is the second time this attack is used on the same unit in a turn" (e.g. Defensive Thrash)
        const usedOnTargetBefore = (activeTurnUnit.usedOnTargets?.[String(activeAbility.baseAbilityId || activeAbility.id)] || []).includes(
          targetUnit.instanceId
        );
        // A condition this doesn't know never applies the knockback
        const conditionalKbHolds =
          !!conditionalKb &&
          (!conditionalKb.if ||
            (conditionalKb.if === 'thisAbilityUsedOnTargetEarlierThisTurn'
              ? usedOnTargetBefore
              : evalAttackerCondition(
                  conditionalKb.if,
                  activeTurnUnit,
                  isAttackFromBehind(activeTurnUnitHex, hexId, targetUnit.owner, activeAbility)
                ) === true));
        const ownOptionalKb = conditionalKbHolds && conditionalKb!.optional ? conditionalKb!.distance : 0;
        const ownKbTiles =
          getAbilityKnockbackTiles(activeAbility) || (conditionalKbHolds && !conditionalKb!.optional ? conditionalKb!.distance : 0);
        // (a straight-line attack pushes its target on along the line, from however far away, e.g. Perforation: away from the
        // tile before it)
        const shotLine =
          ownKbTiles > 0 && isStraightLineAbility(activeAbility)
            ? getAllStraightLinesFromHex(activeTurnUnitHex).find((l) => l.includes(hexId))
            : undefined;
        const lineKbOrigin = shotLine && shotLine.indexOf(hexId) > 0 ? shotLine[shotLine.indexOf(hexId) - 1] : null;
        const ownKbApplies =
          ownKbTiles > 0 &&
          (activeAbility.tags?.includes('melee') || getHexDistance(activeTurnUnitHex, hexId) === 1 || Boolean(lineKbOrigin));
        const extraKb = getAttackerExtraKnockback(activeTurnUnit);
        if (
          !attackKbDecision &&
          targetUnit.owner !== activeTurnUnit.owner &&
          !activeTurnUnit.cannotInflictKnockbackNextOwnTurn
        ) {
          const options: { label: string; tiles: number }[] = [];
          if (ownKbApplies && extraKb.optional > 0) {
            // The attack knocks back anyway: choose whether to add the extra tiles
            const base = ownKbTiles + extraKb.automatic;
            options.push({ label: `Knockback ${base}`, tiles: base });
            options.push({ label: `Knockback ${base + extraKb.optional}`, tiles: base + extraKb.optional });
          } else if (!ownKbTiles && (providerOptionalKb > 0 || ownOptionalKb > 0)) {
            // The provider may add knockback (Deny Entry, Repulsion Spell, Dirty Blow), or the attack's own optional one
            const base = Math.max(providerOptionalKb, ownOptionalKb) + extraKb.automatic;
            options.push({ label: 'No knockback', tiles: 0 });
            options.push({ label: `Knockback ${base}`, tiles: base });
            if (extraKb.optional > 0) options.push({ label: `Knockback ${base + extraKb.optional}`, tiles: base + extraKb.optional });
          }
          if (options.length > 1) {
            const extraNote = extraKb.optional > 0 ? ` ${extraKb.sources.join(' & ')} may add ${extraKb.optional} more.` : '';
            setAttackKnockbackPrompt({
              hexId,
              abilityName: activeAbility.name,
              targetName: targetUnit.card.name,
              message: `Choose how far ${activeAbility.name} knocks back ${targetUnit.card.name}.${extraNote}`,
              options
            });
            return;
          }
        }

        // Attacks that resolve as written (e.g. Silencing Strike): react effects don't interrupt or trigger,
        // and no passive (attacker's, target's, or a third unit's) changes or reacts to it
        // ...and a target that can't use react effects right now (e.g. after Jolting Bite), or against an attacker whose
        // passive stops them (e.g. Vacuum Strike: a melee attack from the tile behind the target)
        const attackFromBehind = isAttackFromBehind(activeTurnUnitHex, hexId, targetUnit.owner, activeAbility);
        const passiveStopsReacts = getUnitPassives(activeTurnUnit).some((p) =>
          (p.effects || []).some(
            (e: any) =>
              e.type === 'cannotUseReacts' &&
              e.target === 'target' &&
              (!e.if || evalAttackerCondition(e.if, activeTurnUnit, attackFromBehind) === true) &&
              isMeleeAttackAbility(activeAbility)
          )
        );
        const skipsReacts = ignoresReactEffects(activeAbility) || !canUseReactEffects(targetUnit) || passiveStopsReacts;
        const skipsPassives = ignoresPassives(activeAbility);
        if (skipsPassives) {
          suppressPassivesFor([activeTurnUnit.instanceId, targetUnit.instanceId]);
          setPassiveSuppressionTick((t) => t + 1);
        }

        // Optional knockback immunity (e.g. Hold the Gate): the defending player chooses before the attack resolves,
        // then this same click is replayed with their answer
        const knockbackDecision = knockbackDecisionRef.current?.hexId === hexId ? knockbackDecisionRef.current : null;
        knockbackDecisionRef.current = null;
        const optionalKbPassive = getOptionalKnockbackImmunityPassive(targetUnit, activePlayer);
        if (optionalKbPassive && targetUnit.owner !== activeTurnUnit.owner && !activeTurnUnit.cannotInflictKnockbackNextOwnTurn) {
          let pendingKbTiles = ownKbTiles;
          if (attackKbDecision?.apply) pendingKbTiles = Math.max(pendingKbTiles, attackKbDecision.tiles);
          const pendingKbMelee =
            activeAbility.tags?.includes('melee') ||
            getHexDistance(activeTurnUnitHex, hexId) === 1 ||
            Boolean(attackKbDecision?.originHex || lineKbOrigin);
          if (pendingKbTiles > 0 && pendingKbMelee) {
            if (!knockbackDecision) {
              setKnockbackChoicePending({
                hexId,
                defender: targetUnit.owner,
                unitName: targetUnit.card.name,
                passive: optionalKbPassive,
                attackerName: activeTurnUnit.card.name,
                abilityName: activeAbility.name,
                tiles: pendingKbTiles
              });
              // Flip the camera to the defending player's perspective while they decide
              setBoardYaw(targetUnit.owner === 'player1' ? 0 : 180);
              return;
            }
            if (knockbackDecision.useImmunity) {
              targetUnit = applyOptionalKnockbackImmunity(targetUnit, optionalKbPassive);
              showNotification(`${targetUnit.card.name} used ${optionalKbPassive.name}: immune to knockback until the end of this turn.`);
            }
          }
        }

        const cost = getAbilityApCost(activeAbility);
        const targetDist = getHexDistance(activeTurnUnitHex, hexId);
        const isRanged =
          activeAbility.tags?.includes('ranged') ||
          targetDist > 1 ||
          activeAbility.text?.toLowerCase().includes('ranged') ||
          Boolean(activeAbility.range && Math.max(...activeAbility.range) > 1 && !activeAbility.tags?.includes('melee'));
        const isAttack =
          activeAbility.tags?.includes('attack') ||
          activeAbility.tags?.includes('melee') ||
          activeAbility.tags?.includes('ranged') ||
          activeAbility.text?.toLowerCase().includes('deal') ||
          activeAbility.text?.toLowerCase().includes('damage') ||
          Boolean(activeAbility.effects && activeAbility.effects.some((e: any) => e.type === 'damage')) ||
          isStraightLineAbility(activeAbility);

        const isFriendlyTarget = targetUnit.owner === activeTurnUnit.owner;
        const isFeedingFrenzy = isFriendlyTarget && hasFeedingFrenzy(activeTurnUnit);

        let flawlessParryPrevented = 0;

        // Check Flawless Parry (Skirmish Captain):
        // "The next time this unit would take damage from an attack until the end of your opponent's next turn,
        // prevent up to 4 damage. Then, if the attacker is within range 1, reflect the attack back at them. This unit's turn ends."
        if (!isFriendlyTarget && isAttack && !skipsReacts && targetUnit.reflectStance?.preventUpTo !== undefined) {
          const hitStructure = getAbilityHitStructure(activeAbility, activeTurnUnit, targetUnit);
          let incomingHits: AttackHit[] = [];
          if (getFalloffDamageBase(activeAbility) !== null) {
            const tilesBetween = Math.max(0, targetDist - 1);
            incomingHits = [{ hitIndex: 1, damage: Math.max(0, (getFalloffDamageBase(activeAbility) ?? 0) - tilesBetween) }];
          } else if (hitStructure.isMultiHit && hitStructure.hits.length > 0) {
            incomingHits = hitStructure.hits;
          } else {
            let rawDmg = 5;
            const match =
              activeAbility.text.match(/deal[s]?\s+(\d+)\s+damage/i) ||
              activeAbility.text.match(/deal[s]?\s+(?:up\s+to\s+)?(\d+)/i) ||
              activeAbility.text.match(/(\d+)\s+damage/i);
            if (match) rawDmg = parseInt(match[1], 10);
            if (hitStructure.hits && hitStructure.hits.length > 0) {
              incomingHits = hitStructure.hits;
            } else {
              incomingHits = [{ hitIndex: 1, damage: rawDmg }];
            }
          }

          const rawIncomingDamage = incomingHits.reduce((sum, h) => sum + h.damage, 0);

          if (rawIncomingDamage > 0) {
            let parryLeft = targetUnit.reflectStance.preventUpTo;
            const reducedHits = incomingHits.map((h) => {
              const cut = Math.min(parryLeft, h.damage);
              parryLeft -= cut;
              flawlessParryPrevented += cut;
              return { ...h, damage: Math.max(0, h.damage - cut) };
            });

            // Target consumes the react stance
            targetUnit = {
              ...targetUnit,
              reflectStance: null
            };

            const attackerInRange1 = targetDist <= 1;
            const attackerCanBeReflected = attackerInRange1 && !isImmuneToReactEffects(activeTurnUnit);

            if (attackerCanBeReflected) {
              // Attacker is in range 1 and not Nightbound: Reflect attack back at attacker, and target takes reduced damage
              const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
              const currentCounts = activeTurnUnit.usedTurnCounts || {};
              const nextCounts = { ...currentCounts };
              const keysToRecord = new Set<string>();
              if (activeAbility.id) keysToRecord.add(String(activeAbility.id));
              // The promoted ability used for free (its 1/Turn limit is per ability, across providers)
              if (activeAbility.promotedAbilityId) keysToRecord.add(freeUseKey(activeAbility.promotedAbilityId));
              if (activeAbility.name) keysToRecord.add(String(activeAbility.name));
              if (typeof activeAbility.parentAbilityId === 'string') {
                keysToRecord.add(activeAbility.parentAbilityId);
              }
              if (activeAbility.id?.includes('__')) {
                activeAbility.id.split('__').forEach((p) => keysToRecord.add(p));
              }
              keysToRecord.forEach((k) => {
                nextCounts[k] = (nextCounts[k] || 0) + 1;
              });

              // 1. Target unit takes reduced damage
              const targetExec = executeSequentialHits(
                reducedHits,
                targetUnit.armour,
                targetUnit.damageCounters,
                targetUnit.card.hp,
                activeAbility.id,
                {
                  attacker: activeTurnUnit,
                  target: targetUnit,
                  ability: activeAbility,
                  attackerHex: activeTurnUnitHex,
                  targetHex: hexId,
                  unitsOnBoard
                }
              );
              const targetDamageDealt = targetExec.hitResults.reduce((sum, h) => sum + h.damage, 0);
              const targetDefeated = targetExec.isDefeated;

              // 2. Attacker takes reflected attack
              const reflectedExec = executeSequentialHits(
                incomingHits,
                activeTurnUnit.armour,
                activeTurnUnit.damageCounters,
                activeTurnUnit.card.hp,
                activeAbility.id,
                {
                  attacker: targetUnit,
                  target: activeTurnUnit,
                  ability: activeAbility,
                  attackerHex: hexId,
                  targetHex: activeTurnUnitHex,
                  unitsOnBoard
                }
              );
              const attackerDamageDealt = reflectedExec.hitResults.reduce((sum, h) => sum + h.damage, 0);
              const attackerDefeated = reflectedExec.isDefeated;

              // Knockback handling on attacker if ability has knockback and attacker survived
              let knockbackTiles = getAbilityKnockbackTiles(activeAbility);

              const isMeleeOrRange1 = activeAbility.tags?.includes('melee') || targetDist === 1;
              let attackerFinalHex = activeTurnUnitHex;
              if (knockbackTiles > 0 && isMeleeOrRange1 && !attackerDefeated && !targetUnit.cannotInflictKnockbackNextOwnTurn) {
                const isImmune = isImmuneToKnockback(activeTurnUnit);
                if (!isImmune) {
                  const kbDest = getKnockbackDestination(hexId, activeTurnUnitHex, knockbackTiles, unitsOnBoard);
                  attackerFinalHex = kbDest.finalHex;
                }
              }

              playCardDrawSound();
              const nextBoard = { ...unitsOnBoard };

              if (targetDefeated) {
                delete nextBoard[hexId];
                if (targetUnit.card.type !== 'token') {
                  if (targetUnit.owner === 'player1') setPlayer1Graveyard((g) => [...g, targetUnit.card]);
                  else setPlayer2Graveyard((g) => [...g, targetUnit.card]);
                }
              } else {
                nextBoard[hexId] = {
                  ...targetUnit,
                  armour: targetExec.finalArmour,
                  damageCounters: targetExec.finalDamageCounters
                };
              }

              if (attackerDefeated) {
                delete nextBoard[activeTurnUnitHex];
                if (activeTurnUnit.card.type !== 'token') {
                  if (activeTurnUnit.owner === 'player1') setPlayer1Graveyard((g) => [...g, activeTurnUnit.card]);
                  else setPlayer2Graveyard((g) => [...g, activeTurnUnit.card]);
                }
              } else {
                if (attackerFinalHex !== activeTurnUnitHex) {
                  delete nextBoard[activeTurnUnitHex];
                }
                nextBoard[attackerFinalHex] = {
                  ...activeTurnUnit,
                  hexId: attackerFinalHex,
                  armour: reflectedExec.finalArmour,
                  damageCounters: reflectedExec.finalDamageCounters,
                  currentAp: newAp,
                  usedTurnCounts: nextCounts
                };
              }
              const reflectKnocked =
                knockbackTiles > 0 && isMeleeOrRange1 && !attackerDefeated && !targetUnit.cannotInflictKnockbackNextOwnTurn;
              if (reflectKnocked) Object.assign(nextBoard, noteKnockback(nextBoard, activeTurnUnit.instanceId));

              const damageEvents: DamageEvent[] = [];
              if (attackerDamageDealt > 0) {
                damageEvents.push({ hexId: activeTurnUnitHex, damagedUnitOwner: activeTurnUnit.owner, damageAmount: attackerDamageDealt });
              }
              if (targetDamageDealt > 0) {
                damageEvents.push({ hexId, damagedUnitOwner: targetUnit.owner, damageAmount: targetDamageDealt });
              }
              let finalBoard = nextBoard;
              if (damageEvents.length > 0) {
                finalBoard = applyDamageEventsAndPassives(damageEvents, nextBoard);
              }

              setUnitsOnBoard(finalBoard);
              setActiveAbility(null);

              showNotification(
                `⚔️ FLAWLESS PARRY! ${targetUnit.card.name} prevented ${flawlessParryPrevented} damage and reflected ${activeAbility.name} back at ${activeTurnUnit.card.name}! (${targetDamageDealt > 0 ? `${targetUnit.card.name} took ${targetDamageDealt} damage${targetDefeated ? ' - Defeated!' : ''}. ` : ''}${attackerDamageDealt} damage dealt to ${activeTurnUnit.card.name}${attackerDefeated ? ' - Defeated!' : ''}).`
              );

              if (attackerDefeated || targetDefeated) {
                if (attackerDefeated) setActiveTurnUnitHex(null);
                checkVictory(finalBoard);
                if (attackerDefeated) switchTurn(false);
                else if (cost > 0 && newAp <= 0) switchTurn(false);
              } else if (cost > 0 && newAp <= 0) {
                switchTurn(false);
              }
              return;
            }
          }
        }

        const triggersReflect =
          Boolean(!isFriendlyTarget &&
          isAttack &&
          !skipsReacts &&
          targetUnit.reflectStance &&
          targetUnit.reflectStance.preventUpTo === undefined &&
          (targetUnit.reflectStance.triggerType === 'all' ||
            (targetUnit.reflectStance.triggerType === 'ranged' && isRanged) ||
            (targetUnit.reflectStance.triggerType === 'range1' && targetDist === 1)));

        if (triggersReflect) {
          const newAp = Math.max(0, activeTurnUnit.currentAp - cost);

          // Record 1/Turn usage for attacker
          const currentCounts = activeTurnUnit.usedTurnCounts || {};
          const nextCounts = { ...currentCounts };
          const keysToRecord = new Set<string>();
          if (activeAbility.id) keysToRecord.add(String(activeAbility.id));
          // The promoted ability used for free (its 1/Turn limit is per ability, across providers)
          if (activeAbility.promotedAbilityId) keysToRecord.add(freeUseKey(activeAbility.promotedAbilityId));
          if (activeAbility.name) keysToRecord.add(String(activeAbility.name));
          if (typeof activeAbility.parentAbilityId === 'string') {
            keysToRecord.add(activeAbility.parentAbilityId);
          }
          if (activeAbility.id?.includes('__')) {
            activeAbility.id.split('__').forEach((p) => keysToRecord.add(p));
          }
          keysToRecord.forEach((k) => {
            nextCounts[k] = (nextCounts[k] || 0) + 1;
          });

          // Target unit consumes reflect stance
          const updatedTarget: BattlefieldUnit = {
            ...targetUnit,
            reflectStance: targetUnit.reflectStance?.once ? null : targetUnit.reflectStance
          };

          if (isImmuneToReactEffects(activeTurnUnit)) {
            const finalReflectBoard = {
              ...unitsOnBoard,
              [hexId]: updatedTarget,
              [activeTurnUnitHex]: {
                ...activeTurnUnit,
                currentAp: newAp,
                usedTurnCounts: nextCounts,
                attacksUsedThisTurn: (activeTurnUnit.attacksUsedThisTurn || 0) + 1
              }
            };
            setUnitsOnBoard(finalReflectBoard);
            setActiveAbility(null);
            showNotification(
              `🪞 REFLECT! ${targetUnit.card.name}'s ${targetUnit.reflectStance?.sourceAbilityName || 'Reflect'} triggered, but ${activeTurnUnit.card.name} is Nightbound (cannot be targeted by react effects)! No damage dealt to ${activeTurnUnit.card.name}.`
            );
            if (cost > 0 && newAp <= 0) switchTurn(false);
            return;
          }

          // Target unit immediately casts the SAME ability back at the attacker!
          const hitStructure = getAbilityHitStructure(activeAbility, targetUnit, activeTurnUnit);
          let hitsToExecute: AttackHit[] = [];
          if (getFalloffDamageBase(activeAbility) !== null) {
            const tilesBetween = Math.max(0, targetDist - 1);
            hitsToExecute = [{ hitIndex: 1, damage: Math.max(0, (getFalloffDamageBase(activeAbility) ?? 0) - tilesBetween) }];
          } else if (hitStructure.isMultiHit) {
            hitsToExecute = hitStructure.hits;
          } else {
            let rawDmg = 5;
            const match =
              activeAbility.text.match(/deal[s]?\s+(\d+)\s+damage/i) ||
              activeAbility.text.match(/deal[s]?\s+(?:up\s+to\s+)?(\d+)/i) ||
              activeAbility.text.match(/(\d+)\s+damage/i);
            if (match) rawDmg = parseInt(match[1], 10);
            if (hitStructure.hits && hitStructure.hits.length > 0) {
              hitsToExecute = hitStructure.hits;
            } else {
              hitsToExecute = [{ hitIndex: 1, damage: rawDmg }];
            }
          }

          const reflectedExec = executeSequentialHits(
            hitsToExecute,
            activeTurnUnit.armour,
            activeTurnUnit.damageCounters,
            activeTurnUnit.card.hp,
            activeAbility.id,
            {
              attacker: targetUnit,
              target: activeTurnUnit,
              ability: activeAbility,
              attackerHex: hexId,
              targetHex: activeTurnUnitHex,
              unitsOnBoard
            }
          );

          const attackerDamageDealt = reflectedExec.hitResults.reduce((sum, h) => sum + h.damage, 0);
          const attackerDefeated = reflectedExec.isDefeated;

          // Knockback handling on attacker if ability has knockback and attacker survived
          let knockbackTiles = getAbilityKnockbackTiles(activeAbility);

          const isMeleeOrRange1 = activeAbility.tags?.includes('melee') || targetDist === 1;
          let attackerFinalHex = activeTurnUnitHex;
          if (knockbackTiles > 0 && isMeleeOrRange1 && !attackerDefeated && !targetUnit.cannotInflictKnockbackNextOwnTurn) {
            const isImmune = isImmuneToKnockback(activeTurnUnit);

            if (!isImmune) {
              const kbDest = getKnockbackDestination(hexId, activeTurnUnitHex, knockbackTiles, unitsOnBoard);
              attackerFinalHex = kbDest.finalHex;
            }
          }

          playCardDrawSound();

          const nextBoard = { ...unitsOnBoard };
          nextBoard[hexId] = updatedTarget;

          if (attackerDefeated) {
            delete nextBoard[activeTurnUnitHex];
            if (activeTurnUnit.card.type !== 'token') {
              if (activeTurnUnit.owner === 'player1') {
                setPlayer1Graveyard((g) => [...g, activeTurnUnit.card]);
              } else {
                setPlayer2Graveyard((g) => [...g, activeTurnUnit.card]);
              }
            }
          } else {
            if (attackerFinalHex !== activeTurnUnitHex) {
              delete nextBoard[activeTurnUnitHex];
            }
            nextBoard[attackerFinalHex] = {
              ...activeTurnUnit,
              hexId: attackerFinalHex,
              armour: reflectedExec.finalArmour,
              damageCounters: reflectedExec.finalDamageCounters,
              currentAp: newAp,
              usedTurnCounts: nextCounts
            };
          }
          if (knockbackTiles > 0 && isMeleeOrRange1 && !attackerDefeated && !targetUnit.cannotInflictKnockbackNextOwnTurn) {
            Object.assign(nextBoard, noteKnockback(nextBoard, activeTurnUnit.instanceId));
          }

          let finalReflectBoard = nextBoard;
          if (attackerDamageDealt > 0) {
            finalReflectBoard = applyDamageEventsAndPassives(
              [{ hexId: activeTurnUnitHex, damagedUnitOwner: activeTurnUnit.owner, damageAmount: attackerDamageDealt }],
              nextBoard
            );
          }

          setUnitsOnBoard(finalReflectBoard);
          setActiveAbility(null);

          showNotification(
            `🪞 REFLECT! ${targetUnit.card.name}'s ${targetUnit.reflectStance?.sourceAbilityName || 'Reflect'} reflected ${activeAbility.name} back at ${activeTurnUnit.card.name}! (${attackerDamageDealt} damage dealt to ${activeTurnUnit.card.name}${attackerDefeated ? ' - Defeated!' : ''}).`
          );

          if (attackerDefeated) {
            setActiveTurnUnitHex(null);
            checkVictory(finalReflectBoard);
            switchTurn(false);
          } else if (cost > 0 && newAp <= 0) {
            switchTurn(false);
          }
          return;
        }
        // Every hit bypasses armour (e.g. Coup de Grace without Slow Venom on the target): see attackBypassesAllArmour
        const coupBypass = attackBypassesAllArmour(activeAbility, targetUnit);
        // "Hits again for 4 damage to the target and all enemy units surrounding it" (e.g. Shield Bash & Cleave): the
        // damage effect with area 'targetAndEnemyUnitsSurroundingTarget', dealt to the surrounding enemies
        // (also "Deals 5 damage, and 2 damage to all enemy units surrounding the target", e.g. Electric Baton: a damage
        // effect with area 'otherEnemyUnitsSurroundingTarget')
        const cleaveEff: any = ((activeAbility.effects || []) as any[]).find(
          (e: any) =>
            e.type === 'damage' && (e.area === 'targetAndEnemyUnitsSurroundingTarget' || e.area === 'otherEnemyUnitsSurroundingTarget')
        );
        // ("...if this is the first time this ability has been used this turn", e.g. Rigged Shot: the provider's first use,
        // { if: 'thisAbilityNotUsedEarlierThisTurn' } on its rider)
        const cleaveUsesBefore = (() => {
          const key = String(activeAbility.parentAbilityId || activeAbility.baseAbilityId || activeAbility.id);
          const n = activeTurnUnit.usedTurnCounts?.[key] || 0;
          return activeAbility.parentAbilityId && activeAbility.prepaidByParent ? Math.max(0, n - 1) : n;
        })();
        const cleaveHolds = !cleaveEff?.if || (cleaveEff.if === 'thisAbilityNotUsedEarlierThisTurn' && cleaveUsesBefore === 0);
        const cleaveDamage: number = cleaveHolds && typeof cleaveEff?.amount === 'number' ? cleaveEff.amount : 0;
        // "If the target is not on a tile surrounding this unit, you may place it on an empty tile surrounding this unit"
        // (e.g. Tentacle Drag): a place effect { unit: 'hitUnit', tile: 'chosenEmptySurroundingSelf' }
        const placesHitUnitAroundSelf = ((activeAbility.effects || []) as any[]).some(
          (e: any) => e.type === 'place' && e.unit === 'hitUnit' && e.tile === 'chosenEmptySurroundingSelf'
        );

        // Check for ability effects that remove armour from target prior to damage calculation
        let armourRemovedBeforeAttack = 0;
        let effectiveTargetArmour = targetUnit.armour;

        if (coupBypass) {
          effectiveTargetArmour = 0;
        } else {
          // "Remove up to N armour from the target" / "Remove all armour" first (e.g. Rip and Tear, Shield Bash & Cleave,
          // Telekinetic Rend): its removeArmour effect
          const rmEffect = activeAbility.effects?.find((e: any) => e.type === 'removeArmour');
          if (rmEffect) {
            const maxRm = rmEffect.amount === 'all' ? targetUnit.armour : (typeof rmEffect.amount === 'number' ? rmEffect.amount : 0);
            armourRemovedBeforeAttack = Math.min(maxRm, targetUnit.armour);
            effectiveTargetArmour = Math.max(0, targetUnit.armour - armourRemovedBeforeAttack);
          }
        }

        // Immune to other units' non-damage effects, friendly or enemy (e.g. Machine Heart): armour removal happens
        // before any damage, so it is blocked unless the target already took damage this turn
        const targetImmuneBeforeHit =
          targetUnit.instanceId !== activeTurnUnit.instanceId && isImmuneToNonDamageEffects(targetUnit);
        if (targetImmuneBeforeHit && armourRemovedBeforeAttack > 0) {
          armourRemovedBeforeAttack = 0;
          effectiveTargetArmour = coupBypass ? 0 : targetUnit.armour;
        }

        // "When targeted" scry passives (e.g. Preemptive Counter): the armour comes before the damage; the owner's
        // look at their deck happens once the attack is done (it can't change the attack, so the order is the same)
        const targetedScry =
          !isFriendlyTarget && !isFeedingFrenzy ? getTargetedScryPassive(targetUnit, isMeleeAttackAbility(activeAbility), turnCount) : null;
        if (targetedScry && targetedScry.armour > 0 && !coupBypass) {
          effectiveTargetArmour += targetedScry.armour;
        }
        // Armour a surrounding friendly unit shares with the target (e.g. Battered Shield): used after its own
        const attackBypassesArmour = Boolean(
          activeAbility.effects?.some((e: any) => e.type === 'damage' && e.bypassArmour)
        );
        const sharedArmourInfo =
          coupBypass || isFeedingFrenzy || attackBypassesArmour ? null : getUsableArmour(unitsOnBoard, hexId);
        const sharedArmourAmount = sharedArmourInfo ? sharedArmourInfo.total - sharedArmourInfo.own : 0;
        effectiveTargetArmour += sharedArmourAmount;
        let sharedArmourLost = 0;

        const attackOptions: AttackExecutionOptions = {
          attacker: activeTurnUnit,
          target: { ...targetUnit, armour: effectiveTargetArmour },
          ability: activeAbility,
          attackerHex: activeTurnUnitHex,
          targetHex: hexId,
          unitsOnBoard,
          scorchedTiles,
          // "If no armour was removed this way" (e.g. Rip and Tear)
          armourRemovedBeforeAttack
        };

        // Multi-hit and damage determination:
        const hitStructure = getAbilityHitStructure(
          activeAbility,
          activeTurnUnit,
          { ...targetUnit, armour: effectiveTargetArmour },
          attackOptions
        );

        let damage = 5;
        let newArmour = effectiveTargetArmour;
        let newDamageCounters = targetUnit.damageCounters;
        let isDefeated = false;
        let multiHitRecords: import('./utils/attackLogic').HitExecutionRecord[] = [];

        let hitsToExecute: AttackHit[] = [];

        // Damage formulas (armour removed, this unit's armour, extra hits...) all come from the hit structure, which reads
        // the card data (see getAbilityHitStructure)
        if (
          activeAbility.effects?.some((e: any) => e.type === 'damage' && e.amount?.formula === 'armourRemoved' && typeof e.amount?.plus === 'number')
        ) {
          // "Then deal 2 damage plus 1 damage for each armour removed this way" (e.g. Dissolving Spit):
          // { type: 'damage', amount: { formula: 'armourRemoved', plus: 2 } }
          const spitEff: any = activeAbility.effects!.find((e: any) => e.type === 'damage' && e.amount?.formula === 'armourRemoved');
          hitsToExecute = [
            {
              hitIndex: 1,
              damage: spitEff.amount.plus + armourRemovedBeforeAttack,
              conditionalNote: `${spitEff.amount.plus} + ${armourRemovedBeforeAttack} (armour removed)`
            }
          ];
          applyAttackerBonusPassives(hitsToExecute, activeAbility, activeTurnUnit, targetUnit, {
            attacker: activeTurnUnit,
            target: targetUnit,
            ability: activeAbility,
            attackerHex: activeTurnUnitHex,
            targetHex: hexId,
            unitsOnBoard
          });
        } else if (getFalloffDamageBase(activeAbility) !== null) {
          // Full Bore: deals less damage equal to the number of tiles between this unit and the unit hit (N - tilesBetween)
          const targetDist = getHexDistance(activeTurnUnitHex, hexId);
          const tilesBetween = Math.max(0, targetDist - 1);
          damage = Math.max(0, (getFalloffDamageBase(activeAbility) ?? 0) - tilesBetween);
          hitsToExecute = [{ hitIndex: 1, damage }];
        } else if (hitStructure.hits.length > 0) {
          hitsToExecute = hitStructure.hits;
        } else {
          // Fallback single-hit attack
          const match =
            activeAbility.text.match(/deal[s]?\s+(\d+)\s+damage/i) ||
            activeAbility.text.match(/deal[s]?\s+(?:up\s+to\s+)?(\d+)/i) ||
            activeAbility.text.match(/(\d+)\s+damage/i);
          if (match) damage = parseInt(match[1], 10);
          // Card-data driven: "if this unit already used this attack on the target this turn, deal additional damage"
          const repeatMod = ((activeAbility.effects as any[]) || [])
            .flatMap((e: any) => e.modifiers || [])
            .find((m: any) => m.if === 'thisAbilityUsedOnTargetEarlierThisTurn' && typeof m.addAmount === 'number');
          if (
            repeatMod &&
            (activeTurnUnit.usedOnTargets?.[String(activeAbility.id)] || []).includes(targetUnit.instanceId)
          ) {
            damage += repeatMod.addAmount;
          }
          hitsToExecute = [{ hitIndex: 1, damage }];
        }

        // If Flawless Parry was triggered by an attack outside Range 1, apply the damage prevention:
        if (flawlessParryPrevented > 0) {
          let leftParry = flawlessParryPrevented;
          hitsToExecute = hitsToExecute.map((h) => {
            const cut = Math.min(leftParry, h.damage);
            leftParry -= cut;
            return { ...h, damage: Math.max(0, h.damage - cut) };
          });
        }
        // "The next time that unit would take damage from an attack, prevent up to N of that damage" (e.g. Moonlight Ward)
        let wardPrevented = 0;
        if (!isFriendlyTarget && targetUnit.attackWard && hitsToExecute.some((h) => h.damage > 0)) {
          let leftWard = targetUnit.attackWard.amount;
          hitsToExecute = hitsToExecute.map((h) => {
            const cut = Math.min(leftWard, h.damage);
            leftWard -= cut;
            wardPrevented += cut;
            return { ...h, damage: h.damage - cut };
          });
          showNotification(`🌙 ${targetUnit.attackWard.source} prevented ${wardPrevented} damage to ${targetUnit.card.name}.`);
          targetUnit = { ...targetUnit, attackWard: undefined };
        }

        let exec = executeSequentialHits(
          hitsToExecute,
          effectiveTargetArmour,
          targetUnit.damageCounters,
          targetUnit.card.hp,
          activeAbility.id,
          attackOptions
        );
        // Ready Stance: prevent up to 7 damage from a melee attack and deal that much back
        let readyStanceTriggered = false;
        let readyStancePrevented = 0;
        if (!isFeedingFrenzy && !skipsReacts && targetUnit.readyStance && (activeAbility.tags?.includes('melee') || targetUnit.readyStance.anyAttack)) {
          readyStanceTriggered = true;
          let left = targetUnit.readyStance.preventUpTo;
          const reducedHits = hitsToExecute.map((h, i) => {
            const dealt = exec.hitResults[i]?.damage ?? 0;
            const cut = Math.min(left, dealt);
            left -= cut;
            return { ...h, damage: Math.max(0, h.damage - cut) };
          });
          readyStancePrevented = targetUnit.readyStance.preventUpTo - left;
          if (readyStancePrevented > 0) {
            exec = executeSequentialHits(
              reducedHits,
              effectiveTargetArmour,
              targetUnit.damageCounters,
              targetUnit.card.hp,
              activeAbility.id,
              attackOptions
            );
          }
        }
        const readyStanceReturn = isImmuneToReactEffects(activeTurnUnit) ? 0 : readyStancePrevented;
        newArmour = exec.finalArmour;
        if (sharedArmourAmount > 0) {
          // The target's own armour goes first; the rest of the armour lost comes off the sharing unit
          const ownPool = effectiveTargetArmour - sharedArmourAmount;
          const lost = Math.max(0, effectiveTargetArmour - newArmour);
          const ownLost = Math.min(ownPool, lost);
          sharedArmourLost = Math.min(sharedArmourAmount, lost - ownLost);
          newArmour = ownPool - ownLost;
        }
        if (coupBypass) newArmour = targetUnit.armour + (targetedScry?.armour || 0);
        newDamageCounters = exec.finalDamageCounters;
        isDefeated = exec.isDefeated;
        multiHitRecords = exec.hitResults;
        damage = exec.hitResults.reduce((sum, h) => sum + h.damage, 0);
        // Retaliation passives, handled like Ready Stance's return damage (e.g. Reflective Armour: "When targeted by a
        // ranged attack, this unit deals 3 damage to the attacker"; Hot to the Touch when a melee attack damaged it):
        // works at any range, and react immunity doesn't stop it
        const retaliation = isFeedingFrenzy
          ? { amount: 0, sources: [] as string[] }
          : getTargetedRetaliation(targetUnit, !isMeleeAttackAbility(activeAbility), damage > 0, {
              distance: targetDist,
              attacker: activeTurnUnit,
              rawFirstHit: hitsToExecute[0]?.damage,
              armourLost: Math.max(0, effectiveTargetArmour - sharedArmourAmount - newArmour)
            });
        // "Remove up to that much armour from the attacking unit" when a melee attack damages it (e.g. Corrosive Sludge)
        const armourStrip =
          isFeedingFrenzy || isFriendlyTarget ? null : getAttackerArmourStrip(targetUnit, isMeleeAttackAbility(activeAbility), damage);
        const retaliationReturn = retaliation.amount;
        // Feeding Frenzy turns the hit into a heal: a non-damage effect, so an immune ally (Machine Heart) isn't healed
        if (isFeedingFrenzy && targetImmuneBeforeHit) {
          newArmour = targetUnit.armour;
          newDamageCounters = targetUnit.damageCounters;
          isDefeated = false;
        }

        // Effects after the hits: a non-damage immunity (Machine Heart) only still holds if this attack dealt no damage
        const targetImmuneAfterHit = targetImmuneBeforeHit && damage === 0;
        // e.g. Silencing Strike: a unit that took damage (armour included) has no passive until its owner's next turn ends
        const targetSilenced = !isFeedingFrenzy && damage > 0 && activeAbility.effects?.some((e: any) => e.type === 'removePassives');
        const targetAfterStanceBase = readyStanceTriggered ? { ...targetUnit, readyStance: null } : targetUnit;
        // Record "the first time each turn" for a targeted scry passive (e.g. Preemptive Counter)
        const targetAfterStance = targetedScry
          ? {
              ...targetAfterStanceBase,
              passiveTurnMarks: { ...(targetAfterStanceBase.passiveTurnMarks || {}), [targetedScry.key]: turnCount }
            }
          : targetAfterStanceBase;
        const venomTarget = markDamageCapUsed(
          targetImmuneAfterHit
            ? targetAfterStance
            : applyUseLimitStatuses(
                applyRemovePassives(
                  applyAbilityStatuses(
                    withAttackStatuses(targetAfterStance, activeTurnUnit, multiHitRecords),
                    activeAbility,
                    lastTurnUnitIds,
                    activeTurnUnit
                  ),
                  activeAbility,
                  Boolean(targetSilenced)
                ),
                activeAbility,
                !isFeedingFrenzy && damage > 0
              ),
          exec.damageCapKey
        );

        const newAp = Math.max(0, activeTurnUnit.currentAp - cost);

        // Knockback functionality ONLY on melee or range 1 abilities
        // (a conditional knockback the attacker chose to apply comes in through attackKbDecision below)
        let knockbackTiles = ownKbTiles;
        const kbAny = activeAbility.effects?.find((e: any) => e.type === 'knockback') as Record<string, any> | undefined;

        // Attacker chose the provider's optional knockback; a ranged one pushes away from the drawn path's last step
        attackKnockbackDecisionRef.current = null;
        // (the chosen distance already includes the attacker's extra tiles, e.g. Sendoff)
        if (attackKbDecision?.apply) knockbackTiles = Math.max(knockbackTiles, attackKbDecision.tiles);
        else if (!attackKbDecision && knockbackTiles > 0) knockbackTiles += extraKb.automatic;
        // A waiting next-attack buff that knocks back on the last hit (e.g. Unstoppable Charge)
        const buffKnockback = activeTurnUnit.nextAttackBonus?.knockbackOnLastHit || 0;
        if (buffKnockback > 0) knockbackTiles = Math.max(knockbackTiles, buffKnockback);
        // A second melee attack on the same unit this turn knocks it back (e.g. Burst Through)
        if (isMeleeAttackAbility(activeAbility) && hasAttackedUnitThisTurn(activeTurnUnit, targetUnit.instanceId)) {
          knockbackTiles = Math.max(knockbackTiles, getSecondMeleeAttackKnockback(activeTurnUnit));
        }
        // "All melee attacks apply knockback 1 to this unit if it is the target" (e.g. Extreme Bounciness)
        if (isMeleeAttackAbility(activeAbility)) {
          knockbackTiles = Math.max(knockbackTiles, getMeleeTargetedSelfKnockback(targetUnit));
        }
        const knockbackOriginHex = attackKbDecision?.originHex || lineKbOrigin || activeTurnUnitHex;

        const isMeleeOrRange1 =
          activeAbility.tags?.includes('melee') ||
            getHexDistance(activeTurnUnitHex, hexId) === 1 ||
            Boolean(attackKbDecision?.originHex || lineKbOrigin);
        let knockbackDestination: { finalHex: string; tilesMoved: number; blockedCount: number } | null = null;
        let extraBlockedDamage = 0;

        if (!isFeedingFrenzy && knockbackTiles > 0 && isMeleeOrRange1 && !isDefeated && !activeTurnUnit.cannotInflictKnockbackNextOwnTurn) {
          const isImmune = isImmuneToKnockback(targetUnit) || targetImmuneAfterHit;

          if (!isImmune) {
            knockbackDestination = getKnockbackDestination(knockbackOriginHex, hexId, knockbackTiles, unitsOnBoard);
            if (knockbackDestination.blockedCount > 0 && kbAny?.onEachBlockedTile && typeof kbAny.onEachBlockedTile.amount === 'number') {
              extraBlockedDamage = knockbackDestination.blockedCount * kbAny.onEachBlockedTile.amount;
            }
          }
        }

        // A secondary hit on the unit on the next tile in the chosen straight direction (data: a damage effect targeting
        // 'unitOnNextTileInDirection'; no current card has one since Full Bore lost its splash)
        let secondaryHit: { hexId: string; damage: number } | null = null;
        if (activeAbility.effects?.some((e: any) => e.type === 'damage' && e.target === 'unitOnNextTileInDirection')) {
          const pSrc = parseHexId(activeTurnUnitHex);
          const pTgt = parseHexId(hexId);
          const targetDist = getHexDistance(activeTurnUnitHex, hexId);
          if (pSrc && pTgt && targetDist > 0) {
            const cSrc = offsetToCube(pSrc.col, pSrc.rowIdx);
            const cTgt = offsetToCube(pTgt.col, pTgt.rowIdx);
            const dq = Math.round((cTgt.q - cSrc.q) / targetDist);
            const dr = Math.round((cTgt.r - cSrc.r) / targetDist);
            const nextQ = cTgt.q + dq;
            const nextR = cTgt.r + dr;
            const { col, rowNum } = cubeToOffset(nextQ, nextR);
            if (col >= 0 && col < 8 && rowNum >= 1 && rowNum <= 6) {
              const secHex = toHexId(col, rowNum);
              if (unitsOnBoard[secHex]) {
                secondaryHit = { hexId: secHex, damage: Math.ceil(damage / 2) };
              }
            }
          }
        }
        // Heals the attacker gets from this attack, before any recoil: first-attack heal per hit (e.g. Bloodrush,
        // counted with the shared attack counter), per hit of a melee attack (e.g. Draining Touch), and the first
        // damage it deals each turn (e.g. Burn Fuel)
        const attackerPassives = getUnitPassives(activeTurnUnit);
        const firstAttackHeal = getFirstAttackHealPerHit(activeTurnUnit);
        const drainingHeal =
          !isFeedingFrenzy && isMeleeAttackAbility(activeAbility) ? getMeleeAttackHeal(activeTurnUnit) : null;
        const firstDamageHeal = !isFeedingFrenzy && damage > 0 ? getFirstDamageHeal(activeTurnUnit, turnCount) : null;
        // The attack's own self heal (e.g. Red Thirst: "Heal 3 damage from this unit"; Overgrowth Spores: equal to the
        // total damage dealt)
        const abilityHealEff: any = activeAbility.effects?.find((e: any) => e.type === 'heal' && e.target === 'self');
        // ({ if: 'damageDealt' }: "If this attack deals damage, heal 2 damage from this unit", e.g. Purple Siphon)
        const abilityHeal =
          !abilityHealEff ||
          isFeedingFrenzy ||
          (abilityHealEff.if === 'damageDealt' && !(damage > 0)) ||
          // ({ if: 'targetKilled' }: "If this attack kills the target, heal 3 damage", e.g. Gel Reaper)
          (abilityHealEff.if === 'targetKilled' && !isDefeated)
            ? 0
            : abilityHealEff.amount === 'totalDamageDealt'
            ? damage
            : typeof abilityHealEff.amount === 'number'
            ? abilityHealEff.amount
            : 0;
        const attackHealSources = [
          firstAttackHeal ? { name: firstAttackHeal.name, amount: firstAttackHeal.perHit * multiHitRecords.length } : null,
          drainingHeal ? { name: drainingHeal.name, amount: meleeAttackHealFor(drainingHeal, multiHitRecords.length) } : null,
          firstDamageHeal ? { name: firstDamageHeal.name, amount: firstDamageHeal.amount } : null,
          abilityHeal > 0 ? { name: activeAbility.name, amount: abilityHeal } : null
        ].filter((h): h is { name: string; amount: number } => Boolean(h && h.amount > 0));
        const bloodrushHeal = attackHealSources.reduce((sum, h) => sum + h.amount, 0);
        playCardDrawSound();

        const selfDamage = getAbilitySelfDamage(activeAbility, activeTurnUnit);
        const totalRecoil = selfDamage + readyStanceReturn + retaliationReturn;
        // Passives that armour this unit whenever it attacks (e.g. Steal Plate); the armour comes before any recoil
        const onAttackArmour = getOnAttackSelfArmour(activeTurnUnit, targetUnit.armour > 0);
        let casterDefeated = false;
        let casterCountersAfterDamage = activeTurnUnit.damageCounters;
        let attackFinalAp = newAp;
        let lootTriggerAmount = 0;
        let lootTriggerTitle = '';
        let extraAttackLoots: { amount: number; title: string; player: PlayerId }[] = [];
        let twinFuryActive = false;
        let twinFuryFollowUp: { amount: number; range: number; name: string } = { amount: 0, range: 1, name: '' };
        let defLootTriggered = false;
        let noxiousBurstVictims: BattlefieldUnit[] = [];
        // "When this unit becomes the target of a melee attack" token passives (e.g. Spirits' Protection)
        if (!isFriendlyTarget && isMeleeAttackAbility(activeAbility)) {
          offerMeleeTargetedTokens(targetUnit.instanceId);
        }
        // An ability that locks itself for its user's next turn (e.g. Overload Gemstone), or a borrowed copy of one
        const selfLock = getSelfLockOf(activeTurnUnit, String(activeAbility.parentAbilityId || activeAbility.id));
        const isOverloadGemstone = Boolean(selfLock);

        // (run at once, not on the next render: the code after this reads what it works out, e.g. the loots its
        // passives trigger (Short Fuse, Iron Clout...), the attacker's AP left and whether the attacker died)
        flushSync(() => setUnitsOnBoard((prev) => {
          let next = { ...prev };
          const currentCounts = activeTurnUnit.usedTurnCounts || {};
          const nextCounts = { ...currentCounts };

          // Record 1/Turn usage for the active ability and any parent/promoted keys
          const keysToRecord = new Set<string>();
          if (activeAbility.id) keysToRecord.add(String(activeAbility.id));
          // The promoted ability used for free (its 1/Turn limit is per ability, across providers)
          if (activeAbility.promotedAbilityId) keysToRecord.add(freeUseKey(activeAbility.promotedAbilityId));
          if (activeAbility.name) keysToRecord.add(String(activeAbility.name));
          if (typeof activeAbility.parentAbilityId === 'string') {
            keysToRecord.add(activeAbility.parentAbilityId);
          }
          if (activeAbility.id?.includes('__')) {
            activeAbility.id.split('__').forEach((p) => keysToRecord.add(p));
          }
          keysToRecord.forEach((k) => {
            nextCounts[k] = (nextCounts[k] || 0) + 1;
          });

          let bonusAp = 0;
          // Check for 1/Turn kill passives like Terrifying Executioner's Bloodlust
          if (isDefeated) {
            const unitPassives = getUnitPassives(activeTurnUnit);
            const bloodlustPassive = unitPassives.find(
              (p) => p.trigger === 'self.killsEnemyUnit' && (p.effects || []).some((e: any) => e.type === 'gainAP')
            );
            if (bloodlustPassive && canTriggerPassiveThisTurn(activeTurnUnit, bloodlustPassive)) {
              bonusAp = ((bloodlustPassive.effects || []) as any[]).find((e: any) => e.type === 'gainAP')?.amount ?? 0;
              const pKey = bloodlustPassive.id || bloodlustPassive.name;
              nextCounts[pKey] = (nextCounts[pKey] || 0) + 1;
            }
          }

          // Deduct AP from attacking unit (plus any bonus AP from 1/Turn passives)
          const finalAp = newAp + bonusAp;
          attackFinalAp = finalAp;
          let finalCasterArmour = activeTurnUnit.armour;
          // Armour gain per AP spent (e.g. Boulder Hurl: gain 1 armour per AP spent)
          // A conditional rider (e.g. Blessed Armament's "if no Shield of Blessings bonus") is handled below
          const armourEff = activeAbility.effects?.find(
            (e: any) =>
              e.type === 'armour' && (e.target === 'self' || !e.target) && !e.optional && !e.if
          );
          if (armourEff) {
            if (typeof armourEff.amount === 'object' && armourEff.amount !== null && typeof (armourEff.amount as any).perAP === 'number') {
              finalCasterArmour += (armourEff.amount as any).perAP * getApSpent(activeAbility);
            } else if (typeof armourEff.amount === 'number') {
              finalCasterArmour += armourEff.amount;
            } else if (typeof (armourEff.amount as any)?.formula === 'string') {
              // e.g. Telekinetic Rend: { formula: 'armourRemoved' } ("place that much armour on this unit")
              finalCasterArmour += evalDamageFormula((armourEff.amount as any).formula, {
                armourRemoved: armourRemovedBeforeAttack,
                'self.armour': activeTurnUnit.armour,
                'target.armour': targetUnit.armour
              });
            } else if (typeof armourEff.upTo === 'number') {
              finalCasterArmour = Math.max(finalCasterArmour, armourEff.upTo);
            } else if (armourEff.upTo === 'armourDamaged') {
              // "Armour up to the number of armour damaged this way" (e.g. Siphoning Probosces)
              finalCasterArmour = Math.max(finalCasterArmour, Math.max(0, effectiveTargetArmour - newArmour));
            }
          }
          {
            const providerId = activeAbility.parentAbilityId || (activeAbility.id?.includes('__') ? activeAbility.id.split('__')[0] : '');
            const provider = providerId
              ? [...(activeTurnUnit.card.abilities || []), ...(activeTurnUnit.grantedAbilities || [])].find((a) => a.id === providerId)
              : undefined;
            const providerArmour: any = (provider?.effects || []).find(
              (e: any) => e.type === 'armour' && (e.target === 'self' || !e.target) && !e.if && typeof e.upTo === 'number'
            );
            if (providerArmour) finalCasterArmour = Math.max(finalCasterArmour, providerArmour.upTo);
          }
          // "If this attack did not deal bonus damage from Shield of Blessings, gain 2 armour" (Blessed Armament)
          const noBlessingArmour: any = activeAbility.effects?.find(
            (e: any) => e.type === 'armour' && e.if === 'noShieldOfBlessingsBonusDealt' && typeof e.amount === 'number'
          );
          const blessingBonusDealt =
            hitsToExecute.some((h) => h.appliedBonuses?.includes('shield_of_blessings')) ||
            multiHitRecords.some((r) => r.damage > 0 && Boolean(r.notes?.includes('Shield of Blessings')));
          if (noBlessingArmour && !blessingBonusDealt) {
            finalCasterArmour += noBlessingArmour.amount;
          }
          // "If damage beyond the maximum would have been dealt this way, armour up to 4" (Refraction Symphony)
          const overMaxArmour: any = activeAbility.effects?.find(
            (e: any) => e.type === 'armour' && e.if === 'damageOverMax' && typeof e.upTo === 'number'
          );
          if (overMaxArmour && formulaDamageExceedsMax(activeAbility, activeTurnUnit, targetUnit)) {
            finalCasterArmour = Math.max(finalCasterArmour, overMaxArmour.upTo);
          }
          // Armour from attacking (e.g. Steal Plate: up to 1, or up to 3 if the target was armoured before the attack)
          if (onAttackArmour.upTo > 0) {
            finalCasterArmour = Math.max(finalCasterArmour, onAttackArmour.upTo);
          }
          // Armour the target's passive strips from the attacker (e.g. Corrosive Sludge)
          if (armourStrip) finalCasterArmour = Math.max(0, finalCasterArmour - armourStrip.amount);
          // Apply any self-damage inflicted by the ability (e.g. Reckless Blow)
          let casterArmourAfterDamage = finalCasterArmour;
          // Bloodrush heals first, then any recoil is applied on top
          casterCountersAfterDamage = Math.max(0, activeTurnUnit.damageCounters - bloodrushHeal);
          let casterTookDamage = false;

          if (totalRecoil > 0) {
            casterTookDamage = true;
            let remainingSelfDmg = totalRecoil;
            if (casterArmourAfterDamage > 0) {
              const absorbed = Math.min(casterArmourAfterDamage, remainingSelfDmg);
              casterArmourAfterDamage -= absorbed;
              remainingSelfDmg -= absorbed;
            }
            casterCountersAfterDamage += remainingSelfDmg;
          }

          casterDefeated = casterCountersAfterDamage >= activeTurnUnit.card.hp;

          // (Sanguine Offering, Blood Sage's draw when it takes damage, is handled for every source of damage by the
          // watcher on the board: see 'self.takesDamage' draws)

          // Check Loot passives on attacker:
          const attackerPassives = getUnitPassives(activeTurnUnit);
          const totalDmgDealt = isFeedingFrenzy ? 0 : ((effectiveTargetArmour - newArmour) + (newDamageCounters - targetUnit.damageCounters));
          const targetDistance = getHexDistance(activeTurnUnitHex, hexId);
          const isRangedAttack =
            !isMeleeAttackAbility(activeAbility) &&
            (activeAbility.tags?.includes('ranged') || targetDistance > 1 || Boolean(activeAbility.text?.toLowerCase().includes('ranged')));
          const attackerArmourDamage = Math.max(0, finalCasterArmour - casterArmourAfterDamage);
          const dmgToArmour = Math.max(0, effectiveTargetArmour - newArmour);

          // The attacker's loot passives (e.g. Short Fuse, Spoils, Twin Fury, Iron Clout, Magnetized Plunder): see
          // getAttackerLootPassives. Twin Fury's "you may have this attack deal 4 damage to a different enemy unit within
          // range 1" comes from its damage effect (twinFuryFollowUp, after the loot)
          if (!isFeedingFrenzy) {
            getAttackerLootPassives(activeTurnUnit, {
              dealtDamage: totalDmgDealt > 0,
              damagedEnemy: totalDmgDealt > 0 && targetUnit.owner !== activeTurnUnit.owner,
              dealtToArmour: dmgToArmour > 0,
              tookArmourDamage: attackerArmourDamage > 0,
              ranged: isRangedAttack
            }).forEach(({ passive, amount, followUpDamage }) => {
              if (!canTriggerPassiveThisTurn(activeTurnUnit, passive)) return;
              const pKey = passive.id || passive.name;
              nextCounts[pKey] = (nextCounts[pKey] || 0) + 1;
              if (amount > lootTriggerAmount) {
                lootTriggerAmount = amount;
                lootTriggerTitle = passive.name;
              }
              if (followUpDamage) {
                twinFuryActive = true;
                twinFuryFollowUp = { ...followUpDamage, name: passive.name };
              }
            });
          }

          // "Use a 1AP ranged attack from among the promoted cards as this ability for free, then Loot 1" (e.g. Shrapnel
          // Volley): the provider's own loot
          const providerLoot = getProviderLoot(activeTurnUnit, activeAbility);
          if (providerLoot && providerLoot.amount > lootTriggerAmount) {
            lootTriggerAmount = providerLoot.amount;
            lootTriggerTitle = providerLoot.name;
          }
          // 7. Dead Shot, Flare Pistol, Smash and Stash, Shared Spoils (see getAttackLoots)
          if (!isFeedingFrenzy) {
            extraAttackLoots = getAttackLoots(
              activeTurnUnit,
              activeTurnUnitHex,
              activeAbility,
              { dealtDamage: totalDmgDealt > 0, killedEnemy: isDefeated && targetUnit.owner !== activeTurnUnit.owner },
              unitsOnBoard
            );
          }

          // Defender Iron Clout (Dreadnought Privateer):
          const defIronClout = getArmourDamagedLootPassives(targetUnit)[0];
          if (!isFeedingFrenzy && defIronClout && dmgToArmour > 0 && canTriggerPassiveThisTurn(targetUnit, defIronClout)) {
            const pKey = defIronClout.id || defIronClout.name;
            const defCounts = targetUnit.usedTurnCounts || {};
            const nextDefCounts = { ...defCounts, [pKey]: (defCounts[pKey] || 0) + 1 };
            if (!isDefeated) {
              next[hexId] = {
                ...next[hexId],
                usedTurnCounts: nextDefCounts
              };
            }
            defLootTriggered = true;
          }

          if (casterDefeated) {
            delete next[activeTurnUnitHex];
            if (activeTurnUnit.card.type !== 'token') {
              if (activeTurnUnit.owner === 'player1') {
                setPlayer1Graveyard((g) => [...g, activeTurnUnit.card]);
              } else {
                setPlayer2Graveyard((g) => [...g, activeTurnUnit.card]);
              }
            }
          } else {
            // Overload Gemstone's lock, by the turn it was used on (also set when the turn ends, see switchTurn): this write
            // can land after the turn's end, so it carries the lock rather than dropping it, and the turn number keeps it
            // to the controller's next turn only (see isLockActive)
            const nextLockedAbilities = { ...(activeTurnUnit.lockedAbilities || {}) };
            if (selfLock) {
              nextLockedAbilities[selfLock.abilityId] = {
                abilityId: selfLock.abilityId,
                sourceAbilityName: selfLock.name,
                lockedForPlayer: activeTurnUnit.owner,
                turnsRemaining: 2,
                usedOnTurn: turnCount
              };
            }

            // "You cannot choose this unit to take your next turn unless it is your last non-token unit" (e.g. Overheat
            // Blaster): it takes effect once this turn is over
            const deniesSelf = activeAbility.effects?.some((e: any) => e.type === 'denyTurnSelection' && e.target === 'self');
            next[activeTurnUnitHex] = {
              ...activeTurnUnit,
              ...(deniesSelf && !activeTurnUnit.statuses?.includes(SELF_TURN_DENIED_PENDING)
                ? { statuses: [...(activeTurnUnit.statuses || []), SELF_TURN_DENIED_PENDING] }
                : {}),
              armour: casterArmourAfterDamage,
              damageCounters: casterCountersAfterDamage,
              tookDamageThisTurn: activeTurnUnit.tookDamageThisTurn || casterTookDamage,
              currentAp: finalAp,
              usedTurnCounts: nextCounts,
              lockedAbilities: Object.keys(nextLockedAbilities).length > 0 ? nextLockedAbilities : undefined,
              attacksUsedThisTurn: (activeTurnUnit.attacksUsedThisTurn || 0) + 1,
              usedOnTargets: {
                ...(activeTurnUnit.usedOnTargets || {}),
                [String(activeAbility.id)]: [
                  ...((activeTurnUnit.usedOnTargets || {})[String(activeAbility.id)] || []),
                  targetUnit.instanceId
                ]
              },
              ...(!attackFromBehind
                ? { attackedFromFrontIds: [...(activeTurnUnit.attackedFromFrontIds || []), targetUnit.instanceId] }
                : { attacksFromBehindThisTurn: (activeTurnUnit.attacksFromBehindThisTurn || 0) + 1 })
            };
          }

          if (isDefeated) {
            delete next[hexId];
            if (targetUnit.card.type !== 'token') {
              if (targetUnit.owner === 'player1') {
                setPlayer1Graveyard((g) => [...g, targetUnit.card]);
              } else {
                setPlayer2Graveyard((g) => [...g, targetUnit.card]);
              }
            }
            next = applyDestroyTriggers(activeTurnUnit, targetUnit, hexId, next);
            if (activeTurnUnit && hasNoxiousBurstPassive(activeTurnUnit) && targetUnit.owner !== activeTurnUnit.owner) {
              const nb = applyNoxiousBurst(activeTurnUnit, targetUnit, hexId, next);
              next = nb.updatedBoard;
              noxiousBurstVictims.push(...nb.affectedUnits);
            }
          } else {
            // Apply any extra damage if blocked on knockback
            const finalCounters = newDamageCounters + extraBlockedDamage;
            const defeatedFromBlocked = finalCounters >= targetUnit.card.hp;

            if (defeatedFromBlocked) {
              delete next[hexId];
              if (targetUnit.card.type !== 'token') {
                if (targetUnit.owner === 'player1') {
                  setPlayer1Graveyard((g) => [...g, targetUnit.card]);
                } else {
                  setPlayer2Graveyard((g) => [...g, targetUnit.card]);
                }
              }
              next = applyDestroyTriggers(activeTurnUnit, targetUnit, hexId, next);
              if (activeTurnUnit && hasNoxiousBurstPassive(activeTurnUnit) && targetUnit.owner !== activeTurnUnit.owner) {
                const nb = applyNoxiousBurst(activeTurnUnit, targetUnit, hexId, next);
                next = nb.updatedBoard;
                noxiousBurstVictims.push(...nb.affectedUnits);
              }
            } else if (knockbackDestination && knockbackDestination.tilesMoved > 0) {
              // Move target unit to final destination hex
              delete next[hexId];
              next[knockbackDestination.finalHex] = {
                ...venomTarget,
                hexId: knockbackDestination.finalHex,
                armour: newArmour,
                damageCounters: finalCounters,
                tookDamageThisTurn: isFeedingFrenzy ? venomTarget.tookDamageThisTurn : (venomTarget.tookDamageThisTurn || damage > 0)
              };
            } else if (placesHitUnitAroundSelf && targetDist > 1 && !targetImmuneAfterHit) {
              // Tentacle Drag: If target is not on a tile surrounding this unit, place it on an empty tile surrounding this unit
              const emptySurrounding = getSurroundingHexes(activeTurnUnitHex).filter(
                (h) => !next[h] && h !== hexId
              );
              if (emptySurrounding.length > 0) {
                emptySurrounding.sort((a, b) => getHexDistance(a, hexId) - getHexDistance(b, hexId));
                const dragDestHex = emptySurrounding[0];
                delete next[hexId];
                next[dragDestHex] = {
                  ...venomTarget,
                  hexId: dragDestHex,
                  armour: newArmour,
                  damageCounters: finalCounters,
                  tookDamageThisTurn: isFeedingFrenzy ? venomTarget.tookDamageThisTurn : (venomTarget.tookDamageThisTurn || damage > 0)
                };
              } else {
                next[hexId] = {
                  ...venomTarget,
                  armour: newArmour,
                  damageCounters: finalCounters,
                  tookDamageThisTurn: isFeedingFrenzy ? venomTarget.tookDamageThisTurn : (venomTarget.tookDamageThisTurn || damage > 0)
                };
              }
            } else {
              next[hexId] = {
                ...venomTarget,
                armour: newArmour,
                damageCounters: finalCounters,
                tookDamageThisTurn: isFeedingFrenzy ? venomTarget.tookDamageThisTurn : (venomTarget.tookDamageThisTurn || damage > 0)
              };
            }
          }
          // Shared armour the target used (e.g. Battered Shield) is spent from the unit sharing it
          if (sharedArmourLost > 0 && sharedArmourInfo?.sharerHex && next[sharedArmourInfo.sharerHex]) {
            const sharer = next[sharedArmourInfo.sharerHex];
            next[sharedArmourInfo.sharerHex] = { ...sharer, armour: Math.max(0, sharer.armour - sharedArmourLost) };
          }
          // The hit on the enemies surrounding the target (e.g. Shield Bash & Cleave's cleave): getCleaveDamage
          if (cleaveDamage > 0) {
            const surrounding = getSurroundingHexes(hexId);
            surrounding.forEach((sHex) => {
              const sUnit = next[sHex];
              if (sUnit && sUnit.owner !== activePlayer && sHex !== hexId) {
                let sArmour = sUnit.armour;
                let sRem = cleaveDamage;
                if (sArmour > 0) {
                  if (sArmour >= sRem) {
                    sArmour -= sRem;
                    sRem = 0;
                  } else {
                    sRem -= sArmour;
                    sArmour = 0;
                  }
                }
                const sCounters = sUnit.damageCounters + sRem;
                if (sCounters >= sUnit.card.hp) {
                  delete next[sHex];
                  if (sUnit.card.type !== 'token') {
                    if (sUnit.owner === 'player1') {
                      setPlayer1Graveyard((g) => [...g, sUnit.card]);
                    } else {
                      setPlayer2Graveyard((g) => [...g, sUnit.card]);
                    }
                  }
                  next = applyDestroyTriggers(activeTurnUnit, sUnit, sHex, next);
                  if (activeTurnUnit && hasNoxiousBurstPassive(activeTurnUnit) && sUnit.owner !== activeTurnUnit.owner) {
                    const nb = applyNoxiousBurst(activeTurnUnit, sUnit, sHex, next);
                    next = nb.updatedBoard;
                    noxiousBurstVictims.push(...nb.affectedUnits);
                  }
                } else {
                  next[sHex] = {
                    ...sUnit,
                    armour: sArmour,
                    damageCounters: sCounters
                  };
                }
              }
            });
          }

          // Apply Full Bore secondary piercing hit if applicable
          if (secondaryHit) {
            const secUnit = next[secondaryHit.hexId];
            if (secUnit) {
              let secArmour = secUnit.armour;
              let secRem = secondaryHit.damage;
              if (secArmour > 0) {
                if (secArmour >= secRem) {
                  secArmour -= secRem;
                  secRem = 0;
                } else {
                  secRem -= secArmour;
                  secArmour = 0;
                }
              }
              const secCounters = secUnit.damageCounters + secRem;
              if (secCounters >= secUnit.card.hp) {
                delete next[secondaryHit.hexId];
                if (secUnit.card.type !== 'token') {
                  if (secUnit.owner === 'player1') {
                    setPlayer1Graveyard((g) => [...g, secUnit.card]);
                  } else {
                    setPlayer2Graveyard((g) => [...g, secUnit.card]);
                  }
                }
                next = applyDestroyTriggers(activeTurnUnit, secUnit, secondaryHit.hexId, next);
                if (activeTurnUnit && hasNoxiousBurstPassive(activeTurnUnit) && secUnit.owner !== activeTurnUnit.owner) {
                  const nb = applyNoxiousBurst(activeTurnUnit, secUnit, secondaryHit.hexId, next);
                  next = nb.updatedBoard;
                  noxiousBurstVictims.push(...nb.affectedUnits);
                }
              } else {
                next[secondaryHit.hexId] = {
                  ...secUnit,
                  armour: secArmour,
                  damageCounters: secCounters
                };
              }
            }
          }

          const stdDamageEvents: DamageEvent[] = [];
          if (!isFeedingFrenzy && (totalDmgDealt > 0 || extraBlockedDamage > 0)) {
            stdDamageEvents.push({
              hexId,
              damagedUnitOwner: targetUnit.owner,
              damageAmount: totalDmgDealt + extraBlockedDamage,
              instanceId: targetUnit.instanceId
            });
          }
          const unitPassives = getUnitPassives(activeTurnUnit);
          const hasVolatileHexes = unitPassives.some((p) =>
            p.effects?.some((e: any) => e.type === 'scorchTile' && e.tile === 'damagedUnitTile')
          );
          if (hasVolatileHexes && totalDmgDealt > 0) {
            const opponent: PlayerId = activePlayer === 'player1' ? 'player2' : 'player1';
            setScorchedTiles((prev) => ({
              ...prev,
              [hexId]: {
                expiresOnTurnEndFor: opponent,
                casterPlayer: activePlayer
              }
            }));
          }
          // "The tile the target is on becomes scorched" from the ability (e.g. Flame Geyser, Flamethrower, Flaming
          // Cutlass's rider). (Damaging the same unit a second time this turn, e.g. Scorching Tempo, is handled where the
          // damage is recorded, for every way of dealing it: see markDamageDealtByActiveUnit.)
          const scorchesTargetTile = getTargetTileScorch(activeAbility);
          if (scorchesTargetTile && !isFeedingFrenzy) {
            const scorchOpponent: PlayerId = activePlayer === 'player1' ? 'player2' : 'player1';
            setScorchedTiles((prev) => ({
              ...prev,
              [hexId]: {
                expiresOnTurnEndFor: scorchesTargetTile.duration === 'untilEndOfTurn' ? activePlayer : scorchOpponent,
                casterPlayer: activePlayer
              }
            }));
            showNotification(`🔥 ${scorchesTargetTile.name}: ${hexId} is scorched!`);
          }
          if (cleaveDamage > 0) {
            const surrounding = getSurroundingHexes(hexId);
            surrounding.forEach((sHex) => {
              const sUnit = unitsOnBoard[sHex];
              if (sUnit && sUnit.owner !== activePlayer && sHex !== hexId) {
                stdDamageEvents.push({
                  hexId: sHex,
                  damagedUnitOwner: sUnit.owner,
                  damageAmount: cleaveDamage,
                  instanceId: sUnit.instanceId
                });
              }
            });
          }
          if (secondaryHit) {
            const secUnit = unitsOnBoard[secondaryHit.hexId];
            if (secUnit) {
              stdDamageEvents.push({
                hexId: secondaryHit.hexId,
                damagedUnitOwner: secUnit.owner,
                damageAmount: secondaryHit.damage,
                instanceId: secUnit.instanceId
              });
            }
          }
          if (casterTookDamage || readyStanceReturn > 0 || retaliationReturn > 0) {
            stdDamageEvents.push({
              hexId: activeTurnUnitHex,
              damagedUnitOwner: activeTurnUnit.owner,
              damageAmount: selfDamage + readyStanceReturn + retaliationReturn,
              nonAttack: true
            });
          }

          let finalNext = next;
          // Attacks that ignore passives don't trigger other units' damage passives either (e.g. Embedded Press)
          if (stdDamageEvents.length > 0 && !skipsPassives) {
            finalNext = applyDamageEventsAndPassives(stdDamageEvents, next);
          } else if (stdDamageEvents.length > 0) {
            // It still dealt the damage (e.g. for Combat Roll or Deep Freeze), even with no passives set off
            finalNext = markDamageDealtByActiveUnit(stdDamageEvents, next);
          }

          checkVictory(finalNext);
          return finalNext;
        }));

        setActiveAbility(null);
        // Used up a waiting next-attack buff; maybe grant a next-armour-ability buff (e.g. Perfect Form)
        afterAttackUsed(activeTurnUnit, activeAbility);
        const isFree = cost === 0;

        // Riders once the attack has resolved, on the board as it now is
        const riderAttacker = activeTurnUnit;
        const riderTargetId = targetUnit.instanceId;
        const riderAbility = activeAbility;
        const riderCasterHex = activeTurnUnitHex;
        const landedMeleeHit =
          !isFeedingFrenzy && !isFriendlyTarget && isMeleeAttackAbility(activeAbility) && multiHitRecords.length > 0;
        const pullEff: any = activeAbility.effects?.find((e: any) => e.type === 'pull' && e.target === 'hitUnit');
        const followEff: any = activeAbility.effects?.find(
          (e: any) => (e.type === 'move' || (e.type === 'place' && e.target === 'self')) && e.tile === 'targetFormerTile'
        );
        const mirrorEff: any = activeAbility.effects?.find((e: any) => e.type === 'mirrorDamage');
        // "Then, if the tile on the opposite side of this unit from the target is empty, place the target there" (e.g.
        // Keelhaul): { type: 'place', unit: 'hitUnit', tile: 'tileOppositeSelfFromTarget' }
        const flingEff: any = activeAbility.effects?.find(
          (e: any) => e.type === 'place' && e.unit === 'hitUnit' && e.tile === 'tileOppositeSelfFromTarget'
        );
        const mirrorHolds =
          Boolean(mirrorEff) && (!mirrorEff.if || evalAttackerCondition(mirrorEff.if, activeTurnUnit, attackFromBehind) === true);
        const bounce =
          !isFriendlyTarget && isMeleeAttackAbility(activeAbility) && !skipsPassives && damage > 0
            ? getMeleeTargetedAttackerKnockback(targetUnit)
            : null;
        const engulfs =
          landedMeleeHit &&
          damage > 0 &&
          !isDefeated &&
          !activeTurnUnit.engulfedCard &&
          (targetUnit.card.basic === true || targetUnit.card.reinforce?.mode === 'basic') &&
          getUnitPassives(activeTurnUnit).some(
            (p) => p.trigger === 'self.damagesEnemyBasicUnitWithMeleeAttack' && (p.effects || []).some((e: any) => e.type === 'engulf')
          );
        const riderNotes: string[] = [];
        if (isMeleeAttackAbility(activeAbility)) applyMeleeTargetedMoveTax(targetUnit, activeTurnUnit);
        // "Put all cards under this one into their owner's graveyards, then deal damage ... equal to 3 plus three times the
        // number of cards put back this way" (e.g. Lantern Smash): the damage counted them; now they go back (only those
        // that were under it before this attack: a unit it just killed may have been placed under it, e.g. Soul Lantern)
        const putBack = activeAbility.effects?.some((e: any) => e.type === 'releaseCardsUnder' && e.target === 'self')
          ? activeTurnUnit.soulCards || []
          : [];
        if (putBack.length > 0) {
          const putBackCount = putBack.length;
          const casterId = activeTurnUnit.instanceId;
          setUnitsOnBoard((prev) => {
            const h = Object.keys(prev).find((k) => prev[k].instanceId === casterId);
            return h ? { ...prev, [h]: { ...prev[h], soulCards: (prev[h].soulCards || []).slice(putBackCount) } } : prev;
          });
          putBack.forEach((s) => addCardToGraveyard(s.owner, s.card));
          riderNotes.push(`put ${putBackCount} card${putBackCount === 1 ? '' : 's'} back into the graveyard`);
        }
        setUnitsOnBoard((prev) => {
          let next = prev;
          const hexOf = (id: string) => Object.keys(next).find((h) => next[h].instanceId === id);
          if (knockbackDestination && !isDefeated) next = applyKnockbackRiders(next, riderAttacker, riderTargetId);
          // "This unit and the target apply knockback 1 to each other" (e.g. Mutual Bounce): the target pushes this unit
          // straight away from the tile it was on: { type: 'knockback', target: 'self', awayFrom: 'target', distance }
          const bounceEff: any = riderAbility.effects?.find(
            (e: any) => e.type === 'knockback' && e.target === 'self' && e.awayFrom === 'target' && typeof e.distance === 'number'
          );
          if (bounceEff && !isDefeated && !isFeedingFrenzy) {
            const selfHex = hexOf(riderAttacker.instanceId);
            if (selfHex && !isImmuneToKnockback(next[selfHex])) {
              const others = { ...next };
              delete others[selfHex];
              const dest = getKnockbackDestination(hexId, selfHex, bounceEff.distance, others);
              next = noteKnockback(next, riderAttacker.instanceId);
              if (dest.tilesMoved > 0 && !next[dest.finalHex]) {
                const moved = next[selfHex];
                next = { ...next };
                delete next[selfHex];
                next[dest.finalHex] = { ...moved, hexId: dest.finalHex };
                riderNotes.push(`${riderAttacker.card.name} bounced back to ${dest.finalHex}`);
              }
            }
          }
          // "This ability kills all Illusory Walls you control, then deals damage equal to 3 times the number of units
          // killed this way" (e.g. Refraction Symphony): { type: 'killFriendlyTokens', token }. The damage counted them
          // (friendlyTokens(<id>)); now they go.
          const killTokensEff: any = riderAbility.effects?.find((e: any) => e.type === 'killFriendlyTokens' && typeof e.token === 'string');
          if (killTokensEff) {
            const doomed = Object.keys(next).filter(
              (h) => next[h].owner === riderAttacker.owner && next[h].card.id === killTokensEff.token && next[h].instanceId !== riderAttacker.instanceId
            );
            if (doomed.length > 0) {
              next = { ...next };
              doomed.forEach((h) => delete next[h]);
              riderNotes.push(`killed ${doomed.length} ${doomed.length === 1 ? 'token' : 'tokens'}`);
            }
          }
          // "Whenever this unit hits an enemy unit with a melee attack, it deals N damage to all other enemy units
          // surrounding the target" (e.g. Conductive Strikes; Arcing Ambush from behind)
          if (landedMeleeHit) {
            const splash = getMeleeHitSplash(
              riderAttacker,
              hexId,
              targetUnit.owner,
              attackFromBehind,
              next,
              multiHitRecords.filter((h) => h.damage > 0).length
            ).filter(
              (r) => r.hex !== hexId && next[r.hex]?.instanceId !== riderTargetId
            );
            next = resolvePassiveDamage(next, splash);
          }
          // Damage that comes with making a melee attack (e.g. Reverberation Wave, a surrounding Electric Aura)
          if (isMeleeAttackAbility(riderAbility)) next = resolvePassiveDamage(next, getMeleeAttackAuraDamage(riderAttacker, next));
          // "...it deals that much damage to the enemy unit on the other side of the target" (e.g. Cloudsplitter Glaive)
          if (mirrorHolds && damage > 0 && !isFeedingFrenzy) {
            const beyond = getHexBehind(riderCasterHex, hexId);
            if (beyond && next[beyond] && next[beyond].owner !== riderAttacker.owner) {
              next = resolvePassiveDamage(next, [{ hex: beyond, amount: damage, source: riderAbility.name }]);
            }
          }
          if (flingEff && !isDefeated) {
            const tHex = hexOf(riderTargetId);
            const cHex = hexOf(riderAttacker.instanceId);
            const across = tHex && cHex && getHexDistance(tHex, cHex) === 1 ? getHexBehind(tHex, cHex) : null;
            if (tHex && across && !next[across] && !isImmuneToNonDamageEffects(next[tHex], damage > 0)) {
              const u = next[tHex];
              next = { ...next };
              delete next[tHex];
              next[across] = { ...u, hexId: across };
              riderNotes.push(`placed ${u.card.name} on ${across}`);
            }
          }
          // "Pull the target N tiles toward this unit" (e.g. Barbed Tether, Caustic Vine)
          if (pullEff && !isDefeated) {
            const tHex = hexOf(riderTargetId);
            const cHex = hexOf(riderAttacker.instanceId);
            // ("Move the target unit 1 tile closer to this one", e.g. Stage Hook, is a move: a unit that cannot move
            // stays, and its move triggers apply)
            if (tHex && cHex && !isImmuneToNonDamageEffects(next[tHex], damage > 0) && !cannotBeMovedByOthers(next[tHex])) {
              const dest = getPullDestination(cHex, tHex, typeof pullEff.distance === 'number' ? pullEff.distance : 1, next);
              if (dest !== tHex) {
                const u = next[tHex];
                next = { ...next };
                delete next[tHex];
                next[dest] = { ...u, hexId: dest };
                riderNotes.push(`${pullEff.asMove ? 'moved' : 'pulled'} ${u.card.name} to ${dest}`);
                if (pullEff.asMove) next = applyMoveTriggers(next, u.instanceId, [dest], tHex);
              }
            }
          }
          // "Then, move this unit onto the tile the target was on if it is no longer there" (e.g. Flattening Roll)
          // ...or "If this attack kills a unit, place this unit on the tile that unit was on" (e.g. Spirit Blast): a place,
          // not a move, so it happens even if this unit can't move, and sets off no move triggers
          if (followEff?.type === 'place' && followEff.if === 'targetKilled' && isDefeated && !next[hexId]) {
            const cHex = hexOf(riderAttacker.instanceId);
            if (cHex && cHex !== hexId) {
              const u = next[cHex];
              next = { ...next };
              delete next[cHex];
              next[hexId] = { ...u, hexId };
              riderNotes.push(`${u.card.name} was placed on ${hexId}`);
            }
          } else if (followEff && followEff.type === 'move' && !next[hexId]) {
            const cHex = hexOf(riderAttacker.instanceId);
            if (cHex && !isUnitMovementDisabled(next[cHex])) {
              const u = next[cHex];
              next = { ...next };
              delete next[cHex];
              next[hexId] = {
                ...u,
                hexId,
                movedThisTurn: true,
                movesThisTurn: (u.movesThisTurn || 0) + 1,
                tilesMovedThisTurn: (u.tilesMovedThisTurn || 0) + getHexDistance(cHex, hexId)
              };
              riderNotes.push(`${u.card.name} rolled onto ${hexId}`);
              next = applyMoveTriggers(next, u.instanceId, [hexId], cHex);
            }
          }
          // "Whenever this unit takes damage from a melee attack, apply knockback 1 to the attacker" (e.g. Bouncy Membrane)
          if (bounce) {
            const cHex = hexOf(riderAttacker.instanceId);
            const tHex = hexOf(riderTargetId) || hexId;
            if (cHex && !isImmuneToKnockback(next[cHex])) {
              const dest = getKnockbackDestination(tHex, cHex, bounce.tiles, next);
              if (dest.tilesMoved > 0 && dest.finalHex !== cHex) {
                const u = next[cHex];
                next = { ...next };
                delete next[cHex];
                next[dest.finalHex] = { ...u, hexId: dest.finalHex };
                riderNotes.push(`${targetUnit.card.name}'s ${bounce.name} knocked ${u.card.name} back to ${dest.finalHex}`);
              }
              next = noteKnockback(next, riderAttacker.instanceId);
            }
          }
          // "...place that unit under it. That unit is no longer in play, and it now also counts as the promoted unit"
          // (e.g. Engulf)
          if (engulfs) {
            const tHex = hexOf(riderTargetId);
            const cHex = hexOf(riderAttacker.instanceId);
            if (tHex && cHex) {
              const engulfed = next[tHex];
              leftPlayAliveRef.current.add(engulfed.instanceId);
              next = { ...next };
              delete next[tHex];
              next[cHex] = {
                ...next[cHex],
                engulfedCard: engulfed.card,
                engulfedOwner: engulfed.owner,
                promotedCards: [...(next[cHex].promotedCards || []), engulfed.card]
              };
              riderNotes.push(`${riderAttacker.card.name} engulfed ${engulfed.card.name}`);
              checkVictory(next);
            }
          }
          if (riderNotes.length > 0) showNotification(`${riderAbility.name}: ${riderNotes.join(' • ')}.`);
          return next;
        });
        if (landedMeleeHit && multiHitRecords.some((h) => h.damage > 0) && !isDefeated) offerGuidingHand(riderAttacker, riderTargetId);
        // "Once per turn, when this unit pulls an enemy unit, Loot N" (e.g. Salvage), when the rider pull above moves it
        if (
          pullEff &&
          !isDefeated &&
          !isFriendlyTarget &&
          !isImmuneToNonDamageEffects(targetUnit, damage > 0) &&
          !cannotBeMovedByOthers(targetUnit) &&
          getPullDestination(activeTurnUnitHex, hexId, typeof pullEff.distance === 'number' ? pullEff.distance : 1, unitsOnBoard) !== hexId
        ) {
          getPullLoots(activeTurnUnit, targetUnit).forEach((l) => triggerLoot(l.player, l.amount, l.title, activeTurnUnit.card.name));
        }

        let notif = '';
        if (isFeedingFrenzy) {
          const healedAmount = Math.max(0, targetUnit.damageCounters - newDamageCounters);
          const hitCount = multiHitRecords.length;
          const hitSpec = hitCount > 1 ? ` (${hitCount} hits)` : '';
          notif = `${activeTurnUnit.card.name} used ${activeAbility.name}${hitSpec} on friendly ${targetUnit.card.name}! Feeding Frenzy converted damage into ${damage} healing! (${targetUnit.card.name} healed ${healedAmount} damage, now 💥${newDamageCounters}/${targetUnit.card.hp} counters). (${isFree ? 'Free promoted ability' : `${cost} AP spent`})`;
        } else if (hitStructure.isMultiHit && multiHitRecords.length > 0) {
          const hitCount = multiHitRecords.length;
          const damages = multiHitRecords.map((h) => h.damage);
          const totalDmg = damages.reduce((sum, d) => sum + d, 0);
          const diffDamages = damages.some((d) => d !== damages[0]);

          let hitSpec = '';
          if (diffDamages) {
            // Subsequent hits deal different damage than the first: specify it!
            hitSpec = `${hitCount} hits: ${multiHitRecords.map((h) => `Hit ${h.hitIndex} dealt ${h.damage}`).join(', ')}`;
          } else {
            // All hits deal same damage
            hitSpec = `${hitCount} hits of ${damages[0]} damage each`;
          }

          const defeatedHit = multiHitRecords.find((h) => h.targetDefeated);
          const armNote = armourRemovedBeforeAttack > 0 ? `Removed ${armourRemovedBeforeAttack} armour. ` : '';
          if (defeatedHit) {
            notif = `${activeTurnUnit.card.name} used ${activeAbility.name} (${hitSpec})! ${armNote}${targetUnit.card.name} was defeated on Hit ${defeatedHit.hitIndex} (${totalDmg} total damage dealt) and sent to Graveyard! (${isFree ? 'Free promoted ability' : `${cost} AP spent`})`;
          } else {
            notif = `${activeTurnUnit.card.name} used ${activeAbility.name} (${hitSpec})! ${armNote}${targetUnit.card.name} took ${totalDmg} total damage (💥${newDamageCounters}/${targetUnit.card.hp} counters placed). (${isFree ? 'Free promoted ability' : `${cost} AP spent`})`;
          }
        } else {
          const armNote = armourRemovedBeforeAttack > 0 ? `Removed ${armourRemovedBeforeAttack} armour. ` : '';
          const bonusNote = multiHitRecords.length > 0 && multiHitRecords[0].notes ? ` (${multiHitRecords[0].notes})` : '';
          notif = isDefeated
            ? `${activeTurnUnit.card.name} used ${activeAbility.name}! ${armNote}Dealt ${damage} damage${bonusNote}! ${targetUnit.card.name} defeated and sent to Graveyard! (${isFree ? 'Free promoted ability' : `${cost} AP spent`})`
            : `${activeTurnUnit.card.name} used ${activeAbility.name}! ${armNote}${targetUnit.card.name} took ${damage} damage${bonusNote} (💥${newDamageCounters}/${targetUnit.card.hp} counters placed). ${isFree ? 'Free promoted ability' : `${cost} AP spent`}.`;
        }

        if (knockbackDestination && knockbackDestination.tilesMoved > 0 && !isDefeated) {
          notif += ` Knocked back ${knockbackDestination.tilesMoved} tile(s) to ${knockbackDestination.finalHex}!`;
        }

        if (secondaryHit) {
          const secUnit = unitsOnBoard[secondaryHit.hexId];
          notif += ` Full Bore also blasted ${secUnit?.card.name || 'unit'} at ${secondaryHit.hexId} for ${secondaryHit.damage} damage!`;
        }

        const reductionNotes = multiHitRecords
          .map((h) => h.notes)
          .filter(Boolean)
          .join(', ');
        if (reductionNotes) {
          notif += ` [${reductionNotes}]`;
        }

        if (selfDamage > 0) {
          notif += ` ${activeTurnUnit.card.name} took ${selfDamage} self-damage${
            casterDefeated ? ' (Defeated!)' : ` (💥${casterCountersAfterDamage}/${activeTurnUnit.card.hp})`
          }.`;
        }
        const actualHeal = Math.min(bloodrushHeal, activeTurnUnit.damageCounters);
        if (actualHeal > 0) {
          notif += ` ${attackHealSources.map((h) => h.name).join(' & ')} healed ${actualHeal} damage.`;
        }
        // Burn Fuel and the like happen once per turn: record that it did (after the attack's own board update)
        if (firstDamageHeal && !casterDefeated) {
          const healerId = activeTurnUnit.instanceId;
          setUnitsOnBoard((prev) => {
            const h = Object.keys(prev).find((k) => prev[k].instanceId === healerId);
            if (!h) return prev;
            return {
              ...prev,
              [h]: { ...prev[h], passiveTurnMarks: { ...(prev[h].passiveTurnMarks || {}), [firstDamageHeal.markKey]: turnCount } }
            };
          });
        }
        // "When this unit is hit by a melee attack, the attacker cannot move during your opponent's next turn"
        // (e.g. Trapping Teeth)
        const meleeTrap =
          !isFeedingFrenzy && isMeleeAttackAbility(activeAbility) && multiHitRecords.length > 0 ? getMeleeHitTrap(targetUnit) : null;
        if (meleeTrap && !casterDefeated) {
          const trappedId = activeTurnUnit.instanceId;
          setUnitsOnBoard((prev) => {
            const h = Object.keys(prev).find((k) => prev[k].instanceId === trappedId);
            return h ? { ...prev, [h]: applyCannotMoveThisTurn(prev[h]) } : prev;
          });
          notif += ` 🪤 ${targetUnit.card.name}'s ${meleeTrap}: ${activeTurnUnit.card.name} can't move for the rest of this turn or during its next turn.`;
        }
        if (readyStancePrevented > 0) {
          if (isImmuneToReactEffects(activeTurnUnit)) {
            notif += ` 🛡️ ${targetUnit.card.name}'s ${targetUnit.readyStance?.sourceAbilityName || 'Ready Stance'} prevented ${readyStancePrevented} damage, but ${activeTurnUnit.card.name} is Nightbound (cannot be targeted by react effects)! No return damage dealt.`;
          } else {
            notif += ` 🛡️ ${targetUnit.card.name}'s ${targetUnit.readyStance?.sourceAbilityName || 'Ready Stance'} prevented ${readyStancePrevented} damage and dealt ${readyStanceReturn} back to ${activeTurnUnit.card.name}${casterDefeated ? ' (Defeated!)' : ''}.`;
          }
        }
        if (retaliationReturn > 0) {
          notif += ` 💎 ${targetUnit.card.name}'s ${retaliation.sources.join(' & ')} dealt ${retaliationReturn} damage back to ${activeTurnUnit.card.name}${casterDefeated ? ' (Defeated!)' : ''}.`;
        }
        if (isOverloadGemstone && !casterDefeated) {
          notif += ` [${selfLock?.name}: Locked during your next turn]`;
        }
        if (isFlowingStanceActive(activeTurnUnit) && getHexDistance(activeTurnUnitHex, hexId) === 2 && (activeAbility.tags?.includes('melee') || activeAbility.text?.toLowerCase().includes('melee'))) {
          notif += ` [Flowing Stance: Range 2 melee strike]`;
        }
        if (hasCephalopodReach(activeTurnUnit) && targetDist > 1 && (activeAbility.tags?.includes('melee') || activeAbility.text?.toLowerCase().includes('melee'))) {
          notif += ` [🐙 Cephalopod Reach: +1 Range melee strike]`;
        }
        if (placesHitUnitAroundSelf && !isDefeated && targetDist > 1) {
          notif += ` [🐙 ${activeAbility.name}: Dragged target to surrounding tile]`;
        }
        if (flawlessParryPrevented > 0) {
          const parryReason = isImmuneToReactEffects(activeTurnUnit)
            ? `(${activeTurnUnit.card.name} is Nightbound: cannot be targeted by react effects so attack was not reflected).`
            : `(Attacker was at Range ${targetDist}, outside Range 1 so attack was not reflected).`;
          notif += ` 🛡️ ${targetUnit.card.name}'s Flawless Parry prevented ${flawlessParryPrevented} damage! ${parryReason}`;
        }
        if (armourRemovedBeforeAttack > 0) {
          notif += ` [Removed ${armourRemovedBeforeAttack} armour from ${targetUnit.card.name} first]`;
        }
        if (cleaveDamage > 0) {
          notif += ` [${activeAbility.name}: ${cleaveDamage} damage to the enemy units surrounding ${targetUnit.card.name}]`;
        }
        if (!isDefeated && activeAbility.effects?.some((e: any) => e.type === 'cannotBePromotedOrFused')) {
          notif += ` [🧊 ${activeAbility.name}: ${targetUnit.card.name} cannot be promoted or fused during opponent's next turn!]`;
        }
        if (onAttackArmour.upTo > 0) {
          notif += ` [${activeTurnUnit.card.name}'s ${onAttackArmour.sources.join(' & ')}: armoured up to ${onAttackArmour.upTo}]`;
        }
        if (targetedScry && targetedScry.armour > 0) {
          notif += ` [${targetUnit.card.name}'s ${targetedScry.name}: +${targetedScry.armour} armour before the hit]`;
        }
        if (targetSilenced && !isDefeated) {
          notif += ` [🔇 ${targetUnit.card.name} has no passives until the end of its next turn!]`;
        }
        if (skipsReacts || skipsPassives) {
          notif += ` [${activeAbility.name} ignored react effects and passives]`;
        }
        showNotification(notif);

        if (noxiousBurstVictims.length > 0) {
          const uniqueVictims = Array.from(new Set(noxiousBurstVictims.map((u) => u.card.name)));
          showNotification(
            `☠️ Noxious Burst triggered! Surrounding units (${uniqueVictims.join(', ')}) lose 1AP if they take the next turn!`
          );
        }

        if (defLootTriggered) {
          triggerLoot(targetUnit.owner, 1, 'Iron Clout', targetUnit.card.name, { unitHex: hexId });
        }

        // The defender's look at the top of their deck from a targeted scry passive (e.g. Preemptive Counter).
        // Their choice, so the camera turns to them; this attack's turn end waits for the choice.
        const defenderDeck = targetUnit.owner === 'player1' ? player1Deck : player2Deck;
        const startsTargetedScry = Boolean(targetedScry) && defenderDeck.length > 0;
        if (startsTargetedScry && targetedScry) {
          const scryOwner = targetUnit.owner;
          const scryUnitName = targetUnit.card.name;
          const scryAfterAp =
            casterDefeated || lootTriggerAmount > 0 || activeAbility.inProviderChain ? undefined : attackFinalAp;
          // Queued: the camera turns to the defender when it opens
          enqueuePopup(scryOwner, `${targetedScry.name}: Scry 1`, (ctx) => {
            const d = scryOwner === 'player1' ? ctx.p1Deck : ctx.p2Deck;
            if (d.length === 0) {
              if (scryAfterAp !== undefined && scryAfterAp <= 0) endTurnAfterPopups();
              return;
            }
            setScryPending({
              card: d[0],
              player: scryOwner,
              unitName: scryUnitName,
              sourceTitle: `${targetedScry.name}: Scry 1`,
              abilityName: targetedScry.name,
              afterAp: scryAfterAp
            });
          });
        }

        if (casterDefeated) {
          setActiveTurnUnitHex(null);
          setSelectedHex(null);
          switchTurn(false);
          return;
        }

        // Reveal and rearrange the top of your deck after the hit (e.g. Scroll-Bound Strike)
        const arrangeEffect: any = activeAbility.effects?.find(
          (e: any) => e.type === 'revealTop' && e.deck === 'own' && e.rearrange
        );
        const ownDeckNow = activePlayer === 'player1' ? player1Deck : player2Deck;
        const startsDeckArrange = Boolean(arrangeEffect) && ownDeckNow.length > 0;
        if (startsDeckArrange) {
          const revealCount = typeof arrangeEffect.count === 'number' ? arrangeEffect.count : 2;
          const arrangePlayer = activePlayer;
          const arrangeUnitName = activeTurnUnit.card.name;
          const arrangeAbilityName = activeAbility.name;
          // The arrange popup ends the turn when it closes, unless loot or a chain is handling that
          const arrangeAfterAp = lootTriggerAmount > 0 || activeAbility.inProviderChain ? undefined : attackFinalAp;
          // Reveals the top of the deck as it is when the popup opens (an earlier loot may have drawn from it)
          enqueuePopup(arrangePlayer, `${arrangeAbilityName}: reveal and arrange`, (ctx) => {
            const d = arrangePlayer === 'player1' ? ctx.p1Deck : ctx.p2Deck;
            if (d.length === 0) {
              if (arrangeAfterAp !== undefined && arrangeAfterAp <= 0) endTurnAfterPopups();
              return;
            }
            setDeckArrangePending({
              player: arrangePlayer,
              unitName: arrangeUnitName,
              abilityName: arrangeAbilityName,
              afterAp: arrangeAfterAp,
              cards: d.slice(0, revealCount),
              index: 0,
              tops: [],
              bottoms: [],
              orderedTops: [],
              orderedBottoms: []
            });
          });
        }

        extraAttackLoots.forEach((l) => triggerLoot(l.player, l.amount, l.title, activeTurnUnit.card.name));
        if (lootTriggerAmount > 0) {
          triggerLoot(activePlayer, lootTriggerAmount, lootTriggerTitle, activeTurnUnit.card.name, {
            unitHex: activeTurnUnitHex,
            afterAp: activeAbility.inProviderChain ? undefined : attackFinalAp,
            postLootCallback: twinFuryActive ? () => {
              setUnitsOnBoard((prevUnits) => {
                const otherEnemyHex = Object.keys(prevUnits).find(
                  (h) =>
                    prevUnits[h].owner !== activePlayer &&
                    h !== hexId &&
                    getHexDistance(activeTurnUnitHex, h) >= 1 &&
                    getHexDistance(activeTurnUnitHex, h) <= twinFuryFollowUp.range
                );
                if (!otherEnemyHex) return prevUnits;
                const otherUnit = prevUnits[otherEnemyHex];
                let oArmour = otherUnit.armour;
                let oDamage = twinFuryFollowUp.amount;
                if (oArmour > 0) {
                  if (oArmour >= oDamage) {
                    oArmour -= oDamage;
                    oDamage = 0;
                  } else {
                    oDamage -= oArmour;
                    oArmour = 0;
                  }
                }
                const oCounters = otherUnit.damageCounters + oDamage;
                const nextB = { ...prevUnits };
                if (oCounters >= otherUnit.card.hp) {
                  delete nextB[otherEnemyHex];
                  if (otherUnit.card.type !== 'token') {
                    if (otherUnit.owner === 'player1') setPlayer1Graveyard((g) => [...g, otherUnit.card]);
                    else setPlayer2Graveyard((g) => [...g, otherUnit.card]);
                  }
                  showNotification(`⚡ ${twinFuryFollowUp.name}: Cleaved ${otherUnit.card.name} at ${otherEnemyHex} for ${twinFuryFollowUp.amount} damage (Defeated!)`);
                } else {
                  nextB[otherEnemyHex] = {
                    ...otherUnit,
                    armour: oArmour,
                    damageCounters: oCounters
                  };
                  showNotification(`⚡ ${twinFuryFollowUp.name}: Cleaved ${otherUnit.card.name} at ${otherEnemyHex} for ${twinFuryFollowUp.amount} damage!`);
                }
                let nextBWithPress = nextB;
                if (otherUnit && (oDamage > 0 || otherUnit.armour > oArmour)) {
                  nextBWithPress = applyDamageEventsAndPassives(
                    [{ hexId: otherEnemyHex, damagedUnitOwner: otherUnit.owner, damageAmount: twinFuryFollowUp.amount, instanceId: otherUnit.instanceId }],
                    nextB
                  );
                }
                checkVictory(nextBWithPress);
                return nextBWithPress;
              });
            } : undefined
          });
          return;
        }

        // Automatically end turn when actions cannot be taken (only if AP was spent)
        // A prepaid free attack (e.g. Seer's Visions) costs 0 here but its parent already spent the AP
        // Chain steps never end the turn here: the chain does that when it finishes (as does an open deck arrange)
        // A free 1-tile move after the attack: the ability's own (e.g. Radiant Swoop; Crescent Slash if it was the first
        // ability this turn; Lethal Fangs if it killed the target) or a passive's (e.g. Predator's Rhythm the first time
        // it deals damage each turn, Blood Moon Frenzy on its second attack on the same unit this turn). The turn waits for it.
        const afterMove = getAfterAttackMove(activeAbility);
        const afterMoveHolds =
          Boolean(afterMove) &&
          (!afterMove!.if ||
            (afterMove!.if === 'targetKilled'
              ? isDefeated
              : evalAttackerCondition(afterMove!.if, activeTurnUnit, attackFromBehind) === true));
        const passiveMove =
          !isFeedingFrenzy && !isFriendlyTarget
            ? getAttackFreeMovePassive(
                activeTurnUnit,
                damage > 0,
                countAttacksOnUnitThisTurn(activeTurnUnit, targetUnit.instanceId),
                turnCount
              )
            : null;
        const freeMoveSource = afterMoveHolds ? activeAbility.name : passiveMove?.name;
        const offersFreeMove = Boolean(freeMoveSource) && !isUnitMovementDisabled(activeTurnUnit) && !activeAbility.inProviderChain;
        if (offersFreeMove) {
          if (passiveMove?.markKey && !afterMoveHolds) {
            const markKey = passiveMove.markKey;
            const id = activeTurnUnit.instanceId;
            setUnitsOnBoard((prev) => {
              const h = Object.keys(prev).find((k) => prev[k].instanceId === id);
              return h
                ? { ...prev, [h]: { ...prev[h], passiveTurnMarks: { ...(prev[h].passiveTurnMarks || {}), [markKey]: turnCount } } }
                : prev;
            });
          }
          setPendingFreeMove({ unitInstanceId: activeTurnUnit.instanceId, sourceName: freeMoveSource! });
          setIsMovingMode(true);
          const afterMoveArmour: any = afterMoveHolds
            ? activeAbility.effects?.find(
                (e: any) => e.type === 'armour' && e.timing === 'afterMove' && e.if === '!self.surroundingEnemyUnit' && typeof e.upTo === 'number'
              )
            : null;
          freeMoveArmourRef.current = afterMoveArmour
            ? { instanceId: activeTurnUnit.instanceId, upTo: afterMoveArmour.upTo, source: activeAbility.name }
            : null;
          showNotification(`${freeMoveSource}: you may move ${activeTurnUnit.card.name} 1 tile for free (or click Skip).`);
        }

        if (
          !offersFreeMove &&
          !startsDeckArrange &&
          !startsTargetedScry &&
          (cost > 0 || (activeAbility.prepaidByParent && !activeAbility.inProviderChain)) &&
          attackFinalAp <= 0
        ) {
          switchTurn(false);
        }
        return;
      }
    }

    // Case 3: Selecting a unit to take a turn (Rule 6)
    // When a unit starts taking a turn, refresh its AP to full and uses of limited actions like Draw to full, and refresh 1/Turn counts to 0
    const unitOnHex = unitsOnBoard[hexId];
    if (unitOnHex) {
      if (unitOnHex.owner === activePlayer && lockedAssist) {
        showNotification(`Finish ${lockedAssist.card.name}'s Assist (${lockedAssist.ability.name}) or click Cancel Assist first.`);
        return;
      }
      if (unitOnHex.owner === activePlayer) {
        const turnChoice = canChooseUnitForTurn(unitOnHex, unitsOnBoard, activePlayer);
        if (!turnChoice.allowed) {
          showNotification(turnChoice.reason || 'That unit cannot take this turn.');
          setSelectedHex(hexId);
          return;
        }
        // Allow switching units during turn, but only if no AP has been spent (no indicator, just allow it)
        if (activeTurnUnitHex) {
          if (activeTurnUnitHex !== hexId) {
            const hasSpentAp = unitHasActed(activeTurnUnit);
            if (hasSpentAp) {
              showNotification(
                `Cannot switch units during a turn. You must complete your turn with ${activeTurnUnit?.card.name || 'your chosen unit'}.`
              );
              return;
            }
            // No AP has been spent on the previous unit, allow smooth switch to hexId!
          } else {
            // Same unit already taking the turn (its card and actions come back into focus)
            setSelectedHex(hexId);
            setFocusCard(null);
            return;
          }
        }

        setActiveTurnUnitHex(hexId);
        setFocusCard(null);
        setActiveAbility(null);
        setSelectedHandIndex(null);
        setIsMovingMode(false);
        // Refresh unit AP to full (or 1 less AP if afflicted with Noxious Burst), and refresh 1/Turn counts to 0
        const { startingAp, hadNoxiousBurst, windchill, attachAp } = getStartingApForTurn(unitOnHex, unitsOnBoard);
        const refreshedAp = startingAp;
        setUnitsOnBoard((prev) => {
          const current = prev[hexId] || unitOnHex;
          const unitAfterNoxious = consumeNoxiousBurstStatus(current);
          // Apply turnstart passives for this unit if not already applied this turn (the turn key says)
          const singleUnitBoard: Record<string, BattlefieldUnit> = { [hexId]: unitAfterNoxious };
          const { updatedUnits: passiveUpdated } = applyTurnStartPassives(singleUnitBoard, activePlayer, turnStartKeyRef.current);
          const unitAfterPassive = passiveUpdated[hexId] || unitAfterNoxious;

          return {
            ...prev,
            [hexId]: {
              ...unitAfterPassive,
              currentAp: refreshedAp,
              turnStartingAp: refreshedAp,
              startedTurnNextTo: {
                turn: turnCount,
                ids: getSurroundingHexes(hexId).flatMap((h) => (prev[h] ? [prev[h].instanceId] : []))
              },
              usedUniversalDrawThisTurn: false,
              attacksUsedThisTurn: 0,
              usedTurnCounts: {},
              usedOnTargets: {},
              attackedFromFrontIds: undefined,
              attacksFromBehindThisTurn: 0,
              tookDamageThisTurn: false,
              movedThisTurn: false,
              movesThisTurn: 0,
              lockedIn: false,
            }
          };
        });
        playCardDrawSound();
        const nbNote = `${attachAp ? ` (${attachAp}: AP set to ${unitOnHex.card.ap + 1})` : ''}${hadNoxiousBurst ? ' (Afflicted by Noxious Burst: Starts turn with 1 less AP!)' : ''}${windchill ? ` (${windchill}: 1 less AP)` : ''}`;
        showNotification(`${unitOnHex.card.name} is taking the turn! (${refreshedAp} AP available)${nbNote}`);
        triggerForesight(unitOnHex);
        triggerTurnTakenPassives(unitOnHex);
        resolveDamageOnTakingTurn(hexId, unitOnHex, unitsOnBoard);
      } else {
        showNotification(`Enemy unit: ${unitOnHex.card.name} (${unitOnHex.card.hp - unitOnHex.damageCounters}/${unitOnHex.card.hp} HP).`);
      }
      setSelectedHex(hexId);
      return;
    }

    setSelectedHex((prev) => (prev === hexId ? null : hexId));
  };

  // Unit Drag-and-Drop Movement (Rule 6.2.2)
  // Ensure units are allowed to move to ANY empty surrounding tile for 1AP by dragging (drag and drop only)
  // One more universal Move action this turn (read by "only as this unit's Nth action", e.g. Fatal Error!)
  const countUniversalMove = (counts: Record<string, number> | undefined) => ({
    ...(counts || {}),
    [UNIVERSAL_MOVE_KEY]: ((counts || {})[UNIVERSAL_MOVE_KEY] || 0) + 1
  });

  const handleUnitMove = (fromHexId: string, toHexId: string) => {
    if (readySpellReact) {
      showNotification(`Interrupting: use ${readySpellReact.ability.name}, or cancel it.`);
      return;
    }
    if (lockedAssist || pendingAssistDeployment) {
      showNotification("Locked in to Assist deployment/action: Select target/placement or click Cancel Assist.");
      return;
    }
    if (providerChain) {
      showNotification(`Finish or cancel ${providerChain.parent.name} first.`);
      return;
    }
    if (pendingRabbleMove) {
      // A drag onto a highlighted landing tile takes the extra move
      if (pendingRabbleMove.choices.includes(toHexId)) handleExecuteRabbleMove(toHexId);
      else showNotification(`Finish ${pendingRabbleMove.passiveName}'s move first.`);
      return;
    }
    if (gamePhase !== 'playing') return;
    const movingUnit = unitsOnBoard[fromHexId];
    if (!movingUnit || movingUnit.owner !== activePlayer) return;
    if (activeTurnUnitHex !== fromHexId) {
      const turnChoice = canChooseUnitForTurn(movingUnit, unitsOnBoard, activePlayer);
      if (!turnChoice.allowed) {
        showNotification(turnChoice.reason || 'That unit cannot take this turn.');
        return;
      }
    }
    // When starting a turn by dragging, refresh AP to full (accounting for Noxious Burst) if unit hasn't started its turn yet
    let currentUnit = movingUnit;
    let hadNbOnDrag = false;
    if (activeTurnUnitHex !== fromHexId) {
      const { startingAp, hadNoxiousBurst } = getStartingApForTurn(movingUnit, unitsOnBoard);
      hadNbOnDrag = hadNoxiousBurst;
      const unitAfterNb = consumeNoxiousBurstStatus(movingUnit);
      currentUnit = {
        ...unitAfterNb,
        currentAp: startingAp,
        turnStartingAp: startingAp,
        usedUniversalDrawThisTurn: false,
        usedTurnCounts: {},
        attacksUsedThisTurn: 0,
        usedOnTargets: {},
              attackedFromFrontIds: undefined,
              attacksFromBehindThisTurn: 0,
        movedThisTurn: false,
        movesThisTurn: 0,
        lockedIn: false,
      };
    }

    const wasFirstMove = !currentUnit.movedThisTurn;

    // A free move granted by an ability (e.g. Shadow Cast) costs no AP
    const isFreeMove = Boolean(pendingFreeMove && pendingFreeMove.unitInstanceId === currentUnit.instanceId);
    const moveCost = isFreeMove ? 0 : getUniversalMoveCost(currentUnit, unitsOnBoard);
    if (currentUnit.currentAp < moveCost) {
      showNotification(`${currentUnit.card.name} does not have enough AP to move (Requires ${moveCost} AP).`);
      return;
    }

    // Check cannot move (walls, blazing fixture, tokens with cannotMove, pincer clamp)
    // (a passive that stops another unit moving doesn't count, e.g. Jaw Plant's Trapping Teeth)
    if (
      movingUnit.card.isWall ||
      hasSelfCannotMovePassive(movingUnit) ||
      movingUnit.statuses?.includes(CANNOT_MOVE) ||
      movingUnit.statuses?.includes(CANT_MOVE_SELF)
    ) {
      showNotification(getMoveBlockedMessage(movingUnit));
      return;
    }

    if (!canOmnipresenceUnitMove(movingUnit)) {
      showNotification("Magical Omnipresence: This unit may only move once per turn.");
      return;
    }

    // Must be an empty surrounding tile, or Range 2 tile for Magical Omnipresence, or legal wraparound boundary via Esoteric Pathways
    const surrounding = getSurroundingHexes(fromHexId);
    const esotericHexes = hasEsotericPathways(movingUnit)
      ? getEsotericPathwaysHexes(fromHexId, unitsOnBoard)
      : [];
    const isEsotericMove = esotericHexes.includes(toHexId);
    const isOmni = hasMagicalOmnipresence(movingUnit);
    const moveDist = getHexDistance(fromHexId, toHexId);
    const isOmniMove = isOmni && !isFreeMove && moveDist >= 1 && moveDist <= 2;
    // Magical Omnipresence: the first move it spends AP on places it on an empty tile within Range 1-2 instead (a place,
    // not a move: nothing that happens "when a unit moves" happens), and then it may no longer move this turn
    if (isOmniMove && !unitsOnBoard[toHexId]) {
      const newApOmni = currentUnit.currentAp - moveCost;
      const startingTurn = activeTurnUnitHex !== fromHexId;
      const placedUnit: BattlefieldUnit = {
        ...currentUnit,
        hexId: toHexId,
        currentAp: newApOmni,
        statuses: currentUnit.statuses?.filter((s) => s !== MOVE_TAX && s !== MUST_MOVE_FIRST),
        usedTurnCounts: countUniversalMove(currentUnit.usedTurnCounts),
        passiveTurnMarks: { ...(currentUnit.passiveTurnMarks || {}), [OMNIPRESENCE_MARK]: turnCount }
      };
      setUnitsOnBoard((prev) => {
        if (!prev[fromHexId] || prev[fromHexId].instanceId !== currentUnit.instanceId || prev[toHexId]) return prev;
        const next = { ...prev };
        delete next[fromHexId];
        next[toHexId] = placedUnit;
        return next;
      });
      setActiveTurnUnitHex(toHexId);
      setSelectedHex(toHexId);
      setActiveAbility(null);
      setIsMovingMode(false);
      playCardDrawSound();
      appendLog('move', `${currentUnit.card.name} placed on ${toHexId} (Magical Omnipresence)`);
      showNotification(
        `${currentUnit.card.name}'s Magical Omnipresence: placed on ${toHexId} instead of moving. It may no longer move this turn. (${moveCost} AP spent, ${newApOmni} AP remaining).`
      );
      if (startingTurn) {
        triggerForesight(movingUnit);
        triggerTurnTakenPassives(placedUnit);
      }
      if (newApOmni <= 0) switchTurn(false);
      return;
    }

    // "The first time this unit moves each turn, you may instead choose a non-surrounding tile within range 2. Place this
    // unit on that tile instead" (e.g. Amphibian Agility): a place, not a move (nothing that happens "when a unit moves"
    // or for moving onto or off a scorched tile happens), but it is this turn's first move: its cost is paid, and after it
    // the unit moves as usual
    if (!isFreeMove && !unitsOnBoard[toHexId] && getFirstMoveHopHexes(currentUnit, fromHexId, unitsOnBoard).includes(toHexId)) {
      const hopAp = currentUnit.currentAp - moveCost;
      const startingTurn = activeTurnUnitHex !== fromHexId;
      const hopper: BattlefieldUnit = {
        ...currentUnit,
        hexId: toHexId,
        currentAp: hopAp,
        movedThisTurn: true,
        movesThisTurn: (currentUnit.movesThisTurn || 0) + 1,
        statuses: currentUnit.statuses?.filter((s) => s !== MOVE_TAX && s !== MUST_MOVE_FIRST),
        usedTurnCounts: countUniversalMove(currentUnit.usedTurnCounts),
        passiveTurnMarks: { ...(currentUnit.passiveTurnMarks || {}), [AMPHIBIAN_HOP_MARK]: turnCount }
      };
      setUnitsOnBoard((prev) => {
        if (!prev[fromHexId] || prev[fromHexId].instanceId !== currentUnit.instanceId || prev[toHexId]) return prev;
        const next = { ...prev };
        delete next[fromHexId];
        next[toHexId] = hopper;
        return next;
      });
      setActiveTurnUnitHex(toHexId);
      setSelectedHex(toHexId);
      setActiveAbility(null);
      setIsMovingMode(false);
      playCardDrawSound();
      const hopName =
        getUnitPassives(currentUnit).find((p) =>
          (p.effects || []).some((e: any) => e.type === 'modifyMove' && e.firstMoveMayPlaceOnNonSurroundingTileWithinRange)
        )?.name || 'Hop';
      appendLog('move', `${currentUnit.card.name} placed on ${toHexId} (${hopName})`);
      showNotification(`${currentUnit.card.name}'s ${hopName}: placed on ${toHexId} instead of moving. (${moveCost} AP spent, ${hopAp} AP remaining).`);
      if (startingTurn) {
        triggerForesight(movingUnit);
        triggerTurnTakenPassives(hopper);
      }
      if (hopAp <= 0) switchTurn(false);
      return;
    }

    if (!surrounding.includes(toHexId) && !isEsotericMove && !isOmniMove) {
      showNotification(
        isOmni
          ? "Magical Omnipresence: Can move to any empty tile within Range 2."
          : "Units can only move to an empty surrounding tile or legal wraparound boundary."
      );
      return;
    }
    const moveThrough = getMoveThroughPassive(currentUnit, turnCount);
    const overToken = getMoveOverTokenPassive(currentUnit);
    const movesOverToken = Boolean(overToken && unitsOnBoard[toHexId] && unitsOnBoard[toHexId].card.id === overToken.token);
    // A move is an action an enemy's readied react may interrupt (e.g. Ready Spell). Only for the unit already taking
    // the turn: a drag that starts a turn chooses the unit first.
    if (
      !isFreeMove &&
      activeTurnUnitHex === fromHexId &&
      (!unitsOnBoard[toHexId] || moveThrough || movesOverToken || canAttachOnto(currentUnit, unitsOnBoard[toHexId])) &&
      offerReadySpellInterrupt({ kind: 'move', fromHex: fromHexId, toHex: toHexId })
    ) {
      return;
    }
    // Attaching (e.g. the fairies' Harmony passives): moving onto a friendly unit's tile attaches this unit to it
    if (unitsOnBoard[toHexId] && canAttachOnto(currentUnit, unitsOnBoard[toHexId])) {
      setIsMovingMode(false);
      if (isFreeMove) setPendingFreeMove(null);
      attachMoverOnto(fromHexId, toHexId, currentUnit, isFreeMove ? pendingFreeMove?.sourceName || 'a free move' : 'Move');
      return;
    }
    const trample = getTramplingMove(currentUnit);
    if (unitsOnBoard[toHexId] && trample && unitsOnBoard[toHexId].owner !== currentUnit.owner && !moveThrough) {
      // Trampling Path: knock the enemy back from this unit; if its tile is then empty, armour up and move onto it
      const occupant = unitsOnBoard[toHexId];
      const kb = isImmuneToKnockback(occupant) ? null : getKnockbackDestination(fromHexId, toHexId, trample.knockback, unitsOnBoard);
      const cleared = Boolean(kb && kb.tilesMoved > 0 && kb.finalHex !== toHexId);
      const trampleAp = currentUnit.currentAp - moveCost;
      const trampleDir = getHexMovementDirection(fromHexId, toHexId);
      const scorchHit = cleared && !isImmuneToScorchDamage(currentUnit) && (isTileScorched(fromHexId, unitsOnBoard, scorchedTiles) || isTileScorched(toHexId, unitsOnBoard, scorchedTiles)) ? reduceNonAttackDamage(currentUnit, 4) : 0;
      const moverId = currentUnit.instanceId;
      setUnitsOnBoard((prev) => {
        let next = { ...prev };
        if (cleared && kb && next[toHexId]) {
          const o = next[toHexId];
          delete next[toHexId];
          next[kb.finalHex] = { ...o, hexId: kb.finalHex };
        }
        next = applyKnockbackRiders(next, currentUnit, occupant.instanceId);
        const me = next[fromHexId];
        if (!me) return next;
        const spent: BattlefieldUnit = {
          ...me,
          currentAp: trampleAp,
          statuses: me.statuses?.filter((s) => s !== MOVE_TAX && s !== MUST_MOVE_FIRST),
          movedThisTurn: true,
          movesThisTurn: (me.movesThisTurn || 0) + 1,
          usedTurnCounts: isFreeMove ? me.usedTurnCounts : countUniversalMove(me.usedTurnCounts)
        };
        if (!cleared || next[toHexId]) {
          next[fromHexId] = spent;
          return next;
        }
        const absorbed = Math.min(Math.max(spent.armour, trample.armourUpTo), scorchHit);
        delete next[fromHexId];
        next[toHexId] = {
          ...spent,
          hexId: toHexId,
          armour: Math.max(spent.armour, trample.armourUpTo) - absorbed,
          damageCounters: spent.damageCounters + scorchHit - absorbed,
          movedDirectionsThisTurn: trampleDir !== null ? [...(spent.movedDirectionsThisTurn || []), trampleDir] : spent.movedDirectionsThisTurn,
          tilesMovedThisTurn: (spent.tilesMovedThisTurn || 0) + 1
        };
        if (next[toHexId].damageCounters >= next[toHexId].card.hp) {
          sendToGraveyard([next[toHexId]]);
          delete next[toHexId];
          checkVictory(next);
          return next;
        }
        return applyMoveTriggers(next, moverId, [toHexId], fromHexId);
      });
      setActiveAbility(null);
      setIsMovingMode(false);
      if (isFreeMove) setPendingFreeMove(null);
      playCardDrawSound();
      if (cleared) {
        setActiveTurnUnitHex(toHexId);
        setSelectedHex(toHexId);
      }
      showNotification(
        cleared
          ? `${currentUnit.card.name}'s ${trample.name}: knocked back ${occupant.card.name}, armoured up to ${trample.armourUpTo} and moved to ${toHexId}${scorchHit > 0 ? ` (took ${scorchHit} scorched tile damage)` : ''}.`
          : `${currentUnit.card.name}'s ${trample.name}: ${occupant.card.name} couldn't be knocked off ${toHexId}, so ${currentUnit.card.name} stays put.`
      );
      if (trampleAp <= 0) switchTurn(false);
      return;
    }
    // "If this unit moves over another unit, apply knockback 1 to that unit in a direction of your choice. Then, if that
    // unit did not move this way, move this unit to an empty surrounding tile for free" (e.g. Hidden Strings): the empty
    // tiles around that unit are clicked on the board to push it to (not the one this unit comes from); this unit then
    // takes its tile. A unit that can't be pushed (immune, or nowhere to go) is moved over as any ghost does: this unit
    // lands on an empty tile around it (below).
    // (likewise a move over a token, e.g. Semipermeability: that unit is moved, not knocked back, to the chosen tile)
    if (unitsOnBoard[toHexId] && (moveThrough?.knocksBackMovedOver || movesOverToken)) {
      const occupant = unitsOnBoard[toHexId];
      const pushChoices =
        (!movesOverToken && isImmuneToKnockback(occupant)) || cannotBeMovedByOthers(occupant)
          ? []
          : getSurroundingHexes(toHexId).filter((h) => !unitsOnBoard[h] && h !== fromHexId);
      if (pushChoices.length > 0) {
        const mover = currentUnit;
        const moverId = mover.instanceId;
        const pushedId = occupant.instanceId;
        const pushAp = mover.currentAp - moveCost;
        const pushDir = getHexMovementDirection(fromHexId, toHexId);
        const passiveName = movesOverToken ? overToken!.name : moveThrough!.name;
        setIsMovingMode(false);
        askCardChoice(
          {
            title: passiveName,
            message: `${mover.card.name} moves over ${occupant.card.name}: choose the tile to ${movesOverToken ? 'move' : 'knock'} it ${movesOverToken ? 'to' : 'back to'}.`,
            player: mover.owner,
            board: 'tile',
            options: pushChoices.map((h) => ({ label: h, value: h, hex: h }))
          },
          (dest) => {
            const board = unitsOnBoardRef.current;
            const scorch =
              !isImmuneToScorchDamage(mover) &&
              (isTileScorched(fromHexId, board, scorchedTiles) || isTileScorched(toHexId, board, scorchedTiles))
                ? reduceNonAttackDamage(mover, 4)
                : 0;
            const absorbed = Math.min(mover.armour, scorch);
            const moverDies = mover.damageCounters + scorch - absorbed >= mover.card.hp;
            setUnitsOnBoard((prev) => {
              const me = prev[fromHexId];
              const other = prev[toHexId];
              if (!me || me.instanceId !== moverId || !other || other.instanceId !== pushedId || prev[dest]) return prev;
              let next: Record<string, BattlefieldUnit> = { ...prev };
              delete next[fromHexId];
              delete next[toHexId];
              next[dest] = { ...other, hexId: dest };
              if (!movesOverToken) next = applyKnockbackRiders(next, me, pushedId);
              const moved: BattlefieldUnit = {
                ...me,
                hexId: toHexId,
                currentAp: pushAp,
                armour: me.armour - absorbed,
                damageCounters: me.damageCounters + scorch - absorbed,
                statuses: me.statuses?.filter((s) => s !== MOVE_TAX && s !== MUST_MOVE_FIRST),
                movedThisTurn: true,
                movesThisTurn: (me.movesThisTurn || 0) + 1,
                movedDirectionsThisTurn: pushDir !== null ? [...(me.movedDirectionsThisTurn || []), pushDir] : me.movedDirectionsThisTurn,
                tilesMovedThisTurn: (me.tilesMovedThisTurn || 0) + 1,
                usedTurnCounts: isFreeMove ? me.usedTurnCounts : countUniversalMove(me.usedTurnCounts)
              };
              if (moverDies) {
                sendToGraveyard([moved]);
                checkVictory(next);
                return next;
              }
              next[toHexId] = moved;
              return applyMoveTriggers(next, moverId, [toHexId], fromHexId);
            });
            setActiveAbility(null);
            if (isFreeMove) setPendingFreeMove(null);
            playCardDrawSound();
            appendLog('move', `${occupant.card.name} ${movesOverToken ? 'moved' : 'knocked back'} to ${dest} (${passiveName}); ${mover.card.name} moved to ${toHexId}`);
            if (moverDies) {
              setActiveTurnUnitHex(null);
              setSelectedHex(null);
              showNotification(`${mover.card.name} took ${scorch} scorched tile damage and was defeated!`);
              switchTurn(false);
              return;
            }
            setActiveTurnUnitHex(toHexId);
            setSelectedHex(toHexId);
            showNotification(
              `🎭 ${mover.card.name}'s ${passiveName}: ${movesOverToken ? 'moved' : 'knocked'} ${occupant.card.name}${movesOverToken ? '' : ' back'} to ${dest} and moved to ${toHexId}${scorch > 0 ? ` (took ${scorch} scorched tile damage)` : ''}.`
            );
            if (pushAp <= 0) switchTurn(false);
          }
        );
        return;
      }
    }
    // "When this unit moves, if it is on a tile with another unit on it, that unit moves with it" (a carriesUnitOnTile passive, no card has one now):
    // like Engulf, moving onto a unit picks it up (out of play while carried, one at a time); it is put down on the last
    // empty tile this unit left when the turn ends. A unit that can't move isn't picked up (this unit lands around it).
    if (
      unitsOnBoard[toHexId] &&
      moveThrough?.carriesUnit &&
      !currentUnit.carriedUnit &&
      !cannotBeMovedByOthers(unitsOnBoard[toHexId])
    ) {
      const carried = unitsOnBoard[toHexId];
      const carryAp = currentUnit.currentAp - moveCost;
      const carryDir = getHexMovementDirection(fromHexId, toHexId);
      const carryScorch =
        !isImmuneToScorchDamage(currentUnit) &&
        (isTileScorched(fromHexId, unitsOnBoard, scorchedTiles) || isTileScorched(toHexId, unitsOnBoard, scorchedTiles))
          ? reduceNonAttackDamage(currentUnit, 4)
          : 0;
      const absorbed = Math.min(currentUnit.armour, carryScorch);
      const carrierDies = currentUnit.damageCounters + carryScorch - absorbed >= currentUnit.card.hp;
      const moverId = currentUnit.instanceId;
      if (!carrierDies) leftPlayAliveRef.current.add(carried.instanceId);
      setUnitsOnBoard((prev) => {
        const me = prev[fromHexId];
        const other = prev[toHexId];
        if (!me || me.instanceId !== moverId || !other || other.instanceId !== carried.instanceId) return prev;
        const next = { ...prev };
        delete next[fromHexId];
        const moved: BattlefieldUnit = {
          ...me,
          hexId: toHexId,
          currentAp: carryAp,
          armour: me.armour - absorbed,
          damageCounters: me.damageCounters + carryScorch - absorbed,
          statuses: me.statuses?.filter((s) => s !== MOVE_TAX && s !== MUST_MOVE_FIRST),
          movedThisTurn: true,
          movesThisTurn: (me.movesThisTurn || 0) + 1,
          movedDirectionsThisTurn: carryDir !== null ? [...(me.movedDirectionsThisTurn || []), carryDir] : me.movedDirectionsThisTurn,
          tilesMovedThisTurn: (me.tilesMovedThisTurn || 0) + 1,
          usedTurnCounts: isFreeMove ? me.usedTurnCounts : countUniversalMove(me.usedTurnCounts),
          carriedUnit: { unit: other, lastLeftHex: fromHexId, sourceName: moveThrough.name }
        };
        if (carrierDies) {
          // (it dies on the scorched tile before picking the unit up: that unit stays where it is)
          sendToGraveyard([moved]);
          checkVictory(next);
          return next;
        }
        next[toHexId] = moved;
        return applyMoveTriggers(next, moverId, [toHexId], fromHexId);
      });
      setActiveAbility(null);
      setIsMovingMode(false);
      if (isFreeMove) setPendingFreeMove(null);
      playCardDrawSound();
      if (carrierDies) {
        setActiveTurnUnitHex(null);
        setSelectedHex(null);
        showNotification(`${currentUnit.card.name} took ${carryScorch} scorched tile damage and was defeated!`);
        switchTurn(false);
        return;
      }
      setActiveTurnUnitHex(toHexId);
      setSelectedHex(toHexId);
      showNotification(
        `🎭 ${currentUnit.card.name}'s ${moveThrough.name}: picked up ${carried.card.name} on ${toHexId}; it moves with ${currentUnit.card.name} and is put down on the last empty tile it left when the turn ends${carryScorch > 0 ? ` (took ${carryScorch} scorched tile damage)` : ''}.`
      );
      if (carryAp <= 0) switchTurn(false);
      return;
    }
    if (unitsOnBoard[toHexId]) {
      const occupant = unitsOnBoard[toHexId];
      const landing = getLandingTilesAround(toHexId, fromHexId, unitsOnBoard);
      // Move-through passive (Rabble Rouse): the first move of the turn may go into an enemy, dealing damage to it
      // (a flying passive, e.g. Aerial Apex: any move, over any unit or obstacle)
      const canPassThrough =
        moveThrough?.throughUnits &&
        (moveThrough.everyMove || wasFirstMove) &&
        (moveThrough.anyUnit || occupant.owner !== currentUnit.owner) &&
        landing.length > 0;
      if (!moveThrough || !canPassThrough) {
        showNotification(`Tile ${toHexId} is occupied.`);
        return;
      }
      const passAp = currentUnit.currentAp - moveCost;
      let enemyArmour = occupant.armour;
      let enemyCounters = occupant.damageCounters;
      // Only enemies passed through take the damage, unless the passive hits any unit there (e.g. Pirate's Curse)
      const passDamage = !moveThrough.damageEnemiesOnly || occupant.owner !== currentUnit.owner ? moveThrough.damage : 0;
      // Its other effects for sharing the tile (e.g. armour, loot, turn denial, damage reduction)
      const onto = applyMoveOntoUnit(currentUnit, occupant, moveThrough.onMoveOntoUnit, lastTurnUnitIds, moveThrough.name, TURN_DENIED);
      let rem = passDamage;
      if (enemyArmour > 0) {
        const absorbed = Math.min(enemyArmour, rem);
        enemyArmour -= absorbed;
        rem -= absorbed;
      }
      enemyCounters += rem;
      const enemyDefeated = enemyCounters >= occupant.card.hp;
      const moveDirThrough = getHexMovementDirection(fromHexId, toHexId);
      const passingUnit: BattlefieldUnit = {
        ...onto.mover,
        currentAp: passAp,
        turnStartingAp: currentUnit.turnStartingAp,
        statuses: currentUnit.statuses?.filter((s) => s !== MOVE_TAX && s !== MUST_MOVE_FIRST),
        movedThisTurn: true,
        movedDirectionsThisTurn:
          moveDirThrough !== null ? [...(currentUnit.movedDirectionsThisTurn || []), moveDirThrough] : currentUnit.movedDirectionsThisTurn || [],
        movesThisTurn: (currentUnit.movesThisTurn || 0) + 1,
        usedTurnCounts: isFreeMove ? currentUnit.usedTurnCounts : countUniversalMove(currentUnit.usedTurnCounts),
        passiveTurnMarks: { ...(currentUnit.passiveTurnMarks || {}), [moveThrough.key]: turnCount }
      };
      // If the damage defeats the enemy, its tile is empty: the unit lands there
      const unitEndHex = enemyDefeated ? toHexId : fromHexId;
      setUnitsOnBoard((prev) => {
        const next = { ...prev };
        delete next[fromHexId];
        if (enemyDefeated) {
          delete next[toHexId];
          if (occupant.card.type !== 'token') {
            if (occupant.owner === 'player1') setPlayer1Graveyard((g) => [...g, occupant.card]);
            else setPlayer2Graveyard((g) => [...g, occupant.card]);
          }
        } else {
          next[toHexId] = {
            ...onto.other,
            armour: enemyArmour,
            damageCounters: enemyCounters,
            tookDamageThisTurn: occupant.tookDamageThisTurn || passDamage > 0
          };
        }
        next[unitEndHex] = { ...passingUnit, hexId: unitEndHex };
        const withPassives =
          passDamage > 0
            ? applyDamageEventsAndPassives([{ hexId: toHexId, damagedUnitOwner: occupant.owner, damageAmount: passDamage, nonAttack: true }], next)
            : next;
        checkVictory(withPassives);
        return withPassives;
      });
      setActiveTurnUnitHex(unitEndHex);
      setSelectedHex(unitEndHex);
      setActiveAbility(null);
      setIsMovingMode(false);
      if (isFreeMove) setPendingFreeMove(null);
      playCardDrawSound();
      const ontoNote = onto.notes.length > 0 ? ` (${onto.notes.join('; ')})` : '';
      if (enemyDefeated && moveThrough.everyMove) {
        // A flier landed on the cleared tile: that move is done
        showNotification(`${currentUnit.card.name}'s ${moveThrough.name}: passed through ${occupant.card.name} for ${passDamage} damage, defeating it, and landed on ${toHexId}${ontoNote}.`);
        if (onto.loot > 0) {
          triggerLoot(currentUnit.owner, onto.loot, moveThrough.name, currentUnit.card.name, { unitHex: toHexId, afterAp: passAp });
        } else if (passAp <= 0) switchTurn(false);
      } else if (enemyDefeated) {
        // Landed on the cleared tile: the extra move is now optional
        setPendingRabbleMove({
          unitInstanceId: currentUnit.instanceId,
          unitHex: toHexId,
          choices: getSurroundingHexes(toHexId).filter((h) => !unitsOnBoard[h] && h !== fromHexId).concat(fromHexId),
          mustMove: false,
          apRemaining: passAp,
          passiveName: moveThrough.name
        });
        showNotification(
          `${currentUnit.card.name}'s ${moveThrough.name}: moved through ${occupant.card.name} for ${moveThrough.damage} damage, defeating it, and landed on ${toHexId}. You may move 1 more tile (4 seconds).`
        );
      } else {
        setPendingRabbleMove({
          unitInstanceId: currentUnit.instanceId,
          unitHex: fromHexId,
          throughHex: toHexId,
          choices: landing,
          mustMove: true,
          apRemaining: passAp,
          passiveName: moveThrough.name,
          ...(onto.loot > 0 ? { lootAfterLanding: onto.loot } : {})
        });
        showNotification(
          `${currentUnit.card.name}'s ${moveThrough.name}: moving onto ${occupant.card.name}'s tile${passDamage > 0 ? ` (${passDamage} damage)` : ''}${ontoNote}. Choose an empty tile around it to move to.`
        );
      }
      return;
    }

    // Check scorched tile damage:
    // "units moving onto or off of a scorched tile take 4 damage"
    const wasFromScorched = isTileScorched(fromHexId, unitsOnBoard, scorchedTiles);
    const wasToScorched = isTileScorched(toHexId, unitsOnBoard, scorchedTiles);
    // (the first move on its own turn may ignore scorched tiles, e.g. Burning Trail)
    const firstMoveBonus = wasFirstMove && movingUnit.owner === activePlayer ? getFirstMoveBonus(movingUnit) : null;
    const isImmuneToScorch =
      isImmuneToScorchDamage(movingUnit) || Boolean(firstMoveBonus?.scorchImmune);

    let scorchDamage = 0;
    if (!isImmuneToScorch && (wasFromScorched || wasToScorched)) {
      scorchDamage = reduceNonAttackDamage(currentUnit, 4);
    }

    let finalArmour = currentUnit.armour;
    let finalDamageCounters = currentUnit.damageCounters;
    if (scorchDamage > 0) {
      let remainingDamage = scorchDamage;
      if (finalArmour > 0) {
        if (finalArmour >= remainingDamage) {
          finalArmour -= remainingDamage;
          remainingDamage = 0;
        } else {
          remainingDamage -= finalArmour;
          finalArmour = 0;
        }
      }
      finalDamageCounters += remainingDamage;
    }

    const isDefeatedByScorch = scorchDamage > 0 && finalDamageCounters >= movingUnit.card.hp;

    const moveDir = getHexMovementDirection(fromHexId, toHexId);
    const nextMovedDirections =
      moveDir !== null
        ? [...(currentUnit.movedDirectionsThisTurn || []), moveDir]
        : currentUnit.movedDirectionsThisTurn || [];

    const newAp = currentUnit.currentAp - moveCost;
    // A second move in the same direction may grant a next-attack buff (e.g. Unstoppable Charge)
    const { unit: movedUnit, granted: straightLineBuff } = applyStraightLineMoveBuff({
      ...currentUnit,
      hexId: toHexId,
      armour: finalArmour,
      damageCounters: finalDamageCounters,
      currentAp: newAp,
      turnStartingAp: currentUnit.turnStartingAp,
      statuses: currentUnit.statuses?.filter((s) => s !== MOVE_TAX && s !== MUST_MOVE_FIRST),
      movedThisTurn: true,
      movedDirectionsThisTurn: nextMovedDirections,
      movesThisTurn: (currentUnit.movesThisTurn || 0) + 1,
      usedTurnCounts: isFreeMove ? currentUnit.usedTurnCounts : countUniversalMove(currentUnit.usedTurnCounts)
    });
    if (straightLineBuff) {
      showNotification(`${currentUnit.card.name}'s ${straightLineBuff}: its next attack this turn is empowered!`);
    }
    const moveScorchNote = isDefeatedByScorch ? '' : scorchTileLeftByMove(currentUnit, fromHexId, movedUnit.movesThisTurn!);

    setUnitsOnBoard((prev) => {
      const next = { ...prev };
      delete next[fromHexId];
      if (isDefeatedByScorch) {
        if (movingUnit.card.type !== 'token') {
          if (movingUnit.owner === 'player1') {
            setPlayer1Graveyard((g) => [...g, movingUnit.card]);
          } else {
            setPlayer2Graveyard((g) => [...g, movingUnit.card]);
          }
        }
      } else {
        next[toHexId] = movedUnit;
      }
      const syncRes = syncLeaderOfTheBunch(next, allCardList);
      syncRes.logMessages.forEach((msg) => showNotification(msg));
      syncRes.defeatedUnits.forEach((defUnit) => {
        delete syncRes.updatedBoard[defUnit.hexId];
        if (defUnit.card.type !== 'token') {
          if (defUnit.owner === 'player1') {
            setPlayer1Graveyard((g) => [...g, defUnit.card]);
          } else {
            setPlayer2Graveyard((g) => [...g, defUnit.card]);
          }
        }
        showNotification(`👑 ${defUnit.card.name} lost surrounding allies and succumbed to its wounds!`);
      });
      checkVictory(syncRes.updatedBoard);
      return syncRes.updatedBoard;
    });

    if (isDefeatedByScorch) {
      setActiveTurnUnitHex(null);
      setSelectedHex(null);
      setActiveAbility(null);
      setIsMovingMode(false);
      showNotification(`${movingUnit.card.name} moved across a scorched tile, took 4 damage, and was defeated!`);
      switchTurn(false);
      return;
    }

    setActiveTurnUnitHex(toHexId);
    setSelectedHex(toHexId);
    setActiveAbility(null);
    setIsMovingMode(false);
    if (isFreeMove) setPendingFreeMove(null);
    playCardDrawSound();
    const moveTaxNote = moveCost > 1 ? ' [Cold Feet / Gravity +1 AP]' : isFreeMove ? ` [Free move: ${pendingFreeMove!.sourceName}]` : '';
    const nbDragNote = hadNbOnDrag ? ' [Noxious Burst: Started turn with 1 less AP]' : '';
    const esotericNote = isEsotericMove ? ' (wraparound boundary via Esoteric Pathways)' : '';
    const omniNote = isOmniMove && moveDist === 2 ? ' (Range 2 warp via Magical Omnipresence)' : isOmni ? ' (1/Turn move via Magical Omnipresence)' : '';
    showNotification(
      `${movedUnit.card.name} moved to ${toHexId}${esotericNote}${omniNote}${scorchDamage > 0 ? ' (took 4 scorched tile damage!)' : ''}${moveTaxNote}${nbDragNote} (${moveCost} AP spent, ${newAp} AP remaining).${moveScorchNote}`
    );
    // Damage from moving (e.g. Sloshing Step, Living Squall, an enemy's Static Fur)
    const movedId = movedUnit.instanceId;
    setUnitsOnBoard((prev) => applyMoveTriggers(prev, movedId, [toHexId], fromHexId));
    if (activeTurnUnitHex !== fromHexId) {
      triggerForesight(movingUnit);
      triggerTurnTakenPassives(movedUnit);
      if (resolveDamageOnTakingTurn(toHexId, movedUnit, unitsOnBoard)) return;
    }
    // Check Spear Fighter's Momentum Charge passive
    // "The first time this unit moves on its turn, it may move an additional tile in the same direction."
    const momentumNextHex = checkMomentumCharge(currentUnit, fromHexId, toHexId, unitsOnBoard, wasFirstMove);
    // Other "another tile in the same direction for free" passives (e.g. Daybreak Charge, Extreme Momentum, a friendly
    // Tailwind), through the same prompt
    const extraMove = momentumNextHex ? null : getExtraSameDirectionMove(currentUnit, fromHexId, toHexId, unitsOnBoard, moveCost > 0);
    if (extraMove && !isDefeatedByScorch) {
      const armoured = extraMove.armourUpTo > movedUnit.armour ? { ...movedUnit, armour: extraMove.armourUpTo } : movedUnit;
      if (armoured !== movedUnit) setUnitsOnBoard((prev) => (prev[toHexId] ? { ...prev, [toHexId]: { ...prev[toHexId], armour: armoured.armour } } : prev));
      setPendingMomentumCharge({ unitHex: toHexId, nextHex: extraMove.nextHex, unit: armoured, apRemaining: newAp, sourceName: extraMove.name });
      showNotification(
        `${movedUnit.card.name} moved to ${toHexId}. ⚡ ${extraMove.name}${extraMove.armourUpTo > 0 ? ` (armoured up to ${extraMove.armourUpTo})` : ''}: you may move another tile in the same direction to ${extraMove.nextHex} for free!`
      );
      return;
    }
    if (momentumNextHex && !isDefeatedByScorch) {
      setPendingMomentumCharge({
        unitHex: toHexId,
        nextHex: momentumNextHex,
        unit: movedUnit,
        apRemaining: newAp
      });
      showNotification(
        `${movedUnit.card.name} moved to ${toHexId}. ⚡ Momentum Charge triggered! You may move an additional tile in the same direction to ${momentumNextHex} for free!`
      );
      return;
    }

    // "...it may move an additional 2 tiles for free" on its first move each turn (e.g. Burning Trail), one at a time
    if (firstMoveBonus && firstMoveBonus.extraTiles > 0 && !isDefeatedByScorch) {
      const trailChoices = getSurroundingHexes(toHexId).filter((h) => !unitsOnBoard[h] || h === fromHexId);
      if (trailChoices.length > 0) {
        setPendingRabbleMove({
          unitInstanceId: movedUnit.instanceId,
          unitHex: toHexId,
          choices: trailChoices,
          mustMove: false,
          apRemaining: newAp,
          passiveName: firstMoveBonus.name,
          moreTiles: firstMoveBonus.extraTiles - 1,
          scorchImmune: firstMoveBonus.scorchImmune
        });
        showNotification(`${movedUnit.card.name}'s ${firstMoveBonus.name}: you may move up to ${firstMoveBonus.extraTiles} more tile${firstMoveBonus.extraTiles === 1 ? "" : "s"} for free (4 seconds${firstMoveBonus.extraTiles === 1 ? "" : " each"}).`);
        return;
      }
    }
    // Move-through passive (Rabble Rouse), once per turn: after the first move, an optional extra move in any
    // direction to an empty tile. The turn waits for it (3 seconds, then it lapses).
    if (moveThrough && !moveThrough.everyMove && wasFirstMove && !isDefeatedByScorch) {
      const extraChoices = getSurroundingHexes(toHexId).filter((h) => !unitsOnBoard[h] || h === fromHexId);
      if (extraChoices.length > 0) {
        setUnitsOnBoard((prev) => {
          const u = prev[toHexId];
          if (!u) return prev;
          return { ...prev, [toHexId]: { ...u, passiveTurnMarks: { ...(u.passiveTurnMarks || {}), [moveThrough.key]: turnCount } } };
        });
        setPendingRabbleMove({
          unitInstanceId: movedUnit.instanceId,
          unitHex: toHexId,
          choices: extraChoices,
          mustMove: false,
          apRemaining: newAp,
          passiveName: moveThrough.name
        });
        showNotification(`${movedUnit.card.name}'s ${moveThrough.name}: you may move 1 more tile in any direction (4 seconds).`);
        return;
      }
    }

    // "Any time this unit moves on its turn, it may move an additional tile in a different direction" (e.g. Slithering
    // Advance): offered after each move, through the same optional extra-move prompt. The extra tile doesn't offer another.
    const slither = getUnitPassives(currentUnit).find(
      (p) =>
        p.trigger === 'self.movesOnOwnTurn' &&
        (p.effects || []).some((e: any) => e.type === 'move' && e.direction === 'different' && e.extraTiles)
    );
    if (slither && !isDefeatedByScorch) {
      const sameDirection = getSameDirectionNextHex(fromHexId, toHexId);
      const slitherChoices = getSurroundingHexes(toHexId).filter(
        (h) => h !== sameDirection && (!unitsOnBoard[h] || h === fromHexId)
      );
      if (slitherChoices.length > 0) {
        setPendingRabbleMove({
          unitInstanceId: movedUnit.instanceId,
          unitHex: toHexId,
          choices: slitherChoices,
          mustMove: false,
          apRemaining: newAp,
          passiveName: slither.name
        });
        showNotification(`${movedUnit.card.name}'s ${slither.name}: you may move 1 more tile in a different direction (4 seconds).`);
        return;
      }
    }

    // "Any time this unit spends AP to move on its turn, choose a tile in a different direction. Apply knockback 1 to
    // any unit on that tile, then, if it is empty, move this unit to that tile for free" (e.g. Night-Adder's Path)
    const adder = getUnitPassives(currentUnit).find(
      (p) =>
        p.trigger === 'self.spendsApToMove' &&
        (p.effects || []).some((e: any) => e.type === 'knockback' && e.target === 'unitOnChosenTileInDifferentDirection')
    );
    if (adder && moveCost > 0 && !isDefeatedByScorch) {
      const sameDirection = getSameDirectionNextHex(fromHexId, toHexId);
      const adderChoices = getSurroundingHexes(toHexId).filter((h) => h !== sameDirection);
      if (adderChoices.length > 0) {
        setPendingRabbleMove({
          unitInstanceId: movedUnit.instanceId,
          unitHex: toHexId,
          choices: adderChoices,
          mustMove: false,
          apRemaining: newAp,
          passiveName: adder.name,
          knockbackOccupant: true
        });
        showNotification(`${movedUnit.card.name}'s ${adder.name}: choose a tile in a different direction (a unit there is knocked back 1, then it moves there if empty).`);
        return;
      }
    }

    // A free move before an attack (Shifting Strike) doesn't end the turn: the attack comes next
    if (newAp <= 0 && !(isFreeMove && abilityAfterFreeMoveRef.current)) {
      switchTurn(false);
    }
  };

  // "Then, move this unit 1 tile for free. If it is not surrounding an enemy unit afterward, armour up to N" (e.g. Strike
  // and Withdraw): { type: 'armour', target: 'self', upTo, timing: 'afterMove', if: '!self.surroundingEnemyUnit' }, checked
  // once the free move after the attack is done or skipped
  const freeMoveArmourRef = useRef<{ instanceId: string; upTo: number; source: string } | null>(null);
  // "When this unit starts its turn, it may move one tile for free. If it does, the tile it left becomes scorched until
  // the end of your opponent's next turn" (e.g. Flaming Pounce): { type: 'scorchTile', tile: 'tileLeftByThisFreeMove' },
  // checked once that free move is done or skipped
  const freeMoveScorchRef = useRef<{ instanceId: string; startHex: string; source: string; owner: PlayerId; duration?: string } | null>(null);
  useEffect(() => {
    if (pendingFreeMove || !freeMoveScorchRef.current) return;
    const { instanceId, startHex, source, owner, duration } = freeMoveScorchRef.current;
    freeMoveScorchRef.current = null;
    const hex = Object.keys(unitsOnBoard).find((h) => unitsOnBoard[h].instanceId === instanceId);
    if (hex === startHex) return; // (skipped)
    const opponent: PlayerId = owner === 'player1' ? 'player2' : 'player1';
    setScorchedTiles((prev) => ({
      ...prev,
      [startHex]: { expiresOnTurnEndFor: duration === 'untilEndOfTurn' ? owner : opponent, casterPlayer: owner }
    }));
    showNotification(`🔥 ${source}: ${startHex} is scorched!`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingFreeMove]);
  useEffect(() => {
    if (pendingFreeMove || !freeMoveArmourRef.current) return;
    const { instanceId, upTo, source } = freeMoveArmourRef.current;
    freeMoveArmourRef.current = null;
    const hex = Object.keys(unitsOnBoard).find((h) => unitsOnBoard[h].instanceId === instanceId);
    if (!hex) return;
    const u = unitsOnBoard[hex];
    const nextToEnemy = getSurroundingHexes(hex).some((h) => unitsOnBoard[h] && unitsOnBoard[h].owner !== u.owner);
    if (nextToEnemy || u.armour >= upTo) return;
    setUnitsOnBoard((prev) => {
      const h = Object.keys(prev).find((k) => prev[k].instanceId === instanceId);
      return h && prev[h].armour < upTo ? { ...prev, [h]: { ...prev[h], armour: upTo } } : prev;
    });
    showNotification(`${source}: ${u.card.name} isn't next to an enemy, so it armours up to ${upTo}.`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingFreeMove]);

  // Once a free move made "before choosing a target" is done or skipped, target the waiting free ability
  useEffect(() => {
    if (pendingFreeMove || !abilityAfterFreeMoveRef.current) return;
    const ability = abilityAfterFreeMoveRef.current;
    abilityAfterFreeMoveRef.current = null;
    if (!activeTurnUnit) return;
    setActiveAbility(ability);
    showNotification(
      isPromotedAbilityProvider(ability)
        ? `${ability.name}: now choose the abilities from among the promoted cards.`
        : `Now targeting ${ability.name} for free: click an enemy in range (blue tiles).`
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingFreeMove]);

  // Resolves a move-through passive's extra move (Rabble Rouse) onto destHex
  const handleExecuteRabbleMove = (destHex: string) => {
    const pending = pendingRabbleMove;
    if (!pending || !pending.choices.includes(destHex)) return;
    const unitHex = pending.unitHex;
    const unit = unitsOnBoard[unitHex];
    setPendingRabbleMove(null);
    if (!unit) return;
    // Night-Adder's Path: knock the unit on that tile back 1 (away from this unit); then move there only if it is empty
    if (pending.knockbackOccupant && unitsOnBoard[destHex]) {
      const occupant = unitsOnBoard[destHex];
      const dest = isImmuneToKnockback(occupant) ? null : getKnockbackDestination(unitHex, destHex, 1, unitsOnBoard);
      const cleared = Boolean(dest && dest.tilesMoved > 0 && dest.finalHex !== destHex);
      setUnitsOnBoard((prev) => {
        let next = prev;
        if (cleared && dest && next[destHex]) {
          next = { ...next };
          const o = next[destHex];
          delete next[destHex];
          next[dest.finalHex] = { ...o, hexId: dest.finalHex };
        }
        return applyKnockbackRiders(next, unit, occupant.instanceId);
      });
      if (!cleared) {
        showNotification(`${unit.card.name}'s ${pending.passiveName}: knocked back ${occupant.card.name}, but the tile is still occupied.`);
        if (pending.apRemaining <= 0) switchTurn(false);
        return;
      }
      // The tile is empty now: carry on with the move below (the knockback has already been queued)
      setPendingRabbleMove(null);
      setUnitsOnBoard((prev) => {
        const u = prev[unitHex];
        if (!u || prev[destHex]) return prev;
        const next = { ...prev };
        delete next[unitHex];
        next[destHex] = { ...u, hexId: destHex };
        return applyMoveTriggers(next, u.instanceId, [destHex], unitHex);
      });
      setActiveTurnUnitHex(destHex);
      setSelectedHex(destHex);
      showNotification(`${unit.card.name}'s ${pending.passiveName}: knocked back ${occupant.card.name} and moved to ${destHex}.`);
      if (pending.apRemaining <= 0) switchTurn(false);
      return;
    }
    // Scorched landing tile, as with Momentum Charge
    const scorchDmg =
      !pending.scorchImmune && !isImmuneToScorchDamage(unit) && isTileScorched(destHex, unitsOnBoard, scorchedTiles) ? 4 : 0;
    let armour = unit.armour;
    let counters = unit.damageCounters;
    if (scorchDmg > 0) {
      const absorbed = Math.min(armour, scorchDmg);
      armour -= absorbed;
      counters += scorchDmg - absorbed;
    }
    const isDefeated = counters >= unit.card.hp;
    setUnitsOnBoard((prev) => {
      const next = { ...prev };
      delete next[unitHex];
      if (isDefeated) {
        if (unit.card.type !== 'token') {
          if (unit.owner === 'player1') setPlayer1Graveyard((g) => [...g, unit.card]);
          else setPlayer2Graveyard((g) => [...g, unit.card]);
        }
      } else {
        next[destHex] = { ...unit, hexId: destHex, armour, damageCounters: counters };
      }
      checkVictory(next);
      return isDefeated ? next : applyMoveTriggers(next, unit.instanceId, [destHex], unitHex);
    });
    playCardDrawSound();
    if (isDefeated) {
      setActiveTurnUnitHex(null);
      setSelectedHex(null);
      showNotification(`${unit.card.name} landed on a scorched tile, took 4 damage, and was defeated!`);
      switchTurn(false);
      return;
    }
    setActiveTurnUnitHex(destHex);
    setSelectedHex(destHex);
    showNotification(
      `${unit.card.name}'s ${pending.passiveName}: ${pending.throughHex ? `passed through ${pending.throughHex} and ` : ''}landed on ${destHex}${scorchDmg > 0 ? ' (took 4 scorched tile damage)' : ''}.`
    );
    if (pending.lootAfterLanding) {
      triggerLoot(unit.owner, pending.lootAfterLanding, pending.passiveName, unit.card.name, { unitHex: destHex, afterAp: pending.apRemaining });
      return;
    }
    // Another free tile to offer (e.g. Burning Trail's second extra tile)
    if (pending.moreTiles && pending.moreTiles > 0) {
      const more = getSurroundingHexes(destHex).filter((h) => !unitsOnBoard[h] || h === unitHex);
      if (more.length > 0) {
        setPendingRabbleMove({ ...pending, unitHex: destHex, throughHex: undefined, choices: more, mustMove: false, moreTiles: pending.moreTiles - 1 });
        showNotification(`${pending.passiveName}: you may move 1 more tile for free (4 seconds).`);
        return;
      }
    }
    if (pending.apRemaining <= 0) switchTurn(false);
  };

  // Skips (or lets lapse) an optional move-through extra move
  const handleDeclineRabbleMove = (reason: 'skip' | 'timeout') => {
    const pending = pendingRabbleMove;
    if (!pending || pending.mustMove) return;
    setPendingRabbleMove(null);
    showNotification(
      reason === 'timeout' ? `${pending.passiveName}: the extra move lapsed.` : `${pending.passiveName}: skipped the extra move.`
    );
    if (pending.apRemaining <= 0) switchTurn(false);
  };

  // 4-second window for an optional move-through extra move
  useEffect(() => {
    if (!pendingRabbleMove || pendingRabbleMove.mustMove) return;
    setRabbleSecondsLeft(4);
    const startedAt = Date.now();
    const interval = setInterval(() => {
      const left = Math.max(0, 4 - Math.floor((Date.now() - startedAt) / 1000));
      setRabbleSecondsLeft(left);
    }, 200);
    const timeout = setTimeout(() => handleDeclineRabbleMove('timeout'), 4000);
    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingRabbleMove]);

  const handleExecuteMomentumCharge = (targetHex?: string) => {
    if (!pendingMomentumCharge) return;
    const { unitHex, nextHex, unit, apRemaining } = pendingMomentumCharge;
    const destHex = targetHex || nextHex;
    if (destHex !== nextHex) return;

    const passives = getUnitPassives(unit);
    const wasScorched = isTileScorched(destHex, unitsOnBoard, scorchedTiles);
    const isImmuneToScorch =
      isImmuneToScorchDamage(unit);

    let scorchDmg = !isImmuneToScorch && wasScorched ? 4 : 0;
    let finalArmour = unit.armour;
    let finalDamageCounters = unit.damageCounters;

    if (scorchDmg > 0) {
      if (finalArmour >= scorchDmg) {
        finalArmour -= scorchDmg;
      } else {
        finalDamageCounters += scorchDmg - finalArmour;
        finalArmour = 0;
      }
    }
    const isDefeated = scorchDmg > 0 && finalDamageCounters >= unit.card.hp;

    setUnitsOnBoard((prev) => {
      const next = { ...prev };
      delete next[unitHex];
      if (isDefeated) {
        if (unit.card.type !== 'token') {
          if (unit.owner === 'player1') setPlayer1Graveyard((g) => [...g, unit.card]);
          else setPlayer2Graveyard((g) => [...g, unit.card]);
        }
      } else {
        const moveDir = getHexMovementDirection(unitHex, destHex);
        const nextMovedDirections =
          moveDir !== null
            ? [...(unit.movedDirectionsThisTurn || []), moveDir]
            : unit.movedDirectionsThisTurn || [];
        // Moving on in the same direction may grant a next-attack buff (e.g. Unstoppable Charge)
        next[destHex] = applyStraightLineMoveBuff({
          ...unit,
          hexId: destHex,
          armour: finalArmour,
          damageCounters: finalDamageCounters,
          movedDirectionsThisTurn: nextMovedDirections
        }).unit;
      }
      const syncRes = syncLeaderOfTheBunch(next, allCardList);
      syncRes.logMessages.forEach((msg) => showNotification(msg));
      syncRes.defeatedUnits.forEach((defUnit) => {
        delete syncRes.updatedBoard[defUnit.hexId];
        if (defUnit.card.type !== 'token') {
          if (defUnit.owner === 'player1') {
            setPlayer1Graveyard((g) => [...g, defUnit.card]);
          } else {
            setPlayer2Graveyard((g) => [...g, defUnit.card]);
          }
        }
        showNotification(`👑 ${defUnit.card.name} lost surrounding allies and succumbed to its wounds!`);
      });
      checkVictory(syncRes.updatedBoard);
      return syncRes.updatedBoard;
    });

    setPendingMomentumCharge(null);

    if (isDefeated) {
      setActiveTurnUnitHex(null);
      setSelectedHex(null);
      showNotification(`${unit.card.name} charged onto a scorched tile, took 4 damage, and was defeated!`);
      switchTurn(false);
      return;
    }

    setActiveTurnUnitHex(destHex);
    setSelectedHex(destHex);
    playCardDrawSound();
    showNotification(`⚡ ${unit.card.name} surged an additional tile to ${destHex} via ${pendingMomentumCharge.sourceName || 'Momentum Charge'} (Free)!`);
    const surgedId = unit.instanceId;
    setUnitsOnBoard((prev) => applyMoveTriggers(prev, surgedId, [destHex], unitHex));

    if (apRemaining <= 0) {
      switchTurn(false);
    }
  };

  const handleDeclineMomentumCharge = () => {
    if (!pendingMomentumCharge) return;
    const { apRemaining, unit } = pendingMomentumCharge;
    setPendingMomentumCharge(null);
    showNotification(`${unit.card.name} finished moving.`);
    if (apRemaining <= 0) {
      switchTurn(false);
    }
  };

  // Universal Draw Action (Rule 6.2.2)
  // Allow units to use the universal draw action every time they take a turn (just once per their turn, no other restriction).
  const handleUniversalDraw = () => {
    moveRunRef.current = null;
    if (lockedAssist || pendingAssistDeployment || providerChain || readySpellReact) {
      showNotification("Locked in or active choice pending: Resolve your current action first.");
      return;
    }
    if (!activeTurnUnit || activeTurnUnit.usedUniversalDrawThisTurn) return;
    // "...must spend an additional 1AP to use the Universal Draw Action" (e.g. Ear Ringer)
    const drawCost = 1 + (activeTurnUnit.statuses?.includes(DRAW_TAX) ? 1 : 0);
    if (activeTurnUnit.currentAp < drawCost) {
      if (drawCost > 1) showNotification(`Drawing costs ${drawCost} AP for ${activeTurnUnit.card.name} this turn (Ear Ringer).`);
      return;
    }
    const heatBlock = getMustMoveFirstBlock(activeTurnUnit, unitsOnBoard);
    if (heatBlock) {
      showNotification(heatBlock);
      return;
    }
    const drawBlock = getDrawBlock(activeTurnUnit, unitsOnBoard);
    if (drawBlock) {
      showNotification(`${activeTurnUnit.card.name} cannot use the draw action (${drawBlock}).`);
      return;
    }
    if (activeDeck.length === 0) {
      showNotification("Your deck is empty.");
      return;
    }
    // The draw is an action an enemy's readied react may interrupt (e.g. Ready Spell)
    if (offerReadySpellInterrupt({ kind: 'draw' })) return;

    const passives = getUnitPassives(activeTurnUnit);
    const drawReplacement = getDrawReplacement(passives);
    const hasRapidCatalog = Boolean(drawReplacement);

    const newAp = activeTurnUnit.currentAp - drawCost;
    setUnitsOnBoard((prev) => ({
      ...prev,
      [activeTurnUnit.hexId]: {
        ...activeTurnUnit,
        currentAp: newAp,
        usedUniversalDrawThisTurn: true
      }
    }));

    if (hasRapidCatalog) {
      playCardDrawSound();
      if (activeDeck.length === 1) {
        const drawnCard = activeDeck[0];
        if (activePlayer === 'player1') {
          setPlayer1Hand((h) => [...h, drawnCard]);
          setPlayer1Deck([]);
        } else {
          setPlayer2Hand((h) => [...h, drawnCard]);
          setPlayer2Deck([]);
        }
        showNotification(`${activeTurnUnit.card.name}'s ${drawReplacement!.name} drew the last card of the deck (${drawnCard.name})!`, {
          privateTo: activePlayer,
          publicText: `${activeTurnUnit.card.name}'s ${drawReplacement!.name} drew the last card of the deck!`
        });
        if (newAp <= 0) {
          switchTurn(false);
        }
        return;
      }

      const top2 = activeDeck.slice(0, drawReplacement!.count);
      setResearchPending({
        cards: top2,
        player: activePlayer,
        sourceTitle: drawReplacement!.name,
        unitName: activeTurnUnit.card.name,
        afterAp: newAp,
        // (it replaces the draw: the card taken is drawn)
        drawsCard: true
      });
      showNotification(`${activeTurnUnit.card.name} activated ${drawReplacement!.name}! Choose 1 of the top ${drawReplacement!.count} cards for your hand.`);
      return;
    }

    const drawnCard = activeDeck[0];
    noteCardDrawn(activePlayer);
    if (activePlayer === 'player1') {
      setPlayer1Hand((h) => [...h, drawnCard]);
      setPlayer1Deck((d) => d.slice(1));
    } else {
      setPlayer2Hand((h) => [...h, drawnCard]);
      setPlayer2Deck((d) => d.slice(1));
    }

    playCardDrawSound();
    showNotification(`${activeTurnUnit.card.name} used Universal Draw (1 AP spent, 1 card drawn).`);
    healOnDraw(activeTurnUnit, 1);

    // Automatically end turn when actions cannot be taken
    if (newAp <= 0) {
      switchTurn(false);
    }
  };
    // Resolves area abilities (Exploding Fireball, Whirlwind Execution, Acidic Bile, etc.) from card data
    // landHex: where a straight-line move that ends on a unit lands (around it), once chosen (e.g. Aerial Apex)
    const executeAreaAbility = (ability: CardAbility, targetHex: string, extra?: { path?: string[]; targetHexes?: string[]; landHex?: string }) => {
    if (!activeTurnUnit || !activeTurnUnitHex) return;
    const cost = getAbilityApCost(ability);

    // "Move up to N tiles in a straight line for free, then ..." (e.g. Spitfire Landing): the drawn path is the move.
    // It must end on an empty tile; units on the way block it unless this unit flies over them (e.g. Aerial Apex,
    // which also damages enemies passed over).
    let casterHex: string = activeTurnUnitHex;
    let board: Record<string, BattlefieldUnit> = unitsOnBoard;
    let moveNote = '';
    const moveDefeated: BattlefieldUnit[] = [];
    if (getSelfStraightLineMove(ability) && extra?.path && extra.path.length > 0) {
      const path = extra.path;
      const dest = path[path.length - 1];
      const flier = getMoveThroughPassive(activeTurnUnit, turnCount);
      // A passive that lets it move over units on every move (the ghosts, Aerial Apex): it may move over them, and end
      // on one (its effects, then it lands on an empty tile around it, clicked on the board)
      const overPassive = flier?.everyMove && flier.throughUnits ? flier : null;
      const passable = (u: BattlefieldUnit) => Boolean(overPassive && (overPassive.anyUnit || u.owner !== activeTurnUnit.owner));
      // ...or the move itself ignores units in the way (e.g. Ride the Gale)
      const ignoresUnits = Boolean(getSelfStraightLineMove(ability)?.ignoreUnits);
      const over = path.slice(0, -1).filter((h) => board[h]);
      const destUnit = board[dest];
      const landsOnUnit = Boolean(destUnit && passable(destUnit));
      if ((destUnit && !landsOnUnit) || over.some((h) => !ignoresUnits && !passable(board[h]))) {
        showNotification(`${ability.name}: the move must end on an empty tile${overPassive || ignoresUnits ? '' : ', with no units in the way'}.`);
        return;
      }
      if (landsOnUnit && !extra?.landHex) {
        if (isUnitMovementDisabled(activeTurnUnit)) {
          showNotification(getMoveBlockedMessage(activeTurnUnit));
          return;
        }
        const landing = getSurroundingHexes(dest).filter((h) => !board[h] || h === casterHex);
        if (landing.length === 0) {
          showNotification(`${ability.name}: there's no empty tile around ${destUnit!.card.name} to land on.`);
          return;
        }
        askCardChoice(
          {
            title: overPassive!.name,
            message: `${activeTurnUnit.card.name} moves over ${destUnit!.card.name}: choose the empty tile around it to land on.`,
            player: activePlayer,
            board: 'tile',
            options: landing.map((h) => ({ label: h, value: h, hex: h }))
          },
          (land) => executeAreaAbility(ability, targetHex, { ...extra, landHex: land })
        );
        return;
      }
      const landHex = landsOnUnit && extra?.landHex ? extra.landHex : dest;
      if (landsOnUnit && board[landHex] && landHex !== casterHex) {
        showNotification(`${ability.name}: ${landHex} isn't empty any more.`);
        return;
      }
      if (isUnitMovementDisabled(activeTurnUnit)) {
        showNotification(getMoveBlockedMessage(activeTurnUnit));
        return;
      }
      board = { ...board };
      delete board[casterHex];
      let movedUnit: BattlefieldUnit = {
        ...activeTurnUnit,
        hexId: landHex,
        movedThisTurn: true,
        movesThisTurn: (activeTurnUnit.movesThisTurn || 0) + 1,
        tilesMovedThisTurn: (activeTurnUnit.tilesMovedThisTurn || 0) + path.length
      };
      // The passive's effects on each unit moved over, and the one ended on (e.g. Aerial Apex: 3 damage to enemies)
      let passiveNote = '';
      const overHexes = path.filter((h) => board[h]);
      if (overPassive && overHexes.length > 0) {
        const r = resolveMoveOverPassive(board, movedUnit, overHexes, overPassive);
        board = r.events.length > 0 ? applyDamageEventsAndPassives(r.events, r.board) : r.board;
        movedUnit = r.mover;
        moveDefeated.push(...r.defeated);
        if (r.notes.length > 0) passiveNote = ` (${overPassive.name}: ${r.notes.join('; ')})`;
        if (r.loot > 0) triggerLoot(activeTurnUnit.owner, r.loot, overPassive.name, activeTurnUnit.card.name);
      }
      board[landHex] = movedUnit;
      moveNote = ` Moved ${path.length} tile(s) to ${dest}${
        over.length > 0 || landsOnUnit ? ` over ${overHexes.map((h) => unitsOnBoard[h].card.name).join(', ')}` : ''
      }${landsOnUnit ? `, landing on ${landHex}` : ''}${passiveNote}.`;
      // (moving sets off move triggers, e.g. Lock-Step, damage for moving)
      board = applyMoveTriggers(board, activeTurnUnit.instanceId, landsOnUnit ? [...path, landHex] : path, casterHex);
      casterHex = Object.keys(board).find((h) => board[h].instanceId === activeTurnUnit.instanceId) || dest;
      if (!board[casterHex]) {
        // The move itself destroyed it (e.g. damage for moving)
        setUnitsOnBoard(board);
        setActiveAbility(null);
        showNotification(`${activeTurnUnit.card.name} used ${ability.name} and was destroyed while moving.`);
        checkVictory(board);
        return;
      }
    }

    // "Move / place this unit on the target tile, then ..." (e.g. Bright Swoop, Super Jump, Smothering Drop, Sludge Wave):
    // a self move or place effect onto the target tile comes first, so the area is centred where it lands
    let tilesTravelled = 0;
    const selfTileMove: any = (ability.effects || []).find(
      (e: any) => (e.type === 'move' || e.type === 'place') && e.target === 'self' && e.tile === 'target'
    );
    if (selfTileMove && targetHex !== casterHex) {
      if (board[targetHex]) {
        showNotification(`${ability.name}: the unit must land on an empty tile.`);
        return;
      }
      tilesTravelled = getHexDistance(casterHex, targetHex);
      const mover = board[casterHex];
      board = { ...board };
      delete board[casterHex];
      board[targetHex] = {
        ...mover,
        hexId: targetHex,
        ...(selfTileMove.type === 'move'
          ? {
              movedThisTurn: true,
              movesThisTurn: (mover.movesThisTurn || 0) + 1,
              tilesMovedThisTurn: (mover.tilesMovedThisTurn || 0) + tilesTravelled
            }
          : {})
      };
      moveNote = ` ${selfTileMove.type === 'move' ? 'Moved' : 'Placed'} on ${targetHex}.`;
      casterHex = targetHex;
      if (selfTileMove.type === 'move') board = applyMoveTriggers(board, mover.instanceId, [targetHex], mover.hexId);
    }
    // Pulls before the damage (e.g. Eye of the Storm: "Pull all enemy units that are exactly Range 2 from this unit 1
    // tile toward this unit. Then deal 5 damage to all surrounding enemy units")
    const prePull: any = (ability.effects || []).find(
      (e: any) => e.type === 'pull' && typeof e.target === 'string' && e.target.startsWith('enemyUnitsAtExactlyRange:')
    );
    if (prePull) {
      const r = parseInt(prePull.target.split(':')[1], 10);
      const pulled = Object.keys(board).filter(
        (h) =>
          board[h].owner !== activePlayer &&
          getHexDistance(casterHex, h) === r &&
          !isImmuneToNonDamageEffects(board[h]) &&
          !cannotBeMovedByOthers(board[h])
      );
      pulled.forEach((h) => {
        const dest = getPullDestination(casterHex, h, typeof prePull.distance === 'number' ? prePull.distance : 1, board);
        if (dest === h) return;
        const u = board[h];
        board = { ...board };
        delete board[h];
        board[dest] = { ...u, hexId: dest };
      });
      if (pulled.length > 0) moveNote += ` Pulled ${pulled.length} enemy unit(s) in.`;
    }
    // Knockback before the damage (e.g. Sludge Wave: "Apply knockback 1 to all surrounding enemy units, then deal 3
    // damage to them"): the damage follows the units to where they land
    let knockedHexes: string[] | undefined;
    const preKnockback: any = (ability.effects || []).find(
      (e: any, i: number, all: any[]) =>
        e.type === 'knockback' &&
        e.target === 'enemyUnitsSurroundingSelf' &&
        all.findIndex((d: any) => d.type === 'damage') > i
    );
    if (preKnockback) {
      const around = getSurroundingHexes(casterHex).filter((h) => board[h] && board[h].owner !== activePlayer);
      const ids = around.map((h) => board[h].instanceId);
      const kb = knockBackUnits(board, casterHex, around, typeof preKnockback.distance === 'number' ? preKnockback.distance : 1, (u) =>
        isImmuneToKnockback(u)
      );
      board = kb.board;
      knockedHexes = kb.landed;
      ids.forEach((id) => (board = applyKnockbackRiders(board, board[casterHex], id)));
      knockedHexes = ids
        .map((id) => Object.keys(board).find((h) => board[h].instanceId === id))
        .filter((h): h is string => Boolean(h));
    }

    const res = resolveAreaAttack(ability, casterHex, targetHex, board, activePlayer, {
      path: getSelfStraightLineMove(ability) ? undefined : extra?.path,
      apSpent: getApSpent(ability),
      tilesTravelled,
      knockedHexes,
      targetHexes: extra?.targetHexes,
      previousUses: activeTurnUnit.usedTurnCounts?.[ability.id] || 0
    });
    if (!res) return;
    res.defeated.push(...moveDefeated);
    // "This unit's turn ends" (e.g. Borrowing 100,000 Bones)
    const endsTurn = (ability.effects || []).some((e: any) => e.type === 'endTurn' && e.target === 'self');
    const newAp = endsTurn ? 0 : Math.max(0, activeTurnUnit.currentAp - cost);
    const nextCounts = recordAbilityUse(activeTurnUnit.usedTurnCounts || {}, ability);

    let finalUnits = { ...res.updatedUnits };
    if (res.damageEvents && res.damageEvents.length > 0) {
      finalUnits = applyDamageEventsAndPassives(res.damageEvents, finalUnits);
    }
    // "Until the end of your opponent's next turn, each of those units must pay an additional 1AP the first time it moves"
    // (e.g. Instant Quicksand): { type: 'increaseMoveCost', target: 'areaHitUnits', scope: 'firstMoveOfTurn' }, on every
    // unit the area hit that is still in play (the same first-move tax as Cold Feet's)
    if (ability.effects?.some((e: any) => e.type === 'increaseMoveCost' && e.target === 'areaHitUnits')) {
      res.hitHexes.forEach((h) => {
        const u = finalUnits[h];
        if (!u || u.instanceId === activeTurnUnit.instanceId || u.statuses?.includes(MOVE_TAX)) return;
        finalUnits[h] = { ...u, statuses: [...(u.statuses || []), MOVE_TAX] };
      });
    }
    // "...and knockback 1 each unit hit" (e.g. Thrash and Flail): push every surviving unit hit away from the caster,
    // nearest first so units further out don't block the ones behind them
    const areaKnockback: any = ability.effects?.find((e: any) => e.type === 'knockback' && e.target === 'areaHitUnits');
    if (areaKnockback?.rotation && res.hitHexes.length > 0) {
      // "Then, applies knockback 1 clockwise around this unit" (e.g. Clockwise Sweep): all units move at once
      const rot = rotateUnitsAround(finalUnits, casterHex, res.hitHexes, areaKnockback.rotation, (u) => isImmuneToKnockback(u));
      finalUnits = rot.board;
      rot.moved.forEach(({ to }) => {
        const u = finalUnits[to];
        if (u) finalUnits = applyKnockbackRiders(finalUnits, activeTurnUnit, u.instanceId);
      });
    } else if (areaKnockback && res.hitHexes.length > 0) {
      const kbTiles = typeof areaKnockback.distance === 'number'
        ? areaKnockback.distance
        : typeof areaKnockback.amount === 'number' ? areaKnockback.amount : 1;
      const order = [...res.hitHexes].sort((a, b) => getHexDistance(casterHex, a) - getHexDistance(casterHex, b));
      order.forEach((h) => {
        const u = finalUnits[h];
        if (!u || h === casterHex || isImmuneToKnockback(u)) return;
        const dest = getKnockbackDestination(casterHex, h, kbTiles, finalUnits);
        if (dest.tilesMoved > 0 && dest.finalHex !== h) {
          finalUnits = { ...finalUnits };
          delete finalUnits[h];
          finalUnits[dest.finalHex] = { ...u, hexId: dest.finalHex };
        }
        finalUnits = applyKnockbackRiders(finalUnits, activeTurnUnit, u.instanceId);
      });
    }
    // "Then, apply knockback 1 to all surrounding units" after the damage (e.g. Bass Tremor), friendly ones too
    const postKnockback: any = (ability.effects || []).find(
      (e: any, i: number, all: any[]) =>
        e.type === 'knockback' &&
        e.target === 'allUnitsSurroundingSelf' &&
        all.findIndex((d: any) => d.type === 'damage') < i
    );
    if (postKnockback) {
      const around = getSurroundingHexes(casterHex).filter((h) => finalUnits[h]);
      const ids = around.map((h) => finalUnits[h].instanceId);
      finalUnits = knockBackUnits(finalUnits, casterHex, around, typeof postKnockback.distance === 'number' ? postKnockback.distance : 1, (u) =>
        isImmuneToKnockback(u)
      ).board;
      ids.forEach((id) => (finalUnits = applyKnockbackRiders(finalUnits, activeTurnUnit, id)));
    }
    const caster = finalUnits[casterHex];
    // Passives that armour this unit whenever it attacks (e.g. Steal Plate): "the target" is the unit on the target tile
    const areaOnAttackArmour = getOnAttackSelfArmour(activeTurnUnit, (board[targetHex]?.armour || 0) > 0);
    // First-attack heal per hit (e.g. Bloodrush): every hit that landed on any unit
    const areaFirstAttackHeal = getFirstAttackHealPerHit(activeTurnUnit);
    // "When this unit uses a melee attack, it heals 3 damage" (e.g. Draining Touch), once for the whole attack
    const areaDrain = isMeleeAttackAbility(ability) && (res.hitsLanded || 0) > 0 ? getMeleeAttackHeal(activeTurnUnit) : null;
    const areaHeal =
      (areaFirstAttackHeal ? areaFirstAttackHeal.perHit * (res.hitsLanded || 0) : 0) + meleeAttackHealFor(areaDrain, res.hitsLanded || 0);
    if (caster) {
      // e.g. Human Cannonball: "...but it cannot move until the end of your opponent's next turn"
      finalUnits[casterHex] = applySelfCannotMove(
        {
          ...caster,
          armour: Math.max(caster.armour, areaOnAttackArmour.upTo),
          damageCounters: Math.max(0, caster.damageCounters - areaHeal),
          currentAp: newAp,
          usedTurnCounts: nextCounts
        },
        ability
      );
    }
    const selfCannotMoveNote = ability.effects?.some((e: any) => e.type === 'cannotMove' && e.target === 'self') && caster
      ? " It can't move until the end of your opponent's next turn."
      : '';
    if (activeTurnUnit && hasNoxiousBurstPassive(activeTurnUnit)) {
      res.defeated.forEach((u) => {
        if (u.owner !== activeTurnUnit.owner && u.hexId) {
          const nb = applyNoxiousBurst(activeTurnUnit, u, u.hexId, finalUnits);
          finalUnits = nb.updatedBoard;
          if (nb.affectedUnits.length > 0) {
            showNotification(
              `☠️ Noxious Burst triggered! ${u.card.name} was slain under Death Mark; surrounding units (${nb.affectedUnits.map((a) => a.card.name).join(', ')}) lose 1AP if they take the next turn!`
            );
          }
        }
      });
    }
    // "When this unit destroys an enemy unit" blasts (e.g. Rigged to Blow)
    res.defeated.forEach((u) => {
      if (u.hexId) finalUnits = applyDestroyTriggers(activeTurnUnit, u, u.hexId, finalUnits, ability);
    });
    // Damage that comes with making a melee attack (e.g. Reverberation Wave, a surrounding Electric Aura)
    if (isMeleeAttackAbility(ability)) finalUnits = resolvePassiveDamage(finalUnits, getMeleeAttackAuraDamage(activeTurnUnit, finalUnits));
    setUnitsOnBoard(finalUnits);
    // Loot from the attack, as for any other attack (e.g. Dead Shot, Smash and Stash, a surrounding Shared Spoils): it
    // dealt damage when an enemy took some
    if (isAttackAbility(ability)) {
      const areaDealtDamage = (res.damageEvents || []).some(
        (ev) => ev.damagedUnitOwner && ev.damagedUnitOwner !== activeTurnUnit.owner && (ev.damageAmount ?? 1) > 0
      );
      const areaKilledEnemy = res.defeated.some((u) => u.owner !== activeTurnUnit.owner);
      getAttackLoots(activeTurnUnit, casterHex, ability, { dealtDamage: areaDealtDamage, killedEnemy: areaKilledEnemy }, finalUnits).forEach(
        (l) => triggerLoot(l.player, l.amount, l.title, activeTurnUnit.card.name)
      );
    }
    if (casterHex !== activeTurnUnitHex) {
      setActiveTurnUnitHex(casterHex);
      setSelectedHex(casterHex);
    }
    // Used up a waiting next-attack buff; maybe grant a next-armour-ability buff (e.g. Perfect Form)
    afterAttackUsed(activeTurnUnit, ability);
    res.defeated.forEach((u) => {
      if (u.card.type === 'token') return;
      if (u.owner === 'player1') setPlayer1Graveyard((g) => [...g, u.card]);
      else setPlayer2Graveyard((g) => [...g, u.card]);
    });
    checkVictory(finalUnits);

    // "Scorch all tiles in the path until your next turn" (e.g. Infernal Breath)
    const pathScorch: any = ability.effects?.find((e: any) => e.type === 'scorchTile' && e.tile === 'allTilesOnPath');
    if (extra?.path && pathScorch) {
      const pathTiles = extra.path;
      const scorchOpponent: PlayerId = activePlayer === 'player1' ? 'player2' : 'player1';
      // ("until the end of your next turn", e.g. Chain Eruption: this turn's end doesn't count)
      const untilYourNextTurn = pathScorch.duration === 'untilEndOfYourNextTurn';
      setScorchedTiles((prev) => {
        const next = { ...prev };
        pathTiles.forEach(
          (h) =>
            (next[h] = untilYourNextTurn
              ? { expiresOnTurnEndFor: activePlayer, casterPlayer: activePlayer, skipTurnEnds: 1 }
              : { expiresOnTurnEndFor: scorchOpponent, casterPlayer: activePlayer })
        );
        return next;
      });
      moveNote += ` Scorched ${pathTiles.join(', ')}.`;
    }
    // Tiles of units its damage hit that it scorches (e.g. Chain-Lantern Combo), until the end of the opponent's next turn
    if (res.scorchHexes.length > 0) {
      const scorchOpponent: PlayerId = activePlayer === 'player1' ? 'player2' : 'player1';
      const hexes = res.scorchHexes;
      setScorchedTiles((prev) => {
        const next = { ...prev };
        hexes.forEach((h) => (next[h] = { expiresOnTurnEndFor: scorchOpponent, casterPlayer: activePlayer }));
        return next;
      });
      moveNote += ` Scorched ${hexes.join(', ')}.`;
    }
    // Scorch the target tile if the ability says so (e.g. Rainbow Geyser: "then that tile becomes scorched")
    const targetScorch: any = ability.effects?.find(
      (e: any) => e.type === 'scorchTile' && (e.tile === 'target' || e.tile === 'targetTile')
    );
    let scorchNote = '';
    if (targetScorch) {
      const opponent: PlayerId = activePlayer === 'player1' ? 'player2' : 'player1';
      setScorchedTiles((prev) => ({
        ...prev,
        [targetHex]: {
          expiresOnTurnEndFor: targetScorch.duration === 'untilEndOfTurn' ? activePlayer : opponent,
          casterPlayer: activePlayer
        }
      }));
      scorchNote = ` Tile ${targetHex} is scorched${targetScorch.duration === 'untilEndOfTurn' ? ' until the end of this turn' : " until the end of your opponent's next turn"}!`;
    }

    playCardDrawSound();
    setActiveAbility(null);
    showNotification(
      `${activeTurnUnit.card.name} used ${ability.name}! ${res.logMessages.join(' ')} (${cost === 0 ? 'Free' : `${cost} AP spent`}, ${newAp} AP remaining).${moveNote}${scorchNote}${selfCannotMoveNote}`
    );

    // Enemies whose armour the area damaged, for their "when its armour takes damage" loot (e.g. Iron Clout)
    lootOnArmourDamaged(
      Object.values(board)
        .filter((u) => u.owner !== activePlayer && u.armour > 0)
        .map((u) => {
          const after = Object.values(res.updatedUnits).find((x) => x.instanceId === u.instanceId);
          return { unit: u, armourLost: u.armour - (after ? after.armour : 0) };
        })
    );

    const anyEnemyDamaged = res.logMessages.some((m) => m.includes('damage') || m.includes('hit') || m.includes('💥'));
    let areaLootAmount = 0;
    let areaLootTitle = '';
    if (anyEnemyDamaged && activeTurnUnit) {
      // The attacker's loot passives (e.g. Short Fuse, Spoils, Iron Clout, Magnetized Plunder): see getAttackerLootPassives
      const areaArmourDealt = Object.values(board).some((u) => {
        if (u.owner === activePlayer || u.armour <= 0) return false;
        const after = Object.values(res.updatedUnits).find((x) => x.instanceId === u.instanceId);
        return u.armour - (after ? after.armour : 0) > 0;
      });
      getAttackerLootPassives(activeTurnUnit, {
        dealtDamage: true,
        damagedEnemy: true,
        dealtToArmour: areaArmourDealt,
        ranged: !isMeleeAttackAbility(ability)
      }).forEach(({ passive, amount }) => {
        if (!canTriggerPassiveThisTurn(activeTurnUnit, passive)) return;
        nextCounts[passive.id || passive.name] = (nextCounts[passive.id || passive.name] || 0) + 1;
        if (amount > areaLootAmount) {
          areaLootAmount = amount;
          areaLootTitle = passive.name;
        }
      });
    }

    if (areaLootAmount > 0) {
      triggerLoot(activePlayer, areaLootAmount, areaLootTitle, activeTurnUnit.card.name, {
        unitHex: casterHex,
        afterAp: ability.inProviderChain && !endsTurn ? undefined : newAp
      });
      return;
    }

    if ((cost > 0 || endsTurn) && newAp <= 0) switchTurn(false);
  };
  // "Armour up to 4. A friendly unit surrounding this one may also armour up to 3" (e.g. Rally Stance): the upTo of the
  // ability's armour effects on itself and on a surrounding friendly unit
  const getArmourUpTo = (ability: CardAbility, who: 'self' | 'friend'): number => {
    const eff: any = ((ability.effects || []) as any[]).find(
      (e: any) =>
        e.type === 'armour' &&
        typeof e.upTo === 'number' &&
        (who === 'self' ? e.target === 'self' || !e.target : String(e.target || '').startsWith('friendly'))
    );
    return eff ? eff.upTo : 0;
  };
  // Handle Ability Trigger (Works from action panel or directly from standee hover)
  // Abilities bring up range indicator (blue) and spend AP
  // freeUse: a promoted ability a provider uses for free that takes effect at once (the provider's cost, if any, is
  // the ability's cost; its uses are recorded through the executable's provider keys)
  const handleAbilityClick = (ability: CardAbility, freeUse = false) => {
    if (!freeUse) ability = withCurrentCost(ability, activeTurnUnit);
    moveRunRef.current = null;
    // Rules keyed to a specific ability still apply when it's used for free through a provider
    const abilityId = ability.promotedAbilityId || ability.id;
    // During an Assist only its own ability may be activated, once (by the assist start effect)
    const isAssistActivation = Boolean(lockedAssist && !lockedAssist.started && ability.id === lockedAssist.ability.id);
    if (pendingAssistDeployment || (lockedAssist && !isAssistActivation)) {
      showNotification("Locked in to Assist deployment/action: Select target/placement or click Cancel Assist.");
      return;
    }
    if (abilityReinforcePending) {
      showNotification(`${abilityReinforcePending.sourceTitle}: Reinforce ${abilityReinforcePending.card.name} or click Skip first.`);
      return;
    }
    // While interrupting with a readied ability (e.g. Ready Spell), only that ability can be used (clicking it again
    // while targeting cancels it, as usual)
    if (readySpellReact?.started && ability.id !== readySpellReact.ability.id) {
      showNotification(`Interrupting: use ${readySpellReact.ability.name}, or click it again to cancel.`);
      return;
    }
    if (providerChain && !freeUse) {
      showNotification(`Finish or cancel ${providerChain.parent.name} first.`);
      return;
    }
    if (pendingRabbleMove) {
      showNotification(`Finish ${pendingRabbleMove.passiveName}'s move first.`);
      return;
    }
    // Using another ability gives up an unused free move
    if (pendingFreeMove) {
      setPendingFreeMove(null);
      setIsMovingMode(false);
    }
    if (!activeTurnUnit) return;
    // (a free use was already checked against its provider's and its own limits)
    const usageCheck = freeUse ? { allowed: true, reason: undefined } : canUseAbilityThisTurn(activeTurnUnit, ability);
    if (!usageCheck.allowed) {
      showNotification(usageCheck.reason || `${ability.name} can only be used once per turn.`);
      return;
    }
    // Limits from enemies around it (e.g. Hypnotic Sway: no abilities that cost 2 or more AP)
    const auraBlock = getAuraAbilityBlock(activeTurnUnit, ability, unitsOnBoard);
    if (auraBlock) {
      showNotification(auraBlock);
      return;
    }
    const cost = getAbilityApCost(ability);
    if (activeTurnUnit.currentAp < cost) {
      showNotification(`Not enough AP to use ${ability.name} (Requires ${cost} AP, has ${activeTurnUnit.currentAp} AP).`);
      return;
    }
    // Choosing an ability leaves move mode (e.g. turned back on by itself after a move, see moveRunRef): otherwise it
    // would come back once the ability is used, instead of the ability being selected again (see abilityRunRef)
    setIsMovingMode(false);
    // An ability that takes effect as soon as it's activated (no target): an enemy's readied ability (e.g. Ready
    // Spell) may interrupt it now. Targeted ones are offered on their target click.
    const isImmediateUse =
      !isAssistActivation && !isPromotedAbilityProvider(ability) && !isTargetedAbility(ability) && !isMultiStageAbility(ability);
    if (isImmediateUse && !freeUse && offerReadySpellInterrupt({ kind: 'ability', ability })) return;
    // Readying one of this unit's own abilities to interrupt with (e.g. Ready Spell): choose it now
    const reactSpec = getReactAbilitySpec(ability);
    if (reactSpec) {
      const options = getReactAbilityChoices(activeTurnUnit, ability, reactSpec.cost);
      if (options.length === 0) {
        showNotification(`${ability.name}: ${activeTurnUnit.card.name} has no ${reactSpec.cost}AP ability to ready.`);
        return;
      }
      setReadySpellChoice({ ability, cost: reactSpec.cost, once: reactSpec.once, onAnyAction: reactSpec.onAnyAction, options });
      return;
    }
    if (abilityKind(ability).armourGift) {
      const surroundingFriends = getSurroundingHexes(activeTurnUnitHex!).filter((h) => {
        const u = unitsOnBoard[h];
        return u && u.owner === activePlayer && h !== activeTurnUnitHex;
      });
      if (surroundingFriends.length === 0) {
        // No surrounding allies to rally: execute immediately on self!
        const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
        const currentCounts = activeTurnUnit.usedTurnCounts || {};
        const newCounts = recordAbilityUse(currentCounts, ability);

        setUnitsOnBoard((prev) => {
          const cur = prev[activeTurnUnitHex!] || activeTurnUnit;
          return {
            ...prev,
            [activeTurnUnitHex!]: {
              ...cur,
              armour: Math.max(cur.armour, getArmourUpTo(ability, 'self')),
              currentAp: newAp,
              usedTurnCounts: newCounts
            }
          };
        });

        playCardDrawSound();
        showNotification(
          `${activeTurnUnit.card.name} used ${ability.name}! (Armoured up to ${getArmourUpTo(ability, 'self')}; no surrounding allies present, ${cost} AP spent, ${newAp} AP remaining).`
        );
        if (!afterArmourAbilityUsed(activeTurnUnit, ability, newAp) && cost > 0 && newAp <= 0) {
          switchTurn(false);
        }
        return;
      }
    }
    // "Prevent up to N damage ... and deal that much back as a react effect" until the end of the opponent's next turn:
    // Ready Stance (the next melee attack against it), Flawless Parry (the next attack of any kind), read from its
    // setReact effect (preventDamage upTo; a trigger that isn't about melee attacks covers any attack)
    // "This unit cannot take damage until the end of your opponent's next turn. When that turn ends, this unit takes 6
    // damage. Other units may move under this unit during that turn, but if a unit ends its turn there, this unit kills
    // it. This unit's turn ends." (e.g. Bounce Up High): { type: 'leaveBoard', target: 'self', until:
    // 'endOfOpponentNextTurn', onReturn: { killUnitOnTile, selfDamage } }. It leaves the board (its tile shows a warning,
    // see airborneTiles) and comes back down on it as that turn ends (see switchTurn).
    const leaveBoard: any = ability.effects?.find((e: any) => e.type === 'leaveBoard' && e.target === 'self');
    if (leaveBoard) {
      const hex = activeTurnUnitHex!;
      const flyerId = activeTurnUnit.instanceId;
      const opponent: PlayerId = activePlayer === 'player1' ? 'player2' : 'player1';
      const flyer: BattlefieldUnit = {
        ...activeTurnUnit,
        currentAp: 0,
        usedTurnCounts: recordAbilityUse(activeTurnUnit.usedTurnCounts || {}, ability)
      };
      // (leaving the board this way isn't dying: no "when this unit dies" effects)
      leftPlayAliveRef.current.add(flyerId);
      setAirborneUnits((prev) => ({
        ...prev,
        [hex]: {
          unit: flyer,
          returnsOnTurnEndOf: opponent,
          selfDamage: typeof leaveBoard.onReturn?.selfDamage === 'number' ? leaveBoard.onReturn.selfDamage : 0,
          killUnitOnTile: Boolean(leaveBoard.onReturn?.killUnitOnTile),
          abilityId: ability.id,
          abilityName: ability.name
        }
      }));
      setUnitsOnBoard((prev) => {
        if (prev[hex]?.instanceId !== flyerId) return prev;
        const next = { ...prev };
        delete next[hex];
        return next;
      });
      playCardDrawSound();
      showNotification(
        `⬆️ ${activeTurnUnit.card.name} used ${ability.name}: it's off the board until the end of your opponent's next turn, then comes back down on ${hex}${
          leaveBoard.onReturn?.killUnitOnTile ? ', killing any unit standing there' : ''
        }${leaveBoard.onReturn?.selfDamage ? `, and takes ${leaveBoard.onReturn.selfDamage} damage` : ''}. Its turn ends.`
      );
      switchTurn(false);
      return;
    }
    // "At the start of your next turn, the unit chosen to take that turn may move 1 tile for free. This unit's turn ends."
    // (e.g. Underfoot Gust): { type: 'grantFreeMove', target: 'unitChosenForNextOwnTurn' } and an endTurn
    if (ability.effects?.some((e: any) => e.type === 'grantFreeMove' && e.target === 'unitChosenForNextOwnTurn')) {
      const newAp = activeTurnUnit.currentAp - cost;
      const newCounts = recordAbilityUse(activeTurnUnit.usedTurnCounts || {}, ability);
      const casterHex = activeTurnUnitHex!;
      setUnitsOnBoard((prev) =>
        prev[casterHex] ? { ...prev, [casterHex]: { ...prev[casterHex], currentAp: newAp, usedTurnCounts: newCounts } } : prev
      );
      setNextTurnFreeMove((prev) => ({ ...prev, [activePlayer]: ability.name }));
      playCardDrawSound();
      showNotification(`${activeTurnUnit.card.name} used ${ability.name}: at the start of your next turn, the unit you choose may move 1 tile for free.`);
      if (ability.effects?.some((e: any) => e.type === 'endTurn') || (cost > 0 && newAp <= 0)) switchTurn(false);
      return;
    }
    if (abilityKind(ability).preventReact) {
      const opponent: PlayerId = activePlayer === 'player1' ? 'player2' : 'player1';
      const newAp = activeTurnUnit.currentAp - cost;
      const currentCounts = activeTurnUnit.usedTurnCounts || {};
      const newCounts = recordAbilityUse(currentCounts, ability);
      const react: any = ability.effects?.find((e: any) => e.type === 'setReact');
      const preventEff: any = (react?.effects || []).find((e: any) => e.type === 'preventDamage');
      const preventUpTo = typeof preventEff?.upTo === 'number' ? preventEff.upTo : 0;
      const anyAttack = !String(react?.trigger || '').toLowerCase().includes('melee');
      setUnitsOnBoard((prev) => ({
        ...prev,
        [activeTurnUnitHex!]: {
          ...activeTurnUnit,
          readyStance: { sourceAbilityName: ability.name, preventUpTo, expiresOnTurnEndFor: opponent, ...(anyAttack ? { anyAttack: true } : {}) },
          currentAp: newAp,
          usedTurnCounts: newCounts
        }
      }));
      playCardDrawSound();
      showNotification(
        `${activeTurnUnit.card.name} used ${ability.name}: the next ${anyAttack ? 'attack' : 'melee attack'} against it has up to ${preventUpTo} damage prevented and dealt back.`
      );
      if (ability.effects?.some((e: any) => e.type === 'endTurn') || (cost > 0 && newAp <= 0)) {
        switchTurn(false);
      }
      return;
    }
    if (abilityKind(ability).lookTopTake) {
      const deck = activePlayer === 'player1' ? player1Deck : player2Deck;
      if (deck.length === 0) {
        showNotification("Your deck is empty.");
        return;
      }
      const newAp = activeTurnUnit.currentAp - cost;
      const currentCounts = activeTurnUnit.usedTurnCounts || {};
      const newCounts = recordAbilityUse(currentCounts, ability);

      setUnitsOnBoard((prev) => ({
        ...prev,
        [activeTurnUnitHex!]: {
          ...activeTurnUnit,
          currentAp: newAp,
          usedTurnCounts: newCounts
        }
      }));

      playCardDrawSound();

      if (deck.length === 1) {
        const drawnCard = deck[0];
        if (activePlayer === 'player1') {
          setPlayer1Hand((h) => [...h, drawnCard]);
          setPlayer1Deck([]);
        } else {
          setPlayer2Hand((h) => [...h, drawnCard]);
          setPlayer2Deck([]);
        }
        showNotification(`${activeTurnUnit.card.name} used ${ability.name}: drew the last card of the deck (${drawnCard.name})!`, {
          privateTo: activePlayer,
          publicText: `${activeTurnUnit.card.name} used ${ability.name}: drew the last card of the deck!`
        });
        if (cost > 0 && newAp <= 0) {
          switchTurn(false);
        }
        return;
      }

      const lookCount: number =
        ((ability.effects || []) as any[]).find((e: any) => e.type === 'lookTop' && typeof e.count === 'number')?.count ?? 1;
      const top2 = deck.slice(0, lookCount);
      setResearchPending({
        cards: top2,
        player: activePlayer,
        sourceTitle: ability.name,
        unitName: activeTurnUnit.card.name,
        afterAp: newAp
      });
      showNotification(`${activeTurnUnit.card.name} activated ${ability.name}! Choose 1 of the top ${lookCount} cards for your hand.`);
      return;
    }
    // Reveal the top cards of your own deck and choose one for your hand (e.g. Foretell)
    const revealChooseEffect: any = ability.effects?.find(
      (e: any) => e.type === 'revealTop' && e.deck === 'own' && e.chooseOneToHand
    );
    if (revealChooseEffect) {
      const deck = activePlayer === 'player1' ? player1Deck : player2Deck;
      if (deck.length === 0) {
        showNotification("Your deck is empty.");
        return;
      }
      const newAp = activeTurnUnit.currentAp - cost;
      const currentCounts = activeTurnUnit.usedTurnCounts || {};
      const newCounts = recordAbilityUse(currentCounts, ability);

      setUnitsOnBoard((prev) => ({
        ...prev,
        [activeTurnUnitHex!]: {
          ...activeTurnUnit,
          currentAp: newAp,
          usedTurnCounts: newCounts
        }
      }));

      playCardDrawSound();
      const revealCount = typeof revealChooseEffect.count === 'number' ? revealChooseEffect.count : 2;
      setResearchPending({
        cards: deck.slice(0, revealCount),
        player: activePlayer,
        sourceTitle: ability.name,
        unitName: activeTurnUnit.card.name,
        afterAp: newAp,
        restOnTop: Boolean(revealChooseEffect.restOnTop),
        offerReinforce: Boolean(ability.effects?.some((e: any) => e.type === 'reinforce' && e.card === 'chosenCard')),
        unitHex: activeTurnUnitHex!,
        drawsCard: /\bdraw\b/i.test(ability.text || '')
      });
      showNotification(`${activeTurnUnit.card.name} activated ${ability.name}! Choose 1 of the revealed cards for your hand.`);
      return;
    }
    // Reveal the top card of the opponent's deck; you may put it on the bottom (e.g. Foreknowledge, like Fatesteal)
    const revealEnemyEffect: any = ability.effects?.find(
      (e: any) => e.type === 'revealTop' && (e.deck === 'enemy' || e.deck === 'opponent')
    );
    if (revealEnemyEffect) {
      const opponent: PlayerId = activePlayer === 'player1' ? 'player2' : 'player1';
      const enemyDeck = opponent === 'player1' ? player1Deck : player2Deck;
      if (enemyDeck.length === 0) {
        showNotification("Your opponent's deck is empty.");
        return;
      }
      const newAp = activeTurnUnit.currentAp - cost;
      const currentCounts = activeTurnUnit.usedTurnCounts || {};
      const newCounts = recordAbilityUse(currentCounts, ability);

      setUnitsOnBoard((prev) => ({
        ...prev,
        [activeTurnUnitHex!]: {
          ...activeTurnUnit,
          currentAp: newAp,
          usedTurnCounts: newCounts
        }
      }));

      playCardDrawSound();
      setScryPending({
        card: enemyDeck[0],
        player: opponent,
        unitName: activeTurnUnit.card.name,
        isFieldNotes: true,
        sourceTitle: `${ability.name}: Opponent's Top Card`,
        abilityName: ability.name,
        targetPlayer: opponent,
        afterAp: newAp
      });
      showNotification(`${activeTurnUnit.card.name} activated ${ability.name}! Keep your opponent's top card on top or put it on the bottom.`);
      return;
    }
    if (isFieldNotesAbility(ability)) {
      const p1DeckCount = player1Deck.length;
      const p2DeckCount = player2Deck.length;
      if (p1DeckCount === 0 && p2DeckCount === 0) {
        showNotification("Both players' decks are empty.");
        return;
      }
      const newAp = activeTurnUnit.currentAp - cost;
      const currentCounts = activeTurnUnit.usedTurnCounts || {};
      const newCounts = recordAbilityUse(currentCounts, ability);

      setUnitsOnBoard((prev) => ({
        ...prev,
        [activeTurnUnitHex!]: {
          ...activeTurnUnit,
          currentAp: newAp,
          usedTurnCounts: newCounts
        }
      }));

      playCardDrawSound();
      setFieldNotesPending({
        unitName: activeTurnUnit.card.name,
        afterAp: newAp
      });
      showNotification(`${activeTurnUnit.card.name} activated Field Notes! Choose which player's deck to inspect.`);
      return;
    }
    // Area abilities centred on the caster need no target (Whirlwind Execution, Ritual of Pain)
    // (one that moves first, e.g. Spitfire Landing, draws its move as a path instead)
    // (one that moves onto a target tile first, e.g. Bright Swoop, is aimed at that tile instead)
    if (isAreaAttack(ability) && isSelfCentredArea(ability) && !getPathSpec(ability) && ability.target !== 'emptyTile') {
      executeAreaAbility(ability, activeTurnUnitHex!);
      return;
    }
    // "All Freak tokens you control use Explode for free" (e.g. Vile Ceremony): { type: 'tokensUseAbility', source:
    // 'friendlyTokens:<token id>', ability: <its ability id> }. They all explode at the same time: each one deals the
    // damage it would on its own (its remaining health as the ceremony starts) to itself and the units around it, every
    // hit landing on the units as they stand, and the units destroyed are only removed once every blast has landed.
    const tokensUse: any = ability.effects?.find((e: any) => e.type === 'tokensUseAbility');
    if (tokensUse) {
      const tokenId = String(tokensUse.source || '').split(':')[1];
      const tokenDef = (cardsData.tokens || []).find((t) => t.id === tokenId);
      const tokenAbility = tokenDef?.abilities?.find((a) => a.id === tokensUse.ability);
      if (!tokenDef || !tokenAbility) {
        showNotification(`${ability.name}: unknown token ability "${tokensUse.ability}".`);
        return;
      }
      const casterHex = activeTurnUnitHex!;
      const casterId = activeTurnUnit.instanceId;
      const newAp = activeTurnUnit.currentAp - cost;
      const newCounts = recordAbilityUse(activeTurnUnit.usedTurnCounts || {}, ability);
      let board: Record<string, BattlefieldUnit> = {
        ...unitsOnBoard,
        [casterHex]: { ...activeTurnUnit, currentAp: newAp, usedTurnCounts: newCounts }
      };
      const tokenHexes = Object.keys(unitsOnBoard).filter(
        (h) => unitsOnBoard[h].owner === activePlayer && unitsOnBoard[h].card.id === tokenId
      );
      // Each blast: the token's damage effect, with "remaining health" read before any blast lands
      const blasts = tokenHexes.map((h) => {
        const token = board[h];
        const dmgEff: any = tokenAbility.effects?.find((e: any) => e.type === 'damage');
        const perHp = typeof dmgEff?.amount?.perRemainingHealth === 'number' ? dmgEff.amount.perRemainingHealth : 0;
        const amount = typeof dmgEff?.amount === 'number' ? dmgEff.amount : perHp * (token.card.hp - token.damageCounters);
        const hexes = dmgEff?.area === 'selfAndAllUnitsSurroundingSelf' ? [h, ...getSurroundingHexes(h)] : getSurroundingHexes(h);
        return { hex: h, token, amount, hexes: hexes.filter((t) => board[t]) };
      });
      // Every hit lands on the units as they stand (armour and damage counters carried from blast to blast)
      const state: Record<string, { armour: number; counters: number; dealt: number; killer?: BattlefieldUnit }> = {};
      blasts.forEach((b) => {
        b.hexes.forEach((t) => {
          const u = board[t];
          const cur = state[t] || { armour: u.armour, counters: u.damageCounters, dealt: 0 };
          const exec = executeSequentialHits([{ hitIndex: 1, damage: b.amount }], cur.armour, cur.counters, u.card.hp, tokenAbility.id, {
            attacker: b.token,
            target: { ...u, armour: cur.armour, damageCounters: cur.counters },
            ability: tokenAbility,
            attackerHex: b.hex,
            targetHex: t,
            unitsOnBoard: board,
            scorchedTiles
          });
          const dealt = exec.hitResults.reduce((s2, r) => s2 + r.damage, 0);
          state[t] = {
            armour: exec.finalArmour,
            counters: exec.finalDamageCounters,
            dealt: cur.dealt + dealt,
            killer: cur.killer || (exec.isDefeated ? b.token : undefined)
          };
        });
      });
      const defeated: BattlefieldUnit[] = [];
      const events: DamageEvent[] = [];
      Object.entries(state).forEach(([t, st]) => {
        const u = board[t];
        if (st.dealt > 0) events.push({ hexId: t, damagedUnitOwner: u.owner, damageAmount: st.dealt, instanceId: u.instanceId });
        if (st.counters >= u.card.hp) defeated.push({ ...u, hexId: t });
        else board = { ...board, [t]: { ...u, armour: st.armour, damageCounters: st.counters, tookDamageThisTurn: u.tookDamageThisTurn || st.dealt > 0 } };
      });
      defeated.forEach((u) => {
        board = { ...board };
        delete board[u.hexId];
      });
      // (damage reactions only for units still in play; then kill and destroy rules for each unit destroyed)
      board = applyDamageEventsAndPassives(events.filter((e) => board[e.hexId]), board);
      defeated.forEach((u) => {
        board = applyDestroyTriggers(state[u.hexId].killer || blasts[0].token, u, u.hexId, board, tokenAbility);
      });
      const logs = blasts.map((b) => `${tokenDef.name} on ${b.hex} explodes for ${b.amount}`);
      sendToGraveyard(defeated);
      setUnitsOnBoard(board);
      checkVictory(board);
      playCardDrawSound();
      showNotification(
        blasts.length === 0
          ? `${activeTurnUnit.card.name} used ${ability.name}, but you control no ${tokenDef.name} tokens. (${cost} AP spent)`
          : `${activeTurnUnit.card.name} used ${ability.name}: ${logs.join(' • ')}${
              defeated.length > 0 ? ` Destroyed: ${defeated.map((u) => u.card.name).join(', ')}.` : ''
            } (${cost} AP spent)`
      );
      // If the blasts destroyed this unit, the turn-unit watch ends the turn
      if (!Object.values(board).some((u) => u.instanceId === casterId)) return;
      if (cost > 0 && newAp <= 0) switchTurn(false);
      return;
    }
    // Reveal-gated provider (Seer's Visions): paid and revealed on activation. A unit card: choose the free promoted
    // ability (already paid for). Otherwise: draw that card and do the '!revealed.isUnit' effects (armour up to 4).
    // (clicking it again while choosing cancels, as with any provider: the AP stays spent)
    if (isRevealGatedProvider(ability) && !ability.revealPrepaid && !freeUse && activeAbility?.id !== ability.id) {
      const deck = activeTurnUnit.owner === 'player1' ? player1Deck : player2Deck;
      const top = deck[0];
      const revealedUnit = Boolean(top && top.type === 'unit');
      const newAp = activeTurnUnit.currentAp - cost;
      const newCounts = recordAbilityUse(activeTurnUnit.usedTurnCounts || {}, ability);
      const armourEff: any = ability.effects?.find((e: any) => e.type === 'armour' && e.if === '!revealed.isUnit');
      setUnitsOnBoard((prev) => {
        const cur = prev[activeTurnUnitHex!] || activeTurnUnit;
        const armour =
          !revealedUnit && armourEff && typeof armourEff.upTo === 'number' ? Math.max(cur.armour, armourEff.upTo) : cur.armour;
        return { ...prev, [activeTurnUnitHex!]: { ...cur, currentAp: newAp, usedTurnCounts: newCounts, armour } };
      });
      playCardDrawSound();
      if (!top) {
        showNotification(`${ability.name}: your deck is empty, so there is no card to reveal${armourEff ? `. Armoured up to ${armourEff.upTo}` : ''}. (${cost} AP spent)`);
        if (cost > 0 && newAp <= 0) switchTurn(false);
        return;
      }
      if (revealedUnit) {
        setActiveAbility({ ...ability, revealPrepaid: true });
        showNotification(
          `${ability.name}: revealed ${top.name}, a unit card (it stays on top). Choose a qualifying ability from among the promoted cards below to use for free. (${cost} AP spent)`
        );
        return;
      }
      if (ability.effects?.some((e: any) => e.type === 'draw' && e.if === '!revealed.isUnit')) {
        drawCardForPlayer(activeTurnUnit.owner);
        healOnDraw(activeTurnUnit, 1);
      }
      showNotification(
        `${ability.name}: revealed ${top.name}, not a unit card: drew it${armourEff ? ` and armoured up to ${armourEff.upTo}` : ''}. (${cost} AP spent)`
      );
      if (cost > 0 && newAp <= 0) switchTurn(false);
      return;
    }

    // Provider abilities (that allow using a promoted ability for free)
    if (isPromotedAbilityProvider(ability)) {
      if (activeAbility?.id === ability.id) {
        setActiveAbility(null);
        return;
      }
      // "Move this unit up to 1 tile for free, then use up to 2 different 1AP abilities of the promoted unit" (e.g.
      // Best-Laid Plans): a multi-use provider with a free move in its useAbility's before list. It is paid now, the move
      // is made (or skipped), then the abilities are chosen and used as a chain.
      const chainUse: any = ability.effects?.find((e: any) => e.type === 'useAbility');
      const chainBeforeMove: any = (chainUse?.before || []).find((e: any) => e.type === 'move' && e.target === 'self' && e.free);
      const startSpec =
        chainBeforeMove && !freeUse && !providerChain
          ? getProviderChainSpec(ability, (activeTurnUnit.usedTurnCounts?.[ability.id] || 0) > 0, activeTurnUnit.promotedCards?.length || 0)
          : null;
      if (startSpec) {
        if (getQualifyingPromotedAbilities(ability, activeTurnUnit.promotedCards, activeTurnUnit).length === 0) {
          showNotification(`${ability.name}: there is no qualifying ability on the promoted cards.`);
          return;
        }
        const newAp = activeTurnUnit.currentAp - cost;
        const newCounts = recordAbilityUse(activeTurnUnit.usedTurnCounts || {}, ability);
        const casterHexNow = activeTurnUnitHex!;
        setUnitsOnBoard((prev) => {
          const cur = prev[casterHexNow] || activeTurnUnit;
          return { ...prev, [casterHexNow]: { ...cur, currentAp: newAp, usedTurnCounts: newCounts } };
        });
        setProviderChain({
          parent: ability,
          unitInstanceId: activeTurnUnit.instanceId,
          spec: startSpec,
          used: [],
          queue: [],
          phase: 'using',
          promotedCards: activeTurnUnit.promotedCards || []
        });
        playCardDrawSound();
        const canStep = !isUnitMovementDisabled(activeTurnUnit) && getSurroundingHexes(casterHexNow).some((h) => !unitsOnBoard[h]);
        if (!canStep) {
          setActiveAbility(ability);
          showNotification(`${ability.name}: ${cost} AP spent. This unit can't move, so choose the abilities to use now.`);
          return;
        }
        // (the abilities are chosen once the move is made or skipped: see abilityAfterFreeMoveRef)
        abilityAfterFreeMoveRef.current = ability;
        setActiveAbility(null);
        setPendingFreeMove({ unitInstanceId: activeTurnUnit.instanceId, sourceName: ability.name, ...(chainBeforeMove.optional ? {} : { mustMove: true }) });
        setIsMovingMode(true);
        showNotification(`${ability.name}: ${cost} AP spent (${newAp} AP remaining). You may move 1 tile for free first (or Skip), then choose the abilities.`);
        return;
      }
      setActiveAbility(ability);
      showNotification(`${ability.name} selected (${cost} AP). Choose a qualifying ability from among the promoted cards below to use for free.`);
      return;
    }

    // Targeted abilities (attacks, empty tile targeting like Stone Wall/Build Structure/Pitch Camp/Shade Step, tile targeting, wall reinforce)
    if (isTargetedAbility(ability) || isMultiStageAbility(ability)) {
      if (activeAbility?.id === ability.id) {
        if (multiStageState) {
          const pathSpec = getPathSpec(multiStageState.ability);
          if (pathSpec && validatePath(multiStageState.casterHex, multiStageState.targets, pathSpec).valid) {
            handleFinishMultiStage();
            return;
          }
        }
        setActiveAbility(null);
        setMultiStageState(null);
        return;
      }
      // "If this is the first ability this unit used this turn, you may move this unit 1 tile for free before declaring
      // the target" (e.g. Full Moon Thrust): the free move comes first, then targeting (see abilityAfterFreeMoveRef)
      const preMove: any = ability.effects?.find(
        (e: any) => e.type === 'move' && e.target === 'self' && e.timing === 'beforeDeclaringAttack' && e.free
      );
      if (
        preMove &&
        !freeUse &&
        !isUnitMovementDisabled(activeTurnUnit) &&
        (!preMove.if || evalAttackerCondition(preMove.if, activeTurnUnit, false) === true) &&
        getSurroundingHexes(activeTurnUnitHex!).some((h) => !unitsOnBoard[h])
      ) {
        abilityAfterFreeMoveRef.current = ability;
        setActiveAbility(null);
        setPendingFreeMove({ unitInstanceId: activeTurnUnit.instanceId, sourceName: ability.name });
        setIsMovingMode(true);
        showNotification(`${ability.name}: you may move 1 tile for free first (click a highlighted tile, or click Skip), then choose the target.`);
        return;
      }
      setActiveAbility(ability);
      // (selected again by itself after each use, see abilityRunRef)
      abilityRunRef.current =
        !freeUse && !ability.inProviderChain && !ability.prepaidByParent && !ability.id.includes('__')
          ? { unitId: activeTurnUnit.instanceId, ability, usesBefore: activeTurnUnit.usedTurnCounts?.[ability.id] || 0 }
          : null;
      if (isMultiStageAbility(ability)) {
        const initialState: MultiStageState = {
          ability,
          casterHex: activeTurnUnitHex!,
          stage: 1,
          targets: []
        };
        setMultiStageState(initialState);
        const info = getMultiStageTargetInfo(initialState, unitsOnBoard, activePlayer);
        showNotification(info.promptMessage);
      } else if (isAbilityTargetingEmptyTile(ability)) {
        showNotification(
          `Targeting ${ability.name} (${cost === 0 ? 'Free' : `${cost} AP`}): Click an empty highlighted tile within range.`
        );
      } else if (ability.target === 'obstructingWall') {
        showNotification(
          `Targeting ${ability.name} (${cost === 0 ? 'Free' : `${cost} AP`}): Click an adjacent Obstructing Wall token.`
        );
      } else if (isAbilityTargetingAnyTile(ability)) {
        showNotification(
          `Targeting ${ability.name} (${cost === 0 ? 'Free' : `${cost} AP`}): Click a highlighted tile within range.`
        );
      } else {
        showNotification(
          `Targeting ${ability.name} (${cost === 0 ? 'Free' : `${cost} AP`}): Click a highlighted enemy in range.`
        );
      }
      return;
    }

    // Non-targeted self abilities:
    if (abilityKind(ability).selfHealOnly) {
      const surroundingHexes = getSurroundingHexes(activeTurnUnitHex!);
      const healEff: any = ((ability.effects || []) as any[]).find((e: any) => e.type === 'heal');
      const surroundingMod: any = ((healEff?.modifiers || []) as any[]).find(
        (m: any) => typeof m.setAmount === 'number' && /^self\.surroundingToken:/.test(m.if || '')
      );
      const nearToken = surroundingMod ? String(surroundingMod.if).split(':')[1] : '';
      const nearBonfire = Boolean(nearToken) && surroundingHexes.some((h) => unitsOnBoard[h]?.card.id === nearToken);
      const healAmount: number = nearBonfire ? surroundingMod.setAmount : typeof healEff?.amount === 'number' ? healEff.amount : 0;
      const newDamageCounters = Math.max(0, activeTurnUnit.damageCounters - healAmount);
      const newAp = activeTurnUnit.currentAp - cost;
      const currentCounts = activeTurnUnit.usedTurnCounts || {};
      const newCounts = recordAbilityUse(currentCounts, ability);

      setUnitsOnBoard((prev) => ({
        ...prev,
        [activeTurnUnitHex!]: {
          ...activeTurnUnit,
          damageCounters: newDamageCounters,
          currentAp: newAp,
          usedTurnCounts: newCounts
        }
      }));

      playCardDrawSound();
      showNotification(
        `${activeTurnUnit.card.name} used ${ability.name} and healed ${healAmount} damage!${nearBonfire ? ` (Boosted by an adjacent ${surroundingHexes.map((h) => unitsOnBoard[h]).find((u) => u?.card.id === nearToken)?.card.name})` : ''} (${cost} AP spent, ${newAp} AP remaining).`
      );

      if (cost > 0 && newAp <= 0) {
        switchTurn(false);
      }
      return;
    }

    // Non-targeted self-damaging abilities (e.g. Profane Insight)
    const selfDmgAmount = getAbilitySelfDamage(ability, activeTurnUnit);
    const hasTargetEffects = Boolean(
      (ability.effects || []).some((e: any) => e.type === 'damage' && e.target !== 'self' && e.target !== 'caster') ||
      ability.tags?.includes('melee') ||
      ability.tags?.includes('ranged') ||
      // A tile to click first (e.g. Reckless Leap: move, then take damage)
      isAbilityTargetingAnyTile(ability)
    );

    if (selfDmgAmount > 0 && !hasTargetEffects) {
      let finalArmour = activeTurnUnit.armour;
      let finalDamageCounters = activeTurnUnit.damageCounters;
      let remainingDmg = selfDmgAmount;
      if (finalArmour > 0) {
        const absorbed = Math.min(finalArmour, remainingDmg);
        finalArmour -= absorbed;
        remainingDmg -= absorbed;
      }
      finalDamageCounters += remainingDmg;
      const isDefeated = finalDamageCounters >= activeTurnUnit.card.hp;

      const newAp = activeTurnUnit.currentAp - cost;
      const currentCounts = activeTurnUnit.usedTurnCounts || {};
      const newCounts = recordAbilityUse(currentCounts, ability);

      // (Sanguine Offering, Blood Sage's draw when it takes damage, is handled for every source of damage by the
      // watcher on the board: see 'self.takesDamage' draws)

      setUnitsOnBoard((prev) => {
        const next = { ...prev };
        if (isDefeated) {
          delete next[activeTurnUnitHex!];
          if (activeTurnUnit.card.type !== 'token') {
            if (activeTurnUnit.owner === 'player1') {
              setPlayer1Graveyard((g) => [...g, activeTurnUnit.card]);
            } else {
              setPlayer2Graveyard((g) => [...g, activeTurnUnit.card]);
            }
          }
        } else {
          next[activeTurnUnitHex!] = {
            ...activeTurnUnit,
            armour: finalArmour,
            damageCounters: finalDamageCounters,
            tookDamageThisTurn: true,
            currentAp: newAp,
            usedTurnCounts: newCounts
          };
        }
        let finalSelfNext = next;
        if (selfDmgAmount > 0) {
          finalSelfNext = applyDamageEventsAndPassives(
            [{ hexId: activeTurnUnitHex!, damagedUnitOwner: activeTurnUnit.owner, damageAmount: selfDmgAmount, nonAttack: true }],
            next
          );
        }
        checkVictory(finalSelfNext);
        return finalSelfNext;
      });

      playCardDrawSound();
      showNotification(
        `${activeTurnUnit.card.name} used ${ability.name} and took ${selfDmgAmount} damage!${isDefeated ? ' (Defeated!)' : ''} (${cost === 0 ? 'Free' : `${cost} AP spent`}, ${newAp} AP remaining).`
      );

      if (isDefeated) {
        setActiveTurnUnitHex(null);
        setSelectedHex(null);
        setActiveAbility(null);
        switchTurn(false);
        return;
      }

      if (cost > 0 && newAp <= 0) {
        switchTurn(false);
      }
      return;
    }

    // "Choose a basic unit card from your graveyard and return it to your hand" (e.g. Chilling Insight):
    // { type: 'returnFromGraveyard', filter: { basic: true }, to: 'hand', count: 1 }
    const fromGraveyard: any = ability.effects?.find((e: any) => e.type === 'returnFromGraveyard');
    if (fromGraveyard) {
      const grave = activePlayer === 'player1' ? player1Graveyard : player2Graveyard;
      const picks = grave
        .map((c, i) => ({ c, i }))
        .filter(({ c }) => c.type !== 'token' && (!fromGraveyard.filter?.basic || c.basic));
      if (picks.length === 0) {
        showNotification(`${ability.name}: there is no ${fromGraveyard.filter?.basic ? 'basic unit ' : ''}card in your graveyard.`);
        return;
      }
      const owner = activePlayer;
      const casterId = activeTurnUnit.instanceId;
      const newAp = activeTurnUnit.currentAp - cost;
      const newCounts = recordAbilityUse(activeTurnUnit.usedTurnCounts || {}, ability);
      // (the AP is spent up front; the pick can't be backed out of)
      setUnitsOnBoard((prev) => {
        const h = Object.keys(prev).find((k) => prev[k].instanceId === casterId);
        return h ? { ...prev, [h]: { ...prev[h], currentAp: newAp, usedTurnCounts: newCounts } } : prev;
      });
      setActiveAbility(null);
      askCardChoice(
        {
          title: ability.name,
          message: 'Choose a card from your graveyard to return to your hand.',
          options: picks.map(({ c, i }) => ({ label: `Return ${c.name}`, value: String(i), card: c }))
        },
        (value) => {
          const idx = parseInt(value, 10);
          const setGrave = owner === 'player1' ? setPlayer1Graveyard : setPlayer2Graveyard;
          const setHand = owner === 'player1' ? setPlayer1Hand : setPlayer2Hand;
          const card = grave[idx];
          if (!card) return;
          setGrave((g) => {
            const at = g.indexOf(card);
            return at < 0 ? g : [...g.slice(0, at), ...g.slice(at + 1)];
          });
          setHand((h) => [...h, card]);
          playCardDrawSound();
          showNotification(`${activeTurnUnit.card.name} used ${ability.name}: returned ${card.name} to your hand (${cost} AP spent, ${newAp} AP remaining).`);
          if (cost > 0 && newAp <= 0) switchTurn(false);
        }
      );
      return;
    }

    // "If you control fewer than six Illusory Walls, create an Illusory Wall token on each empty tile at exactly range 2"
    // (e.g. Bubble Shield): { type: 'createToken', token, tile: 'eachEmptyTileAtRange:N', if: 'friendlyTokensAtMost:X:N' }
    const ringTokenEff: any = ability.effects?.find(
      (e: any) => e.type === 'createToken' && typeof e.tile === 'string' && /^eachEmptyTileAtRange:\d+$/.test(e.tile)
    );
    if (ringTokenEff && activeTurnUnitHex) {
      const tokenDef = (cardsData.tokens || []).find((t) => t.id === ringTokenEff.token);
      if (!tokenDef) {
        showNotification(`${ability.name}: unknown token "${ringTokenEff.token}".`);
        return;
      }
      const owned = Object.values(unitsOnBoard).filter((u) => u.owner === activePlayer && u.card.id === tokenDef.id).length;
      const atMost = typeof ringTokenEff.if === 'string' ? ringTokenEff.if.match(/^friendlyTokensAtMost:[^:]+:(\d+)$/) : null;
      if (atMost && owned > parseInt(atMost[1], 10)) {
        showNotification(`${ability.name}: you already control ${owned} ${tokenDef.name} tokens (it needs fewer than ${parseInt(atMost[1], 10) + 1}).`);
        return;
      }
      const r = parseInt(ringTokenEff.tile.split(':')[1], 10);
      const casterHexNow = activeTurnUnitHex;
      const spots = getHexesInRange(casterHexNow, r, r).filter((h) => !unitsOnBoard[h]);
      const tokens: BattlefieldUnit[] = spots.map((h) => ({
        instanceId: newInstanceId(`token_${tokenDef.id}`),
        card: { ...tokenDef, type: 'token' },
        owner: activePlayer,
        hexId: h,
        damageCounters: 0,
        armour: 0,
        currentAp: 0,
        promotedCards: []
      }));
      const newAp = activeTurnUnit.currentAp - cost;
      const newCounts = recordAbilityUse(activeTurnUnit.usedTurnCounts || {}, ability);
      setUnitsOnBoard((prev) => {
        const next = { ...prev };
        tokens.forEach((t) => {
          if (!next[t.hexId!]) next[t.hexId!] = t;
        });
        if (next[casterHexNow]) next[casterHexNow] = { ...next[casterHexNow], currentAp: newAp, usedTurnCounts: newCounts };
        return next;
      });
      playCardDrawSound();
      showNotification(
        `${activeTurnUnit.card.name} used ${ability.name}: ${tokens.length > 0 ? `created ${tokens.length} ${tokenDef.name} token${tokens.length === 1 ? '' : 's'} on ${spots.join(', ')}` : 'there was no empty tile at that range'} (${cost} AP spent, ${newAp} AP remaining).`
      );
      if (cost > 0 && newAp <= 0) switchTurn(false);
      return;
    }

    // "Choose a direction. Move this unit and each friendly unit surrounding it 1 tile in that direction..." (e.g. Call
    // of Cock-a-Doodle-Duty): the direction is a surrounding tile clicked on the board. The units furthest along that
    // direction move first, so those behind can follow; a unit whose next tile is taken (or off the board) is blocked.
    // Its strikes follow in groupMoveStrikeRef's effect.
    const groupMoveEff: any = ability.effects?.find(
      (e: any) => e.type === 'move' && e.target === 'selfAndFriendlyUnitsSurroundingSelf' && e.direction === 'chosen'
    );
    if (groupMoveEff && activeTurnUnitHex) {
      const casterHexNow = activeTurnUnitHex;
      const caster = activeTurnUnit;
      const dirs = getSurroundingHexes(casterHexNow);
      askCardChoice(
        {
          title: ability.name,
          message: `Choose a direction: click a tile next to ${caster.card.name}. It and each friendly unit surrounding it move 1 tile that way.`,
          player: activePlayer,
          board: 'tile',
          options: dirs.map((h) => ({ label: `Toward ${h}`, value: h, hex: h }))
        },
        (dirHex) => {
          const pc = parseHexId(casterHexNow);
          const pd = parseHexId(dirHex);
          if (!pc || !pd) return;
          const c0 = offsetToCube(pc.col, pc.rowIdx);
          const c1 = offsetToCube(pd.col, pd.rowIdx);
          const dq = c1.q - c0.q;
          const dr = c1.r - c0.r;
          const stepOf = (h: string): string | null => {
            const p0 = parseHexId(h);
            if (!p0) return null;
            const c = offsetToCube(p0.col, p0.rowIdx);
            const o = cubeToOffset(c.q + dq, c.r + dr);
            return o.col >= 0 && o.col < 8 && o.rowNum >= 1 && o.rowNum <= 6 ? toHexId(o.col, o.rowNum) : null;
          };
          const along = (h: string) => {
            const p0 = parseHexId(h)!;
            const c = offsetToCube(p0.col, p0.rowIdx);
            return c.q * dq + c.r * dr + -(c.q + c.r) * -(dq + dr);
          };
          const movers = [casterHexNow, ...getSurroundingHexes(casterHexNow).filter((h) => unitsOnBoard[h] && unitsOnBoard[h].owner === activePlayer)]
            .sort((a, b) => along(b) - along(a));
          let next = { ...unitsOnBoard };
          let blockedOthers = 0;
          let newSelfHex = casterHexNow;
          const movedNames: string[] = [];
          const moves: { id: string; from: string; to: string }[] = [];
          movers.forEach((from) => {
            const u = next[from];
            if (!u) return;
            const isSelf = from === casterHexNow;
            if (isUnitMovementDisabled(u) || (!isSelf && cannotBeMovedByOthers(u))) return;
            const to = stepOf(from);
            if (!to || next[to]) {
              if (!isSelf) blockedOthers += 1;
              return;
            }
            delete next[from];
            next[to] = { ...u, hexId: to };
            moves.push({ id: u.instanceId, from, to });
            movedNames.push(u.card.name);
            if (isSelf) newSelfHex = to;
          });
          const newAp = Math.max(0, caster.currentAp - cost);
          const newCounts = recordAbilityUse(caster.usedTurnCounts || {}, ability);
          next[newSelfHex] = { ...next[newSelfHex], currentAp: newAp, usedTurnCounts: newCounts };
          moves.forEach((m) => {
            next = applyMoveTriggers(next, m.id, [m.to], m.from);
          });
          setUnitsOnBoard(next);
          if (newSelfHex !== casterHexNow) {
            setActiveTurnUnitHex(newSelfHex);
            setSelectedHex(newSelfHex);
          }
          playCardDrawSound();
          showNotification(
            `${caster.card.name} used ${ability.name}: ${movedNames.length > 0 ? `${movedNames.join(', ')} moved 1 tile` : 'no unit could move'}${blockedOthers > 0 ? ` (${blockedOthers} friendly unit${blockedOthers === 1 ? ' was' : 's were'} blocked)` : ''}. (${cost} AP spent, ${newAp} AP remaining).`
          );
          groupMoveStrikeRef.current = { stage: 'strike', unitId: caster.instanceId, ability, blockedOthers: blockedOthers > 0, cost, newAp };
        }
      );
      return;
    }

    // "Loot 3, but put only 2 cards back" (e.g. Commandeer the Bounty): { type: 'loot', amount, putBack? }
    const selfLootEff: any = ability.effects?.find((e: any) => e.type === 'loot' && typeof e.amount === 'number' && !e.if);
    if (selfLootEff && activeTurnUnitHex && !(ability.effects || []).some((e: any) => e.type !== 'loot')) {
      const newAp = activeTurnUnit.currentAp - cost;
      const newCounts = recordAbilityUse(activeTurnUnit.usedTurnCounts || {}, ability);
      const casterHexNow = activeTurnUnitHex;
      setUnitsOnBoard((prev) =>
        prev[casterHexNow] ? { ...prev, [casterHexNow]: { ...prev[casterHexNow], currentAp: newAp, usedTurnCounts: newCounts } } : prev
      );
      playCardDrawSound();
      triggerLoot(activePlayer, selfLootEff.amount, ability.name, activeTurnUnit.card.name, {
        unitHex: casterHexNow,
        afterAp: cost > 0 ? newAp : undefined,
        ...(typeof selfLootEff.putBack === 'number' ? { putBack: selfLootEff.putBack } : {})
      });
      return;
    }

    // Non-attack self buff ability: spends AP immediately and applies effect
    let armourGain = 0;
    const match = ability.text.match(/armour\s+up\s+to\s+(\d+)/i) || ability.text.match(/gain[s]?\s+(\d+)\s+armour/i);
    if (match) armourGain = parseInt(match[1], 10);

    const hasReflect =
      Boolean(ability.effects?.some((e: any) => e.type === 'setReact' && e.effects?.some((re: any) => re.type === 'reflect'))) ||
      Boolean(ability.effects?.some((e: any) => e.type === 'reflect')) ||
      ability.text?.toLowerCase().includes('reflect');

    let newReflectStance: import('./types/game').ReflectStance | null = null;
    if (hasReflect) {
      const isRangedOnly =
        ability.text?.toLowerCase().includes('ranged attack') ||
        Boolean(ability.effects?.some((e: any) => e.trigger?.toLowerCase().includes('ranged')));
      const isRange1Only = ability.text?.toLowerCase().includes('within range 1');

      const opponent: PlayerId = activePlayer === 'player1' ? 'player2' : 'player1';
      newReflectStance = {
        sourceAbilityName: ability.name,
        triggerType: isRangedOnly ? 'ranged' : isRange1Only ? 'range1' : 'all',
        once: true,
        expiresOnTurnEndFor: opponent
      };
    }

    const newAp = activeTurnUnit.currentAp - cost;
    const currentCounts = activeTurnUnit.usedTurnCounts || {};
    const newCounts = recordAbilityUse(currentCounts, ability);

    // Self armour read from data when the ability has it: { upTo } armours up to N; { upTo, otherwiseGain } gains
    // otherwiseGain instead when already at N or more (e.g. Ready Deflection); { amount } gains N. Otherwise the text.
    const selfArmourEff: any = ability.effects?.find(
      (e: any) => e.type === 'armour' && (e.target === 'self' || !e.target || e.target === 'selfAndFriendlyUnitsSurroundingSelf') && !e.if
    );
    const armourAfter = (current: number): number => {
      // "Armour up to the number of ..., to a maximum of N" (e.g. Galvanize Steel, Borrowed Power)
      const countedUpTo =
        selfArmourEff && typeof selfArmourEff.upTo === 'object' ? resolveArmourUpTo(selfArmourEff.upTo, activeTurnUnit) : null;
      if (countedUpTo !== null) return Math.max(current, countedUpTo);
      if (selfArmourEff) {
        if (typeof selfArmourEff.upTo === 'number') {
          if (typeof selfArmourEff.otherwiseGain === 'number' && current >= selfArmourEff.upTo) {
            return current + selfArmourEff.otherwiseGain;
          }
          return Math.max(current, selfArmourEff.upTo);
        }
        // { amount, max } gains up to a maximum (e.g. Unbreakable Line: 2 armour, to a maximum of 12)
        if (typeof selfArmourEff.amount === 'number') {
          return typeof selfArmourEff.max === 'number'
            ? Math.max(current, Math.min(selfArmourEff.max, current + selfArmourEff.amount))
            : current + selfArmourEff.amount;
        }
      }
      return armourGain > 0 ? Math.max(current, armourGain) : current;
    };

    // "All tiles surrounding this unit become scorched" (e.g. Lava Elemental's Burning Barrier): until the end of the
    // opponent's next turn, or of your next turn (that one outlasts the end of this turn too)
    const selfScorch: any = ability.effects?.find((e: any) => e.type === 'scorchTiles' && e.tiles === 'surroundingSelf');
    if (selfScorch && activeTurnUnitHex) {
      const scorchOpponent: PlayerId = activePlayer === 'player1' ? 'player2' : 'player1';
      const untilMyNextTurn = selfScorch.duration === 'untilEndOfYourNextTurn';
      setScorchedTiles((prev) => {
        const next = { ...prev };
        getSurroundingHexes(activeTurnUnitHex).forEach((h) => {
          next[h] = untilMyNextTurn
            ? { expiresOnTurnEndFor: activePlayer, casterPlayer: activePlayer, skipTurnEnds: 1 }
            : { expiresOnTurnEndFor: scorchOpponent, casterPlayer: activePlayer };
        });
        return next;
      });
    }

    // "Each enemy unit surrounding a Toadstool must spend an additional 1AP on its first action next turn" (e.g. Fungal
    // Surprise): target 'enemyUnitsSurroundingFriendlyToken:<token id>' taxes every enemy next to one of your tokens
    const tokenTax: any = ability.effects?.find(
      (e: any) => e.type === 'increaseActionCost' && typeof e.target === 'string' && e.target.startsWith('enemyUnitsSurroundingFriendlyToken:')
    );
    let tokenTaxCount = 0;
    if (tokenTax) {
      const tokenId = tokenTax.target.split(':')[1];
      const taxed = new Set<string>();
      Object.entries(unitsOnBoard).forEach(([h, u]) => {
        if (u.owner !== activeTurnUnit.owner || u.card.id !== tokenId) return;
        getSurroundingHexes(h).forEach((s) => {
          const e = unitsOnBoard[s];
          if (e && e.owner !== activeTurnUnit.owner) taxed.add(e.instanceId);
        });
      });
      tokenTaxCount = taxed.size;
      if (taxed.size > 0) {
        const taxAbility = { ...ability, effects: [{ ...tokenTax, target: 'target' }] } as CardAbility;
        setUnitsOnBoard((prev) => {
          const next = { ...prev };
          Object.keys(next).forEach((h) => {
            if (taxed.has(next[h].instanceId)) next[h] = applyActionTax(next[h], taxAbility);
          });
          return next;
        });
      }
    }

    // Other self-ability effects read from data:
    //   heals: { type: 'heal', target: 'self' | 'selfAndFriendlyUnitsSurroundingSelf', amount } (e.g. Radiant Burst)
    //   { type: 'cannotUseRangedAttacks', target: 'enemyUnitsSurroundingSelf', if? } (e.g. Blinding Shield, if it is the
    //     first ability this turn)
    //   { type: 'reduceDamageDealt', target: 'enemyUnits', amount, appliesTo: 'itsAttacks' } (e.g. Maddening Fog: during
    //     the opponent's next turn; read as that much less on the first hit of each attack)
    const selfHeal: any = ability.effects?.find(
      (e: any) => e.type === 'heal' && (e.target === 'self' || e.target === 'selfAndFriendlyUnitsSurroundingSelf') && typeof e.amount === 'number'
    );
    const isFirstAbility = getAbilitiesUsedThisTurn(activeTurnUnit) === 0;
    const blindEff: any = ability.effects?.find(
      (e: any) => e.type === 'cannotUseRangedAttacks' && e.target === 'enemyUnitsSurroundingSelf'
    );
    const blinds = Boolean(blindEff) && (blindEff.if !== 'abilityNumberThisTurn:1' || isFirstAbility);
    const fogEff: any = ability.effects?.find(
      (e: any) => e.type === 'reduceDamageDealt' && e.target === 'enemyUnits' && typeof e.amount === 'number'
    );
    // "If you would gain armour this way and it's the first time it has used this ability this turn, deal that much
    // damage to all surrounding enemy units" (e.g. Sunlight Tactics, on the free promoted ability it used)
    const providerAbility = ability.parentAbilityId
      ? activeTurnUnit.card.abilities?.find((a) => a.id === ability.parentAbilityId)
      : undefined;
    const armourBurst: any = providerAbility?.effects?.find((e: any) => e.type === 'armourBurst');
    const providerUsesBefore = providerAbility ? currentCounts[providerAbility.id] || 0 : 0;
    const providerFirstUse = ability.prepaidByParent ? providerUsesBefore <= 1 : providerUsesBefore === 0;
    const armourGained = Math.max(0, armourAfter(activeTurnUnit.armour) - activeTurnUnit.armour);
    const burstDamage = armourBurst && providerFirstUse ? armourGained : 0;
    const casterHexForBuff = activeTurnUnitHex!;
    setUnitsOnBoard((prev) => {
      // "Surrounding friendly units may use this unit's armour as their own" (Battered Shield), "this unit cannot move
      // until ..." (e.g. Iceshell Stance), and "cannot be knocked back until the start of your next turn" (e.g. Brace for
      // Impact)
      const cur = applySelfCannotBeMoved(
        applySelfKnockbackImmunity(
          applySelfCannotMove(applySelfArmourShare(prev[casterHexForBuff] || activeTurnUnit, ability), ability),
          ability
        ),
        ability
      );
      let next: Record<string, BattlefieldUnit> = {
        ...prev,
        [casterHexForBuff]: {
          ...cur,
          armour: armourAfter(cur.armour),
          reflectStance: newReflectStance || cur.reflectStance,
          currentAp: newAp,
          usedTurnCounts: newCounts
        }
      };
      // "This unit and all friendly units surrounding it armour up to 5" (e.g. Protective Binding)
      // ("This unit and friendly units surrounding it gain 1 armour, to a maximum of 4 armour", e.g. Rallying Roar:
      // { amount, max })
      const friendsArmour: any = ability.effects?.find(
        (e: any) =>
          e.type === 'armour' &&
          (e.target === 'friendlyUnitsSurroundingSelf' || e.target === 'selfAndFriendlyUnitsSurroundingSelf') &&
          (typeof e.upTo === 'number' || typeof e.amount === 'number')
      );
      if (friendsArmour) {
        getSurroundingHexes(casterHexForBuff).forEach((h) => {
          const u = next[h];
          if (!u || u.owner !== activePlayer || isImmuneToNonDamageEffects(u)) return;
          const after =
            typeof friendsArmour.upTo === 'number'
              ? Math.max(u.armour, friendsArmour.upTo)
              : Math.max(u.armour, Math.min(friendsArmour.max ?? Infinity, u.armour + friendsArmour.amount));
          if (after > u.armour) next = { ...next, [h]: { ...u, armour: after } };
        });
      }
      // "The first time this unit attacks after using this ability in a turn, it deals additional damage on the first hit
      // equal to this unit's armour (at the time of the attack)" (e.g. Flex Up): { type: 'buffNextAttack', addDamage: {
      // amount: 'self.armour', scope } }
      const armourBuff: any = ability.effects?.find((e: any) => e.type === 'buffNextAttack' && e.addDamage?.amount === 'self.armour');
      if (armourBuff && next[casterHexForBuff]) {
        next = {
          ...next,
          [casterHexForBuff]: {
            ...next[casterHexForBuff],
            nextAttackBonus: { amount: 0, scope: armourBuff.addDamage.scope === 'allHits' ? 'allHits' : 'firstHit', source: ability.name, perOwnArmour: true }
          }
        };
      }
      if (selfHeal) {
        const healHexes =
          selfHeal.target === 'self'
            ? [casterHexForBuff]
            : [casterHexForBuff, ...getSurroundingHexes(casterHexForBuff).filter((h) => next[h]?.owner === activePlayer)];
        healHexes.forEach((h) => {
          const u = next[h];
          if (!u || (h !== casterHexForBuff && isImmuneToNonDamageEffects(u))) return;
          next = { ...next, [h]: { ...u, damageCounters: Math.max(0, u.damageCounters - selfHeal.amount) } };
        });
      }
      if (blinds) {
        getSurroundingHexes(casterHexForBuff).forEach((h) => {
          const u = next[h];
          if (u && u.owner !== activePlayer && !isImmuneToNonDamageEffects(u)) next = { ...next, [h]: addUseLimitStatus(u, CANNOT_USE_RANGED) };
        });
      }
      if (fogEff) {
        Object.keys(next).forEach((h) => {
          const u = next[h];
          if (u.owner !== activePlayer && !isImmuneToNonDamageEffects(u)) {
            next = { ...next, [h]: { ...u, firstHitReduction: (u.firstHitReduction || 0) + fogEff.amount } };
          }
        });
      }
      // "All of your opponent's units get Mindless during your opponent's next turn" (e.g. Horrifying Screech)
      if (ability.effects?.some((e: any) => e.type === 'giveMindless' && e.target === 'enemyUnits')) {
        Object.keys(next).forEach((h) => {
          const u = next[h];
          if (u.owner === activePlayer || isImmuneToNonDamageEffects(u) || u.statuses?.includes(MINDLESS)) return;
          next = { ...next, [h]: { ...u, statuses: [...(u.statuses || []), MINDLESS] } };
        });
      }
      // "During your next turn, this unit can't use this ability" (e.g. Horrifying Screech)
      if (ability.effects?.some((e: any) => e.type === 'lockSelfAbility') && next[casterHexForBuff]) {
        const me = next[casterHexForBuff];
        const lockId = String(ability.baseAbilityId || ability.id);
        next = {
          ...next,
          [casterHexForBuff]: {
            ...me,
            lockedAbilities: {
              ...(me.lockedAbilities || {}),
              [lockId]: { abilityId: lockId, sourceAbilityName: ability.name, lockedForPlayer: me.owner, turnsRemaining: 2, usedOnTurn: turnCount }
            }
          }
        };
      }
      if (burstDamage > 0) {
        const around = getSurroundingHexes(casterHexForBuff).filter((h) => next[h] && next[h].owner !== activePlayer);
        next = resolvePassiveDamage(
          next,
          around.map((h) => ({ hex: h, amount: burstDamage, source: providerAbility!.name }))
        );
      }
      return next;
    });

    playCardDrawSound();
    const armourNow = armourAfter(activeTurnUnit.armour);
    showNotification(
      `${activeTurnUnit.card.name} used ${ability.name}! (${selfHeal ? `healed ${selfHeal.amount}${selfHeal.target === 'self' ? '' : ' (with surrounding friendly units)'}, ` : ''}${blinds ? "surrounding enemies can't use ranged attacks until the end of your opponent's next turn, " : ''}${fogEff ? `your opponent's attacks deal ${fogEff.amount} less next turn, ` : ''}${ability.effects?.some((e: any) => e.type === 'immune' && e.to === 'knockback') ? "can't be knocked back until your next turn, " : ''}${burstDamage > 0 ? `${burstDamage} damage to surrounding enemies, ` : ''}${armourNow !== activeTurnUnit.armour ? `Armour now ${armourNow}, ` : ''}${selfScorch ? 'surrounding tiles scorched, ' : ''}${tokenTax ? `${tokenTaxCount} enemy unit(s) taxed 1AP on their first action, ` : ''}${newReflectStance ? `Reflect Stance active (reflects next ${newReflectStance.triggerType === 'ranged' ? 'ranged attack' : 'attack'}), ` : ''}${cost === 0 ? 'Free ability' : `${cost} AP spent`}, ${newAp} AP remaining).`
    );

    const endsTurn =
      ability.effects?.some((e: any) => e.type === 'endTurn') ||
      ability.text?.toLowerCase().includes("unit's turn ends");

    // An armour ability may trigger a scry (e.g. Tactician's Ledger); if so, the scry ends the turn when needed
    const ledgerScry = afterArmourAbilityUsed(activeTurnUnit, ability, endsTurn ? 0 : newAp);

    // (e.g. Self-Contained Formation: the armour gained now offers a free promoted ability first; the turn ends after it)
    const freeUseFirst = !endsTurn && isArmourFreeUsePending(activeTurnUnit, armourAfter(activeTurnUnit.armour));

    // "Armour up to 3, then move this unit 1 tile for free" (e.g. Post Up): { type: 'move', target: 'self', distance: 1,
    // free, timing: 'afterAbility' }. The turn waits for the move (it ends after it, with no AP left).
    const afterMoveEff: any = ability.effects?.find(
      (e: any) => e.type === 'move' && e.target === 'self' && e.free && e.timing === 'afterAbility'
    );
    const movesAfter =
      Boolean(afterMoveEff) &&
      !endsTurn &&
      !isUnitMovementDisabled(activeTurnUnit) &&
      getSurroundingHexes(casterHexForBuff).some((h) => !unitsOnBoard[h]);
    if (movesAfter) {
      setPendingFreeMove({ unitInstanceId: activeTurnUnit.instanceId, sourceName: ability.name, ...(afterMoveEff.optional ? {} : { mustMove: true }) });
      setIsMovingMode(true);
    }

    // Automatically end turn when actions cannot be taken or ability ends turn
    if (!ledgerScry && !freeUseFirst && !movesAfter && (endsTurn || (cost > 0 && newAp <= 0))) {
      switchTurn(false);
    }
  };

  // ---- Multi-use provider chains (Dual Casting, Guard the Payload, Fend Off, Villainous Combo, Grand Metamorphosis) ----
  // The provider's AP is paid on the first choice. Each promoted ability then resolves fully (with its own targeting)
  // before the next one is chosen or used; the provider is finished when the last one resolves or the player cancels.

  const getChainQualifying = (parent: CardAbility) =>
    getQualifyingPromotedAbilities(parent, activeTurnUnit?.promotedCards, activeTurnUnit);

  // completed = false when cancelled: a provider's follow-up (e.g. Shadow Cast's free move) only happens if it finished
  const endProviderChain = (message: string, completed = true) => {
    const chain = providerChain;
    setProviderChain(null);
    setActiveAbility(null);
    // "Then, this unit may move 1 tile for free" (Shadow Cast)
    const freeMove: any = completed
      ? chain?.parent.effects?.find((e: any) => e.type === 'move' && e.target === 'self' && e.free)
      : undefined;
    if (freeMove && activeTurnUnit && !isUnitMovementDisabled(activeTurnUnit)) {
      setPendingFreeMove({ unitInstanceId: activeTurnUnit.instanceId, sourceName: chain!.parent.name });
      setIsMovingMode(true);
      showNotification(`${message} You may move 1 tile for free: click a highlighted tile, or click Skip.`);
      return;
    }
    showNotification(message);
    if (activeTurnUnit && activeTurnUnit.currentAp <= 0) switchTurn(false);
  };

  // Uses one promoted ability as a step of the chain
  const runChainStep = (chain: ProviderChainState, promoted: CardAbility) => {
    const nextChain: ProviderChainState = { ...chain, used: [...chain.used, promoted] };
    setProviderChain(nextChain);
    const stepTotal = chain.spec.chooseFirst ? nextChain.used.length + nextChain.queue.length : chain.spec.uses;
    const stepLabel = `${nextChain.used.length}/${stepTotal}`;
    const parent = chain.parent;

    // Attacks, and non-attack abilities that need a target, are targeted as usual (for free) before the next choice
    const needsTarget = isAttackAbility(promoted) || isTargetedAbility(promoted);
    if (needsTarget) {
      const built = buildProviderExecutable(parent, promoted, {
        cost: 0,
        // Later uses in the same chain are not the provider's first use this turn
        parentUsedBefore: chain.used.length > 0,
        extra: { prepaidByParent: true, inProviderChain: true }
      });
      // The provider's own hit is the provider itself (e.g. Gemstone Hammer's 2 damage), not a borrowed ability
      const executable: CardAbility = (promoted as any).isOwnHitStep
        ? { ...built, id: `${parent.id}__own_hit`, name: parent.name, promotedAbilityId: undefined }
        : built;
      // "...against the target" (e.g. Gemstone Hammer): with no target from the provider's own hit, it isn't used
      if (chain.spec.afterOwnHit && !(promoted as any).isOwnHitStep && !chain.targetInstanceId) {
        endProviderChain(`${parent.name} ended: ${promoted.name} can only be used against its target.`);
        return;
      }
      // A repeat of the same attack (e.g. Overload Gemstone's second use) fires at the locked target by itself
      if (chain.spec.autoTargetRepeats && chain.targetInstanceId) {
        const targetHex = Object.keys(unitsOnBoard).find((h) => unitsOnBoard[h].instanceId === chain.targetInstanceId);
        if (!targetHex) {
          endProviderChain(`${parent.name} ended early: ${chain.targetName || 'the target'} is gone.`);
          return;
        }
        // "...against the target": the chosen ability reaches that target wherever it is (e.g. Gemstone Hammer's ranged
        // attack against the unit it just hit in melee)
        let fired = executable;
        if (chain.spec.afterOwnHit && activeTurnUnitHex) {
          const dist = getHexDistance(activeTurnUnitHex, targetHex);
          const [lo, hi] = Array.isArray(executable.range) ? executable.range : [1, 1];
          if (dist < lo || dist > hi) fired = { ...executable, range: [Math.min(lo, dist), Math.max(hi, dist)] };
        }
        setActiveAbility(fired);
        setPendingAttackReplayHex(targetHex);
        showNotification(`${parent.name} ${stepLabel}: ${promoted.name} again at ${chain.targetName || 'the same target'}.`);
        return;
      }
      setActiveAbility(executable);
      const targetNote =
        chain.spec.sameTargetForAttacks && chain.targetName && isAttackAbility(promoted)
          ? ` It must target ${chain.targetName}.`
          : isAttackAbility(promoted)
          ? ' Click an enemy in range (blue tiles).'
          : ' Click a target in range.';
      showNotification(`${parent.name} ${stepLabel}: ${promoted.name} for free.${targetNote}`);
      return;
    }

    // Non-attack promoted ability with no target: does exactly what it does when used directly, for free. Resolved on
    // the next render (see the effect below), so it sees the provider's AP already paid.
    setActiveAbility(null);
    setPendingChainInstant(
      buildProviderExecutable(parent, promoted, {
        cost: 0,
        parentUsedBefore: chain.used.length > 0,
        extra: { prepaidByParent: true, inProviderChain: true }
      })
    );
    showNotification(`${parent.name} ${stepLabel}: using ${promoted.name} for free.`);
  };

  useEffect(() => {
    if (!pendingChainInstant) return;
    const executable = pendingChainInstant;
    setPendingChainInstant(null);
    handleAbilityClick(executable, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingChainInstant]);

  // Called whenever nothing is being targeted while a chain is active: use or offer the next promoted ability
  const advanceProviderChain = (chain: ProviderChainState) => {
    if (!activeTurnUnit || activeTurnUnit.instanceId !== chain.unitInstanceId) {
      setProviderChain(null);
      return;
    }
    if (chain.phase === 'choosing') {
      setActiveAbility(chain.parent);
      return;
    }
    const targetGone = chain.spec.sameTargetForAttacks && isChainTargetGone(chain, unitsOnBoard);

    if (chain.spec.chooseFirst) {
      const [next, ...rest] = chain.queue;
      if (!next) {
        endProviderChain(`${chain.parent.name} finished.`);
        return;
      }
      runChainStep({ ...chain, queue: rest }, next);
      return;
    }

    const remaining = chain.spec.uses - chain.used.length;
    const candidates = getChainCandidates(chain, getChainQualifying(chain.parent)).filter(
      (c) => !(targetGone && isAttackAbility(c.ability))
    );
    if (remaining <= 0 || candidates.length === 0) {
      const why =
        remaining <= 0
          ? 'finished'
          : targetGone
          ? `ended early: ${chain.targetName || 'the target'} is gone`
          : 'ended early: no other qualifying abilities';
      endProviderChain(`${chain.parent.name} ${why}.`);
      return;
    }
    setActiveAbility(chain.parent);
    showNotification(
      `${chain.parent.name}: choose ability ${chain.used.length + 1}/${chain.spec.uses} from the promoted cards${
        chain.spec.distinct ? ' (must be different)' : ''
      }, or Cancel.`
    );
  };

  // A chain whose picks are extra hits of one attack (e.g. Gemstone Hammer): one melee attack, already paid for,
  // whose hits are the provider's lead damage then each chosen attack's hits, per repeat
  const launchCombinedAttack = (chain: ProviderChainState) => {
    const parent = chain.parent;
    const base = buildProviderExecutable(parent, chain.queue[0], {
      cost: 0,
      parentUsedBefore: false,
      extra: { prepaidByParent: true }
    });
    const executable: CardAbility = {
      ...base,
      id: `${parent.id}__combined`,
      name: `${parent.name} (${chain.queue.map((a) => a.name).join(' + ')})`,
      text: parent.text,
      // The attack is the provider's own (melee for Gemstone Hammer), not the chosen attacks' ranges
      tags: parent.tags || [],
      range: parent.range,
      rangeText: parent.rangeText,
      target: parent.target,
      effects: (parent.effects || []).filter((e: any) => e.type === 'damage'),
      combinedHits: {
        leadDamage: chain.spec.leadDamage || 0,
        leadName: parent.name,
        parts: chain.queue,
        singleHit: Boolean(chain.spec.singleHit)
      }
    };
    setProviderChain(null);
    setActiveAbility(executable);
    showNotification(
      chain.spec.singleHit
        ? `${parent.name}: one hit worth the total of ${chain.queue.map((a) => a.name).join(' + ')}. Click a target in range.`
        : chain.spec.repeatFirstChoice
        ? `${parent.name}: ${chain.queue[0].name} cast ${chain.queue.length} times at once, as hits of one attack. Click a target in range.`
        : `${parent.name}: ${chain.queue.length} repeat${chain.queue.length > 1 ? 's' : ''} of ${chain.spec.leadDamage || 0} damage + ${chain.queue
            .map((a) => a.name)
            .join(', ')}, all as hits of one attack. Click a target in range.`
    );
  };

  // Done: choose-first chains stop choosing and start using what was chosen;
  // "up to" chains chosen as you go (e.g. Shadow Cast's AP budget) stop between uses
  const handleFinishChainChoosing = () => {
    if (!providerChain) return;
    if (providerChain.phase === 'choosing') {
      if (providerChain.queue.length === 0) return;
      setProviderChain({ ...providerChain, phase: 'using' });
      setActiveAbility(null);
      return;
    }
    if (providerChain.spec.upTo && !activeAbility?.inProviderChain) {
      endProviderChain(`${providerChain.parent.name} finished.`);
    }
  };

  const handleChainSelect = (promotedAbility: CardAbility, parentAbility: CardAbility, spec: ProviderChainSpec) => {
    if (!activeTurnUnit || !activeTurnUnitHex) return;
    if (providerChain && activeAbility?.inProviderChain) {
      showNotification(`Finish targeting ${activeAbility.name} or click Cancel first.`);
      return;
    }
    const promotedCheck = canUseAbilityThisTurn(activeTurnUnit, promotedAbility);
    if (!promotedCheck.allowed) {
      showNotification(promotedCheck.reason || `${promotedAbility.name} can only be used once per turn.`);
      return;
    }

    let chain = providerChain;
    if (!chain) {
      const parentCheck = canUseAbilityThisTurn(activeTurnUnit, parentAbility);
      if (!parentCheck.allowed) {
        showNotification(parentCheck.reason || `${parentAbility.name} can only be used once per turn.`);
        return;
      }
      const parentCost = getAbilityApCost(parentAbility);
      if (activeTurnUnit.currentAp < parentCost) {
        showNotification(`Not enough AP to use ${parentAbility.name} (Requires ${parentCost} AP, has ${activeTurnUnit.currentAp} AP).`);
        return;
      }
      const draft: ProviderChainState = {
        parent: parentAbility,
        unitInstanceId: activeTurnUnit.instanceId,
        spec,
        used: [],
        queue: [],
        phase: spec.chooseFirst ? 'choosing' : 'using',
        promotedCards: activeTurnUnit.promotedCards || []
      };
      const firstCheck = canAddToChain(draft, promotedAbility);
      if (!firstCheck.allowed) {
        showNotification(firstCheck.reason || `${promotedAbility.name} cannot be chosen.`);
        return;
      }
      // Pay for the provider now: the chain is committed from its first choice
      const newAp = activeTurnUnit.currentAp - parentCost;
      setUnitsOnBoard((prev) => {
        const cur = prev[activeTurnUnitHex] || activeTurnUnit;
        const counts = { ...(cur.usedTurnCounts || {}) };
        if (parentAbility.id) counts[parentAbility.id] = (counts[parentAbility.id] || 0) + 1;
        if (parentAbility.name) counts[parentAbility.name] = (counts[parentAbility.name] || 0) + 1;
        // A variable-cost variant (e.g. gemstone_hammer__cost_2) also uses up the real ability's 1/Turn
        if (parentAbility.baseAbilityId) counts[parentAbility.baseAbilityId] = (counts[parentAbility.baseAbilityId] || 0) + 1;
        return { ...prev, [activeTurnUnitHex]: { ...cur, currentAp: newAp, usedTurnCounts: counts } };
      });
      showNotification(`${parentAbility.name}: ${parentCost} AP spent (${newAp} AP remaining).`);
      chain = draft;
    } else {
      const addCheck = canAddToChain(chain, promotedAbility);
      if (!addCheck.allowed) {
        showNotification(addCheck.reason || `${promotedAbility.name} cannot be chosen.`);
        return;
      }
    }

    if (chain.spec.chooseFirst && chain.phase === 'choosing') {
      // (one pick fills every use when the provider repeats its first choice, e.g. Overload Gemstone)
      const next: ProviderChainState = chain.spec.repeatFirstChoice
        ? { ...chain, queue: Array.from({ length: chain.spec.uses }, () => promotedAbility) }
        : { ...chain, queue: [...chain.queue, promotedAbility] };
      const moreAvailable = getChainCandidates(next, getChainQualifying(parentAbility)).length > 0;
      if ((next.queue.length >= next.spec.uses || !moreAvailable) && next.spec.combineIntoOneAttack) {
        launchCombinedAttack(next);
        return;
      }
      if (next.queue.length >= next.spec.uses || !moreAvailable) {
        // (e.g. Gemstone Hammer: its own hit first, then what was chosen, at that hit's target)
        if (next.spec.afterOwnHit) {
          setProviderChain({ ...next, phase: 'using', queue: [buildOwnHitStep(parentAbility), ...next.queue] });
          setActiveAbility(null);
          showNotification(`${parentAbility.name}: chose ${next.queue.map((a) => a.name).join(', ')}. Click the target for ${parentAbility.name} first.`);
          return;
        }
        setProviderChain({ ...next, phase: 'using' });
        setActiveAbility(null);
        showNotification(`${parentAbility.name}: chose ${next.queue.map((a) => a.name).join(', ')}. Using them in order.`);
        return;
      }
      setProviderChain(next);
      showNotification(
        `${parentAbility.name}: chose ${promotedAbility.name} (${next.queue.length}/${next.spec.uses}). Choose another${
          next.spec.upTo ? ', or click Done' : ''
        }.`
      );
      return;
    }

    runChainStep(chain, promotedAbility);
  };

  // Advance an active chain once nothing is being targeted and no other choice is open
  useEffect(() => {
    if (!providerChain || activeAbility || pendingChainInstant) return;
    if (
      pendingFreeMove ||
      lootPending ||
      researchPending ||
      scryPending ||
      fieldNotesPending ||
      deckArrangePending ||
      pendingMomentumCharge ||
      knockbackChoicePending ||
      facelessKingPendingChoice ||
      abilityReinforcePending ||
      multiStageState ||
      isTurnTransitioning ||
      popupQueue.length > 0 ||
      popupOrderChoice ||
      readySpellReact
    ) {
      return;
    }
    advanceProviderChain(providerChain);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    providerChain,
    activeAbility,
    pendingChainInstant,
    pendingFreeMove,
    lootPending,
    researchPending,
    scryPending,
    fieldNotesPending,
    deckArrangePending,
    pendingMomentumCharge,
    knockbackChoicePending,
    facelessKingPendingChoice,
    abilityReinforcePending,
    multiStageState,
    isTurnTransitioning,
    popupQueue,
    popupOrderChoice,
    readySpellReact
  ]);

  // "Whenever this unit uses an armour ability, look at the top card of your deck. You may put it on the bottom."
  // (e.g. Tactician's Ledger): opens the scry popup. Returns true if it did; the scry then ends the turn if afterAp <= 0.
  const startArmourAbilityScry = (unit: BattlefieldUnit, ability: CardAbility, afterAp?: number): boolean => {
    if (!isArmourAbility(ability)) return false;
    const passive = getUnitPassives(unit).find(
      (p) => p.trigger === 'self.usesArmourAbility' && (p.effects || []).some((e: any) => e.type === 'lookTop')
    );
    if (!passive) return false;
    const deck = unit.owner === 'player1' ? player1Deck : player2Deck;
    if (deck.length === 0) return false;
    enqueuePopup(unit.owner, `${passive.name}: Scry 1`, (ctx) => {
      const d = unit.owner === 'player1' ? ctx.p1Deck : ctx.p2Deck;
      if (d.length === 0) {
        if (afterAp !== undefined && afterAp <= 0) endTurnAfterPopups();
        return;
      }
      setScryPending({
        card: d[0],
        player: unit.owner,
        unitName: unit.card.name,
        sourceTitle: `${passive.name}: Scry 1`,
        abilityName: passive.name,
        afterAp
      });
    });
    return true;
  };

  // After a unit uses an armour ability: a waiting "+N armour" buff is used on it, then a once-per-turn "next attack"
  // buff may be granted (e.g. Perfect Form), then any armour-ability scry (e.g. Tactician's Ledger). Returns true if a
  // scry opened (it then ends the turn when afterAp <= 0).
  const afterArmourAbilityUsed = (unit: BattlefieldUnit, ability: CardAbility, afterAp?: number): boolean => {
    if (!isArmourAbility(ability)) return false;
    const buffs = getNextActionBuffPassives(unit);
    const grant = buffs.afterArmourAbility && unit.passiveTurnMarks?.[buffs.afterArmourAbility.markKey] !== turnCount
      ? buffs.afterArmourAbility
      : undefined;
    const usedArmourBonus = unit.nextArmourAbilityBonus;
    if (grant || usedArmourBonus) {
      setUnitsOnBoard((prev) => {
        const hex = Object.keys(prev).find((h) => prev[h].instanceId === unit.instanceId);
        if (!hex) return prev;
        let u = prev[hex];
        if (u.nextArmourAbilityBonus) u = { ...u, armour: u.armour + u.nextArmourAbilityBonus.amount, nextArmourAbilityBonus: null };
        if (grant) {
          u = {
            ...u,
            nextAttackBonus: { amount: grant.amount, scope: grant.scope, source: grant.name },
            passiveTurnMarks: { ...(u.passiveTurnMarks || {}), [grant.markKey]: turnCount }
          };
        }
        return { ...prev, [hex]: u };
      });
      const notes: string[] = [];
      if (usedArmourBonus) notes.push(`+${usedArmourBonus.amount} armour from ${usedArmourBonus.source}`);
      if (grant) notes.push(`next attack this turn deals +${grant.amount} damage${grant.scope === 'allHits' ? ' per hit' : ''} (${grant.name})`);
      showNotification(`${unit.card.name}: ${notes.join('; ')}.`);
    }
    return startArmourAbilityScry(unit, ability, afterAp);
  };

  // After a unit attacks: a waiting "next attack" buff has been used, then a once-per-turn "next armour ability"
  // buff may be granted (e.g. Perfect Form)
  // Also "Whenever this unit uses an attack, if it is the first time using that attack this turn, gain 1 armour" (e.g.
  // Tonfa Technique): { trigger: 'self.usesAttack', effects: [{ type: 'armour', amount, if: 'firstUseOfThisAttackThisTurn' }] }.
  // `unit` is the attacker as it was before this attack (its use of `ability` not counted yet).
  const afterAttackUsed = (unit: BattlefieldUnit, ability?: CardAbility | null) => {
    if (ability) afterRangedAttackMade(unit, ability);
    if (ability) {
      const key = String(ability.baseAbilityId || ability.id);
      const firstUse = !(unit.usedTurnCounts?.[key] || unit.usedTurnCounts?.[ability.name]);
      let gain = 0;
      const sources: string[] = [];
      getUnitPassives(unit).forEach((p) => {
        if (p.trigger !== 'self.usesAttack') return;
        (p.effects || []).forEach((e: any) => {
          if (e.type === 'armour' && typeof e.amount === 'number' && e.if === 'firstUseOfThisAttackThisTurn' && firstUse) {
            gain += e.amount;
            sources.push(p.name);
          }
        });
      });
      if (gain > 0) {
        setUnitsOnBoard((prev) => {
          const hex = Object.keys(prev).find((h) => prev[h].instanceId === unit.instanceId);
          return hex ? { ...prev, [hex]: { ...prev[hex], armour: prev[hex].armour + gain } } : prev;
        });
        showNotification(`${unit.card.name}'s ${sources.join(', ')}: gained ${gain} armour.`);
      }
    }
    const buffs = getNextActionBuffPassives(unit);
    const grant = buffs.afterAttack && unit.passiveTurnMarks?.[buffs.afterAttack.markKey] !== turnCount ? buffs.afterAttack : undefined;
    if (!grant && !unit.nextAttackBonus) return;
    setUnitsOnBoard((prev) => {
      const hex = Object.keys(prev).find((h) => prev[h].instanceId === unit.instanceId);
      if (!hex) return prev;
      let u: BattlefieldUnit = { ...prev[hex], nextAttackBonus: null };
      if (grant) {
        u = {
          ...u,
          nextArmourAbilityBonus: { amount: grant.amount, source: grant.name },
          passiveTurnMarks: { ...(u.passiveTurnMarks || {}), [grant.markKey]: turnCount }
        };
      }
      return { ...prev, [hex]: u };
    });
    if (grant) showNotification(`${unit.card.name}'s ${grant.name}: its next armour ability this turn grants +${grant.amount} armour.`);
  };

  // "When this unit makes a ranged attack for the first time each turn, it deals 3 damage to up to 1 surrounding enemy
  // unit" (e.g. Counterbalanced): { trigger: 'self.makesRangedAttackFirstTimeEachTurn', effects: [{ type: 'damage',
  // amount, target: 'chosenEnemyUnitSurroundingSelf', optional }] }. Marked on the unit (passiveTurnMarks) as it fires;
  // the enemy is chosen once the attack has settled.
  const afterRangedAttackMade = (unit: BattlefieldUnit, ability: CardAbility | null | undefined) => {
    if (!isRangedAttackAbility(ability)) return;
    const board = unitsOnBoardRef.current;
    const live = Object.values(board).find((u) => u.instanceId === unit.instanceId) || unit;
    getUnitPassives(live).forEach((p) => {
      if (p.trigger !== 'self.makesRangedAttackFirstTimeEachTurn') return;
      const dmg: any = (p.effects || []).find((e: any) => e.type === 'damage' && e.target === 'chosenEnemyUnitSurroundingSelf');
      if (!dmg || typeof dmg.amount !== 'number') return;
      const markKey = `passive:${p.id || p.name}`;
      if (live.passiveTurnMarks?.[markKey] === turnCount) return;
      const markTurn = turnCount;
      setUnitsOnBoard((prev) => {
        const h = Object.keys(prev).find((k) => prev[k].instanceId === unit.instanceId);
        return h ? { ...prev, [h]: { ...prev[h], passiveTurnMarks: { ...(prev[h].passiveTurnMarks || {}), [markKey]: markTurn } } } : prev;
      });
      setTimeout(() => {
        const now = unitsOnBoardRef.current;
        const at = Object.keys(now).find((h) => now[h].instanceId === unit.instanceId);
        if (!at) return;
        const enemies = getSurroundingHexes(at).filter((h) => now[h] && now[h].owner !== unit.owner);
        if (enemies.length === 0) {
          showNotification(`${unit.card.name}'s ${p.name}: no enemy unit surrounds it.`);
          return;
        }
        askCardChoice(
          {
            title: p.name,
            message: `${unit.card.name} made its first ranged attack this turn: choose up to 1 surrounding enemy unit to deal ${dmg.amount} damage to.`,
            player: unit.owner,
            board: 'tile',
            options: [
              ...enemies.map((h) => ({ label: `${now[h].card.name} (${h})`, value: h, hex: h })),
              { label: 'No one', value: '' }
            ]
          },
          (hex) => {
            if (!hex) return;
            const victimId = now[hex]?.instanceId;
            setUnitsOnBoard((prev) => {
              const vh = Object.keys(prev).find((h) => prev[h].instanceId === victimId);
              return vh ? resolvePassiveDamage(prev, [{ hex: vh, amount: dmg.amount, source: `${unit.card.name}'s ${p.name}` }]) : prev;
            });
          }
        );
      }, 0);
    });
  };

  // "When this unit deals damage with a melee attack, you may choose an empty tile surrounding both this unit and the
  // target. If you do, apply knockback 1 to the target in the direction of that tile" (e.g. Guiding Hand):
  // { trigger: 'self.dealsDamageWithMeleeAttack', effects: [{ type: 'knockback', target: 'hitUnit', distance: 1,
  // direction: 'towardChosenEmptyTileSurroundingSelfAndTarget', optional: true }] }. Asked once the attack has settled.
  const offerGuidingHand = (attacker: BattlefieldUnit, targetId: string) => {
    const p = getUnitPassives(attacker).find(
      (q) =>
        q.trigger === 'self.dealsDamageWithMeleeAttack' &&
        (q.effects || []).some((e: any) => e.type === 'knockback' && e.direction === 'towardChosenEmptyTileSurroundingSelfAndTarget')
    );
    if (!p) return;
    setTimeout(() => {
      const now = unitsOnBoardRef.current;
      const aHex = Object.keys(now).find((h) => now[h].instanceId === attacker.instanceId);
      const tHex = Object.keys(now).find((h) => now[h].instanceId === targetId);
      if (!aHex || !tHex) return;
      const target = now[tHex];
      if (isImmuneToKnockback(target) || cannotBeMovedByOthers(target)) return;
      const tiles = getSurroundingHexes(aHex).filter((h) => !now[h] && getHexDistance(h, tHex) === 1);
      if (tiles.length === 0) return;
      askCardChoice(
        {
          title: p.name,
          message: `You may choose an empty tile surrounding both ${attacker.card.name} and ${target.card.name}: ${target.card.name} is knocked back 1 tile onto it.`,
          player: attacker.owner,
          board: 'tile',
          options: [...tiles.map((h) => ({ label: h, value: h, hex: h })), { label: "Don't", value: '' }]
        },
        (tile) => {
          if (!tile) return;
          setUnitsOnBoard((prev) => {
            const from = Object.keys(prev).find((h) => prev[h].instanceId === targetId);
            if (!from) return prev;
            let next = { ...prev };
            if (!next[tile]) {
              const u = next[from];
              delete next[from];
              next[tile] = { ...u, hexId: tile };
            }
            const atk = Object.values(next).find((u) => u.instanceId === attacker.instanceId) || attacker;
            next = applyKnockbackRiders(next, atk, targetId);
            return applyMoveTriggers(next, targetId, [tile], from);
          });
          showNotification(`${attacker.card.name}'s ${p.name}: ${target.card.name} was knocked back to ${tile}.`);
        }
      );
    }, 0);
  };

  // Applies what a provider does before its free ability (draw, self armour). Returns a note for the message.
  const applyProviderPreEffects = (parent: CardAbility): string => {
    if (!activeTurnUnit || !activeTurnUnitHex) return '';
    const hex = activeTurnUnitHex;
    const notes: string[] = [];
    getProviderPreEffects(parent).forEach((e: any) => {
      if (e.type === 'draw') {
        const n = typeof e.amount === 'number' ? e.amount : 1;
        for (let i = 0; i < n; i++) drawCardForPlayer(activeTurnUnit.owner);
        healOnDraw(activeTurnUnit, n);
        notes.push(`drew ${n} card${n > 1 ? 's' : ''}`);
      } else if (e.type === 'armour' && (e.target === 'self' || !e.target)) {
        setUnitsOnBoard((prev) => {
          const cur = prev[hex];
          if (!cur) return prev;
          // { amount, max } gains up to a maximum (Paladin's Smite: 1 armour to a maximum of 4)
          const gained = cur.armour + (typeof e.amount === 'number' ? e.amount : 0);
          const armour =
            typeof e.upTo === 'number'
              ? Math.max(cur.armour, e.upTo)
              : typeof e.max === 'number'
              ? Math.max(cur.armour, Math.min(e.max, gained))
              : gained;
          return { ...prev, [hex]: { ...cur, armour } };
        });
        notes.push(typeof e.upTo === 'number' ? `armoured up to ${e.upTo}` : `gained ${e.amount} armour${typeof e.max === 'number' ? ` (max ${e.max})` : ''}`);
      }
    });
    return notes.join(', ');
  };

  // Handle selecting a qualifying promoted ability for free via a parent provider ability
  // borrowedFrom: the cards the ability comes from when they aren't this unit's promoted cards (e.g. Synaptic Link: the
  // target's own card and the cards under it)
  const handlePromotedAbilitySelect = (promotedAbility: CardAbility, parentAbility: CardAbility, borrowedFrom?: CardItem[]) => {
    if (!activeTurnUnit) return;
    // A paid-for free attack is being targeted: picking again would pay again
    if (activeAbility?.prepaidByParent && !providerChain) {
      showNotification(`Finish targeting ${activeAbility.name} or click Cancel first.`);
      return;
    }
    // Multi-use providers run as a chain
    const parentCounts = activeTurnUnit.usedTurnCounts || {};
    const parentUsedBefore = ((parentCounts[parentAbility.name] || parentCounts[parentAbility.id] || 0) as number) > 0;
    const chainSpec =
      providerChain && providerChain.parent.id === parentAbility.id
        ? providerChain.spec
        : getProviderChainSpec(parentAbility, parentUsedBefore, activeTurnUnit.promotedCards?.length || 0);
    if (chainSpec) {
      handleChainSelect(promotedAbility, parentAbility, chainSpec);
      return;
    }
    const parentCheck = canUseAbilityThisTurn(activeTurnUnit, parentAbility);
    if (!parentCheck.allowed) {
      showNotification(parentCheck.reason || `${parentAbility.name} can only be used once per turn.`);
      return;
    }
    const promotedCheck = canUseAbilityThisTurn(activeTurnUnit, promotedAbility);
    if (!promotedCheck.allowed) {
      showNotification(promotedCheck.reason || `${promotedAbility.name} can only be used once per turn.`);
      return;
    }
    // Must still qualify right now (e.g. Cycle Through: not already chosen this way this turn)
    const stillQualifies = getQualifyingPromotedAbilities(parentAbility, borrowedFrom || activeTurnUnit.promotedCards, activeTurnUnit).some(
      (q) => q.ability.id === promotedAbility.id
    );
    if (!stillQualifies) {
      showNotification(`${promotedAbility.name} can't be chosen with ${parentAbility.name} again this turn.`);
      return;
    }
    // (a reveal-gated provider, e.g. Seer's Visions, was paid for when it revealed)
    const revealPrepaid = Boolean(parentAbility.revealPrepaid);
    const parentCost = revealPrepaid ? 0 : getAbilityApCost(parentAbility);
    if (activeTurnUnit.currentAp < parentCost) {
      showNotification(`Not enough AP to use ${parentAbility.name} (Requires ${parentCost} AP, has ${activeTurnUnit.currentAp} AP).`);
      return;
    }

    const isAttack =
      promotedAbility.tags?.includes('melee') ||
      promotedAbility.tags?.includes('ranged') ||
      promotedAbility.tags?.includes('attack') ||
      promotedAbility.text.toLowerCase().includes('deal') ||
      promotedAbility.text.toLowerCase().includes('damage');

    const allowEmpty =
      Boolean((parentAbility as any).allowEmptyTileTarget) ||
      Boolean(parentAbility.effects?.some((e: any) => e.allowEmptyTileTarget));

    // Providers that do something first (e.g. Seer's Visions "Draw a card, then...", Paladin's Smite "This unit gains
    // 1 armour. Then..."): AP is paid and those effects happen as soon as the attack is chosen, so cancelling targeting
    // still costs the AP
    // "This unit may move 1 tile for free before choosing a target for this attack" (Shifting Strike): read from the
    // useAbility effect's 'before' list. The provider is paid when chosen, as with the effects above.
    const providerUse: any = parentAbility.effects?.find((e: any) => e.type === 'useAbility');
    const beforeMove: any = (providerUse?.before || []).find(
      (e: any) => e.type === 'move' && e.target === 'self' && e.free
    );
    // "Except loot 1 first" (e.g. Avast): a loot in the useAbility's before list
    const beforeLoot: any = (providerUse?.before || []).find((e: any) => e.type === 'loot' && typeof e.amount === 'number');
    const prepaysAttack = (getProviderPreEffects(parentAbility).length > 0 || Boolean(beforeMove)) && isAttack;
    noteProviderAfter(activeTurnUnit, parentAbility);

    const executableAbility = buildProviderExecutable(parentAbility, promotedAbility, {
      cost: prepaysAttack ? 0 : parentCost,
      parentUsedBefore,
      extra: {
        ...(prepaysAttack || revealPrepaid ? { prepaidByParent: true } : {}),
        ...(allowEmpty ? { allowEmptyTileTarget: true } : {})
      }
    });

    if (isAttack) {
      if (beforeLoot) {
        const newAp = activeTurnUnit.currentAp - parentCost;
        const currentCounts = activeTurnUnit.usedTurnCounts || {};
        const pKey = parentAbility.id || parentAbility.name;
        const newCounts: Record<string, number> = {
          ...currentCounts,
          [pKey]: (currentCounts[pKey] || 0) + 1
        };
        setUnitsOnBoard((prev) => ({
          ...prev,
          [activeTurnUnitHex!]: {
            ...activeTurnUnit,
            currentAp: newAp,
            usedTurnCounts: newCounts
          }
        }));

        triggerLoot(activePlayer, beforeLoot.amount, parentAbility.name, activeTurnUnit.card.name, {
          unitHex: activeTurnUnitHex!,
          afterAp: newAp,
          postLootCallback: () => {
            setActiveAbility(executableAbility);
            showNotification(
              `${parentAbility.name}: Loot ${beforeLoot.amount} completed! Targeting ${promotedAbility.name} for free. Click an enemy in range (blue tiles).`
            );
          }
        });
        return;
      }

      if (beforeMove) {
        const newAp = activeTurnUnit.currentAp - parentCost;
        const newCounts = recordAbilityUse(activeTurnUnit.usedTurnCounts || {}, parentAbility);
        setUnitsOnBoard((prev) => {
          const cur = prev[activeTurnUnitHex!] || activeTurnUnit;
          return { ...prev, [activeTurnUnitHex!]: { ...cur, currentAp: newAp, usedTurnCounts: newCounts } };
        });
        if (getProviderPreEffects(parentAbility).length > 0) applyProviderPreEffects(parentAbility);
        playCardDrawSound();
        // (no move to make: it can't move, or every tile around it is taken)
        const noStep = !getSurroundingHexes(activeTurnUnitHex!).some((h) => !unitsOnBoard[h]);
        if (isUnitMovementDisabled(activeTurnUnit) || noStep) {
          setActiveAbility(executableAbility);
          showNotification(`${parentAbility.name}: this unit can't move, so target ${promotedAbility.name} now (${parentCost} AP spent).`);
          return;
        }
        // Targeting starts once the free move is made or skipped (see abilityAfterFreeMoveRef). A move that isn't
        // optional (e.g. Shifting Strike: "Move 1 tile for free, then...") has no Skip.
        abilityAfterFreeMoveRef.current = executableAbility;
        setActiveAbility(null);
        setPendingFreeMove({
          unitInstanceId: activeTurnUnit.instanceId,
          sourceName: parentAbility.name,
          ...(beforeMove.optional ? {} : { mustMove: true })
        });
        setIsMovingMode(true);
        showNotification(
          `${parentAbility.name}: ${parentCost} AP spent. You may move 1 tile for free first (click a highlighted tile, or click Skip), then target ${promotedAbility.name}.`
        );
        return;
      }

      if (prepaysAttack) {
        const newAp = activeTurnUnit.currentAp - parentCost;
        const currentCounts = activeTurnUnit.usedTurnCounts || {};
        const newCounts: Record<string, number> = { ...currentCounts };
        if (parentAbility.id) newCounts[parentAbility.id] = (newCounts[parentAbility.id] || 0) + 1;
        if (parentAbility.name) newCounts[parentAbility.name] = (newCounts[parentAbility.name] || 0) + 1;
        setUnitsOnBoard((prev) => {
          const cur = prev[activeTurnUnitHex!] || activeTurnUnit;
          return { ...prev, [activeTurnUnitHex!]: { ...cur, currentAp: newAp, usedTurnCounts: newCounts } };
        });
        const preNote = applyProviderPreEffects(parentAbility);
        playCardDrawSound();
        setActiveAbility(executableAbility);
        showNotification(
          `${parentAbility.name}: ${preNote} (${parentCost} AP spent, ${newAp} AP remaining). Now targeting ${promotedAbility.name} for free: click an enemy in range (blue tiles).`
        );
        return;
      }

      setActiveAbility(executableAbility);
      // (selected again by itself after each use, with the same borrowed ability: see abilityRunRef)
      abilityRunRef.current = {
        unitId: activeTurnUnit.instanceId,
        ability: parentAbility,
        usesBefore: activeTurnUnit.usedTurnCounts?.[parentAbility.id] || 0,
        borrowed: promotedAbility
      };
      if (getAddedTargets(parentAbility) || isMultiStageAbility(parentAbility)) {
        const initialState: MultiStageState = {
          ability: executableAbility,
          casterHex: activeTurnUnitHex!,
          stage: 1,
          targets: [],
          metadata: { promotedMeleeAbility: promotedAbility }
        };
        setMultiStageState(initialState);
        const info = getMultiStageTargetInfo(initialState, unitsOnBoard, activePlayer);
        showNotification(info.promptMessage);
        return;
      }
      if (allowEmpty) {
        showNotification(
          `Targeting ${parentAbility.name} (${promotedAbility.name}): Click an enemy or empty tile in range (blue tiles).`
        );
      } else if (typeof providerUse?.times === 'number' && providerUse.times > 1) {
        // (e.g. Overload Gemstone: "twice ... both against the same target")
        showNotification(
          `Targeting ${parentAbility.name}: using ${promotedAbility.name} ${providerUse.times === 2 ? 'twice' : `${providerUse.times} times`} for free against the same target (${parentCost} AP). Click an enemy in range (blue tiles).`
        );
      } else {
        showNotification(
          `Targeting ${parentAbility.name} using ${promotedAbility.name} for free (${parentCost} AP). Click an enemy in range (blue tiles).`
        );
      }
    } else {
      // A non-attack promoted ability takes effect now: an enemy's readied ability (e.g. Ready Spell) may interrupt
      if (offerReadySpellInterrupt({ kind: 'promoted', promoted: promotedAbility, parent: parentAbility })) return;
      // One with a target (e.g. a heal on a friendly unit) is targeted as usual, for the provider's cost
      if (isTargetedAbility(promotedAbility)) {
        setActiveAbility(executableAbility);
        abilityRunRef.current = {
          unitId: activeTurnUnit.instanceId,
          ability: parentAbility,
          usesBefore: activeTurnUnit.usedTurnCounts?.[parentAbility.id] || 0,
          borrowed: promotedAbility
        };
        showNotification(`Targeting ${parentAbility.name} using ${promotedAbility.name} for free (${parentCost} AP). Click a target in range.`);
        return;
      }
      // Otherwise it does exactly what it does when used directly, for the provider's cost. Its uses are recorded
      // through the executable: the provider, the free use, and the provider + ability key (Cycle Through)
      setActiveAbility(null);
      handleAbilityClick(executableAbility, true);
      applyProviderPreEffects(parentAbility);
    }
  };

  // Assist Ability Handlers (Rule: Assist abilities)
  // "Assist button from previous point should be the only way to activate an assist ability for now. For assist abilities, the card (regardless of type) is reinforced to back row immediately, regardless of turn, like a basic unit. Then, it uses the assist ability for free (player is locked in to range selection of said ability until they pick how to use it), then the assist unit is immediately put into its player’s graveyard."
  const activeAssistCards = useMemo(() => {
    return activeHand
      .map((card, index) => ({ card, index }))
      .filter(({ card }) =>
        card.abilities?.some((a) => a.tags?.includes('assist') || a.tags?.includes('inspiring'))
      );
  }, [activeHand]);

  const handleAssistButtonClick = () => {
    if (lockedAssist || pendingAssistDeployment) {
      showNotification("Locked in to Assist deployment/action: Select target/placement or click Cancel Assist.");
      return;
    }
    if (!activeTurnUnit || !activeTurnUnitHex) {
      showNotification("You must pick a unit to take a turn first.");
      return;
    }
    if (activeAssistCards.length === 0) {
      showNotification("No cards with an Assist or Inspiring ability in your hand.");
      return;
    }
    setIsAssistModalOpen(true);
  };

  const handleSelectAssist = (card: CardItem, handIndex: number, chosenAbility?: CardAbility) => {
    if (!activeTurnUnit || !activeTurnUnitHex) {
      showNotification("You must pick a unit to take a turn first.");
      return;
    }

    const abilityToUse =
      chosenAbility ||
      card.abilities?.find((a) => a.tags?.includes('inspiring') || a.tags?.includes('assist')) ||
      card.abilities?.[0];

    if (!abilityToUse) return;

    const isP1 = activePlayer === 'player1';
    const isInspiring = abilityToUse.tags?.includes('inspiring');

    // Inspiring Ability Logic:
    // Discarding a card with an inspiring ability to graveyard allows active unit to use it until end of turn
    if (isInspiring) {
      setIsAssistModalOpen(false);

      // Discard card from hand to graveyard
      if (isP1) {
        setPlayer1Hand((prev) => prev.filter((_, idx) => idx !== handIndex));
        setPlayer1Graveyard((g) => [...g, card]);
      } else {
        setPlayer2Hand((prev) => prev.filter((_, idx) => idx !== handIndex));
        setPlayer2Graveyard((g) => [...g, card]);
      }

      // Grant inspiring ability to active turn unit until end of turn
      setUnitsOnBoard((prev) => {
        const u = prev[activeTurnUnitHex];
        if (!u) return prev;
        const currentGranted = u.grantedAbilities || [];
        const nextGranted = currentGranted.some((a) => a.id === abilityToUse.id)
          ? currentGranted
          : [...currentGranted, abilityToUse];
        return {
          ...prev,
          [activeTurnUnitHex]: {
            ...u,
            grantedAbilities: nextGranted
          }
        };
      });

      playCardDrawSound();
      showNotification(
        `${card.name} discarded to Graveyard! ${activeTurnUnit.card.name} gained Inspiring ability: ${abilityToUse.name} until end of turn.`
      );
      return;
    }

    // Assist Ability Logic:
    // Back row hexes: Row 1 for Player 1, Row 6 for Player 2
    const backRowCandidates = isP1
      ? ['A1', 'B1', 'C1', 'D1', 'E1', 'F1', 'G1', 'H1']
      : ['A6', 'B6', 'C6', 'D6', 'E6', 'F6', 'G6', 'H6'];

    const availableTiles = backRowCandidates.filter((h) => !unitsOnBoard[h] && !sealedReinforceHexes.has(h));
    if (availableTiles.length === 0) {
      showNotification("Cannot reinforce assist unit: No empty tiles available on your back row (sealed tiles can't be used).");
      return;
    }

    setIsAssistModalOpen(false);

    // Prompt user to pick which back row tile to deploy the assist unit on
    setPendingAssistDeployment({
      card,
      handIndex,
      ability: abilityToUse
    });

    showNotification(
      `Assist: Click an empty tile on your back row (${isP1 ? 'Row 1' : 'Row 6'}) to place ${card.name}, or click Cancel Assist.`
    );
  };

  const handleDeployAssistToHex = (hexId: string) => {
    if (!pendingAssistDeployment) return;
    const { card, handIndex, ability: abilityToUse } = pendingAssistDeployment;
    const isP1 = activePlayer === 'player1';

    setPendingAssistDeployment(null);

    // Remove card from player's hand
    if (isP1) {
      setPlayer1Hand((prev) => prev.filter((_, idx) => idx !== handIndex));
    } else {
      setPlayer2Hand((prev) => prev.filter((_, idx) => idx !== handIndex));
    }

    // Deploy to chosen tile. It gets enough AP for its assist ability: the ability is free for the real turn.
    const assistUnit: BattlefieldUnit = {
      instanceId: newInstanceId('unit_assist'),
      card,
      owner: activePlayer,
      hexId,
      damageCounters: 0,
      armour: 0,
      currentAp: Math.max(card.ap, getAbilityApCost(abilityToUse)),
      promotedCards: []
    };

    setUnitsOnBoard((prev) => ({
      ...prev,
      [hexId]: assistUnit
    }));

    // The assist unit takes over as the acting unit for this one ability; the ability itself is
    // activated by the effect below once the unit is on the board, through the normal ability code.
    const returnUnit = activeTurnUnitHex ? unitsOnBoard[activeTurnUnitHex] : null;
    setLockedAssist({
      unitHex: hexId,
      unitInstanceId: assistUnit.instanceId,
      card,
      ability: abilityToUse,
      returnUnitHex: activeTurnUnitHex!,
      returnUnitInstanceId: returnUnit?.instanceId || '',
      started: false
    });
    setActiveTurnUnitHex(hexId);
    setActiveAbility(null);
    setSelectedHex(hexId);
    setIsMovingMode(false);
    playCardDrawSound();

    showNotification(`Assist: ${card.name} reinforced to back row (${hexId}) and uses ${abilityToUse.name} for free!`);
  };

  // Any popup or choice open right now (the popup queue and readied-ability interrupts wait for these)
  const anyPopupOpen = Boolean(
    lootPending ||
      researchPending ||
      scryPending ||
      fieldNotesPending ||
      deckArrangePending ||
      knockbackChoicePending ||
      attackKnockbackPrompt ||
      splitHitPrompt ||
      facelessKingPendingChoice ||
      abilityReinforcePending ||
      popupOrderChoice ||
      readySpellPrompt ||
      readySpellChoice
  );

  // ---- Portable game state (online play builds on this) ----
  // True when no choice is in progress (no targeting, popup, prompt or chain), so the game can be captured as is
  const isGameStateStable = (): boolean =>
    !anyPopupOpen &&
    popupQueue.length === 0 &&
    !activeAbility &&
    !multiStageState &&
    !providerChain &&
    !lockedAssist &&
    !pendingAssistDeployment &&
    !pendingMomentumCharge &&
    !pendingRabbleMove &&
    !pendingFreeMove &&
    !pendingAttackReplayHex &&
    !readySpellReact &&
    !readySpellResume &&
    !isTurnTransitioning &&
    !cardChoicePrompt &&
    cardChoiceQueueRef.current.length === 0 &&
    deferredChoicesRef.current === 0 &&
    pendingDrawHeals.length === 0 &&
    !knockbackChoicePending &&
    !lootPending;

  // The match as plain JSON-ready data (see game/gameState.ts)
  const captureGameState = (): GameState => ({
    version: GAME_STATE_VERSION,
    gameVersion: LOCAL_VERSION.gameVersion,
    buildId: LOCAL_VERSION.buildId,
    rngState: rngStateRef.current,
    nextInstanceId: nextInstanceIdRef.current,
    turnStartKey: turnStartKeyRef.current,
    gamePhase,
    initialFirstPlayer,
    setupConsecutiveStarts,
    hasCycled: { player1: p1HasCycled, player2: p2HasCycled },
    activePlayer,
    turnCount,
    consecutivePasses,
    lastTurnUnitIds,
    activeTurnUnitHex,
    hands: { player1: player1Hand, player2: player2Hand },
    decks: { player1: player1Deck, player2: player2Deck },
    graveyards: { player1: player1Graveyard, player2: player2Graveyard },
    unitsOnBoard,
    scorchedTiles,
    airborneUnits,
    tallies: getMatchTallies(),
    hexColors,
    unitKilled,
    winner,
    victoryReason
  });

  // Puts a captured match back exactly as it was, closing any choice in progress
  const loadGameState = (s: GameState) => {
    // (a loaded board is not this screen's play: attached cards that vanish with it are not sent to a graveyard)
    attachLoadGenRef.current += 1;
    const byId: Record<string, { unit: BattlefieldUnit; hex: string }> = {};
    const tiles: Record<string, { hex: string; cardId: string; tiles: number }> = {};
    Object.entries(s.unitsOnBoard).forEach(([h, u]) => {
      byId[u.instanceId] = { unit: u, hex: h };
      tiles[u.instanceId] = { hex: h, cardId: u.card.id, tiles: u.tilesMovedThisTurn || 0 };
    });
    lastBoardRef.current = byId;
    lastDamageRef.current = Object.fromEntries(Object.values(s.unitsOnBoard).map((u) => [u.instanceId, u.damageCounters]));
    lastUnitTilesRef.current = tiles;
    leftPlayAliveRef.current.clear();
    lastArmourRef.current = null;
    activeTurnUnitIdRef.current = s.activeTurnUnitHex ? s.unitsOnBoard[s.activeTurnUnitHex]?.instanceId ?? null : null;
    logBoardRef.current = boardLogSnapshot(s.unitsOnBoard);
    logCardsRef.current = {
      player1: { hand: s.hands.player1.length, deck: s.decks.player1.length, grave: s.graveyards.player1.length },
      player2: { hand: s.hands.player2.length, deck: s.decks.player2.length, grave: s.graveyards.player2.length }
    };
    logTurnUnitRef.current = s.activeTurnUnitHex;
    // (a loaded or handed-over game starts the action lines afresh: its AP isn't a spend made here)
    {
      const tu = s.activeTurnUnitHex ? s.unitsOnBoard[s.activeTurnUnitHex] : null;
      logApRef.current = tu
        ? { id: tu.instanceId, ap: tu.currentAp, counts: tu.usedTurnCounts || {}, moves: tu.movesThisTurn || 0, drew: Boolean(tu.usedUniversalDrawThisTurn) }
        : null;
      openActionRef.current = null;
    }
    lastSetupPlayerRef.current = s.activePlayer;
    cardChoiceCallbackRef.current = null;
    cardChoiceQueueRef.current = [];
    setCardChoicePrompt(null);
    setPendingDrawHeals([]);
    setPendingRabbleMove(null);
    setPendingFreeMove(null);
    setPendingMomentumCharge(null);
    rngStateRef.current = s.rngState;
    nextInstanceIdRef.current = s.nextInstanceId;
    turnStartKeyRef.current = s.turnStartKey;
    setGamePhase(s.gamePhase);
    setInitialFirstPlayer(s.initialFirstPlayer);
    setSetupConsecutiveStarts(s.setupConsecutiveStarts);
    setP1HasCycled(s.hasCycled.player1);
    setP2HasCycled(s.hasCycled.player2);
    setActivePlayer(s.activePlayer);
    setTurnCount(s.turnCount);
    setConsecutivePasses(s.consecutivePasses);
    setLastTurnUnitIds(s.lastTurnUnitIds);
    setActiveTurnUnitHex(s.activeTurnUnitHex);
    setPlayer1Hand(s.hands.player1);
    setPlayer2Hand(s.hands.player2);
    setPlayer1Deck(s.decks.player1);
    setPlayer2Deck(s.decks.player2);
    setPlayer1Graveyard(s.graveyards.player1);
    setPlayer2Graveyard(s.graveyards.player2);
    setUnitsOnBoard(s.unitsOnBoard);
    setScorchedTiles(s.scorchedTiles);
    setAirborneUnits(s.airborneUnits || {});
    setMatchTallies(s.tallies);
    setHexColors(s.hexColors);
    setWinner(s.winner);
    setUnitKilled(Boolean(s.unitKilled));
    unitKilledRef.current = Boolean(s.unitKilled);
    setVictoryReason(s.victoryReason);
    setIsVictoryOpen(Boolean(s.winner));
    // Nothing in progress carries over
    setActiveAbility(null);
    setMultiStageState(null);
    setProviderChain(null);
    setSelectedHex(s.activeTurnUnitHex);
    setSelectedHandIndex(null);
    setIsMovingMode(false);
    setPopupQueue([]);
    setPopupOrderChoice(null);
    setActiveTab('play');
    setBoardYaw(s.activePlayer === 'player1' ? 0 : 180);
  };

  // Developer handle for testing the round trip from the browser console (dev server only):
  //   const s = window.__evilGame.save(); window.__evilGame.load(s)
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as any).__evilGame = {
      save: () => serializeGameState(captureGameState()),
      load: (json: string) => loadGameState(parseGameState(json)),
      isStable: () => isGameStateStable(),
      // The last turn handoff (as sent), and a receiver for one: checks it, loads it, returns the acknowledgement
      lastHandoff: () => (lastHandoffRef.current ? JSON.stringify(lastHandoffRef.current) : null),
      receive: (json: string) => receiveHandoff(json, { appendEntries: true }),
      fingerprint: () => fingerprintState(captureGameState()),
      // (test aids: a card by id, and sending this screen's match to the other player as it stands)
      card: (id: string) => allCardList.find((c) => c.id === id) || null,
      sync: () => sendStateSync(),
      // (test aid for resync: this screen loses track of the log, so the next handoff it receives is refused)
      breakLog: () => {
        lastAckedSeqRef.current += 5;
      },
      // Testing online play (Phase 8): a slow link (each message held back lagMs, plus up to jitterMs), a dropped
      // link (no goodbye), and the scenario boards (see dev/onlineScenarios.ts)
      lag: (lagMs = 0, jitterMs = 0) => {
        RoomConnection.testConditions = { lagMs, jitterMs };
        return RoomConnection.testConditions;
      },
      drop: () => roomRef.current?.simulateDrop(),
      // (this game drops off the connection server, as a backgrounded tab or a network blip can make it)
      serverDrop: () => (roomRef.current as any)?.peer?.disconnect(),
      scenarios: () => Object.fromEntries(Object.entries(ONLINE_SCENARIOS).map(([k, s]) => [k, s.description])),
      scenario: (name: string) => {
        const s = ONLINE_SCENARIOS[name];
        if (!s) return `No scenario "${name}". Try: ${Object.keys(ONLINE_SCENARIOS).join(', ')}`;
        loadGameState(applyOnlineScenario(captureGameState(), s, (id) => allCardList.find((c) => c.id === id) || null));
        // (sent once the board has rendered)
        setTimeout(() => (window as any).__evilGame.sync(), 300);
        return s.steps;
      },
      room: () => (roomRef.current ? { role: roomRef.current.role, code: roomRef.current.code, status: roomRef.current.status, localPlayer } : null),
      // (test aid: any board, e.g. board([{ id: 'solar_warden', owner: 'player1', hex: 'C3' }], { hands: { player1: ['ocean_pearl_mage'] } }))
      board: (units: any[], opts?: any) => {
        loadGameState(applyTestBoard(captureGameState(), units, (id) => allCardList.find((c) => c.id === id) || null, opts));
        return 'ok';
      }
    };
  });

  // ---- Turn handoff (online play, Phase 2) ----
  // Once a new turn has settled, the player whose turn ended hands over the log entries since the last handoff, the
  // state and its fingerprint. The receiver checks them, loads the state and acknowledges. Until networking (Phase 3)
  // the handoff is delivered on this screen: it is always checked; with "Reload each turn" (dev server) the state is
  // also loaded back, and re-captured once it has settled, which must give the same fingerprint.
  const lastHandoffRef = useRef<TurnHandoff | null>(null);
  const handoffPendingRef = useRef(false);
  const lastAckedSeqRef = useRef(0);
  const lastHandoffTurnRef = useRef<number | null>(null);
  const [handoffStatus, setHandoffStatus] = useState<{ text: string; ok: boolean } | null>(null);
  // (the details are for whoever is debugging online play: in the console, not the log)
  useEffect(() => {
    if (handoffStatus) (handoffStatus.ok ? console.info : console.warn)(`[turn handoff] ${handoffStatus.text}`);
  }, [handoffStatus]);
  const [reloadEachTurn, setReloadEachTurn] = useState(false);
  const reloadCheckRef = useRef<{ fingerprint: string; turn: number; to: PlayerId; state: GameState } | null>(null);
  const [reloadCheckTick, setReloadCheckTick] = useState(0);
  // ---- Online connection (Phase 3) ----
  // The room this game is in (see net/connection.ts). While connected, each turn's handoff goes to the other player
  // instead of being checked on this screen.
  const roomRef = useRef<RoomConnection | null>(null);
  const [room, setRoom] = useState<{ role: RoomRole; code: string; status: RoomStatus; detail?: string } | null>(null);
  // The handoff sent and not yet acknowledged
  const pendingHandoffRef = useRef<TurnHandoff | null>(null);
  // Who sits where: decided by the seed both players agree on in the lobby (see net/lobby.ts)
  const seatsRef = useRef<Record<RoomRole, PlayerId>>({ host: 'player1', guest: 'player2' });
  const isOnline = () => Boolean(roomRef.current?.isConnected);

  // The receiving side: check a handoff and, if it is good, load its state (and add its log entries)
  const receiveHandoff = (json: string, opts: { appendEntries: boolean; load?: boolean }): HandoffAck => {
    let h: TurnHandoff;
    try {
      h = JSON.parse(json) as TurnHandoff;
    } catch {
      return { protocol: 0, turn: -1, fingerprint: '', lastSeq: lastAckedSeqRef.current, ok: false, reason: 'The handoff could not be read.' };
    }
    const ack = verifyHandoff(h, lastAckedSeqRef.current, lastHandoffTurnRef.current);
    if (!ack.ok) return ack;
    lastAckedSeqRef.current = ack.lastSeq;
    lastHandoffTurnRef.current = h.turn;
    if (opts.appendEntries) {
      // The turn taker's entries replace anything this side logged after the last acknowledged entry
      gameLogRef.current = [...gameLogRef.current.filter((e) => e.seq < h.firstSeq), ...h.entries];
      nextLogSeqRef.current = ack.lastSeq + 1;
      setGameLog(gameLogRef.current);
    }
    if (opts.load !== false) loadGameState(h.state);
    return ack;
  };

  // A new match starts a new log and handoff sequence
  const resetMatchRecord = () => {
    resetGameLog();
    lastHandoffRef.current = null;
    lastAckedSeqRef.current = 0;
    lastHandoffTurnRef.current = null;
    reloadCheckRef.current = null;
    setHandoffStatus(null);
  };

  useEffect(() => {
    // A reloaded state, once settled, must re-capture to the fingerprint it was sent with
    const check = reloadCheckRef.current;
    if (check && isGameStateStable()) {
      reloadCheckRef.current = null;
      const now = captureGameState();
      const fp = fingerprintState(now);
      if (fp === check.fingerprint) {
        setHandoffStatus({ text: `Turn ${check.turn} handed to ${check.to === 'player1' ? 'P1' : 'P2'}: checked, reloaded and matched (${fp.slice(0, 8)})`, ok: true });
      } else {
        const sent = JSON.parse(canonicalJson(check.state));
        const got = JSON.parse(canonicalJson(now));
        const differs = Object.keys(sent).filter((k) => JSON.stringify(sent[k]) !== JSON.stringify(got[k]));
        console.warn('[handoff] the reloaded state drifted from the one handed over in:', differs, { sent: check.state, reloaded: now });
        setHandoffStatus({ text: `Turn ${check.turn}: the reloaded state drifted (${differs.join(', ') || 'unknown'}); see the console`, ok: false });
      }
    }
    if (!handoffPendingRef.current || !isGameStateStable() || winner) return;
    handoffPendingRef.current = false;
    const state = captureGameState();
    const from: PlayerId = state.activePlayer === 'player1' ? 'player2' : 'player1';
    const entries = gameLogRef.current.filter((e) => e.seq > lastAckedSeqRef.current);
    const h = buildHandoff(from, state, entries, nextLogSeqRef.current);
    lastHandoffRef.current = h;
    // Online: send it to the opponent, whose acknowledgement arrives as a message
    if (isOnline()) {
      if (localPlayer !== h.from) return;
      pendingHandoffRef.current = h;
      roomRef.current!.send('handoff', { handoff: h });
      epochRef.current += 1;
      saveSession(h.state);
      setHandoffStatus({ text: `Turn ${h.turn} sent to ${h.to === 'player1' ? 'P1' : 'P2'}: waiting for confirmation`, ok: true });
      return;
    }
    // Hot seat: this screen receives it (no log entries to add: it made them)
    const ack = receiveHandoff(JSON.stringify(h), { appendEntries: false, load: reloadEachTurn });
    if (!isAckFor(ack, h)) {
      console.warn('[handoff] not acknowledged:', ack.reason, h);
      setHandoffStatus({ text: `Turn ${h.turn} handoff refused: ${ack.reason || 'no acknowledgement'}`, ok: false });
      return;
    }
    if (reloadEachTurn) {
      reloadCheckRef.current = { fingerprint: h.fingerprint, turn: h.turn, to: h.to, state: h.state };
      // (re-check after the reloaded state's own effects have run)
      setTimeout(() => setReloadCheckTick((t) => t + 1), 300);
    } else {
      setHandoffStatus({ text: `Turn ${h.turn} handed to ${h.to === 'player1' ? 'P1' : 'P2'}: ${h.entries.length} log entries, checked (${h.fingerprint.slice(0, 8)})`, ok: true });
    }
  });
  void reloadCheckTick;

  // The whole match as it stands, for the other player (starting a match, or the end of one)
  const sendStateSync = () => {
    if (!roomRef.current?.isConnected) return;
    lastAckedSeqRef.current = nextLogSeqRef.current - 1;
    lastHandoffTurnRef.current = turnCount;
    // (from here on, this screen plays its own seat)
    setLocalPlayer(seatsRef.current[roomRef.current.role]);
    const state = captureGameState();
    roomRef.current.send('state_sync', {
      state,
      log: gameLogRef.current,
      seats: seatsRef.current,
      lastAckedSeq: lastAckedSeqRef.current,
      epoch: epochRef.current
    });
    saveSession(state);
  };

  // Messages from the other player's game (read through a ref, so the room always reaches this render's handler)
  const handleNetMessage = (msg: NetMessage) => {
    const role = roomRef.current?.role;
    if (msg.type === 'handoff') {
      const h = msg.payload.handoff;
      const ack =
        role && h.to !== seatsRef.current[role]
          ? { protocol: h.protocol, turn: h.turn, fingerprint: h.fingerprint, lastSeq: lastAckedSeqRef.current, ok: false, reason: `That turn was handed to ${h.to}, but this screen is ${seatsRef.current[role]}.` }
          : receiveHandoff(JSON.stringify(h), { appendEntries: true });
      roomRef.current?.send('handoff_ack', { ack });
      if (ack.ok) {
        epochRef.current += 1;
        saveSession(h.state);
        playCardDrawSound();
        setHandoffStatus({ text: `Turn ${h.turn} received from ${h.from === 'player1' ? 'P1' : 'P2'}: checked and loaded (${h.fingerprint.slice(0, 8)})`, ok: true });
      } else {
        console.warn('[net] refused a handoff:', ack.reason, h);
        setHandoffStatus({ text: `Turn ${h.turn} from the other player refused: ${ack.reason}`, ok: false });
      }
    } else if (msg.type === 'handoff_ack') {
      const h = pendingHandoffRef.current;
      const ack = msg.payload.ack;
      if (!h) return;
      pendingHandoffRef.current = null;
      if (isAckFor(ack, h)) {
        lastAckedSeqRef.current = ack.lastSeq;
        lastHandoffTurnRef.current = h.turn;
        setHandoffStatus({ text: `Turn ${h.turn} handed to ${h.to === 'player1' ? 'P1' : 'P2'}: confirmed (${h.fingerprint.slice(0, 8)})`, ok: true });
      } else {
        console.warn('[net] the other player refused the handoff:', ack.reason, h);
        // The two games disagree: this screen just finished its turn, so its match is the one to keep. Send it whole.
        sendStateSync();
        setHandoffStatus({ text: `Turn ${h.turn} refused (${ack.reason || 'no reason given'}): resynced by sending the whole match`, ok: false });
      }
    } else if (msg.type === 'rejoin_hello') {
      receiveRejoinHello(msg.payload);
    } else if (msg.type === 'concede') {
      concedeMatch(msg.payload.player, false);
    } else if (msg.type === 'decision_request') {
      showIncomingDecision(msg.payload.id, msg.payload.kind, msg.payload.data);
    } else if (msg.type === 'decision_answer') {
      applyDecisionAnswer(msg.payload.id, msg.payload.kind, msg.payload.answer);
    } else if (msg.type === 'react_start') {
      receiveReactStart(msg.payload);
    } else if (msg.type === 'react_done') {
      receiveReactDone(msg.payload);
    } else if (msg.type === 'lobby_commit') {
      const l = lobbyRef.current;
      if (!l || l.theirCommit) return;
      l.theirCommit = msg.payload.commitment;
      maybeReveal();
    } else if (msg.type === 'lobby_reveal') {
      receiveReveal(msg.payload.secret);
    } else if (msg.type === 'lobby_deck') {
      const l = lobbyRef.current;
      if (!l || l.started) return;
      l.theirDeck = { name: msg.payload.name, cards: msg.payload.cards };
      refreshLobbyView();
      maybeStartMatch();
    } else if (msg.type === 'coin_call') {
      const side = msg.payload.side;
      setCoinRemote((c) => ({ ...c, call: side }));
    } else if (msg.type === 'coin_order') {
      const first = msg.payload.first;
      setCoinRemote((c) => ({ ...c, order: first }));
    } else if (msg.type === 'state_sync') {
      const p = msg.payload;
      let state: GameState;
      try {
        state = parseGameState(JSON.stringify(p.state));
      } catch (e: any) {
        setHandoffStatus({ text: `The match from the other player couldn't be loaded: ${e?.message || e}`, ok: false });
        return;
      }
      loadGameState(state);
      gameLogRef.current = p.log;
      nextLogSeqRef.current = (p.log.length > 0 ? p.log[p.log.length - 1].seq : 0) + 1;
      setGameLog(p.log);
      lastAckedSeqRef.current = p.lastAckedSeq;
      lastHandoffTurnRef.current = state.turnCount;
      pendingHandoffRef.current = null;
      seatsRef.current = p.seats;
      if (typeof p.epoch === 'number') epochRef.current = p.epoch;
      if (sessionRef.current) sessionRef.current.seats = p.seats;
      saveSession(state);
      if (role) setLocalPlayer(p.seats[role]);
      setReconnect(null);
      setIsPlayModeOpen(false);
      setIsDeckSelectOpen(false);
      setIsCoinFlipOpen(false);
      setHandoffStatus({ text: `Match received from the other player (turn ${state.turnCount})`, ok: true });
    }
  };
  const netMessageRef = useRef(handleNetMessage);
  netMessageRef.current = handleNetMessage;

  const openRoom = (make: (events: { onStatus: (s: RoomStatus, d?: string) => void; onMessage: (m: NetMessage) => void }) => RoomConnection) => {
    // (the room being replaced is let go first, so its closing isn't read as this player leaving the match)
    const old = roomRef.current;
    roomRef.current = null;
    old?.close();
    let linked = false;
    const r = make({
      onStatus: (status, detail) => {
        if (roomRef.current !== r) return;
        setRoom({ role: r.role, code: r.code, status, detail });
        // Connected: this screen plays its seat (only when first linked: a quiet link waking up keeps the seat as is).
        // Disconnected: back to hot seat
        if (status === 'connected' && !linked) {
          linked = true;
          // (rejoining a match: compare notes instead of starting a new lobby)
          if (resumingRef.current) liveRef.current.sendRejoinHello();
          else startLobby(r);
        }
        if ((status === 'closed' || status === 'error') && liveRef.current.shouldReconnect(r)) {
          pendingHandoffRef.current = null;
          outgoingDecisionRef.current = null;
          incomingDecisionRef.current = null;
          reactSentRef.current = false;
          reactRemoteRef.current = false;
          liveRef.current.scheduleReconnect(detail);
          return;
        }
        if (status === 'closed' || status === 'error') {
          // (a deliberate leave ends the saved match; closing the page to come back keeps it)
          if ((r.endedBy === 'us' && !unloadingRef.current) || r.endedBy === 'them') clearSession();
          resumingRef.current = false;
          setReconnect(null);
          pendingHandoffRef.current = null;
          outgoingDecisionRef.current = null;
          incomingDecisionRef.current = null;
          reactSentRef.current = false;
          reactRemoteRef.current = false;
          lobbyRef.current = null;
          onlineMatchRef.current = false;
          refreshLobbyView();
          setLocalPlayer(null);
          if (linked) showNotification(`Online: ${detail || 'the connection closed'}. Anything in progress carries on here in hot seat.`);
        }
      },
      onMessage: (m) => netMessageRef.current(m)
    });
    roomRef.current = r;
    setRoom({ role: r.role, code: r.code, status: r.status });
  };
  const hostRoom = () => openRoom((ev) => RoomConnection.host(ev));
  const joinRoom = (input: string) => {
    const code = normalizeRoomCode(input);
    if (!code) {
      showNotification('A room code is 6 letters and numbers.');
      return;
    }
    openRoom((ev) => RoomConnection.join(code, ev));
  };
  const leaveRoom = () => {
    roomRef.current?.close('The other player left the room.');
  };
  // Leaving the page leaves the room
  useEffect(() => {
    const bye = () => {
      // (in a match: save it, and say this side means to come back, so the other side waits for a rejoin)
      const inMatch = Boolean(sessionRef.current);
      unloadingRef.current = true;
      if (inMatch) liveRef.current.saveOnUnload();
      roomRef.current?.close(inMatch ? 'The other player reloaded or closed their game.' : 'The other player closed the game.', inMatch);
    };
    window.addEventListener('beforeunload', bye);
    return () => window.removeEventListener('beforeunload', bye);
  }, []);
  // ---- Mid-turn choices by the other player (Phase 5) ----
  // A choice whose decider isn't this screen's player (a defender's Hold the Gate, a Ready Spell offer, the other
  // player's loot, scry, research, deck order, popup order, or a card choice such as Reassemble) is sent to them. This
  // screen hides it and waits; their screen shows the same choice from the request, and its answer comes back and
  // runs here exactly as a click would. Their screen never resolves the choice itself.
  // (in Endless, the computer's choices are its own: answered at random, with no window shown)
  const isMyDecision = (decider: PlayerId | undefined) =>
    !(endlessMode && decider === ENDLESS_CPU) && (!decider || !localPlayer || !isOnline() || decider === localPlayer);
  // The request this screen sent and is waiting on, and the one it is showing for the other screen
  const outgoingDecisionRef = useRef<{ id: number; kind: DecisionKind } | null>(null);
  const incomingDecisionRef = useRef<{ id: number; kind: DecisionKind } | null>(null);
  const decisionIdRef = useRef(0);
  // The deciding player's hand as the screen running the turn has it (for a loot shown on the deciding screen)
  const [mirroredLootHand, setMirroredLootHand] = useState<CardItem[] | null>(null);
  // The choice open now, if any, and who decides it
  const openDecision = (): { kind: DecisionKind; decider: PlayerId; data: any } | null => {
    if (knockbackChoicePending) return { kind: 'knockback', decider: knockbackChoicePending.defender, data: knockbackChoicePending };
    if (readySpellPrompt) return { kind: 'readySpell', decider: readySpellPrompt.decider, data: readySpellPrompt };
    if (popupOrderChoice)
      return {
        kind: 'popupOrder',
        decider: popupOrderChoice.decider,
        data: { decider: popupOrderChoice.decider, options: popupOrderChoice.options.map((o) => ({ key: o.key, label: o.label, decider: o.decider, turnPlayer: o.turnPlayer })) }
      };
    if (lootPending)
      return {
        kind: 'loot',
        decider: lootPending.player,
        data: { pending: lootPending, hand: lootPending.player === 'player1' ? player1Hand : player2Hand }
      };
    if (scryPending) return { kind: 'scry', decider: scryDecider(scryPending), data: scryPending };
    if (researchPending) return { kind: 'research', decider: researchPending.player, data: researchPending };
    if (deckArrangePending) return { kind: 'deckArrange', decider: deckArrangePending.player, data: deckArrangePending };
    if (cardChoicePrompt) return { kind: 'cardChoice', decider: cardChoicePrompt.player ?? activePlayer, data: cardChoicePrompt };
    return null;
  };
  useEffect(() => {
    if (!isOnline() || !localPlayer || incomingDecisionRef.current) return;
    const d = openDecision();
    if (!d || d.decider === localPlayer || outgoingDecisionRef.current?.kind === d.kind) return;
    decisionIdRef.current += 1;
    outgoingDecisionRef.current = { id: decisionIdRef.current, kind: d.kind };
    // (as plain data: callbacks stay on this screen)
    roomRef.current!.send('decision_request', { id: decisionIdRef.current, kind: d.kind, data: JSON.parse(JSON.stringify(d.data)) });
  });
  // On the deciding screen: send the answer for the choice being shown for the other screen
  const answerIncomingDecision = (kind: DecisionKind, answer: any): boolean => {
    const inc = incomingDecisionRef.current;
    if (!inc || inc.kind !== kind) return false;
    incomingDecisionRef.current = null;
    roomRef.current?.send('decision_answer', { id: inc.id, kind, answer });
    return true;
  };
  const showIncomingDecision = (id: number, kind: DecisionKind, data: any) => {
    incomingDecisionRef.current = { id, kind };
    if (kind === 'knockback') setKnockbackChoicePending(data);
    else if (kind === 'readySpell') setReadySpellPrompt(data);
    else if (kind === 'popupOrder') setPopupOrderChoice(data);
    else if (kind === 'loot') {
      setMirroredLootHand(data.hand);
      setLootPending(data.pending);
    } else if (kind === 'scry') setScryPending(data);
    else if (kind === 'research') setResearchPending(data);
    else if (kind === 'deckArrange') setDeckArrangePending(data);
    else if (kind === 'cardChoice') {
      // (the choice is this one alone: anything queued here belongs to this screen's own game)
      cardChoiceCallbackRef.current = (value: string) => {
        answerIncomingDecision('cardChoice', { value });
      };
      setCardChoicePrompt(data);
    }
  };
  // On the screen running the turn: the other player's answer, applied as their click
  const applyDecisionAnswer = (id: number, kind: DecisionKind, answer: any) => {
    const out = outgoingDecisionRef.current;
    if (!out || out.id !== id || out.kind !== kind) return;
    outgoingDecisionRef.current = null;
    if (kind === 'knockback') handleKnockbackChoice(Boolean(answer.useImmunity));
    else if (kind === 'readySpell') handleReadySpellAnswer(Boolean(answer.yes));
    else if (kind === 'popupOrder') handlePopupOrderChoice(String(answer.value));
    else if (kind === 'loot') handleConfirmLoot(Array.isArray(answer.picked) ? answer.picked : []);
    else if (kind === 'scry') handleScryChoice(Boolean(answer.toBottom));
    else if (kind === 'research') handleResearchChoice(Number(answer.index));
    else if (kind === 'deckArrange') {
      if (typeof answer.order === 'number') handleDeckArrangeOrder(answer.order);
      else handleDeckArrangeScry(Boolean(answer.toBottom));
    } else if (kind === 'cardChoice') answerCardChoice(String(answer.value));
  };

  // ---- A readied interrupt taking over (Phase 5, step 19) ----
  // When the reacting unit is the other player's, this screen hands them the game (as at a turn end, plus the
  // interrupt in progress); they use the readied ability on their screen and hand the game back, and this screen
  // resumes the interrupted use. A mini-handoff each way, checked by fingerprint.
  const reactSentRef = useRef(false);
  const reactRemoteRef = useRef(false);
  const sendReactStart = () => {
    if (reactSentRef.current || !readySpellReact) return;
    reactSentRef.current = true;
    epochRef.current += 1;
    const state = captureGameState();
    roomRef.current?.send('react_start', {
      state,
      react: JSON.parse(JSON.stringify({ ...readySpellReact, savedAbility: null, savedMultiStage: null })),
      log: gameLogRef.current.filter((e) => e.seq > lastAckedSeqRef.current),
      fingerprint: fingerprintState(state)
    });
    setHandoffStatus({ text: 'Interrupt: handed to the other player', ok: true });
  };
  // Replaces this screen's log from the first of these entries on
  const importLog = (entries: LogEntry[]) => {
    if (entries.length === 0) return;
    gameLogRef.current = [...gameLogRef.current.filter((e) => e.seq < entries[0].seq), ...entries];
    nextLogSeqRef.current = entries[entries.length - 1].seq + 1;
    setGameLog(gameLogRef.current);
  };
  const receiveReactStart = (p: { state: GameState; react: any; log: LogEntry[]; fingerprint: string }) => {
    if (fingerprintState(p.state) !== p.fingerprint) {
      setHandoffStatus({ text: "Interrupt refused: the state didn't match its fingerprint", ok: false });
      return;
    }
    importLog(p.log);
    loadGameState(p.state);
    epochRef.current += 1;
    reactRemoteRef.current = true;
    setReadySpellReact({ ...p.react, started: false });
    setHandoffStatus({ text: 'Interrupt: your unit acts now', ok: true });
  };
  const receiveReactDone = (p: { state: GameState; log: LogEntry[]; fingerprint: string }) => {
    const r = readySpellReact;
    reactSentRef.current = false;
    if (!r) return;
    if (fingerprintState(p.state) !== p.fingerprint) {
      setHandoffStatus({ text: "Interrupt result refused: the state didn't match its fingerprint", ok: false });
      return;
    }
    importLog(p.log);
    loadGameState(p.state);
    epochRef.current += 1;
    // Then hand the turn back here, as when the interrupt finishes on this screen
    setReadySpellReact(null);
    setActivePlayer(r.returnPlayer);
    const returnHex = r.returnUnitInstanceId
      ? Object.keys(p.state.unitsOnBoard).find((h) => p.state.unitsOnBoard[h].instanceId === r.returnUnitInstanceId)
      : undefined;
    setActiveTurnUnitHex(returnHex || null);
    setSelectedHex(returnHex || null);
    if (returnHex) {
      if (r.savedAbility) setActiveAbility(r.savedAbility);
      if (r.savedMultiStage) setMultiStageState(r.savedMultiStage);
    }
    setReadySpellResume({ commit: r.commit, returnUnitInstanceId: r.returnUnitInstanceId || '', player: r.returnPlayer });
    setHandoffStatus({ text: 'Interrupt done: the turn carries on', ok: true });
  };

  // ---- Online lobby (Phase 4) ----
  // On connecting, both games agree on a seed neither could steer (commit, then reveal: see net/lobby.ts), and each
  // player picks their own deck. Once both decks are in, both screens start the same match from that seed: the seed
  // decides the seats, the shuffles and the coin flip; Player 2 calls the flip on their screen and the winner chooses
  // the order on theirs. Setup turns are then handed over like any other turn.
  const [isLobbyOpen, setIsLobbyOpen] = useState(false);
  type LobbyDeck = { name: string; cards: CardItem[] };
  const lobbyRef = useRef<{
    secret: number;
    myCommit?: string;
    theirCommit?: string;
    revealed: boolean;
    seed?: number;
    myDeck?: LobbyDeck;
    theirDeck?: LobbyDeck;
    started: boolean;
  } | null>(null);
  const [lobbyView, setLobbyView] = useState<{ myDeckName: string | null; opponentDeckName: string | null; seedAgreed: boolean }>({
    myDeckName: null,
    opponentDeckName: null,
    seedAgreed: false
  });
  const refreshLobbyView = () => {
    const l = lobbyRef.current;
    setLobbyView({ myDeckName: l?.myDeck?.name ?? null, opponentDeckName: l?.theirDeck?.name ?? null, seedAgreed: l?.seed !== undefined });
  };
  // This match was started through the lobby (so the coin flip and setup are shared)
  const onlineMatchRef = useRef(false);
  const [coinRemote, setCoinRemote] = useState<{ call: 'heads' | 'tails' | null; order: PlayerId | null }>({ call: null, order: null });
  const lobbyDecks = useMemo(() => buildSelectableDecks(playableCardList), [playableCardList, isLobbyOpen]);

  const startLobby = (r: RoomConnection) => {
    const secret = makeSecret();
    lobbyRef.current = { secret, revealed: false, started: false };
    refreshLobbyView();
    commitTo(secret, r.role, r.code).then((commitment) => {
      const l = lobbyRef.current;
      if (!l || l.secret !== secret) return;
      l.myCommit = commitment;
      r.send('lobby_commit', { commitment });
      maybeReveal();
    });
  };
  // Reveal this side's secret once both commitments are in
  const maybeReveal = () => {
    const l = lobbyRef.current;
    if (!l || !l.myCommit || !l.theirCommit || l.revealed) return;
    l.revealed = true;
    roomRef.current?.send('lobby_reveal', { secret: l.secret });
  };
  const receiveReveal = async (theirSecret: number) => {
    const l = lobbyRef.current;
    const r = roomRef.current;
    if (!l || !r || l.seed !== undefined) return;
    const theirRole: RoomRole = r.role === 'host' ? 'guest' : 'host';
    const ok = Boolean(l.theirCommit) && (await checkReveal(theirSecret, theirRole, r.code, l.theirCommit!));
    if (lobbyRef.current !== l) return;
    if (!ok) {
      r.close("The other player's secret didn't match what they committed to.");
      return;
    }
    const seed = await combineSeed(r.role === 'host' ? l.secret : theirSecret, r.role === 'host' ? theirSecret : l.secret, r.code);
    if (lobbyRef.current !== l) return;
    l.seed = seed;
    seatsRef.current = seatsFromSeed(seed);
    refreshLobbyView();
    maybeStartMatch();
  };
  const handleLobbyReady = (deck: SelectableDeck) => {
    const l = lobbyRef.current;
    if (!l || l.myDeck) return;
    l.myDeck = { name: deck.name, cards: deck.cardList };
    roomRef.current?.send('lobby_deck', { name: deck.name, cards: deck.cardList });
    refreshLobbyView();
    maybeStartMatch();
  };
  // Both decks in and the seed agreed: both screens start the same match
  const maybeStartMatch = () => {
    const l = lobbyRef.current;
    const r = roomRef.current;
    if (!l || !r || l.started || l.seed === undefined || !l.myDeck || !l.theirDeck) return;
    l.started = true;
    const mySeat = seatsRef.current[r.role];
    const asDeck = (d: LobbyDeck, id: string): SelectableDeck => ({
      id,
      name: d.name,
      category: 'preset',
      cardCount: d.cards.length,
      cardList: d.cards,
      isValid: true
    });
    const mine = asDeck(l.myDeck, 'online_mine');
    const theirs = asDeck(l.theirDeck, 'online_theirs');
    onlineMatchRef.current = true;
    sessionRef.current = { code: r.code, role: r.role, matchId: l.seed.toString(16), seats: seatsRef.current };
    epochRef.current = 0;
    setCoinRemote({ call: null, order: null });
    setIsLobbyOpen(false);
    handleDecksSelected({ player1: mySeat === 'player1' ? mine : theirs, player2: mySeat === 'player1' ? theirs : mine }, l.seed);
    setLocalPlayer(mySeat);
    showNotification(`Online match: you are ${mySeat === 'player1' ? 'Player 1' : 'Player 2'} (${l.myDeck.name} against ${l.theirDeck.name}).`);
  };

  // A match that ends on this screen's turn: the other side gets the final state (it never gets a turn to hand over)
  useEffect(() => {
    if (winner && isOnline() && localPlayer === activePlayer) sendStateSync();
    if (winner) clearSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [winner]);

  // ---- Robustness (Phase 7) ----
  // A match started online is a session: its room code, this side's role, the match id (from the seed) and the seats.
  // It is saved in this browser at every handoff, so a dropped link or a reloaded page can rejoin it. On a drop, the
  // host reopens the same code and the guest keeps trying to join it; once linked, both sides compare how many handoffs
  // they have seen (epoch) and the one further along (on a tie, the one whose turn it is) sends the whole match.
  type OnlineSession = { code: string; role: RoomRole; matchId: string; seats: Record<RoomRole, PlayerId> };
  type SavedSession = OnlineSession & { epoch: number; savedAt: number; state: GameState; log: LogEntry[]; lastAckedSeq: number };
  const SESSION_KEY = 'evil_cg_online_match';
  const sessionRef = useRef<OnlineSession | null>(null);
  const epochRef = useRef(0);
  const resumingRef = useRef(false);
  // The page is closing (the saved match stays, to rejoin)
  const unloadingRef = useRef(false);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [reconnect, setReconnect] = useState<{ attempt: number; gaveUp: boolean; detail?: string } | null>(null);
  const RECONNECT_TRIES = 30;
  const saveSession = (state: GameState) => {
    const s = sessionRef.current;
    if (!s) return;
    const saved: SavedSession = { ...s, epoch: epochRef.current, savedAt: Date.now(), state, log: gameLogRef.current, lastAckedSeq: lastAckedSeqRef.current };
    // (this tab's own copy survives a reload; the browser-wide one lets a new tab rejoin)
    try {
      const json = JSON.stringify(saved);
      sessionStorage.setItem(SESSION_KEY, json);
      localStorage.setItem(SESSION_KEY, json);
    } catch {
      // (storage full or blocked: rejoining after a reload won't be offered)
    }
  };
  const clearSession = () => {
    sessionRef.current = null;
    try {
      sessionStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  };
  const readSavedSession = (): SavedSession | null => {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY) ?? localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw) as SavedSession;
      if (!s?.state || !s.code || Date.now() - s.savedAt > 6 * 3600 * 1000) return null;
      return s;
    } catch {
      return null;
    }
  };
  // A match saved in this browser that can be rejoined (e.g. after a reload)
  const savedMatchInfo = useMemo(() => {
    if (!isLobbyOpen) return null;
    const s = readSavedSession();
    return s ? { code: s.code, turn: s.state.turnCount, savedAt: s.savedAt } : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLobbyOpen]);
  // A drop (not a deliberate leave) during a match that isn't over is worth reconnecting after
  const shouldReconnect = (r: RoomConnection) => Boolean(sessionRef.current) && !winner && r.endedBy === 'drop';
  const openSessionRoom = () => {
    const s = sessionRef.current;
    if (!s) return;
    resumingRef.current = true;
    openRoom((ev) => (s.role === 'host' ? RoomConnection.host(ev, s.code) : RoomConnection.join(s.code, ev)));
  };
  const scheduleReconnect = (detail?: string) => {
    if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
    setReconnect((prev) => {
      const attempt = (prev?.attempt ?? 0) + 1;
      if (attempt > RECONNECT_TRIES) return { attempt: prev?.attempt ?? attempt, gaveUp: true, detail };
      reconnectTimerRef.current = setTimeout(() => liveRef.current.openSessionRoom(), attempt === 1 ? 500 : 3000);
      return { attempt, gaveUp: false, detail };
    });
  };
  const stopReconnecting = (leave: boolean) => {
    if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
    reconnectTimerRef.current = null;
    resumingRef.current = false;
    clearSession();
    roomRef.current?.close('The other player left the match.');
    setReconnect(null);
    setLocalPlayer(null);
    onlineMatchRef.current = false;
    if (leave) setActiveTab('gallery');
    else showNotification('Online: the match carries on here in hot seat.');
  };
  const sendRejoinHello = () => {
    const s = sessionRef.current;
    if (!s) return;
    roomRef.current?.send('rejoin_hello', {
      matchId: s.matchId,
      epoch: epochRef.current,
      turn: turnCount,
      activePlayer,
      fingerprint: fingerprintState(captureGameState())
    });
  };
  // Both sides run this on the other's hello and reach the same answer: at most one of them sends the match
  const receiveRejoinHello = (p: { matchId: string; epoch: number; turn: number; activePlayer: PlayerId; fingerprint: string }) => {
    const s = sessionRef.current;
    const r = roomRef.current;
    if (!s || !r) return;
    if (p.matchId !== s.matchId) {
      r.close('That room is running a different match.');
      return;
    }
    resumingRef.current = false;
    const mySeat = seatsRef.current[s.role];
    const theirSeat = seatsRef.current[s.role === 'host' ? 'guest' : 'host'];
    const myFingerprint = fingerprintState(captureGameState());
    let iSend: boolean;
    if (epochRef.current !== p.epoch) iSend = epochRef.current > p.epoch;
    else if (myFingerprint === p.fingerprint) iSend = false;
    else {
      const meActing = activePlayer === mySeat;
      const themActing = p.activePlayer === theirSeat;
      iSend = meActing !== themActing ? meActing : s.role === 'host';
    }
    if (iSend) sendStateSync();
    setLocalPlayer(mySeat);
    if (iSend || myFingerprint === p.fingerprint) setReconnect(null);
    setHandoffStatus({
      text: iSend ? 'Reconnected: sent this match to the other player' : myFingerprint === p.fingerprint ? 'Reconnected: both games match' : 'Reconnected: receiving the match…',
      ok: true
    });
    showNotification('Online: reconnected to the other player.');
  };
  // Rejoining a saved match after this page was reloaded
  const rejoinSavedMatch = () => {
    const saved = readSavedSession();
    if (!saved) return;
    let state: GameState;
    try {
      state = parseGameState(JSON.stringify(saved.state));
    } catch (e: any) {
      showNotification(`The saved match can't be continued: ${e?.message || e}`);
      clearSession();
      return;
    }
    loadGameState(state);
    gameLogRef.current = saved.log || [];
    nextLogSeqRef.current = (gameLogRef.current.length > 0 ? gameLogRef.current[gameLogRef.current.length - 1].seq : 0) + 1;
    setGameLog(gameLogRef.current);
    lastAckedSeqRef.current = saved.lastAckedSeq || 0;
    lastHandoffTurnRef.current = state.turnCount;
    seatsRef.current = saved.seats;
    epochRef.current = saved.epoch || 0;
    sessionRef.current = { code: saved.code, role: saved.role, matchId: saved.matchId, seats: saved.seats };
    onlineMatchRef.current = true;
    setLocalPlayer(saved.seats[saved.role]);
    setIsLobbyOpen(false);
    setReconnect({ attempt: 1, gaveUp: false });
    openSessionRoom();
  };

  // Conceding (step 25): the player gives up and the other player wins; online, the other screen is told
  const concedeMatch = (player: PlayerId, tellOther: boolean) => {
    const other: PlayerId = player === 'player1' ? 'player2' : 'player1';
    setWinner(other);
    setVictoryReason(`${player === 'player1' ? 'Player 1' : 'Player 2'} conceded.`);
    setIsVictoryOpen(true);
    appendLog('turn', 'conceded the match', player);
    if (tellOther && isOnline()) roomRef.current?.send('concede', { player });
  };
  const askConcede = () => {
    const who: PlayerId = localPlayer ?? activePlayer;
    askCardChoice(
      {
        title: `Concede (${who === 'player1' ? 'Player 1' : 'Player 2'})`,
        message: 'Give up the match? Your opponent wins.',
        options: [
          { label: 'Concede', value: 'yes' },
          { label: 'Keep playing', value: 'no' }
        ],
        player: who
      },
      (v) => {
        if (v === 'yes') concedeMatch(who, true);
      }
    );
  };

  // (the room's callbacks were made on an earlier render: they reach this render's functions through here)
  const liveRef = useRef<any>({});
  liveRef.current = {
    sendRejoinHello,
    shouldReconnect,
    scheduleReconnect,
    openSessionRoom,
    saveOnUnload: () => {
      if (isGameStateStable()) saveSession(captureGameState());
    }
  };

  // Setup turns (Rule 5) pass straight to the other player without a turn transition: each one is handed over too
  const lastSetupPlayerRef = useRef<PlayerId>(activePlayer);
  useEffect(() => {
    const prev = lastSetupPlayerRef.current;
    lastSetupPlayerRef.current = activePlayer;
    if (gamePhase === 'setup' && prev !== activePlayer && !isCoinFlipOpen) handoffPendingRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePlayer]);

  // What the board and the card zones looked like at the last log check, and the unit taking the turn
  const logBoardRef = useRef(boardLogSnapshot({}));
  const logCardsRef = useRef<Record<PlayerId, { hand: number; deck: number; grave: number }>>({
    player1: { hand: 0, deck: 0, grave: 0 },
    player2: { hand: 0, deck: 0, grave: 0 }
  });
  const logTurnUnitRef = useRef<string | null>(null);
  // The unit taking the turn at the last log check (its AP and what it had used), and the action line still being
  // written (see below)
  const logApRef = useRef<{ id: string; ap: number; counts: Record<string, number>; moves: number; drew: boolean } | null>(null);
  type OpenAction = { seq: number; base: string; effects: string[]; ap: number; unitId: string; turn: number; player: PlayerId };
  const openActionRef = useRef<OpenAction | null>(null);
  const actionLogText = (o: OpenAction) => [o.base, ...o.effects, `${o.ap} AP remaining`].join(', ');
  // What the unit spent its AP on, read from what it has used this turn: the ability whose use count went up (its name),
  // else a move, else a draw
  const actionNameForLog = (
    u: BattlefieldUnit,
    prev: { counts: Record<string, number>; moves: number; drew: boolean }
  ): string => {
    const counts = u.usedTurnCounts || {};
    const raised = Object.keys(counts).filter((k) => (counts[k] || 0) > (prev.counts[k] || 0) && !k.startsWith('free:'));
    const known = [
      ...(u.card.abilities || []),
      ...(u.grantedAbilities || []),
      ...(u.promotedCards || []).flatMap((c) => c.abilities || []),
      ...(u.attachedCards || []).flatMap((c) => c.abilities || [])
    ];
    const byName = raised.find((k) => known.some((a) => a.name === k));
    if (byName) return byName;
    const byId = raised.map((k) => known.find((a) => a.id === k)).find(Boolean);
    if (byId) return byId.name;
    if (raised.includes('universal:move') || (u.movesThisTurn || 0) > prev.moves) return 'Move';
    if (u.usedUniversalDrawThisTurn && !prev.drew) return 'Draw';
    return raised.find((k) => !k.includes(':') && !k.includes('__')) || 'an action';
  };
  // Every change to the board and the card zones goes in the log, whatever caused it (moves, knockbacks, deaths,
  // damage, draws, discards); card names in hands stay out of it
  useEffect(() => {
    const snap = boardLogSnapshot(unitsOnBoard);
    const cards: Record<PlayerId, { hand: number; deck: number; grave: number }> = {
      player1: { hand: player1Hand.length, deck: player1Deck.length, grave: player1Graveyard.length },
      player2: { hand: player2Hand.length, deck: player2Deck.length, grave: player2Graveyard.length }
    };
    const before = logBoardRef.current;
    const cardsBefore = logCardsRef.current;
    logBoardRef.current = snap;
    logCardsRef.current = cards;
    if (gamePhase !== 'setup' && gamePhase !== 'playing') return;
    // (credited to the turn of the action that caused them, i.e. the last entry: by the time this runs, a setup
    // reinforce has already passed the turn to the other player)
    const last = gameLogRef.current[gameLogRef.current.length - 1];
    const who = last?.player ?? activePlayer;
    const when = last?.turn ?? turnCount;
    describeBoardChanges(before, snap).forEach((c) => appendLog(c.kind, c.text, who, when));
    describeCardChanges(cardsBefore, cards).forEach((t) => appendLog('cards', t, who, when));

    // The log shows only what units spend AP on: the unit taking the turn spending AP starts a line ("Knight used Slash"),
    // and what happens after it, until its next spend or the turn's end, is added to that line with the AP it has left
    if (gamePhase !== 'playing') return;
    const prevTu = logApRef.current;
    const tu =
      (activeTurnUnitHex ? unitsOnBoard[activeTurnUnitHex] : null) ||
      (prevTu && activeTurnUnitHex ? Object.values(unitsOnBoard).find((u) => u.instanceId === prevTu.id) : null) ||
      null;
    logApRef.current = tu
      ? { id: tu.instanceId, ap: tu.currentAp, counts: tu.usedTurnCounts || {}, moves: tu.movesThisTurn || 0, drew: Boolean(tu.usedUniversalDrawThisTurn) }
      : activeTurnUnitHex
      ? prevTu
      : null;
    if (openActionRef.current && (openActionRef.current.turn !== turnCount || openActionRef.current.player !== activePlayer)) {
      openActionRef.current = null;
    }
    // The last action of a turn spends the unit's last AP in the same update that ends the turn (the unit taking the turn
    // is cleared then), so the unit that was taking it is looked up by id: its spend still starts a line of its own,
    // rather than its results being added to the line before
    const endedTu = !tu && prevTu && !activeTurnUnitHex ? Object.values(unitsOnBoard).find((u) => u.instanceId === prevTu.id) || null : null;
    const spender = tu || endedTu;
    const effects = describeActionEffects(before, snap, cardsBefore, cards, spender?.instanceId ?? null, spender?.owner ?? null);
    if (spender && prevTu && prevTu.id === spender.instanceId && spender.currentAp < prevTu.ap) {
      openActionRef.current = {
        seq: nextLogSeqRef.current,
        base: `${spender.card.name} used ${actionNameForLog(spender, prevTu)}`,
        effects,
        ap: spender.currentAp,
        unitId: spender.instanceId,
        turn: turnCount,
        player: activePlayer
      };
      appendLog('action', actionLogText(openActionRef.current), spender.owner, turnCount);
    } else if (openActionRef.current) {
      const o = openActionRef.current;
      const apChanged = Boolean(tu && tu.instanceId === o.unitId && tu.currentAp !== o.ap);
      if (effects.length > 0 || apChanged) {
        o.effects = [...o.effects, ...effects];
        if (tu && tu.instanceId === o.unitId) o.ap = tu.currentAp;
        // (the same entry, rewritten: it's still this turn's, so it hasn't been handed over yet)
        gameLogRef.current = gameLogRef.current.map((e) => (e.seq === o.seq ? { ...e, text: actionLogText(o) } : e));
        setGameLog(gameLogRef.current);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unitsOnBoard, player1Hand, player2Hand, player1Deck, player2Deck, player1Graveyard, player2Graveyard, activeTurnUnitHex]);
  useEffect(() => {
    const prev = logTurnUnitRef.current;
    logTurnUnitRef.current = activeTurnUnitHex;
    if (gamePhase !== 'playing' || !activeTurnUnitHex || prev) return;
    const u = unitsOnBoard[activeTurnUnitHex];
    if (u) appendLog('turn', `chose ${u.card.name} on ${activeTurnUnitHex} to take the turn`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTurnUnitHex]);

  // ---- Readied-ability interrupts (e.g. Ready Spell) ----
  const commitKey = (c: AbilityCommit): string =>
    c.kind === 'hex'
      ? `hex|${c.abilityId}|${c.hexId}`
      : c.kind === 'ability'
      ? `ability|${c.ability.id}`
      : c.kind === 'move'
      ? `move|${c.fromHex}|${c.toHex}`
      : c.kind === 'draw'
      ? 'draw'
      : `promoted|${c.parent.id}|${c.promoted.id}`;

  // Called as the active player commits an ability use, after its AP check and before its effect: asks the next enemy
  // with a readied ability whether to interrupt. Returns true if it asked (the use then waits for the answer and is
  // replayed after). Each enemy is asked once per use.
  const offerReadySpellInterrupt = (commit: AbilityCommit): boolean => {
    // (an answer replays the use from the same render, so an open prompt isn't a reason to skip: it is closing)
    if (readySpellReact || lockedAssist || providerChain || gamePhase !== 'playing') return false;
    const key = commitKey(commit);
    if (readySpellAskedRef.current?.key !== key) readySpellAskedRef.current = { key, asked: [] };
    const asked = readySpellAskedRef.current.asked;
    // (a move or a draw is only interrupted by a react that triggers on any action, e.g. Ready Spell)
    const isAbilityUse = commit.kind === 'hex' || commit.kind === 'ability' || commit.kind === 'promoted';
    const entry = Object.entries(unitsOnBoard).find(
      ([, u]) =>
        !asked.includes(u.instanceId) &&
        canUseReactEffects(u) &&
        Boolean(getReadiedAbility(u, activePlayer)) &&
        (isAbilityUse || Boolean(u.readySpell?.onAnyAction))
    );
    if (!entry) {
      // Nobody (else) interrupts: the use goes ahead. A target click is kept until the ability is done, since an
      // attack may replay its click (knockback choices); other uses resolve right away.
      if (commit.kind !== 'hex') readySpellAskedRef.current = null;
      return false;
    }
    const [reactorHex, reactor] = entry;
    asked.push(reactor.instanceId);
    const readied = getReadiedAbility(reactor, activePlayer)!;
    setReadySpellPrompt({
      reactorHex,
      reactorInstanceId: reactor.instanceId,
      reactorName: reactor.card.name,
      decider: reactor.owner,
      abilityName: readied.name,
      commit
    });
    setBoardYaw(reactor.owner === 'player1' ? 0 : 180);
    return true;
  };

  // A finished use (its ability no longer active) lets the next use of it be interrupted again
  useEffect(() => {
    if (readySpellPrompt || readySpellReact || readySpellResume) return;
    const key = readySpellAskedRef.current?.key;
    if (key?.startsWith('hex|') && (!activeAbility || !key.startsWith(`hex|${activeAbility.id}|`))) {
      readySpellAskedRef.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeAbility]);

  const replayCommit = (commit: AbilityCommit) => {
    if (commit.kind === 'hex') handleHexClick(commit.hexId);
    else if (commit.kind === 'ability') handleAbilityClick(commit.ability);
    else if (commit.kind === 'move') handleUnitMove(commit.fromHex, commit.toHex);
    else if (commit.kind === 'draw') handleUniversalDraw();
    else handlePromotedAbilitySelect(commit.promoted, commit.parent);
  };

  const handleReadySpellAnswer = (yes: boolean) => {
    if (answerIncomingDecision('readySpell', { yes })) {
      setReadySpellPrompt(null);
      return;
    }
    if (readySpellPrompt) appendLog('choice', `${readySpellPrompt.abilityName}: ${yes ? 'interrupt' : "don't interrupt"}`, readySpellPrompt.decider);
    const p = readySpellPrompt;
    setReadySpellPrompt(null);
    setBoardYaw(activePlayer === 'player1' ? 0 : 180);
    if (!p) return;
    const reactor = unitsOnBoard[p.reactorHex];
    const readied =
      reactor && reactor.instanceId === p.reactorInstanceId ? getReadiedAbility(reactor, activePlayer) : null;
    if (!yes || !readied || !reactor?.readySpell) {
      replayCommit(p.commit);
      return;
    }
    // The reacting unit acts now, through the normal ability code, with its readied ability for free
    const use = buildReadiedUse(readied, reactor.readySpell.cost);
    if (reactor.readySpell.once) {
      setUnitsOnBoard((prev) => (prev[p.reactorHex] ? { ...prev, [p.reactorHex]: { ...prev[p.reactorHex], readySpell: null } } : prev));
    }
    setReadySpellReact({
      reactorHex: p.reactorHex,
      reactorInstanceId: reactor.instanceId,
      reactorOwner: reactor.owner,
      ability: use,
      started: false,
      returnPlayer: activePlayer,
      returnUnitInstanceId: activeTurnUnit?.instanceId || null,
      savedAbility: activeAbility,
      savedMultiStage: multiStageState,
      commit: p.commit
    });
    setActiveAbility(null);
    setMultiStageState(null);
    setIsMovingMode(false);
    setActivePlayer(reactor.owner);
    setActiveTurnUnitHex(p.reactorHex);
    setSelectedHex(p.reactorHex);
    setBoardYaw(reactor.owner === 'player1' ? 0 : 180);
    showNotification(`⚡ ${reactor.card.name} interrupts with ${readied.name} (${reactor.readySpell.sourceName})!`);
  };

  // Activate the readied ability once the reacting unit is acting
  useEffect(() => {
    if (!readySpellReact || readySpellReact.started) return;
    if (activePlayer !== readySpellReact.reactorOwner || activeTurnUnitHex !== readySpellReact.reactorHex) return;
    // Online, when the reacting unit is the other player's: they act on their screen (see the takeover below)
    if (isOnline() && localPlayer && localPlayer !== readySpellReact.reactorOwner) {
      sendReactStart();
      return;
    }
    setReadySpellReact({ ...readySpellReact, started: true });
    handleAbilityClick(readySpellReact.ability);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readySpellReact, activePlayer, activeTurnUnitHex]);

  // Hand the turn back once the readied ability has fully resolved (or its targeting was cancelled)
  const finishReadySpellReact = () => {
    const r = readySpellReact;
    if (!r) return;
    // Online, on the reacting player's screen: hand the game back to the screen running the turn, which resumes it
    if (reactRemoteRef.current) {
      reactRemoteRef.current = false;
      epochRef.current += 1;
      const state = captureGameState();
      roomRef.current?.send('react_done', {
        state,
        log: gameLogRef.current.filter((e) => e.seq > lastAckedSeqRef.current),
        fingerprint: fingerprintState(state)
      });
      setReadySpellReact(null);
      setActiveAbility(null);
      setMultiStageState(null);
      setIsMovingMode(false);
      setActivePlayer(r.returnPlayer);
      return;
    }
    setReadySpellReact(null);
    setActiveAbility(null);
    setMultiStageState(null);
    setIsMovingMode(false);
    setActivePlayer(r.returnPlayer);
    setBoardYaw(r.returnPlayer === 'player1' ? 0 : 180);
    const returnHex = r.returnUnitInstanceId
      ? Object.keys(unitsOnBoard).find((h) => unitsOnBoard[h].instanceId === r.returnUnitInstanceId)
      : undefined;
    setActiveTurnUnitHex(returnHex || null);
    setSelectedHex(returnHex || null);
    if (returnHex) {
      if (r.savedAbility) setActiveAbility(r.savedAbility);
      if (r.savedMultiStage) setMultiStageState(r.savedMultiStage);
    }
    setReadySpellResume({ commit: r.commit, returnUnitInstanceId: r.returnUnitInstanceId || '', player: r.returnPlayer });
  };

  useEffect(() => {
    if (!readySpellReact || !readySpellReact.started) return;
    if (
      activeAbility ||
      multiStageState ||
      anyPopupOpen ||
      popupQueue.length > 0 ||
      pendingAttackReplayHex ||
      pendingFreeMove ||
      pendingRabbleMove ||
      pendingMomentumCharge ||
      isTurnTransitioning
    ) {
      return;
    }
    finishReadySpellReact();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    readySpellReact,
    activeAbility,
    multiStageState,
    anyPopupOpen,
    popupQueue,
    pendingAttackReplayHex,
    pendingFreeMove,
    pendingRabbleMove,
    pendingMomentumCharge,
    isTurnTransitioning
  ]);

  // Resume the interrupted use: its AP was already committed, so if its unit or its target is gone it fizzles
  useEffect(() => {
    const r = readySpellResume;
    if (!r || activePlayer !== r.player) return;
    setReadySpellResume(null);
    const returnHex = Object.keys(unitsOnBoard).find((h) => unitsOnBoard[h].instanceId === r.returnUnitInstanceId);
    if (!returnHex) {
      showNotification('The interrupted unit was defeated, so its ability does not happen.');
      switchTurn(false);
      return;
    }
    const c = r.commit;
    if (c.kind === 'hex' && c.targetInstanceId && unitsOnBoard[c.hexId]?.instanceId !== c.targetInstanceId) {
      const unit = unitsOnBoard[returnHex];
      const ab = activeAbility;
      if (ab) {
        const cost = getAbilityApCost(ab);
        const newAp = Math.max(0, unit.currentAp - cost);
        const counts = recordAbilityUse(unit.usedTurnCounts || {}, ab);
        setUnitsOnBoard((prev) => (prev[returnHex] ? { ...prev, [returnHex]: { ...prev[returnHex], currentAp: newAp, usedTurnCounts: counts } } : prev));
        setActiveAbility(null);
        setMultiStageState(null);
        showNotification(`${ab.name}'s target is gone, so it fizzles (${cost} AP spent).`);
        if (newAp <= 0) switchTurn(false);
      }
      readySpellAskedRef.current = null;
      return;
    }
    replayCommit(c);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readySpellResume, activePlayer, activeTurnUnitHex]);

  // Choosing which own ability a ready react readies (e.g. Ready Spell), as it is used
  const handleReadySpellChoice = (value: string) => {
    const c = readySpellChoice;
    setReadySpellChoice(null);
    if (!c || value === 'cancel' || !activeTurnUnit || !activeTurnUnitHex) return;
    const chosen = c.options.find((a) => a.id === value);
    if (!chosen) return;
    const cost = getAbilityApCost(c.ability);
    const newAp = Math.max(0, activeTurnUnit.currentAp - cost);
    const opponent: PlayerId = activePlayer === 'player1' ? 'player2' : 'player1';
    const newCounts = recordAbilityUse(activeTurnUnit.usedTurnCounts || {}, c.ability);
    const hex = activeTurnUnitHex;
    setUnitsOnBoard((prev) => {
      const cur = prev[hex] || activeTurnUnit;
      return {
        ...prev,
        [hex]: {
          ...cur,
          currentAp: newAp,
          usedTurnCounts: newCounts,
          readySpell: {
            abilityId: chosen.id,
            abilityName: chosen.name,
            sourceName: c.ability.name,
            cost: c.cost,
            expiresOnTurnEndFor: opponent,
            once: c.once,
            onAnyAction: c.onAnyAction
          }
        }
      };
    });
    playCardDrawSound();
    showNotification(
      `${activeTurnUnit.card.name} readied ${chosen.name} with ${c.ability.name}: during your opponent's next turn it may interrupt ${c.onAnyAction ? 'an action' : 'an ability'} they take${c.once ? ' (once)' : ''}.`
    );
    const endsTurn = c.ability.effects?.some((e: any) => e.type === 'endTurn');
    if (endsTurn || (cost > 0 && newAp <= 0)) switchTurn(false);
  };

  // Ends an Assist: the assist unit goes to the Graveyard (unless it was already defeated) and the turn
  // returns to the unit that was taking it
  const finishAssist = (message?: string) => {
    if (!lockedAssist) return;
    const { unitInstanceId, card, returnUnitHex, returnUnitInstanceId } = lockedAssist;
    const assistEntry = Object.entries(unitsOnBoard).find(([, u]) => u.instanceId === unitInstanceId);
    if (assistEntry) {
      setUnitsOnBoard((prev) => {
        const next = { ...prev };
        const hex = Object.keys(next).find((h) => next[h].instanceId === unitInstanceId);
        if (hex) delete next[hex];
        return next;
      });
      if (activePlayer === 'player1') setPlayer1Graveyard((g) => [...g, card]);
      else setPlayer2Graveyard((g) => [...g, card]);
    }
    const returnHex =
      Object.keys(unitsOnBoard).find((h) => unitsOnBoard[h].instanceId === returnUnitInstanceId) || returnUnitHex;
    setLockedAssist(null);
    setActiveAbility(null);
    setMultiStageState(null);
    setIsMovingMode(false);
    setActiveTurnUnitHex(unitsOnBoard[returnHex] ? returnHex : null);
    setSelectedHex(returnHex);
    showNotification(message || `Assist: ${card.name} finished ${lockedAssist.ability.name} and was sent to the Graveyard.`);
  };

  // Activate the assist ability once the assist unit is on the board and acting
  useEffect(() => {
    if (!lockedAssist || lockedAssist.started) return;
    if (activeTurnUnitHex !== lockedAssist.unitHex || !unitsOnBoard[lockedAssist.unitHex]) return;
    setLockedAssist({ ...lockedAssist, started: true });
    handleAbilityClick(lockedAssist.ability);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lockedAssist, activeTurnUnitHex, unitsOnBoard]);

  // Finish the assist once its ability has fully resolved (nothing targeted, no choice left open)
  useEffect(() => {
    if (!lockedAssist || !lockedAssist.started) return;
    if (
      activeAbility ||
      multiStageState ||
      researchPending ||
      scryPending ||
      fieldNotesPending ||
      lootPending ||
      deckArrangePending ||
      pendingMomentumCharge ||
      knockbackChoicePending ||
      attackKnockbackPrompt ||
      pendingAttackReplayHex ||
      providerChain ||
      abilityReinforcePending ||
      facelessKingPendingChoice ||
      // (a card to pick, e.g. Chilling Insight's from the graveyard: the assist is still acting until it's picked, so
      // running out of its AP can't end the real turn)
      cardChoicePrompt ||
      isTurnTransitioning
    ) {
      return;
    }
    finishAssist();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    lockedAssist,
    activeAbility,
    multiStageState,
    researchPending,
    scryPending,
    fieldNotesPending,
    lootPending,
    deckArrangePending,
    pendingMomentumCharge,
    knockbackChoicePending,
    attackKnockbackPrompt,
    pendingAttackReplayHex,
    providerChain,
    abilityReinforcePending,
    facelessKingPendingChoice,
    cardChoicePrompt,
    isTurnTransitioning
  ]);

  const handleCancelAssist = () => {
    const isP1 = activePlayer === 'player1';

    if (pendingAssistDeployment) {
      const { card, handIndex } = pendingAssistDeployment;
      if (isP1) {
        setPlayer1Hand((h) => h.filter((_, idx) => idx !== handIndex));
        setPlayer1Graveyard((g) => [...g, card]);
      } else {
        setPlayer2Hand((h) => h.filter((_, idx) => idx !== handIndex));
        setPlayer2Graveyard((g) => [...g, card]);
      }
      setPendingAssistDeployment(null);
      showNotification(`Assist cancelled: ${card.name} sent to Graveyard without effect.`);
      return;
    }

    if (lockedAssist) {
      // Close whatever the assist ability had open, then hand the turn back
      setProviderChain(null);
      setAttackKnockbackPrompt(null);
      setPendingAttackReplayHex(null);
      setResearchPending(null);
      setScryPending(null);
      setFieldNotesPending(null);
      setDeckArrangePending(null);
      finishAssist(`Assist cancelled: ${lockedAssist.card.name} sent to Graveyard without effect.`);
      return;
    }
  };

  const handleFieldNotesSelectPlayer = (targetPlayer: PlayerId) => {
    if (!fieldNotesPending) return;
    const targetDeck = targetPlayer === 'player1' ? player1Deck : player2Deck;
    const { unitName, afterAp } = fieldNotesPending;

    if (targetDeck.length === 0) {
      showNotification(`${targetPlayer === 'player1' ? "Player 1's" : "Player 2's"} deck is empty!`);
      if (afterAp !== undefined && afterAp <= 0) endTurnAfterPopups();
      setFieldNotesPending(null);
      return;
    }

    const topCard = targetDeck[0];
    setFieldNotesPending(null);
    setScryPending({
      card: topCard,
      player: targetPlayer,
      unitName,
      isFieldNotes: true,
      sourceTitle: 'Field Notes: Reveal Top Card',
      targetPlayer,
      afterAp
    });
  };

  // The killer's "when this unit destroys an enemy unit" blast (e.g. Rigged to Blow), run on the
  // board at a kill: units it destroys go to the graveyard
  // Also records that the killer killed an enemy unit this turn (e.g. Relentless Rage reads it). `killingAbility`
  // defaults to the ability being used (a ranged one sets off "kills with a ranged attack" blasts, e.g. Spore Burst).
  const applyDestroyTriggers = (
    killer: BattlefieldUnit | null | undefined,
    killed: BattlefieldUnit,
    killedHex: string,
    board: Record<string, BattlefieldUnit>,
    killingAbility?: CardAbility | null
  ): Record<string, BattlefieldUnit> => {
    const ability = killingAbility ?? activeAbility;
    const ranged = Boolean(ability && ability.effects?.some((e: any) => e.type === 'damage') && !isMeleeAttackAbility(ability));
    const res = applyDestroyBlast(killer, killed, killedHex, board, { ranged });
    res.defeated.forEach((u) => {
      if (u.card.type === 'token') return;
      if (u.owner === 'player1') setPlayer1Graveyard((g) => [...g, u.card]);
      else setPlayer2Graveyard((g) => [...g, u.card]);
    });
    if (killer && res.defeated.some((u) => u.instanceId === killer.instanceId)) {
      setActiveTurnUnitHex(null);
      setSelectedHex(null);
    }
    if (res.log) showNotification(res.log);
    let next = res.updatedBoard;
    // "Whenever this unit kills another unit, instead of putting that unit's card in its owner's graveyard, place it under
    // this card instead" (e.g. Soul Lantern): trigger 'self.killsUnit', { type: 'placeKilledUnitUnder' }. Every kill path
    // puts the card in the graveyard; once they all have (a microtask later), it is taken back out, and it rides under
    // the killer with its owner noted. (Tokens have no card to place.)
    if (killer) {
      const lantern = getUnitPassives(killer).find(
        (p) => p.trigger === 'self.killsUnit' && (p.effects || []).some((e: any) => e.type === 'placeKilledUnitUnder')
      );
      const claimed = lantern
        ? [killed, ...res.defeated].filter((u) => u.instanceId !== killer.instanceId && u.card.type !== 'token')
        : [];
      const kHex = claimed.length > 0 ? Object.keys(next).find((h) => next[h].instanceId === killer.instanceId) : undefined;
      if (kHex && lantern) {
        next = {
          ...next,
          [kHex]: { ...next[kHex], soulCards: [...(next[kHex].soulCards || []), ...claimed.map((u) => ({ card: u.card, owner: u.owner }))] }
        };
        queueMicrotask(() => claimed.forEach((u) => takeCardFromGraveyard(u.owner, u.card.id)));
        showNotification(`🏮 ${killer.card.name}'s ${lantern.name}: ${claimed.map((u) => u.card.name).join(', ')} placed under it.`);
      }
    }
    const killedAnEnemy = killer && [killed, ...res.defeated].some((u) => u.owner !== killer.owner && !u.card.isWall);
    // "For each unit this unit has killed this turn" (e.g. Three Curses)
    if (killer) {
      const killerHex = Object.keys(next).find((h) => next[h].instanceId === killer.instanceId);
      const count = [killed, ...res.defeated].filter((u) => u.instanceId !== killer.instanceId).length;
      if (killerHex && count > 0) {
        next = { ...next, [killerHex]: { ...next[killerHex], unitsKilledThisTurn: (next[killerHex].unitsKilledThisTurn || 0) + count } };
      }
    }
    // Only on its own turn: "on a turn when it has killed an enemy unit" is the turn of the unit that has it
    if (killer && killedAnEnemy && killer.owner === activePlayer) {
      const killerHex = Object.keys(next).find((h) => next[h].instanceId === killer.instanceId);
      if (killerHex) next = { ...next, [killerHex]: { ...next[killerHex], killedEnemyThisTurn: true } };
    }
    // "If the target dies this turn, heal up to N damage from this unit" (e.g. Parasitic Enzyme's mark on it)
    const mark = killed.attackerMark;
    if (mark?.healCasterOnDeath && mark.turn === turnCount) {
      const casterHex = Object.keys(next).find((h) => next[h].instanceId === mark.casterInstanceId);
      if (casterHex && next[casterHex].damageCounters > 0) {
        next = { ...next, [casterHex]: { ...next[casterHex], damageCounters: Math.max(0, next[casterHex].damageCounters - mark.healCasterOnDeath) } };
        showNotification(`${mark.sourceName}: ${next[casterHex].card.name} healed ${mark.healCasterOnDeath} as ${killed.card.name} died.`);
      }
    }
    // "When this unit kills an enemy unit" (e.g. Medal Collection, Pride Feast), or "another unit", friendly ones
    // too (e.g. Relentless Rage)
    if (killer && killed.instanceId !== killer.instanceId && !killed.card.isWall) {
      const rewards = applyKillRewards(killer, next, killed.owner !== killer.owner);
      next = rewards.board;
      if (rewards.log.length > 0) showNotification(`🏅 ${rewards.log.join(' • ')}`);
    }
    // "Once during each of that unit's turns, when it kills an enemy non-token unit, draw 1 card" (e.g. Bountiful
    // Harmony, attached to the killer)
    if (
      killer &&
      killer.owner === activePlayer &&
      activeTurnUnit?.instanceId === killer.instanceId &&
      killed.owner !== killer.owner &&
      killed.card.type !== 'token' &&
      !killed.card.isWall
    ) {
      getAttachBonuses(killer, 'draw').forEach((b) => {
        const kHex = Object.keys(next).find((h) => next[h].instanceId === killer.instanceId);
        const cur = kHex ? next[kHex] : null;
        const markKey = `attach_${b.key}`;
        if (!kHex || !cur || cur.passiveTurnMarks?.[markKey] === turnCount) return;
        next = { ...next, [kHex]: { ...cur, passiveTurnMarks: { ...(cur.passiveTurnMarks || {}), [markKey]: turnCount } } };
        const amount = typeof b.effect.amount === 'number' ? b.effect.amount : 1;
        for (let i = 0; i < amount; i++) drawCardForPlayer(killer.owner);
        showNotification(`🧚 ${b.passive.name} (${b.card.name}): ${killer.card.name} killed ${killed.card.name}, so you draw ${amount} card${amount === 1 ? '' : 's'}.`);
      });
    }
    return next;
  };

  // "If it takes the next turn, it takes N damage" (Flame Blast): dealt when the unit is chosen to take the turn,
  // which locks it in. If that defeats it, the player chooses another unit.
  // Also "Units starting their turn next to this one take N damage" (e.g. Deep Freeze), read from the board given.
  const resolveDamageOnTakingTurn = (hexId: string, unit: BattlefieldUnit, board?: Record<string, BattlefieldUnit>): boolean => {
    const adjacency = board ? getTurnStartAdjacencyDamage(unit, Object.keys(board).find((h) => board[h].instanceId === unit.instanceId) || hexId, board) : [];
    const amount = (unit.damageOnTakingTurn || 0) + adjacency.reduce((sum, d) => sum + d.amount, 0);
    if (amount <= 0) return false;
    const absorbed = Math.min(unit.armour, amount);
    const counters = unit.damageCounters + amount - absorbed;
    const defeated = counters >= unit.card.hp;
    setUnitsOnBoard((prev) => {
      const cur = prev[hexId];
      if (!cur || cur.instanceId !== unit.instanceId) return prev;
      let next = { ...prev };
      if (defeated) {
        delete next[hexId];
      } else {
        const curAbsorbed = Math.min(cur.armour, amount);
        next[hexId] = {
          ...cur,
          armour: cur.armour - curAbsorbed,
          damageCounters: cur.damageCounters + amount - curAbsorbed,
          damageOnTakingTurn: undefined,
          tookDamageThisTurn: true,
          lockedIn: true
        };
      }
      next = applyDamageEventsAndPassives([{ hexId, damagedUnitOwner: cur.owner, damageAmount: amount, nonAttack: true }], next);
      checkVictory(next);
      return next;
    });
    if (defeated) {
      if (unit.card.type !== 'token') {
        if (unit.owner === 'player1') setPlayer1Graveyard((g) => [...g, unit.card]);
        else setPlayer2Graveyard((g) => [...g, unit.card]);
      }
      setActiveTurnUnitHex(null);
      setSelectedHex(null);
      setIsMovingMode(false);
      showNotification(`🔥 ${unit.card.name} took ${amount} damage for taking the turn${adjacency.length ? ` (${adjacency.map((d) => d.source).join(', ')})` : ''} and was defeated! Choose another unit.`);
    } else {
      showNotification(`🔥 ${unit.card.name} took ${amount} damage for taking the turn${adjacency.length ? ` (${adjacency.map((d) => d.source).join(', ')})` : ''} (locked in to this unit).`);
    }
    return defeated;
  };

  // "When this unit takes its turn, choose one of its 1AP abilities. This turn, the first time that ability is used, use it
  // an additional time for free" (e.g. Critical Forecast: { type: 'repeatAbility', choose: { cost, from: 'self' } }).
  // The choice is stored on the unit; once that ability has been used, a free copy of it is granted for this turn.
  const triggerTurnTakenPassives = (unit: BattlefieldUnit) => {
    const unitId = unit.instanceId;
    // A free move given to this player's next turn (e.g. Underfoot Gust): the unit chosen to take it may move 1 tile
    const giftedMove = nextTurnFreeMove[unit.owner];
    if (giftedMove) {
      setNextTurnFreeMove((prev) => ({ ...prev, [unit.owner]: null }));
      if (!isUnitMovementDisabled(unit)) {
        setPendingFreeMove({ unitInstanceId: unitId, sourceName: giftedMove });
        setIsMovingMode(true);
        showNotification(`${giftedMove}: ${unit.card.name} may move 1 tile for free (or click Skip).`);
      }
    }
    const unitHexNow = Object.keys(unitsOnBoard).find((h) => unitsOnBoard[h].instanceId === unitId);
    // "When a unit an opponent controls starts its turn on a scorched tile, it must move if able before it can do any
    // other actions that turn" (e.g. Unbearable Heat): { type: 'mustMoveFirst', target:
    // 'enemyUnitsStartingTurnOnScorchedTile' } on any enemy unit. (A unit dragged a tile to choose it has moved already.)
    if (unitHexNow && !unit.movedThisTurn && isTileScorched(unitHexNow, unitsOnBoard, scorchedTiles)) {
      const heat = Object.values(unitsOnBoard)
        .filter((o) => o.owner !== unit.owner)
        .flatMap((o) =>
          getUnitPassives(o)
            .filter((p) => (p.effects || []).some((e: any) => e.type === 'mustMoveFirst' && e.target === 'enemyUnitsStartingTurnOnScorchedTile'))
            .map((p) => `${o.card.name}'s ${p.name}`)
        )[0];
      if (heat) {
        setUnitsOnBoard((prev) => {
          const h = Object.keys(prev).find((k) => prev[k].instanceId === unitId);
          if (!h || prev[h].statuses?.includes(MUST_MOVE_FIRST)) return prev;
          return { ...prev, [h]: { ...prev[h], statuses: [...(prev[h].statuses || []), MUST_MOVE_FIRST] } };
        });
        showNotification(`🔥 ${heat}: ${unit.card.name} started its turn on a scorched tile, so it must move (if it can) before doing anything else.`);
      }
    }
    // "When this unit starts its turn, deal 1 damage to this unit and all surrounding units" (e.g. Spinning Start):
    // { trigger: 'self.takesTurn', effects: [{ type: 'damage', area: 'selfAndAllUnitsSurroundingSelf', amount }] }, around
    // where it started the turn (it may already have been dragged a tile to choose it)
    const spinEffs = getUnitPassives(unit).flatMap((p) =>
      p.trigger === 'self.takesTurn'
        ? ((p.effects || []) as any[])
            .filter((e) => e.type === 'damage' && e.area === 'selfAndAllUnitsSurroundingSelf' && typeof e.amount === 'number')
            .map((e) => ({ amount: e.amount as number, source: p.name }))
        : []
    );
    if (unitHexNow && spinEffs.length > 0) {
      const aroundIds = getSurroundingHexes(unitHexNow)
        .map((h) => unitsOnBoard[h]?.instanceId)
        .filter((id): id is string => Boolean(id));
      setUnitsOnBoard((prev) => {
        const requests: { hex: string; amount: number; source: string }[] = [];
        [unitId, ...aroundIds].forEach((id) => {
          const h = Object.keys(prev).find((k) => prev[k].instanceId === id);
          if (h) spinEffs.forEach((s) => requests.push({ hex: h, amount: s.amount, source: s.source }));
        });
        return resolvePassiveDamage(prev, requests);
      });
    }
    // "When this unit takes a turn, if you have fewer cards in hand than your opponent, draw 1 card" (e.g. Waning Tide)
    // and "When this unit starts its turn with more than one enemy unit surrounding it, draw a card" (e.g. Scrub Check):
    // { trigger: 'self.takesTurn', effects: [{ type: 'draw', amount, if: 'owner.fewerCardsInHandThanOpponent' |
    // 'self.enemyUnitsSurrounding>=N' }] }. Drawing locks the turn in to this unit.
    if (unitHexNow) {
      const ownHand = unit.owner === 'player1' ? player1Hand : player2Hand;
      const theirHand = unit.owner === 'player1' ? player2Hand : player1Hand;
      const ownDeck = unit.owner === 'player1' ? player1Deck : player2Deck;
      const enemiesAround = getSurroundingHexes(unitHexNow).filter((h) => unitsOnBoard[h] && unitsOnBoard[h].owner !== unit.owner).length;
      let toDraw = 0;
      const drawSources: string[] = [];
      getUnitPassives(unit).forEach((p) => {
        if (p.trigger !== 'self.takesTurn') return;
        (p.effects || []).forEach((e: any) => {
          if (e.type !== 'draw' || typeof e.amount !== 'number') return;
          const around = typeof e.if === 'string' ? e.if.match(/^self\.enemyUnitsSurrounding>=(\d+)$/) : null;
          if (e.if === 'owner.fewerCardsInHandThanOpponent' && !(ownHand.length < theirHand.length)) return;
          if (around && enemiesAround < parseInt(around[1], 10)) return;
          if (e.if && e.if !== 'owner.fewerCardsInHandThanOpponent' && !around) return;
          toDraw += e.amount;
          drawSources.push(p.name);
        });
      });
      const drawn = Math.min(toDraw, ownDeck.length);
      if (drawn > 0) {
        for (let i = 0; i < drawn; i++) drawCardForPlayer(unit.owner);
        healOnDraw(unit, drawn);
        setUnitsOnBoard((prev) => {
          const h = Object.keys(prev).find((k) => prev[k].instanceId === unitId);
          return h ? { ...prev, [h]: { ...prev[h], lockedIn: true } } : prev;
        });
        showNotification(`${unit.card.name}'s ${drawSources.join(', ')}: drew ${drawn} card${drawn === 1 ? '' : 's'}.`);
        appendLog('cards', `${unit.card.name}'s ${drawSources.join(', ')}: drew ${drawn}`, unit.owner);
      }
    }
    // "When an enemy unit starts its turn surrounding this unit, that unit cannot use 1AP abilities this turn" (e.g.
    // Suffocation Draught): { trigger: 'enemyUnitStartsTurnSurroundingSelf', effects: [{ type: 'cannotUseAbilities',
    // target: 'thatUnit', cost: 1, duration: 'thisTurn' }] }
    if (unitHexNow && !isImmuneToNonDamageEffects(unit)) {
      const barred = new Set<number>();
      const sources: string[] = [];
      getSurroundingHexes(unitHexNow).forEach((h) => {
        const o = unitsOnBoard[h];
        if (!o || o.owner === unit.owner) return;
        getUnitPassives(o).forEach((p) => {
          if (p.trigger !== 'enemyUnitStartsTurnSurroundingSelf') return;
          (p.effects || []).forEach((e: any) => {
            if (e.type === 'cannotUseAbilities' && typeof e.cost === 'number') {
              barred.add(e.cost);
              sources.push(`${o.card.name}'s ${p.name}`);
            }
          });
        });
      });
      if (barred.size > 0) {
        setUnitsOnBoard((prev) => {
          const h = Object.keys(prev).find((k) => prev[k].instanceId === unitId);
          if (!h) return prev;
          const add = [...barred].map((c) => cannotUseExactCostStatus(c)).filter((s) => !prev[h].statuses?.includes(s));
          return add.length ? { ...prev, [h]: { ...prev[h], statuses: [...(prev[h].statuses || []), ...add] } } : prev;
        });
        showNotification(`${sources.join(', ')}: ${unit.card.name} can't use ${[...barred].join('/')}AP abilities this turn.`);
      }
    }
    // "When you choose this unit to take a turn, you may have it take 3 damage. If you do, its melee attacks deal an
    // additional 1 damage per hit this turn" (e.g. Synthetic Blades): { trigger: 'self.takesTurn', effects: [{ type:
    // 'optionalSelfDamage', amount }, { type: 'damageBonus', if: 'self.optedIn:<passive id>', ... }] }. Taking it locks
    // the turn in to this unit.
    getUnitPassives(unit).forEach((p) => {
      if (p.trigger !== 'self.takesTurn') return;
      const cost: any = ((p.effects || []) as any[]).find((e) => e.type === 'optionalSelfDamage' && typeof e.amount === 'number');
      if (!cost) return;
      const key = String(p.id || p.name);
      askCardChoice(
        {
          title: p.name,
          message: `${p.text}`,
          player: unit.owner,
          options: [
            { label: `Take ${cost.amount} damage`, value: 'yes' },
            { label: 'No', value: 'no' }
          ]
        },
        (answer) => {
          if (answer !== 'yes') return;
          const before = Object.values(unitsOnBoard).find((u) => u.instanceId === unitId) || unit;
          const died = before.damageCounters + cost.amount - Math.min(before.armour, cost.amount) >= before.card.hp;
          setUnitsOnBoard((prev) => {
            const h = Object.keys(prev).find((k) => prev[k].instanceId === unitId);
            if (!h) return prev;
            const cur = prev[h];
            const absorbed = Math.min(cur.armour, cost.amount);
            const counters = cur.damageCounters + cost.amount - absorbed;
            let next = { ...prev };
            if (counters >= cur.card.hp) {
              delete next[h];
            } else {
              next[h] = {
                ...cur,
                armour: cur.armour - absorbed,
                damageCounters: counters,
                tookDamageThisTurn: true,
                lockedIn: true,
                optedInPassivesThisTurn: [...(cur.optedInPassivesThisTurn || []), key]
              };
            }
            next = applyDamageEventsAndPassives([{ hexId: h, damagedUnitOwner: cur.owner, damageAmount: cost.amount, nonAttack: true, instanceId: unitId }], next);
            checkVictory(next);
            return next;
          });
          if (died) {
            if (unit.card.type !== 'token') {
              if (unit.owner === 'player1') setPlayer1Graveyard((g) => [...g, unit.card]);
              else setPlayer2Graveyard((g) => [...g, unit.card]);
            }
            setActiveTurnUnitHex(null);
            setSelectedHex(null);
            setIsMovingMode(false);
            showNotification(`${unit.card.name}'s ${p.name}: took ${cost.amount} damage and was defeated! Choose another unit.`);
          } else {
            showNotification(`${unit.card.name}'s ${p.name}: took ${cost.amount} damage; its melee attacks deal more this turn (locked in to this unit).`);
          }
          appendLog('choice', `${unit.card.name}'s ${p.name}: took ${cost.amount} damage`, unit.owner);
        }
      );
    });
    // "When this unit starts its turn, it may move one tile for free. If it does, the tile it left becomes scorched..."
    // (e.g. Flaming Pounce): { trigger: 'self.takesTurn', effects: [{ type: 'move', target: 'self', distance: 1, free,
    // optional }, { type: 'scorchTile', tile: 'tileLeftByThisFreeMove', duration }] }
    if (unitHexNow) {
      const pounce = getUnitPassives(unit).find(
        (p) =>
          p.trigger === 'self.takesTurn' &&
          ((p.effects || []) as any[]).some((e) => e.type === 'move' && e.target === 'self' && e.free && e.distance === 1)
      );
      if (pounce) {
        const scorch: any = ((pounce.effects || []) as any[]).find((e) => e.type === 'scorchTile' && e.tile === 'tileLeftByThisFreeMove');
        if (scorch) freeMoveScorchRef.current = { instanceId: unitId, startHex: unitHexNow, source: pounce.name, owner: unit.owner, duration: scorch.duration };
        setPendingFreeMove({ unitInstanceId: unitId, sourceName: pounce.name });
        showNotification(`${unit.card.name}'s ${pounce.name}: you may move 1 tile for free.`);
      }
    }
    // "When this unit starts its turn, choose an enemy unit. That unit's passives have no effect this turn" (e.g.
    // Posthumous Prerogative): { type: 'removePassives', trigger: 'self.takesTurn', target: 'chosenEnemyUnit' }
    const prerogative = getUnitPassives(unit).find((p) =>
      (p.effects || []).some((e: any) => e.type === 'removePassives' && e.trigger === 'self.takesTurn' && e.target === 'chosenEnemyUnit')
    );
    const enemies = Object.values(unitsOnBoard).filter((u) => u.owner !== unit.owner && !isImmuneToNonDamageEffects(u));
    if (prerogative && enemies.length > 0) {
      askCardChoice(
        {
          title: prerogative.name,
          message: `Choose an enemy unit. Its passives have no effect this turn.`,
          board: 'unit',
          options: enemies.map((u) => ({ label: `${u.card.name} (${u.hexId})`, value: u.instanceId, hex: u.hexId }))
        },
        (enemyId) => {
          setUnitsOnBoard((prev) => {
            const h = Object.keys(prev).find((k) => prev[k].instanceId === enemyId);
            if (!h || prev[h].statuses?.includes(PASSIVES_REMOVED_THIS_TURN)) return prev;
            return { ...prev, [h]: { ...prev[h], statuses: [...(prev[h].statuses || []), PASSIVES_REMOVED_THIS_TURN] } };
          });
          const chosen = enemies.find((u) => u.instanceId === enemyId);
          if (chosen) showNotification(`${prerogative.name}: ${chosen.card.name}'s passives have no effect this turn.`);
        }
      );
      return;
    }
    const forecast = getUnitPassives(unit).find(
      (p) => p.trigger === 'self.takesTurn' && (p.effects || []).some((e: any) => e.type === 'repeatAbility')
    );
    if (!forecast) return;
    const eff: any = (forecast.effects || []).find((e: any) => e.type === 'repeatAbility');
    const cost = typeof eff?.choose?.cost === 'number' ? eff.choose.cost : 1;
    const options = (unit.card.abilities || []).filter((a) => a.cost === cost);
    if (options.length === 0) return;
    askCardChoice(
      {
        title: forecast.name,
        message: `Choose one of ${unit.card.name}'s ${cost}AP abilities. The first time it is used this turn, use it an additional time for free.`,
        options: options.map((a) => ({ label: a.name, value: a.id }))
      },
      (abilityId) => {
        setUnitsOnBoard((prev) => {
          const h = Object.keys(prev).find((k) => prev[k].instanceId === unitId);
          return h
            ? {
                ...prev,
                [h]: {
                  ...prev[h],
                  forecastAbilityId: abilityId,
                  passiveTurnMarks: { ...(prev[h].passiveTurnMarks || {}), forecast: turnCount }
                }
              }
            : prev;
        });
      }
    );
  };

  // Foresight (Fateweaver Sage): when this unit takes a turn, scry 1
  const triggerForesight = (unit: BattlefieldUnit) => {
    const foresight = getUnitPassives(unit).find(
      (p) => p.trigger === 'self.takesTurn' && ((p.effects || []) as any[]).some((e: any) => e.type === 'lookTop')
    );
    if (!foresight) return;
    const deck = unit.owner === 'player1' ? player1Deck : player2Deck;
    if (deck.length === 0) return;
    enqueuePopup(unit.owner, `${foresight.name}: Scry 1`, (ctx) => {
      const d = unit.owner === 'player1' ? ctx.p1Deck : ctx.p2Deck;
      if (d.length > 0) setScryPending({ card: d[0], player: unit.owner, unitName: unit.card.name });
    });
    // Once you scry, you're locked in to this unit for the turn
    setUnitsOnBoard((prev) => {
      const entry = Object.entries(prev).find(([, u]) => u.instanceId === unit.instanceId);
      if (!entry) return prev;
      return { ...prev, [entry[0]]: { ...entry[1], lockedIn: true } };
    });
  };

  const handleScryChoice = (toBottom: boolean) => {
    if (answerIncomingDecision('scry', { toBottom })) {
      setScryPending(null);
      return;
    }
    if (scryPending) appendLog('choice', `Scry: card to the ${toBottom ? 'bottom' : 'top'} of the deck`, scryDecider(scryPending));
    if (!scryPending) return;
    const { player, card, unitName, isFieldNotes, abilityName, afterAp } = scryPending;
    if (toBottom) {
      const rotate = (d: CardItem[]) => (d.length > 1 ? [...d.slice(1), d[0]] : d);
      if (player === 'player1') setPlayer1Deck(rotate);
      else setPlayer2Deck(rotate);
    }

    if (isFieldNotes) {
      const isOwnerDeck = player === activePlayer;
      const targetLabel = isOwnerDeck ? 'your' : "opponent's";
      showNotification(
        `📰 ${unitName}'s ${abilityName || 'Field Notes'}: ${card.name} ${toBottom ? 'put on the bottom of' : 'kept on top of'} ${targetLabel} deck.`,
        {
          privateTo: activePlayer,
          publicText: `📰 ${unitName}'s ${abilityName || 'Field Notes'}: a card ${toBottom ? 'put on the bottom of' : 'kept on top of'} ${player === 'player1' ? "Player 1's" : "Player 2's"} deck.`
        }
      );
    } else {
      showNotification(
        `${unitName}'s ${abilityName || 'Foresight'}: card ${toBottom ? 'put on the bottom of' : 'kept on top of'} ${
          player === activePlayer ? 'your' : "its owner's"
        } deck.`
      );
    }

    // A defender's scry (e.g. Preemptive Counter) turned the camera to them: turn it back
    if (!isFieldNotes && player !== activePlayer) setBoardYaw(activePlayer === 'player1' ? 0 : 180);

    if (afterAp !== undefined && afterAp <= 0) endTurnAfterPopups();

    setScryPending(null);
  };

  // Moves a deck-arrange step forward: places any order that is already forced, and finishes when everything is placed
  const continueDeckArrange = (state: DeckArrangeState) => {
    let s = state;
    if (s.index < s.cards.length) {
      setDeckArrangePending(s);
      return;
    }
    const remainingTops = s.tops.filter((c) => !s.orderedTops.includes(c));
    if (remainingTops.length === 1) s = { ...s, orderedTops: [...s.orderedTops, remainingTops[0]] };
    else if (remainingTops.length > 1) {
      setDeckArrangePending(s);
      return;
    }
    const remainingBottoms = s.bottoms.filter((c) => !s.orderedBottoms.includes(c));
    if (remainingBottoms.length === 1) s = { ...s, orderedBottoms: [...s.orderedBottoms, remainingBottoms[0]] };
    else if (remainingBottoms.length > 1) {
      setDeckArrangePending(s);
      return;
    }

    // Everything placed: rebuild the deck (orderedBottoms runs from the very bottom up)
    const count = s.cards.length;
    const topCards = s.orderedTops.map((i) => s.cards[i]);
    const bottomsInDeckOrder = [...s.orderedBottoms].reverse().map((i) => s.cards[i]);
    const rebuild = (d: CardItem[]) => [...topCards, ...d.slice(count), ...bottomsInDeckOrder];
    if (s.player === 'player1') setPlayer1Deck(rebuild);
    else setPlayer2Deck(rebuild);
    setDeckArrangePending(null);
    const parts: string[] = [];
    if (s.orderedTops.length > 0) parts.push(`${s.orderedTops.length} on top`);
    if (s.orderedBottoms.length > 0) parts.push(`${s.orderedBottoms.length} on the bottom`);
    showNotification(`${s.unitName}'s ${s.abilityName}: put ${parts.join(' and ')} of your deck.`);
    if (s.afterAp !== undefined && s.afterAp <= 0) endTurnAfterPopups();
  };

  const handleDeckArrangeScry = (toBottom: boolean) => {
    if (answerIncomingDecision('deckArrange', { toBottom })) {
      setDeckArrangePending(null);
      return;
    }
    if (!deckArrangePending) return;
    const s = deckArrangePending;
    continueDeckArrange({
      ...s,
      index: s.index + 1,
      tops: toBottom ? s.tops : [...s.tops, s.index],
      bottoms: toBottom ? [...s.bottoms, s.index] : s.bottoms
    });
  };

  const handleDeckArrangeOrder = (chosenIndex: number) => {
    if (answerIncomingDecision('deckArrange', { order: chosenIndex })) {
      setDeckArrangePending(null);
      return;
    }
    if (!deckArrangePending) return;
    const s = deckArrangePending;
    const remainingTops = s.tops.filter((c) => !s.orderedTops.includes(c));
    if (remainingTops.length > 1) {
      continueDeckArrange({ ...s, orderedTops: [...s.orderedTops, remainingTops[chosenIndex]] });
      return;
    }
    const remainingBottoms = s.bottoms.filter((c) => !s.orderedBottoms.includes(c));
    continueDeckArrange({ ...s, orderedBottoms: [...s.orderedBottoms, remainingBottoms[chosenIndex]] });
  };

  // Attacker's optional knockback answer. A ranged target needs a drawn path to know the push direction.
  const handleAttackKnockbackChoice = (value: string) => {
    appendLog('choice', `Knockback: ${value}`);
    const prompt = attackKnockbackPrompt;
    setAttackKnockbackPrompt(null);
    if (!prompt || !activeAbility || !activeTurnUnitHex) return;
    // value is the chosen knockback distance (0 = no knockback)
    const tiles = parseInt(value, 10) || 0;
    const apply = tiles > 0;
    const dist = getHexDistance(activeTurnUnitHex, prompt.hexId);
    if (apply && dist > 1) {
      // Reuse the path tool: the path must run from this unit to the target (shortest route); its last step is the direction
      const pathAbility: CardAbility = {
        ...activeAbility,
        id: `${activeAbility.id}__knockback_path`,
        name: `${activeAbility.name} (knockback path)`,
        usesPath: true,
        pathRule: 'any',
        pathLength: dist,
        knockbackPathFor: { hexId: prompt.hexId, tiles, attackAbilityId: activeAbility.id }
      };
      setMultiStageState({ ability: pathAbility, casterHex: activeTurnUnitHex, stage: 1, targets: [] });
      showNotification(
        `${activeAbility.name}: Draw the attack's path to ${prompt.targetName} (${dist} tiles, ending on it). Its last step sets the knockback direction. Then confirm.`
      );
      return;
    }
    attackKnockbackDecisionRef.current = { abilityId: activeAbility.id, hexId: prompt.hexId, apply, tiles };
    setPendingAttackReplayHex(prompt.hexId);
  };

  // A knockback answer belongs to one attack: drop it once a different ability is active
  useEffect(() => {
    if (attackKnockbackDecisionRef.current && attackKnockbackDecisionRef.current.abilityId !== activeAbility?.id) {
      attackKnockbackDecisionRef.current = null;
    }
  }, [activeAbility]);

  // Replays an attack click once the state it waited on has cleared
  useEffect(() => {
    if (!pendingAttackReplayHex || multiStageState || attackKnockbackPrompt) return;
    const hex = pendingAttackReplayHex;
    setPendingAttackReplayHex(null);
    handleHexClick(hex);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingAttackReplayHex, multiStageState, attackKnockbackPrompt]);

  const handleKnockbackChoice = (useImmunity: boolean) => {
    if (answerIncomingDecision('knockback', { useImmunity })) {
      setKnockbackChoicePending(null);
      return;
    }
    if (knockbackChoicePending) appendLog('choice', `Knockback immunity: ${useImmunity ? 'used' : 'not used'}`, knockbackChoicePending.defender);
    const pending = knockbackChoicePending;
    if (!pending) return;
    setKnockbackChoicePending(null);
    setBoardYaw(activePlayer === 'player1' ? 0 : 180);
    // A multi-step attack's hit already landed: just resolve its knockback
    if (knockbackChoiceCallbackRef.current) {
      const resolve = knockbackChoiceCallbackRef.current;
      knockbackChoiceCallbackRef.current = null;
      resolve(useImmunity);
      return;
    }
    knockbackDecisionRef.current = { hexId: pending.hexId, useImmunity };
    handleHexClick(pending.hexId);
    knockbackDecisionRef.current = null;
  };

  const handleResearchChoice = (chosenIndex: number) => {
    if (answerIncomingDecision('research', { index: chosenIndex })) {
      setResearchPending(null);
      return;
    }
    if (researchPending) appendLog('choice', `Research: took card ${chosenIndex + 1}`, researchPending.player);
    if (!researchPending) return;
    const { cards, player, sourceTitle, unitName, afterAp, restOnTop, offerReinforce, unitHex, drawsCard } = researchPending;
    const chosenCard = cards[chosenIndex];
    const otherCard = cards[1 - chosenIndex];
    const restCards = cards.filter((_, idx) => idx !== chosenIndex);
    const restPlacement = restOnTop ? 'on top' : 'on the bottom';

    const isP1 = player === 'player1';
    const chosenHandIdx = (isP1 ? player1Hand : player2Hand).length;
    const placeRest = (d: CardItem[]) => {
      const remaining = d.slice(cards.length);
      return restOnTop ? [...restCards, ...remaining] : [...remaining, ...restCards];
    };

    if (isP1) {
      setPlayer1Hand((h) => [...h, chosenCard]);
      setPlayer1Deck(placeRest);
    } else {
      setPlayer2Hand((h) => [...h, chosenCard]);
      setPlayer2Deck(placeRest);
    }

    playCardDrawSound();
    if (drawsCard && unitHex) healOnDraw(unitsOnBoard[unitHex], 1);
    if (drawsCard && gamePhase === 'playing') recordCardsDrawn(player, 1, turnCount);

    showNotification(
      `${unitName} used ${sourceTitle}: Added ${chosenCard.name} to hand, put ${otherCard ? otherCard.name : 'other card'} ${restPlacement} of deck.`,
      { privateTo: player, publicText: `${unitName} used ${sourceTitle}: added a card to hand, put the other ${restPlacement} of deck.` }
    );
    if (offerReinforce && unitHex && chosenCard.type === 'unit') {
      setResearchPending(null);
      startAbilityReinforce(chosenCard, chosenHandIdx, player, unitHex, afterAp, sourceTitle);
      return;
    }
    if (afterAp !== undefined && afterAp <= 0) {
      endTurnAfterPopups();
    }

    setResearchPending(null);
  };

  // ---- Popup queue ----
  const enqueuePopup = (decider: PlayerId, label: string, open: (ctx: PopupContext) => void) => {
    popupKeyRef.current += 1;
    const entry: QueuedPopup = { key: popupKeyRef.current, decider, turnPlayer: activePlayer, label, open };
    setPopupQueue((q) => [...q, entry]);
  };

  // Called by a popup that ends the turn when it closes (afterAp <= 0): waits for any other queued popup first
  const endTurnAfterPopups = () => {
    turnEndAfterPopupsRef.current = true;
    setTurnEndRequestTick((t) => t + 1);
  };

  const turnCameraTo = (player: PlayerId) => {
    if (player !== activePlayer) popupYawChangedRef.current = true;
    setBoardYaw(player === 'player1' ? 0 : 180);
  };

  const openQueuedPopup = (entry: QueuedPopup) => {
    setPopupQueue((q) => q.filter((p) => p.key !== entry.key));
    if (entry.decider !== activePlayer) turnCameraTo(entry.decider);
    entry.open({ p1Deck: player1Deck, p2Deck: player2Deck, p1Hand: player1Hand, p2Hand: player2Hand });
  };

  // Shows the next queued popup once nothing else is open, and ends a waiting turn once the queue is empty
  useEffect(() => {
    if (anyPopupOpen || activeLootRef.current || isTurnTransitioning) return;
    if (popupQueue.length === 0) {
      if (popupYawChangedRef.current) {
        popupYawChangedRef.current = false;
        setBoardYaw(activePlayer === 'player1' ? 0 : 180);
      }
      if (turnEndAfterPopupsRef.current) {
        turnEndAfterPopupsRef.current = false;
        switchTurn(false);
      }
      return;
    }
    // The player taking the turn handles theirs fully first; then the other player's happen as normal
    const turnPlayer = popupQueue[0].turnPlayer;
    const decider = popupQueue.some((p) => p.decider === turnPlayer) ? turnPlayer : popupQueue[0].decider;
    const group = popupQueue.filter((p) => p.decider === decider);
    if (group.length > 1) {
      // Several at once for the same player: they choose which resolves first
      turnCameraTo(decider);
      setPopupOrderChoice({ decider, options: group });
      return;
    }
    openQueuedPopup(group[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [popupQueue, anyPopupOpen, isTurnTransitioning, turnEndRequestTick]);

  const handlePopupOrderChoice = (value: string) => {
    if (answerIncomingDecision('popupOrder', { value })) {
      setPopupOrderChoice(null);
      return;
    }
    const choice = popupOrderChoice;
    const entry = choice?.options.find((p) => String(p.key) === value);
    if (choice) appendLog('choice', `Resolved first: ${entry?.label ?? 'the chosen effect'}`, choice.decider);
    setPopupOrderChoice(null);
    if (entry) openQueuedPopup(entry);
  };

  // Core Loot Mechanic:
  // "defined as drawing the specified number of cards and then choosing the same number of cards from your hand to go to the bottom of your deck. When the player chooses which to put back, have the cards go back in the order they were chosen (last chosen on the very bottom)."
  const executeLoot = (
    player: PlayerId,
    amount: number,
    sourceTitle: string,
    unitName: string,
    opts?: {
      unitHex?: string;
      afterAp?: number;
      postLootCallback?: () => void;
      // "Loot 3, but put only 2 cards back" (e.g. Commandeer the Bounty)
      putBack?: number;
    },
    overrideHand?: CardItem[],
    overrideDeck?: CardItem[]
  ) => {
    const isP1 = player === 'player1';
    const deck = overrideDeck !== undefined ? overrideDeck : (isP1 ? player1Deck : player2Deck);
    const currentHand = overrideHand !== undefined ? overrideHand : (isP1 ? player1Hand : player2Hand);

    const actualDrawnCount = Math.min(amount, deck.length);
    const drawn = deck.slice(0, actualDrawnCount);
    const remainingDeck = deck.slice(actualDrawnCount);
    const newHandWithDrawn = [...currentHand, ...drawn];

    // Immediately update hand and deck with drawn cards
    if (isP1) {
      setPlayer1Hand(newHandWithDrawn);
      setPlayer1Deck(remainingDeck);
    } else {
      setPlayer2Hand(newHandWithDrawn);
      setPlayer2Deck(remainingDeck);
    }

    playCardDrawSound();
    if (gamePhase === 'playing') recordCardsDrawn(player, drawn.length, turnCount);
    // Looting draws cards (e.g. Tapestry of Fate heals per card drawn)
    healOnDraw(opts?.unitHex ? unitsOnBoard[opts.unitHex] : null, drawn.length);

    const targetToReturn = Math.min(typeof opts?.putBack === 'number' ? opts.putBack : amount, newHandWithDrawn.length);

    if (targetToReturn === 0) {
      showNotification(`${unitName} triggered ${sourceTitle} (Loot ${amount}), but has no cards in hand to return to deck.`);
      if (opts?.postLootCallback) {
        opts.postLootCallback();
      }
      activeLootRef.current = null;
      setLootPending(null);
      if (lootQueueRef.current.length > 0) {
        const nextReq = lootQueueRef.current.shift()!;
        executeLoot(nextReq.player, nextReq.amount, nextReq.sourceTitle, nextReq.unitName, nextReq.opts);
        return;
      }
      if (opts?.afterAp !== undefined && opts.afterAp <= 0) {
        endTurnAfterPopups();
      }
      return;
    }

    const stateObj: LootPendingState = {
      player,
      count: targetToReturn,
      sourceTitle,
      unitName,
      unitHex: opts?.unitHex,
      drawnCards: drawn,
      afterAp: opts?.afterAp,
      postLootCallback: opts?.postLootCallback
    };

    activeLootRef.current = stateObj;
    setLootPending(stateObj);

    showNotification(
      `🏴‍☠️ ${unitName} triggered ${sourceTitle} (Loot ${amount})! Drew ${drawn.length} card(s). Choose ${targetToReturn} card(s) from hand to put on the bottom of your deck.`
    );
  };

  const triggerLoot = (
    player: PlayerId,
    amount: number,
    sourceTitle: string,
    unitName: string,
    opts?: {
      unitHex?: string;
      afterAp?: number;
      postLootCallback?: () => void;
      putBack?: number;
    }
  ) => {
    // "When this unit loots, if it has damaged more than 1 enemy this turn, it may loot twice as many cards" (e.g.
    // Electric Spoils): { trigger: 'self.loots', effects: [{ type: 'multiplyLoot', factor, if:
    // 'self.enemiesDamagedThisTurn>=N' }] } on the looting unit, checked when the loot happens (after the attack that
    // set it off has been recorded). Looting more is never worse, so it is always taken.
    const looterId = (opts?.unitHex ? unitsOnBoard[opts.unitHex] : activeTurnUnit)?.instanceId;
    const lootAmount = (): { amount: number; title: string } => {
      const looter = looterId ? Object.values(unitsOnBoardRef.current).find((u) => u.instanceId === looterId) : undefined;
      let n = amount;
      let title = sourceTitle;
      if (!looter || looter.owner !== player) return { amount: n, title };
      getUnitPassives(looter).forEach((p) => {
        if (p.trigger !== 'self.loots') return;
        ((p.effects || []) as any[]).forEach((e) => {
          if (e.type !== 'multiplyLoot' || typeof e.factor !== 'number') return;
          const need = typeof e.if === 'string' ? e.if.match(/^self\.enemiesDamagedThisTurn>=(\d+)$/) : null;
          if (e.if && (!need || (looter.damagedEnemyIdsThisTurn || []).length < parseInt(need[1], 10))) return;
          showNotification(`⚡ ${looter.card.name}'s ${p.name}: Loot ${n * e.factor} instead of ${n}.`);
          n *= e.factor;
          title = `${title} + ${p.name}`;
        });
      });
      return { amount: n, title };
    };
    // Draws when the popup opens, from the hand and deck as they are then
    enqueuePopup(player, `${sourceTitle} (Loot ${amount})`, (ctx) => {
      const loot = lootAmount();
      executeLoot(
        player,
        loot.amount,
        loot.title,
        unitName,
        opts,
        player === 'player1' ? ctx.p1Hand : ctx.p2Hand,
        player === 'player1' ? ctx.p1Deck : ctx.p2Deck
      );
    });
  };

  // Loot from attacks, read from card data (once-per-turn passives are tracked here by unit and turn):
  //   the attacker's { trigger: 'self.killsEnemyUnitWithAttack', limits: { oncePerTurn }, effects: [{ type: 'loot' }] }
  //     (e.g. Dead Shot)
  //   the ability's own { type: 'loot', amount, if: 'targetKilled' | 'damageDealt' } (e.g. Flare Pistol, Smash and Stash)
  //   another friendly unit surrounding the attacker with { trigger: 'friendlyUnitSurroundingSelfDealsDamageWithAttack',
  //     limits: { oncePerTurn }, effects: [{ type: 'loot' }] } (e.g. Shared Spoils)
  //   the puller's { trigger: 'self.pullsEnemyUnit', limits: { oncePerTurn } } (e.g. Salvage; see getPullLoots)
  const passiveLootTurnRef = useRef<Record<string, number>>({});
  // A melee attack's flat heal already given for this use of the ability (e.g. Draining Touch), across its steps
  const drainUseRef = useRef<string | null>(null);
  useEffect(() => {
    if (!activeAbility && !multiStageState) drainUseRef.current = null;
  }, [activeAbility, multiStageState]);
  const takeOncePerTurnLoot = (unit: BattlefieldUnit, passive: CardPassive): boolean => {
    const key = `${unit.instanceId}:${passive.id || passive.name}`;
    if (isOncePerTurn(passive) && passiveLootTurnRef.current[key] === turnCount) return false;
    passiveLootTurnRef.current[key] = turnCount;
    return true;
  };
  const getAttackLoots = (
    attacker: BattlefieldUnit,
    attackerHex: string,
    ability: CardAbility | null | undefined,
    outcome: { dealtDamage: boolean; killedEnemy: boolean },
    board: Record<string, BattlefieldUnit>
  ): { amount: number; title: string; player: PlayerId }[] => {
    const out: { amount: number; title: string; player: PlayerId }[] = [];
    const lootOf = (effects: any[] | undefined) => {
      const e: any = (effects || []).find((x: any) => x.type === 'loot' && typeof x.amount === 'number');
      return e ? e.amount : 0;
    };
    if (outcome.killedEnemy) {
      getUnitPassives(attacker).forEach((p) => {
        const amount = p.trigger === 'self.killsEnemyUnitWithAttack' ? lootOf(p.effects) : 0;
        if (amount > 0 && takeOncePerTurnLoot(attacker, p)) out.push({ amount, title: p.name, player: attacker.owner });
      });
    }
    ((ability?.effects || []) as any[]).forEach((e) => {
      if (e.type !== 'loot' || typeof e.amount !== 'number') return;
      // ({ if: 'attackUsed' }: a plain "Loot 1" after the attack, e.g. Taze and Take)
      if ((e.if === 'targetKilled' && outcome.killedEnemy) || (e.if === 'damageDealt' && outcome.dealtDamage) || e.if === 'attackUsed') {
        out.push({ amount: e.amount, title: ability!.name, player: attacker.owner });
      }
    });
    // "Every time this unit deals damage with a melee attack, loot 1" (e.g. Egregious Pickpocket; the single-target,
    // multi-step and area attacks loot it through getAttackerLootPassives instead)
    if (outcome.dealtDamage && isMeleeAttackAbility(ability)) {
      getUnitPassives(attacker).forEach((p) => {
        const amount = p.trigger === 'self.dealsDamageWithMeleeAttack' ? lootOf(p.effects) : 0;
        if (amount > 0 && takeOncePerTurnLoot(attacker, p)) out.push({ amount, title: p.name, player: attacker.owner });
      });
    }
    if (outcome.dealtDamage) {
      getSurroundingHexes(attackerHex).forEach((h) => {
        const ally = board[h];
        if (!ally || ally.owner !== attacker.owner || ally.instanceId === attacker.instanceId) return;
        getUnitPassives(ally).forEach((p) => {
          const amount = p.trigger === 'friendlyUnitSurroundingSelfDealsDamageWithAttack' ? lootOf(p.effects) : 0;
          if (amount > 0 && takeOncePerTurnLoot(ally, p)) out.push({ amount, title: `${ally.card.name}'s ${p.name}`, player: ally.owner });
        });
      });
    }
    return out;
  };
  // "Once per turn, when this unit pulls an enemy unit, Loot N" (e.g. Salvage)
  const getPullLoots = (puller: BattlefieldUnit, pulled: BattlefieldUnit | null | undefined): { amount: number; title: string; player: PlayerId }[] => {
    if (!pulled || pulled.owner === puller.owner) return [];
    const out: { amount: number; title: string; player: PlayerId }[] = [];
    getUnitPassives(puller).forEach((p) => {
      const e: any = p.trigger === 'self.pullsEnemyUnit' ? (p.effects || []).find((x: any) => x.type === 'loot') : null;
      if (e && typeof e.amount === 'number' && takeOncePerTurnLoot(puller, p)) out.push({ amount: e.amount, title: p.name, player: puller.owner });
    });
    return out;
  };

  // "Once per turn, when this unit ... takes damage to its armour, Loot N" (e.g. Iron Clout): { trigger:
  // 'self.dealsOrTakesDamageToArmour', effects: [{ type: 'loot', amount }] }, for units whose armour an attack just
  // damaged. Its owner loots (on their own screen online, when it isn't their turn).
  const lootOnArmourDamaged = (hits: { unit: BattlefieldUnit; armourLost: number }[]) => {
    hits.forEach(({ unit, armourLost }) => {
      if (armourLost <= 0) return;
      getUnitPassives(unit).forEach((p) => {
        if (p.trigger !== 'self.dealsOrTakesDamageToArmour') return;
        const loot: any = (p.effects || []).find((e: any) => e.type === 'loot' && typeof e.amount === 'number');
        if (!loot || !canTriggerPassiveThisTurn(unit, p)) return;
        const key = p.id || p.name;
        setUnitsOnBoard((prev) => {
          const h = Object.keys(prev).find((k) => prev[k].instanceId === unit.instanceId);
          if (!h) return prev;
          const counts = prev[h].usedTurnCounts || {};
          return { ...prev, [h]: { ...prev[h], usedTurnCounts: { ...counts, [key]: (counts[key] || 0) + 1 } } };
        });
        const hex = Object.keys(unitsOnBoard).find((k) => unitsOnBoard[k].instanceId === unit.instanceId);
        triggerLoot(unit.owner, loot.amount, p.name, unit.card.name, hex ? { unitHex: hex } : undefined);
      });
    });
  };

  const handleConfirmLoot = (pickedIndices: number[]) => {
    if (answerIncomingDecision('loot', { picked: pickedIndices })) {
      setLootPending(null);
      setMirroredLootHand(null);
      return;
    }
    if (lootPending) appendLog('choice', `Loot: kept ${pickedIndices.length} card(s)`, lootPending.player);
    const active = activeLootRef.current || lootPending;
    if (!active) return;
    const { player, sourceTitle, unitName, unitHex, afterAp, postLootCallback } = active;
    const isP1 = player === 'player1';
    const currentHand = isP1 ? player1Hand : player2Hand;
    const currentDeck = isP1 ? player1Deck : player2Deck;

    // Exactly this loot's number of cards go back: real hand positions only, no repeats, at most `count`
    const selectedIndices = Array.from(new Set(pickedIndices))
      .filter((idx) => idx >= 0 && idx < currentHand.length)
      .slice(0, active.count);
    const chosenCards = selectedIndices.map((idx) => currentHand[idx]).filter(Boolean);
    const remainingHand = currentHand.filter((_, idx) => !selectedIndices.includes(idx));

    // "When the player chooses which to put back, have the cards go back in the order they were chosen (last chosen on the very bottom)."
    const finalDeck = [...currentDeck, ...chosenCards];

    if (isP1) {
      setPlayer1Hand(remainingHand);
      setPlayer1Deck(finalDeck);
    } else {
      setPlayer2Hand(remainingHand);
      setPlayer2Deck(finalDeck);
    }

    playCardDrawSound();

    const lastChosenName = chosenCards[chosenCards.length - 1]?.name || 'Card';
    showNotification(
      `${unitName}'s ${sourceTitle} completed: Put ${chosenCards.length} card(s) on bottom of deck (${chosenCards.map((c) => c.name).join(' → ')}, with ${lastChosenName} on the very bottom).`,
      { privateTo: player, publicText: `${unitName}'s ${sourceTitle} completed: put ${chosenCards.length} card(s) on the bottom of the deck.` }
    );

    // Check High Seas Captain's passive Plunderer's Due:
    // "The first time each turn this unit loots, you may loot 1 again."
    const lootingUnit = unitHex ? unitsOnBoard[unitHex] : activeTurnUnit;
    let plunderersDueTriggered = false;
    if (lootingUnit) {
      const passives = getUnitPassives(lootingUnit);
      const plunderersDue = passives.find(
        (p) => p.trigger === 'self.loots' && ((p.effects || []) as any[]).some((e: any) => e.type === 'loot' && typeof e.amount === 'number')
      );
      if (plunderersDue && canTriggerPassiveThisTurn(lootingUnit, plunderersDue)) {
        plunderersDueTriggered = true;
        const pKey = plunderersDue.id || plunderersDue.name;
        const currentCounts = lootingUnit.usedTurnCounts || {};
        const nextCounts = { ...currentCounts, [pKey]: (currentCounts[pKey] || 0) + 1 };
        setUnitsOnBoard((prev) => {
          const uHex = lootingUnit.hexId;
          if (!prev[uHex]) return prev;
          return {
            ...prev,
            [uHex]: {
              ...prev[uHex],
              usedTurnCounts: nextCounts
            }
          };
        });
        showNotification(`🏴‍☠️ ${lootingUnit.card.name}'s ${plunderersDue.name}: Loot ${((plunderersDue.effects || []) as any[]).find((e: any) => e.type === 'loot')?.amount ?? 0} again!`);
        lootQueueRef.current.push({
          player,
          amount: ((plunderersDue.effects || []) as any[]).find((e: any) => e.type === 'loot')?.amount ?? 0,
          sourceTitle: plunderersDue.name,
          unitName: lootingUnit.card.name,
          opts: {
            unitHex: lootingUnit.hexId,
            afterAp,
            postLootCallback
          }
        });
      }
    }

    if (postLootCallback && !plunderersDueTriggered) {
      postLootCallback();
    }

    if (lootQueueRef.current.length > 0) {
      const nextReq = lootQueueRef.current.shift()!;
      const overrideHand = nextReq.player === player ? remainingHand : undefined;
      const overrideDeck = nextReq.player === player ? finalDeck : undefined;
      executeLoot(nextReq.player, nextReq.amount, nextReq.sourceTitle, nextReq.unitName, nextReq.opts, overrideHand, overrideDeck);
      return;
    }

    activeLootRef.current = null;
    setLootPending(null);

    if (afterAp !== undefined && afterAp <= 0) {
      endTurnAfterPopups();
    }
  };
  // Earthen Shards (Dravite Mage): armour beyond 3 becomes damage to surrounding enemies.
  // Runs after any board change, so every armour source (abilities, passives, allies) is covered.
  useEffect(() => {
    if (gamePhase !== 'playing') return;
    const res = resolveEarthenShards(unitsOnBoard);
    if (!res.changed) return;
    res.defeated.forEach((u) => {
      if (u.card.type === 'token') return;
      if (u.owner === 'player1') setPlayer1Graveyard((g) => [...g, u.card]);
      else setPlayer2Graveyard((g) => [...g, u.card]);
    });
    let finalBoard = res.updatedUnits;
    if (res.damageEvents && res.damageEvents.length > 0) {
      finalBoard = applyDamageEventsAndPassives(res.damageEvents, res.updatedUnits);
    }
    setUnitsOnBoard(finalBoard);
    checkVictory(finalBoard);
    showNotification(res.logMessages.join(' • '));
  }, [unitsOnBoard, gamePhase]);
  // ---- Control gating (online) ----
  // The player whose input the game is waiting for: whoever decides an open mid-turn choice (a defender's Hold the
  // Gate, a Ready Spell offer, their own scry or loot, the order of their popups), else the player taking the turn
  // (a Ready Spell takeover already makes the reacting player the active one), or the next player at a turn change.
  const inputOwner: PlayerId =
    cardChoicePrompt?.player ??
    readySpellPrompt?.decider ??
    knockbackChoicePending?.defender ??
    popupOrderChoice?.decider ??
    lootPending?.player ??
    (scryPending ? scryDecider(scryPending) : undefined) ??
    researchPending?.player ??
    deckArrangePending?.player ??
    (isTurnTransitioning ? transitionPlayer : activePlayer);
  // ---- Endless: waves ----
  // When the computer has no non-token units left (and nothing is being decided or resolved), the next wave comes. Every
  // 10 waves the player's board, hand and graveyard go back into their deck for a new starting phase first.
  // The computer's side has no units left that count for the wave (tokens and walls don't)
  const isEndlessWaveCleared = (board: Record<string, BattlefieldUnit>) =>
    !Object.values(board).some((u) => u.owner === ENDLESS_CPU && u.card.type !== 'token' && !u.card.isWall);
  const endlessBusy =
    Boolean(openDecision()) ||
    popupQueue.length > 0 ||
    Boolean(activeAbility || multiStageState || pendingFreeMove || pendingRabbleMove || pendingMomentumCharge || readySpellReact) ||
    isTurnTransitioning ||
    isCoinFlipOpen;
  useEffect(() => {
    if (!endlessMode || activeTab !== 'play' || winner || gamePhase !== 'playing') return;
    if (!isEndlessWaveCleared(unitsOnBoard)) {
      endlessClearedOnTurnRef.current = null;
      return;
    }
    // (the turn the computer's side was first seen empty on)
    if (endlessClearedOnTurnRef.current === null) endlessClearedOnTurnRef.current = turnCount;
    if (endlessBusy) return;
    // A wave cleared on the player's turn: they finish their turn first (their unit may still have AP). The next wave
    // (or the new starting phase) comes once the turn has passed to the computer, placed for free at the start of its
    // turn, which it then takes. (The first wave, as the game starts, comes straight away.)
    if (endlessWave > 0 && activePlayer === ENDLESS_PLAYER) {
      if (endlessClearedOnTurnRef.current === turnCount) return;
      // ...but a turn of theirs that began with the computer's side already empty (e.g. its last unit fell on its own
      // turn, or a new starting phase just ended) is not a whole free turn: it ends, and the computer's turn comes, with
      // the next wave
      const passTimer = setTimeout(() => {
        appendLog('note', 'Endless: no enemies in play, so the next wave arrives on the enemy turn.');
        switchTurn(false);
      }, 700);
      return () => clearTimeout(passTimer);
    }
    const wave = endlessWave + 1;
    const timer = setTimeout(() => {
      if (startsNewRound(wave) && endlessWave % WAVES_PER_ROUND === 0 && gamePhase === 'playing' && !endlessRoundResetRef.current.has(wave)) {
        // A new round: everything back into the deck, a new opening hand and starting phase
        endlessRoundResetRef.current.add(wave);
        const cards = shuffleWith(endlessDeckRef.current, matchRandom);
        setPlayer1Hand(cards.slice(0, 7));
        setPlayer1Deck(cards.slice(7));
        setPlayer1Graveyard([]);
        setUnitsOnBoard({});
        setScorchedTiles({});
        setAirborneUnits({});
        setActiveTurnUnitHex(null);
        setSelectedHex(null);
        setIsMovingMode(false);
        setActiveAbility(null);
        setConsecutivePasses(0);
        setLastTurnUnitIds({ player1: null, player2: null });
        setUnitKilled(false);
        unitKilledRef.current = false;
        setGamePhase('setup');
        setSetupConsecutiveStarts(0);
        setP1HasCycled(false);
        setP2HasCycled(false);
        setInitialFirstPlayer(ENDLESS_PLAYER);
        setActivePlayer(ENDLESS_PLAYER);
        setTurnCount(1);
        setMatchTallies(null);
        // (the turns count from 1 again: the turn handoff's check that turns only go forward starts over with them)
        lastHandoffTurnRef.current = null;
        setBoardYaw(0);
        lastSetupPlayerRef.current = ENDLESS_PLAYER;
        appendLog('note', `Endless: wave ${endlessWave} cleared. Your board, hand and graveyard were shuffled back into your deck.`);
        showNotification(
          `🌊 Wave ${endlessWave} cleared! Your cards are shuffled back into your deck. New starting phase: waves ${wave}-${wave + WAVES_PER_ROUND - 1} have a Threat Level of ${waveBudget(wave)}.`
        );
        return;
      }
      spawnEndlessWave(wave);
    }, 700);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endlessMode, activeTab, winner, gamePhase, endlessBusy, unitsOnBoard, endlessWave, activePlayer, turnCount]);
  const endlessRoundResetRef = useRef<Set<number>>(new Set());
  const endlessClearedOnTurnRef = useRef<number | null>(null);

  // Puts a wave's units on the computer's home row. The player's units on its half go back to the closest empty tile
  // of their own half first (no choices).
  const spawnEndlessWave = (wave: number) => {
    const pool = cpuUnitPool(playableCardList);
    const basics = pool.filter((c) => c.basic !== false && (c.basic === true || c.reinforce?.mode === 'basic'));
    const allBasics = playableCardList.filter((c) => c.type !== 'token' && c.basic === true);
    const picks = chooseWaveUnits(waveBudget(wave), pool, matchRandom);
    const pulled = pullBackToOwnHalf(unitsOnBoard, ENDLESS_PLAYER);
    let board = pulled.board;
    const tiles = freeHomeRowHexes(ENDLESS_CPU, board, matchRandom);
    const placed: string[] = [];
    picks.forEach((card) => {
      const hex = tiles.shift();
      if (!hex) return;
      // (from the basic units the computer would field itself, e.g. no fairies, when one fits)
      const promotedCards = randomPromotedCards(card, allBasics.length ? allBasics : basics, matchRandom, basics);
      // Faceless King's Perfect Synthesis: a random passive from among its promoted cards
      const synth = (card.passives || []).some((p) => (p.effects || []).some((e: any) => e.type === 'copyPassive'));
      const passiveChoices = promotedCards.flatMap((c) => c.passives || []);
      const chosenPassive = synth && passiveChoices.length ? passiveChoices[Math.floor(matchRandom() * passiveChoices.length)] : undefined;
      board = {
        ...board,
        [hex]: {
          instanceId: newInstanceId('unit'),
          card,
          owner: ENDLESS_CPU,
          hexId: hex,
          damageCounters: 0,
          armour: 0,
          currentAp: card.ap,
          promotedCards,
          ...(chosenPassive ? { chosenPassive } : {})
        } as BattlefieldUnit
      };
      placed.push(promotedCards.length ? `${card.name} (from ${promotedCards.map((c) => c.name).join(' + ')})` : card.name);
    });
    setUnitsOnBoard(board);
    setEndlessWave(wave);
    appendLog('note', `Endless: wave ${wave} arrives (Threat Level ${waveBudget(wave)}): ${placed.join(', ')}`);
    showNotification(
      `🌊 Wave ${wave} (Threat Level ${waveBudget(wave)}): ${placed.join(', ') || 'no room on the computer\'s home row'}.${
        pulled.moved.length ? ` Your units were placed back on your side: ${pulled.moved.map((m) => `${m.name} ${m.from}→${m.to}`).join(', ')}.` : ''
      }`
    );
  };

  // ---- Endless: the computer's choices ----
  // Any choice the computer has to make (its loot, scry, a discard prompt, a knockback immunity, ...) is answered at
  // random, through the same handlers an online answer uses.
  useEffect(() => {
    if (!endlessMode || winner) return;
    const d = openDecision();
    if (!d || d.decider !== ENDLESS_CPU) return;
    const timer = setTimeout(() => {
      const r = matchRandom();
      if (d.kind === 'knockback') handleKnockbackChoice(r < 0.5);
      // (a readied ability, e.g. Ready Spell: it interrupts 80% of the times it can)
      else if (d.kind === 'readySpell') handleReadySpellAnswer(r < 0.8);
      else if (d.kind === 'popupOrder') handlePopupOrderChoice(String(popupOrderChoice?.options[0]?.key ?? ''));
      else if (d.kind === 'loot') {
        const hand = player2Hand;
        const need = Math.min(lootPending?.drawnCards.length ?? lootPending?.count ?? 0, hand.length);
        handleConfirmLoot(Array.from({ length: need }, (_, i) => hand.length - 1 - i));
      } else if (d.kind === 'scry') handleScryChoice(r < 0.5);
      else if (d.kind === 'research') handleResearchChoice(0);
      else if (d.kind === 'deckArrange') {
        const da = deckArrangePending;
        if (da && da.index < da.cards.length) handleDeckArrangeScry(r < 0.5);
        else handleDeckArrangeOrder(0);
      } else if (d.kind === 'cardChoice') {
        const options = cardChoicePrompt?.options || [];
        if (options.length) answerCardChoice(options[Math.floor(r * options.length)].value);
      }
    }, 450);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endlessMode, winner, cardChoicePrompt, lootPending, scryPending, researchPending, deckArrangePending, knockbackChoicePending, readySpellPrompt, popupOrderChoice]);

  // The other choices that come up while the computer is acting (asked of the unit taking the turn, not listed in
  // openDecision): answered at random too, so its turn always goes on. A split hit's second target, an optional
  // knockback (none against a ranged target: pushing it needs a direction drawn), a Momentum Charge, a Rabble Rouse step,
  // and an ability's "you may Reinforce now" (the computer has no hand: skipped).
  const isCpuActingPrompt = Boolean(
    splitHitPrompt || attackKnockbackPrompt || pendingMomentumCharge || pendingRabbleMove || abilityReinforcePending || readySpellChoice
  );
  useEffect(() => {
    if (!endlessMode || winner || activePlayer !== ENDLESS_CPU || !isCpuActingPrompt) return;
    const pick = <T,>(items: T[]): T => items[Math.floor(matchRandom() * items.length)];
    const timer = setTimeout(() => {
      if (splitHitPrompt) {
        handleSplitHitChoice(matchRandom() < 0.5 ? 'same' : 'split');
      } else if (attackKnockbackPrompt) {
        const ranged = activeTurnUnitHex ? getHexDistance(activeTurnUnitHex, attackKnockbackPrompt.hexId) > 1 : true;
        const options = ranged ? attackKnockbackPrompt.options.filter((o) => o.tiles === 0) : attackKnockbackPrompt.options;
        handleAttackKnockbackChoice(String((options.length ? pick(options) : attackKnockbackPrompt.options[0]).tiles));
      } else if (pendingMomentumCharge) {
        if (matchRandom() < 0.5) handleExecuteMomentumCharge(pendingMomentumCharge.nextHex);
        else handleDeclineMomentumCharge();
      } else if (pendingRabbleMove) {
        const { choices, mustMove } = pendingRabbleMove;
        if (choices.length > 0 && (mustMove || matchRandom() < 0.5)) handleExecuteRabbleMove(pick(choices));
        else handleDeclineRabbleMove('skip');
      } else if (abilityReinforcePending) {
        finishAbilityReinforce([]);
      } else if (readySpellChoice) {
        // Ready Spell: which of its abilities to ready, at random
        handleReadySpellChoice(pick(readySpellChoice.options).id);
      }
    }, 450);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endlessMode, winner, activePlayer, splitHitPrompt, attackKnockbackPrompt, pendingMomentumCharge, pendingRabbleMove, abilityReinforcePending, readySpellChoice]);

  // ---- Endless: the computer's turns ----
  // One step at a time (choose a unit, an action, a target, ...), through the same handlers the player's clicks use.
  // It acts at random but favours attacking (see game/cpuPlayer.ts). A step that changes nothing still moves the tick on.
  const [cpuTick, setCpuTick] = useState(0);
  const cpuTurnRef = useRef<{ key: string; steps: number; moves: number; stageSteps: number; failed: Set<string> }>({
    key: '',
    steps: 0,
    moves: 0,
    stageSteps: 0,
    failed: new Set()
  });
  useEffect(() => {
    if (!endlessMode || activeTab !== 'play' || winner || activePlayer !== ENDLESS_CPU || isTurnTransitioning || isCoinFlipOpen) return;
    // (an interrupt of its own, e.g. Ready Spell on the player's turn, it targets itself: see runCpuStep)
    const ownInterrupt = Boolean(readySpellReact?.started && readySpellReact.reactorOwner === ENDLESS_CPU);
    if (openDecision() || popupQueue.length > 0 || isCpuActingPrompt || (readySpellReact && !ownInterrupt)) return;
    // (a new wave is about to arrive: wait for it)
    if (gamePhase === 'playing' && isEndlessWaveCleared(unitsOnBoard)) return;
    const timer = setTimeout(() => {
      runCpuStep();
      setCpuTick((t) => t + 1);
    }, 600);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    endlessMode, activeTab, winner, activePlayer, isTurnTransitioning, isCoinFlipOpen, gamePhase, unitsOnBoard, activeTurnUnitHex,
    activeAbility, multiStageState, pendingFreeMove, popupQueue, cardChoicePrompt, lootPending, scryPending, researchPending,
    knockbackChoicePending, readySpellPrompt, popupOrderChoice, deckArrangePending, pendingRabbleMove, pendingMomentumCharge,
    splitHitPrompt, attackKnockbackPrompt, abilityReinforcePending,
    readySpellReact, setupConsecutiveStarts, turnCount, cpuTick
  ]);

  // The computer ends its turn: a pass only when its unit did nothing (a pass counts toward Rule 6.2.8's draw)
  const cpuEndTurn = () => {
    const u = activeTurnUnit;
    const acted = Boolean(u && (u.currentAp < (u.turnStartingAp ?? u.card.ap) || Object.keys(u.usedTurnCounts || {}).length > 0));
    switchTurn(!acted);
  };

  const runCpuStep = () => {
    // Setup: the computer has nothing to reinforce, so it chooses Start
    if (gamePhase === 'setup') {
      handleSetupStartClick();
      return;
    }
    // Interrupting with a readied ability (e.g. Ready Spell): only that ability's targeting, never other actions. Once
    // it's done (or nothing is left to target) the turn goes back to whoever was taking it.
    if (readySpellReact && !activeAbility && !multiStageState && !pendingFreeMove) return;
    const key = readySpellReact ? `react-${turnCount}` : `${turnCount}`;
    const t = cpuTurnRef.current;
    if (t.key !== key) cpuTurnRef.current = { key, steps: 0, moves: 0, stageSteps: 0, failed: new Set() };
    const turn = cpuTurnRef.current;
    turn.steps += 1;
    const random = matchRandom;
    // (a turn that keeps going nowhere ends)
    if (turn.steps > 60) {
      if (multiStageState) handleCancelMultiStage();
      setActiveAbility(null);
      setPendingFreeMove(null);
      setIsMovingMode(false);
      cpuEndTurn();
      return;
    }

    // A free move offered after an attack: take a step toward the nearest enemy, or skip it
    if (pendingFreeMove && activeTurnUnitHex) {
      const steps = getSurroundingHexes(activeTurnUnitHex).filter((h) => !unitsOnBoard[h]);
      const here = distanceToNearestEnemy(activeTurnUnitHex, unitsOnBoard, ENDLESS_CPU);
      const closer = steps.filter((h) => distanceToNearestEnemy(h, unitsOnBoard, ENDLESS_CPU) < here);
      const dest =
        closer.length && here > 1
          ? closer[Math.floor(random() * closer.length)]
          : pendingFreeMove.mustMove && steps.length
            ? steps[Math.floor(random() * steps.length)]
            : null;
      if (dest) handleUnitMove(activeTurnUnitHex, dest);
      else {
        setPendingFreeMove(null);
        setIsMovingMode(false);
      }
      return;
    }

    // An ability with several steps: pick targets until it is done, finish it when it can be, or give up
    if (multiStageState) {
      turn.stageSteps += 1;
      const legal = Array.from(new Set([...validAttackHexes, ...(isAbilityTargetingAnyTile(multiStageState.ability) ? abilityRangeHexes : [])]));
      const target = turn.stageSteps <= 6 ? chooseCpuTarget(multiStageState.ability, legal, unitsOnBoard, ENDLESS_CPU, random) : null;
      if (target) handleHexClick(target);
      else if (multiStageState.targets.length > 0) handleFinishMultiStage();
      else {
        turn.failed.add(multiStageState.ability.id);
        handleCancelMultiStage();
      }
      return;
    }
    turn.stageSteps = 0;

    // Targeting an ability: a promoted ability to use for a provider, or the tile to click
    if (activeAbility) {
      if (isPromotedAbilityProvider(activeAbility) && !activeAbility.id.includes('__') && activeTurnUnit) {
        // Choosing several promoted abilities before using them (e.g. Grand Metamorphosis): only ones the chain still
        // takes (not one already chosen when they must be different, not over its AP total, ...)
        const choosing = providerChain && providerChain.phase === 'choosing' && providerChain.parent.id === activeAbility.id ? providerChain : null;
        const choices = getQualifyingPromotedAbilities(activeAbility, activeTurnUnit.promotedCards, activeTurnUnit).filter(
          (q) =>
            isCpuUsableAbility(q.ability) &&
            !turn.failed.has(`${activeAbility.id}:${q.ability.id}`) &&
            (!choosing || canAddToChain(choosing, q.ability).allowed)
        );
        // Nothing more it can (or would) choose: use what it has chosen (as a player clicks Done)
        if (choosing && choosing.queue.length > 0 && choices.length === 0) {
          handleFinishChainChoosing();
          return;
        }
        if (choices.length === 0) {
          turn.failed.add(activeAbility.id);
          setActiveAbility(null);
          return;
        }
        const pickQ = choices[Math.floor(random() * choices.length)];
        turn.failed.add(`${activeAbility.id}:${pickQ.ability.id}`);
        handlePromotedAbilitySelect(pickQ.ability, activeAbility);
        return;
      }
      // (the tile to place the unit it chose on, e.g. Drag and Drop: any of the empty tiles around it)
      if (dropSpots) {
        if (dropSpots.length === 0) {
          setActiveAbility(null);
          return;
        }
        handleHexClick(dropSpots[Math.floor(random() * dropSpots.length)]);
        return;
      }
      const legal = isStraightLineAbility(activeAbility)
        ? validAttackHexes
        : Array.from(new Set([...validAttackHexes, ...(isAbilityTargetingAnyTile(activeAbility) ? abilityRangeHexes : [])]));
      const target = chooseCpuTarget(activeAbility, legal, unitsOnBoard, ENDLESS_CPU, random);
      if (target) {
        handleHexClick(target);
        return;
      }
      turn.failed.add(String(activeAbility.baseAbilityId || activeAbility.id));
      setActiveAbility(null);
      // (a free ability already paid for by its provider can't be taken back: the AP is spent)
      if (activeAbility.prepaidByParent && activeTurnUnit && activeTurnUnit.currentAp <= 0) switchTurn(false);
      return;
    }

    // Choosing the unit to take the turn
    if (!activeTurnUnitHex || !activeTurnUnit) {
      const candidates = Object.keys(unitsOnBoard).filter((h) => {
        const u = unitsOnBoard[h];
        return u.owner === ENDLESS_CPU && !u.card.isWall && u.card.ap > 0 && canChooseUnitForTurn(u, unitsOnBoard, ENDLESS_CPU).allowed;
      });
      const hex = chooseCpuUnit(candidates, unitsOnBoard, ENDLESS_CPU, random);
      if (!hex) switchTurn(true);
      else handleHexClick(hex);
      return;
    }

    // An action for the unit taking the turn
    const unit = activeTurnUnit;
    const usable = expandVariableCostAbilities([...(unit.card.abilities || []), ...(unit.grantedAbilities || [])]).filter(
      (a) =>
        isCpuUsableAbility(a) &&
        !turn.failed.has(String(a.baseAbilityId || a.id)) &&
        unit.currentAp >= getAbilityApCost(withCurrentCost(a, unit)) &&
        canUseAbilityThisTurn(unit, a).allowed &&
        !getAuraAbilityBlock(unit, a, unitsOnBoard) &&
        // (a token ability whose limit is reached would be refused, e.g. Stone Wall with its wall already out)
        !isTokenLimitReached(a, unitsOnBoard, ENDLESS_CPU)
    );
    const canMove =
      turn.moves < 6 &&
      !isUnitMovementDisabled(unit) &&
      canOmnipresenceUnitMove(unit) &&
      unit.currentAp >= getUniversalMoveCost(unit, unitsOnBoard);
    const action = chooseCpuAction(unit, activeTurnUnitHex, unitsOnBoard, usable, canMove, random);
    if (action.kind === 'end') {
      cpuEndTurn();
      return;
    }
    if (action.kind === 'move') {
      turn.moves += 1;
      handleUnitMove(activeTurnUnitHex, action.to);
      return;
    }
    handleAbilityClick(action.ability);
  };

  // The unit taking the turn's other actions, as boxes under its card's abilities (see FocusCardPanel): Move, Draw,
  // Assist and abilities granted to it, each in the colour its button always had
  // The big card's ability click: one with a choice of cost opens that choice under it (click it again to close), any
  // other is used as usual
  const handleCardAbilityClick = (ability: CardAbility) => {
    if (Array.isArray(ability.cost) && ability.cost.length > 1) {
      setCostChoice((prev) => (prev?.id === ability.id ? null : ability));
      return;
    }
    setCostChoice(null);
    handleAbilityClick(ability);
  };

  // Which of the unit's options pulse on the big card, to help decide, for the whole of its turn while nothing is being
  // chosen: every ability it can use now that has a valid target (an attack: an enemy it would hit; any other: something
  // to aim it at), by the same targeting rules the game uses when it's chosen. Before it has done anything (no AP spent):
  // with no such ability, Move (when it can move); with nothing else, Draw. Keys: a printed ability's id, a granted
  // one's box key ("granted-<id>"), "move", "draw" (see focusActions).
  const pulsingActionKeys: Set<string> = useMemo(() => {
    const keys = new Set<string>();
    const u = activeTurnUnit;
    const hex = activeTurnUnitHex;
    if (!u || !hex || !focusIsTurnUnit || gamePhase !== 'playing') return keys;
    if (activeAbility || lockedAssist || multiStageState || providerChain || pendingAssistDeployment || isMovingMode) return keys;
    // (only for the player taking the turn: not the computer's, nor the other player's in an online match)
    if (endlessMode && activePlayer === ENDLESS_CPU) return keys;
    if (localPlayer !== null && localPlayer !== activePlayer) return keys;

    const isEnemyOn = (h: string) => Boolean(unitsOnBoard[h] && unitsOnBoard[h].owner !== u.owner);
    // A dry run of an area attack aimed at tile t: whether it would damage an enemy
    const areaHitsEnemy = (ab: CardAbility, t: string) => {
      const res = resolveAreaAttack(ab, hex, t, unitsOnBoard, u.owner);
      return Boolean(res?.damageEvents.some((ev) => ev.damagedUnitOwner && ev.damagedUnitOwner !== u.owner));
    };
    const hasValidTarget = (ab: CardAbility, borrowed = false): boolean => {
      // One that borrows a promoted card's ability (e.g. Overload Gemstone): when one it can borrow has a target
      if (!borrowed && isPromotedAbilityProvider(ab)) {
        return getQualifyingPromotedAbilities(ab, u.promotedCards, u).some(({ ability: p }) =>
          hasValidTarget(buildProviderExecutable(ab, p, { cost: 0, parentUsedBefore: false }), true)
        );
      }
      // An attack on the units around this one (e.g. Release Neurotoxin): it would hit an enemy
      if (isSelfCentredArea(ab)) return areaHitsEnemy(ab, hex);
      // A multi-stage ability: its first step's targets (an attack: an enemy among them)
      if (isMultiStageAbility(ab)) {
        const info = getMultiStageTargetInfo({ ability: ab, casterHex: hex, stage: 1, targets: [] }, unitsOnBoard, activePlayer);
        const hexes = info.isTileTarget ? info.validHexes : filterTargetableHexes(ab, info.validHexes, u, hex, true);
        return isAttackAbility(ab) && !info.isTileTarget ? hexes.some(isEnemyOn) : hexes.length > 0;
      }
      // One with nothing to aim at (e.g. "Armour up to 5"): no set of targets
      if (!isTargetedAbility(ab)) return false;
      const raw = getAbilityTargetHexes(ab, hex, u, getAbilityRangeHexesFrom(ab, hex, u));
      const hexes = isAbilityTargetingAnyTile(ab) ? raw : filterTargetableHexes(ab, raw, u, hex, false);
      if (!isAttackAbility(ab)) return hexes.length > 0;
      // An attack aimed at a tile with an area (e.g. a fireball): some tile it could be aimed at hits an enemy
      if (isAreaAttack(ab) && !(ab as any).usesPath) return hexes.some((t) => areaHitsEnemy(ab, t));
      return hexes.some(isEnemyOn);
    };
    // (usable now: its turn rules allow it and there's AP for it, or for its cheapest cost when it has a choice)
    const canUse = (ab: CardAbility) => {
      const costs = Array.isArray(ab.cost) ? ab.cost : [getAbilityApCost(withCurrentCost(ab, u))];
      return canUseAbilityThisTurn(u, ab).allowed && u.currentAp >= Math.min(...costs);
    };
    (u.card.abilities || []).forEach((ab) => {
      if (canUse(ab) && hasValidTarget(ab)) keys.add(String(ab.id));
    });
    (u.grantedAbilities || []).forEach((ab) => {
      if (canUse(ab) && hasValidTarget(ab)) keys.add(`granted-${ab.id}`);
    });
    // (Move and Draw only point the way before the unit has done anything)
    if (keys.size > 0 || turnUnitHasActed) return keys;

    // No ability has a target: Move, when it can move somewhere (Magical Omnipresence: an empty tile within range 2)
    const omni = hasMagicalOmnipresence(u);
    const moveTiles = omni ? getHexesInRange(hex, 1, 2) : getSurroundingHexes(hex);
    const canMove =
      !isUnitMovementDisabled(u) &&
      !(omni && u.movedThisTurn) &&
      u.currentAp >= getUniversalMoveCost(u, unitsOnBoard) &&
      moveTiles.some((h) => !unitsOnBoard[h]);
    if (canMove) {
      keys.add('move');
      return keys;
    }
    // Nothing else: Draw, when it can draw
    if (!getMustMoveFirstBlock(u, unitsOnBoard) && !isUnitMindless(u, unitsOnBoard) && !u.usedUniversalDrawThisTurn && activeDeck.length > 0 && u.currentAp >= 1) keys.add('draw');
    return keys;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activeTurnUnit,
    activeTurnUnitHex,
    focusIsTurnUnit,
    turnUnitHasActed,
    gamePhase,
    activeAbility,
    lockedAssist,
    multiStageState,
    providerChain,
    pendingAssistDeployment,
    isMovingMode,
    endlessMode,
    activePlayer,
    localPlayer,
    unitsOnBoard,
    activeDeck.length
  ]);

  const focusActions: FocusAction[] = (() => {
    const u = activeTurnUnit;
    if (!u || !focusIsTurnUnit) return [];
    const out: FocusAction[] = [];
    const locked = Boolean(lockedAssist);
    // Move (Cold Feet / Gravity: dearer, in red; Magical Omnipresence: placed within range 2, once a turn, in purple)
    const moveCost = getUniversalMoveCost(u, unitsOnBoard);
    const taxed = hasColdFeetEffect(u, unitsOnBoard) && !u.movedThisTurn;
    const omni = hasMagicalOmnipresence(u);
    const omniUsed = omni && Boolean(u.movedThisTurn);
    const moveBlocked = isUnitMovementDisabled(u) || omniUsed;
    // A free move waiting to be taken (e.g. Strike and Withdraw's, after its attack): Move is that move, for no AP
    const freeMovePending = Boolean(pendingFreeMove && pendingFreeMove.unitInstanceId === u.instanceId);
    out.push({
      key: 'move',
      name: 'Move',
      cost: freeMovePending ? 'Free' : `${moveCost} AP`,
      text: freeMovePending
        ? `${pendingFreeMove!.sourceName}: move to an empty surrounding tile for free (or Skip).`
        : omni
          ? 'Place this unit on any empty tile within range 2. Once per turn.'
          : `Move to an empty surrounding tile.${taxed ? ' (Cold Feet: this first move costs 1 more.)' : ''}`,
      usable: !locked && !isUnitMovementDisabled(u) && (freeMovePending || (!omniUsed && u.currentAp >= moveCost)),
      active: isMovingMode,
      why: omniUsed ? 'already moved this turn' : moveBlocked ? getMoveBlockedMessage(u) : `needs ${moveCost} AP`,
      onClick: handleUniversalMoveClick
    });
    // Draw (or Rapid Catalogue, which replaces it, in amber)
    const rapidReplacement = getDrawReplacement(getUnitPassives(u));
    const rapid = Boolean(rapidReplacement);
    const heatBlock = getMustMoveFirstBlock(u, unitsOnBoard);
    const canDraw = !heatBlock && !isUnitMindless(u, unitsOnBoard) && !u.usedUniversalDrawThisTurn && activeDeck.length > 0;
    out.push({
      key: 'draw',
      name: rapid ? rapidReplacement!.name : 'Draw',
      cost: '1 AP',
      text: rapid ? `Look at the top ${rapidReplacement!.count} cards of your deck: put 1 in your hand, the rest on the bottom. Once per turn.` : 'Draw 1 card. Once per turn.',
      usable: !locked && canDraw && u.currentAp >= 1,
      why: heatBlock
        ? heatBlock
        : isUnitMindless(u, unitsOnBoard)
        ? getDrawBlock(u, unitsOnBoard)!
        : u.usedUniversalDrawThisTurn
          ? 'already drawn this turn'
          : activeDeck.length === 0
            ? 'your deck is empty'
            : 'needs 1 AP',
      onClick: handleUniversalDraw
    });
    // Assist (while one is under way, its banner and Cancel are in the player's turn panel)
    if (!pendingAssistDeployment && !lockedAssist) {
      out.push({
        key: 'assist',
        name: 'Assist / Inspiring',
        text: "Use an Assist or Inspiring ability from your hand or an ally.",
        tags: ['assist'],
        usable: true,
        onClick: handleAssistButtonClick
      });
    }
    // Abilities granted to it this turn (e.g. Inspiring)
    (u.grantedAbilities || []).forEach((a, i) => {
      const cost = getAbilityApCost(withCurrentCost(a, u));
      const check = canUseAbilityThisTurn(u, a);
      out.push({
        key: `granted-${a.id || i}`,
        name: a.name,
        cost: `${cost} AP`,
        text: a.text,
        ability: a,
        usable: !locked && check.allowed && u.currentAp >= cost,
        active: activeAbility?.id === a.id,
        why: !check.allowed ? check.reason || 'not now' : `needs ${cost} AP`,
        onClick: () => handleCardAbilityClick(a),
        onHover: (on) => setHoveredActionAbility(on ? a : null)
      });
    });
    return out;
  })();

  // Cancelling an ability already paid for (a chain of borrowed abilities, or a free one its provider paid for): the AP
  // stays spent (the action menu's Cancel, and the card's under borrowed abilities)
  const cancelPrepaidAbility = () => {
    if (providerChain) {
      endProviderChain(`Cancelled ${providerChain.parent.name}: remaining uses are lost (its AP was already spent).`, false);
      return;
    }
    showNotification(`Cancelled ${activeAbility?.name || 'ability'} (its AP was already spent).`);
    setActiveAbility(null);
    if (activeTurnUnit && activeTurnUnit.currentAp <= 0) switchTurn(false);
  };
  // A chain of borrowed abilities' progress (e.g. "Chosen 1/3"), which abilities it can still take, and whether it can
  // be finished now (Done)
  const providerChainInfo: { label: string; candidateIds: string[]; canFinishChoosing: boolean } | null =
    providerChain
    ? {
        label:
          providerChain.phase === 'choosing'
            ? `Chosen ${providerChain.queue.length}/${providerChain.spec.uses}${
                providerChain.queue.length > 0 ? `: ${providerChain.queue.map((a) => a.name).join(', ')}` : ''
              }${providerChain.spec.upTo ? ' (choose up to, then Done)' : ''}`
            : `Using ${providerChain.used.length}/${
                providerChain.spec.chooseFirst
                  ? providerChain.used.length + providerChain.queue.length
                  : providerChain.spec.uses
              }${providerChain.targetName ? ` vs ${providerChain.targetName}` : ''}${
                providerChain.spec.distinct ? ' (different abilities)' : ''
              }`,
        candidateIds: getChainCandidates(providerChain, getChainQualifying(providerChain.parent)).map(
          (c) => c.ability.id
        ),
        canFinishChoosing:
          providerChain.spec.upTo &&
          (providerChain.phase === 'choosing'
            ? providerChain.queue.length > 0
            : providerChain.used.length > 0 && !activeAbility?.inProviderChain)
      }
    : null;

  // Abilities the selected ability is borrowing (a promoted card's abilities, used for free: e.g. Overload Gemstone, Grand
  // Metamorphosis), shown under it on the card while it's selected (see FocusCardPanel); in a chain, only the ones it
  // can still take
  const focusSubActions: FocusSubActions | null = (() => {
    const u = activeTurnUnit;
    if (!u || !focusIsTurnUnit) return null;
    // A choice of cost: one box per cost, under the ability (each is that ability at that cost, e.g. id "x__cost_2")
    if (costChoice) {
      const isGrantedChoice = (u.grantedAbilities || []).some((a) => a.id === costChoice.id);
      return {
        parentKey: isGrantedChoice ? `granted-${costChoice.id}` : String(costChoice.id),
        items: expandVariableCostAbilities([costChoice]).map((v) => {
          const n = getAbilityApCost(v);
          const check = canUseAbilityThisTurn(u, v);
          return {
            key: `cost-${v.id}`,
            name: `Spend ${n} AP`,
            cost: `${n} AP`,
            ability: v,
            usable: !lockedAssist && check.allowed && u.currentAp >= n,
            why: !check.allowed ? check.reason || 'not now' : `needs ${n} AP`,
            onClick: () => {
              setCostChoice(null);
              handleAbilityClick(v);
            },
            onHover: (on: boolean) => setHoveredActionAbility(on ? v : null)
          };
        }),
        controls: { label: 'Choose how much AP to spend', onCancel: () => setCostChoice(null) }
      };
    }
    if (!activeAbility) return null;
    const allAbs = [...(u.card.abilities || []), ...(u.grantedAbilities || [])];
    // (the borrowing ability itself, or one cost of it, e.g. gemstone_hammer__cost_2; not a borrowed ability, whose id
    // joins its parent's and its own with "__")
    const isBorrower = isPromotedAbilityProvider(activeAbility) && (!activeAbility.id.includes('__') || activeAbility.id.includes('__cost_'));
    const parent = isBorrower
      ? activeAbility
      : activeAbility.parentAbilityId
        ? allAbs.find((a) => a.id === activeAbility.parentAbilityId) || null
        : null;
    if (!parent) return null;
    let qualifying = getQualifyingPromotedAbilities(parent, u.promotedCards, u);
    if (providerChain) {
      const ids = getChainCandidates(providerChain, getChainQualifying(providerChain.parent)).map((c) => c.ability.id);
      qualifying = qualifying.filter((q) => ids.includes(q.ability.id));
    }
    // (a printed ability is found by its id on the card; a granted one by its box's key underneath)
    const isGranted = (u.grantedAbilities || []).some((a) => a.id === parent.id);
    const parentKey = isGranted ? `granted-${parent.id}` : String(parent.baseAbilityId || parent.id);
    const items: FocusAction[] = qualifying.map(({ cardName, ability: promAb }, i) => {
      const usedUp = isOncePerTurn(promAb) && (u.usedTurnCounts?.[promAb.id || promAb.name] || 0) >= 1;
      return {
        key: `borrowed-${promAb.id}-${i}`,
        name: promAb.name,
        cost: 'Free',
        text: `${promAb.text} (from ${cardName})`,
        ability: { ...promAb, text: `${promAb.text} (from ${cardName})` },
        usable: !usedUp && !lockedAssist,
        active: activeAbility?.id === `${parent.id}__${promAb.id}`,
        why: usedUp ? 'already used this turn' : 'not now',
        onClick: () => handlePromotedAbilitySelect(promAb, parent),
        onHover: (on) => setHoveredActionAbility(on ? promAb : null)
      };
    });
    return {
      parentKey,
      items,
      controls: {
        label: providerChainInfo?.label,
        onDone: providerChainInfo?.canFinishChoosing ? handleFinishChainChoosing : undefined,
        onCancel: activeAbility?.prepaidByParent || providerChain ? cancelPrepaidAbility : undefined
      }
    };
  })();

  // The camera controls (pan, rotate, zoom, background, Reset): one box out of the left side of the panel they sit by
  // (the turn's actions in play, the setup controls in setup), as tall as it. The small tab on its left edge hides it
  // toward that panel, the tab staying, with no label, to bring it back. (w-max: as wide as its contents, not squeezed to
  // the width of the panel it hangs off)
  const renderCameraFlyout = () => (
    <div data-input-always className="absolute right-full top-0 bottom-0 w-max flex items-stretch drop-shadow-xl">
      <button
        onClick={() => setIsCameraOpen((open) => !open)}
        title={isCameraOpen ? 'Hide the camera controls' : 'Show the camera controls'}
        className="self-center -mr-px px-0.5 py-3 rounded-l-md bg-stone-950/95 border border-r-0 border-stone-800 text-stone-400 hover:text-stone-100 transition-colors cursor-pointer"
      >
        {isCameraOpen ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
      </button>
      {isCameraOpen && (
        <div className="mr-2 flex items-center px-3 py-2 rounded-xl bg-stone-900/90 border border-stone-800 backdrop-blur-md whitespace-nowrap">
          <div ref={cameraContentRef} className="flex items-center gap-3">
          {/* Pan: hold an arrow */}
          <CameraPanPad onPan={panCamera} />
          <div className="flex flex-col justify-center gap-1.5">
            {/* Rotate */}
            <div className="flex items-center bg-stone-950/80 border border-stone-800 rounded-lg p-0.5">
              <button
                onClick={() => {
                  markCameraChange();
                  setBoardYawState((prev) => rotateYawToNextEdge(prev, -1));
                }}
                className="p-1.5 hover:bg-stone-800 rounded-md text-stone-300 hover:text-amber-400 transition-colors cursor-pointer"
                title="Rotate Board Left (to the next stop: a hex edge flat to the screen, or side-on)"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <span className="flex-1 text-xs font-mono text-stone-300 px-1.5 font-bold select-none min-w-[40px] text-center">{boardYaw}°</span>
              <button
                onClick={() => {
                  markCameraChange();
                  setBoardYawState((prev) => rotateYawToNextEdge(prev, 1));
                }}
                className="p-1.5 hover:bg-stone-800 rounded-md text-stone-300 hover:text-amber-400 transition-colors cursor-pointer"
                title="Rotate Board Right (to the next stop: a hex edge flat to the screen, or side-on)"
              >
                <RotateCw className="w-4 h-4" />
              </button>
            </div>
            {/* Zoom */}
            <div className="flex items-center bg-stone-950/80 border border-stone-800 rounded-lg p-0.5">
              <button
                onClick={() => {
                  markCameraChange();
                  setBoardZoom((prev) => Math.max(20, Math.round(prev - 10)));
                }}
                className="p-1.5 hover:bg-stone-800 rounded-md text-stone-300 hover:text-red-400 transition-colors cursor-pointer"
                title="Zoom Out Board"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="flex-1 text-xs font-mono text-stone-300 px-1.5 font-bold select-none min-w-[40px] text-center">{boardZoom}%</span>
              <button
                onClick={() => {
                  markCameraChange();
                  setBoardZoom((prev) => Math.min(200, Math.round(prev + 10)));
                }}
                className="p-1.5 hover:bg-stone-800 rounded-md text-stone-300 hover:text-red-400 transition-colors cursor-pointer"
                title="Zoom In Board"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>
            {/* The battlefield background (default, each set's, none), and Reset (it keeps its place, hidden until the
                camera has moved, so nothing shifts under the cursor) */}
            <div className="flex items-center gap-1">
              <button
                onClick={() => cycleBoardBackground(-1)}
                title={`Previous background (now: ${boardBackgroundName})`}
                className="p-1.5 rounded-lg bg-stone-950/80 border border-stone-800 text-emerald-400 hover:text-emerald-200 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => cycleBoardBackground(1)}
                title={`Next background (now: ${boardBackgroundName})`}
                className="p-1.5 rounded-lg bg-stone-950/80 border border-stone-800 text-emerald-400 hover:text-emerald-200 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={resetToOriginalPerspective}
                disabled={!isRotated}
                aria-hidden={!isRotated}
                className={`ml-auto flex items-center gap-1 px-2 py-1 bg-red-950 border border-red-700/80 hover:bg-red-900 text-red-400 text-xs font-mono font-bold rounded-lg cursor-pointer ${
                  isRotated ? '' : 'invisible'
                }`}
                title="Reset board to default perspective and zoom"
              >
                <Compass className="w-3.5 h-3.5 text-sky-400" />
                <span>Reset</span>
              </button>
            </div>
          </div>
          </div>
        </div>
      )}
    </div>
  );

  // (while reconnecting, nobody plays on: the two games would drift apart)
  const isWaitingForOpponent = activeTab === 'play' && localPlayer !== null && (localPlayer !== inputOwner || Boolean(reconnect));

  // While waiting, every click in the game is stopped before it reaches a handler, except on controls marked
  // data-input-always (header, camera, match menus). Hovering still works, so cards can be inspected.
  const blockWhileWaiting = (e: React.SyntheticEvent) => {
    if (!isWaitingForOpponent) return;
    if ((e.target as HTMLElement).closest?.('[data-input-always]')) return;
    e.stopPropagation();
    e.preventDefault();
  };
  const blockKeysWhileWaiting = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') blockWhileWaiting(e);
  };

  return (
    <div className="fixed inset-0 h-full w-full overflow-hidden bg-stone-950 text-stone-100 flex flex-col font-sans selection:bg-sky-500 selection:text-stone-950 select-none"
      // The game's size for this screen, as Chrome's zoom would set it (see utils/device)
      style={{ zoom: STARTING_SCALE }}
      // (windows that must cover the whole screen are drawn straight in here: see GraveyardZone)
      data-app-root
      onClickCapture={blockWhileWaiting}
      onDoubleClickCapture={blockWhileWaiting}
      onMouseDownCapture={blockWhileWaiting}
      onChangeCapture={blockWhileWaiting}
      onKeyDownCapture={blockKeysWhileWaiting}
    >
      {/* The card gallery's and deckbuilder's background: the default battlefield background, small and blurred (made by
          "npm run card-backgrounds"), darkened so the cards stand out. Behind everything on the page (z -10 in the page's
          own stacking context), above only the page's plain colour. */}
      {(activeTab === 'gallery' || activeTab === 'deckbuilder') && (
        <div className="absolute inset-0 -z-10 pointer-events-none" aria-hidden="true">
          <img src="/assets/backgrounds/menu_background.webp" alt="" className="w-full h-full object-cover scale-105" />
          <div className="absolute inset-0 bg-[#0c0a09]/70" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(12,10,9,0.6)_100%)]" />
        </div>
      )}
      {/* ================= TOP NAV BAR ================= */}
      {/* Always at its designed size, whatever the game's starting size (the zoom here undoes the page's). In a match it
          can be hidden with the small tab under its middle; while hidden, the tab hangs from the top of the page to bring
          it back. */}
      <div className="relative shrink-0 z-40" style={{ zoom: 1 / STARTING_SCALE }}>
      {!(isTopBarHidden && activeTab === 'play') && (
      <header
        data-input-always
        className="relative h-16 shrink-0 border-b px-6 flex items-center justify-between backdrop-blur-md z-40 transition-colors shadow-md"
        style={{
          backgroundColor: '#2f2829',
          borderColor: '#433738'
        }}
      >
        <div className="flex items-center gap-3 h-full py-0.5">
          {/* The game's logo: the card back, turned on its side as on the loading screen, filling the bar's height and
              zoomed in on its middle, where "EVIL Card Game" is (the words take the middle third of its width, so drawn at
              176 x 247 they fill the bar's 60px; the window shows them and the marks either side). No frame: the card back's
              colour is the bar's (#2f2829), so it runs straight into it. */}
          <div
            className="relative h-[60px] w-[160px] shrink-0 overflow-hidden flex items-center justify-center bg-[#2f2829]"
            title="EVIL Card Game"
          >
            <img
              src="/assets/frames/cardback.png"
              alt="EVIL Card Game"
              className="w-[176px] h-[247px] max-w-none shrink-0 select-none pointer-events-none"
              style={{ transform: 'rotate(90deg)' }}
            />
          </div>
          {/* Game version and build fingerprint (online players must match, see src/version.ts), and under it the newest
              set (the last one in the card list), which names the update */}
          <button
            onClick={() => setIsVersionOpen((open) => !open)}
            title={isVersionOpen ? 'Hide the version' : 'Show the version'}
            className="self-center px-0.5 py-1.5 rounded-md bg-[#231e1f] border border-[#433738] text-stone-400 hover:text-stone-100 transition-colors cursor-pointer"
          >
            {isVersionOpen ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>
          {isVersionOpen && (
          <div className="self-start flex flex-col gap-1 pt-2">
            <span
              className="text-[10px] font-mono text-stone-500 leading-none"
              title={`Game version ${formatVersion()}: online players need the same version`}
            >
              {formatVersion()}
            </span>
            {LATEST_SET && (
              <span className="text-[10px] font-serif italic text-stone-400 leading-none" title="The newest set">
                “{LATEST_SET}”
              </span>
            )}
          </div>
          )}
        </div>

        {/* Centred on the page bar whatever the width of the title or the right side (it lines up with the gallery bar's tab) */}
        <nav className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 bg-[#231e1f] p-1 rounded-xl border border-[#433738] shadow-inner">
          <button
            onClick={() => {
              if (activeTab !== 'play') setActiveTab('gallery');
            }}
            disabled={activeTab === 'play'}
            className={`px-4 py-2 text-sm font-bold rounded-lg transition-colors ${
              activeTab === 'play'
                ? 'opacity-30 cursor-not-allowed text-stone-600'
                : activeTab === 'gallery'
                ? 'bg-red-800 text-red-50 shadow-sm cursor-pointer'
                : 'text-stone-300 hover:text-stone-100 hover:bg-[#3d3334] cursor-pointer'
            }`}
            title={activeTab === 'play' ? "Locked out during active match" : "Card Gallery"}
          >
            Card Gallery
          </button>
          <button
            onClick={() => {
              if (activeTab !== 'play') setActiveTab('deckbuilder');
            }}
            disabled={activeTab === 'play'}
            className={`px-4 py-2 text-sm font-bold rounded-lg transition-colors ${
              activeTab === 'play'
                ? 'opacity-30 cursor-not-allowed text-stone-600'
                : activeTab === 'deckbuilder'
                ? 'bg-red-800 text-red-50 shadow-sm cursor-pointer'
                : 'text-stone-300 hover:text-stone-100 hover:bg-[#3d3334] cursor-pointer'
            }`}
            title={activeTab === 'play' ? "Locked out during active match" : "Construct Deck"}
          >
            Deckbuilder
          </button>
        </nav>

        <div className="flex items-center gap-3">
          <div className="relative" ref={volumeDropdownRef}>
            <button
              onClick={handleVolumeButtonClick}
              className={`p-2.5 rounded-xl border transition-all flex items-center justify-center cursor-pointer ${
                !isMuted
                  ? 'text-amber-400 bg-[#231e1f] border-[#433738] shadow-sm hover:text-amber-300 hover:border-amber-500/60'
                  : 'text-stone-400 hover:text-stone-200 bg-[#1c1819] border-[#382d2e] hover:border-[#433738]'
              }`}
              title={isMuted ? "Play music" : "Mute music"}
              aria-label="Volume and Music Controls"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-5 h-5" />
              ) : volume < 0.5 ? (
                <Volume1 className="w-5 h-5" />
              ) : (
                <Volume2 className="w-5 h-5" />
              )}
            </button>

            {showVolumeDropdown && (
              <div className="absolute right-0 top-full mt-2 w-60 p-3.5 bg-[#272021]/95 border border-[#433738] rounded-xl shadow-2xl backdrop-blur-md z-50 animate-in fade-in slide-in-from-top-2">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Audio Track</span>
                  </span>
                  <span className="text-[11px] font-mono text-stone-400">
                    {isMuted ? 'Muted' : `${Math.round(volume * 100)}%`}
                  </span>
                </div>

                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={isMuted ? 0 : volume}
                  onChange={(e) => handleSliderChange(parseFloat(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer h-1.5 bg-stone-800 rounded-lg appearance-none"
                />

                <div className="mt-3 pt-2.5 border-t border-[#433738]/80 text-[11px]">
                  <span className="block truncate font-mono text-stone-500" title="assets>music>music.mp3">
                    music.mp3
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* The menu: the rules, the FAQ and the website */}
          <div className="relative" ref={gameMenuRef}>
            <button
              onClick={() => setIsGameMenuOpen((open) => !open)}
              className={`p-2.5 rounded-xl border transition-all flex items-center justify-center cursor-pointer ${
                isGameMenuOpen
                  ? 'text-amber-400 bg-[#231e1f] border-amber-500/60'
                  : 'text-stone-400 hover:text-stone-200 bg-[#1c1819] border-[#382d2e] hover:border-[#433738]'
              }`}
              title="Menu"
              aria-label="Menu"
              aria-haspopup="menu"
              aria-expanded={isGameMenuOpen}
            >
              <Settings className="w-5 h-5" />
            </button>

            {isGameMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-2 w-72 p-1.5 bg-[#272021]/95 border border-[#433738] rounded-xl shadow-2xl backdrop-blur-md z-50 animate-in fade-in slide-in-from-top-2 flex flex-col"
              >
                <a
                  role="menuitem"
                  href="/assets/rules/rules.pdf"
                  target="_blank"
                  rel="noopener"
                  onClick={() => setIsGameMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm text-stone-200 hover:bg-[#3d3334] hover:text-stone-50 transition-colors"
                >
                  <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Official Rules</span>
                </a>
                <button
                  role="menuitem"
                  onClick={() => {
                    setIsGameMenuOpen(false);
                    setIsNewsOpen(true);
                  }}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm text-left text-stone-200 hover:bg-[#3d3334] hover:text-stone-50 transition-colors cursor-pointer"
                >
                  <Newspaper className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>News</span>
                </button>
                <button
                  role="menuitem"
                  onClick={() => {
                    setIsGameMenuOpen(false);
                    setIsFaqOpen(true);
                  }}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm text-left text-stone-200 hover:bg-[#3d3334] hover:text-stone-50 transition-colors cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Frequently Asked Questions (FAQ)</span>
                </button>
                {/* (no website yet) */}
                <div
                  role="menuitem"
                  aria-disabled="true"
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm text-stone-500 cursor-default"
                >
                  <Globe className="w-4 h-4 shrink-0" />
                  <span>Visit EVIL Website</span>
                  <span className="ml-auto text-[10px] font-mono uppercase tracking-wider text-stone-500 border border-stone-700 rounded px-1.5 py-0.5">
                    Coming 2027
                  </span>
                </div>
                {/* Testing aid for the turn handoff (dev server only): at every turn end, load the handed-over state back
                    and check that it re-captures to the same fingerprint */}
                {import.meta.env.DEV && (
                  <button
                    role="menuitemcheckbox"
                    aria-checked={reloadEachTurn}
                    onClick={() => setReloadEachTurn((on) => !on)}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm text-left text-stone-200 hover:bg-[#3d3334] hover:text-stone-50 transition-colors cursor-pointer border-t border-[#433738]/70 mt-1"
                    title="At every turn end, reload the handed-over state and check that it re-captures to the same fingerprint"
                  >
                    <RefreshCw className={`w-4 h-4 shrink-0 ${reloadEachTurn ? 'text-emerald-400' : 'text-stone-500'}`} />
                    <span>Reload each turn</span>
                    <span className="ml-auto text-[10px] font-mono uppercase tracking-wider text-stone-400">{reloadEachTurn ? 'On' : 'Off'}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <button
            onClick={() => {
              if (activeTab === 'play') return;
              setIsPlayModeOpen(true);
            }}
            className={`flex items-center gap-2 px-6 py-2.5 text-base font-black transition-all rounded-xl shadow-md uppercase tracking-wider cursor-pointer active:scale-95 ${
              activeTab === 'play'
                ? 'bg-red-700 text-red-50 ring-2 ring-red-600 shadow-red-900/20'
                : 'text-red-50 bg-red-800 hover:bg-red-700 ring-1 ring-red-600/60'
            }`}
            title="Choose how to play, then select decks and enter the match arena"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Play</span>
          </button>
        </div>
      </header>
      )}
      {activeTab === 'play' && (
        <button
          data-input-always
          onClick={() => setIsTopBarHidden((hidden) => !hidden)}
          title={isTopBarHidden ? 'Show the top bar' : 'Hide the top bar'}
          className="absolute top-full left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-b-md bg-[#2f2829] border border-t-0 border-[#433738] text-stone-400 hover:text-stone-100 transition-colors cursor-pointer"
        >
          {isTopBarHidden ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
        </button>
      )}
      </div>

      {isFaqOpen && <FaqModal onClose={() => setIsFaqOpen(false)} />}
      {/* (not over a match: it waits for the main screen) */}
      {isNewsOpen && activeTab !== 'play' && <NewsModal news={CURRENT_NEWS} onClose={() => setIsNewsOpen(false)} />}

      {/* Online: the link to the other player dropped; reconnecting, or a way out */}
      {reconnect && (
        <div
          data-input-always
          className="fixed top-20 left-1/2 -translate-x-1/2 z-[75] max-w-[calc(100vw-32px)] px-5 py-3 rounded-xl bg-stone-900/95 border border-amber-700/80 text-amber-100 shadow-xl flex flex-col items-center gap-2 text-sm"
        >
          <span className="font-bold">
            {reconnect.gaveUp
              ? "Couldn't reconnect to the other player."
              : `Connection lost. Reconnecting${room?.role === 'host' && room.status === 'waiting' ? ' (waiting for the other player to come back)' : ''}… (try ${reconnect.attempt})`}
          </span>
          {reconnect.detail && <span className="text-xs text-stone-400">{reconnect.detail}</span>}
          <div className="flex gap-2">
            {reconnect.gaveUp && (
              <button
                onClick={() => {
                  setReconnect({ attempt: 1, gaveUp: false });
                  openSessionRoom();
                }}
                className="px-3 py-1 rounded-lg bg-amber-800 hover:bg-amber-700 text-amber-50 text-xs font-bold cursor-pointer"
              >
                Try again
              </button>
            )}
            <button onClick={() => stopReconnecting(false)} className="px-3 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs cursor-pointer">
              Continue here in hot seat
            </button>
            <button onClick={() => stopReconnecting(true)} className="px-3 py-1 rounded-lg bg-stone-800 hover:bg-red-900 text-xs cursor-pointer">
              Leave match
            </button>
          </div>
        </div>
      )}


      {/* Play Mode Menu: Hot Seat (this screen, the current game) or Online (not available yet) */}
      <div data-input-always>
        <PlayModeModal
          isOpen={isPlayModeOpen}
          onClose={() => setIsPlayModeOpen(false)}
          onHotSeat={() => {
            setIsPlayModeOpen(false);
            endlessDeckPickRef.current = false;
            setIsEndlessDeckSelect(false);
            if (!isOnline()) setLocalPlayer(null);
            setIsDeckSelectOpen(true);
          }}
          onOnline={() => {
            setIsPlayModeOpen(false);
            endlessDeckPickRef.current = false;
            setIsEndlessDeckSelect(false);
            setEndlessMode(false);
            setIsLobbyOpen(true);
          }}
          onEndless={() => {
            setIsPlayModeOpen(false);
            endlessDeckPickRef.current = true;
            setIsEndlessDeckSelect(true);
            setIsDeckSelectOpen(true);
          }}
        />
      </div>

      {/* Online lobby: host or join, then each player picks their deck */}
      <div data-input-always>
        <OnlineLobbyModal
          isOpen={isLobbyOpen}
          room={room}
          customDecks={lobbyDecks.customDecks}
          presetDecks={lobbyDecks.lockedPresetDecks}
          myDeckName={lobbyView.myDeckName}
          opponentDeckName={lobbyView.opponentDeckName}
          seedAgreed={lobbyView.seedAgreed}
          onHost={hostRoom}
          onJoin={joinRoom}
          onReady={handleLobbyReady}
          savedMatch={!room || room.status === 'closed' || room.status === 'error' ? savedMatchInfo : null}
          onRejoin={rejoinSavedMatch}
          onLeave={leaveRoom}
          onClose={() => setIsLobbyOpen(false)}
        />
      </div>

      {/* Deck Selection Modal (No descriptions) */}
      <div data-input-always>
        <DeckSelectModal
          isOpen={isDeckSelectOpen}
          onClose={() => setIsDeckSelectOpen(false)}
          onConfirmDecks={handleDecksSelected}
          allCards={playableCardList}
          customArtMap={customArtMap}
          singlePlayer={isEndlessDeckSelect}
        />
      </div>

      {/* Coin Flip Modal (Rule 4: Winner chooses to play first or second) */}
      <div data-input-always>
        <CoinFlipModal
          isOpen={isCoinFlipOpen}
          onComplete={(first) => {
            // (online: this screen's own choice goes to the other player; theirs arrived as coinRemote.order)
            if (onlineMatchRef.current && isOnline() && !coinRemote.order) roomRef.current?.send('coin_order', { first });
            handleCoinFlipComplete(first);
          }}
          random={matchRandom}
          canCall={!onlineMatchRef.current || localPlayer === 'player2'}
          canChoose={(w) => !onlineMatchRef.current || localPlayer === w}
          onCall={(side) => {
            if (onlineMatchRef.current) roomRef.current?.send('coin_call', { side });
          }}
          remoteCall={coinRemote.call}
          remoteOrder={coinRemote.order}
        />
      </div>

      {/* Victory / Draw Modal (Rule 8) */}
      <div data-input-always>
        <VictoryModal
          isOpen={isVictoryOpen}
          winner={winner}
          reason={victoryReason}
          title={endlessMode ? `Endless run over: wave ${endlessWave}` : undefined}
          onPlayAgain={() => {
            setIsVictoryOpen(false);
            endlessDeckPickRef.current = endlessMode;
            setIsEndlessDeckSelect(endlessMode);
            setIsDeckSelectOpen(true);
          }}
          onClose={() => setIsVictoryOpen(false)}
        />
      </div>

      {/* Turn Transition Animated Overlay */}
      <TurnTransitionOverlay
        isOpen={isTurnTransitioning}
        activePlayer={transitionPlayer}
        onComplete={handleTurnTransitionComplete}
      />

      {/* Cycle Cards Modal (Rule 5.2) */}
      <CycleModal
        isOpen={isCycleModalOpen}
        player={activePlayer}
        hand={activeHand}
        customArtMap={customArtMap}
        onConfirmCycle={handleConfirmCycle}
        onCancel={() => setIsCycleModalOpen(false)}
      />

      {/* Assist Ability Modal */}
      <AssistModal
        isOpen={isAssistModalOpen}
        onClose={() => setIsAssistModalOpen(false)}
        assistCards={activeAssistCards}
        onSelectAssist={handleSelectAssist}
        customArtMap={customArtMap}
      />
      {fieldNotesPending && (
        <FieldNotesModal
          unitName={fieldNotesPending.unitName}
          activePlayer={activePlayer}
          player1DeckCount={player1Deck.length}
          player2DeckCount={player2Deck.length}
          onSelectPlayer={handleFieldNotesSelectPlayer}
          onCancel={lockedAssist ? handleCancelAssist : undefined}
        />
      )}
      {scryPending && isMyDecision(scryDecider(scryPending)) && (
        <ScryModal
          card={scryPending.card}
          unitName={scryPending.unitName}
          customArtUrl={customArtMap[scryPending.card.id]}
          title={scryPending.sourceTitle || (scryPending.isFieldNotes ? 'Field Notes: Reveal Top Card' : 'Foresight: Scry 1')}
          subtitle={
            scryPending.isFieldNotes
              ? `${scryPending.unitName} reveals the top card of ${scryPending.player === activePlayer ? 'your' : "opponent's"} deck (${scryPending.player === 'player1' ? 'Player 1' : 'Player 2'})`
              : undefined
          }
          onChoose={handleScryChoice}
          onCancel={lockedAssist ? handleCancelAssist : undefined}
        />
      )}
      {researchPending && isMyDecision(researchPending.player) && (
        <ResearchModal
          cards={researchPending.cards}
          sourceTitle={researchPending.sourceTitle}
          unitName={researchPending.unitName}
          customArtMap={customArtMap}
          restOnTop={researchPending.restOnTop}
          onChoose={handleResearchChoice}
          onCancel={lockedAssist ? handleCancelAssist : undefined}
        />
      )}
      {deckArrangePending &&
        isMyDecision(deckArrangePending.player) &&
        (() => {
          const s = deckArrangePending;
          if (s.index < s.cards.length) {
            const card = s.cards[s.index];
            return (
              <ScryModal
                card={card}
                unitName={s.unitName}
                customArtUrl={customArtMap[card.id]}
                title={`${s.abilityName}: Card ${s.index + 1}/${s.cards.length}`}
                subtitle={`${s.unitName} reveals the top ${s.cards.length} cards of your deck. Put this one back on top or on the bottom.`}
                onChoose={handleDeckArrangeScry}
              />
            );
          }
          const remainingTops = s.tops.filter((i) => !s.orderedTops.includes(i));
          const orderingTops = remainingTops.length > 1;
          const toOrder = orderingTops ? remainingTops : s.bottoms.filter((i) => !s.orderedBottoms.includes(i));
          return (
            <ResearchModal
              cards={toOrder.map((i) => s.cards[i])}
              sourceTitle={`${s.abilityName}: Order`}
              unitName={s.unitName}
              customArtMap={customArtMap}
              promptText={
                orderingTops
                  ? 'Choose the card to put on the very top of your deck.'
                  : 'Choose the card to put on the very bottom of your deck.'
              }
              buttonLabel={orderingTops ? 'Put on Top' : 'Put on Bottom'}
              onChoose={handleDeckArrangeOrder}
            />
          );
        })()}
      {readySpellPrompt && isMyDecision(readySpellPrompt.decider) && (
        <TimedYesNoModal
          decider={readySpellPrompt.decider}
          title="Interrupt"
          question={`Have ${readySpellPrompt.reactorName} use ${readySpellPrompt.abilityName}?`}
          timeLimitMs={3000}
          onChoose={handleReadySpellAnswer}
        />
      )}
      {readySpellChoice && isMyDecision(activePlayer) && (
        <ChoiceModal
          title={readySpellChoice.ability.name}
          message={`Choose the ${readySpellChoice.cost}AP ability to ready. During your opponent's next turn, you may use it for free to interrupt each ability they use.`}
          options={[
            ...readySpellChoice.options.map((a, i) => ({ label: a.name, value: a.id, primary: i === 0 })),
            { label: 'Cancel', value: 'cancel' }
          ]}
          onChoose={handleReadySpellChoice}
        />
      )}
      {cardChoicePrompt && isMyDecision(cardChoicePrompt.player ?? activePlayer) && (
        cardChoicePrompt.board ? (
          <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[65] flex flex-col items-center gap-2 px-5 py-3 rounded-xl bg-stone-900/95 border-2 border-amber-400/90 shadow-[0_15px_40px_rgba(0,0,0,0.9)] max-w-lg text-center select-none animate-in fade-in">
            <div className="text-amber-300 font-mono font-bold text-sm uppercase tracking-wider">{cardChoicePrompt.title}</div>
            <p className="text-sm text-stone-200">
              {cardChoicePrompt.message} <span className="text-amber-200 font-semibold">Click a highlighted {cardChoicePrompt.board === 'unit' ? 'unit' : 'tile'} on the board.</span>
            </p>
            {cardChoicePrompt.options.some((o) => !o.hex) && (
              <div className="flex flex-wrap gap-2 justify-center">
                {cardChoicePrompt.options
                  .filter((o) => !o.hex)
                  .map((o) => (
                    <button
                      key={o.value}
                      onClick={() => answerCardChoice(o.value)}
                      className="py-1.5 px-4 rounded-lg font-bold text-xs uppercase tracking-wide bg-stone-700 hover:bg-stone-600 text-stone-100 cursor-pointer"
                    >
                      {o.label}
                    </button>
                  ))}
              </div>
            )}
          </div>
        ) : cardChoicePrompt.options.some((o) => o.card) ? (
          <CardChoiceModal
            title={cardChoicePrompt.title}
            message={cardChoicePrompt.message}
            options={cardChoicePrompt.options}
            customArtMap={customArtMap}
            onChoose={answerCardChoice}
          />
        ) : (
          <ChoiceModal
            title={cardChoicePrompt.title}
            message={cardChoicePrompt.message}
            options={cardChoicePrompt.options.map((o, i) => ({ ...o, primary: i === 0 }))}
            onChoose={answerCardChoice}
          />
        )
      )}
      {splitHitPrompt && (
        <ChoiceModal
          title={splitHitPrompt.abilityName}
          message={`The second hit may target a different unit. Hit ${splitHitPrompt.targetName} twice, or choose another unit for the second hit?`}
          options={[
            { label: `Both on ${splitHitPrompt.targetName}`, value: 'same' },
            { label: 'Choose a different unit', value: 'split', primary: true }
          ]}
          onChoose={handleSplitHitChoice}
        />
      )}
      {popupOrderChoice && isMyDecision(popupOrderChoice.decider) && (
        <ChoiceModal
          title={`${popupOrderChoice.decider === 'player1' ? 'Player 1' : 'Player 2'}: Choose the Order`}
          message="These trigger at the same time. Choose which one resolves first; the rest follow after it."
          options={popupOrderChoice.options.map((p, i) => ({
            label: p.label,
            value: String(p.key),
            primary: i === 0
          }))}
          onChoose={handlePopupOrderChoice}
        />
      )}
      {attackKnockbackPrompt && (
        <ChoiceModal
          title={attackKnockbackPrompt.abilityName}
          message={attackKnockbackPrompt.message}
          options={attackKnockbackPrompt.options.map((o, i) => ({
            label: o.label,
            value: String(o.tiles),
            primary: i === attackKnockbackPrompt.options.length - 1
          }))}
          onChoose={handleAttackKnockbackChoice}
        />
      )}
      {knockbackChoicePending && isMyDecision(knockbackChoicePending.defender) && (
        <KnockbackChoiceModal
          defender={knockbackChoicePending.defender}
          unitName={knockbackChoicePending.unitName}
          passive={knockbackChoicePending.passive}
          attackerName={knockbackChoicePending.attackerName}
          abilityName={knockbackChoicePending.abilityName}
          tiles={knockbackChoicePending.tiles}
          onChoose={handleKnockbackChoice}
        />
      )}
      {pendingFreeMove && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-3 px-4 py-2 rounded-xl bg-stone-900/95 border-2 border-emerald-400/90 shadow-xl text-xs sm:text-sm text-stone-200 font-sans">
          <span>
            <span className="font-bold text-emerald-300">{pendingFreeMove.sourceName}</span>:{' '}
            {pendingFreeMove.mustMove ? 'move 1 tile for free first.' : 'you may move 1 tile for free.'}
          </span>
          {!pendingFreeMove.mustMove && (
            <button
              onClick={() => {
                setPendingFreeMove(null);
                setIsMovingMode(false);
                showNotification(`${pendingFreeMove.sourceName}: skipped the free move.`);
                if (activeTurnUnit && activeTurnUnit.currentAp <= 0 && !abilityAfterFreeMoveRef.current) switchTurn(false);
              }}
              className="px-3 py-1 rounded-lg font-bold text-xs uppercase tracking-wide bg-stone-700 hover:bg-stone-600 text-stone-100 cursor-pointer transition-colors"
            >
              Skip
            </button>
          )}
        </div>
      )}
      {abilityReinforcePending && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-3 px-4 py-2 rounded-xl bg-stone-900/95 border-2 border-amber-400/90 shadow-xl text-xs sm:text-sm text-stone-200 font-sans">
          <span>
            <span className="font-bold text-amber-300">{abilityReinforcePending.sourceTitle}</span>: Reinforce{' '}
            <span className="font-semibold text-emerald-300">{abilityReinforcePending.card.name}</span> now?
          </span>
          <button
            onClick={() => {
              showNotification(`${abilityReinforcePending.sourceTitle}: Skipped reinforcing ${abilityReinforcePending.card.name}; it stays in your hand.`, {
                privateTo: activePlayer,
                publicText: `${abilityReinforcePending.sourceTitle}: skipped reinforcing; the card stays in hand.`
              });
              finishAbilityReinforce([]);
            }}
            className="px-3 py-1 rounded-lg font-bold text-xs uppercase tracking-wide bg-stone-700 hover:bg-stone-600 text-stone-100 cursor-pointer transition-colors"
          >
            Skip
          </button>
        </div>
      )}
      {lootPending && isMyDecision(lootPending.player) && (
        <LootModal
          isOpen={true}
          player={lootPending.player}
          hand={mirroredLootHand ?? (lootPending.player === 'player1' ? player1Hand : player2Hand)}
          count={lootPending.count}
          sourceTitle={lootPending.sourceTitle}
          unitName={lootPending.unitName}
          drawnCards={lootPending.drawnCards}
          customArtMap={customArtMap}
          onConfirmLoot={handleConfirmLoot}
        />
      )}
      {/* Faceless King Perfect Synthesis Passive Choice Modal */}
      {facelessKingPendingChoice && (
        <FacelessKingPassiveChoiceModal
          isOpen={true}
          unitName={facelessKingPendingChoice.unitName}
          promotedCards={facelessKingPendingChoice.promotedCards}
          customArtMap={customArtMap}
          onConfirm={(chosenPassive) => {
            const { unitHex, nextAction } = facelessKingPendingChoice;
            if (chosenPassive) {
              setUnitsOnBoard((prev) => {
                const target = prev[unitHex];
                if (!target) return prev;
                return {
                  ...prev,
                  [unitHex]: {
                    ...target,
                    chosenPassive
                  }
                };
              });
              showNotification(`Faceless King permanently acquired "${chosenPassive.name}" via Perfect Synthesis!`);
            } else {
              showNotification('Faceless King did not acquire a passive.');
            }
            setFacelessKingPendingChoice(null);
            nextAction();
          }}
        />
      )}

      {/* ================= TAB 1: CARD GALLERY ================= */}
      {activeTab === 'gallery' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Standee preview for the hovered card, where the card preview sits in a match (top right) */}
          {previewStandee && (
            <div className="fixed top-24 right-6 z-40 pointer-events-none flex flex-col items-center">
              <StandeePreview card={previewStandee.card} customArtUrl={customArtMap[previewStandee.card.id]} showPedestal={false} />
              {/* The card's flavour text (gallery only; written in src/data/flavourText.ts) */}
              {/* (one width and type size for every card: a longer passage just makes the box taller, downward) */}
              {SHOW_FLAVOUR_TEXT && (
                <p className="mt-2 w-[300px] px-3 py-2 rounded-xl bg-stone-950/85 border border-stone-800 text-center font-serif italic text-sm leading-snug text-stone-300 whitespace-pre-line shadow-xl">
                  {FLAVOUR_TEXT[previewStandee.card.id] || (
                    <span className="text-stone-500">Flavour text for {previewStandee.card.name} goes here.</span>
                  )}
                </p>
              )}
            </div>
          )}
          {/* The title, search and filter bar: fixed right under the page bar (the cards scroll below it). A small tab
              in the middle of its bottom edge hides it; while hidden, the tab hangs under the page bar to bring it back. */}
          <div className="relative shrink-0 z-30">
            {isGalleryBarOpen && (
              <div className="bg-stone-950/95 border-b border-stone-800">
                <div className="max-w-7xl mx-auto w-full px-6 py-3 flex items-center justify-between gap-4 flex-wrap">
                  <div>
                    <h2 className="text-2xl font-bold font-serif text-stone-100">Showing {filteredCards.length} Cards</h2>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="relative w-64">
                      <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-2.5" />
                      <input
                        type="text"
                        placeholder="Filter cards..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-8 pr-3 py-1.5 bg-stone-900 border border-stone-700 rounded text-xs text-stone-200 placeholder:text-stone-500 focus:outline-hidden focus:border-sky-400"
                      />
                    </div>

                    <div className="flex items-center gap-1 bg-stone-900 p-1 rounded border border-stone-800 text-xs">
                      {['all', 'basic', 'promote', 'tribute', 'fusion'].map((cat) => (
                        <button
                          key={cat}
                          onClick={() => setCategoryFilter(cat as typeof categoryFilter)}
                          className={`px-2.5 py-1 rounded capitalize transition-colors cursor-pointer ${
                            categoryFilter === cat ? 'bg-red-800 text-red-50 font-bold' : 'text-stone-400 hover:text-stone-200'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
            <button
              onClick={() => setIsGalleryBarOpen((open) => !open)}
              title={isGalleryBarOpen ? 'Hide the search and filter bar' : 'Show the search and filter bar'}
              className="absolute top-full left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-b-md bg-stone-950/95 border border-t-0 border-stone-800 text-stone-400 hover:text-stone-100 transition-colors cursor-pointer"
            >
              {isGalleryBarOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>
          <div className="flex-1 p-6 overflow-y-auto max-w-7xl mx-auto w-full hide-scrollbar">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {filteredCards.map((card) => (
                <div
                  key={`gallery-card-${card.id}`}
                  onMouseEnter={() => setPreviewStandee({ card })}
                  onMouseLeave={() => setPreviewStandee(null)}
                  className="relative rounded-xl overflow-hidden shadow-xl border border-stone-800 bg-stone-950 select-none"
                >
                  <CardThumbnail card={card} customArtUrl={customArtMap[card.id]} />
                </div>
              ))}
            </div>
{/* ================= STANDARD BOTTOM NOTICE ================= */}
        {/* (the notice's text is in src/data/copyrightNotice.ts, shared with the deck editor) */}
        <footer className="w-full mt-10 rounded-2xl border border-stone-800/80 bg-stone-900/90 py-3 px-6 text-center text-stone-400 leading-relaxed">
          <div className="max-w-4xl mx-auto">
            <p className="font-serif text-stone-400" style={{ fontSize: '8pt', lineHeight: '1.45' }}>
              {COPYRIGHT_NOTICE}
            </p>
          </div>
        </footer>
          </div>
        </div>
      )}

      {/* ================= TAB 2: DECKBUILDER ================= */}
      {activeTab === 'deckbuilder' && (
        <Deckbuilder
          cards={playableCardList}
        />
      )}

      {/* ================= TAB 4: PLAY TAB (Hotseat Turn System & Standees at Top Layer) ================= */}
      {activeTab === 'play' && (
        <div
          onWheel={(e) => {
            e.stopPropagation();
            markCameraChange();
            setBoardZoom((prev) => Math.min(200, Math.max(20, Math.round(prev - e.deltaY * 0.05))));
          }}
          className="flex-1 min-h-0 w-full relative overflow-hidden flex flex-col justify-between select-none"
        >
          {/* Battlefield Background */}
          {bgImageSrc ? (
            <div
              className="absolute inset-0 bg-cover bg-center pointer-events-none transition-opacity duration-300"
              style={{ backgroundImage: `url(${bgImageSrc})` }}
            />
          ) : (
            <div className="absolute inset-0 bg-stone-950 pointer-events-none" />
          )}

          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(50,40,30,0.25)_0%,transparent_80%)] pointer-events-none" />

          {/* Left Flank: both players in one box, split down the middle in their colours (Player 1 blue, Player 2
              red, as their pedestals): how many cards are in each deck and hand, and each graveyard to click and
              look through */}
          {/* (floats over the battlefield's top left corner, right under the top bar, so the board is centred on the
              screen whatever its width). Online, whose turn it is shows above it, the same width. */}
          <div className="absolute left-6 top-3 z-30 w-80 flex flex-col gap-2 pointer-events-none">
            {/* Online: whose input the game is waiting on (clicks are blocked meanwhile on the other screen). Not in
                Endless, where the banner below gives the wave throughout. */}
            {isWaitingForOpponent && !endlessMode && (
              <div className="w-full text-center px-4 py-3 rounded-xl bg-stone-900/95 border-2 border-red-800/80 text-red-100 text-2xl font-title shadow-xl slow-pulse" style={pulseInStep()}>
                Waiting for opponent…
              </div>
            )}
            {/* Endless (single player): the banner gives the wave instead, for the whole match */}
            {endlessMode && (gamePhase === 'setup' || gamePhase === 'playing') && !winner ? (
              <div className="w-full text-center px-4 py-3 rounded-xl bg-stone-900/95 border-2 border-amber-500/80 text-amber-200 text-xl font-title shadow-xl slow-pulse" style={pulseInStep()}>
                {endlessWave === 0 ? 'Wave 1 arrives when the game starts' : `Wave ${endlessWave} · Threat Level ${waveBudget(endlessWave)}`}
              </div>
            ) : (
              localPlayer !== null &&
              !isWaitingForOpponent &&
              (gamePhase === 'setup' || gamePhase === 'playing') &&
              !winner &&
              !isTurnTransitioning && (
                <div className="w-full text-center px-4 py-3 rounded-xl bg-stone-900/95 border-2 border-emerald-600/80 text-emerald-200 text-2xl font-title shadow-xl slow-pulse" style={pulseInStep()}>
                  Your turn!
                </div>
              )
            )}
            <div className="w-full pointer-events-auto flex rounded-xl overflow-hidden border border-stone-700 shadow-xl backdrop-blur-md bg-stone-950/95">
              {(['player1', 'player2'] as PlayerId[]).map((p) => {
                const isP1 = p === 'player1';
                const name = endlessMode && p === ENDLESS_CPU ? 'Computer' : isP1 ? 'Player 1' : 'Player 2';
                const grave = isP1 ? player1Graveyard : player2Graveyard;
                return (
                  <div
                    key={p}
                    className={`flex-1 flex flex-col items-center gap-1.5 px-3 py-2 ${
                      isP1 ? 'bg-sky-600/20 border-r border-stone-700' : 'bg-red-600/20'
                    }`}
                  >
                    <span className={`text-lg font-title leading-none ${isP1 ? 'text-sky-300' : 'text-red-300'}`}>{name}</span>
                    <div className="text-[11px] font-mono text-stone-300 leading-tight self-stretch">
                      <div>Deck: {(isP1 ? player1Deck : player2Deck).length}</div>
                      <div>Hand: {(isP1 ? player1Hand : player2Hand).length}</div>
                      <div>Graveyard: {grave.length}</div>
                    </div>
                    <GraveyardZone
                      title={`${name} Graveyard`}
                      owner={p === shownHandPlayer ? 'player' : 'opponent'}
                      cards={grave}
                      customArtMap={customArtMap}
                      onHoverCard={setHoveredCard}
                      hideLabel
                      // (big enough that the top card can be made out, short of filling its half)
                      slotWidthClass="w-24"
                    />
                  </div>
                );
              })}
            </div>
                <div className="w-full pointer-events-auto">
                  {/* The match log, under the players' box and as wide */}
                  <GameLogPanel
                    entries={gameLog}
                    // (only online, where there's a second game to be out of step with; offline the handoff is the game
                    // checking its own saved state each turn, reported in the console)
                    handoffStatus={isOnline() ? handoffStatus : null}
                    viewer={isOnline() ? localPlayer : null}
                    open={isLogOpen}
                    onToggle={() => setIsLogOpen((o) => !o)}
                    inline
                  />
                </div>
          </div>

          {/* Top Header inside Arena */}
          {/* Notices and Leave Match over the top of the battlefield: only the button takes clicks, so the hexes under
              this row stay clickable */}
          <div className="z-20 relative flex items-center justify-between p-6 pb-2 pointer-events-none">
            {/* Feedback Message */}
            <div className="flex items-center gap-3">
              {feedbackMessage && (
                <div className="px-5 py-2 bg-stone-900/95 border border-amber-400/90 text-amber-200 text-sm font-mono font-bold rounded-xl shadow-2xl backdrop-blur-md flex items-center gap-2.5 animate-in fade-in slide-in-from-top-2 pointer-events-none">
                  <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
                  <span>{feedbackMessage}</span>
                </div>
              )}
            </div>

            {/* Leave Match and Concede, together on the right (clear of the turn banner in the middle) */}
            <div className="flex items-center">
            <button
              data-input-always
              onClick={() => {
                // (online: leaving the match leaves the room too, and the other player is told; a new match is a new room)
                if (sessionRef.current || isOnline()) {
                  stopReconnecting(true);
                  return;
                }
                setActiveTab('gallery');
              }}
              className="pointer-events-auto flex items-center gap-2 px-4.5 py-2 bg-stone-900/80 hover:bg-stone-900 text-stone-400 hover:text-rose-400 border border-stone-800 hover:border-rose-900/80 rounded-xl text-sm font-mono transition-all shadow-md cursor-pointer"
              title="Leave active match and unlock tabs"
            >
              <Lock className="w-4 h-4 text-amber-500" />
              <span>Leave Match</span>
            </button>
            {/* (singleplayer has nobody to concede to: Leave Match is the one way out) */}
            {(gamePhase === 'setup' || gamePhase === 'playing') && !winner && !endlessMode && (
              <button
                data-input-always
                onClick={askConcede}
                className="pointer-events-auto ml-2 flex items-center gap-2 px-4 py-2 bg-stone-900/80 hover:bg-stone-900 text-stone-400 hover:text-amber-300 border border-stone-800 hover:border-amber-900/80 rounded-xl text-sm font-mono transition-all shadow-md cursor-pointer"
                title="Give up the match: your opponent wins"
              >
                <span>Concede</span>
              </button>
            )}
            </div>
          </div>

          {/* Battlefield and Hand UI Area */}
          <div 
            className="flex-1 min-h-0 w-full relative pointer-events-auto overflow-visible"
          >
            {/* Battlefield Arena Main Viewport with Flanking Graveyards AND Visual Deck Piles */}
           <div className="w-full h-full flex items-start justify-between px-6 pt-2 z-10 relative">
              {/* Center: 8x6 Hexagonal Grid Arena, centred in the battlefield's full width (the panels on either side
                  float over its corners), seen from straight in front of its middle */}
              <div 
                className="flex-1 flex flex-col items-center justify-start overflow-visible relative"
                style={{
                  perspective: '1400px',
                  perspectiveOrigin: '50% 30%'
                }}
              >
                {/* Floating Multi-Stage Targeting Banner Above Arena */}
                {multiStageState && multiStageTargetInfo && (
                  <div className="absolute top-2 left-1/2 -translate-x-1/2 z-40 bg-amber-950/95 border-2 border-amber-400 text-amber-200 px-4 py-2.5 rounded-xl shadow-2xl backdrop-blur-md flex items-center gap-3 max-w-xl select-none animate-in fade-in slide-in-from-top-2">
                    <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />
                    <div className="flex flex-col text-xs min-w-0">
                      <span className="font-mono font-bold text-amber-300 truncate">
                        {multiStageState.ability.name}{' '}
                        {getMultiTargetSpec(multiStageState.ability)
                          ? `(${multiStageState.targets.length} selected)`
                          : `(Stage ${multiStageState.stage})`}
                      </span>
                      <span className="text-[11px] text-amber-100 font-sans leading-tight">
                        {multiStageTargetInfo.promptMessage}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 ml-auto shrink-0">
                      {multiStageTargetInfo.isOptional && (
                        <button
                          onClick={handleFinishMultiStage}
                          className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs uppercase cursor-pointer shadow-xs transition-colors"
                        >
                          {multiStageTargetInfo.finishButtonLabel || 'Finish'}
                        </button>
                      )}
                      <button
                        onClick={handleCancelMultiStage}
                        className="px-2 py-1 rounded bg-stone-800 hover:bg-stone-700 text-stone-300 font-bold text-xs uppercase cursor-pointer border border-stone-600 transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Floating Move-Through (Rabble Rouse) Banner Above Arena */}
                {pendingRabbleMove && (
                  <div className="absolute top-2 left-1/2 -translate-x-1/2 z-40 bg-emerald-950/95 border-2 border-emerald-400 text-emerald-100 px-4 py-2.5 rounded-xl shadow-2xl backdrop-blur-md flex items-center gap-3 max-w-xl select-none animate-in fade-in slide-in-from-top-2">
                    <span className="text-xl shrink-0">🏃</span>
                    <div className="flex flex-col text-xs min-w-0">
                      <span className="font-mono font-bold text-emerald-300 truncate">{pendingRabbleMove.passiveName}</span>
                      <span className="text-[11px] font-sans leading-tight">
                        {pendingRabbleMove.mustMove
                          ? `Passing through ${pendingRabbleMove.throughHex}: click a highlighted empty tile to land on.`
                          : `Move 1 more tile in any direction (click a highlighted tile)? ${rabbleSecondsLeft}s`}
                      </span>
                    </div>
                    {!pendingRabbleMove.mustMove && (
                      <button
                        onClick={() => handleDeclineRabbleMove('skip')}
                        className="ml-auto px-2 py-1 rounded bg-stone-800 hover:bg-stone-700 text-stone-300 font-bold text-xs uppercase cursor-pointer border border-stone-600 transition-colors shrink-0"
                      >
                        Skip
                      </button>
                    )}
                  </div>
                )}

                {/* Floating Momentum Charge Banner Above Arena */}
                {pendingMomentumCharge && (
                  <div className="absolute top-2 left-1/2 -translate-x-1/2 z-40 bg-amber-950/95 border-2 border-amber-400 text-amber-200 px-4 py-2.5 rounded-xl shadow-2xl backdrop-blur-md flex items-center gap-3 max-w-xl select-none animate-in fade-in slide-in-from-top-2">
                    <span className="text-xl shrink-0">⚡</span>
                    <div className="flex flex-col text-xs min-w-0">
                      <span className="font-mono font-bold text-amber-300 truncate">
                        Momentum Charge ({pendingMomentumCharge.unit.card.name})
                      </span>
                      <span className="text-[11px] text-amber-100 font-sans leading-tight">
                        You may move an additional tile in the same direction to <span className="font-black text-amber-300">{pendingMomentumCharge.nextHex}</span> for free!
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 ml-auto shrink-0">
                      <button
                        onClick={() => handleExecuteMomentumCharge()}
                        className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs uppercase cursor-pointer shadow-xs transition-colors"
                      >
                        Charge ({pendingMomentumCharge.nextHex})
                      </button>
                      <button
                        onClick={handleDeclineMomentumCharge}
                        className="px-2 py-1 rounded bg-stone-800 hover:bg-stone-700 text-stone-300 font-bold text-xs uppercase cursor-pointer border border-stone-600 transition-colors"
                      >
                        Stay Here
                      </button>
                    </div>
                  </div>
                )}

                {/* Camera pan: the whole battlefield shifts opposite to the camera (no transition, so holding a d-pad
                    arrow moves it smoothly) */}
                {/* (both layers ignore the mouse: the board tilts away, so its far rows sit behind these layers' flat
                    planes, and the layers would otherwise catch every hover and click meant for units and tiles there.
                    The board turns the mouse back on for its own content.) */}
                <div
                  className="w-full pointer-events-none"
                  style={{ transformStyle: 'preserve-3d', transform: `translate(${-cameraPan.x}px, ${-cameraPan.y}px)` }}
                >
                <div
                  className="w-full flex items-start justify-start transition-transform duration-700 ease-in-out -mt-16 pointer-events-none"
                  style={{
                    transformStyle: 'preserve-3d',
                    transform: `rotateX(${boardPitch}deg) rotateZ(${shownYaw}deg) scale(${((boardZoom / 100)* 0.6).toFixed(2)})`
                  }}
                >
                  <HexGridArena
                    hexColors={hexColors}
                    selectedHex={selectedHex}
                    onHexClick={handleHexClick}
                    unitsOnBoard={unitsOnBoard}
                    activeTurnUnitHex={abilityReinforcePending ? null : activeTurnUnitHex}
                    validMoveHexes={validMoveHexes}
                    validAttackHexes={
                      cardChoicePrompt?.board === 'unit'
                        ? boardChoiceHexes('unit')
                        : providerChain?.targetInstanceId && activeAbility?.inProviderChain
                        ? validAttackHexes.filter((h) => unitsOnBoard[h]?.instanceId === providerChain.targetInstanceId)
                        : validAttackHexes
                    }
                    pendingTargetHexes={
                      multiStageState ? multiStageState.targets : []
                    }
                    abilityRangeHexes={activeAbility ? abilityRangeHexes : previewRangeHexes}
                    isStraightLineAbility={isStraightLineAbility(activeAbility) || getStraightLeapDistance(activeAbility) !== null}
                    customArtMap={customArtMap}
                    selectedHandCard={selectedHandIndex !== null ? activeHand[selectedHandIndex] : null}
                    activePlayer={activePlayer}
                    validPromoteHexes={validPromoteHexes}
                    validFusionHexes={validFusionHexes}
                    fusionSelectedHexes={fusionSelectedHexes}
                    validTributeHexes={validTributeHexes}
                    tributeSacrificeHexes={tributeSacrificeHexes}
                    boardPitch={boardPitch}
                    boardYaw={shownYaw}
                    gamePhase={gamePhase}
                    isMovingMode={isMovingMode}
                    onHoverUnitCard={(card, owner, onlyAbilityId) => {
                      setHoveredStandeeCard(card);
                      setHoveredBoardUnit(card && owner ? { card, owner, onlyAbilityId } : null);
                      // (into focus while no unit is taking the turn, and it stays there)
                      if (card && !activeTurnUnit) setFocusCard({ card, owner, onlyAbilityId });
                    }}
                    momentumChargeHex={pendingMomentumCharge?.nextHex || pendingRabbleMove?.throughHex}
                    assistDeployHexes={cardChoicePrompt?.board === 'tile' ? boardChoiceHexes('tile') : assistDeployHexes}
                    scorchedTiles={scorchedTiles}
                    sealedReinforceHexes={Array.from(sealedReinforceHexes)}
                    airborneTiles={Object.fromEntries(
                      Object.entries(airborneUnits).map(([h, a]) => [h, { unit: a.unit, abilityId: a.abilityId }])
                    )}
                  />
                </div>
                </div>
              </div>

              {/* The battlefield's top right, under Leave Match: one big card. It's the card in focus: the hand card last
                  hovered, a unit hovered on the board while no unit is taking the turn, or the unit taking the turn, its
                  printed abilities its buttons and everything else it can do underneath. Once that unit has acted, the
                  focus stays on it. The match log is under it. */}
              {(gamePhase === 'setup' || gamePhase === 'playing') && (
                <div
                  className="absolute right-6 -top-1 pt-3 z-40 w-[340px] flex flex-col gap-1.5 pointer-events-auto overflow-y-auto hide-scrollbar rounded-xl"
                  // (it ends just above the action menu: scroll it to see what doesn't fit; scrolling it doesn't zoom. It
                  // starts 12px higher than the card, padded down by as much, so the card's tag over its top edge, e.g.
                  // "Enemy", has room inside the scrolling and isn't cut off: the card is where it always was)
                  style={{ bottom: actionMenuHeight > 0 ? actionMenuHeight + 10 + 8 : 10 }}
                  onWheel={(e) => e.stopPropagation()}
                >
                  {focusPeek && (
                    <FocusCardPanel
                      card={focusPeek.card}
                      customArtUrl={customArtMap[focusPeek.card.id]}
                      onlyAbilityId={focusPeek.onlyAbilityId}
                      turnUnit={null}
                      activeAbility={null}
                      onAbilityClick={() => {}}
                      onHoverAbility={() => {}}
                      locked
                      tag={
                        focusPeek.owner !== (localPlayer ?? activePlayer)
                          ? { text: 'Enemy', className: 'bg-red-700 text-red-50' }
                          : null
                      }
                    />
                  )}
                  {shownFocus && !focusPeek && (
                    <FocusCardPanel
                      actions={focusIsTurnUnit && gamePhase === 'playing' ? focusActions : []}
                      subActions={gamePhase === 'playing' ? focusSubActions : null}
                      card={shownFocus.card}
                      customArtUrl={customArtMap[shownFocus.card.id]}
                      onlyAbilityId={focusIsTurnUnit ? undefined : shownFocus.onlyAbilityId}
                      turnUnit={focusIsTurnUnit ? activeTurnUnit : null}
                      activeAbility={activeAbility}
                      onAbilityClick={handleCardAbilityClick}
                      onHoverAbility={setHoveredActionAbility}
                      pulsingKeys={pulsingActionKeys}
                      locked={Boolean(lockedAssist)}
                      tag={
                        shownFocus.owner && shownFocus.owner !== (localPlayer ?? activePlayer)
                          ? { text: 'Enemy', className: 'bg-red-700 text-red-50' }
                          : null
                      }
                    />
                  )}
                </div>
              )}
            </div>

            {/* Bottom: Active Player's Hand dock bar with action menu on right; cards spill over the top */}
            <div className="absolute bottom-0 left-0 right-0 z-30 px-6 flex flex-col items-start justify-end pointer-events-none pb-2 overflow-visible">
              {/* Pregame Reinforcement Phase Controls directly above the hand */}
              {gamePhase === 'setup' && (
                <div ref={actionMenuRef} className="absolute right-6 bottom-2.5 z-40 w-[340px] flex flex-col items-stretch gap-1.5 pointer-events-auto">
                  <div className="relative flex flex-col" style={{ minHeight: cameraHeight }}>
                  {renderCameraFlyout()}

                  <div className="w-full flex-1 bg-stone-900/95 border border-stone-700/80 rounded-xl shadow-xl p-3 backdrop-blur-md flex flex-col gap-2 select-none animate-in fade-in">
                    <div className="flex items-center justify-between gap-1">
                      <div
                        className={`self-start px-3 py-1 rounded-full text-[11px] font-mono font-black uppercase tracking-wider border shadow-md ${
                          activePlayer === 'player1'
                            ? 'bg-sky-950 border-sky-400 text-sky-200'
                            : 'bg-rose-950 border-rose-500 text-rose-200'
                        }`}
                      >
                        {activePlayer === 'player1' ? "Player 1's Setup Turn" : "Player 2's Setup Turn"}
                      </div>
                      {/* Indicator throughout reinforcement phase */}
                      <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-500/50 text-emerald-300 text-[10px] font-mono font-bold shadow-xs">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
                        <span className="font-title text-xs tracking-wider">Reinforce Phase</span>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-stone-400 leading-snug">
                      Reinforce 1 unit to {activePlayer === 'player1' ? 'Row 1' : 'Row 6'}, Cycle, or Start Game
                    </span>
                    <button
                      onClick={() => setIsCycleModalOpen(true)}
                      disabled={activePlayer === 'player1' ? p1HasCycled : p2HasCycled}
                      className={`w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-bold border transition-all cursor-pointer ${
                        !(activePlayer === 'player1' ? p1HasCycled : p2HasCycled)
                          ? 'bg-stone-800 hover:bg-sky-950 text-sky-300 border-sky-600/60 hover:border-sky-400 shadow-sm'
                          : 'opacity-40 cursor-not-allowed bg-stone-900 border-stone-800 text-stone-500'
                      }`}
                      title="Put chosen cards on bottom of deck, draw that many (Rule 5.2, once per game)"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Cycle Cards {(activePlayer === 'player1' ? p1HasCycled : p2HasCycled) ? '(Used)' : ''}</span>
                    </button>
                    <button
                      onClick={handleSetupStartClick}
                      className={`w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg font-serif font-black text-xs uppercase tracking-wider transition-all cursor-pointer shadow-md ${
                        setupConsecutiveStarts === 1
                          ? 'bg-emerald-500 hover:bg-emerald-400 text-stone-950 ring-2 ring-emerald-300 animate-pulse'
                          : 'bg-amber-500 hover:bg-amber-400 text-stone-950 ring-1 ring-amber-300'
                      }`}
                      title={
                        setupConsecutiveStarts === 1
                          ? "Agree to start! (Both players chose Start in a row -> Game Begins!)"
                          : "Choose to Start the game"
                      }
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{setupConsecutiveStarts === 1 ? "Agree to Start" : "Start Game"}</span>
                    </button>
                  </div>
                  </div>
                </div>
              )}


              {/* The player's turn panel: the battlefield's bottom right (the big card's column ends above it), the camera
                  controls out of its left side, as tall. Only what the player does (Pass, Finish/Cancel, Cancel Assist) and
                  a little information: everything the unit does is on the big card (see FocusCardPanel). */}
              {gamePhase === 'playing' && (
                <div ref={actionMenuRef} className="absolute right-6 bottom-2.5 z-40 w-[340px] pointer-events-auto">
                  <div className="relative flex flex-col" style={{ minHeight: cameraHeight }}>
                  <PlayerTurnPanel
                    widthClass="w-full flex-1"
                    activePlayer={activePlayer}
                    activeTurnUnit={activeTurnUnit}
                    onPassTurn={() => switchTurn(true)}
                    passCount={consecutivePasses}
                    isAssistLocked={!!lockedAssist}
                    pendingAssistDeployment={pendingAssistDeployment}
                    lockedAssistCard={lockedAssist?.card}
                    onCancelAssist={handleCancelAssist}
                    multiStageState={multiStageState}
                    multiStageTargetInfo={multiStageTargetInfo}
                    onFinishMultiStage={handleFinishMultiStage}
                    onCancelMultiStage={handleCancelMultiStage}
                    onHoverCard={setHoveredCard}
                    unitsOnBoard={unitsOnBoard}
                    onShowTurnUnit={activeTurnUnit && !focusIsTurnUnit ? () => setFocusCard(null) : null}
                  />
                  {renderCameraFlyout()}
                  </div>
                </div>
              )}

              {/* Overlapping interactive cards scaled larger and spilling over the top of the dock container */}
              <div className="flex items-end justify-start -space-x-8 sm:-space-x-10 md:-space-x-12 lg:-space-x-14 max-w-[calc(100%-19.5rem)] w-full pl-1 sm:pl-2 overflow-visible pb-1 relative z-20 pointer-events-none">
                {/* (the gentle swell of the hand cards playable in the setup phase) */}
                <style>{SLOW_PULSE_SOFT_CSS}</style>
                {shownHand.map((card, idx) => {
                  // (online, while waiting, this is this screen's own hand: clicks on it are blocked until its turn)
                  const isSelectedForDeploy = selectedHandIndex === idx && shownHandPlayer === activePlayer;
                  // (setup phase: playable now, so it swells gently; not once picked up)
                  const isSetupPlayable = setupPlayableHandIndexes.has(idx) && !isSelectedForDeploy;

                  return (
                    <div
                      key={`hand-card-${card.id}-${idx}`}
                      onMouseEnter={() => {
                        // (it stays in focus until something else is; not once the turn's unit has acted)
                        if (!turnUnitHasActed) setFocusCard({ card, owner: shownHandPlayer });
                      }}
                      onClick={() => {
                        if (lockedAssist || pendingAssistDeployment) {
                          showNotification("Locked in to Assist deployment/action: Select target/placement or click Cancel Assist.");
                          return;
                        }
                        if (abilityReinforcePending) {
                          showNotification(`${abilityReinforcePending.sourceTitle}: Reinforce ${abilityReinforcePending.card.name} or click Skip first.`);
                          return;
                        }
                        if (activeTurnUnitHex) {
                          if (turnUnitHasActed) {
                            showNotification(`${activeTurnUnit?.card.name || 'Your unit'} has already acted this turn: finish the turn with it, or pass.`);
                            return;
                          }
                          // (nothing done with that unit yet: switch to placing this card instead, as one switches units)
                          setIsMovingMode(false);
                          setMultiStageState(null);
                          setSelectedHex(null);
                        }
                        const isP1 = activePlayer === 'player1';
                        const isBasic = card.basic !== false && (card.basic || card.reinforce?.mode === 'basic' || !card.reinforce);
                        // (clicking a card only selects it, or unselects it when it's already selected: it is placed
                        // only by then clicking a tile, so nothing happens that wasn't clicked for)
                        const isSelecting = selectedHandIndex !== idx;
                        setSelectedHandIndex((prev) => (prev === idx ? null : idx));
                        setActiveTurnUnitHex(null);
                        setDraggedUnitHex(null);
                        setActiveAbility(null);
                        setTributeSacrificeHexes([]);
                        setFusionSelectedHexes([]);

                        // Selecting a tribute unit from hand prompts to sacrifice required basic units (3 for Simian Sovereign, 2 for others)
                        if (isSelecting && card.reinforce?.mode === 'tribute') {
                          const reqCount = card.reinforce?.count || 2;
                          const friendlyBasicCount = Object.entries(unitsOnBoard).filter(([hexId, u]) => {
                            if (u.owner !== activePlayer || u.card.isWall) return false;
                            const isB = isBasicMaterialUnit(u);
                            if (!isB) return false;
                            const rowNum = parseInt(hexId.slice(1), 10);
                            return isP1 ? (rowNum >= 1 && rowNum <= 3) : (rowNum >= 4 && rowNum <= 6);
                          }).length;

                          if (friendlyBasicCount < reqCount) {
                            showNotification(
                              `Cannot reinforce ${card.name}: You must control at least ${reqCount} friendly Basic units on your side of the board (${isP1 ? 'Rows 1-3' : 'Rows 4-6'}) to sacrifice to your Graveyard.`
                            );
                          } else {
                            showNotification(
                              `Prompt: Select ${reqCount} basic units from your side of the board (${isP1 ? 'Rows 1-3' : 'Rows 4-6'}) to sacrifice to your Graveyard to reinforce ${card.name}.`
                            );
                          }
                        }

                        // Selecting a fusion unit from hand prompts to select its fusion materials
                        if (isSelecting && card.reinforce?.mode === 'fusion') {
                          const fCheck = checkFusionMaterials(card, unitsOnBoard, activePlayer);
                          const requiredFusionCount = card.reinforce?.count || (Array.isArray(card.reinforce?.requirement) ? card.reinforce.requirement.length : 2);
                          if (!fCheck.canFuse) {
                            showNotification(
                              fCheck.reason || `Cannot fuse ${card.name}: You must control (${fCheck.requiredMaterials.join(' + ')}) in play on your side.`
                            );
                          } else {
                            showNotification(
                              `Click each of the ${requiredFusionCount} units to fuse into ${card.name} (${fCheck.requiredMaterials.join(' + ')}): it goes on the tile of the one you click last.`
                            );
                          }
                        }
                      }}
                      // While targeting or moving, the hand lets clicks through to the board under it (your back row
                      // sits behind the hand on screen, and a hand-card click there would try to reinforce)
                      className={`w-28 sm:w-32 md:w-36 lg:w-40 xl:w-44 aspect-[5/7] transition-all duration-200 transform cursor-pointer drop-shadow-2xl rounded-xl overflow-hidden border-2 bg-stone-950 select-none ${isSetupPlayable ? 'slow-pulse-soft' : ''} ${
                        !abilityReinforcePending &&
                        (activeAbility || multiStageState || isMovingMode || pendingFreeMove || pendingRabbleMove)
                          ? 'pointer-events-none'
                          : 'pointer-events-auto'
                      } ${
                        activeTurnUnitHex && !(abilityReinforcePending && isSelectedForDeploy)
                          ? 'opacity-40 grayscale-30 border-stone-800 cursor-not-allowed'
                          : isSelectedForDeploy
                          ? '-translate-y-8 scale-110 z-40 border-sky-400 ring-4 ring-sky-400/50 shadow-sky-500/30 shadow-2xl'
                          : 'hover:-translate-y-6 hover:scale-105 hover:z-30 border-stone-800 hover:border-sky-400 z-10'
                      }`}
                      style={{
                        ...handPulseStyle(`${idx}-${card.id}`, isSetupPlayable),
                        transformOrigin: 'bottom center'
                      }}
                      title={
                        activeTurnUnitHex
                          ? "Reinforce is disallowed while a unit is taking a turn"
                          : `${card.name} (${card.hp} HP / ${card.ap} AP) - Click to select, then click back row tile to reinforce`
                      }
                    >
                      {cardImages[card.id] ? (
                        <div className="w-full h-full relative rounded-lg overflow-hidden bg-black flex items-center justify-center select-none shadow-md">
                          <img
                            src={cardImages[card.id]}
                            alt={card.name}
                            className="w-full h-full object-contain pointer-events-none select-none"
                            style={{
                              imageRendering: 'auto',
                              WebkitBackfaceVisibility: 'hidden',
                              transform: 'translateZ(0)'
                            }}
                          />
                        </div>
                      ) : (
                        <CardThumbnail card={card} customArtUrl={customArtMap[card.id]} />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
