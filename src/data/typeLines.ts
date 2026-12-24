/**
 * Each card's type line as the card text database words it (e.g. "Basic Unit.", "Promote a Knight.", "Fusion 2: Mage +
 * Plunderer.", "Tribute 2: At least 1 Flaming."), shown under the name on the card face. Display only: how a card is
 * reinforced is read from its `reinforce` data. A card missing here shows a type line made from that data instead.
 */
export const TYPE_LINES: Record<string, string> = {
  // ---- Tokens ----
  "obstructing_wall": "Token Unit.", // Obstructing Wall
  "raging_bonfire": "Token Unit.", // Raging Bonfire
  "toadstool": "Token Unit.", // Toadstool
  "freak": "Token Unit.", // Freak
  "apparition": "Token Unit.", // Apparition
  "illusory_wall": "Token Unit.", // Illusory Wall
  "cyclone": "Token Unit.", // Cyclone
  "demolition_crane": "Token Unit.", // Demolition Crane

  // ---- Story mode only ----
  "wooden_wall": "Token Unit.", // Wooden Wall
  "training_fighter": "Basic Unit.", // Training Fighter
  "peasant_fighter": "Basic Unit.", // Peasant Fighter
  "coward_knight": "Basic Unit.", // Coward Knight
  "braggart_knight": "Basic Unit.", // Braggart Knight
  "foolish_mage": "Basic Unit.", // Foolish Mage
  "show_off_mage": "Basic Unit.", // Show-Off Mage
  "shoddy_engineer": "Basic Unit.", // Shoddy Engineer

  // ---- Realms of Man ----
  "sentinel_knight": "Basic Unit.", // Sentinel Knight
  "duelist_fighter": "Basic Unit.", // Duelist Fighter
  "shade_assassin": "Basic Unit.", // Shade Assassin
  "archivist_sage": "Basic Unit.", // Archivist Sage
  "powder_keg_plunderer": "Basic Unit.", // Powder Keg Plunderer
  "combat_cook": "Basic Unit.", // Combat Cook
  "battle_engineer": "Basic Unit.", // Battle Engineer
  "conflict_correspondent": "Basic Unit.", // Conflict Correspondent
  "happy_camper": "Basic Unit.", // Happy Camper
  "imbued_knight": "Basic Unit.", // Imbued Knight
  "polearm_knight": "Basic Unit.", // Polearm Knight
  "greatsword_knight": "Basic Unit.", // Greatsword Knight
  "longbow_knight": "Basic Unit.", // Longbow Knight
  "bastion_knight": "Basic Unit.", // Bastion Knight
  "garnet_mage": "Basic Unit.", // Garnet Mage
  "ocean_pearl_mage": "Basic Unit.", // Ocean Pearl Mage
  "dravite_mage": "Basic Unit.", // Dravite Mage
  "amethyst_mage": "Basic Unit.", // Amethyst Mage
  "halberd_fighter": "Basic Unit.", // Halberd Fighter
  "spear_fighter": "Basic Unit.", // Spear Fighter
  "crossbow_fighter": "Basic Unit.", // Crossbow Fighter
  "dual_sword_fighter": "Basic Unit.", // Dual-Sword Fighter
  "brawl_fighter": "Basic Unit.", // Brawl Fighter
  "cutthroat_assassin": "Basic Unit.", // Cutthroat Assassin
  "poisonblade_assassin": "Basic Unit.", // Poisonblade Assassin
  "blood_sage": "Basic Unit.", // Blood Sage
  "illusion_sage": "Basic Unit.", // Illusion Sage
  "ocean_plunderer": "Basic Unit.", // Ocean Plunderer
  "twinaxe_plunderer": "Basic Unit.", // Twinaxe Plunderer
  "daring_cavalier": "Promote a Knight.", // Daring Cavalier
  "orders_chosen": "Promote a Knight.", // Order's Chosen
  "hardened_peacekeeper": "Promote a Knight.", // Hardened Peacekeeper
  "vanguard_commander": "Promote a Knight.", // Vanguard Commander
  "nexus_sorcerer": "Promote a Mage.", // Nexus Sorcerer
  "catalyst_curator": "Fusion 2: Mages.", // Catalyst Curator
  "leyline_invoker": "Promote a Mage.", // Leyline Invoker
  "frostbinder": "Promote a Mage.", // Frostbinder
  "barbarian_tyrant": "Promote a Fighter.", // Barbarian Tyrant
  "veteran_armsmaster": "Promote a Fighter.", // Veteran Armsmaster
  "defiant_adept": "Promote a Fighter.", // Defiant Adept
  "skirmish_captain": "Promote a Fighter.", // Skirmish Captain
  "wielder_of_night": "Promote an Assassin.", // Wielder of Night
  "blight_phantom": "Promote an Assassin.", // Blight Phantom
  "high_seas_captain": "Promote a Plunderer.", // High Seas Captain
  "corsair_saboteur": "Promote a Plunderer.", // Corsair Saboteur
  "grandfather_oracle": "Promote a Sage.", // Grandfather Oracle
  "frenzied_burster": "Promote a Basic Unit.", // Frenzied Burster
  "siege_mammoth": "Tribute 2.", // Siege Mammoth
  "savage_grizzly": "Tribute 2.", // Savage Grizzly
  "great_heron_roc": "Tribute 2.", // Great Heron Roc
  "corrosive_wyvern": "Tribute 2.", // Corrosive Wyvern
  "carapace_crusher": "Tribute 2.", // Carapace Crusher
  "marsh_hydra": "Tribute 2.", // Marsh Hydra
  "gateway_guardians": "Fusion 2: Knights.", // Gateway Guardians
  "drakerider_paladin": "Fusion 2: Knights.", // Drakerider Paladin
  "animus_twin": "Fusion 2: Mages.", // Animus Twin
  "starburst_wizard": "Promote a Mage.", // Starburst Wizard
  "dawnglow_archer": "Fusion 2: Fighters.", // Dawnglow Archer
  "breaker_swordsman": "Fusion 2: Fighters.", // Breaker Swordsman
  "blade_singer": "Fusion 2: Mages and/or Fighters.", // Blade Singer
  "gemstone_paladin": "Fusion 2: Mages and/or Knights.", // Gemstone Paladin
  "hexbinder": "Fusion 2: Mages and/or Assassins.", // Hexbinder
  "lobber_gang": "Fusion 2: Fighters and/or Plunderers.", // Lobber Gang
  "blind_seer": "Fusion 2: Fighters and/or Sages.", // Blind Seer
  "shadowguard": "Fusion 2: Knights and/or Assassins.", // Shadowguard
  "dreadnought_privateer": "Fusion 2: Knights and/or Plunderers.", // Dreadnought Privateer
  "magnetic_marauder": "Fusion 2: Mage + Plunderer.", // Magnetic Marauder
  "harsh_inquisitor": "Fusion 2: Mage + Assassin.", // Harsh Inquisitor
  "heavy_cannoneer": "Fusion 2: Knight + Plunderer.", // Heavy Cannoneer
  "prismatic_pikemen": "Fusion 2: Fighter + Mage.", // Prismatic Pikemen
  "codex_defender": "Fusion 2: Knight + Sage.", // Codex Defender
  "sparring_partners": "Fusion 2: Fighter + Knight.", // Sparring Partners
  "elite_sniper": "Fusion 2: Assassin + Fighter.", // Elite Sniper
  "keeper_of_the_gate": "Fusion 2: Knight + Sage.", // Keeper of the Gate
  "simian_sovereign": "Tribute 3.", // Simian Sovereign
  "cannon_squadron": "Fusion 3: Knights and/or Plunderers.", // Cannon Squadron
  "anima_magi": "Fusion 3: Mages and/or Sages.", // Anima Magi
  "renegade_trio": "Fusion 3: Fighters and/or Assassins.", // Renegade Trio
  "faceless_king": "Fusion 3.", // Faceless King
  "the_cyclotron": "Fusion 3: Cooks, Engineers, Campers, and/or Correspondents.", // The Cyclotron

  // ---- Wrath of the Elements ----
  "frozen_knight": "Basic Unit.", // Frozen Knight
  "frozen_fighter": "Basic Unit.", // Frozen Fighter
  "frozen_lancer": "Basic Unit.", // Frozen Lancer
  "frozen_golem": "Basic Unit.", // Frozen Golem
  "frozen_wildcat": "Basic Unit.", // Frozen Wildcat
  "flaming_fighter": "Basic Unit.", // Flaming Fighter
  "flaming_mage": "Basic Unit.", // Flaming Mage
  "flaming_salamander": "Basic Unit.", // Flaming Salamander
  "flaming_drakeling": "Basic Unit.", // Flaming Drakeling
  "flaming_ooze": "Basic Unit.", // Flaming Ooze
  "plant_mage": "Basic Unit.", // Plant Mage
  "plant_knight": "Basic Unit.", // Plant Knight
  "plant_lasher": "Basic Unit.", // Plant Lasher
  "noxious_plant": "Basic Unit.", // Noxious Plant
  "jaw_plant": "Basic Unit.", // Jaw Plant
  "abominable_snowman": "Promote a Frozen.", // Abominable Snowman
  "frostbreath_howler": "Promote a Frozen.", // Frostbreath Howler
  "burning_rager": "Promote a Flaming.", // Burning Rager
  "lava_elemental": "Promote a Flaming.", // Lava Elemental
  "hungering_overgrowth": "Promote a Plant.", // Hungering Overgrowth
  "seed_bombardier": "Promote a Plant.", // Seed Bombardier
  "voracious_firemaw": "Tribute 2: At least 1 Flaming.", // Voracious Firemaw
  "bonechiller_greatwurm": "Tribute 2: At least 1 Frozen.", // Bonechiller Greatwurm
  "lumbering_treeback": "Tribute 2: At least 1 Plant.", // Lumbering Treeback
  "canyonguard_iceberg": "Fusion 2: Frozens.", // Canyonguard Iceberg
  "volcanic_tyrant": "Fusion 2: Flamings.", // Volcanic Tyrant
  "elder_pine_treant": "Fusion 2: Plants.", // Elder Pine Treant
  "direfrost_spectre": "Fusion 2: Frozen + Assassin.", // Direfrost Spectre
  "firebrand_raider": "Fusion 2: Flaming + Plunderer.", // Firebrand Raider
  "spore_mystic": "Fusion 2: Plant + Sage.", // Spore Mystic

  // ---- Fury of the Skies ----
  "nimbus_mage": "Basic Unit.", // Nimbus Mage
  "nimbus_assassin": "Basic Unit.", // Nimbus Assassin
  "nimbus_drakeling": "Basic Unit.", // Nimbus Drakeling
  "frozen_nimbus": "Basic Unit.", // Frozen Nimbus
  "flaming_nimbus": "Basic Unit.", // Flaming Nimbus
  "lightning_fighter": "Basic Unit.", // Lightning Fighter
  "lightning_plant": "Basic Unit.", // Lightning Plant
  "lightning_assassin": "Basic Unit.", // Lightning Assassin
  "lightning_wildcat": "Basic Unit.", // Lightning Wildcat
  "lightning_ooze": "Basic Unit.", // Lightning Ooze
  "lunar_assassin": "Basic Unit.", // Lunar Assassin
  "lunar_lancer": "Basic Unit.", // Lunar Lancer
  "lunar_wildcat": "Basic Unit.", // Lunar Wildcat
  "solar_knight": "Basic Unit.", // Solar Knight
  "solar_drakeling": "Basic Unit.", // Solar Drakeling
  "solar_lancer": "Basic Unit.", // Solar Lancer
  "toxic_ooze": "Basic Unit.", // Toxic Ooze
  "storm_rogue": "Promote an Assassin.", // Storm Rogue
  "overcharged_rootnexus": "Promote a Plant.", // Overcharged Rootnexus
  "fulgur_scale_skywyrm": "Promote a Drakeling.", // Fulgur-Scale Skywyrm
  "firebrand_wingserpent": "Promote a Drakeling.", // Firebrand Wingserpent
  "zenith_charger": "Promote a Lancer.", // Zenith Charger
  "boastful_champion": "Promote a Lancer.", // Boastful Champion
  "eclipse_prowler": "Promote a Wildcat.", // Eclipse Prowler
  "jungle_stalker": "Promote a Wildcat.", // Jungle Stalker
  "caustic_terror_slime": "Promote an Ooze.", // Caustic Terror-Slime
  "great_gel_prism": "Promote an Ooze.", // Great Gel Prism
  "feverish_manifestation": "Promote a Flaming.", // Feverish Manifestation
  "glacial_monolith": "Promote a Frozen.", // Glacial Monolith
  "moons_acolyte": "Promote a Lunar.", // Moon's Acolyte
  "full_moon_strider": "Promote a Lunar.", // Full-Moon Strider
  "brightwing_phoenix": "Promote a Solar.", // Brightwing Phoenix
  "shimmering_bulwark": "Promote a Solar.", // Shimmering Bulwark
  "master_of_weather": "Fusion 2: Lightning + Solar.", // Master of Weather
  "gelatinous_blimp": "Fusion 2: Nimbus + Ooze.", // Gelatinous Blimp
  "rimewind_direwyrm": "Fusion 2: Drakeling + Frozen.", // Rimewind Direwyrm
  "biogenic_mass": "Fusion 2: Ooze + Plant.", // Biogenic Mass
  "zigzag_cavalry": "Fusion 2: Lancer + Lightning.", // Zigzag Cavalry
  "arbiter_of_transience": "Fusion 2: Solar + Lunar.", // Arbiter of Transience
  "rampant_weretiger": "Fusion 2: Lunar + Wildcat.", // Rampant Weretiger
  "tempest_incarnate": "Fusion 2: Lightnings.", // Tempest Incarnate
  "blustering_gale_spirit": "Fusion 2: Nimbuses.", // Blustering Gale Spirit
  "pride_leader_lioness": "Fusion 2: Wildcats.", // Pride Leader Lioness
  "primal_elder_drake": "Fusion 2: Drakelings.", // Primal Elder Drake
  "sunborn_hierarch": "Fusion 2: Solars.", // Sunborn Hierarch
  "nightruler_cobra": "Fusion 2: Lunars.", // Nightruler Cobra
  "double_dragoon": "Fusion 2: Lancers.", // Double Dragoon
  "phalanx_greatooze": "Fusion 2: Oozes.", // Phalanx Greatooze
  "radiant_shine_avatar": "Tribute 3: At least 1 Solar + 1 Knight.", // Radiant Shine Avatar
  "serene_glow_avatar": "Tribute 3: At least 1 Lunar + 1 Assassin.", // Serene Glow Avatar

  // ---- Soul Festival 2026 ----
  "skeleton_fighter": "Basic Unit.", // Skeleton Fighter
  "skeleton_drakeling": "Basic Unit.", // Skeleton Drakeling
  "skeleton_sage": "Basic Unit.", // Skeleton Sage
  "calcified_skeleton": "Basic Unit.", // Calcified Skeleton
  "skeleton_archer": "Basic Unit.", // Skeleton Archer
  "skeleton_battle_mage": "Basic Unit.", // Skeleton Battle Mage
  "ghost_knight": "Basic Unit.", // Ghost Knight
  "ghost_plunderer": "Basic Unit.", // Ghost Plunderer
  "ghost_assassin": "Basic Unit.", // Ghost Assassin
  "vindictive_ghost": "Basic Unit.", // Vindictive Ghost
  "ghost_terrifier": "Basic Unit.", // Ghost Terrifier
  "ghost_bruiser": "Basic Unit.", // Ghost Bruiser
  "alien_mage": "Basic Unit.", // Alien Mage
  "alien_ooze": "Basic Unit.", // Alien Ooze
  "alien_wildcat": "Basic Unit.", // Alien Wildcat
  "frozen_alien_invader": "Basic Unit.", // Frozen Alien Invader
  "predatory_alien": "Basic Unit.", // Predatory Alien
  "alien_triblade": "Basic Unit.", // Alien Triblade
  "conjured_bonelord": "Promote a Skeleton.", // Conjured Bonelord
  "clammering_bonesnake": "Promote a Skeleton.", // Clammering Bonesnake
  "wailing_revenant": "Promote a Ghost.", // Wailing Revenant
  "cackling_puppeteer": "Promote a Ghost.", // Cackling Puppeteer
  "assault_lander": "Promote an Alien.", // Assault Lander
  "soundwave_shock_trooper": "Promote an Alien.", // Soundwave Shock Trooper
  "ossified_direwyrm": "Fusion 2: Skeleton + Drakeling.", // Ossified Direwyrm
  "deadly_brain_symbiote": "Fusion 2: Alien + Ooze.", // Deadly Brain Symbiote
  "terrifying_executioner": "Fusion 2: Assassin + Ghost.", // Terrifying Executioner
  "skull_union_monarchy": "Fusion 3: 2 Skeletons + 1 Basic Unit.", // Skull-Union Monarchy
  "tally_ho_laser_squad": "Fusion 3: 2 Aliens + 1 Basic Unit.", // Tally-Ho Laser Squad
  "revenant_trio": "Fusion 3: 2 Ghosts + 1 Basic Unit.", // Revenant Trio

  // ---- Hidden Avatars ----
  "western_wind_avatar": "Tribute 3: At least 1 Lancer + 1 Nimbus.", // Western Wind Avatar
  "crimson_dusk_avatar": "Tribute 3: At least 1 Fighter + 1 Flaming.", // Crimson Dusk Avatar
  "endothermic_geo_vent_avatar": "Tribute 3: At least 1 Alien + 1 Frozen.", // Endothermic Geo-Vent Avatar
  "cruel_maelstrom_avatar": "Tribute 3: At least 1 Mage + 1 Lightning.", // Cruel Maelstrom Avatar

  // ---- Flutter of Fairies ----
  "catalytic_fairy": "Basic Unit.", // Catalytic Fairy
  "reverberant_fairy": "Basic Unit.", // Reverberant Fairy
  "nimble_fairy": "Basic Unit.", // Nimble Fairy
  "bolstering_fairy": "Basic Unit.", // Bolstering Fairy
  "lucrative_fairy": "Basic Unit.", // Lucrative Fairy
  "restorative_fairy": "Basic Unit.", // Restorative Fairy
  "foresighted_fairy": "Basic Unit.", // Foresighted Fairy

  // ---- Bridging the Gap ----
  "solar_warden": "Basic Unit.", // Solar Warden
  "solar_mage": "Basic Unit.", // Solar Mage
  "lunar_serpent": "Basic Unit.", // Lunar Serpent
  "lunar_sage": "Basic Unit.", // Lunar Sage
  "musket_plunderer": "Basic Unit.", // Musket Plunderer
  "boathook_plunderer": "Basic Unit.", // Boathook Plunderer
  "quartermaster_plunderer": "Basic Unit.", // Quartermaster Plunderer
  "clown_assassin": "Basic Unit.", // Clown Assassin
  "nimbus_lancer": "Basic Unit.", // Nimbus Lancer
  "shield_lancer": "Basic Unit.", // Shield Lancer
  "phalanx_lancer": "Basic Unit.", // Phalanx Lancer
  "ocean_wave_ooze": "Basic Unit.", // Ocean Wave Ooze
  "lightning_mage": "Basic Unit.", // Lightning Mage
  "solar_plunderer": "Basic Unit.", // Solar Plunderer
  "lunar_vigilante": "Basic Unit.", // Lunar Vigilante
  "corrosive_ooze": "Basic Unit.", // Corrosive Ooze
  "carrion_drakeling": "Basic Unit.", // Carrion Drakeling
  "smokescreen_drakeling": "Basic Unit.", // Smokescreen Drakeling
  "stalking_wildcat": "Basic Unit.", // Stalking Wildcat
  "desert_pack_wildcat": "Basic Unit.", // Desert Pack Wildcat
  "chain_whip_fighter": "Basic Unit.", // Chain Whip Fighter
  "surveying_sage": "Basic Unit.", // Surveying Sage
  "javelin_knight": "Basic Unit.", // Javelin Knight
  "prismatic_mage": "Basic Unit.", // Prismatic Mage
  "ray_gun_assassin": "Basic Unit.", // Ray Gun Assassin
  "tonfa_fighter": "Basic Unit.", // Tonfa Fighter
  "arbalest_knight": "Basic Unit.", // Arbalest Knight

  // ---- Parallel Challengers ----
  "nimbus_fighter": "Basic Unit.", // Nimbus Fighter
  "lightning_plunderer": "Basic Unit.", // Lightning Plunderer
  "ooze_assassin": "Basic Unit.", // Ooze Assassin
  "plant_lancer": "Basic Unit.", // Plant Lancer
  "lightning_nimbus": "Basic Unit.", // Lightning Nimbus
  "flaming_serpent": "Basic Unit.", // Flaming Serpent
  "frozen_mage": "Basic Unit.", // Frozen Mage
  "illusion_assassin": "Basic Unit.", // Illusion Assassin
  "smokescreen_assassin": "Basic Unit.", // Smokescreen Assassin
  "smokescreen_nimbus": "Basic Unit.", // Smokescreen Nimbus
  "soul_lancer": "Basic Unit.", // Soul Lancer
  "illusion_mage": "Basic Unit.", // Illusion Mage
  "putrid_ooze": "Basic Unit.", // Putrid Ooze
  "deep_purple_ooze": "Basic Unit.", // Deep Purple Ooze
  "flaming_lancer": "Basic Unit.", // Flaming Lancer
  "flaming_plant": "Basic Unit.", // Flaming Plant
  "desert_cactus_plant": "Basic Unit.", // Desert Cactus Plant
  "frozen_warden": "Basic Unit.", // Frozen Warden
  "nimbus_warden": "Basic Unit.", // Nimbus Warden
  "lightning_warden": "Basic Unit.", // Lightning Warden
  "soul_warden": "Basic Unit.", // Soul Warden
  "soul_knight": "Basic Unit.", // Soul Knight
  "knight_of_the_open_book": "Basic Unit.", // Knight of the Open Book
  "blood_knight": "Basic Unit.", // Blood Knight
  "blood_drakeling": "Basic Unit.", // Blood Drakeling
  "platinum_drakeling": "Basic Unit.", // Platinum Drakeling
  "lightning_drakeling": "Basic Unit.", // Lightning Drakeling
  "desert_fighter": "Basic Unit.", // Desert Fighter
  "nunchaku_fighter": "Basic Unit.", // Nunchaku Fighter
  "warden_mage": "Basic Unit.", // Warden Mage
  "desert_mage": "Basic Unit.", // Desert Mage
  "devouring_typhoon_avatar": "Tribute 3: At least 1 Plunderer + 1 Lightning.", // Devouring Typhoon Avatar
  "underground_lagoon_avatar": "Tribute 3: At least 1 Assassin + 1 Ooze.", // Underground Lagoon Avatar
  "rainforest_canopy_avatar": "Tribute 3: At least 1 Lancer + 1 Plant.", // Rainforest Canopy Avatar
  "eastern_storm_avatar": "Tribute 3: At least 1 Fighter + 1 Nimbus.", // Eastern Storm Avatar
  "stalwart_glacier_avatar": "Tribute 3: At least 1 Warden + 1 Frozen.", // Stalwart Glacier Avatar
  "blistering_caldera_avatar": "Tribute 3: At least 1 Mage + 1 Flaming.", // Blistering Caldera Avatar
  "battery_pack_rager": "Promote a Lightning.", // Battery-Pack Rager
  "electric_grenadier": "Promote a Lightning.", // Electric Grenadier
  "circuitry_elemental": "Promote a Lightning.", // Circuitry Elemental
  "tamer_of_whirling_winds": "Promote a Nimbus.", // Tamer of Whirling Winds
  "cyclone_commander": "Promote a Nimbus.", // Cyclone Commander
  "galecutter_roc": "Promote a Nimbus.", // Galecutter Roc
  "armoured_artillerist": "Promote a Knight.", // Armoured Artillerist
  "kusarigama_reaper": "Promote a Fighter.", // Kusarigama Reaper
  "barrier_arcanist": "Promote a Mage.", // Barrier Arcanist
  "masked_trickster": "Promote an Assassin.", // Masked Trickster
  "redplume_banneret": "Promote a Lancer.", // Redplume Banneret
  "salty_port_swindler": "Promote a Plunderer.", // Salty-Port Swindler
  "guardian_wind_drake": "Promote a Drakeling.", // Guardian Wind Drake
  "kinetic_super_sludge": "Promote an Ooze.", // Kinetic Super-Sludge
  "crossroads_signkeeper": "Promote a Warden.", // Crossroads Signkeeper
  "strongarm_foe_wrangler": "Promote a Warden.", // Strongarm Foe-Wrangler

  // ---- Harsher Horizons ----
  "ocean_serpent": "Basic Unit.", // Ocean Serpent
  "ocean_hermit_crab": "Basic Unit.", // Ocean Hermit Crab
  "ocean_starfish": "Basic Unit.", // Ocean Starfish
  "desert_scarab": "Basic Unit.", // Desert Scarab
  "desert_scorpion": "Basic Unit.", // Desert Scorpion
  "giant_gilded_hog": "Tribute 2: At least 1 Solar.", // Giant Gilded Hog
  "spitfire_drake": "Tribute 2: At least 1 Drakeling.", // Spitfire Drake
  "octopod_titan": "Tribute 2: At least 1 Ocean.", // Octopod Titan
  "sanguine_purifier": "Promote a Blood.", // Sanguine Purifier
  "master_of_disguise": "Promote an Illusion.", // Master of Disguise
  "afterlife_reaper": "Promote a Soul.", // Afterlife Reaper
  "smoke_bomb_lobber": "Promote a Smokescreen.", // Smoke-Bomb Lobber
  "twinheaded_ancient_snake": "Promote a Serpent.", // Twinheaded Ancient Snake
  "coral_reef_captain": "Promote an Ocean.", // Coral Reef Captain
  "bluefin_mergorilla": "Promote an Ocean.", // Bluefin Mergorilla
  "sandcroc_jockey": "Promote a Desert.", // Sandcroc Jockey
  "sandstorm_conjurer": "Promote a Desert.", // Sandstorm Conjurer
  "thunderstorm_roc": "Tribute 2: At least 1 Lightning.", // Thunderstorm Roc
  "leviathan_of_lonely_clouds": "Tribute 2: At least 1 Nimbus.", // Leviathan of Lonely Clouds
  "silverglow_ape_chieftain": "Tribute 2: At least 1 Lunar.", // Silverglow Ape Chieftain
  "ravenous_sandshark": "Tribute 2: At least 1 Desert.", // Ravenous Sandshark

  // ---- Arena of Champions ----
  "chariot_engineer": "Basic Unit.", // Chariot Engineer
  "reliable_siege_engineer": "Basic Unit.", // Reliable Siege Engineer
  "skyship_travel_organizer": "Basic Unit.", // Skyship Travel Organizer
  "heavy_machine_operator": "Basic Unit.", // Heavy Machine Operator
  "solid_bunker": "Promote an Engineer.", // Solid Bunker

  // ---- Deepest Woods ----
  "avatar_of_rolling_plains": "Tribute 3: At least 1 Plant + 1 Warden.", // Avatar of Rolling Plains
};
