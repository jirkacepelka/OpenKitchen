import { Router } from 'express';
import { HttpError, wrap } from '../lib/http.js';
import { listQuerySchema, pantryQuerySchema, recipeInputSchema } from '../lib/schema.js';
import {
  createRecipe, deleteRecipe, getRecipe, listIngredientNames, listRecipes, listTags,
  markCooked, searchByPantry, stats, updateRecipe,
} from '../lib/repo.js';

export const recipesRouter: Router = Router();

recipesRouter.get('/recipes', wrap((req, res) => {
  const query = listQuerySchema.parse(req.query);
  res.json(listRecipes(query));
}));

recipesRouter.post('/recipes', wrap((req, res) => {
  const input = recipeInputSchema.parse(req.body);
  res.status(201).json(createRecipe(input));
}));

recipesRouter.get('/recipes/:id', wrap((req, res) => {
  const recipe = getRecipe(req.params.id);
  if (!recipe) throw new HttpError(404, 'Recipe not found.');
  res.json(recipe);
}));

recipesRouter.put('/recipes/:id', wrap((req, res) => {
  const input = recipeInputSchema.parse(req.body);
  const recipe = updateRecipe(req.params.id, input);
  if (!recipe) throw new HttpError(404, 'Recipe not found.');
  res.json(recipe);
}));

recipesRouter.delete('/recipes/:id', wrap((req, res) => {
  if (!deleteRecipe(req.params.id)) throw new HttpError(404, 'Recipe not found.');
  res.status(204).end();
}));

/** Bumps the "cooked" counter when a cooking session is finished. */
recipesRouter.post('/recipes/:id/cooked', wrap((req, res) => {
  const recipe = markCooked(req.params.id);
  if (!recipe) throw new HttpError(404, 'Recipe not found.');
  res.json(recipe);
}));

recipesRouter.post('/search/pantry', wrap((req, res) => {
  const query = pantryQuerySchema.parse(req.body);
  res.json({ items: searchByPantry(query) });
}));

recipesRouter.get('/tags', wrap((_req, res) => res.json({ items: listTags() })));

recipesRouter.get('/ingredients', wrap((_req, res) => res.json({ items: listIngredientNames() })));

recipesRouter.get('/stats', wrap((_req, res) => res.json(stats())));
