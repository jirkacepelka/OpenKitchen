export interface Ingredient {
  group: string;
  quantity: number | null;
  unit: string;
  name: string;
  note: string;
  optional: boolean;
}

export interface Step {
  text: string;
  timerSeconds: number | null;
}

export interface RecipeInput {
  title: string;
  description: string;
  image: string;
  servings: number | null;
  servingsUnit: string;
  prepMinutes: number | null;
  cookMinutes: number | null;
  difficulty: '' | 'easy' | 'medium' | 'hard';
  cuisine: string;
  notes: string;
  sourceName: string;
  sourceUrl: string;
  rating: number;
  favorite: boolean;
  tags: string[];
  ingredients: Ingredient[];
  steps: Step[];
}

export interface Recipe extends RecipeInput {
  id: string;
  cookedCount: number;
  lastCookedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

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

export interface PantryMatch {
  recipe: RecipeCard;
  have: string[];
  missing: string[];
  coverage: number;
}

export interface ImportResult {
  saved: boolean;
  recipe: Recipe | RecipeInput;
  more: number;
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly issues: Array<{ path: string; message: string }> = []) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    headers: init?.body instanceof FormData
      ? init?.headers
      : { 'content-type': 'application/json', ...(init?.headers ?? {}) },
  });

  if (response.status === 204) return undefined as T;

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(
      (payload as { message?: string }).message ?? `Request failed (${response.status})`,
      response.status,
      (payload as { issues?: Array<{ path: string; message: string }> }).issues ?? [],
    );
  }
  return payload as T;
}

export interface ListQuery {
  q?: string;
  tag?: string;
  favorite?: boolean;
  sort?: 'recent' | 'title' | 'rating' | 'time' | 'cooked';
  limit?: number;
  offset?: number;
}

export const api = {
  listRecipes(query: ListQuery = {}): Promise<{ items: RecipeCard[]; total: number }> {
    const params = new URLSearchParams();
    if (query.q) params.set('q', query.q);
    if (query.tag) params.set('tag', query.tag);
    if (query.favorite) params.set('favorite', '1');
    if (query.sort) params.set('sort', query.sort);
    if (query.limit) params.set('limit', String(query.limit));
    if (query.offset) params.set('offset', String(query.offset));
    return request(`/recipes?${params.toString()}`);
  },

  getRecipe: (id: string): Promise<Recipe> => request(`/recipes/${id}`),

  createRecipe: (input: RecipeInput): Promise<Recipe> =>
    request('/recipes', { method: 'POST', body: JSON.stringify(input) }),

  updateRecipe: (id: string, input: RecipeInput): Promise<Recipe> =>
    request(`/recipes/${id}`, { method: 'PUT', body: JSON.stringify(input) }),

  deleteRecipe: (id: string): Promise<void> => request(`/recipes/${id}`, { method: 'DELETE' }),

  markCooked: (id: string): Promise<Recipe> => request(`/recipes/${id}/cooked`, { method: 'POST' }),

  listTags: (): Promise<{ items: Array<{ name: string; slug: string; count: number }> }> => request('/tags'),

  listIngredients: (): Promise<{ items: Array<{ name: string; count: number }> }> => request('/ingredients'),

  stats: (): Promise<{ recipes: number; tags: number; ingredients: number; cooked: number }> => request('/stats'),

  searchPantry(body: {
    ingredients: string[];
    maxMissing?: number;
    exclude?: string[];
    ignoreOptional?: boolean;
    assumeStaples?: boolean;
    limit?: number;
  }): Promise<{ items: PantryMatch[] }> {
    return request('/search/pantry', { method: 'POST', body: JSON.stringify(body) });
  },

  importFile(file: File, save: boolean): Promise<ImportResult> {
    const form = new FormData();
    form.append('file', file);
    form.append('save', save ? 'true' : 'false');
    return request('/import/file', { method: 'POST', body: form });
  },

  importUrl: (url: string, save: boolean): Promise<ImportResult> =>
    request('/import/url', { method: 'POST', body: JSON.stringify({ url, save }) }),

  async uploadImage(file: File): Promise<{ url: string }> {
    const form = new FormData();
    form.append('image', file);
    return request('/images', { method: 'POST', body: form });
  },

  parseIngredients: (text: string): Promise<{ items: Ingredient[] }> =>
    request('/parse/ingredients', { method: 'POST', body: JSON.stringify({ text }) }),

  downloadUrl: (id: string): string => `/api/recipes/${id}/download`,
};

export const emptyRecipe = (): RecipeInput => ({
  title: '',
  description: '',
  image: '',
  servings: 4,
  servingsUnit: '',
  prepMinutes: null,
  cookMinutes: null,
  difficulty: '',
  cuisine: '',
  notes: '',
  sourceName: '',
  sourceUrl: '',
  rating: 0,
  favorite: false,
  tags: [],
  ingredients: [{ group: '', quantity: null, unit: '', name: '', note: '', optional: false }],
  steps: [{ text: '', timerSeconds: null }],
});
