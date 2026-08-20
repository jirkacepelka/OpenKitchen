/**
 * Download and upload of recipes, one at a time.
 *
 *   GET  /api/recipes/:id/download  -> a schema.org JSON file the browser saves
 *   POST /api/import/file           -> a single uploaded .json / .html file
 *   POST /api/import/url            -> a single recipe scraped from a URL
 *
 * Import is a two-step flow: the endpoints return a parsed *preview* and only
 * store it when `save` is set, so the user can look before anything lands in
 * the collection.
 */
import { Router } from 'express';
import multer from 'multer';
import { config } from '../config.js';
import { HttpError, wrap } from '../lib/http.js';
import { collectRecipes, exportFileName, toSchemaOrg } from '../lib/format.js';
import { extractRecipes, fetchHtml, ImportError } from '../lib/scrape.js';
import { createRecipe, getRecipe } from '../lib/repo.js';
import type { RecipeInput } from '../lib/schema.js';

export const transferRouter: Router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxImportBytes, files: 1 },
});

transferRouter.get('/recipes/:id/download', wrap((req, res) => {
  const recipe = getRecipe(req.params.id);
  if (!recipe) throw new HttpError(404, 'Recipe not found.');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${exportFileName(recipe.title)}"`);
  res.send(JSON.stringify(toSchemaOrg(recipe), null, 2));
}));

function respond(res: import('express').Response, recipes: RecipeInput[], save: boolean): void {
  if (!recipes.length) throw new HttpError(422, 'No recipe was found in that file or page.');
  const recipe = recipes[0];
  if (!save) {
    res.json({ saved: false, recipe, more: recipes.length - 1 });
    return;
  }
  res.status(201).json({ saved: true, recipe: createRecipe(recipe), more: recipes.length - 1 });
}

const wantsSave = (value: unknown): boolean => value === true || value === 'true' || value === '1';

transferRouter.post('/import/file', upload.single('file'), wrap((req, res) => {
  if (!req.file) throw new HttpError(400, 'No file was uploaded.');
  const text = req.file.buffer.toString('utf-8');
  const isHtml = /^\s*</.test(text);

  let recipes: RecipeInput[];
  if (isHtml) {
    recipes = extractRecipes(text, '');
  } else {
    try {
      recipes = collectRecipes(JSON.parse(text));
    } catch (error) {
      throw new HttpError(422, `The file is not valid JSON: ${(error as Error).message}`);
    }
  }
  respond(res, recipes, wantsSave(req.body?.save));
}));

transferRouter.post('/import/url', wrap(async (req, res) => {
  if (!config.allowUrlImport) throw new HttpError(403, 'Importing from a URL is disabled on this server.');
  const url = String(req.body?.url ?? '').trim();
  if (!url) throw new HttpError(400, 'A URL is required.');

  try {
    const { html, finalUrl } = await fetchHtml(url);
    respond(res, extractRecipes(html, finalUrl), wantsSave(req.body?.save));
  } catch (error) {
    if (error instanceof ImportError) throw new HttpError(error.status, error.message);
    throw error;
  }
}));
