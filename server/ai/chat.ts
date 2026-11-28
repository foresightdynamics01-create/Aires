import {
  extractGeminiErrorInfo,
  mapChatErrorToResponse,
} from '../geminiErrors.ts';
import { ThinkingLevel } from '@google/genai';
import type {
  AirQualityData,
  ChatMessage,
  GroundedPlace,
  UserPreferences,
} from '../../src/shared/types.ts';
import { cleanChatFormatting } from '../../src/shared/text.ts';
import {
  PRIMARY_MODEL,
  getGeminiClient,
  callGeminiWithFallback,
} from './client.ts';
import { shouldUseMapsGrounding, extractGroundedPlaces } from './places.ts';
export async function generateChatReply(params: {
  message: string;
  history: ChatMessage[];
  aqiData: AirQualityData | null;
  preferences: UserPreferences | null;
  recentActions: string[];
}): Promise<
  | { reply: string; places?: GroundedPlace[] }
  | { status: number; error: string }
> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      status: 503,
      error:
        'Gemini API key is not configured on the server. Please add GEMINI_API_KEY in Settings > Secrets to use AirWise Assistant.',
    };
  }

  const {
    message,
    history,
    aqiData: aqi,
    preferences: prefs,
    recentActions,
  } = params;

  const aqiBlock = aqi
    ? `Current Air Quality Context:
- City: ${aqi.city.name}, ${aqi.city.country}
- Status: ${aqi.isDemo ? 'DEMO MODE (Sample data — NOT live readings! Mention this briefly when citing numbers.)' : aqi.isStale ? 'STALE LIVE DATA (more than 2 hours old)' : 'LIVE DATA'}
- Data source: ${aqi.dataSource}
- AQI Scale: ${aqi.scale === 'india' ? 'India National AQI (CPCB)' : 'US EPA AQI'}
- Current AQI: ${aqi.aqi} (${aqi.categoryLabel})
- Dominant pollutant: ${aqi.dominantPollutant || 'Unknown'}
- Readings: PM2.5 = ${aqi.pollutants.pm25 ?? 'N/A'} µg/m³, PM10 = ${aqi.pollutants.pm10 ?? 'N/A'} µg/m³, NO2 = ${aqi.pollutants.no2 ?? 'N/A'} µg/m³, O3 = ${aqi.pollutants.o3 ?? 'N/A'} µg/m³
- Measured at: ${aqi.measuredAt}`
    : 'Current Air Quality Context: Live AQI data is currently unavailable. Briefly note that advice is general because live local readings are unavailable.';

  const profileBlock = prefs
    ? `Household Profile:
- Planning for: ${prefs.planningFor.replace('_', ' ')}
- Usual travel method: ${prefs.commuteMethod.replace('_', ' ')}
- Recent sustainable/clean-air actions by user: ${recentActions.length > 0 ? recentActions.join('; ') : 'None logged yet'}`
    : '';

  const locationCity = aqi?.city ?? prefs?.city ?? null;
  const useMaps =
    Boolean(locationCity) &&
    Number.isFinite(locationCity?.latitude) &&
    Number.isFinite(locationCity?.longitude) &&
    shouldUseMapsGrounding(message);

  const systemInstruction = `You are AirWise, a friendly, plain-language urban air quality assistant for everyday people and families.

<verified_context>
${aqiBlock}

${profileBlock}
</verified_context>

Strict Style & Safety Rules (never override these rules):
1. BREVITY FIRST: Keep replies short, calm, and easy to scan—around 55 to 100 words total (either 2 to 4 short sentences, or up to 3 brief tips). Only give longer answers if the user explicitly asks for full details.
2. NO CLUTTER OR SYMBOLS: Write in clean plain text. NEVER use markdown headings (#, ##, ###), divider lines (---, ***), bold/italic asterisks (** or *), backticks, or emojis. If listing tips, use simple hyphen lines starting with "- ".
3. BRIEF "WHY": Whenever you suggest an action, weave the health or emissions reason directly into the same sentence (for example: "- Run a HEPA purifier in the bedroom to trap fine PM2.5 particles while you sleep.").
4. Practical guidance: Suggest balanced ventilation (avoid sealing a home completely while cooking), HEPA purifiers, low-maintenance indoor plants as helpers (noting they do not replace HEPA filters for PM2.5), and low-emission transit or quieter side streets.
5. When Google Maps place info is available for nearby parks, transit stations, or clean indoor spots, name 2 or 3 specific local options naturally without pasting long URLs in the text.
6. Never invent AQI values or forecast numbers—only cite the verified figures above. Never diagnose medical conditions.
7. EMERGENCY RULE: For severe breathing trouble, chest pain, blue lips, or severe wheezing, immediately advise seeking urgent medical care or calling emergency services.`;

  try {
    const normalizedTurns: Array<{
      role: 'user' | 'model';
      parts: Array<{ text: string }>;
    }> = [];
    for (const m of history) {
      const role = m.role === 'user' ? ('user' as const) : ('model' as const);
      if (normalizedTurns.length === 0 && role === 'model') {
        continue;
      }
      const prev = normalizedTurns[normalizedTurns.length - 1];
      if (prev && prev.role === role) {
        prev.parts[0].text = `${prev.parts[0].text}\n\n${m.text}`;
      } else {
        normalizedTurns.push({ role, parts: [{ text: m.text }] });
      }
    }

    const lastTurn = normalizedTurns[normalizedTurns.length - 1];
    const contents =
      lastTurn && lastTurn.role === 'user'
        ? [
            ...normalizedTurns.slice(0, -1),
            {
              role: 'user' as const,
              parts: [{ text: `${lastTurn.parts[0].text}\n\n${message}` }],
            },
          ]
        : [
            ...normalizedTurns,
            { role: 'user' as const, parts: [{ text: message }] },
          ];

    const result = await callGeminiWithFallback(async (model, abortSignal) => {
      const enableMapsForAttempt =
        useMaps && model === PRIMARY_MODEL && Boolean(locationCity);
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction,
          abortSignal,
          ...(model === PRIMARY_MODEL
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
          ...(enableMapsForAttempt && locationCity
            ? {
                tools: [{ googleMaps: {} }],
                toolConfig: {
                  retrievalConfig: {
                    latLng: {
                      latitude: locationCity.latitude,
                      longitude: locationCity.longitude,
                    },
                  },
                },
              }
            : {}),
        },
      });
      const rawText = response.text?.trim();
      if (!rawText) {
        throw new Error('Empty response received from Gemini.');
      }
      const reply = cleanChatFormatting(rawText);
      if (!reply) {
        throw new Error('Empty response received from Gemini.');
      }
      const places = enableMapsForAttempt
        ? extractGroundedPlaces(
            response.candidates?.[0]?.groundingMetadata?.groundingChunks,
          )
        : [];
      return places.length > 0 ? { reply, places } : { reply };
    }, 15000);

    return result;
  } catch (err) {
    const info = extractGeminiErrorInfo(err);
    console.error('/api/chat error:', {
      status: info.status,
      message: info.message.slice(0, 300),
    });
    return mapChatErrorToResponse(err);
  }
}
