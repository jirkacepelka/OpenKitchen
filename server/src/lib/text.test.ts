import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  detectTimerSeconds, formatQuantity, ingredientKey, ingredientsMatch,
  normalize, parseIngredientLine, parseQuantity, slugify,
} from './text.js';

test('normalize strips diacritics and case', () => {
  assert.equal(normalize('  Čerstvá  MRKEV '), 'cerstva mrkev');
  assert.equal(slugify('Rychlé večeře!'), 'rychle-vecere');
});

test('ingredientKey drops preparation noise', () => {
  assert.equal(ingredientKey('čerstvě nasekaná petržel'), 'petrzel');
  assert.equal(ingredientKey('olivový olej (extra panenský)'), 'olivovy olej');
});

test('ingredient matching survives Czech inflection and word order', () => {
  assert.ok(ingredientsMatch('mrkev', 'mrkve'));
  assert.ok(ingredientsMatch('česnek', 'cesnek'));
  assert.ok(ingredientsMatch('olivový olej', 'olej olivový'));
  assert.ok(ingredientsMatch('hladká mouka', 'mouka'));
  assert.ok(!ingredientsMatch('mouka', 'mléko'));
  assert.ok(!ingredientsMatch('cukr', 'kuře'));
});

test('parseIngredientLine splits quantity, unit, name and note', () => {
  assert.deepEqual(parseIngredientLine('250 g hladké mouky'), {
    quantity: 250, unit: 'g', name: 'hladké mouky', note: '', optional: false,
  });
  assert.deepEqual(parseIngredientLine('1 1/2 cups flour'), {
    quantity: 1.5, unit: 'cups', name: 'flour', note: '', optional: false,
  });
  assert.deepEqual(parseIngredientLine('2 lžíce olivového oleje (extra panenského)'), {
    quantity: 2, unit: 'lžíce', name: 'olivového oleje', note: 'extra panenského', optional: false,
  });
  assert.deepEqual(parseIngredientLine('petržel (volitelné)'), {
    quantity: null, unit: '', name: 'petržel', note: 'volitelné', optional: true,
  });
  assert.equal(parseIngredientLine('½ cup sugar').quantity, 0.5);
  assert.equal(parseIngredientLine('2-3 stroužky česneku').quantity, 2);
});

test('quantities round-trip through the fraction formatter', () => {
  assert.equal(parseQuantity('1,5'), 1.5);
  assert.equal(formatQuantity(0.5), '1/2');
  assert.equal(formatQuantity(1.25), '1 1/4');
  assert.equal(formatQuantity(3), '3');
  assert.equal(formatQuantity(null), '');
});

test('timers are detected from step text', () => {
  assert.equal(detectTimerSeconds('Peč 25 minut dozlatova.'), 1500);
  assert.equal(detectTimerSeconds('Bake for 1 hour.'), 3600);
  assert.equal(detectTimerSeconds('Osol a promíchej.'), null);
});

test('fleeting -e- and case endings fold together, unrelated words do not', () => {
  for (const [a, b] of [['mrkev', 'mrkve'], ['cukr', 'cukru'], ['hrnek', 'hrnku'], ['česnek', 'česneku'], ['brambory', 'brambora']]) {
    assert.ok(ingredientsMatch(a, b), `${a} should match ${b}`);
  }
  for (const [a, b] of [['maso', 'máslo'], ['jahody', 'jablka'], ['sůl', 'sýr'], ['rýže', 'růže']]) {
    assert.ok(!ingredientsMatch(a, b), `${a} should not match ${b}`);
  }
});
