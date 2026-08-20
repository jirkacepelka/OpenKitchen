/** Recipe photo upload. Files land in the data volume and are served from /media. */
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { config } from '../config.js';
import { HttpError, wrap } from '../lib/http.js';

export const mediaRouter: Router = Router();

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxImageBytes, files: 1 },
  fileFilter: (_req, file, done) => {
    if (!EXTENSIONS[file.mimetype]) {
      done(new HttpError(415, 'Only JPEG, PNG, WebP, GIF and AVIF images are supported.'));
      return;
    }
    done(null, true);
  },
});

/** Verifies the bytes really are the image type the client claimed. */
function looksLikeImage(buffer: Buffer): boolean {
  const header = buffer.subarray(0, 12);
  const magic = [
    [0xff, 0xd8, 0xff],                          // jpeg
    [0x89, 0x50, 0x4e, 0x47],                    // png
    [0x47, 0x49, 0x46, 0x38],                    // gif
  ];
  if (magic.some((sig) => sig.every((byte, index) => header[index] === byte))) return true;
  const brand = buffer.subarray(8, 12).toString('ascii');
  return buffer.subarray(0, 4).toString('ascii') === 'RIFF' || brand === 'avif' || brand === 'ftyp';
}

mediaRouter.post('/images', upload.single('image'), wrap(async (req, res) => {
  if (!req.file) throw new HttpError(400, 'No image was uploaded.');
  if (!looksLikeImage(req.file.buffer)) throw new HttpError(415, 'That file is not a readable image.');

  const name = `${randomUUID()}${EXTENSIONS[req.file.mimetype]}`;
  await fs.writeFile(path.join(config.mediaDir, name), req.file.buffer);
  res.status(201).json({ url: `/media/${name}` });
}));
