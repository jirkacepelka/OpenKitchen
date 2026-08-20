import { randomUUID } from 'node:crypto';
import { db } from '../db.js';
import { ingredientKey, ingredientsMatch, normalize, PANTRY_STAPLES, slugify } from './text.js';
import type { Recipe, RecipeInput } from './schema.js';
import type { listQuerySchema, pantryQuerySchema } from './schema.js';
import type { z } from 'zod';

type RecipeRow = {
  id: string;
  title: string;
  description: string;
  image: string | null;
  servings: number | null;
  servings_unit: string;
  prep_minutes: number | null;
  cook_minutes: number | null;
  difficulty: string;
  cuisine: string;
  notes: string;
  source_name: string;
  source_url: string;
  rating: number;
  favorite: number;
  cooked_count: number;
  last_cooked_at: string | null;
  created_at: string;
  updated_at: string;
};

export interface RecipeCard {
  id: string;
  title: string;
  description: string;
  image: string;
  servings: number | null;
  prepMinutes: number | null;
  cookMinutes: number | null;
  difficulty: string;
  rating: number;
  favorite: boolean;
  cookedCount: number;
  tags: string[];
  ingredientCount: number;
  updatedAt: string;
}

const now = (): string => new Date().toISOString();

function rowToRecipe(row: RecipeRow): Recipe {
  const ingredients = db
    .prepare('SELECT group_name, quantity, unit, name, note, optional FROM ingredients WHERE recipe_id = ? ORDER BY position')
    .all(row.id) as Array<{
      group_name: string; quantity: number | null; unit: string; name: string; note: string; optional: number;
    }>;
  const steps = db
    .prepare('SELECT text, timer_seconds FROM steps WHERE recipe_id = ? ORDER BY position')
    .all(row.id) as Array<{ text: string; timer_seconds: number | null }>;

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    image: row.image ?? '',
    servings: row.servings,
    servingsUnit: row.servings_unit,
    prepMinutes: row.prep_minutes,
    cookMinutes: row.cook_minutes,
    difficulty: (row.difficulty || '') as Recipe['difficulty'],
    cuisine: row.cuisine,
    notes: row.notes,
    sourceName: row.source_name,
    sourceUrl: row.source_url,
    rating: row.rating,
    favorite: row.favorite === 1,
    cookedCount: row.cooked_count,
    lastCookedAt: row.last_cooked_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    tags: tagsOf(row.id),
    ingredients: ingredients.map((i) => ({
      group: i.group_name,
      quantity: i.quantity,
      unit: i.unit,
      name: i.name,
      note: i.note,
      optional: i.optional === 1,
    })),
    steps: steps.map((s) => ({ text: s.text, timerSeconds: s.timer_seconds })),
  };
}

function tagsOf(recipeId: string): string[] {
  const rows = db
    .prepare('SELECT t.name FROM tags t JOIN recipe_tags rt ON rt.tag_id = t.id WHERE rt.recipe_id = ? ORDER BY t.name')
    .all(recipeId) as Array<{ name: string }>;
  return rows.map((r) => r.name);
}

function writeChildren(id: string, input: RecipeInput): void {
  db.prepare('DELETE FROM ingredients WHERE recipe_id = ?').run(id);
  db.prepare('DELETE FROM steps WHERE recipe_id = ?').run(id);
  db.prepare('DELETE FROM recipe_tags WHERE recipe_id = ?').run(id);

  const insertIngredient = db.prepare(
    `INSERT INTO ingredients (recipe_id, position, group_name, quantity, unit, name, name_norm, note, optional)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  input.ingredients.forEach((ingredient, index) => {
    insertIngredient.run(
      id, index, ingredient.group, ingredient.quantity, ingredient.unit,
      ingredient.name, ingredientKey(ingredient.name), ingredient.note, ingredient.optional ? 1 : 0,
    );
  });

  const insertStep = db.prepare('INSERT INTO steps (recipe_id, position, text, timer_seconds) VALUES (?, ?, ?, ?)');
  input.steps.forEach((step, index) => insertStep.run(id, index, step.text, step.timerSeconds));

  const findTag = db.prepare('SELECT id FROM tags WHERE slug = ?');
  const insertTag = db.prepare('INSERT INTO tags (name, slug) VALUES (?, ?)');
  const linkTag = db.prepare('INSERT OR IGNORE INTO recipe_tags (recipe_id, tag_id) VALUES (?, ?)');
  for (const rawTag of input.tags) {
    const name = rawTag.trim();
    const slug = slugify(name);
    if (!slug) continue;
    const existing = findTag.get(slug) as { id: number } | undefined;
    const tagId = existing?.id ?? Number(insertTag.run(name, slug).lastInsertRowid);
    linkTag.run(id, tagId);
  }

  const haystack = normalize([
    input.title,
    input.description,
    input.cuisine,
    input.notes,
    input.tags.join(' '),
    input.ingredients.map((i) => i.name).join(' '),
    input.steps.map((s) => s.text).join(' '),
  ].join(' \n '));
  db.prepare('INSERT INTO recipe_search (recipe_id, haystack) VALUES (?, ?) ON CONFLICT(recipe_id) DO UPDATE SET haystack = excluded.haystack')
    .run(id, haystack);

  db.prepare('DELETE FROM tags WHERE id NOT IN (SELECT tag_id FROM recipe_tags)').run();
}

export const createRecipe = db.transaction((input: RecipeInput): Recipe => {
  const id = randomUUID();
  const timestamp = now();
  db.prepare(
    `INSERT INTO recipes (id, title, description, image, servings, servings_unit, prep_minutes, cook_minutes,
       difficulty, cuisine, notes, source_name, source_url, rating, favorite, created_at, updated_at)
     VALUES (@id, @title, @description, @image, @servings, @servingsUnit, @prepMinutes, @cookMinutes,
       @difficulty, @cuisine, @notes, @sourceName, @sourceUrl, @rating, @favorite, @createdAt, @updatedAt)`,
  ).run({
    id,
    title: input.title,
    description: input.description,
    image: input.image,
    servings: input.servings,
    servingsUnit: input.servingsUnit,
    prepMinutes: input.prepMinutes,
    cookMinutes: input.cookMinutes,
    difficulty: input.difficulty,
    cuisine: input.cuisine,
    notes: input.notes,
    sourceName: input.sourceName,
    sourceUrl: input.sourceUrl,
    rating: input.rating,
    favorite: input.favorite ? 1 : 0,
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  writeChildren(id, input);
  return getRecipe(id)!;
});

export const updateRecipe = db.transaction((id: string, input: RecipeInput): Recipe | null => {
  const exists = db.prepare('SELECT id FROM recipes WHERE id = ?').get(id);
  if (!exists) return null;
  db.prepare(
    `UPDATE recipes SET title = @title, description = @description, image = @image, servings = @servings,
       servings_unit = @servingsUnit, prep_minutes = @prepMinutes, cook_minutes = @cookMinutes,
       difficulty = @difficulty, cuisine = @cuisine, notes = @notes, source_name = @sourceName,
       source_url = @sourceUrl, rating = @rating, favorite = @favorite, updated_at = @updatedAt
     WHERE id = @id`,
  ).run({
    id,
    title: input.title,
    description: input.description,
    image: input.image,
    servings: input.servings,
    servingsUnit: input.servingsUnit,
    prepMinutes: input.prepMinutes,
    cookMinutes: input.cookMinutes,
    difficulty: input.difficulty,
    cuisine: input.cuisine,
    notes: input.notes,
    sourceName: input.sourceName,
    sourceUrl: input.sourceUrl,
    rating: input.rating,
    favorite: input.favorite ? 1 : 0,
    updatedAt: now(),
  });
  writeChildren(id, input);
  return getRecipe(id);
});

export function getRecipe(id: string): Recipe | null {
  const row = db.prepare('SELECT * FROM recipes WHERE id = ?').get(id) as RecipeRow | undefined;
  return row ? rowToRecipe(row) : null;
}

export function deleteRecipe(id: string): boolean {
  const result = db.prepare('DELETE FROM recipes WHERE id = ?').run(id);
  db.prepare('DELETE FROM tags WHERE id NOT IN (SELECT tag_id FROM recipe_tags)').run();
  return result.changes > 0;
}

export function markCooked(id: string): Recipe | null {
  const result = db
    .prepare('UPDATE recipes SET cooked_count = cooked_count + 1, last_cooked_at = ? WHERE id = ?')
    .run(now(), id);
  return result.changes ? getRecipe(id) : null;
}

const SORT_SQL: Record<string, string> = {
  recent: 'r.updated_at DESC',
  title: 'r.title COLLATE NOCASE ASC',
  rating: 'r.rating DESC, r.updated_at DESC',
  time: 'COALESCE(r.prep_minutes, 0) + COALESCE(r.cook_minutes, 0) ASC, r.title ASC',
  cooked: 'r.cooked_count DESC, r.updated_at DESC',
};

export function listRecipes(query: z.infer<typeof listQuerySchema>): { items: RecipeCard[]; total: number } {
  const where: string[] = [];
  const params: Record<string, unknown> = {};

  if (query.q?.trim()) {
    where.push('r.id IN (SELECT recipe_id FROM recipe_search WHERE haystack LIKE @q)');
    params.q = `%${normalize(query.q)}%`;
  }
  if (query.tag) {
    where.push('r.id IN (SELECT rt.recipe_id FROM recipe_tags rt JOIN tags t ON t.id = rt.tag_id WHERE t.slug = @tag)');
    params.tag = slugify(query.tag);
  }
  if (query.favorite === '1') where.push('r.favorite = 1');

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = (db.prepare(`SELECT COUNT(*) AS n FROM recipes r ${whereSql}`).get(params) as { n: number }).n;

  const rows = db.prepare(
    `SELECT r.*, (SELECT COUNT(*) FROM ingredients i WHERE i.recipe_id = r.id) AS ingredient_count
     FROM recipes r ${whereSql}
     ORDER BY ${SORT_SQL[query.sort] ?? SORT_SQL.recent}
     LIMIT @limit OFFSET @offset`,
  ).all({ ...params, limit: query.limit, offset: query.offset }) as Array<RecipeRow & { ingredient_count: number }>;

  const items = rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    image: row.image ?? '',
    servings: row.servings,
    prepMinutes: row.prep_minutes,
    cookMinutes: row.cook_minutes,
    difficulty: row.difficulty,
    rating: row.rating,
    favorite: row.favorite === 1,
    cookedCount: row.cooked_count,
    tags: tagsOf(row.id),
    ingredientCount: row.ingredient_count,
    updatedAt: row.updated_at,
  }));
  return { items, total };
}

export function listTags(): Array<{ name: string; slug: string; count: number }> {
  return db.prepare(
    `SELECT t.name, t.slug, COUNT(rt.recipe_id) AS count
     FROM tags t LEFT JOIN recipe_tags rt ON rt.tag_id = t.id
     GROUP BY t.id ORDER BY count DESC, t.name ASC`,
  ).all() as Array<{ name: string; slug: string; count: number }>;
}

/** Distinct ingredient names, most used first – powers the pantry autocomplete. */
export function listIngredientNames(limit = 500): Array<{ name: string; count: number }> {
  return db.prepare(
    `SELECT name, COUNT(*) AS count FROM ingredients
     GROUP BY name_norm ORDER BY count DESC, name ASC LIMIT ?`,
  ).all(limit) as Array<{ name: string; count: number }>;
}

export interface PantryMatch {
  recipe: RecipeCard;
  have: string[];
  missing: string[];
  coverage: number;
}

/**
 * Ranks recipes by how much of them the user can already cook.
 * Optional ingredients can be ignored so a missing garnish does not hide a hit.
 */
export function searchByPantry(query: z.infer<typeof pantryQuerySchema>): PantryMatch[] {
  const pantry = query.ingredients.map((i) => i.trim()).filter(Boolean);
  if (query.assumeStaples) pantry.push(...PANTRY_STAPLES);
  const excluded = query.exclude.map((i) => i.trim()).filter(Boolean);

  const rows = db.prepare('SELECT recipe_id, name, optional FROM ingredients').all() as Array<{
    recipe_id: string; name: string; optional: number;
  }>;

  const byRecipe = new Map<string, Array<{ name: string; optional: boolean }>>();
  for (const row of rows) {
    const list = byRecipe.get(row.recipe_id) ?? [];
    list.push({ name: row.name, optional: row.optional === 1 });
    byRecipe.set(row.recipe_id, list);
  }

  const matches: Array<{ id: string; have: string[]; missing: string[]; coverage: number }> = [];
  for (const [recipeId, ingredients] of byRecipe) {
    if (excluded.some((bad) => ingredients.some((i) => ingredientsMatch(i.name, bad)))) continue;

    const relevant = query.ignoreOptional ? ingredients.filter((i) => !i.optional) : ingredients;
    if (!relevant.length) continue;

    const have: string[] = [];
    const missing: string[] = [];
    for (const ingredient of relevant) {
      if (pantry.some((item) => ingredientsMatch(ingredient.name, item))) have.push(ingredient.name);
      else missing.push(ingredient.name);
    }
    if (!have.length || missing.length > query.maxMissing) continue;
    matches.push({ id: recipeId, have, missing, coverage: have.length / relevant.length });
  }

  matches.sort((a, b) => b.coverage - a.coverage || a.missing.length - b.missing.length);

  const result: PantryMatch[] = [];
  for (const match of matches) {
    const card = cardById(match.id);
    if (!card) continue;
    result.push({ recipe: card, have: match.have, missing: match.missing, coverage: match.coverage });
    if (result.length >= query.limit) break;
  }
  return result;
}

function cardById(id: string): RecipeCard | null {
  const row = db.prepare(
    `SELECT r.*, (SELECT COUNT(*) FROM ingredients i WHERE i.recipe_id = r.id) AS ingredient_count
     FROM recipes r WHERE r.id = ?`,
  ).get(id) as (RecipeRow & { ingredient_count: number }) | undefined;
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    image: row.image ?? '',
    servings: row.servings,
    prepMinutes: row.prep_minutes,
    cookMinutes: row.cook_minutes,
    difficulty: row.difficulty,
    rating: row.rating,
    favorite: row.favorite === 1,
    cookedCount: row.cooked_count,
    tags: tagsOf(row.id),
    ingredientCount: row.ingredient_count,
    updatedAt: row.updated_at,
  };
}

export function stats(): { recipes: number; tags: number; ingredients: number; cooked: number } {
  const one = (sql: string): number => (db.prepare(sql).get() as { n: number }).n;
  return {
    recipes: one('SELECT COUNT(*) AS n FROM recipes'),
    tags: one('SELECT COUNT(*) AS n FROM tags'),
    ingredients: one('SELECT COUNT(DISTINCT name_norm) AS n FROM ingredients'),
    cooked: one('SELECT COALESCE(SUM(cooked_count), 0) AS n FROM recipes'),
  };
}
