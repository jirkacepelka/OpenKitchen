import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { MulterError } from 'multer';
import { config } from './config.js';
import { errorHandler } from './lib/http.js';
import { recipesRouter } from './routes/recipes.js';
import { transferRouter } from './routes/transfer.js';
import { mediaRouter } from './routes/media.js';
import { seedIfEmpty } from './seed.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '4mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', version: process.env.OK_VERSION ?? '1.0.0', dataDir: config.dataDir });
});

app.use('/api', recipesRouter);
app.use('/api', transferRouter);
app.use('/api', mediaRouter);

app.use('/media', express.static(config.mediaDir, {
  maxAge: '30d',
  index: false,
  setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
}));

// Single-page app: hashed assets are cached hard, index.html never is.
if (fs.existsSync(config.webDir)) {
  app.use(express.static(config.webDir, { index: false, maxAge: '7d' }));
  app.get(/^\/(?!api|media).*/, (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(config.webDir, 'index.html'));
  });
} else {
  console.warn(`[open-kitchen] no web build at ${config.webDir} – serving the API only`);
}

app.use((error: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (error instanceof MulterError) {
    const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    res.status(status).json({ error: 'upload_failed', message: error.message });
    return;
  }
  errorHandler(error, req, res, next);
});

seedIfEmpty();

const server = app.listen(config.port, config.host, () => {
  console.log(`[open-kitchen] listening on http://${config.host}:${config.port} (data: ${config.dataDir})`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    console.log(`[open-kitchen] ${signal} received, shutting down`);
    server.close(() => process.exit(0));
  });
}
