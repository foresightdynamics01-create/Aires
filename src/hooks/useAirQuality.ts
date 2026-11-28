import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AdviceRecommendations,
  AirQualityData,
  AqiScale,
  CityLocation,
  UserPreferences,
} from '../shared/types.ts';
import { buildBaselineAdvice } from '../shared/aqi.ts';

export function useAirQuality(preferences: UserPreferences, demoMode: boolean) {
  const [aqiData, setAqiData] = useState<AirQualityData | null>(null);
  const [aqiLoading, setAqiLoading] = useState<boolean>(true);
  const [aqiError, setAqiError] = useState<string | null>(null);

  const [advice, setAdvice] = useState<AdviceRecommendations | null>(null);
  const [adviceLoading, setAdviceLoading] = useState<boolean>(false);

  const aqiAbortRef = useRef<AbortController | null>(null);

  // Fetch AQI whenever city, scale, or demoMode changes, aborting stale requests
  const fetchAqi = useCallback(
    async (city: CityLocation, scale: AqiScale, isDemo: boolean) => {
      aqiAbortRef.current?.abort();
      const controller = new AbortController();
      aqiAbortRef.current = controller;

      setAqiLoading(true);
      setAqiError(null);
      try {
        const params = new URLSearchParams({
          id: city.id,
          city: city.name,
          country: city.country,
          lat: String(city.latitude),
          lon: String(city.longitude),
          scale,
          demo: isDemo ? 'true' : 'false',
        });
        if (city.region) params.set('region', city.region);
        if (city.isSample) params.set('sample', 'true');

        const res = await fetch(`/api/aqi?${params.toString()}`, {
          signal: controller.signal,
        });
        const data = (await res.json()) as AirQualityData & {
          error?: string;
        };

        if (!res.ok) {
          throw new Error(
            data.error || 'Could not retrieve air quality data right now.',
          );
        }

        if (!controller.signal.aborted) {
          setAqiData(data);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setAqiError(
          err instanceof Error
            ? err.message
            : 'Unable to load air quality data.',
        );
        setAqiData(null);
      } finally {
        if (!controller.signal.aborted) {
          setAqiLoading(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    fetchAqi(preferences.city, preferences.preferredScale, demoMode);
    return () => {
      aqiAbortRef.current?.abort();
    };
  }, [preferences.city, preferences.preferredScale, demoMode, fetchAqi]);

  // Fetch personalized advice whenever verified AQI data or household profile changes (debounced to protect AI rate limits)
  const { planningFor, commuteMethod } = preferences;
  useEffect(() => {
    if (!aqiData) {
      setAdvice(null);
      return;
    }

    const controller = new AbortController();
    const profileSnapshot: UserPreferences = {
      city: aqiData.city,
      planningFor,
      commuteMethod,
      preferredScale: aqiData.scale,
      onboardingCompleted: true,
    };
    const baseline = buildBaselineAdvice(aqiData, profileSnapshot);
    setAdvice({ ...baseline, source: 'deterministic' });
    setAdviceLoading(true);

    const debounceTimer = setTimeout(() => {
      fetch('/api/advice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aqiData, preferences: profileSnapshot }),
        signal: controller.signal,
      })
        .then((res) => {
          if (!res.ok) throw new Error('Advice request failed');
          return res.json() as Promise<AdviceRecommendations>;
        })
        .then((data) => {
          if (
            !controller.signal.aborted &&
            data &&
            data.outdoor &&
            data.indoor &&
            data.travel
          ) {
            setAdvice(data);
          }
        })
        .catch(() => {
          // Keep verified deterministic baseline on network/rate-limit error
        })
        .finally(() => {
          if (!controller.signal.aborted) setAdviceLoading(false);
        });
    }, 600);

    return () => {
      clearTimeout(debounceTimer);
      controller.abort();
    };
  }, [aqiData, planningFor, commuteMethod]);

  return { aqiData, aqiLoading, aqiError, advice, adviceLoading, fetchAqi };
}
