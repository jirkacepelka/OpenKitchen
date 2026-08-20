/**
 * Conversion between Open Kitchen recipes and schema.org/Recipe JSON-LD.
 *
 * schema.org is what recipe sites publish and what Mealie, Tandoor, Paprika and
 * friends can read, so it is the interchange format for single-recipe
 * download/upload. Everything schema.org has no room for (step timers,
 * ingredient groups, optional flags) travels in an `x-openKitchen` extension
 * that other apps simply ignore.
 */
import { detectTimerSeconds, formatQuantity, parseIngredientLine, parseQuantity } from './text.js';
import { recipeInputSchema, type Recipe, type RecipeInput } from './schema.js';

export const EXPORT_KEY = 'x-openKitchen';

export function toSchemaOrg(recipe: Recipe): Record<string, unknown> {
  const totalMinutes = (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0);
  return {
    '@context': 'https://schema.org',
    '@type': 'Recipe',
    name: recipe.title,
    description: recipe.description || undefined,
    image: recipe.image || undefined,
    recipeYield: recipe.servings
      ? `${formatQuantity(recipe.servings)} ${recipe.servingsUnit || 'servings'}`.trim()
      : undefined,
    prepTime: minutesToIso(recipe.prepMinutes),
    cookTime: minutesToIso(recipe.cookMinutes),
    totalTime: totalMinutes ? minutesToIso(totalMinutes) : undefined,
    recipeCuisine: recipe.cuisine || undefined,
    keywords: recipe.tags.length ? recipe.tags.join(', ') : undefined,
    recipeIngredient: recipe.ingredients.map(renderIngredient),
    recipeInstructions: recipe.steps.map((step, index) => ({
      '@type': 'HowToStep',
      position: index + 1,
      text: step.text,
    })),
    author: recipe.sourceName ? { '@type': 'Organization', name: recipe.sourceName } : undefined,
    url: recipe.sourceUrl || undefined,
    aggregateRating: recipe.rating
      ? { '@type': 'AggregateRating', ratingValue: recipe.rating, ratingCount: 1, bestRating: 5 }
      : undefined,
    [EXPORT_KEY]: {
      version: 1,
      difficulty: recipe.difficulty || undefined,
      notes: recipe.notes || undefined,
      servingsUnit: recipe.servingsUnit || undefined,
      favorite: recipe.favorite || undefined,
      ingredients: recipe.ingredients,
      steps: recipe.steps,
      exportedAt: new Date().toISOString(),
    },
  };
}

function renderIngredient(ingredient: RecipeInput['ingredients'][number]): string {
  const parts = [formatQuantity(ingredient.quantity), ingredient.unit, ingredient.name].filter(Boolean);
  let line = parts.join(' ').trim();
  if (ingredient.note) line += ` (${ingredient.note})`;
  return line;
}

export function minutesToIso(minutes: number | null): string | undefined {
  if (!minutes || minutes <= 0) return undefined;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `PT${hours ? `${hours}H` : ''}${rest ? `${rest}M` : ''}` || undefined;
}

export function isoToMinutes(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.round(value);
  if (typeof value !== 'string') return null;
  const iso = value.trim().match(/^P(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i);
  if (iso) {
    const [, days, hours, minutes, seconds] = iso;
    const total = (Number(days ?? 0) * 1440) + (Number(hours ?? 0) * 60) + Number(minutes ?? 0) + (Number(seconds ?? 0) / 60);
    return total > 0 ? Math.round(total) : null;
  }
  const loose = value.match(/(\d+(?:[.,]\d+)?)\s*(hodin\w*|hod|h|minut\w*|min|m)\b/i);
  if (loose) {
    const amount = Number.parseFloat(loose[1].replace(',', '.'));
    return /^h|hod/i.test(loose[2]) ? Math.round(amount * 60) : Math.round(amount);
  }
  return null;
}

function asArray(value: unknown): unknown[] {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

function firstString(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value)) {
    for (const entry of value) {
      const found = firstString(entry);
      if (found) return found;
    }
    return '';
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return firstString(record.url ?? record.name ?? record.text ?? record['@id'] ?? record.contentUrl);
  }
  return '';
}

function flattenInstructions(value: unknown): string[] {
  const out: string[] = [];
  for (const entry of asArray(value)) {
    if (typeof entry === 'string') {
      out.push(...entry.split(/\r?\n+/).map((s) => s.trim()).filter(Boolean));
      continue;
    }
    if (entry && typeof entry === 'object') {
      const record = entry as Record<string, unknown>;
      const type = String(record['@type'] ?? '');
      if (type === 'HowToSection' && record.itemListElement) {
        out.push(...flattenInstructions(record.itemListElement));
        continue;
      }
      const text = firstString(record.text ?? record.name ?? record.description);
      if (text) out.push(text);
    }
  }
  return out.map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

function parseYield(value: unknown): { servings: number | null; unit: string } {
  const raw = firstString(value);
  if (!raw) return { servings: null, unit: '' };
  const match = raw.match(/(\d+(?:[.,]\d+)?(?:\/\d+)?)\s*(.*)$/);
  if (!match) return { servings: null, unit: raw.slice(0, 40) };
  return { servings: parseQuantity(match[1]), unit: match[2].trim().slice(0, 40) };
}

function parseKeywords(value: unknown): string[] {
  const seen = new Set<string>();
  for (const entry of asArray(value)) {
    const text = firstString(entry);
    for (const piece of text.split(/[,;|]/)) {
      const tag = piece.trim();
      if (tag && tag.length <= 60) seen.add(tag);
    }
  }
  return [...seen].slice(0, 40);
}

/** Turns any schema.org-ish Recipe object into validated input. */
export function fromSchemaOrg(raw: Record<string, unknown>): RecipeInput {
  const extension = (raw[EXPORT_KEY] ?? {}) as Record<string, unknown>;
  const { servings, unit } = parseYield(raw.recipeYield ?? raw.yield);

  const ingredients = Array.isArray(extension.ingredients) && extension.ingredients.length
    ? extension.ingredients
    : asArray(raw.recipeIngredient ?? raw.ingredients)
      .map((entry) => firstString(entry))
      .filter(Boolean)
      .map((line) => {
        const parsed = parseIngredientLine(line);
        return { group: '', ...parsed };
      });

  const steps = Array.isArray(extension.steps) && extension.steps.length
    ? extension.steps
    : flattenInstructions(raw.recipeInstructions ?? raw.instructions ?? raw.steps).map((text) => ({
        text,
        timerSeconds: detectTimerSeconds(text),
      }));

  const prepMinutes = isoToMinutes(raw.prepTime);
  const cookMinutes = isoToMinutes(raw.cookTime ?? raw.performTime);
  const totalMinutes = isoToMinutes(raw.totalTime);

  const rating = raw.aggregateRating && typeof raw.aggregateRating === 'object'
    ? Math.round(Number((raw.aggregateRating as Record<string, unknown>).ratingValue ?? 0))
    : 0;

  return recipeInputSchema.parse({
    title: firstString(raw.name ?? raw.title ?? raw.headline) || 'Bez názvu',
    description: firstString(raw.description).slice(0, 4000),
    image: firstString(raw.image ?? raw.thumbnailUrl).slice(0, 500),
    servings: typeof extension.servings === 'number' ? extension.servings : servings,
    servingsUnit: firstString(extension.servingsUnit) || unit,
    prepMinutes,
    cookMinutes: cookMinutes ?? (totalMinutes && prepMinutes ? Math.max(totalMinutes - prepMinutes, 0) : totalMinutes),
    difficulty: ['easy', 'medium', 'hard'].includes(String(extension.difficulty)) ? extension.difficulty : '',
    cuisine: firstString(raw.recipeCuisine).slice(0, 120),
    notes: firstString(extension.notes).slice(0, 10000),
    sourceName: firstString(raw.author ?? raw.publisher ?? extension.sourceName).slice(0, 300),
    sourceUrl: firstString(raw.url ?? raw['@id'] ?? extension.sourceUrl).slice(0, 2000),
    rating: rating >= 0 && rating <= 5 ? rating : 0,
    favorite: extension.favorite === true,
    tags: parseKeywords(raw.keywords ?? raw.recipeCategory ?? extension.tags),
    ingredients,
    steps,
  });
}

/** Walks arbitrary JSON (object, array or @graph) and pulls out every recipe. */
export function collectRecipes(payload: unknown, depth = 0): RecipeInput[] {
  if (depth > 6 || payload === null || typeof payload !== 'object') return [];
  if (Array.isArray(payload)) return payload.flatMap((entry) => collectRecipes(entry, depth + 1));

  const record = payload as Record<string, unknown>;
  const types = asArray(record['@type']).map((t) => String(t).toLowerCase());
  if (types.includes('recipe')) return [fromSchemaOrg(record)];

  if (record['@graph']) return collectRecipes(record['@graph'], depth + 1);
  if (record.recipe) return collectRecipes(record.recipe, depth + 1);
  if (record.recipes) return collectRecipes(record.recipes, depth + 1);

  // A plain Open Kitchen export (or hand-written JSON) without @type.
  if (typeof record.name === 'string' || typeof record.title === 'string') {
    const hasBody = record.recipeIngredient || record.ingredients || record.recipeInstructions || record.steps;
    if (hasBody) return [fromSchemaOrg(record)];
  }
  return [];
}

/** Safe filename for a downloaded recipe, e.g. "svickova-na-smetane.json". */
export function exportFileName(title: string): string {
  const base = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${base || 'recipe'}.json`;
}
