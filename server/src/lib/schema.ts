import { z } from 'zod';

export const ingredientSchema = z.object({
  group: z.string().max(120).default(''),
  quantity: z.number().finite().nonnegative().nullable().default(null),
  unit: z.string().max(40).default(''),
  name: z.string().min(1).max(300),
  note: z.string().max(300).default(''),
  optional: z.boolean().default(false),
});

export const stepSchema = z.object({
  text: z.string().min(1).max(5000),
  timerSeconds: z.number().int().positive().max(24 * 3600).nullable().default(null),
});

export const recipeInputSchema = z.object({
  title: z.string().min(1).max(300),
  description: z.string().max(4000).default(''),
  image: z.string().max(500).default(''),
  servings: z.number().positive().max(1000).nullable().default(null),
  servingsUnit: z.string().max(40).default(''),
  prepMinutes: z.number().int().nonnegative().max(100000).nullable().default(null),
  cookMinutes: z.number().int().nonnegative().max(100000).nullable().default(null),
  difficulty: z.enum(['', 'easy', 'medium', 'hard']).default(''),
  cuisine: z.string().max(120).default(''),
  notes: z.string().max(10000).default(''),
  sourceName: z.string().max(300).default(''),
  sourceUrl: z.string().max(2000).default(''),
  rating: z.number().int().min(0).max(5).default(0),
  favorite: z.boolean().default(false),
  tags: z.array(z.string().min(1).max(60)).max(40).default([]),
  ingredients: z.array(ingredientSchema).max(200).default([]),
  steps: z.array(stepSchema).max(200).default([]),
});

export type RecipeInput = z.infer<typeof recipeInputSchema>;
export type IngredientInput = z.infer<typeof ingredientSchema>;
export type StepInput = z.infer<typeof stepSchema>;

export interface Recipe extends RecipeInput {
  id: string;
  cookedCount: number;
  lastCookedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export const listQuerySchema = z.object({
  q: z.string().max(200).optional(),
  tag: z.string().max(60).optional(),
  favorite: z.enum(['0', '1']).optional(),
  sort: z.enum(['recent', 'title', 'rating', 'time', 'cooked']).default('recent'),
  limit: z.coerce.number().int().min(1).max(200).default(60),
  offset: z.coerce.number().int().min(0).default(0),
});

export const pantryQuerySchema = z.object({
  ingredients: z.array(z.string().min(1).max(120)).min(1).max(60),
  /** How many missing ingredients a recipe may still have to be listed. */
  maxMissing: z.number().int().min(0).max(20).default(3),
  /** Ingredients the recipe must not contain (allergies, dislikes). */
  exclude: z.array(z.string().min(1).max(120)).max(40).default([]),
  ignoreOptional: z.boolean().default(true),
  /** Treat salt, pepper, water and friends as always available. */
  assumeStaples: z.boolean().default(true),
  limit: z.number().int().min(1).max(100).default(40),
});
