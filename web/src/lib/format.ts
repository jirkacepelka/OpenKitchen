import type { Ingredient } from './api';

const FRACTIONS: Array<[number, string]> = [
  [0.125, '⅛'], [0.25, '¼'], [1 / 3, '⅓'], [0.375, '⅜'], [0.5, '½'],
  [0.625, '⅝'], [2 / 3, '⅔'], [0.75, '¾'], [0.875, '⅞'],
];

/** Renders 0.5 as "½" and 1.25 as "1¼" so scaled amounts stay readable. */
export function formatQuantity(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '';
  const rounded = Math.round(value * 1000) / 1000;
  if (rounded >= 10) return String(Math.round(rounded));
  const whole = Math.floor(rounded);
  const fraction = rounded - whole;
  const hit = FRACTIONS.find(([v]) => Math.abs(v - fraction) < 0.02);
  if (hit) return whole ? `${whole}${hit[1]}` : hit[1];
  if (fraction < 0.01) return String(whole);
  return String(Math.round(rounded * 100) / 100);
}

export function scaleIngredient(ingredient: Ingredient, factor: number): string {
  if (ingredient.quantity === null) return '';
  return formatQuantity(ingredient.quantity * factor);
}

export function formatDuration(minutes: number | null, t: (key: 'common.minutes' | 'common.hours') => string): string {
  if (!minutes || minutes <= 0) return '';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} ${t('common.minutes')}`;
  return rest ? `${hours} ${t('common.hours')} ${rest} ${t('common.minutes')}` : `${hours} ${t('common.hours')}`;
}

/** mm:ss (or h:mm:ss) for the cooking timer. */
export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const rest = safe % 60;
  const pad = (n: number): string => String(n).padStart(2, '0');
  return hours ? `${hours}:${pad(minutes)}:${pad(rest)}` : `${minutes}:${pad(rest)}`;
}

export function ingredientLine(ingredient: Ingredient, factor = 1): string {
  const amount = scaleIngredient(ingredient, factor);
  return [amount, ingredient.unit, ingredient.name].filter(Boolean).join(' ');
}
