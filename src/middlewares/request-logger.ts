import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import logger from '../utils/logger';

const requestIdPattern = /^[A-Za-z0-9._:-]{1,128}$/;

export const requestLogger: RequestHandler = (req, res, next): void => {
  const suppliedId = req.get('x-request-id');
  const requestId =
    suppliedId && requestIdPattern.test(suppliedId) ? suppliedId : randomUUID();
  const path = req.originalUrl.split('?')[0];
  const startedAt = process.hrtime.bigint();

  res.setHeader('X-Request-Id', requestId);
  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    logger.info('HTTP request completed', {
      requestId,
      method: req.method,
      path,
      status: res.statusCode,
      durationMs: Math.round(durationMs * 100) / 100,
    });
  });

  next();
};
