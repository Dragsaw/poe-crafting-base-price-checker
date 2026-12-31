import { expect, it } from 'vitest';

import { modifierTexts } from './mode-filters';

it.each([
  ['#% increased Armour', 'Increased Armour'],
  ['# to Maximum Rage', 'Maximum Rage'],
  ['#% to Maximum Cold Resistance', 'Maximum Cold Resistance'],
  ['#% of Damage taken Recouped as Life', '#% of Damage taken Recouped as Life'],
  ['Minions have #% to all Elemental Resistances', 'Minions have #% to all Elemental Resistances'],
  ['Gain # Rage on Melee Hit', 'Gain # Rage on Melee Hit'],
  ['#% total Damage', 'Total Damage'],
  ['#% offhand Damage', 'Offhand Damage'],
  ['# to # Physical Thorns damage', '# to # Physical Thorns damage'],
])('prints %s as %s', (tradeText, printed) => {
  expect(modifierTexts(new Map([['id', tradeText]])).get('id')).toBe(printed);
});
