import { createHash } from 'node:crypto';

import type { RareJewelArchetype, RareJewelType } from '@poe/contracts';

import type { Triple } from './candidates.ts';

/** What the model is asked (AD-52). A change here gives new checkpoint keys, so every triple is asked again. */

export const MODEL_ID = 'jev-1.16.0';

export const QUESTION_IDS = ['no_clash', 'single_build_synergy'] as const;

export type QuestionId = (typeof QUESTION_IDS)[number];

interface QuestionText {
  readonly question: string;
  readonly criteria: { readonly true: string; readonly false: string };
}

export type QuestionTexts = Readonly<Record<QuestionId, QuestionText>>;

/** Short on purpose: each text repeats in about 3,900 questions, and a full run must fit the token limit. */
export const QUESTIONS: QuestionTexts = {
  no_clash: {
    question: 'Are these three jewel modifiers mechanically compatible on one build per `poe2_mechanical_rules`?',
    criteria: {
      true: 'No rule stops one character from using all three.',
      false: 'A rule splits them over different builds.',
    },
  },
  single_build_synergy: {
    question: 'Would a single build in `active_1_0_archetypes` want all three modifiers on an endgame rare jewel?',
    criteria: {
      true: 'One listed build uses what each of the three improves.',
      false: 'Every listed build wastes at least one of them.',
    },
  },
};

const SHARED_RULES = [
  'A modifier that names a weapon, a skill type or an ailment helps only a build that uses it.',
  'Chaos damage is not elemental damage. A build scales chaos damage or elemental damage, not both.',
  'Generic modifiers (attack damage, area of effect, critical damage bonus, attack, cast or movement speed, maximum resistances) fit every build that deals that kind of damage.',
];

/** Prompt text that the builder of this tool wrote from the seed's results and its report (§4.1, §4.2, §5). Not game facts. */
const MECHANICAL_RULES: Readonly<Record<RareJewelType, readonly string[]>> = {
  Ruby: [
    ...SHARED_RULES,
    'A build attacks with swords or with maces, not with both.',
    'Fire hit builds and ignite builds are different. Fire penetration improves hits only. Ignite magnitude and flammability magnitude improve ignite only.',
    'A build scales totems or warcries, not both. Totem damage does not fit beside warcry damage, warcry speed or warcry cooldown recovery.',
    'Rage, life leech, life regeneration and maximum fire resistance fit every melee build.',
    'Block chance and armour, evasion and energy shield from the equipped shield fit shield builds.',
    'A Knight uses banners. Banner area of effect and banner glory generation are a core pair. They fit beside sword, physical, melee or attack damage, life leech, life regeneration, maximum fire resistance or rage on melee hit. They are weak beside area of effect or critical damage bonus.',
    'A Master at Arms or a Knight uses Sand Stance. Sand Disk area of effect fits beside sword, attack and physical damage.',
    'A build invests in banners or in Sand Disks, not in both. Sand Disk area of effect does not fit beside banner area of effect or banner glory generation.',
  ],
  Emerald: [
    ...SHARED_RULES,
    'A build attacks with one weapon type: bow, crossbow, quarterstaff or spear. A quiver needs a bow.',
    'Lightning damage does not freeze and cold damage does not shock, with one exception: an Invoker Monk uses Tempest Flurry with Herald of Ice, so lightning damage, herald damage and freeze buildup with quarterstaves work together.',
    'Poison magnitude, poison duration, duration of damaging ailments and faster damaging ailments work together on poison builds.',
    'Impale magnitude, additional impales and maximum impales work together on physical attack builds. A Master at Arms or a Knight also uses Sand Disks there.',
    'A companion build can also attack with a spear, so companion damage and spear or attack modifiers fit one build.',
    'An Infiltrator uses traps, hazards and ambushing skills, and also Shadow Clones, which shade duration improves.',
    'Cooldown recovery rate fits quarterstaff, companion, trap, hazard and ambushing builds. It is weak beside damage with bows, bonuses from the equipped quiver, pierce chance or shade duration.',
    'Evasion rating is a defence that fits every evasion build, but a jewel with only defence and utility modifiers is weak. Evasion rating beside shade duration is weak too.',
  ],
  Sapphire: [
    ...SHARED_RULES,
    'Cold damage freezes and does not shock. Lightning damage shocks and does not freeze. A cold build does not want shock modifiers, and a build that scales shock does not want freeze buildup.',
    'Cold and elemental trap builds and chaos trap builds are different builds.',
    'Minion damage and the other minion modifiers do not improve the damage of the player, and damage of the player does not improve minions.',
    'A build with Chaos Inoculation has 1 life. It takes its stun threshold and its ailment threshold from maximum energy shield, so those modifiers fit beside energy shield modifiers.',
    'Life recovered on kill does nothing with Chaos Inoculation, so it does not fit beside a stun or ailment threshold from energy shield.',
    'Other energy shield builds keep their life. Energy shield without such a threshold modifier fits beside life recovered on kill or damage recouped as life.',
    'Energy shield with damage taken from mana before life is a valid hybrid defence, and mana regeneration supports it.',
    'Energy shield from the equipped focus fits spell casters and minion builds that hold a focus.',
    'An Infiltrator uses traps, hazards and daggers, and also Shadow Clones, which shade duration improves.',
  ],
};

export interface SharedState {
  readonly active_1_0_archetypes: readonly { readonly name: string; readonly builds: string }[];
  readonly poe2_mechanical_rules: readonly string[];
}

/** One state per jewel type. The builds come from the pools file, so an edited archetype changes the state. */
export function stateOf(jewelType: RareJewelType, archetypes: readonly RareJewelArchetype[]): SharedState {
  return {
    active_1_0_archetypes: archetypes
      .filter((archetype) => archetype.jewelType === jewelType)
      .map(({ name, summary }) => ({ name, builds: summary })),
    poe2_mechanical_rules: MECHANICAL_RULES[jewelType],
  };
}

interface Noul {
  readonly type: 'noul';
  readonly instructions: { readonly question: string; readonly modifiers: readonly string[] };
  readonly criteria: { readonly true: string; readonly false: string };
}

export const questionKey = (tripleKey: string, id: QuestionId): string => `${tripleKey}__${id}`;

/** The two questions of one triple, by question key. */
export function questionsOf(triple: Triple, textOf: (statId: string) => string, texts: QuestionTexts): Record<string, Noul> {
  const modifiers = triple.statIds.map((statId) => textOf(statId));
  return Object.fromEntries(
    QUESTION_IDS.map((id) => [
      questionKey(triple.key, id),
      { type: 'noul', instructions: { question: texts[id].question, modifiers }, criteria: texts[id].criteria },
    ]),
  );
}

/** One triple, ready to ask. */
export interface Ask {
  readonly triple: Triple;
  readonly questions: Readonly<Record<string, Noul>>;
  readonly state: SharedState;
  /** Model, digest of state and questions, and triple: an answer is reused only when none of them changed. */
  readonly checkpointKey: string;
}

export interface AskSource {
  readonly archetypes: readonly RareJewelArchetype[];
  readonly textOf: (statId: string) => string;
  readonly texts: QuestionTexts;
}

/** Gives one `state` object per jewel type, so the triples of a batch share it. */
export function createAsker({ archetypes, textOf, texts }: AskSource): (triple: Triple) => Ask {
  const states = new Map<RareJewelType, SharedState>();
  return (triple) => {
    const state = states.get(triple.jewelType) ?? stateOf(triple.jewelType, archetypes);
    states.set(triple.jewelType, state);
    const questions = questionsOf(triple, textOf, texts);
    const digest = createHash('sha256').update(JSON.stringify({ state, questions })).digest('hex');
    return { triple, questions, state, checkpointKey: JSON.stringify([MODEL_ID, digest, triple.key]) };
  };
}
