import { CardAbility, CardItem } from '../types/card';
import { BattlefieldUnit } from '../types/game';
import { nameHasWord } from './unitClasses';

/**
 * Returns true if an ability grants the use of a qualifying ability from promoted cards for free.
 */
export function isPromotedAbilityProvider(ability: CardAbility): boolean {
  // (one that uses the target's abilities, e.g. Synaptic Link, picks them once the target is chosen)
  if (isTargetAbilityBorrower(ability)) return false;
  if (
    ability.effects?.some(
      (e: any) =>
        e.type === 'useAbility' &&
        (e.source === 'promotedCards' || e.source === 'promotedCard' || e.from === 'promotedCards' || e.free === true)
    )
  ) {
    return true;
  }
  const text = (ability.text || '').toLowerCase();
  return text.includes('promoted card') && text.includes('free');
}

/**
 * "Use a 1AP or 2AP ability of the target as this ability for free. Choose promoted units from under that unit if
 * applicable" (e.g. Synaptic Link): { type: 'useAbility', source: 'targetUnit', filter, includeTargetsPromotedCards }.
 */
export function isTargetAbilityBorrower(ability: CardAbility | null | undefined): boolean {
  return Boolean(ability?.effects?.some((e: any) => e.type === 'useAbility' && e.source === 'targetUnit'));
}

/**
 * The cards whose abilities such a borrower may use from this target: only the target's own (the top unit). The cards
 * under it are never offered directly; "choose promoted units from under that unit if applicable"
 * (includeTargetsPromotedCards) means an ability chosen that uses a promoted card's ability (e.g. Knightly Armament)
 * uses the target's promoted cards (see linkBorrowedProvider).
 */
export function getBorrowableCards(ability: CardAbility, target: BattlefieldUnit): CardItem[] {
  const eff: any = ability.effects?.find((e: any) => e.type === 'useAbility' && e.source === 'targetUnit');
  if (!eff) return [];
  return [target.card];
}

/**
 * A provider ability borrowed from a target (e.g. Synaptic Link choosing the target's Knightly Armament), made ready to
 * use as the borrowing ability: it does what the provider does, picking from the target's promoted cards when the
 * borrower says to (includeTargetsPromotedCards; otherwise there is nothing for it to pick from), and costs what the
 * borrower costs. Its uses are recorded as the borrower's (baseAbilityId), and its choices show under the borrower's box.
 */
export function linkBorrowedProvider(borrower: CardAbility, provider: CardAbility, target: BattlefieldUnit): CardAbility {
  const eff: any = borrower.effects?.find((e: any) => e.type === 'useAbility' && e.source === 'targetUnit');
  const cost = getAbilityApCost(borrower);
  return {
    ...provider,
    id: `${borrower.id}~${provider.id}`,
    baseAbilityId: borrower.baseAbilityId || borrower.id,
    name: `${borrower.name} (${provider.name})`,
    cost,
    selectedCost: cost,
    promotedCardsFrom: eff?.includeTargetsPromotedCards ? [...(target.promotedCards || [])] : []
  };
}

/** The promoted cards a provider picks from: a borrowed provider's own (see linkBorrowedProvider), else the unit's. */
export function providerCards(ability: CardAbility | null | undefined, unit: BattlefieldUnit | null | undefined): CardItem[] | undefined {
  return ability?.promotedCardsFrom ?? unit?.promotedCards;
}

/**
 * Safely extracts the associated AP cost for an ability strictly as defined in the card files.
 * NEVER inserts or imagines any AP cost.
 */
export function getAbilityApCost(ability: CardAbility): number {
  if (typeof ability.selectedCost === 'number') {
    return ability.selectedCost;
  }
  if (Array.isArray(ability.cost)) {
    return ability.cost[0];
  }
  if (ability.cost !== undefined && ability.cost !== null) {
    return ability.cost;
  }
  // Default fallback if not defined in file
  return 1;
}

/**
 * "This ability costs an additional 1AP to use if it has already been used this turn" (e.g. Lightning Grenade:
 * extraCostIfUsedThisTurn): the ability as this unit would pay for it now. Used for free through another ability, or as
 * a react, it costs nothing more.
 */
export function withCurrentCost(ability: CardAbility, unit: BattlefieldUnit | null | undefined): CardAbility {
  const extra = (ability as any).extraCostIfUsedThisTurn;
  if (typeof extra !== 'number' || typeof ability.cost !== 'number') return ability;
  if (ability.parentAbilityId || ability.inProviderChain || ability.readiedReact) return ability;
  const used = (unit?.usedTurnCounts?.[String(ability.baseAbilityId || ability.id)] || 0) > 0;
  return { ...ability, selectedCost: ability.cost + (used ? extra : 0) };
}

/**
 * The AP an ability resolves with for "per AP spent" amounts. A free ability used through a provider
 * resolves as the AP its provider specifies (e.g. Aetheric Channel: as though 2AP were spent) or else what was paid
 * for the provider; everything else uses its own cost.
 */
export function getApSpent(ability: CardAbility): number {
  return typeof ability.apSpentAs === 'number' ? ability.apSpentAs : getAbilityApCost(ability);
}

/** Every AP cost an ability can be used at (a variable-cost ability like [1, 2] has more than one). */
export function getCostOptions(ability: CardAbility): number[] {
  return Array.isArray(ability.cost) ? ability.cost : [getAbilityApCost(ability)];
}

/**
 * Expands an ability list so that abilities with a hyphenated/array cost (e.g. [1, 2])
 * appear once per possible cost option in the menu.
 */
export function expandVariableCostAbilities(abilities: CardAbility[]): CardAbility[] {
  const result: CardAbility[] = [];
  for (const ab of abilities) {
    if (Array.isArray(ab.cost) && ab.cost.length > 1) {
      for (const costOption of ab.cost) {
        result.push({
          ...ab,
          id: `${ab.id}__cost_${costOption}`,
          baseAbilityId: ab.id,
          selectedCost: costOption,
          cost: costOption
        });
      }
    } else {
      result.push(ab);
    }
  }
  return result;
}

const findUseAbilityIndex = (parent: CardAbility): number =>
  (parent.effects || []).findIndex((e: any) => e.type === 'useAbility');

/**
 * Effects a provider applies before its free ability (e.g. Paladin's Smite "This unit gains 1 armour. Then...",
 * Seer's Visions "Draw a card, then...").
 */
export function getProviderPreEffects(parent: CardAbility): any[] {
  const idx = findUseAbilityIndex(parent);
  // (a reveal that decides what the provider does, e.g. Seer's Visions, happens when the provider is activated)
  return idx > 0 ? (parent.effects || []).slice(0, idx).filter((e: any) => e.type !== 'revealTop') : [];
}

/** Whether an effect only applies depending on a revealed card (e.g. Seer's Visions: if: '!revealed.isUnit'). */
export const dependsOnReveal = (e: any): boolean => typeof e?.if === 'string' && e.if.replace('!', '').startsWith('revealed.');

/**
 * A provider that reveals the top card of your deck first and acts on it (Seer's Visions: "If it is a unit card, use a
 * 2AP ability ... from among the promoted cards as this ability for free. Otherwise, draw that card and armour up to 4").
 */
export function isRevealGatedProvider(ability: CardAbility | null | undefined): boolean {
  return Boolean(
    ability?.effects?.some((e: any) => e.type === 'revealTop') && ability.effects.some((e: any) => dependsOnReveal(e))
  );
}

/**
 * Builds the free ability a provider uses: the promoted ability, plus the provider's riders
 * (effects listed after its useAbility, e.g. Detain's cannotMove, Predictive Strike's reduceDamageDealt),
 * with any range override (e.g. Floating Weapon: "its range is still this ability's range (it is no longer melee)").
 * A provider's own free move afterwards (Shadow Cast) is not a rider: it is handled once the provider finishes.
 */
export function buildProviderExecutable(
  parent: CardAbility,
  promoted: CardAbility,
  opts: { cost: number; parentUsedBefore: boolean; extra?: Record<string, unknown> }
): CardAbility {
  const idx = findUseAbilityIndex(parent);
  const useEff: any = idx >= 0 ? (parent.effects || [])[idx] : undefined;
  // "If it's a melee attack, it applies knockback 1" (e.g. Dirty Blow): a rider with ifBorrowed: 'meleeAttack' only
  // comes along when the ability borrowed is a melee attack, and then as a plain rider (an automatic knockback)
  const borrowedIsMeleeAttack =
    (Boolean(promoted.tags?.includes('melee')) || /\bmelee\b/i.test(promoted.text || '')) &&
    ((promoted.effects || []) as any[]).some((e) => e.type === 'damage' && e.target !== 'self');
  const riders = (idx >= 0 ? (parent.effects || []).slice(idx + 1) : [])
    .filter(
      (e: any) =>
        e.type !== 'move' &&
        !dependsOnReveal(e) &&
        // "The first unit hit by this attack each turn": only on the provider's first use this turn
        !(e.target === 'firstUnitHitByThisAbilityEachTurn' && opts.parentUsedBefore) &&
        !(e.ifBorrowed === 'meleeAttack' && !borrowedIsMeleeAttack)
    )
    .map((e: any) => {
      if (!e.ifBorrowed) return e;
      const { ifBorrowed: _onlyIf, ...rest } = e;
      return rest;
    });
  let tags = [...(parent.tags || []), ...(promoted.tags || [])];
  let range = promoted.range;
  let rangeText = promoted.rangeText;
  if (Array.isArray(useEff?.rangeOverride)) {
    range = useEff.rangeOverride;
    rangeText = useEff.rangeOverride.join('-');
  }
  if (useEff?.noLongerMelee) tags = tags.filter((t) => t !== 'melee');
  // A variable-cost ability used for free resolves as the AP the provider specifies (asAP), else what the provider cost
  // (a provider itself used for free, e.g. through Ready Spell, counts as its own AP: see getApSpent)
  const apSpentAs = Array.isArray(promoted.cost)
    ? typeof useEff?.asAP === 'number'
      ? useEff.asAP
      : getApSpent(parent)
    : undefined;
  const effects = [...(promoted.effects || []), ...riders];
  return {
    ...promoted,
    ...(apSpentAs !== undefined ? { apSpentAs } : {}),
    id: `${parent.id}__${promoted.id}`,
    // The promoted ability itself, so its own once-per-turn limit holds across every provider
    promotedAbilityId: promoted.id,
    // A variable-cost provider is offered once per cost (e.g. gemstone_hammer__cost_2); point back at the real ability
    parentAbilityId: parent.baseAbilityId || parent.id,
    name: `${parent.name} (${promoted.name})`,
    cost: opts.cost,
    tags: Array.from(new Set(tags)),
    range,
    rangeText,
    effects,
    // The provider's own rules for the borrowed ability, from its useAbility: "treat it as though it were made from
    // behind" (e.g. Blink Strike), "may target an empty tile" (e.g. Echoing Incantation), "you may choose up to 2
    // additional targets ... 1 damage less per hit for each target beyond the first" (e.g. Anchor Smash)
    ...(useEff?.treatAsFromBehind ? { treatAsFromBehind: true } : {}),
    // "...the attack hits again for 1 damage" / "If it targets the enemy unit that last took a turn, it hits again for 2
    // damage" (e.g. Scatterbrain Strike, Focused Slam): the useAbility's extraHit { amount, if }, a further hit after
    // all of the borrowed attack's own (see applyAttackerBonusPassives)
    ...(useEff?.extraHit && typeof useEff.extraHit.amount === 'number'
      ? { providerExtraHit: { ...useEff.extraHit, name: parent.name } }
      : {}),
    ...(useEff?.allowEmptyTileTarget ? { allowEmptyTileTarget: true } : {}),
    ...(useEff?.addTargets && typeof useEff.addTargets.max === 'number'
      ? { addTargets: { max: useEff.addTargets.max, perExtraTarget: useEff.addDamage?.amount?.perExtraTarget ?? 0 } }
      : {}),
    // (a borrowed provider's free ability keeps picking from the same cards: see linkBorrowedProvider)
    ...(parent.promotedCardsFrom ? { promotedCardsFrom: parent.promotedCardsFrom, linkedProvider: parent } : {}),
    ...(opts.extra || {})
  };
}

/** An ability whose job is armouring (e.g. "Armour up to 4"), not an attack. */
export function isArmourAbility(ab: CardAbility): boolean {
  const text = (ab.text || '').toLowerCase();
  const isAttack =
    ab.tags?.includes('melee') || ab.tags?.includes('ranged') || ab.tags?.includes('attack') || text.includes('deal') || text.includes('damage');
  if (isAttack) return false;
  return (
    Boolean(ab.effects?.some((e: any) => e.type === 'armour')) ||
    /armours?\s+up\s+to\s+\d+/i.test(text) ||
    /gains?\s+\d+\s+armour/i.test(text)
  );
}

/** The usage key recorded when a provider uses a promoted ability (its free ability's id, e.g. "cycle_through__x"). */
export const providerUseKey = (parent: CardAbility, promoted: CardAbility) => `${parent.id}__${promoted.id}`;

/**
 * Filters the promoted cards' abilities to only those that qualify for the parent provider ability.
 * Pass the acting unit to also apply per-turn limits (e.g. Cycle Through: "has not yet been chosen this way this turn").
 */
export function getQualifyingPromotedAbilities(
  parentAbility: CardAbility,
  promotedCards?: CardItem[],
  unit?: BattlefieldUnit | null
): { cardName: string; ability: CardAbility; card: CardItem }[] {
  if (!promotedCards || promotedCards.length === 0) return [];

  const useAbilityEffect: any = parentAbility.effects?.find(
    (e: any) =>
      e.type === 'useAbility' &&
      (e.source === 'promotedCards' || e.source === 'promotedCard' || e.from === 'promotedCards' || e.free === true)
  );

  // (a list of costs, e.g. [1, 2] for "a 1AP or 2AP ability")
  const filterCost = useAbilityEffect?.filter?.cost;
  const filterKind = useAbilityEffect?.filter?.kind;
  const filterMelee = useAbilityEffect?.filter?.melee;
  const filterRanged = useAbilityEffect?.filter?.ranged;
  // When the effect spells out a filter, it is the whole spec: the text is only a fallback for unspecced providers
  const hasFilterSpec = Boolean(useAbilityEffect?.filter);
  const textLower = hasFilterSpec ? '' : (parentAbility.text || '').toLowerCase();

  const results: { cardName: string; ability: CardAbility; card: CardItem }[] = [];

  // Only abilities of a promoted card of a class (e.g. Murderous Slices: "of the promoted Assassin")
  const filterFromCard = typeof useAbilityEffect?.filter?.fromCard === 'string' ? useAbilityEffect.filter.fromCard : null;
  const cardMatches = (card: CardItem) =>
    !filterFromCard ||
    nameHasWord(card, filterFromCard);

  promotedCards.forEach((card) => {
    if (!card.abilities || !cardMatches(card)) return;
    card.abilities.forEach((ab) => {
      // A variable-cost ability qualifies at any of its costs (e.g. [1, 2] counts as a 1AP and a 2AP attack)
      const abCosts = getCostOptions(ab);
      const isAttack =
        ab.tags?.includes('melee') ||
        ab.tags?.includes('ranged') ||
        ab.tags?.includes('attack') ||
        ab.text.toLowerCase().includes('deal') ||
        ab.text.toLowerCase().includes('damage');
      const isMelee = ab.tags?.includes('melee') || ab.text.toLowerCase().includes('melee');

      // Filter by cost (strictly as specified by effect or text)
      if (filterCost !== undefined) {
        if (Array.isArray(filterCost) ? !filterCost.some((c: number) => abCosts.includes(c)) : !abCosts.includes(filterCost)) return;
      } else if (textLower.includes('1ap') && !abCosts.includes(1)) {
        return;
      } else if (textLower.includes('2ap') && !abCosts.includes(2)) {
        return;
      }

      // Filter by kind (attack vs non-attack, or armour ability e.g. Guards Up)
      if (filterKind === 'attack') {
        if (!isAttack) return;
      } else if (filterKind === 'armourAbility') {
        if (!isArmourAbility(ab)) return;
      } else if (
        textLower.includes('attack') &&
        !textLower.includes('non-attack') &&
        !isAttack
      ) {
        return;
      }

      // Filter by melee
      if (filterMelee && !isMelee) return;

      // Filter by ranged (tagged ranged, or a non-melee ability that reaches beyond range 1)
      const isRanged =
        ab.tags?.includes('ranged') || (!isMelee && Array.isArray(ab.range) && Math.max(...ab.range) > 1);
      if (filterRanged && !isRanged) return;

      // Not one already chosen with this provider this turn (e.g. Cycle Through)
      if (useAbilityEffect?.distinctPerTurn && unit?.usedTurnCounts) {
        const key = providerUseKey(parentAbility, ab);
        if ((unit.usedTurnCounts[key] || 0) > 0) return;
      }

      results.push({
        cardName: card.name,
        ability: ab,
        card
      });
    });
  });

  return results;
}
