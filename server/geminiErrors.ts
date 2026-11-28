export interface GeminiErrorInfo {
  status?: number;
  message: string;
  isAuthError: boolean;
  isQuotaError: boolean;
  isUnavailable: boolean;
  isNotFound: boolean;
  isBadRequest: boolean;
  isTimeout: boolean;
  isServerError: boolean;
  isNetworkError: boolean;
}

export function extractGeminiErrorInfo(err: unknown): GeminiErrorInfo {
  const errObj =
    err && typeof err === 'object'
      ? (err as {
          status?: unknown;
          code?: unknown;
          name?: unknown;
          message?: unknown;
          cause?: unknown;
        })
      : null;

  const causeObj =
    errObj?.cause && typeof errObj.cause === 'object'
      ? (errObj.cause as { code?: unknown; name?: unknown; message?: unknown })
      : null;

  const status =
    typeof errObj?.status === 'number'
      ? errObj.status
      : typeof errObj?.code === 'number'
        ? errObj.code
        : undefined;

  const baseMessage =
    err instanceof Error
      ? err.message
      : typeof errObj?.message === 'string'
        ? errObj.message
        : String(err ?? 'Gemini request failed.');

  const causeParts = [
    typeof causeObj?.code === 'string' ? causeObj.code : '',
    typeof causeObj?.name === 'string' ? causeObj.name : '',
    typeof causeObj?.message === 'string' ? causeObj.message : '',
  ].filter(Boolean);

  const message =
    causeParts.length > 0
      ? `${baseMessage} (${causeParts.join(': ')})`
      : baseMessage;

  const upper = message.toUpperCase();
  const isAuthError =
    status === 401 ||
    status === 403 ||
    upper.includes('API_KEY_INVALID') ||
    upper.includes('API KEY NOT VALID') ||
    upper.includes('PERMISSION_DENIED') ||
    upper.includes('403');

  const isQuotaError =
    status === 429 ||
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('QUOTA') ||
    upper.includes('429');

  const isUnavailable =
    status === 503 || upper.includes('UNAVAILABLE') || upper.includes('503');

  const isNotFound =
    status === 404 || upper.includes('NOT_FOUND') || upper.includes('404');

  const isBadRequest =
    !isAuthError && (status === 400 || upper.includes('INVALID_ARGUMENT'));

  const isTimeout =
    (err instanceof Error &&
      (err.name === 'AbortError' || err.name === 'TimeoutError')) ||
    (typeof causeObj?.name === 'string' && causeObj.name === 'TimeoutError') ||
    upper.includes('TIMEOUT') ||
    upper.includes('TIMED OUT') ||
    upper.includes('ABORTED') ||
    upper.includes('UND_ERR_HEADERS_TIMEOUT') ||
    upper.includes('UND_ERR_CONNECT_TIMEOUT');

  const isServerError =
    status === 500 ||
    status === 502 ||
    status === 504 ||
    upper.includes('INTERNAL') ||
    upper.includes('EMPTY RESPONSE');

  const isNetworkError =
    upper.includes('FETCH FAILED') ||
    upper.includes('ECONNRESET') ||
    upper.includes('ECONNREFUSED') ||
    upper.includes('EAI_AGAIN') ||
    upper.includes('ENOTFOUND') ||
    upper.includes('SOCKET');

  return {
    status,
    message,
    isAuthError,
    isQuotaError,
    isUnavailable,
    isNotFound,
    isBadRequest,
    isTimeout,
    isServerError,
    isNetworkError,
  };
}

export function mapChatErrorToResponse(err: unknown): {
  status: number;
  error: string;
} {
  const info = extractGeminiErrorInfo(err);
  if (info.isAuthError) {
    return {
      status: 403,
      error:
        'Your Gemini API key appears invalid or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets or your hosting environment variables.',
    };
  }
  if (info.isQuotaError) {
    return {
      status: 429,
      error:
        'Gemini API rate or quota limit reached (429). Please wait ~30 seconds and try again, or check your GEMINI_API_KEY quota/billing in Settings > Secrets.',
    };
  }
  if (info.isTimeout) {
    return {
      status: 504,
      error:
        'AirWise AI took too long to respond. Please try sending your message again.',
    };
  }
  if (
    info.isUnavailable ||
    info.isNotFound ||
    info.isNetworkError ||
    info.isServerError
  ) {
    return {
      status: 503,
      error:
        'AirWise AI is temporarily busy or unreachable right now. Please try sending your message again in a few seconds.',
    };
  }
  if (info.isBadRequest) {
    return {
      status: 400,
      error:
        'Your message could not be processed by AirWise AI. Please try rephrasing or starting a new chat.',
    };
  }
  return {
    status: 500,
    error:
      'Could not reach AirWise AI right now. Please try again in a moment.',
  };
}
