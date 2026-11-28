import express from 'express';
import { isGeminiConfigured, transcribeAudio } from './geminiService.ts';
import { createRateLimiter, securityHeaders } from './security.ts';
import { asyncHandler } from './asyncHandler.ts';
import { apiErrorHandler } from './errorHandler.ts';
import { sanitizeAudioPayload } from './validation.ts';
import { registerAirRoutes } from './routes/air.ts';
import { registerAssistantRoutes } from './routes/assistant.ts';
export interface CreateAppOptions {
  enableRateLimit?: boolean;
}

export function createApp(options: CreateAppOptions = {}) {
  const enableRateLimit = options.enableRateLimit !== false;
  const app = express();

  app.set('trust proxy', process.env.TRUST_PROXY_HOPS === '1' ? 1 : false);
  app.disable('x-powered-by');
  app.use(securityHeaders);

  const standardLimiter = enableRateLimit
    ? createRateLimiter({
        windowMs: 60 * 1000,
        maxRequests: 60,
        keyPrefix: 'std',
      })
    : (
        _req: express.Request,
        _res: express.Response,
        next: express.NextFunction,
      ) => next();

  const aiLimiter = enableRateLimit
    ? createRateLimiter({
        windowMs: 60 * 1000,
        maxRequests: 20,
        keyPrefix: 'ai',
        message:
          'You are sending AI requests quickly. Please wait a moment before trying again.',
      })
    : (
        _req: express.Request,
        _res: express.Response,
        next: express.NextFunction,
      ) => next();

  app.post(
    '/api/transcribe',
    aiLimiter,
    express.json({ limit: '2.5mb' }),
    asyncHandler(async (req, res) => {
      const validated = sanitizeAudioPayload(req.body);
      if (!validated.ok) {
        res.status(400).json({ error: validated.error });
        return;
      }

      const result = await transcribeAudio({
        audioBase64: validated.audioBase64,
        mimeType: validated.mimeType,
      });

      if ('error' in result) {
        res.status(result.status).json({ error: result.error });
        return;
      }

      res.json(result);
    }),
  );

  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, geminiConfigured: isGeminiConfigured() });
  });

  registerAirRoutes(app, standardLimiter);
  registerAssistantRoutes(app, aiLimiter);
  // Keep parser and async route failures in one safe JSON error path.
  app.use(apiErrorHandler);

  return app;
}
