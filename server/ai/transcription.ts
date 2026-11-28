import {
  extractGeminiErrorInfo,
  mapChatErrorToResponse,
} from '../geminiErrors.ts';
import { ThinkingLevel } from '@google/genai';
import { cleanChatFormatting } from '../../src/shared/text.ts';
import {
  PRIMARY_MODEL,
  FALLBACK_MODEL,
  TRANSCRIBE_MODEL,
  getGeminiClient,
} from './client.ts';
export async function transcribeAudio(params: {
  audioBase64: string;
  mimeType: string;
}): Promise<{ text: string } | { status: number; error: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      status: 503,
      error:
        'Gemini API key is not configured on the server. Please add GEMINI_API_KEY in Settings > Secrets to use voice transcription.',
    };
  }

  const modelsToTry = [TRANSCRIBE_MODEL, FALLBACK_MODEL, PRIMARY_MODEL];
  let lastError: unknown;

  for (let i = 0; i < modelsToTry.length; i++) {
    const model = modelsToTry[i];
    const controller = new AbortController();
    const timeoutMs = model === TRANSCRIBE_MODEL ? 10000 : 12000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await ai.models.generateContent({
        model,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: params.mimeType,
                data: params.audioBase64,
              },
            },
            {
              text: 'Transcribe only clearly spoken words in this audio into plain text without commentary or extra symbols. If the audio is silent, noise-only, or has no intelligible speech, reply with exactly NO_SPEECH and do not guess.',
            },
          ],
        },
        config: {
          abortSignal: controller.signal,
          ...(model === PRIMARY_MODEL
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
        },
      });

      const rawText = response.text?.trim() || '';
      const text = cleanChatFormatting(rawText);
      if (!text || text.toUpperCase() === 'NO_SPEECH') {
        return {
          status: 422,
          error:
            'Could not hear clear speech in the recording. Please try speaking again.',
        };
      }
      return { text };
    } catch (err) {
      lastError = err;
      const info = extractGeminiErrorInfo(err);
      const canFallback =
        i < modelsToTry.length - 1 &&
        (info.isNotFound ||
          info.isUnavailable ||
          info.isQuotaError ||
          info.isServerError ||
          info.isNetworkError ||
          info.isTimeout);
      if (!canFallback) {
        break;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  const info = extractGeminiErrorInfo(lastError);
  console.warn('/api/transcribe upstream unavailable:', {
    status: info.status,
    message: info.message.slice(0, 300),
  });
  return mapChatErrorToResponse(lastError);
}
