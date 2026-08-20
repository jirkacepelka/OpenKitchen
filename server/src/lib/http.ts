import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

export type AsyncHandler = (req: Request, res: Response, next: NextFunction) => Promise<unknown> | unknown;

/** Forwards rejected promises to the error middleware. */
export const wrap = (handler: AsyncHandler) => (req: Request, res: Response, next: NextFunction): void => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (error instanceof ZodError) {
    res.status(422).json({
      error: 'validation_failed',
      message: 'The recipe data is not valid.',
      issues: error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    });
    return;
  }
  const status = (error as { status?: number }).status ?? 500;
  const message = (error as Error).message ?? 'Unexpected error';
  if (status >= 500) console.error('[open-kitchen]', error);
  res.status(status).json({ error: status >= 500 ? 'server_error' : 'request_failed', message });
}
