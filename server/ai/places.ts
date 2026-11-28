import type { GroundedPlace } from '../../src/shared/types.ts';
import { isSafeHttpUrl } from '../validation.ts';
const MAPS_INTENT_REGEX =
  /\b(near|nearby|around|closest|nearest|park|parks|garden|metro|subway|station|bus|transit|route|routes|walk|walking|cycle|cycling|indoor spot|indoor space|library|libraries|mall|malls|community center|museum|cafe|where|directions|commute|traffic|spot|spots|place|places|play outside|playground)\b/i;

export function shouldUseMapsGrounding(message: string): boolean {
  return MAPS_INTENT_REGEX.test(message);
}

interface RawGroundingChunk {
  maps?: {
    uri?: unknown;
    title?: unknown;
    placeAnswerSources?: {
      reviewSnippets?: Array<{ content?: unknown } | string>;
    };
  };
}

export function extractGroundedPlaces(chunks: unknown): GroundedPlace[] {
  if (!Array.isArray(chunks)) return [];
  const seen = new Set<string>();
  const places: GroundedPlace[] = [];

  for (const item of chunks as RawGroundingChunk[]) {
    const maps = item?.maps;
    if (!maps || !isSafeHttpUrl(maps.uri)) continue;
    const uri = maps.uri.trim();
    if (seen.has(uri)) continue;

    const title =
      typeof maps.title === 'string' && maps.title.trim()
        ? maps.title.trim().slice(0, 120)
        : 'View on Google Maps';

    let snippet: string | undefined;
    const rawSnippets = maps.placeAnswerSources?.reviewSnippets;
    if (Array.isArray(rawSnippets) && rawSnippets.length > 0) {
      const first = rawSnippets[0];
      const text =
        typeof first === 'string'
          ? first
          : first &&
              typeof first === 'object' &&
              typeof first.content === 'string'
            ? first.content
            : '';
      if (text.trim()) {
        snippet = text.trim().slice(0, 160);
      }
    }

    seen.add(uri);
    places.push({ title, uri, ...(snippet ? { snippet } : {}) });
    if (places.length >= 5) break;
  }

  return places;
}
