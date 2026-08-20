import path from 'node:path';
import fs from 'node:fs';

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const dataDir = path.resolve(process.env.OK_DATA_DIR ?? path.join(process.cwd(), 'data'));
const mediaDir = path.join(dataDir, 'media');

fs.mkdirSync(mediaDir, { recursive: true });

export const config = {
  port: envInt('OK_PORT', 8080),
  host: process.env.OK_HOST ?? '0.0.0.0',
  dataDir,
  mediaDir,
  dbFile: path.join(dataDir, 'open-kitchen.db'),
  /** Directory with the built single-page app. Empty in dev, set in the container. */
  webDir: process.env.OK_WEB_DIR ?? path.resolve(process.cwd(), '../web/dist'),
  /** Max upload size for recipe images, in bytes. */
  maxImageBytes: envInt('OK_MAX_IMAGE_BYTES', 8 * 1024 * 1024),
  /** Max size of a single imported recipe file, in bytes. */
  maxImportBytes: envInt('OK_MAX_IMPORT_BYTES', 2 * 1024 * 1024),
  /** Set to "0" to forbid importing recipes from external URLs. */
  allowUrlImport: (process.env.OK_ALLOW_URL_IMPORT ?? '1') !== '0',
} as const;
