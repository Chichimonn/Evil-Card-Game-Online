import { CardItem } from '../types/card';
import { getCardClasses } from '../utils/unitClasses';

// Which units aren't human, for battles that only want creatures. Most are told by their classes; the rest, whose names
// have none that settle it, are listed. (Riders, and people in a creature's or an element's colours, e.g. Plant Knight,
// are human. A new card that isn't told by its classes counts as human until it's added here.)
const UNDEAD_AND_ALIEN = ['Skeleton', 'Ghost', 'Alien'];
const CREATURE_CLASSES = ['Wildcat', 'Ooze', 'Plant', 'Serpent', 'Drakeling', 'Nimbus'];
const HUMAN_CLASSES = ['Fighter', 'Knight', 'Lancer', 'Mage', 'Assassin', 'Plunderer', 'Warden', 'Sage', 'Engineer'];

const OTHER_CREATURES = new Set<string>([
  // basic
  'frozen_golem',
  'flaming_salamander',
  'ocean_hermit_crab',
  'ocean_starfish',
  'desert_scarab',
  'desert_scorpion',
  // promoted
  'abominable_snowman',
  'frostbreath_howler',
  'lava_elemental',
  'hungering_overgrowth',
  'seed_bombardier',
  'overcharged_rootnexus',
  'fulgur_scale_skywyrm',
  'firebrand_wingserpent',
  'eclipse_prowler',
  'jungle_stalker',
  'caustic_terror_slime',
  'great_gel_prism',
  'feverish_manifestation',
  'glacial_monolith',
  'full_moon_strider',
  'brightwing_phoenix',
  'wailing_revenant',
  'cackling_puppeteer',
  'circuitry_elemental',
  'galecutter_roc',
  'guardian_wind_drake',
  'kinetic_super_sludge',
  'afterlife_reaper',
  'twinheaded_ancient_snake',
  'bluefin_mergorilla',
  // Fusion and Tribute
  'siege_mammoth',
  'savage_grizzly',
  'great_heron_roc',
  'corrosive_wyvern',
  'carapace_crusher',
  'marsh_hydra',
  'animus_twin',
  'voracious_firemaw',
  'bonechiller_greatwurm',
  'lumbering_treeback',
  'canyonguard_iceberg',
  'volcanic_tyrant',
  'elder_pine_treant',
  'direfrost_spectre',
  'gelatinous_blimp',
  'rimewind_direwyrm',
  'biogenic_mass',
  'rampant_weretiger',
  'tempest_incarnate',
  'blustering_gale_spirit',
  'pride_leader_lioness',
  'primal_elder_drake',
  'sunborn_hierarch',
  'nightruler_cobra',
  'phalanx_greatooze',
  'deadly_brain_symbiote',
  'giant_gilded_hog',
  'spitfire_drake',
  'octopod_titan',
  'thunderstorm_roc',
  'leviathan_of_lonely_clouds',
  'silverglow_ape_chieftain',
  'ravenous_sandshark',
  'simian_sovereign'
]);

export function isCreature(card: CardItem): boolean {
  if (OTHER_CREATURES.has(card.id)) return true;
  const classes = getCardClasses(card);
  if (classes.some((c) => UNDEAD_AND_ALIEN.includes(c))) return true;
  return classes.some((c) => CREATURE_CLASSES.includes(c)) && !classes.some((c) => HUMAN_CLASSES.includes(c));
}
