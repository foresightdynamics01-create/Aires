import { extractGeminiErrorInfo } from '../geminiErrors.ts';
import { GoogleGenAI } from '@google/genai';
export const PRIMARY_MODEL = 'gemini-4-hydrogen';
export const FALLBACK_MODEL = 'gemini-3.1-flash-lite';
export const TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';
export function isGeminiConfigured(): boolean {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

export function getGeminiClient(): GoogleGenAI | null {
  if (!isGeminiConfigured()) {
    return null;
  }
  const apiKey = process.env.GEMINI_API_KEY!.trim();
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 30000,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function callGeminiWithFallback<T>(
  fn: (model: string, signal: AbortSignal) => Promise<T>,
  timeoutMs = 10000,
): Promise<T> {
  const attempts: Array<{ model: string; delayBeforeMs: number }> = [
    { model: PRIMARY_MODEL, delayBeforeMs: 0 },
    { model: FALLBACK_MODEL, delayBeforeMs: 450 },
  ];

  let lastError: unknown;
  for (let i = 0; i < attempts.length; i++) {
    const { model, delayBeforeMs } = attempts[i];
    if (delayBeforeMs > 0) {
      await new Promise((r) => setTimeout(r, delayBeforeMs));
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fn(model, controller.signal);
    } catch (err) {
      lastError = err;
      const info = extractGeminiErrorInfo(err);
      const shouldTryFallback =
        i < attempts.length - 1 &&
        (info.isQuotaError ||
          info.isUnavailable ||
          info.isNotFound ||
          info.isServerError ||
          info.isNetworkError ||
          info.isTimeout);
      if (!shouldTryFallback) {
        throw err;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError;
}
