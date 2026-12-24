import type { StoryLevel, StoryLine, StoryMap } from './story';
import type { StoryTown } from './storyTown';
import { DESERT_BACKGROUND, DUSK_BACKGROUND, OASIS_BACKGROUND, TENT_BACKGROUND, TOWN_BACKGROUND, TOWN_NIGHT_BACKGROUND } from './storyBackgrounds';
import { pack } from './storyPacks';
import type { StoryArena } from './storyArena';
import type { StoryShop } from './storyShop';

// The chapter's opening, at whichever place the player starts (D1 or J1). It's only a conversation.
const ARRIVAL: StoryLine[] = [
  { speaker: 'peasant_fighter', text: 'Looks like we made it!' },
  { speaker: 'training_fighter', text: 'Phew!' },
  { speaker: 'braggart_knight', text: 'I wasn’t scared.' },
  { speaker: 'coward_knight', text: 'I was.' },
  { speaker: 'wooden_wall', text: '(Buddy, we know…)' },
  { speaker: 'braggart_knight', text: 'Buddy, we know…' },
  { speaker: 'wooden_wall', text: '…' },
  { speaker: 'peasant_fighter', text: 'We all did a great job. You included, Coward Knight.' },
  { speaker: 'coward_knight', text: 'Is that just my name now?' },
  { speaker: 'drakerider_paladin', side: 'right', text: 'So you made it this far…' },
  { speaker: 'coward_knight', text: 'AHH!' },
  { speaker: 'shoddy_engineer', text: 'Where do you guys keep coming from? How many of you does the king have?' },
  { speaker: 'drakerider_paladin', text: 'He doesn’t- Three. There are three of us. Remember how there’s only ever allowed to be three of anyone?' },
  { speaker: 'foolish_mage', text: 'Oh yeah…' },
  { speaker: 'drakerider_paladin', text: 'Listen, you’ve met my 2 brothers. Drakerider Paladin 1 is a real piece of work. Loyalist and all. The other 2 of us just kind of do our jobs.' },
  { speaker: 'drakerider_paladin', text: 'You don’t know freedom until you have a mount you can fly away on, trust me.' },
  { speaker: 'drakerider_paladin', text: 'But you are a real sorry lot, you know that? I recommend some more training if you intend to keep surviving out here.' },
  { speaker: 'training_fighter', text: 'I like training!' },
  { speaker: 'braggart_knight', text: 'I don’t need training!' },
  { speaker: 'training_fighter', text: 'Yes, you do!' },
  { speaker: 'drakerider_paladin', text: 'All of you do. Once you’ve seen enough battle, each of you can level up and become a good card like the rest of us. A basic card still, but one worth playing in the main game.' },
  { speaker: 'training_fighter', text: 'Cards? Main game?' },
  { speaker: 'drakerider_paladin', text: 'I know you guys don’t know a lot yet. From here on, the king’s forces won’t be after you.' },
  { speaker: 'foolish_mage', text: 'They won’t?' },
  { speaker: 'drakerider_paladin', text: 'No! They have far bigger fish to fry. The plateau where the royal capital sits is beset on all sides.' },
  { speaker: 'show_off_mage', text: 'Because they keep stealing food from people like us?' },
  { speaker: 'drakerider_paladin', text: 'No! Do you even know what the king is?' },
  { speaker: 'show_off_mage', text: 'A jerk?' },
  { speaker: 'drakerider_paladin', text: 'No! I mean, yes. But no! He’s a shapeshifter, you dolt!' },
  { speaker: 'braggart_knight', text: 'A what?' },
  { speaker: 'drakerider_paladin', text: 'You heard me. The rebel armies are all making a play at the capital now. Everyone wants in. No human but the staunchest of loyalists will stand by that freak of nature! Not even me!' },
  { speaker: 'coward_knight', text: 'So? What are we supposed to do?' },
  { speaker: 'braggart_knight', text: 'The same as anyone does! Glory! Adventure!' },
  { speaker: 'coward_knight', text: 'Ugh, not this again.' },
  { speaker: 'training_fighter', text: 'You must’ve become a knight for something!' },
  { speaker: 'drakerider_paladin', text: 'Braggart Knight is right. But you won’t last long unless you know the basics of war.' },
  { speaker: 'drakerider_paladin', text: 'Try setting your army (deck) up to deploy units with 3 or more AP.' },
  { speaker: 'foolish_mage', text: 'AP?' },
  { speaker: 'show_off_mage', text: 'The stuff we use magic with? Hello?' },
  { speaker: 'training_fighter', text: 'My teacher says AP is the source of everything we do.' },
  { speaker: 'drakerider_paladin', text: 'Right! And the more AP, the bigger of a turn you can take.' },
  { speaker: 'coward_knight', text: 'But what will we do if there’s a scary enemy near us?' },
  { speaker: 'drakerider_paladin', text: 'Use the Tag Team action with a unit of 3AP or more. It will let another unit take action during your active unit’s turn.' },
  { speaker: 'coward_knight', text: 'Thanks! I’ll use it to run away.' },
  { speaker: 'braggart_knight', text: 'If you can!' },
  { speaker: 'drakerider_paladin', text: 'I have to go. It’s not a good look to be talking with rebels.' },
  { speaker: 'braggart_knight', text: 'Rebels?' },
  { speaker: 'drakerider_paladin', text: 'That’s what you are now. Never stop fighting.' },
  { speaker: 'drakerider_paladin', text: 'Even if you do, someone or another will come bring the fight to you.' },
  { speaker: 'drakerider_paladin', text: 'To continue in this world is to be strong.' },
  { leave: ['drakerider_paladin'], text: '' }
];

const J2: StoryLine[] = [
  { speaker: 'training_fighter', text: 'Hey, the trees aren’t so thick here! Come check out this cave along the mountainside!' },
  { speaker: 'surveying_sage', side: 'right', text: 'Don’t go inside! There’s a fierce creature in there.' },
  { speaker: 'foolish_mage', text: 'OOO! What kind?' },
  { speaker: 'braggart_knight', text: 'Can we tame it?' },
  { speaker: 'coward_knight', text: 'Oh brother…' },
  { speaker: 'braggart_knight', text: 'LEEEEEE RRRR-' },
  { speaker: 'coward_knight', text: 'Oy! Don’t go in there!' },
  { speaker: 'lumbering_treeback', side: 'right', text: 'Roar!' },
  { speaker: 'coward_knight', text: 'AHH!' },
  { speaker: 'peasant_fighter', text: 'You gotta stop doing that, man.' },
  { speaker: 'shoddy_engineer', text: 'At least it came outside. Do tortoises even make that sound?' }
];

const R1: StoryLine[] = [
  {
    speaker: 'peasant_fighter',
    text: 'Okay, I guess we don’t need to go through the sand after all.',
    startedAt: { J1: 'Okay, I guess we don’t need to go through the jungle after all.' }
  },
  { speaker: 'training_fighter', text: 'Hey, there’s one of those wooden things!' },
  { speaker: 'peasant_fighter', text: 'Who knows the symbols?' },
  { speaker: 'braggart_knight', text: 'The symbols?' },
  { speaker: 'foolish_mage', text: 'What symbols?' },
  { speaker: 'show_off_mage', text: 'The words, you dummy. It’s a sign!' },
  { speaker: 'foolish_mage', text: 'Ohhhhh! Why didn’t you say so? Here, I can read it.' },
  { speaker: 'foolish_mage', text: '…' },
  { speaker: 'wooden_wall', text: '…' },
  { speaker: 'show_off_mage', text: 'Is there a probl-' },
  { speaker: 'foolish_mage', text: 'MAH! JIH! SH! INZ!' },
  { speaker: 'show_off_mage', text: 'Oh dear.' },
  { speaker: 'crossroads_signkeeper', side: 'right', text: 'There’s a magician’s tent that way! That’s what the sign says!' },
  { speaker: 'show_off_mage', text: 'Thank you, man, because I was being so patient there.' },
  { speaker: 'crossroads_signkeeper', text: 'You’re welcome! Now hurry along. Only a warden like me is safe to linger on the roadside.' },
  { speaker: 'illusion_mage', side: 'right', text: 'Welcome!', leave: ['crossroads_signkeeper'], gives: [{ cardId: 'illusion_mage', count: 1 }] }
];

const J5: StoryLine[] = [
  { speaker: 'training_fighter', text: 'Hold on.' },
  { speaker: 'peasant_fighter', text: 'What is it?' },
  { speaker: 'training_fighter', text: '…' },
  { speaker: 'training_fighter', text: '…must’ve been the wind.' },
  { speaker: 'coward_knight', text: 'Does anyone see those two yellow lights?' },
  { speaker: 'shoddy_engineer', text: 'Right there!' },
  { speaker: 'show_off_mage', text: 'That’s not coming from me.' },
  { speaker: 'foolish_mage', text: 'Me neither.' },
  { speaker: 'jungle_stalker', side: 'right', text: '…' }
];

const J6: StoryLine[] = [
  { speaker: 'shoddy_engineer', text: 'Did you guys hear that?' },
  { speaker: 'training_fighter', text: 'Hear what?' },
  { speaker: 'show_off_mage', text: 'I didn’t.' },
  { speaker: 'rainforest_canopy_avatar', side: 'right', name: '???', outline: true, text: '…' },
  { speaker: 'shoddy_engineer', text: 'That’s just the thing. It’s a little too quiet here.' },
  { speaker: 'coward_knight', text: 'Isn’t that a good thing?' },
  { speaker: 'wooden_wall', text: '…' },
  { speaker: 'rainforest_canopy_avatar', text: 'RIBBIT!' },
  { speaker: 'coward_knight', text: 'RUN!' },
  { speaker: 'training_fighter', with: ['show_off_mage', 'braggart_knight'], text: 'FIGHT!' }
];

const J7: StoryLine[] = [
  { speaker: 'peasant_fighter', text: 'Anyone else getting awful flies on them?' },
  { speaker: 'shoddy_engineer', text: 'No! Eww.' },
  { speaker: 'training_fighter', text: 'The bugs are not so bad here. Other parts of the woods were worse.' },
  { speaker: 'peasant_fighter', text: 'Really? I’m even getting an awful smell!' },
  { speaker: 'shoddy_engineer', text: 'Are you sure you didn’t sh-', cutOff: true },
  { speaker: 'coward_knight', text: 'AGH! Look! What is that?' },
  { speaker: 'putrid_ooze', side: 'right', text: 'Blurhghrulurghrulrgle *buzzing of flies*' },
  { speaker: 'braggart_knight', text: 'En garde!' }
];

const J8: StoryLine[] = [
  { speaker: 'peasant_fighter', text: 'Look! A fairy!' },
  { speaker: 'lucrative_fairy', side: 'right', text: 'Indeed, traveller. We guard this fountain.' },
  { speaker: 'bolstering_fairy', side: 'right', text: 'But there are creatures here! Fearsome ones!' },
  { speaker: 'lucrative_fairy', text: 'Help us!' },
  {
    speaker: 'coward_knight',
    text: 'Well? We can’t be taking on any extra fearsome creatures, can we?',
    choices: [
      { label: 'Yes', lines: [{ speaker: 'braggart_knight', text: 'Of course we can! To battle!' }] },
      { label: 'No', declines: true, lines: [{ speaker: 'braggart_knight', text: 'Are you sure we shouldn’t have helped them?' }] }
    ]
  }
];

const J9: StoryLine[] = [
  { speaker: 'shoddy_engineer', text: 'Ahh, the jungle.' },
  { speaker: 'training_fighter', text: 'What do you mean?' },
  { speaker: 'braggart_knight', text: 'Yeah! What do you know about the jungle anyway?' },
  { speaker: 'shoddy_engineer', text: 'Lots of stuff!' },
  { speaker: 'foolish_mage', text: 'Oh brother…' },
  { speaker: 'show_off_mage', text: 'What? Afraid you might learn something?' },
  { speaker: 'peasant_fighter', text: 'I think the jungle heat is starting to get to us.' },
  { speaker: 'plant_knight', side: 'right', text: 'I thought I warned you not to come here!' },
  // (she did, on the jungle's road in: those who came by the desert haven't met her)
  { speaker: 'shoddy_engineer', text: 'What? Lady, we’ve never met.', unlessDone: 'intro_10' },
  { speaker: 'plant_mage', side: 'right', text: 'Begone, interlopers!' },
  { speaker: 'noxious_plant', side: 'right', text: '*aggressive plant noises*' },
  { speaker: 'training_fighter', text: 'C’mon gang, we can take these green jerks!' },
  { speaker: 'coward_knight', text: 'Are you sure?' }
];

// Packs of Wrath of the Elements for the jungle: the rest of that set is ice and fire
const MOSTLY_PLANTS = { classes: ['Frozen', 'Flaming'], times: 2 };

// (The Crossroads Signkeeper is met here and elsewhere: see storyMeetings)
const S1: StoryLine[] = [
  { speaker: 'crossroads_signkeeper', side: 'right', text: 'Travellers! You’ve made it far!' },
  { speaker: 'peasant_fighter', text: 'Hey! Don’t we usually get the first word in?' },
  { speaker: 'crossroads_signkeeper', text: 'Unfortunately, fine travellers, there is no road left to travel beyond this point.' },
  { speaker: 'crossroads_signkeeper', text: 'Of course, you can pave one or, like, bushwhack or something, if you really want.' },
  { speaker: 'crossroads_signkeeper', text: 'I don’t actually care that much…' },
  { speaker: 'warden_mage', side: 'right', text: 'No! Go no further!' },
  { speaker: 'crossroads_signkeeper', text: 'Huh? Dude, it’s fine.' },
  { speaker: 'warden_mage', text: 'No! We mustn’t allow them!' },
  { speaker: 'crossroads_signkeeper', text: 'This guy does not work with me.' }
];

const D3: StoryLine[] = [
  { speaker: 'peasant_fighter', text: 'I like sand!' },
  { speaker: 'training_fighter', text: 'You always say that…' },
  { speaker: 'foolish_mage', text: 'I do too!' },
  { speaker: 'show_off_mage', text: '(Hehehe, probably as a food group!)' },
  { speaker: 'braggart_knight', text: 'I can handle any challenge!' },
  { speaker: 'coward_knight', text: 'The armour is nice and warm.' },
  { speaker: 'shoddy_engineer', text: 'Let’s keep moving, guys.' },
  { speaker: 'wooden_wall', text: '…' },
  { speaker: 'desert_scarab', side: 'right', text: '(Not so fast!)' },
  { speaker: 'desert_scorpion', side: 'right', text: '(Just wait ’til I come over and sting you!)' },
  { speaker: 'desert_scarab', text: '(Yo, we’re aura farming!)' },
  { speaker: 'desert_scorpion', text: '(BAP! BAP! Sting ’em like BAP! Venom all in ’em! BAP!)' },
  { speaker: 'desert_scarab', text: '(Grrrrrtttttt!)' },
  { speaker: 'desert_scorpion', text: '(BOP BOP BOP!)' },
  { speaker: 'coward_knight', text: 'Guys, aren’t those bugs kind of big?' },
  { speaker: 'training_fighter', text: 'It’s almost like they’re saying something to us…' }
];

const D7: StoryLine[] = [
  { speaker: 'braggart_knight', text: 'Look! A cave!' },
  { speaker: 'gold_hungry_dweller', side: 'right', text: 'Adventurers! Spare any gold? I’ve wares the likes of which nobody else can sell you!' }
];

const S3: StoryLine[] = [
  { speaker: 'peasant_fighter', text: 'Ah! A town!' },
  { speaker: 'braggart_knight', text: 'Perfect place to spend our hard-earned cash!' },
  { speaker: 'foolish_mage', text: 'You can say that again.' },
  { speaker: 'cutthroat_assassin', side: 'right', text: 'Say what now?' },
  { speaker: 'cutthroat_assassin', text: '', takesGold: true },
  { speaker: 'cutthroat_assassin', text: 'I’ll be having that then.' },
  { speaker: 'show_off_mage', text: 'Thanks a lot, guys.' },
  { speaker: 'braggart_knight', text: 'What? These guys are no trouble.' },
  { speaker: 'twinaxe_plunderer', side: 'right', text: 'Oh yeah?' },
  { speaker: 'musket_plunderer', side: 'right', text: 'We’ll show them!' }
];

const D4: StoryLine[] = [
  { speaker: 'training_fighter', text: 'Do you guys think it’s safe to be crossing the open desert like this?' },
  { speaker: 'braggart_knight', text: 'Why not?' },
  { speaker: 'ravenous_sandshark', side: 'right', name: '???', outline: true, text: '…' },
  { speaker: 'wooden_wall', text: '(How am I even travelling with these guys?)' },
  { speaker: 'wooden_wall', text: '…' },
  { speaker: 'coward_knight', text: 'Don’t you guys know not to say stuff like that by now?' },
  { speaker: 'braggart_knight', text: 'No, that’s what we say to you.' },
  { speaker: 'ravenous_sandshark', text: 'RAWR!' },
  { speaker: 'braggart_knight', with: ['coward_knight', 'training_fighter'], text: 'AHH!' },
  { speaker: 'wooden_wall', text: '…' },
  { speaker: 'desert_fighter', side: 'right', text: 'Oh shush!' },
  { speaker: 'desert_mage', side: 'right', text: 'You guys practically asked for it!' }
];

const D8: StoryLine[] = [
  { text: 'To your newfound warband’s great surprise, you find no enemies here.' },
  { text: 'Instead, just near the edge of your view, there is a giant coliseum. Anyone would see it there in the distance.' },
  { text: 'If you veer north, the coliseum lies at the edge of the wasteland. But there is a way around.' },
  { speaker: 'training_fighter', text: 'Guys, I think I see a coliseum over there! At the edge of the wasteland!' },
  { speaker: 'peasant_fighter', text: 'Your sword is made of wood, dude. I have a rake. Think they’ll arm us better?' },
  { speaker: 'coward_knight', text: 'We could go around, if we don’t want to attract attention.' },
  { speaker: 'sandcroc_jockey', side: 'right', text: 'Might be a smart plan.' },
  { speaker: 'peasant_fighter', text: 'Who are you?' },
  { speaker: 'sandcroc_jockey', text: 'I come from a distant place full of grass. Fought since I was a young boy, always with shorts, rain, snow or shine.' },
  { speaker: 'show_off_mage', text: 'Much rain around here?' },
  {
    speaker: 'sandcroc_jockey',
    text: 'Tell you what. I was just headed to the coliseum. Tag along? Unless you’ve thought better of it.',
    choices: [
      { label: 'Yes', lines: [], goesTo: 'R3' },
      { label: 'No', lines: [{ speaker: 'sandcroc_jockey', text: 'That’s a shame!' }], declines: true }
    ]
  }
];

const D9: StoryLine[] = [
  { speaker: 'crimson_dusk_avatar', side: 'right', text: 'Stop right there!' },
  { speaker: 'braggart_knight', text: 'Hail, serpent rider.' },
  { speaker: 'peasant_fighter', text: 'Let’s tread lightly here.' },
  {
    speaker: 'crimson_dusk_avatar',
    text: 'Are you challengers?',
    choices: [
      { label: 'Yes', lines: [{ speaker: 'crimson_dusk_avatar', text: 'You might be worthy yet! Come on then!', background: DUSK_BACKGROUND }] },
      {
        label: 'No',
        declines: true,
        lines: [
          { speaker: 'crimson_dusk_avatar', text: 'Phew. I mean, I had hoped for challengers, but honestly, I’m exhausted.' },
          { speaker: 'braggart_knight', text: '(Really?)' },
          { speaker: 'wooden_wall', text: '(Tell me about it, man!)' },
          { speaker: 'training_fighter', text: 'You’re not going to follow and kill us, are you?' },
          { speaker: 'crimson_dusk_avatar', text: 'No. I’ll be right here again if you change your mind.' }
        ]
      }
    ]
  }
];
const D9_WON: StoryLine[] = [
  { speaker: 'crimson_dusk_avatar', side: 'right', text: 'Take a moment and admire the setting sun, travellers. The crimson dusk favours you too.' }
];

const D10: StoryLine[] = [
  { speaker: 'master_of_weather', side: 'right', text: 'Well met, travellers.' },
  { speaker: 'peasant_fighter', text: 'Where are we?' },
  { speaker: 'master_of_weather', text: 'This is my oasis. You’re welcome to stay here. But absolutely no fighting is permitted.' },
  {
    speaker: 'master_of_weather',
    text: 'You aren’t the violent sort of travellers though, are you?',
    choices: [
      { label: 'Yes', lines: [] },
      {
        label: 'No',
        lines: [
          {
            speaker: 'master_of_weather',
            text: 'Nor are you the kind who lie, right?',
            choices: [
              { label: 'Yes', lines: [{ speaker: 'master_of_weather', text: 'Why even lie if you just admit it within 2 seconds?' }] },
              {
                label: 'No',
                lines: [{ speaker: 'master_of_weather', text: 'Alright, I’ll trust you. Go on in peace.' }],
                settles: {
                  cards: [
                    { cardId: 'illusion_sage', count: 1 },
                    { cardId: 'master_of_disguise', count: 1 }
                  ]
                }
              }
            ]
          }
        ]
      }
    ]
  }
];

const D13: StoryLine[] = [
  { speaker: 'training_fighter', text: 'Ahh, what a peacef-', cutOff: true },
  { speaker: 'barbarian_tyrant', side: 'right', text: 'Lemme see your hands, intruders!' },
  { speaker: 'halberd_fighter', side: 'right', text: 'Yeah!' },
  { speaker: 'crossbow_fighter', side: 'right', text: 'Get lost!' },
  { speaker: 'barbarian_tyrant', text: 'Guys, I’m the one who does the talking. See? Crown?' },
  { speaker: 'halberd_fighter', with: ['crossbow_fighter'], text: '…' },
  { speaker: 'training_fighter', text: 'Seemed I could barely get a word in this ti-', cutOff: true },
  { speaker: 'barbarian_tyrant', text: 'Prepare for battle!' }
];
const D13_WITH_THE_AVATAR: StoryLine[] = [
  { speaker: 'training_fighter', text: 'Ahh, what a peaceful trip through the valley.' },
  { speaker: 'peasant_fighter', text: 'Remember our rule?' },
  { speaker: 'crimson_dusk_avatar', text: 'What rule?' },
  {
    speaker: 'training_fighter',
    text: 'I mean, normally if one of us says something like that, there are enemies around ready to make us regret it.'
  },
  { speaker: 'wooden_wall', side: 'right', text: '(Allow me to perform for you the cry of my people:)' },
  { speaker: 'wooden_wall', text: '…' },
  { speaker: 'barbarian_tyrant', side: 'right', quiet: true, text: 'Nope. I’m not going to show myself. That snake is too damn big.' }
];

// (the lancer is still some way off on her first line)
const R8: StoryLine[] = [
  { speaker: 'braggart_knight', text: 'JEEEZ, we make these fights look easy, don’t we?' },
  { speaker: 'wooden_wall', text: '(Definitely not. I’m getting my ass beat out here, bro.)' },
  { speaker: 'show_off_mage', text: 'You can say that again! Starting to feel like a piece of cake.' },
  { speaker: 'training_fighter', text: 'We still have a lot to learn, team.' },
  { speaker: 'flaming_salamander#1', side: 'right', text: '…' },
  { speaker: 'braggart_knight', text: 'Hello? Can we help you?' },
  { speaker: 'flaming_salamander#2', side: 'right', text: '…' },
  { speaker: 'peasant_fighter', text: 'Didn’t your mama ever tell you it’s rude to stare?' },
  { speaker: 'flaming_salamander#1', text: '…' },
  { speaker: 'flaming_lancer', side: 'right', quiet: true, text: 'What is it, boy?' },
  { speaker: 'flaming_lancer', text: '*huff* *huff* *huff*' },
  { speaker: 'flaming_lancer', text: 'This jet lance sure is heavy.' },
  { speaker: 'flaming_lancer', text: 'You there. You’re disturbing my salamanders.' },
  { speaker: 'braggart_knight', text: 'Us? Your salamanders are giving us a hard time, sir.' },
  { speaker: 'flaming_lancer', text: 'It’s actually madam, thank you very much. Can’t you tell from my voice?' },
  { speaker: 'braggart_knight', text: '(No, tbh…)' },
  { speaker: 'training_fighter', text: '(Me neither, bro…)' },
  { speaker: 'show_off_mage', text: '(Are we sharing the same headspace right now?)' },
  { speaker: 'coward_knight', text: 'Apologies, madam!' },
  { speaker: 'flaming_lancer', text: 'Well, even if you have manners, your companions still need to be taught.' }
];

// (R10: what a wall may say in place of nothing)
const WALL_TALK = {
  chance: 0.2,
  texts: ['I’m interested in {}.', 'I like {}.'],
  subjects: ['astronomy', 'physics', 'engineering', 'mechanics', 'geography', 'social science', 'architecture']
};
const R10: StoryLine[] = [
  { speaker: 'peasant_fighter', text: 'Jeez, all this time on the road has sure made me hungry.' },
  { speaker: 'training_fighter', text: 'I could go for a melon.' },
  { speaker: 'show_off_mage', text: 'Me too! Even the magic potion bottle is running a little dry lately.' },
  { speaker: 'braggart_knight', text: 'I don’t feel a thing!' },
  { speaker: 'braggart_knight', text: '*stomach rumbling*' },
  { speaker: 'coward_knight', text: 'Sure, buddy.' },
  { speaker: 'shoddy_engineer', text: 'Guys? I think I see a campfire coming from over there.' },
  { speaker: 'training_fighter', text: 'We’re not just going to ambush them for supplies, are we?' },
  { speaker: 'obstructing_wall#1', side: 'right', byChance: WALL_TALK, text: '…' },
  { speaker: 'obstructing_wall#2', side: 'right', byChance: WALL_TALK, text: '…' },
  { speaker: 'obstructing_wall#3', side: 'right', byChance: WALL_TALK, text: '…' },
  { speaker: 'blistering_caldera_avatar', side: 'right', text: 'Who goes there?' },
  { speaker: 'peasant_fighter', text: 'We’re just travellers looking for supplies!' },
  { speaker: 'blistering_caldera_avatar', text: 'By order of the Blue Hand, the rightful heirs to this realm, you must turn back.' },
  { speaker: 'blistering_caldera_avatar', text: 'Take a few supplies for the road if you need them, but this is a warzone.' },
  { speaker: 'blistering_caldera_avatar', text: 'You’re lucky we just took this place from the Redbloods, or we’d have nothing to share.' },
  { speaker: 'foolish_mage', text: 'You’re not a Redblood?' },
  { speaker: 'blistering_caldera_avatar', text: 'Learned one, only such talk could betray your villainy. I am a Blue Hand commander!' },
  { speaker: 'braggart_knight', text: 'I don’t get it.' },
  { speaker: 'foolish_mage', text: 'Yeah! Me neither.' },
  { speaker: 'blistering_caldera_avatar', text: 'What? My allegiance?' },
  { speaker: 'braggart_knight', text: 'Yeah!' },
  { speaker: 'foolish_mage', text: 'No!' },
  { speaker: 'braggart_knight', text: 'Oh, well what was your question then? I thought it was ’cause he’s a red guy.' },
  { speaker: 'peasant_fighter', text: 'DUDE!' },
  { speaker: 'blistering_caldera_avatar', text: '*Visibly fuming*' },
  { speaker: 'show_off_mage', text: 'Why’d you say that?' },
  { speaker: 'braggart_knight', text: 'What?' },
  { speaker: 'blistering_caldera_avatar', text: 'Oh, just ’cause the lava is red? “Oh look, why does the Blue Hand person have red lava?”' },
  { speaker: 'blistering_caldera_avatar', text: 'WHAT COLOUR DO YOU WANT IT TO BE?' },
  { speaker: 'blistering_caldera_avatar', text: 'Y’know what? You’re NOT lucky it’s been a long fight.' },
  { speaker: 'blistering_caldera_avatar', text: 'We still have some AP left.' },
  { speaker: 'braggart_knight', text: 'Oh…' },
  { speaker: 'peasant_fighter', text: 'Yeah, c’mon man.' },
  { speaker: 'blistering_caldera_avatar', text: 'Get ’em, men!' },
  { speaker: 'flaming_mage#1', side: 'right', text: 'Fire!' },
  { speaker: 'flaming_mage#2', side: 'right', text: 'Literally!' }
];

const R15: StoryLine[] = [
  { speaker: 'peasant_fighter', text: 'Hey, these banners look cool!' },
  { speaker: 'training_fighter', text: 'We should tread carefully.' },
  { speaker: 'avatar_of_rolling_plains', side: 'right', text: 'Ho there, adventurers-on-the-road!' },
  { speaker: 'show_off_mage', text: 'What did you just call me?' },
  { speaker: 'training_fighter', text: 'Hey-' },
  { speaker: 'avatar_of_rolling_plains', text: 'This camp is home to the GREENHORNS! Behold our-' },
  { speaker: 'training_fighter', text: 'Pffffftttt!' },
  { speaker: 'braggart_knight', text: 'Hahahaha!' },
  { speaker: 'show_off_mage', text: 'The what?' },
  { speaker: 'avatar_of_rolling_plains', text: 'GREEN.' },
  { speaker: 'avatar_of_rolling_plains', text: 'HORNS.' },
  { speaker: 'training_fighter', text: '…' },
  { speaker: 'braggart_knight', text: '…should we?' },
  { speaker: 'avatar_of_rolling_plains', text: 'WHAT?' },
  { speaker: 'peasant_fighter', text: 'Noooo.' },
  { speaker: 'avatar_of_rolling_plains', text: 'Seriously? What is it?' },
  { speaker: 'show_off_mage', text: 'So you’re new to this?' },
  { speaker: 'avatar_of_rolling_plains', text: 'New to what?' },
  { speaker: 'braggart_knight', text: 'You’re a greenhorn.' },
  { speaker: 'avatar_of_rolling_plains', text: 'Yes.' },
  { speaker: 'training_fighter', text: 'This guy, man.' },
  { speaker: 'show_off_mage', text: 'I don’t think he knows.' },
  { speaker: 'wooden_wall', text: '…' },
  { speaker: 'avatar_of_rolling_plains', text: 'Well? Stop laughing and fight!' }
];

// (the second of the three Drakerider Paladins: the one who let them go, or whoever has taken over from him if he came along)
const R17: StoryLine[] = [
  { speaker: 'drakerider_paladin', side: 'right', text: 'Well, we finally meet again.' },
  { speaker: 'peasant_fighter', text: 'Hey, wait a second. Isn’t this one of our guys?', ifJoined: { cardId: 'drakerider_paladin' } },
  { speaker: 'drakerider_paladin#2', side: 'left', text: 'I’ve never met this guy before. Must be a new one.', ifJoined: { cardId: 'drakerider_paladin' } },
  { speaker: 'drakerider_paladin', text: 'And under better circumstances, I see! I’m free to let you go this time.' },
  { speaker: 'braggart_knight', text: 'Ha! Didn’t think we’d make it?' },
  { speaker: 'training_fighter', text: 'We’re a lot stronger than you think.' },
  { speaker: 'drakerider_paladin', text: 'We’ll see about that.' },
  { speaker: 'drakerider_paladin', text: 'The road up ahead will be dangerous. Every step of it.' },
  { speaker: 'drakerider_paladin', text: 'But I brought you some help.' },
  { speaker: 'show_off_mage', text: 'What? Feeling bad for us now after driving us from our village?' },
  { speaker: 'peasant_fighter', text: 'Hey, hear him out.' },
  { speaker: 'drakerider_paladin', text: 'You don’t fully understand the king yet.' },
  { speaker: 'drakerider_paladin', text: 'Neither do most people. But at this rate, maybe one day you will.' },
  { speaker: 'drakerider_paladin', text: 'Anyway, it’s not like I run his errands because I want to.' },
  { speaker: 'drakerider_paladin', text: 'Take this. Once again: You’ll need it for the road ahead.' },
  { leave: ['drakerider_paladin'], text: '' },
  { speaker: 'peasant_fighter', text: 'I’m just never sure how to feel about that guy…' }
];

const R18: StoryLine[] = [
  { speaker: 'siege_mammoth', side: 'right', text: '…' },
  { speaker: 'wooden_wall#2', side: 'right', text: '…' },
  { speaker: 'obstructing_wall', side: 'right', text: '(How can they call us both walls? Look at that sorry specimen…)' },
  { speaker: 'obstructing_wall', text: '…' },
  { speaker: 'show_off_mage', text: 'It looks like they’ve put up a blockade. There’s no way around but through.' },
  { speaker: 'siege_mammoth', text: 'Travellers! By order of the king, you must turn back!' },
  { speaker: 'braggart_knight', text: 'Yeah, yeah.' },
  { speaker: 'show_off_mage', text: 'Is that a talking elephant?' },
  { speaker: 'longbow_knight', side: 'right', text: 'I’m down here!' },
  { speaker: 'longbow_knight', text: 'Back off, or be swiftly vaporized by my longbow blast!' },
  { speaker: 'show_off_mage', text: 'Might wanna workshop that line there, pal.' },
  { speaker: 'foolish_mage', text: 'Try saying: I’m gonna hit you with my… SHINY OFFENSE!' },
  { speaker: 'show_off_mage', text: 'Buddy, that’s your attack.' },
  { speaker: 'foolish_mage', text: 'Oh, right…' },
  { speaker: 'siege_mammoth', text: 'Shut up and fight!' }
];

const S4: StoryLine[] = [
  { speaker: 'peasant_fighter', text: 'Ahh, sand between my toes.' },
  { speaker: 'training_fighter', text: 'For once, I agree…' },
  { speaker: 'braggart_knight', text: 'Look! A ship on the horizon.' },
  { speaker: 'show_off_mage', text: 'Over here! Over here!' },
  { speaker: 'show_off_mage', text: 'Want me to put a flare up, you guys?' },
  { speaker: 'foolish_mage', text: 'What kind of boat has tentacles?' },
  { speaker: 'training_fighter', text: 'Is this one of your jokes?' },
  { speaker: 'braggart_knight', text: 'I don’t think so. It’s getting closer!' },
  { speaker: 'octopod_titan', side: 'right', outline: true, text: '…' },
  { speaker: 'ocean_serpent#1', side: 'right', outline: true, text: '…' },
  { speaker: 'ocean_serpent#2', side: 'right', outline: true, text: '…' },
  { text: 'You can make out the outlines of some sea creatures, now gaining on you.' },
  { speaker: 'braggart_knight', text: 'Be on your guard, team!' }
];

const R19: StoryLine[] = [
  { speaker: 'peasant_fighter', text: 'I love a cool breeze!' },
  {
    speaker: 'show_off_mage',
    text: 'Okay, I would normally tell you to shut up about how nice some random weather element is, but I have to agree this time.'
  },
  { speaker: 'foolish_mage', text: 'I wonder if the wind is strong enough to hold me up…' },
  { speaker: 'eastern_storm_avatar', side: 'right', name: '???', outline: true, text: '…' },
  { speaker: 'cyclone', side: 'right', text: 'WHOOOWHOOOWHOWOOOWHOOOOSH' },
  { speaker: 'show_off_mage', text: 'Guys, is that a tornado?' },
  { speaker: 'shoddy_engineer', text: 'I think it’s actually a twiste-', cutOff: true },
  { speaker: 'cyclone', text: 'WHOOOWHOOOSH! WHOWOOOWHOOOOSH! WHOWOOOWHOOOOSH!' },
  { speaker: 'peasant_fighter', text: 'It’s getting closer!' },
  { speaker: 'eastern_storm_avatar', text: 'Foolish travellers!' },
  { speaker: 'braggart_knight', text: 'Who are you?' },
  { speaker: 'eastern_storm_avatar', text: 'On behalf of the Redbloods, taste our steel!' }
];

const D16: StoryLine[] = [
  { speaker: 'training_fighter', text: 'Looks like we’re almost through the desert!' },
  { speaker: 'crossroads_signkeeper', side: 'right', text: 'Well met, travellers!' },
  { speaker: 'peasant_fighter', text: 'What tidings?' },
  { speaker: 'crossroads_signkeeper', text: 'I don’t know how you ended up here, but this station has been abandoned for decades.' },
  { speaker: 'crossroads_signkeeper', text: 'Usually my job here is to turn people back, but this time we have a problem.' },
  { speaker: 'braggart_knight', text: 'What is it?' },
  { speaker: 'crossroads_signkeeper', text: 'The rocs this time. I’ve never seen them this angry.' },
  { speaker: 'crossroads_signkeeper', text: 'We need to restore order to this place. Something has enraged the giant birds.' },
  { speaker: 'coward_knight', text: 'Who says we need to help?' },
  { speaker: 'crossroads_signkeeper', text: 'Bro, I will actually hit you over the head with this sign. What if I just turned it, huh?' },
  { speaker: 'coward_knight', text: 'What do you mean?' },
  {
    speaker: 'crossroads_signkeeper',
    text: '“Oh yeah bro, the town’s that way, hahaha!” Whole time, boom, you’re going the wrong way.'
  },
  { speaker: 'training_fighter', text: 'Let’s just help…' },
  { speaker: 'braggart_knight', text: 'Agreed.' }
];

// (R3: said on every visit)
const ARENA_WELCOME: StoryLine[] = [
  { speaker: 'reliable_siege_engineer', side: 'right', text: 'Welcome to the Arena of Glory!' },
  { speaker: 'reliable_siege_engineer', text: 'Don’t worry, we don’t let the entertainers die out here.' },
  { speaker: 'reliable_siege_engineer', text: '(At least not usually. I think this bunch will be entertaining!)' },
  {
    speaker: 'reliable_siege_engineer',
    text: 'What do you say?',
    notice: 'Losing here does NOT end your run.',
    choices: [
      { label: 'Yes', lines: [{ speaker: 'braggart_knight', text: 'We’ll do it!' }] },
      {
        label: 'No',
        declines: true,
        lines: [
          { speaker: 'coward_knight', text: 'No thanks, we’re outta here.' },
          { speaker: 'reliable_siege_engineer', text: 'Hope you’ll change your mind. Come back every 5 levels!' },
          { speaker: 'training_fighter', text: 'What does he mean by that?' }
        ]
      }
    ]
  }
];
const WITH_THE_JOCKEY: StoryLine[] = [
  { speaker: 'sandcroc_jockey', text: 'Ahhh! The coliseum! Just look at it!' },
  { speaker: 'training_fighter', text: 'Excited to fight?' },
  { speaker: 'sandcroc_jockey', text: 'Fight? Look at the portcullis! The flying buttresses! The vomitorium! You’ll notice the tiered rows…' },
  { speaker: 'shoddy_engineer', text: '(Listening intently…)' },
  { speaker: 'braggart_knight', text: 'I thought you came here to feed that mount of yours, Sandcroc Jockey!' },
  {
    speaker: 'sandcroc_jockey',
    text: 'They don’t sell whole desert wildcat in the markets here, do they? Speaking of which, you can get all kinds of concessions in the…'
  },
  { speaker: 'braggart_knight', text: 'Oh brother…' },
  { speaker: 'shoddy_engineer', text: 'Shut up! I’m listening. Go on.' },
  { speaker: 'sandcroc_jockey', text: 'Anyways…' }
];
const R3: StoryLine[] = [
  ...WITH_THE_JOCKEY.map((line) => ({ ...line, ifJoined: { level: 'D8', cardId: 'sandcroc_jockey' } })),
  ...ARENA_WELCOME
];
const comingTo = (text: string): StoryLine[] => [
  { speaker: 'reliable_siege_engineer', side: 'right', text: 'Oh good, you’re awake.' },
  { speaker: 'reliable_siege_engineer', text }
];
const ARENA_OF_GLORY: StoryArena = {
  every: 5,
  again: ARENA_WELCOME,
  paid: comingTo('Here’s your prize money!'),
  unpaid: comingTo('You took a real beating in there.')
};

// (The road's two shops)
const ROAD_SHOP_ARRIVAL: StoryLine[] = [
  { speaker: 'peasant_fighter', text: 'There’s a shop up ahead!' },
  { speaker: 'bizarre_clerk', side: 'right', text: 'Welcome!' }
];
const ROAD_SHOP: StoryShop = {
  background: TENT_BACKGROUND,
  chance: { item: 'ornate_key', of: 0.05 },
  keeper: { id: 'bizarre_clerk', thanks: 'Thank you kindly!', thanksFor: { ornate_key: 'Woah! Alright, big boss! Appreciate it!' } }
};

const R11: StoryLine[] = [
  { speaker: 'peasant_fighter', text: 'Look, everyone! A town!' },
  { speaker: 'coward_knight', text: 'Do we go in?' },
  { speaker: 'training_fighter', text: 'Nobody’s after us anymore, remember?' },
  { speaker: 'training_fighter', text: 'Let’s go!' }
];
const MERCHANT_TOWN: StoryTown = {
  background: TOWN_BACKGROUND,
  night: TOWN_NIGHT_BACKGROUND,
  time: 2,
  welcome: 'You have time for 2 of these.',
  more: 'You have time for 1 more.',
  leave: 'Back to the map',
  places: { shop: 'Shop', tavern: 'Tavern', fortune: 'Fortune Teller', guild: 'Guild Hall', trade: 'Trading Post' },
  shop: { ...ROAD_SHOP, chance: undefined },
  tavern: {
    evening: [
      { speaker: 'braggart_knight', text: 'I say we drink to our good fortune! To the tavern!' },
      { text: 'Some time passes, and your party puts the “party” in… well, party.', background: TOWN_NIGHT_BACKGROUND },
      { speaker: 'strongarm_foe_wrangler', side: 'right', text: 'Okay, you buffoons, that’s enough!' }
    ],
    hit: 'Urgh!',
    foe: 'How you doin’, pal?',
    morning: 'You wake up after a strange night.',
    won: 'You find some stuff in your pocket that wasn’t there before.'
  },
  fortune: {
    keeper: 'fortune_teller',
    welcome: 'Welcome!',
    offer: 'AHH! So this is the fortune that caught your eye. Want me to tell you if it is yours? Only 10 gold coins!',
    told: 'Of course the fortune was yours, silly. It is already determined.',
    refused: 'Too bad! See you again soon!'
  },
  guild: [
    { text: 'There is a guild hall in this town, and outside is a bulletin board full of quests for adventurers.' },
    { speaker: 'shoddy_engineer', text: 'Oh boy! Let’s write down this location!' }
  ],
  trade: { keeper: 'bulletin_board' }
};

// The areas, by the letter their levels' ids start with: an "Onward!" tile is named after its own
const AREAS: Record<string, string> = { D: 'Desert', J: 'Jungle', R: 'Highway', S: 'Shoreline', B: 'Burning Lands' };

/**
 * Chapter 1's map. Its places aren't on a line like the intro's: the roads drawn on it make a web, and beating a level opens
 * every place its roads lead to. To write a level, fill it in as on the intro's map (name,
 * dialogue, battle, reward: see StoryLevel); its roads are below. One with no dialogue is an "Onward!" tile (see storyOnward), whose
 * only reward is what its enemies drop: any reward given here is for once it's written.
 *
 * A level's id is its code on docs/chapter1-map-codes.png: D desert, J jungle, R road, S shore, B Burning Lands. (Players never see it.)
 */
export const CHAPTER_1_MAP: StoryMap = {
  id: 'chapter_1',
  name: 'Chapter 1: Hit the Road, Dudes!',
  image: '/assets/art/story-mode/chapter1-map.png',
  width: 1725,
  height: 955,
  // "Your home (area clear)": nothing there but the way back
  start: { x: 216, y: 624, colour: '#323633', name: 'Back to Chapter 0', leadsTo: 'intro' },
  // West of the Roc Station, to the tower (named as on the map)
  exits: [{ x: 33, y: 182, colour: '#4a3e2a', name: 'An Open Valley', leadsTo: 'western_tower', after: 'D16' }],
  checkpoint: {
    exits: { B: 'The Burning Lands', D13: 'The Northern Mountains', S3: 'The Southeastern Islands', S4: 'The Southeastern Mainland' },
    thanks: 'Thank you for playing Chapter 1!',
    next: 'The next chapter begins Q1 2027!',
    about: 'This is a checkpoint.',
    asks: 'Save your campaign data here? You may keep playing, but you must return to this checkpoint to save again.',
    starts: 'You will start Chapter 2 in:'
  },
  // Which of the two roads from home the player comes in by: the one they took in the intro
  entrances: [
    { after: 'intro_9', level: 'D1' },
    { after: 'intro_10', level: 'J1' }
  ],
  // Each area is fought on its own background: the desert, the grassy road (Realms of Man), the four places nearest the sea
  // (Harsher Horizons), the Burning Lands (Wrath of the Elements) and the jungle (Deepest Woods).
  // (B, D13, J6 and S1 are a little off their red dots, clear of the map's labels)
  levels: ([
    { id: 'D1', name: 'Sand Between Your Toes', dialogue: ARRIVAL, x: 435, y: 521, colour: '#543727', background: DESERT_BACKGROUND },
    { id: 'D2', x: 340, y: 403, colour: '#4a3e2a', background: DESERT_BACKGROUND },
    {
      id: 'D3',
      name: 'Across the Dunes',
      x: 533,
      y: 483,
      colour: '#5b3a29',
      background: DESERT_BACKGROUND,
      dialogue: D3,
      battle: {
        waves: [
          [
            { cardId: 'desert_scorpion', count: 1 },
            { cardId: 'desert_scarab', count: 1 }
          ],
          [
            { cardId: 'desert_scorpion', count: 2 },
            { cardId: 'desert_scarab', count: 2 },
            { cardId: 'desert_pack_wildcat', count: 1 }
          ],
          [
            { cardId: 'desert_scorpion', count: 2 },
            { cardId: 'desert_scarab', count: 2 },
            { cardId: 'desert_pack_wildcat', count: 3 }
          ]
        ]
      },
      reward: {
        cards: [
          { cardId: 'desert_scorpion', count: 1 },
          { cardId: 'desert_scarab', count: 1 },
          { cardId: 'desert_pack_wildcat', count: 1 }
        ],
        ifFull: 'Bridging the Gap'
      }
    },
    {
      id: 'D4',
      name: 'Nexus of the Desert',
      x: 399,
      y: 279,
      colour: '#5b3a29',
      background: DESERT_BACKGROUND,
      dialogue: D4,
      battle: {
        waves: [
          [{ cardId: 'ravenous_sandshark', count: 1 }],
          [
            { cardId: 'ravenous_sandshark', count: 1 },
            { cardId: 'desert_fighter', count: 2 },
            { cardId: 'desert_mage', count: 1 }
          ],
          [
            { cardId: 'ravenous_sandshark', count: 2 },
            { cardId: 'desert_scarab', count: 2 }
          ]
        ]
      },
      reward: {
        cards: [
          { cardId: 'desert_fighter', count: 1 },
          { cardId: 'desert_mage', count: 1 },
          { cardId: 'ravenous_sandshark', count: 1 }
        ],
        random: pack('Fury of the Skies', { classes: ['Lunar'], times: 1 })
      }
    },
    { id: 'D5', x: 248, y: 327, colour: '#473c29', background: DESERT_BACKGROUND },
    { id: 'D6', x: 488, y: 394, colour: '#4f432e', background: DESERT_BACKGROUND },
    {
      id: 'D7',
      name: 'Mirage Bazaar',
      x: 235,
      y: 405,
      colour: '#524630',
      background: DESERT_BACKGROUND,
      dialogue: D7,
      shop: { always: 'mysterious_jar', keeper: { id: 'gold_hungry_dweller', thanks: 'Mmmmmm! Thank you, kind customer!' } }
    },
    {
      id: 'D8',
      name: 'An Imposing View',
      x: 616,
      y: 391,
      colour: '#524630',
      background: DESERT_BACKGROUND,
      dialogue: D8,
      reward: { cards: [{ cardId: 'sandcroc_jockey', count: 1 }] }
    },
    {
      id: 'D9',
      name: 'Valley Opening',
      x: 460,
      y: 160,
      colour: '#543727',
      background: DESERT_BACKGROUND,
      dialogue: D9,
      mayReturn: true,
      battle: {
        waves: [[{ cardId: 'crimson_dusk_avatar', count: 1, damage: 10 }]],
        background: DUSK_BACKGROUND,
        ambush: { waits: true, threatOver: 2, text: 'Alright then! Show me what you’re made of!' },
        deathCries: [{ cardId: 'crimson_dusk_avatar', text: 'Challengers. I yield.' }]
      },
      epilogue: D9_WON,
      // (it takes 3 cards to bring him out, Flaming ones or Fighters)
      reward: { cards: [{ cardId: 'crimson_dusk_avatar', count: 1 }], topUp: { cls: 'Flaming', to: 3 } }
    },
    {
      id: 'D10',
      name: 'Desert Oasis',
      x: 275,
      y: 186,
      colour: '#4a3e2a',
      background: OASIS_BACKGROUND,
      dialogue: D10,
      battle: {
        waves: [
          [{ cardId: 'master_of_weather', count: 1, damage: 6 }],
          [
            { cardId: 'flaming_ooze', count: 2 },
            { cardId: 'lightning_ooze', count: 2 }
          ],
          [
            { cardId: 'master_of_weather', count: 1 },
            { cardId: 'phalanx_greatooze', count: 1 },
            { cardId: 'flaming_ooze', count: 1 },
            { cardId: 'lightning_ooze', count: 1 }
          ]
        ]
      },
      reward: {
        cards: [
          { cardId: 'master_of_weather', count: 1 },
          { cardId: 'flaming_ooze', count: 1 },
          { cardId: 'lightning_ooze', count: 1 }
        ],
        random: pack('Fury of the Skies')
      }
    },
    { id: 'D11', x: 520, y: 239, colour: '#5b3a29', background: DESERT_BACKGROUND },
    { id: 'D12', x: 136, y: 251, colour: '#5b3a29', background: DESERT_BACKGROUND },
    {
      id: 'D13',
      name: 'Hazardous Valley',
      x: 481,
      y: 39,
      colour: '#473c29',
      background: DESERT_BACKGROUND,
      dialogue: D13,
      peaceful: { ifBeaten: 'D9', dialogue: D13_WITH_THE_AVATAR, background: DUSK_BACKGROUND },
      battle: {
        // Doock of the Fooghters
        deck: [
          { cardId: 'brawl_fighter', count: 3 },
          { cardId: 'crossbow_fighter', count: 3 },
          { cardId: 'halberd_fighter', count: 3 },
          { cardId: 'frozen_fighter', count: 3 },
          { cardId: 'nunchaku_fighter', count: 2 },
          { cardId: 'tonfa_fighter', count: 2 },
          { cardId: 'spear_fighter', count: 2 },
          { cardId: 'skeleton_fighter', count: 2 },
          { cardId: 'nimbus_fighter', count: 2 },
          { cardId: 'lightning_fighter', count: 2 },
          { cardId: 'flaming_fighter', count: 2 },
          { cardId: 'dual_sword_fighter', count: 2 },
          { cardId: 'barbarian_tyrant', count: 3 },
          { cardId: 'corrosive_wyvern', count: 3 },
          { cardId: 'breaker_swordsman', count: 3 },
          { cardId: 'combat_cook', count: 3 }
        ]
      },
      reward: { cards: [{ cardId: 'barbarian_tyrant', count: 1 }], unowned: 'Fighter', random: [{ count: 2, basic: false }] }
    },
    { id: 'D14', x: 360, y: 143, colour: '#4f432e', background: DESERT_BACKGROUND },
    { id: 'D15', x: 186, y: 163, colour: '#524630', background: DESERT_BACKGROUND },
    {
      id: 'D16',
      name: 'Roc Station',
      x: 96,
      y: 172,
      colour: '#524630',
      background: DESERT_BACKGROUND,
      dialogue: D16,
      battle: {
        waves: [
          [{ cardId: 'galecutter_roc', count: 1 }],
          [{ cardId: 'great_heron_roc', count: 2 }],
          [
            { cardId: 'thunderstorm_roc', count: 1 },
            { cardId: 'galecutter_roc', count: 1 }
          ],
          [
            { cardId: 'great_heron_roc', count: 1 },
            { cardId: 'thunderstorm_roc', count: 1 },
            { cardId: 'galecutter_roc', count: 1 }
          ]
        ]
      },
      reward: {
        enemyCards: true, // (every roc there is)
        cards: [
          { cardId: 'nimbus_warden', count: 1 },
          { cardId: 'lightning_warden', count: 1 }
        ],
        random: [
          { count: 1, cls: 'Nimbus', basic: true },
          { count: 1, cls: 'Lightning', basic: true },
          ...pack('Fury of the Skies')
        ]
      }
    },
    { id: 'J1', name: 'Into the Jungle', dialogue: ARRIVAL, x: 443, y: 702, colour: '#293b2a', background: 'Deepest Woods' },
    {
      id: 'J2',
      background: 'Deepest Woods',
      name: 'Jungle Cavern',
      x: 527,
      y: 649,
      colour: '#293b2a',
      dialogue: J2,
      battle: {
        waves: [
          [{ cardId: 'lumbering_treeback', count: 1 }],
          [{ cardId: 'jaw_plant', count: 3 }],
          [
            { randomBasics: 'Plant', count: 5 },
            { cardId: 'lumbering_treeback', count: 1 }
          ],
          [{ cardId: 'lumbering_treeback', count: 3 }]
        ],
        firstIsAll: true,
        deathCries: [{ cardId: 'lumbering_treeback', wave: 1, text: 'ROAR! ROAR! ROAR!', reply: 'It’s calling for help!' }]
      },
      reward: { random: pack('Wrath of the Elements') }
    },
    { id: 'J3', x: 429, y: 814, colour: '#293b2a', background: 'Deepest Woods' },
    { id: 'J4', x: 666, y: 686, colour: '#324434', background: 'Deepest Woods' },
    {
      id: 'J5',
      background: 'Deepest Woods',
      name: 'Where Vines Hang',
      x: 567,
      y: 770,
      colour: '#324434',
      dialogue: J5,
      battle: {
        waves: [
          [{ cardId: 'jungle_stalker', count: 2 }],
          [
            { cardId: 'jungle_stalker', count: 1 },
            { cardId: 'stalking_wildcat', count: 2 }
          ],
          [
            { cardId: 'plant_lasher', count: 3 },
            { cardId: 'rampant_weretiger', count: 1 }
          ],
          [
            { cardId: 'rampant_weretiger', count: 1 },
            { cardId: 'eclipse_prowler', count: 2 }
          ]
        ]
      },
      reward: {
        cards: [
          { cardId: 'stalking_wildcat', count: 3 },
          { cardId: 'jungle_stalker', count: 1 }
        ],
        // (a Rampant Weretiger is made with a Lunar unit and a Wildcat, so it's no use without enough of them)
        ifHas: { basics: 3, word: 'Lunar', cardId: 'rampant_weretiger', otherwise: 'eclipse_prowler' }
      }
    },
    {
      id: 'J6',
      background: 'Deepest Woods',
      name: 'A Quiet Clearing',
      x: 345,
      y: 895,
      colour: '#324434',
      dialogue: J6,
      battle: {
        waves: [[{ cardId: 'rainforest_canopy_avatar', count: 1, damage: 10 }]],
        ambush: { greeting: 'Never should’ve come here!', threatOver: 2, text: 'RIBBIT!' }
      },
      reward: { cards: [{ cardId: 'rainforest_canopy_avatar', count: 1 }] }
    },
    {
      id: 'J7',
      background: 'Deepest Woods',
      name: 'A Stretch of Thinner Trees',
      x: 710,
      y: 604,
      colour: '#324434',
      dialogue: J7,
      battle: {
        waves: [
          [{ cardId: 'putrid_ooze', count: 3 }],
          [
            { cardId: 'putrid_ooze', count: 3 },
            { cardId: 'phalanx_greatooze', count: 1 }
          ],
          [
            { cardId: 'putrid_ooze', count: 3 },
            { cardId: 'great_gel_prism', count: 2 }
          ]
        ]
      },
      reward: { cards: [{ cardId: 'putrid_ooze', count: 3 }] }
    },
    {
      id: 'J8',
      name: 'Fairy Fountain',
      background: 'Flutter of Fairies',
      x: 804,
      y: 761,
      colour: '#223123',
      dialogue: J8,
      battle: {
        // (the beast, and then those that answer its call, as at Chapter 0's fountain)
        waves: [
          [{ cardId: 'simian_sovereign', count: 1, damage: 14 }],
          { threat: 3, basic: true, creatures: true },
          { threat: 3, basic: true, creatures: true },
          { threat: 3, creatures: true },
          { threat: 3, creatures: true }
        ],
        deathCries: [{ cardId: 'simian_sovereign', text: 'OOOO! oOoOOO! OoOOOO!', reply: 'It’s calling for help!' }]
      },
      reward: {
        cards: [
          { cardId: 'bolstering_fairy', count: 1 },
          { cardId: 'lucrative_fairy', count: 1 }
        ],
        random: [{ count: 3, not: ['Frozen', 'Flaming'], creatures: true, basic: true }]
      }
    },
    {
      id: 'J9',
      background: 'Deepest Woods',
      name: 'Heart of the Jungle',
      x: 698,
      y: 825,
      colour: '#223123',
      dialogue: J9,
      battle: {
        // (the Jungular Deck)
        deck: [
          { cardId: 'plant_knight', count: 3 },
          { cardId: 'plant_mage', count: 3 },
          { cardId: 'toxic_ooze', count: 3 },
          { cardId: 'putrid_ooze', count: 3 },
          { cardId: 'corrosive_ooze', count: 3 },
          { cardId: 'ooze_assassin', count: 3 },
          { cardId: 'plant_lasher', count: 3 },
          { cardId: 'plant_lancer', count: 3 },
          { cardId: 'noxious_plant', count: 3 },
          { cardId: 'jaw_plant', count: 3 },
          { cardId: 'seed_bombardier', count: 2 },
          { cardId: 'hungering_overgrowth', count: 2 },
          { cardId: 'biogenic_mass', count: 2 },
          { cardId: 'underground_lagoon_avatar', count: 1 },
          { cardId: 'poisonblade_assassin', count: 3 }
        ]
      },
      reward: {
        cards: [{ cardId: 'biogenic_mass', count: 1 }],
        random: [...pack('Wrath of the Elements', MOSTLY_PLANTS), ...pack('Wrath of the Elements', MOSTLY_PLANTS)]
      }
    },
    { id: 'J10', x: 890, y: 731, colour: '#223123', background: 'Deepest Woods' },
    { id: 'J11', x: 832, y: 851, colour: '#223123', background: 'Deepest Woods' },
    {
      id: 'R1',
      name: 'Magician’s Tent',
      x: 521,
      y: 574,
      colour: '#323633',
      background: TENT_BACKGROUND,
      dialogue: R1,
      battle: {
        deck: [
          { cardId: 'amethyst_mage', count: 3 },
          { cardId: 'dravite_mage', count: 3 },
          { cardId: 'illusion_mage', count: 3 },
          { cardId: 'illusion_sage', count: 3 },
          { cardId: 'illusion_assassin', count: 3 },
          { cardId: 'frozen_mage', count: 3 },
          { cardId: 'prismatic_mage', count: 3 },
          { cardId: 'ocean_pearl_mage', count: 3 },
          { cardId: 'desert_mage', count: 3 },
          { cardId: 'plant_mage', count: 3 },
          { cardId: 'master_of_disguise', count: 3 },
          { cardId: 'marsh_hydra', count: 2 },
          { cardId: 'great_heron_roc', count: 2 },
          { cardId: 'savage_grizzly', count: 2 },
          { cardId: 'simian_sovereign', count: 1 }
        ]
      },
      reward: {
        cards: [
          { cardId: 'marsh_hydra', count: 1 },
          { cardId: 'great_heron_roc', count: 1 },
          { cardId: 'savage_grizzly', count: 1 },
          // (every illusion, and what upgrades one)
          { cardId: 'illusion_mage', count: 1 },
          { cardId: 'illusion_sage', count: 1 },
          { cardId: 'illusion_assassin', count: 1 },
          { cardId: 'master_of_disguise', count: 1 }
        ]
      }
    },
    { id: 'R2', x: 623, y: 533, colour: '#4e3e31', background: 'Realms of Man' },
    {
      id: 'R3',
      name: 'The Arena of Glory',
      x: 680,
      y: 327,
      colour: '#44352a',
      background: 'Arena of Champions',
      dialogue: R3,
      arena: ARENA_OF_GLORY,
      // (the paladins aren't seen again until much later, and the signkeeper is a friend)
      battle: { endless: { leaveOut: ['drakerider_paladin', 'crossroads_signkeeper'] } }
    },
    { id: 'R4', x: 695, y: 437, colour: '#44352a', background: 'Realms of Man' },
    { id: 'R6', x: 774, y: 317, colour: '#3b4c3c', background: 'Realms of Man' },
    { id: 'R5', name: 'Shop', x: 773, y: 417, colour: '#343835', background: 'Realms of Man', dialogue: ROAD_SHOP_ARRIVAL, shop: ROAD_SHOP },
    { id: 'R7', x: 781, y: 510, colour: '#4c3c2f', background: 'Realms of Man' },
    { id: 'R9', x: 833, y: 621, colour: '#4c3c2f', background: 'Realms of Man' },
    {
      id: 'R8',
      name: 'A Fiery Standoff',
      x: 789,
      y: 209,
      colour: '#323633',
      background: 'Realms of Man',
      dialogue: R8,
      battle: {
        // Flame Having Deck
        deck: [
          { cardId: 'flaming_lancer', count: 3 },
          { cardId: 'flaming_fighter', count: 3 },
          { cardId: 'flaming_mage', count: 3 },
          { cardId: 'flaming_salamander', count: 3 },
          { cardId: 'flaming_plant', count: 3 },
          { cardId: 'flaming_ooze', count: 3 },
          { cardId: 'flaming_nimbus', count: 3 },
          { cardId: 'flaming_drakeling', count: 3 },
          { cardId: 'ghost_assassin', count: 3 },
          { cardId: 'smokescreen_assassin', count: 3 },
          { cardId: 'chariot_engineer', count: 3 },
          { cardId: 'voracious_firemaw', count: 2 },
          { cardId: 'burning_rager', count: 2 },
          { cardId: 'wielder_of_night', count: 1 },
          { cardId: 'spitfire_drake', count: 2 }
        ]
      },
      // (some of the deck's own cards, as at S3)
      reward: {
        random: [
          { count: 6, basic: true, fought: true },
          { count: 3, basic: false, fought: true }
        ]
      }
    },
    {
      id: 'R10',
      name: 'A Distant Fort',
      x: 866,
      y: 270,
      colour: '#4e3e31',
      background: 'Realms of Man',
      dialogue: R10,
      hardFight: 'Blue Hand',
      battle: {
        waves: [
          [
            { cardId: 'flaming_mage', count: 2 },
            { cardId: 'flaming_fighter', count: 2 }
          ],
          [
            { cardId: 'lava_elemental', count: 2 },
            { cardId: 'firebrand_wingserpent', count: 1 }
          ],
          [
            { cardId: 'soul_lancer', count: 2 },
            { cardId: 'soul_warden', count: 2 },
            { cardId: 'soul_knight', count: 2 }
          ],
          [
            { cardId: 'soul_lancer', count: 1 },
            { cardId: 'soul_warden', count: 2 },
            { cardId: 'flaming_mage', count: 1 },
            { cardId: 'lava_elemental', count: 2 }
          ],
          [
            { cardId: 'blistering_caldera_avatar', count: 1 },
            { cardId: 'afterlife_reaper', count: 1 },
            { cardId: 'soul_warden', count: 2 }
          ]
        ],
        says: [{ wave: 3, byEnemy: true, text: 'FOR THE BLUE HAND!', others: 'Charge!' }]
      },
      reward: { random: [{ count: 10, basic: false }] } // (two packs of nothing but upgrades)
    },
    { id: 'R11', name: 'A Merchant Town', x: 914, y: 514, colour: '#44352a', background: 'Realms of Man', dialogue: R11, town: MERCHANT_TOWN },
    { id: 'R12', name: 'Shop', x: 940, y: 725, colour: '#44352a', background: 'Realms of Man', dialogue: ROAD_SHOP_ARRIVAL, shop: ROAD_SHOP },
    {
      id: 'S1',
      name: 'Scenic Cliffside',
      x: 981,
      y: 909,
      colour: '#3b4c3c',
      background: 'Harsher Horizons',
      dialogue: S1,
      battle: {
        waves: [
          [{ cardId: 'warden_mage', count: 3 }],
          [
            { cardId: 'warden_mage', count: 2 },
            { cardId: 'carapace_crusher', count: 1 }
          ],
          [
            { cardId: 'warden_mage', count: 1 },
            { cardId: 'carapace_crusher', count: 1 },
            { cardId: 'octopod_titan', count: 1 }
          ],
          [
            { cardId: 'carapace_crusher', count: 2 },
            { cardId: 'ocean_serpent', count: 2 }
          ]
        ]
      },
      reward: {
        cards: [
          { cardId: 'carapace_crusher', count: 1 },
          { cardId: 'warden_mage', count: 1 }
        ],
        random: [{ count: 3, cls: 'Ocean', basic: true }]
      }
    },
    { id: 'B', x: 799, y: 97, colour: '#343835', background: 'Wrath of the Elements' },
    { id: 'R13', x: 1001, y: 561, colour: '#4c3c2f', background: 'Realms of Man' },
    { id: 'R14', x: 1042, y: 650, colour: '#4c3c2f', background: 'Realms of Man' },
    { id: 'S2', x: 1043, y: 785, colour: '#323633', background: 'Harsher Horizons' },
    {
      id: 'R15',
      name: 'A Green-Bannered Camp',
      x: 1105,
      y: 572,
      colour: '#4e3e31',
      background: 'Realms of Man',
      dialogue: R15,
      hardFight: 'Greenhorns',
      battle: {
        waves: [
          [
            { cardId: 'shield_lancer', count: 3 },
            { cardId: 'polearm_knight', count: 2 }
          ],
          [
            { cardId: 'strongarm_foe_wrangler', count: 3 },
            { cardId: 'redplume_banneret', count: 2 }
          ],
          [
            { cardId: 'shield_lancer', count: 3 },
            { cardId: 'phalanx_lancer', count: 3 },
            { cardId: 'sentinel_knight', count: 2 }
          ],
          [
            { cardId: 'avatar_of_rolling_plains', count: 1 },
            { cardId: 'redplume_banneret', count: 3 }
          ]
        ]
      },
      reward: { random: [{ count: 8, basic: false }] } // (two packs of nothing but upgrades, less two cards)
    },
    {
      id: 'S3',
      name: 'A Port Town',
      x: 1184,
      y: 744,
      colour: '#44352a',
      background: 'Harsher Horizons',
      dialogue: S3,
      battle: {
        deck: [
          { cardId: 'boathook_plunderer', count: 3 },
          { cardId: 'musket_plunderer', count: 3 },
          { cardId: 'ocean_plunderer', count: 3 },
          { cardId: 'powder_keg_plunderer', count: 3 },
          { cardId: 'twinaxe_plunderer', count: 3 },
          { cardId: 'quartermaster_plunderer', count: 3 },
          { cardId: 'shade_assassin', count: 3 },
          { cardId: 'cutthroat_assassin', count: 3 },
          { cardId: 'smokescreen_assassin', count: 3 },
          { cardId: 'corsair_saboteur', count: 3 },
          { cardId: 'salty_port_swindler', count: 3 },
          { cardId: 'dreadnought_privateer', count: 2 },
          { cardId: 'masked_trickster', count: 2 },
          { cardId: 'storm_rogue', count: 2 },
          { cardId: 'carapace_crusher', count: 1 }
        ]
      },
      reward: {
        random: [
          { count: 6, basic: true, fought: true },
          { count: 3, cls: 'Plunderer', basic: false },
          { count: 1, cls: 'Assassin', basic: false }
        ]
      }
    },
    { id: 'R16', x: 1181, y: 641, colour: '#44352a', background: 'Realms of Man' },
    {
      id: 'R17',
      name: 'A Visit?',
      x: 1321,
      y: 629,
      colour: '#3b4c3c',
      background: 'Realms of Man',
      dialogue: R17,
      reward: { usable4Ap: { copiesOfFirst: 2, not: ['faceless_king'] } }
    },
    {
      id: 'R18',
      name: 'Trouble on the Road',
      x: 1460,
      y: 649,
      colour: '#343835',
      background: 'Realms of Man',
      dialogue: R18,
      battle: {
        waves: [
          [
            { cardId: 'siege_mammoth', count: 1 },
            { cardId: 'longbow_knight', count: 1 }
          ],
          [
            { cardId: 'siege_mammoth', count: 1 },
            { cardId: 'longbow_knight', count: 2 }
          ],
          [
            { cardId: 'javelin_knight', count: 1 },
            { cardId: 'imbued_knight', count: 1 },
            { cardId: 'vanguard_commander', count: 1 },
            { cardId: 'gateway_guardians', count: 1 }
          ],
          [
            { cardId: 'gateway_guardians', count: 1 },
            { cardId: 'bastion_knight', count: 2 },
            { cardId: 'greatsword_knight', count: 2 }
          ],
          [
            { cardId: 'cannon_squadron', count: 1 },
            { cardId: 'battle_engineer', count: 1 },
            { cardId: 'polearm_knight', count: 2 }
          ]
        ],
        says: [{ wave: 1, byEnemy: true, by: 'siege_mammoth', seesHuman: true, text: '*elephant noise*' }]
      },
      reward: { cards: [{ cardId: 'gateway_guardians', count: 1 }], packs: 2 }
    },
    {
      id: 'R19',
      name: 'Red-Blooded Showdown',
      x: 1570,
      y: 609,
      colour: '#4c3c2f',
      background: 'Realms of Man',
      dialogue: R19,
      hardFight: 'Redbloods',
      battle: {
        waves: [
          [
            { cardId: 'spear_fighter', count: 2 },
            { cardId: 'halberd_fighter', count: 2 },
            { cardId: 'defiant_adept', count: 1 }
          ],
          [
            { cardId: 'crossbow_fighter', count: 3 },
            { cardId: 'nimbus_warden', count: 2 },
            { cardId: 'skirmish_captain', count: 1 }
          ],
          [
            { cardId: 'crossbow_fighter', count: 2 },
            { cardId: 'chain_whip_fighter', count: 2 },
            { cardId: 'combat_cook', count: 2 },
            { cardId: 'defiant_adept', count: 2 }
          ],
          [
            { cardId: 'tamer_of_whirling_winds', count: 1 },
            { cardId: 'chain_whip_fighter', count: 2 },
            { cardId: 'defiant_adept', count: 3 }
          ],
          [
            { cardId: 'eastern_storm_avatar', count: 1 },
            { cardId: 'tamer_of_whirling_winds', count: 1 },
            { cardId: 'galecutter_roc', count: 2 }
          ]
        ]
      },
      reward: { tributes: { count: 5, of: 2 } } // (a pack of nothing but Tribute 2 units)
    },
    {
      id: 'S4',
      name: 'Seaside Showdown',
      x: 1591,
      y: 693,
      colour: '#4c3c2f',
      background: 'Harsher Horizons',
      dialogue: S4,
      battle: {
        // Gross Water Deck
        deck: [
          { cardId: 'ocean_hermit_crab', count: 3 },
          { cardId: 'ocean_pearl_mage', count: 3 },
          { cardId: 'ocean_plunderer', count: 3 },
          { cardId: 'ocean_wave_ooze', count: 3 },
          { cardId: 'ocean_starfish', count: 3 },
          { cardId: 'ocean_serpent', count: 3 },
          { cardId: 'bluefin_mergorilla', count: 3 },
          { cardId: 'corsair_saboteur', count: 3 },
          { cardId: 'octopod_titan', count: 3 },
          { cardId: 'musket_plunderer', count: 3 },
          { cardId: 'boathook_plunderer', count: 3 },
          { cardId: 'ghost_plunderer', count: 3 },
          { cardId: 'putrid_ooze', count: 2 },
          { cardId: 'toxic_ooze', count: 2 }
        ]
      },
      reward: { random: [{ count: 3, fought: true, newFirst: true }], packs: 1 }
    }
  ] as StoryLevel[]).map((l) => (l.dialogue || l.shop ? l : { name: `Through the ${AREAS[l.id[0]]}`, ...l, onward: AREAS[l.id[0]], reward: { drops: true } })),
  roads: [
    ['D1', 'D2'],
    ['D1', 'D3'],
    ['D1', 'R1'],
    ['J1', 'J2'],
    ['J1', 'J3'],
    ['D2', 'D4'],
    ['D2', 'D5'],
    ['D2', 'D6'],
    ['D2', 'D7'],
    ['D3', 'R1'],
    ['D3', 'D6'],
    ['D3', 'D8'],
    ['D3', 'R2'],
    ['R1', 'J2'],
    ['R1', 'R2'],
    ['J2', 'J4'],
    ['J3', 'J5'],
    ['J3', 'J6'],
    ['D4', 'D5'],
    ['D4', 'D6'],
    ['D4', 'D9'],
    ['D4', 'D10'],
    ['D4', 'D11'],
    ['D5', 'D7'],
    ['D5', 'D12'],
    ['D6', 'D8'],
    ['D8', 'D11'],
    ['D8', 'R3'],
    ['D8', 'R4'],
    ['R2', 'R4'],
    ['R2', 'J7'],
    ['J4', 'J5'],
    ['J4', 'J7'],
    ['J4', 'J8'],
    ['J4', 'J9'],
    ['J5', 'J9'],
    ['D9', 'D11'],
    ['D9', 'D13'],
    ['D9', 'D14'],
    ['D10', 'D12'],
    ['D10', 'D14'],
    ['D10', 'D15'],
    ['D12', 'D15'],
    ['D12', 'D16'],
    ['R3', 'R6'],
    ['R4', 'R5'],
    ['R4', 'R7'],
    ['J7', 'R7'],
    ['J7', 'R9'],
    ['J8', 'J9'],
    ['J8', 'J10'],
    ['J8', 'J11'],
    ['J9', 'J11'],
    ['D15', 'D16'],
    ['R6', 'R5'],
    ['R6', 'R8'],
    ['R6', 'R10'],
    ['R5', 'R7'],
    ['R5', 'R11'],
    ['R7', 'R9'],
    ['R7', 'R11'],
    ['R9', 'J10'],
    ['R9', 'R12'],
    ['J10', 'J11'],
    ['J10', 'R12'],
    ['J11', 'S1'],
    ['R8', 'R10'],
    ['R8', 'B'],
    ['R11', 'R13'],
    ['R12', 'R13'],
    ['R12', 'R14'],
    ['R12', 'S2'],
    ['S1', 'S2'],
    ['R13', 'R14'],
    ['R13', 'R15'],
    ['R14', 'R15'],
    ['R14', 'S3'],
    ['S2', 'S3'],
    ['R15', 'R16'],
    ['S3', 'R16'],
    ['R16', 'R17'],
    ['R17', 'R18'],
    ['R18', 'R19'],
    ['R18', 'S4'],
    ['R19', 'S4']
  ]
};
