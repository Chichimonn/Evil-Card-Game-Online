import { CardAbility, CardItem, CardPassive } from '../types/card';

/**
 * Cards that only exist in story mode (storyOnly). They are part of the card data, so everything that works on a card by
 * its id works on them (matches, story characters, art in public/assets/art/story-mode), but the main game never lists
 * them: not in the Card Gallery, the Deckbuilder, deck choices or the Endless computer's units (see playableCardList in
 * App and getTokenGalleryCards).
 */
const card = (id: string, name: string, hp: number, passives: CardPassive[], abilities: CardAbility[], artFile = id): CardItem => ({
  id,
  name,
  type: 'unit',
  basic: true,
  storyOnly: true,
  reinforce: { mode: 'basic' },
  hp,
  ap: 2,
  art: `art/story-mode/${artFile}.png`,
  passives,
  abilities
});

export const STORY_TOKENS: CardItem[] = [
  {
    id: 'wooden_wall',
    name: 'Wooden Wall',
    type: 'token',
    storyOnly: true,
    hp: 8,
    ap: 0,
    isWall: true,
    art: 'art/story-mode/wooden_wall.png',
    passives: [],
    abilities: []
  }
];

/** Characters with no card of their own, who are only met in conversations and shops. */
export const STORY_PEOPLE: CardItem[] = [
  { id: 'gold_hungry_dweller', name: 'Gold-Hungry Dweller', type: 'unit', storyOnly: true, hp: 0, ap: 0, art: 'art/story-mode/gold_hungry_dweller.png', passives: [], abilities: [] },
  { id: 'fortune_teller', name: 'Fortune Teller', type: 'unit', storyOnly: true, hp: 0, ap: 0, art: 'art/story-mode/fortune-teller.png', passives: [], abilities: [] },
  { id: 'bulletin_board', name: 'Trading Post', type: 'unit', storyOnly: true, hp: 0, ap: 0, art: 'art/story-mode/bulletin_board.png', passives: [], abilities: [] },
  { id: 'bizarre_clerk', name: 'Bizarre Clerk', type: 'unit', storyOnly: true, hp: 0, ap: 0, art: 'art/story-mode/bizarre-clerk.png', passives: [], abilities: [] }
];

export const STORY_CARDS: CardItem[] = [
  card(
    'training_fighter',
    'Training Fighter',
    16,
    [
      {
        id: 'nervous_blows',
        name: 'Nervous Blows',
        trigger: 'static',
        text: "This unit's attacks deal 1 damage less per hit if it has already dealt damage this turn.",
        effects: [{ type: 'damageBonus', appliesTo: 'ownAttacks', amount: -1, scope: 'allHits', if: 'self.dealtDamageThisTurn' }]
      }
    ],
    [
      {
        id: 'training_whacks',
        name: 'Training Whacks',
        cost: 1,
        tags: ['melee'],
        text: 'Deals 2 damage. Hits twice.',
        effects: [{ type: 'damage', amount: 2, hits: 2 }]
      },
      {
        id: 'wooden_fury',
        name: 'Wooden Fury',
        cost: 1,
        tags: ['melee'],
        limits: { oncePerTurn: true },
        text: 'Deals 6 damage. Use only once per turn.',
        effects: [{ type: 'damage', amount: 6, hits: 1 }]
      }
    ]
  ),
  card(
    'peasant_fighter',
    'Peasant Fighter',
    16,
    [
      {
        id: 'tattered_helmet',
        name: 'Tattered Helmet',
        trigger: 'static',
        text: 'If this unit is damaged, it deals 1 damage less on the first hit of each attack.',
        effects: [{ type: 'damageBonus', appliesTo: 'ownAttacks', amount: -1, scope: 'firstHit', if: 'self.hasDamage' }]
      }
    ],
    [
      {
        id: 'scrappy_combo',
        name: 'Scrappy Combo',
        cost: 1,
        tags: ['melee'],
        limits: { oncePerTurn: true },
        text: 'Deals 3 damage. Hits twice. Use only once each turn.',
        effects: [{ type: 'damage', amount: 3, hits: 2 }]
      },
      {
        id: 'fake_out',
        name: 'Fake Out',
        cost: 1,
        tags: ['melee'],
        text: 'Deals 2 damage. Armour up to 3.',
        effects: [
          { type: 'damage', amount: 2, hits: 1 },
          { type: 'armour', target: 'self', upTo: 3 }
        ]
      }
    ],
    'peasant-fighter'
  ),
  card(
    'coward_knight',
    'Coward Knight',
    19,
    [
      {
        id: 'defeatist_mentality',
        name: 'Defeatist Mentality',
        trigger: 'static',
        text: 'If this unit is damaged, it can only gain a maximum of 3 armour per turn.',
        effects: [{ type: 'limitArmourGain', target: 'self', maxPerTurn: 3, if: 'self.hasDamage' }]
      }
    ],
    [
      {
        id: 'craven_shield',
        name: 'Craven Shield',
        cost: 1,
        text: 'Armour up to 5.',
        effects: [{ type: 'armour', target: 'self', upTo: 5 }]
      },
      {
        id: 'sword_of_artifice',
        name: 'Sword of Artifice',
        cost: 1,
        tags: ['melee'],
        text: 'Deals 4 damage.',
        effects: [{ type: 'damage', amount: 4, hits: 1 }]
      }
    ]
  ),
  card(
    'braggart_knight',
    'Braggart Knight',
    18,
    [
      {
        id: 'distracted_by_ego',
        name: 'Distracted by Ego',
        trigger: 'static',
        text: 'If this unit has already used an attack this turn, the next time it uses that attack this turn, it deals 2 damage less on the first hit.',
        effects: [{ type: 'damageBonus', appliesTo: 'ownAttacks', amount: -2, scope: 'firstHit', if: 'thisAbilityUsedEarlierThisTurn' }]
      }
    ],
    [
      {
        id: 'cool_combo',
        name: 'Cool Combo',
        cost: 1,
        tags: ['melee'],
        text: 'Deals 3 damage. Armour up to 4.',
        effects: [
          { type: 'damage', amount: 3, hits: 1 },
          { type: 'armour', target: 'self', upTo: 4 }
        ]
      },
      {
        id: 'awesome_stab',
        name: 'Awesome Stab',
        cost: 1,
        tags: ['melee'],
        text: 'Deals 4 damage.',
        effects: [{ type: 'damage', amount: 4, hits: 1 }]
      }
    ]
  ),
  card(
    'foolish_mage',
    'Foolish Mage',
    14,
    [
      {
        id: 'dull_twinkle',
        name: 'Dull Twinkle',
        trigger: 'self.takesDamage',
        text: 'When this unit takes damage, it armours up to 1.',
        effects: [{ type: 'armour', target: 'self', upTo: 1 }]
      }
    ],
    [
      {
        id: 'pyrite_pistol',
        name: 'Pyrite Pistol',
        cost: 1,
        range: [1, 3],
        rangeText: '1-3',
        target: 'unit',
        text: 'Deals 3 damage.',
        effects: [{ type: 'damage', amount: 3, hits: 1 }]
      },
      {
        id: 'shiny_offense',
        name: 'Shiny Offense',
        cost: 2,
        range: [1, 3],
        rangeText: '1-3',
        target: 'unit',
        text: 'Deals 8 damage. This unit armours up to 1.',
        effects: [
          { type: 'damage', amount: 8, hits: 1 },
          { type: 'armour', target: 'self', upTo: 1 }
        ]
      }
    ]
  ),
  card(
    'show_off_mage',
    'Show-Off Mage',
    13,
    [
      {
        id: 'dumb_luck',
        name: 'Dumb Luck',
        trigger: 'static',
        text: 'The first time this unit takes damage each turn, reduce that damage by 1.',
        effects: [{ type: 'reduceDamage', target: 'self', amount: 1, from: 'any', per: 'attack', if: 'self.firstDamageThisTurn' }]
      }
    ],
    [
      {
        id: 'firecracker',
        name: 'Firecracker',
        cost: 1,
        range: [1, 2],
        rangeText: '1-2',
        target: 'unit',
        text: 'This attack deals 1 damage less for each time it was already used this turn. Deals 5 damage. This unit takes 1 damage.',
        effects: [
          { type: 'damage', amount: 5, hits: 1, modifiers: [{ addAmount: { perPreviousUseThisTurn: -1 } }] },
          { type: 'damage', target: 'self', amount: 1, hits: 1 }
        ]
      },
      {
        id: 'magical_potion',
        name: 'Magical Potion',
        cost: 2,
        target: 'self',
        text: 'Choose this unit or a friendly surrounding unit. That unit heals up to 4 damage.',
        effects: [{ type: 'heal', target: 'selfOrSurroundingFriendly', amount: 4 }]
      }
    ]
  ),
  card(
    'shoddy_engineer',
    'Shoddy Engineer',
    18,
    [],
    [
      {
        id: 'build_barrier',
        name: 'Build Barrier',
        cost: 1,
        range: [1, 1],
        rangeText: '1',
        target: 'emptyTile',
        targetText: 'empty surrounding tile',
        text: 'If you have no Wooden Wall token in play, create one on an empty surrounding tile (it is a token with 8HP, 0AP, and no abilities).',
        effects: [{ type: 'createToken', token: 'wooden_wall', tile: 'chosenEmptySurrounding', if: 'noFriendlyToken:wooden_wall' }]
      },
      {
        id: 'shoddy_reinforcement',
        name: 'Shoddy Reinforcement',
        tagNote: 'Only Target a Wooden Wall',
        cost: 1,
        range: [1, 1],
        rangeText: '1',
        target: 'obstructingWall',
        targetToken: 'wooden_wall',
        targetText: 'only target a Wooden Wall',
        text: 'The target unit gains 3 armour to a limit of 9 armour.',
        effects: [{ type: 'armour', target: 'target', amount: 3, cap: 9 }]
      },
      {
        id: 'combat_wrench',
        name: 'Combat Wrench',
        cost: 1,
        tags: ['melee'],
        text: 'Deals 4 damage.',
        effects: [{ type: 'damage', amount: 4, hits: 1 }]
      }
    ]
  )
];
