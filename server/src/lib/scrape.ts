/**
 * Imports a single recipe from a public URL.
 *
 * Only JSON-LD (and microdata as a fallback) is read – no headless browser, no
 * site-specific scrapers. Requests to private network ranges are refused so the
 * import endpoint cannot be used to probe the LAN the server sits on.
 */
import dns from 'node:dns/promises';
import net from 'node:net';
import { collectRecipes } from './format.js';
import type { RecipeInput } from './schema.js';

const FETCH_TIMEOUT_MS = 15_000;
const MAX_HTML_BYTES = 4 * 1024 * 1024;

export class ImportError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

function isPrivateAddress(address: string): boolean {
  if (net.isIPv4(address)) {
    const [a, b] = address.split('.').map(Number);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 169 && b === 254) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  const lower = address.toLowerCase();
  return lower === '::1' || lower === '::' || lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80');
}

async function assertPublicUrl(target: URL): Promise<void> {
  if (target.protocol !== 'http:' && target.protocol !== 'https:') {
    throw new ImportError('Only http(s) URLs can be imported.');
  }
  const host = target.hostname.replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new ImportError('Refusing to fetch from a local address.');
  }
  if (net.isIP(host) && isPrivateAddress(host)) {
    throw new ImportError('Refusing to fetch from a private address.');
  }
  if (!net.isIP(host)) {
    const records = await dns.lookup(host, { all: true }).catch(() => []);
    if (!records.length) throw new ImportError('Host could not be resolved.');
    if (records.some((record) => isPrivateAddress(record.address))) {
      throw new ImportError('Refusing to fetch from a private address.');
    }
  }
}

export async function fetchHtml(rawUrl: string): Promise<{ html: string; finalUrl: string }> {
  let target: URL;
  try {
    target = new URL(rawUrl);
  } catch {
    throw new ImportError('That does not look like a valid URL.');
  }
  await assertPublicUrl(target);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(target, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'user-agent': 'OpenKitchen/1.0 (+https://github.com/jirkacepelka/openkitchen)',
        accept: 'text/html,application/xhtml+xml,application/ld+json',
      },
    });
    if (!response.ok) throw new ImportError(`The page returned HTTP ${response.status}.`, 502);

    const buffer = await response.arrayBuffer();
    if (buffer.byteLength > MAX_HTML_BYTES) throw new ImportError('The page is too large to import.', 413);
    return { html: new TextDecoder('utf-8').decode(buffer), finalUrl: response.url || target.toString() };
  } catch (error) {
    if (error instanceof ImportError) throw error;
    if ((error as Error).name === 'AbortError') throw new ImportError('The page took too long to respond.', 504);
    throw new ImportError(`The page could not be fetched: ${(error as Error).message}`, 502);
  } finally {
    clearTimeout(timer);
  }
}

function decodeEntities(value: string): string {
  return value
    .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)));
}

/** Pulls every JSON-LD block out of a page and keeps the ones that are recipes. */
export function extractRecipes(html: string, sourceUrl: string): RecipeInput[] {
  const found: RecipeInput[] = [];
  const blocks = html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  for (const block of blocks) {
    const text = block[1].trim().replace(/^<!\[CDATA\[|\]\]>$/g, '');
    try {
      found.push(...collectRecipes(JSON.parse(text)));
    } catch {
      // A malformed block is not fatal – other blocks may still parse.
    }
  }

  if (!found.length) {
    const microdata = extractMicrodata(html);
    if (microdata) found.push(microdata);
  }

  return found.map((recipe) => ({
    ...recipe,
    sourceUrl: recipe.sourceUrl || sourceUrl,
    sourceName: recipe.sourceName || safeHost(sourceUrl),
  }));
}

function safeHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/** Last-resort reader for pages that only ship itemprop microdata. */
function extractMicrodata(html: string): RecipeInput | null {
  const prop = (name: string): string[] => {
    const values: string[] = [];
    const pattern = new RegExp(`<[^>]+itemprop=["']${name}["'][^>]*>([\\s\\S]*?)<\\/[a-z]+>`, 'gi');
    for (const match of html.matchAll(pattern)) {
      const text = decodeEntities(match[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
      if (text) values.push(text);
    }
    const contentPattern = new RegExp(`<[^>]+itemprop=["']${name}["'][^>]*content=["']([^"']+)["']`, 'gi');
    for (const match of html.matchAll(contentPattern)) values.push(decodeEntities(match[1]).trim());
    return values;
  };

  const name = prop('name')[0];
  const ingredients = [...prop('recipeIngredient'), ...prop('ingredients')];
  const steps = [...prop('recipeInstructions'), ...prop('instructions')];
  if (!name || (!ingredients.length && !steps.length)) return null;

  return collectRecipes({
    '@type': 'Recipe',
    name,
    description: prop('description')[0] ?? '',
    recipeIngredient: ingredients,
    recipeInstructions: steps,
    recipeYield: prop('recipeYield')[0] ?? '',
    prepTime: prop('prepTime')[0] ?? '',
    cookTime: prop('cookTime')[0] ?? '',
  })[0] ?? null;
}
