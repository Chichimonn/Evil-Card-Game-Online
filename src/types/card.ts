export interface AbilityModifier {
  if?: string;
  addAmount?:
    | number
    | { perTarget?: number; perExtraTarget?: number; perTileMovedThisTurn?: number; perPreviousUseThisTurn?: number; perCardUnderTarget?: number; perUnitKilledThisTurn?: number };
  minAmount?: number;
  setAmount?: number;
  setHits?: number;
  setBypassArmour?: boolean;
  scope?: string;
  [key: string]: unknown;
}

export interface AbilityEffect {
  type: string;
  amount?: number | string | Record<string, unknown>;
  hits?: number | Record<string, unknown>;
  target?: string;
  tile?: string;
  area?: string;
  duration?: string;
  modifiers?: AbilityModifier[];
  // Where the effect comes from, tagged at load (see utils/effectSources). Not `source`: card data already uses
  // that key for other things (e.g. useAbility's source: 'promotedCards').
  origin?: 'passive' | 'ability' | 'react' | 'universalAction';
  [key: string]: unknown;
}

export interface CardAbility {
  // A reveal-gated provider already paid for and revealed (Seer's Visions): its free ability costs nothing more
  revealPrepaid?: boolean;
  id: string;
  name: string;
  cost: number | number[];
  selectedCost?: number;
  // AP a free ability resolves "as though spent" (per-AP amounts), while it costs nothing to use
  apSpentAs?: number;
  // On a provider's free ability: the promoted ability it uses (its once-per-turn limit is per ability, not provider)
  promotedAbilityId?: string;
  // A provider borrowed from another unit (e.g. Knightly Armament through Synaptic Link): the promoted cards it uses are
  // that unit's, not the cards under the unit using it (see providerCards). Carried onto its free abilities too, along
  // with the borrowed provider itself (linkedProvider), so their menus and repeats keep using those cards.
  promotedCardsFrom?: CardItem[];
  linkedProvider?: CardAbility;
  // A readied ability used for free as a react on the opponent's turn (e.g. Ready Spell): no "this turn" limits apply
  readiedReact?: boolean;
  baseAbilityId?: string;
  tags?: string[];
  range?: number[];
  rangeText?: string;
  // The range is only how far this ability moves its user, written in its text (e.g. "Move up to 3 tiles"), not a
  // Range tag of the card: kept for targeting, not shown as a chip
  rangeIsMoveDistance?: boolean;
  target?: string;
  // Read by the targeting rules (e.g. "empty tile target"); not shown on the card
  targetText?: string;
  // The rest of the ability's tag line as the card text gives it (e.g. "Tile Target", "Can Target Friendly"): shown on
  // the card as a chip after its range, for anything the other chips don't already say
  tagNote?: string;
  targetCount?: string | number | Record<string, unknown>;
  straightLine?: boolean;
  isMultiStage?: boolean;
  usesPath?: boolean;
  pathRule?: 'straight' | 'any' | 'noSameDirectionTwice';
  requires?: string;
  limits?: {
    oncePerTurn?: boolean;
    maxPerTurn?: number;
    [key: string]: unknown;
  };
  text: string;
  allowEmptyTileTarget?: boolean;
  effects?: AbilityEffect[];
  [key: string]: unknown;
}

export interface CardPassive {
  id: string;
  name: string;
  trigger?: string;
  optional?: boolean;
  limits?: {
    oncePerTurn?: boolean;
    oncePerPlayerTurn?: boolean;
    firstAttackEachTurn?: boolean;
    firstTimeEachTurn?: boolean;
    [key: string]: unknown;
  };
  text: string;
  effects?: AbilityEffect[];
  [key: string]: unknown;
}

export interface ReinforceRequirement {
  mode: 'basic' | 'promote' | 'fusion' | 'tribute';
  count?: number;
  requirement?: string[][];
  timing?: string;
  [key: string]: unknown;
}

export interface CardItem {
  id: string;
  name: string;
  type?: string;
  // Card set it was released in, e.g. 'Realms of Man' or 'Wrath of the Elements'
  set?: string;
  basic?: boolean;
  reinforce?: ReinforceRequirement;
  hp: number;
  ap: number;
  art?: string;
  passives?: CardPassive[];
  abilities?: CardAbility[];
  isWall?: boolean;
  // Sitting out for now: kept in the card data (and found by id, e.g. on the board), but not in the gallery, the
  // Deckbuilder, deck choices or the Endless computer's units (see playableCardList in App)
  sittingOut?: boolean;
  // Only in story mode (see data/storyCards): in the card data like any other card, but never listed in the main game
  storyOnly?: boolean;
  // A unit's card that is a copy of another unit's card (e.g. Perfect Metamorphosis): the card it really is, which is
  // what goes to the graveyard (see the graveyard setters in App)
  realCard?: CardItem;
  [key: string]: unknown;
}

export interface CardsDataSchema {
  schemaVersion: number;
  universalActions?: Array<{
    id: string;
    name: string;
    cost: number;
    text: string;
    limits?: Record<string, unknown>;
    effects?: AbilityEffect[];
    [key: string]: unknown;
  }>;
  tokens?: CardItem[];
  cards: CardItem[];
  [key: string]: unknown;
}
