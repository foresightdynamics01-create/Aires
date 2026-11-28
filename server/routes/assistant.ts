import type { Express, RequestHandler } from 'express';
import { LIMITS } from '../../src/shared/constants.ts';
import {
  generateChatReply,
  generatePersonalizedAdvice,
} from '../geminiService.ts';
import { asyncHandler } from '../asyncHandler.ts';
import {
  sanitizeAirQualityData,
  sanitizeChatHistory,
  sanitizeMultilineText,
  sanitizePreferences,
  sanitizeRecentActions,
} from '../validation.ts';
export function registerAssistantRoutes(
  app: Express,
  aiLimiter: RequestHandler,
) {
  app.post(
    '/api/advice',
    aiLimiter,
    asyncHandler(async (req, res) => {
      const body = req.body as Record<string, unknown> | undefined;
      const aqiData = sanitizeAirQualityData(body?.aqiData);
      const preferences = sanitizePreferences(body?.preferences);

      if (!aqiData || !preferences) {
        res.status(400).json({
          error: 'Valid aqiData and preferences payloads are required.',
        });
        return;
      }

      const result = await generatePersonalizedAdvice(aqiData, preferences);
      res.json(result);
    }),
  );

  app.post(
    '/api/chat',
    aiLimiter,
    asyncHandler(async (req, res) => {
      const body = req.body as Record<string, unknown> | undefined;
      const rawMsg = typeof body?.message === 'string' ? body.message : '';
      const trimmed = sanitizeMultilineText(
        rawMsg,
        LIMITS.MAX_CHAT_MESSAGE_CHARS,
      );

      if (!trimmed) {
        res.status(400).json({ error: 'Please enter a message.' });
        return;
      }

      if (rawMsg.trim().length > LIMITS.MAX_CHAT_MESSAGE_CHARS) {
        res.status(400).json({
          error: `Message must be ${LIMITS.MAX_CHAT_MESSAGE_CHARS} characters or fewer.`,
        });
        return;
      }

      const rawCtx =
        body?.context && typeof body.context === 'object'
          ? (body.context as Record<string, unknown>)
          : {};

      const result = await generateChatReply({
        message: trimmed,
        history: sanitizeChatHistory(body?.history),
        aqiData: sanitizeAirQualityData(rawCtx.aqiData),
        preferences: sanitizePreferences(rawCtx.preferences),
        recentActions: sanitizeRecentActions(rawCtx.recentActions),
      });

      if ('error' in result) {
        res.status(result.status).json({ error: result.error });
        return;
      }

      res.json(result);
    }),
  );
}
