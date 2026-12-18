import { rateLimit } from 'express-rate-limit';

export function createRateLimiter(windowMs: number, max: number) {
  return rateLimit({
    windowMs,
    limit: max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res): void => {
      res.status(429).json({
        success: false,
        error: {
          message: 'Too many requests',
          details: null,
        },
      });
    },
  });
}
