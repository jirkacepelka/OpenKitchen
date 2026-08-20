/**
 * Text helpers shared by search, import and ingredient parsing.
 *
 * Everything here is deliberately language-agnostic with a bias towards Czech
 * and English, the two languages the UI ships with. Matching is done on a
 * diacritics-free, lower-cased form so that "Mrkev" finds "mrkví".
 */

const VULGAR_FRACTIONS: Record<string, number> = {
  '½': 0.5, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 0.25, '¾': 0.75,
  '⅕': 0.2, '⅖': 0.4, '⅗': 0.6, '⅘': 0.8, '⅙': 1 / 6,
  '⅚': 5 / 6, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875,
};

/** Lower-cases, strips diacritics and collapses whitespace. */
export function normalize(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function slugify(input: string): string {
  return normalize(input)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

/** Words that describe preparation rather than the ingredient itself. */
const NOISE_WORDS = new Set([
  'cerstvy', 'cerstva', 'cerstve', 'cerstvych', 'mlety', 'mleta', 'mlete',
  'nasekany', 'nasekana', 'nasekane', 'najemno', 'nahrubo', 'sekany', 'sekana',
  'strouhany', 'strouhana', 'strouhane', 'susene', 'suseny', 'susena',
  'na', 'do', 'z', 've', 'v', 'a', 'nebo', 'podle', 'chuti', 'kostky', 'platky',
  'fresh', 'ground', 'chopped', 'minced', 'grated', 'dried', 'finely', 'roughly',
  'of', 'to', 'taste', 'large', 'small', 'medium',
]);

/**
 * Reduces an ingredient name to the words that identify it, e.g.
 * "čerstvá nasekaná petržel" -> "petrzel".
 */
export function ingredientKey(name: string): string {
  const cleaned = normalize(name)
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9 ]+/g, ' ');
  const words = cleaned.split(' ').filter((w) => w.length > 1 && !NOISE_WORDS.has(w));
  return (words.length ? words : cleaned.split(' ').filter(Boolean)).join(' ').trim();
}

/**
 * Czech and English inflect the tail of a word ("mrkev" / "mrkve" / "mrkví"),
 * so two words are treated as the same ingredient when they share a long
 * enough head. Four characters keeps "mouka"/"mouky" together while leaving
 * "maso"/"máslo" apart.
 */
const STEM_MATCH_LENGTH = 4;

/**
 * Folds away the two endings Czech uses most: a case suffix ("mrkve" -> "mrkv")
 * and the fleeting -e- that disappears when a word is inflected
 * ("mrkev" -> "mrkv", "hrnek" -> "hrnk", "cukr" stays "cukr").
 */
function deflate(word: string): string {
  const stripped = word.replace(/[aeiouy]+$/, '');
  const base = stripped.length >= 3 ? stripped : word;
  return base.replace(/([bcdfghjklmnprstvwxz])e([bcdfghjklmnprstvwxz])$/, '$1$2');
}

function sharedPrefixLength(a: string, b: string): number {
  const max = Math.min(a.length, b.length);
  let i = 0;
  while (i < max && a[i] === b[i]) i += 1;
  return i;
}

/**
 * True when two ingredient names most likely refer to the same thing.
 * Compares word by word so that "olivový olej" matches "olej olivový".
 */
export function ingredientsMatch(a: string, b: string): boolean {
  const left = ingredientKey(a);
  const right = ingredientKey(b);
  if (!left || !right) return false;
  if (left === right) return true;
  if (left.includes(right) || right.includes(left)) return true;

  const leftWords = left.split(' ');
  const rightWords = right.split(' ');
  return leftWords.some((lw) =>
    rightWords.some((rw) => {
      if (lw === rw) return true;
      if (lw.length < STEM_MATCH_LENGTH || rw.length < STEM_MATCH_LENGTH) return false;
      const ls = deflate(lw);
      const rs = deflate(rw);
      if (ls === rs) return true;
      return sharedPrefixLength(ls, rs) >= STEM_MATCH_LENGTH;
    }),
  );
}

const UNITS = [
  // metric / volume / weight
  'g', 'gr', 'gram', 'gramu', 'gramy', 'gramů', 'kg', 'dkg', 'dag', 'mg',
  'ml', 'dl', 'l', 'litr', 'litru', 'litry', 'litrů',
  // czech kitchen units
  'ks', 'kus', 'kusy', 'kusů', 'lzice', 'lžíce', 'lžíci', 'lžic', 'lzicka',
  'lžička', 'lžičky', 'lžiček', 'pl', 'kl', 'hrnek', 'hrnku', 'hrnky', 'sklenice',
  'spetka', 'špetka', 'špetky', 'balení', 'baleni', 'plátek', 'platek', 'plátky',
  'stroužek', 'strouzek', 'stroužky', 'konzerva', 'sáček', 'sacek', 'svazek',
  'kostka', 'kostky', 'hrst', 'kapka', 'kapky',
  // english
  'cup', 'cups', 'tbsp', 'tablespoon', 'tablespoons', 'tsp', 'teaspoon',
  'teaspoons', 'oz', 'ounce', 'ounces', 'lb', 'lbs', 'pound', 'pounds',
  'pinch', 'clove', 'cloves', 'slice', 'slices', 'can', 'cans', 'package',
  'packages', 'bunch', 'handful', 'piece', 'pieces', 'quart', 'pint', 'gallon',
];
const UNIT_LOOKUP = new Set(UNITS.map((u) => normalize(u)));

export interface ParsedIngredient {
  quantity: number | null;
  unit: string;
  name: string;
  note: string;
  optional: boolean;
}

/** Parses "2 lžíce olivového oleje (extra panenského)" into structured parts. */
export function parseIngredientLine(line: string): ParsedIngredient {
  let rest = line.trim().replace(/^[-*•]\s*/, '');
  let note = '';
  let optional = false;

  const noteMatch = rest.match(/\(([^)]*)\)\s*$/);
  if (noteMatch) {
    note = noteMatch[1].trim();
    rest = rest.slice(0, noteMatch.index).trim();
  }
  if (/(volitelne|nepovinne|optional|dle chuti|podle chuti|to taste)/.test(normalize(`${rest} ${note}`))) {
    optional = true;
  }

  let quantity: number | null = null;
  const quantityPattern = /^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?|[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])\s*/;
  const quantityMatch = rest.match(quantityPattern);
  if (quantityMatch) {
    quantity = parseQuantity(quantityMatch[1]);
    rest = rest.slice(quantityMatch[0].length);
  }

  let unit = '';
  const unitMatch = rest.match(/^([\p{L}]+)\.?\s+/u);
  if (unitMatch && UNIT_LOOKUP.has(normalize(unitMatch[1]))) {
    unit = unitMatch[1].replace(/\.$/, '');
    rest = rest.slice(unitMatch[0].length);
  } else if (quantity !== null) {
    // "200g mouky" – unit glued to the number
    const gluedMatch = rest.match(/^([\p{L}]{1,4})\s+/u);
    if (gluedMatch && UNIT_LOOKUP.has(normalize(gluedMatch[1]))) {
      unit = gluedMatch[1];
      rest = rest.slice(gluedMatch[0].length);
    }
  }

  return { quantity, unit: unit.trim(), name: rest.trim(), note, optional };
}

/** Parses "1 1/2", "1,5", "2-3" or "½" into a number. */
export function parseQuantity(raw: string): number | null {
  const value = raw.trim();
  if (!value) return null;
  if (VULGAR_FRACTIONS[value] !== undefined) return VULGAR_FRACTIONS[value];

  const range = value.match(/^(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)$/);
  if (range) {
    // A range is stored as its lower bound; the original text stays in the name.
    return Number.parseFloat(range[1].replace(',', '.'));
  }

  const mixed = value.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) {
    return Number.parseInt(mixed[1], 10) + Number.parseInt(mixed[2], 10) / Number.parseInt(mixed[3], 10);
  }

  const fraction = value.match(/^(\d+)\/(\d+)$/);
  if (fraction) {
    const denominator = Number.parseInt(fraction[2], 10);
    return denominator === 0 ? null : Number.parseInt(fraction[1], 10) / denominator;
  }

  const plain = Number.parseFloat(value.replace(',', '.'));
  return Number.isFinite(plain) ? plain : null;
}

/** Renders 0.5 as "1/2" and 1.25 as "1 1/4"; falls back to a short decimal. */
export function formatQuantity(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '';
  const rounded = Math.round(value * 1000) / 1000;
  const whole = Math.floor(rounded);
  const fraction = rounded - whole;
  const known: Array<[number, string]> = [
    [0.125, '1/8'], [0.25, '1/4'], [1 / 3, '1/3'], [0.375, '3/8'], [0.5, '1/2'],
    [0.625, '5/8'], [2 / 3, '2/3'], [0.75, '3/4'], [0.875, '7/8'],
  ];
  const hit = known.find(([v]) => Math.abs(v - fraction) < 0.02);
  if (hit) return whole ? `${whole} ${hit[1]}` : hit[1];
  if (fraction < 0.01) return String(whole);
  return String(Math.round(rounded * 100) / 100);
}

/** Finds "10 minut" / "for 2 hours" in a step and turns it into a timer. */
export function detectTimerSeconds(text: string): number | null {
  const pattern = /(\d+(?:[.,]\d+)?)\s*(?:[-–]\s*\d+(?:[.,]\d+)?\s*)?(hodin\w*|hod|h\b|minut\w*|min\b|sekund\w*|sec\b|s\b|hours?|hrs?|minutes?|mins?|seconds?)/gi;
  let best: number | null = null;
  for (const match of text.matchAll(pattern)) {
    const amount = Number.parseFloat(match[1].replace(',', '.'));
    if (!Number.isFinite(amount)) continue;
    const unit = normalize(match[2]);
    let seconds: number;
    if (unit.startsWith('hod') || unit === 'h' || unit.startsWith('hour') || unit.startsWith('hr')) {
      seconds = amount * 3600;
    } else if (unit.startsWith('min')) {
      seconds = amount * 60;
    } else {
      seconds = amount;
    }
    if (seconds >= 10 && seconds <= 24 * 3600 && (best === null || seconds > best)) {
      best = Math.round(seconds);
    }
  }
  return best;
}

/** Things nearly every kitchen has; excluded from "missing" unless asked for. */
export const PANTRY_STAPLES = [
  'sůl', 'pepř', 'voda', 'cukr', 'olej', 'rostlinný olej', 'mouka',
  'salt', 'pepper', 'water', 'sugar', 'oil', 'flour',
];
