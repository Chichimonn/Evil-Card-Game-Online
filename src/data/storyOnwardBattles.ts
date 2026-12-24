import { CardItem } from '../types/card';
import { cpuUnitPool, MAX_ALIKE, unitCost } from '../game/endless';
import type { StoryLevel } from './story';

/**
 * Who is met in each area (card ids), by Threat Level: basic units, then promoted ones, then fusions and tributes. Each area needs
 * at least one of each level (see WAVES). One the computer can't use (see cpuUnitPool) is left out.
 */
// (Not the Crossroads Signkeeper on the highway: he's a friend, met in the story)
export const ONWARD_POOLS: Record<string, string[]> = {
  Desert: [
    'desert_fighter', 'desert_mage', 'desert_scarab', 'desert_scorpion', 'desert_pack_wildcat', 'desert_cactus_plant', 'solar_mage',
    'solar_warden', 'solar_lancer', 'solar_drakeling', 'solar_plunderer', 'carrion_drakeling', 'skeleton_fighter', 'skeleton_archer',
    'skeleton_drakeling', 'calcified_skeleton',
    'sandcroc_jockey', 'sandstorm_conjurer', 'brightwing_phoenix', 'shimmering_bulwark', 'twinheaded_ancient_snake',
    'ravenous_sandshark', 'sunborn_hierarch', 'giant_gilded_hog', 'carapace_crusher',
    'radiant_shine_avatar', 'western_wind_avatar'
  ],
  Jungle: [
    'plant_mage', 'plant_knight', 'plant_lancer', 'plant_lasher', 'noxious_plant', 'jaw_plant', 'lightning_plant', 'toxic_ooze',
    'corrosive_ooze', 'putrid_ooze', 'deep_purple_ooze', 'lightning_ooze', 'ooze_assassin', 'poisonblade_assassin',
    'stalking_wildcat', 'lightning_wildcat', 'lunar_wildcat', 'lunar_serpent',
    'hungering_overgrowth', 'seed_bombardier', 'overcharged_rootnexus', 'jungle_stalker', 'eclipse_prowler', 'caustic_terror_slime',
    'twinheaded_ancient_snake',
    'lumbering_treeback', 'elder_pine_treant', 'biogenic_mass', 'spore_mystic', 'savage_grizzly', 'marsh_hydra', 'rampant_weretiger',
    'pride_leader_lioness', 'silverglow_ape_chieftain', 'nightruler_cobra',
    'simian_sovereign', 'rainforest_canopy_avatar', 'underground_lagoon_avatar'
  ],
  Highway: [
    'sentinel_knight', 'polearm_knight', 'greatsword_knight', 'longbow_knight', 'bastion_knight', 'javelin_knight',
    'arbalest_knight', 'duelist_fighter', 'halberd_fighter', 'spear_fighter', 'crossbow_fighter', 'brawl_fighter', 'tonfa_fighter',
    'nunchaku_fighter', 'shield_lancer', 'phalanx_lancer', 'cutthroat_assassin', 'shade_assassin', 'clown_assassin',
    'twinaxe_plunderer', 'musket_plunderer', 'powder_keg_plunderer', 'battle_engineer', 'chariot_engineer',
    'reliable_siege_engineer', 'skyship_travel_organizer', 'heavy_machine_operator',
    'daring_cavalier', 'hardened_peacekeeper', 'vanguard_commander', 'armoured_artillerist', 'veteran_armsmaster',
    'skirmish_captain', 'barbarian_tyrant', 'kusarigama_reaper', 'boastful_champion', 'redplume_banneret', 'storm_rogue',
    'masked_trickster',
    'gateway_guardians', 'keeper_of_the_gate', 'shadowguard', 'sparring_partners', 'breaker_swordsman', 'dawnglow_archer',
    'prismatic_pikemen', 'double_dragoon', 'elite_sniper', 'lobber_gang', 'heavy_cannoneer', 'siege_mammoth',
    'cannon_squadron', 'renegade_trio', 'anima_magi', 'the_cyclotron'
  ],
  Shoreline: [
    'ocean_pearl_mage', 'ocean_plunderer', 'ocean_wave_ooze', 'ocean_serpent', 'ocean_hermit_crab', 'ocean_starfish',
    'boathook_plunderer', 'quartermaster_plunderer', 'ghost_plunderer', 'lightning_plunderer', 'nimbus_mage', 'nimbus_fighter',
    'nimbus_lancer', 'nimbus_assassin', 'nimbus_drakeling', 'frozen_nimbus',
    'coral_reef_captain', 'bluefin_mergorilla', 'high_seas_captain', 'corsair_saboteur', 'salty_port_swindler', 'galecutter_roc',
    'cyclone_commander', 'tamer_of_whirling_winds',
    'octopod_titan', 'dreadnought_privateer', 'magnetic_marauder', 'great_heron_roc', 'leviathan_of_lonely_clouds',
    'gelatinous_blimp', 'blustering_gale_spirit',
    'devouring_typhoon_avatar', 'cruel_maelstrom_avatar', 'eastern_storm_avatar'
  ],
  'Burning Lands': [
    'flaming_fighter', 'flaming_mage', 'flaming_lancer', 'flaming_salamander', 'flaming_drakeling', 'flaming_serpent',
    'flaming_ooze', 'flaming_nimbus', 'flaming_plant', 'smokescreen_assassin', 'smokescreen_drakeling', 'smokescreen_nimbus',
    'blood_knight', 'blood_drakeling', 'soul_lancer', 'soul_warden', 'vindictive_ghost', 'ghost_terrifier', 'ghost_bruiser',
    'burning_rager', 'lava_elemental', 'feverish_manifestation', 'firebrand_wingserpent', 'smoke_bomb_lobber', 'sanguine_purifier',
    'afterlife_reaper',
    'voracious_firemaw', 'volcanic_tyrant', 'firebrand_raider', 'spitfire_drake', 'primal_elder_drake', 'corrosive_wyvern',
    'crimson_dusk_avatar', 'blistering_caldera_avatar'
  ]
};

const WAVE_COUNTS = [3, 4, 5];

// What each wave can be, by the Threat Levels of its units (1 basic, 2 promoted, 3 and 4 fusions and tributes: see unitCost), each
// as likely as the others. Altogether they come to 4, 5, 6, 7 and 7.
const WAVES: number[][][] = [
  [
    [1, 1, 1, 1],
    [2, 1, 1],
    [2, 2]
  ],
  [
    [1, 1, 1, 1, 1],
    [2, 1, 1, 1],
    [2, 2, 1]
  ],
  [
    [1, 1, 1, 1, 1, 1],
    [2, 1, 1, 1, 1],
    [2, 2, 1, 1],
    [3, 1, 1, 1]
  ],
  [
    [3, 1, 1, 1, 1],
    [3, 2, 1, 1],
    [3, 2, 2]
  ],
  [
    [3, 3, 1],
    [4, 1, 1, 1],
    [4, 2, 1]
  ]
];

export const getOnwardPool = (area: string, allCards: CardItem[]): CardItem[] =>
  cpuUnitPool(allCards).filter((c) => !c.sittingOut && !c.storyOnly && ONWARD_POOLS[area]?.includes(c.id));

/**
 * The battle on an "Onward!" tile: 3 to 5 waves from its area's pool, but never as many as the last one had (lastCount). A kind
 * of wave the pool doesn't have the units for isn't picked, and no wave has more than MAX_ALIKE of the same unit.
 */
export function rollOnwardBattle(
  area: string,
  allCards: CardItem[],
  lastCount?: number,
  random: () => number = Math.random
): StoryLevel['battle'] {
  const pick = <T,>(list: T[]): T => list[Math.floor(random() * list.length)];
  const pool = getOnwardPool(area, allCards);
  const ofThreat = (threat: number) => pool.filter((c) => unitCost(c) === threat);
  const count = pick(WAVE_COUNTS.filter((n) => n !== lastCount));
  const waves = WAVES.slice(0, count).flatMap((kinds) => {
    const possible = kinds.filter((kind) => kind.every((threat) => ofThreat(threat).length * MAX_ALIKE >= kind.filter((t) => t === threat).length));
    if (possible.length === 0) return [];
    const wave: { cardId: string; count: number }[] = [];
    pick(possible).forEach((threat) => {
      const free = ofThreat(threat).filter((c) => wave.filter((e) => e.cardId === c.id).length < MAX_ALIKE);
      wave.push({ cardId: pick(free).id, count: 1 });
    });
    return [wave];
  });
  return waves.length > 0 ? { waves } : undefined;
}

/** A wave with one of its units, picked at random, in place of which there's now one a Threat Level higher (if the pool has one that fits). */
export function makeHarder<T>(wave: T[], pool: CardItem[], random: () => number = Math.random): T[] {
  const pick = <U,>(list: U[]): U => list[Math.floor(random() * list.length)];
  const idOf = (e: T) => (e as { cardId?: string }).cardId;
  const swaps = wave.flatMap((e, i) => {
    const card = pool.find((c) => c.id === idOf(e));
    const stronger = card ? pool.filter((c) => unitCost(c) === unitCost(card) + 1 && wave.filter((o) => idOf(o) === c.id).length < MAX_ALIKE) : [];
    return stronger.length > 0 ? [{ i, stronger }] : [];
  });
  if (swaps.length === 0) return wave;
  const { i, stronger } = pick(swaps);
  return wave.map((e, at) => (at === i ? { ...e, cardId: pick(stronger).id } : e));
}
