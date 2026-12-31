import type { RareJewelType } from '@poe/contracts';

import { type Triple, tripleOf } from './candidates.ts';
import { firstGate, type Scores } from './decision.ts';

/**
 * The committed test set of the quality gate (AD-52). `expected` is the *Expected* column of the seed report, §4.2.
 * A case whose build no longer exists stays here with a `retired` reason, and a new case can join it.
 */

export interface CalibrationCase {
  readonly id: string;
  /** An `edge` case is shown to the operator and does not gate. */
  readonly expected: 'active' | 'pruned' | 'edge';
  readonly triple: Triple;
  /** Why the case no longer describes a real build. A retired case is not asked and does not gate. */
  readonly retired?: string;
}

type StatNumbers = readonly [string, string, string];

const statId = (number: string): string => `explicit.stat_${number}`;

const calibrationCase = (
  id: string,
  expected: CalibrationCase['expected'],
  jewelType: RareJewelType,
  [a, b, c]: StatNumbers,
): CalibrationCase => ({ id, expected, triple: tripleOf(jewelType, [statId(a), statId(b), statId(c)]) });

/** Example: `retired(calibrationCase('…', …), 'Patch 0.6 removed this build')`. */
export const retired = (one: CalibrationCase, reason: string): CalibrationCase => ({ ...one, retired: reason });

export const ALL_CASES: readonly CalibrationCase[] = [
  calibrationCase('R_POS_sword_rage', 'active', 'Ruby', ['1181501418', '83050999', '2709367754']),
  calibrationCase('R_POS_block_shield_maxfire', 'active', 'Ruby', ['2523933828', '4147897060', '4095671657']),
  calibrationCase('R_POS_knight_banner_sword', 'active', 'Ruby', ['429143663', '83050999', '1869147066']),
  calibrationCase('R_POS_duelist_sand_sword', 'active', 'Ruby', ['1310194496', '83050999', '1876670776']),
  calibrationCase('R_NEG_totem_vs_warcry_dmg', 'pruned', 'Ruby', ['1594812856', '3851254963', '3374165039']),
  calibrationCase('R_NEG_triple_banner_sand_qol', 'pruned', 'Ruby', ['429143663', '1869147066', '1876670776']),
  calibrationCase('R_EDGE_firepen_ignite_flam', 'edge', 'Ruby', ['2653955271', '3791899485', '2968503605']),
  calibrationCase('R_EDGE_mace_warcry_stun_qol', 'edge', 'Ruby', ['280731498', '1316278494', '239367161']),
  calibrationCase('E_POS_bow_quiver_ms', 'active', 'Emerald', ['1200678966', '4188894176', '2250533757']),
  calibrationCase('E_POS_impale_trifecta', 'active', 'Emerald', ['2158964500', '859094198', '3379340589']),
  calibrationCase('E_POS_crossbow_reload', 'active', 'Emerald', ['1839076647', '427684353', '3192728503']),
  calibrationCase('E_POS_poison_faster_dur', 'active', 'Emerald', ['2487305362', '2011656677', '538241406']),
  calibrationCase('E_EDGE_monk_dual_ele_freeze', 'active', 'Emerald', ['21071013', '2231156303', '1697447343']),
  calibrationCase('E_EDGE_impale_sand_disk', 'active', 'Emerald', ['2843214518', '859094198', '1876670776']),
  calibrationCase('E_EDGE_companion_spear_as', 'edge', 'Emerald', ['234296660', '2696027455', '681332047']),
  calibrationCase('E_NEG_trap_ailment_ev_shade', 'edge', 'Emerald', ['2106365538', '2401517567', '3459470913']),
  calibrationCase('S_POS_es_focus_mom', 'active', 'Sapphire', ['2482852589', '3174700878', '458438597']),
  calibrationCase('S_POS_es_recharge_spell_mom', 'active', 'Sapphire', ['1782086450', '2974417149', '458438597']),
  calibrationCase('S_POS_minion_es_speed', 'active', 'Sapphire', ['1589917703', '2482852589', '3091578504']),
  calibrationCase('S_POS_cold_trap_cdr', 'active', 'Sapphire', ['2941585404', '3291658075', '3417757416']),
  calibrationCase('S_NEG_minion_corpse_playerdmg', 'pruned', 'Sapphire', ['1589917703', '2118708619', '3091578504']),
  calibrationCase('S_NEG_chaos_cold_freeze', 'pruned', 'Sapphire', ['3291658075', '736967255', '473429811']),
  calibrationCase('S_NEG_chaos_ele_trap', 'pruned', 'Sapphire', ['3141070085', '736967255', '3417757416']),
  calibrationCase('S_NEG_cold_shock_clash', 'pruned', 'Sapphire', ['2527686725', '3291658075', '293638271']),
  calibrationCase('S_NEG_ci_es_thresh_lifeonkill', 'pruned', 'Sapphire', ['2482852589', '2023107756', '3102607795']),
  // Not in §4.2: clear prunes of the seed, so that each jewel type has a spare negative case.
  calibrationCase('R_NEG_banner_sand_leech', 'pruned', 'Ruby', ['429143663', '1876670776', '2112395885']),
  calibrationCase('E_NEG_bow_projectile_cooldown', 'pruned', 'Emerald', ['1839076647', '4188894176', '1004011302']),
  calibrationCase('E_NEG_bow_attack_cooldown', 'pruned', 'Emerald', ['2843214518', '4188894176', '1004011302']),
  calibrationCase('E_NEG_evasion_shade_cooldown', 'pruned', 'Emerald', ['2106365538', '2401517567', '1004011302']),
];

/** The cases that a run asks. */
export const CALIBRATION_CASES: readonly CalibrationCase[] = ALL_CASES.filter((one) => one.retired === undefined);

/** The least that must still gate, so that retiring cases cannot empty the gate (AD-52). */
export const MIN_GATING = { active: 10, pruned: 5 } as const;

/** The same for each jewel type: without a negative case, a prompt that approves every triple of the type passes. */
export const MIN_GATING_PER_TYPE = { active: 1, pruned: 2 } as const;

const EXPECTATIONS = ['active', 'pruned'] as const;

const JEWEL_TYPES: readonly RareJewelType[] = ['Ruby', 'Emerald', 'Sapphire'];

/** What makes a set of cases too weak to gate a run. */
export function caseProblems(cases: readonly CalibrationCase[]): string[] {
  const unexplained = cases.filter((one) => one.retired?.trim() === '').map(({ id }) => `calibration case ${id} is retired without a reason`);
  const used = cases.filter((one) => one.retired === undefined);
  const tooFew = EXPECTATIONS
    .map((expected) => ({ expected, least: MIN_GATING[expected], count: used.filter((one) => one.expected === expected).length }))
    .filter(({ count, least }) => count < least)
    .map(({ expected, count, least }) => `only ${String(count)} calibration cases expect ${expected}; ${String(least)} must remain, so add a new case for a retired one`);
  const tooFewOfType = JEWEL_TYPES.flatMap((jewelType) =>
    EXPECTATIONS.map((expected) => ({
      least: MIN_GATING_PER_TYPE[expected],
      count: used.filter((one) => one.expected === expected && one.triple.jewelType === jewelType).length,
      expected,
      jewelType,
    })),
  )
    .filter(({ count, least }) => count < least)
    .map(({ jewelType, expected, count, least }) => `only ${String(count)} ${jewelType} calibration cases expect ${expected}; ${String(least)} must remain, so add a new case for a retired one`);
  return [...unexplained, ...tooFew, ...tooFewOfType];
}

export interface CalibrationReport {
  /** One line per edge case. */
  readonly edges: readonly string[];
  /** One line per gating case with the wrong decision. */
  readonly wrong: readonly string[];
}

/** The verdict is the first gate only: the hole-heal gate needs the partners of a triple. */
export function judgeCalibration(scoresOf: (triple: Triple) => Scores): CalibrationReport {
  const judged = CALIBRATION_CASES.map(({ id, expected, triple }) => {
    const scores = scoresOf(triple);
    const { status } = firstGate(scores);
    const line = `${id}: ${status} (no_clash ${String(scores.no_clash)}, single_build_synergy ${String(scores.single_build_synergy)})`;
    return { expected, status, line };
  });
  return {
    edges: judged.filter(({ expected }) => expected === 'edge').map(({ line }) => line),
    wrong: judged.filter(({ expected, status }) => expected !== 'edge' && expected !== status).map(({ expected, line }) => `${line}, expected ${expected}`),
  };
}
