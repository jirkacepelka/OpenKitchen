import assert from 'node:assert/strict';
import { test } from 'node:test';
import { collectRecipes, isoToMinutes, minutesToIso, exportFileName } from './format.js';

test('ISO 8601 durations convert both ways', () => {
  assert.equal(isoToMinutes('PT1H30M'), 90);
  assert.equal(isoToMinutes('PT45M'), 45);
  assert.equal(isoToMinutes('20 minut'), 20);
  assert.equal(minutesToIso(90), 'PT1H30M');
  assert.equal(minutesToIso(null), undefined);
});

test('a schema.org recipe is parsed into structured input', () => {
  const [recipe] = collectRecipes({
    '@context': 'https://schema.org',
    '@type': 'Recipe',
    name: 'Banana Bread',
    recipeYield: '2 loaves',
    prepTime: 'PT15M',
    totalTime: 'PT1H15M',
    keywords: 'baking, dessert',
    recipeIngredient: ['3 ripe bananas', '1 1/2 cups flour'],
    recipeInstructions: [{ '@type': 'HowToStep', text: 'Mix and bake for 55 minutes.' }],
  });
  assert.equal(recipe.title, 'Banana Bread');
  assert.equal(recipe.servings, 2);
  assert.equal(recipe.prepMinutes, 15);
  assert.equal(recipe.cookMinutes, 60, 'cook time is derived from total minus prep');
  assert.deepEqual(recipe.tags, ['baking', 'dessert']);
  assert.equal(recipe.ingredients[1].quantity, 1.5);
  assert.equal(recipe.steps[0].timerSeconds, 3300);
});

test('recipes are found inside an @graph wrapper', () => {
  const recipes = collectRecipes({
    '@graph': [{ '@type': 'WebSite' }, { '@type': ['Recipe'], name: 'Guláš', recipeIngredient: ['500 g hovězího'] }],
  });
  assert.equal(recipes.length, 1);
  assert.equal(recipes[0].title, 'Guláš');
});

test('HowToSection instructions are flattened', () => {
  const [recipe] = collectRecipes({
    '@type': 'Recipe',
    name: 'Test',
    recipeIngredient: ['voda'],
    recipeInstructions: [{
      '@type': 'HowToSection',
      itemListElement: [{ '@type': 'HowToStep', text: 'Krok jedna' }, { '@type': 'HowToStep', text: 'Krok dva' }],
    }],
  });
  assert.deepEqual(recipe.steps.map((s) => s.text), ['Krok jedna', 'Krok dva']);
});

test('export file names are safe', () => {
  assert.equal(exportFileName('Svíčková na smetaně'), 'svickova-na-smetane.json');
  assert.equal(exportFileName('///'), 'recipe.json');
});
