import { describe, expect, it } from 'vitest';

import { tripleOf } from './candidates.ts';
import { SMALL_ARCHETYPE } from './fixture.ts';
import { createAsker, MODEL_ID, QUESTIONS, questionsOf, stateOf } from './questions.ts';

const triple = tripleOf('Ruby', ['explicit.stat_3', 'explicit.stat_1', 'explicit.stat_2']);
const textOf = (statId: string) => `text of ${statId}`;
const source = { archetypes: [SMALL_ARCHETYPE], textOf, texts: QUESTIONS };

describe('questionsOf', () => {
  it('asks the two questions of AD-52 with the three modifier texts', () => {
    expect(MODEL_ID).toBe('jev-1.16.0');
    const modifiers = ['text of explicit.stat_1', 'text of explicit.stat_2', 'text of explicit.stat_3'];
    const criteria = { true: expect.any(String) as unknown, false: expect.any(String) as unknown };
    expect(questionsOf(triple, textOf, QUESTIONS)).toEqual({
      [`${triple.key}__no_clash`]: {
        type: 'noul',
        instructions: { question: 'Are these three jewel modifiers mechanically compatible on one build per `poe2_mechanical_rules`?', modifiers },
        criteria,
      },
      [`${triple.key}__single_build_synergy`]: {
        type: 'noul',
        instructions: { question: 'Would a single build in `active_1_0_archetypes` want all three modifiers on an endgame rare jewel?', modifiers },
        criteria,
      },
    });
  });
});

describe('stateOf', () => {
  it('holds the archetypes of its jewel type only, and rules', () => {
    const emerald = { ...SMALL_ARCHETYPE, id: 'other', name: 'Other', jewelType: 'Emerald' as const };
    const state = stateOf('Ruby', [SMALL_ARCHETYPE, emerald]);
    expect(Object.keys(state)).toEqual(['active_1_0_archetypes', 'poe2_mechanical_rules']);
    expect(state.active_1_0_archetypes).toEqual([{ name: 'Small', builds: 'One melee build' }]);
    expect(state.poe2_mechanical_rules.length).toBeGreaterThan(0);
    expect(stateOf('Emerald', []).poe2_mechanical_rules).not.toEqual(state.poe2_mechanical_rules);
  });
});

const keyWith = (over: Partial<typeof source>) => createAsker({ ...source, ...over })(triple).checkpointKey;

describe('the checkpoint key', () => {
  const original = keyWith({});

  it('stays the same for the same inputs and names the model and the triple', () => {
    expect(keyWith({})).toBe(original);
    expect(JSON.parse(original)).toEqual([MODEL_ID, expect.stringMatching(/^[\da-f]{64}$/), triple.key]);
  });

  it('changes with the state, a modifier text, a question or a criterion', () => {
    const { no_clash } = QUESTIONS;
    const changed = [
      keyWith({ archetypes: [{ ...SMALL_ARCHETYPE, summary: 'Another build' }] }),
      keyWith({ textOf: (statId) => `new ${statId}` }),
      keyWith({ texts: { ...QUESTIONS, no_clash: { ...no_clash, question: 'Another question?' } } }),
      keyWith({ texts: { ...QUESTIONS, no_clash: { ...no_clash, criteria: { ...no_clash.criteria, false: 'Another criterion' } } } }),
    ];
    expect(new Set([original, ...changed]).size).toBe(5);
  });
});
