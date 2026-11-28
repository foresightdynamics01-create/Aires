import type {
  AirQualityData,
  AqiScale,
  CityLocation,
  PollutantReadings,
} from '../types.ts';
import {
  computeIndiaNaqi,
  computeUsAqiFallback,
  categorizeAqi,
} from './indices.ts';
export function buildDemoAirQuality(
  city: CityLocation,
  scale: AqiScale,
  reason?: string,
): AirQualityData {
  // Deterministic sample readings by city so Demo Mode is consistent and clearly marked
  const seed =
    Math.abs(Math.round(city.latitude * 10 + city.longitude * 10)) % 4;
  const sampleProfiles: PollutantReadings[] = [
    { pm25: 54.2, pm10: 96.4, no2: 34.1, o3: 52.0, so2: 11.4, co: 720 },
    { pm25: 28.5, pm10: 52.0, no2: 24.0, o3: 44.5, so2: 8.1, co: 460 },
    { pm25: 76.0, pm10: 148.0, no2: 46.2, o3: 61.0, so2: 14.8, co: 910 },
    { pm25: 16.4, pm10: 31.2, no2: 18.6, o3: 48.2, so2: 6.4, co: 350 },
  ];
  const pollutants = sampleProfiles[seed];
  const computed =
    scale === 'india'
      ? computeIndiaNaqi(pollutants)
      : computeUsAqiFallback(pollutants);
  const categorized = categorizeAqi(computed.aqi, scale);

  const now = new Date();
  const sampleOffsets = [0, 2, 4, 6];
  const hourly = sampleOffsets.map((offset, idx) => {
    const t = new Date(now.getTime() + offset * 3600 * 1000);
    const delta = idx === 0 ? 0 : idx === 1 ? -6 : idx === 2 ? 12 : 4;
    const val = Math.max(12, Math.min(450, computed.aqi + delta));
    const cat = categorizeAqi(val, scale);
    return {
      timeLabel:
        idx === 0 ? 'Now' : `${String(t.getHours()).padStart(2, '0')}:00`,
      isoTime: t.toISOString(),
      aqi: val,
      severityLevel: cat.severityLevel,
    };
  });

  return {
    city,
    scale,
    aqi: computed.aqi,
    categoryLabel: categorized.categoryLabel,
    severityLevel: categorized.severityLevel,
    explanation: categorized.explanation,
    dominantPollutant: computed.dominantPollutant,
    pollutants,
    hourly,
    measuredAt: now.toISOString(),
    fetchedAt: now.toISOString(),
    isStale: false,
    isDemo: true,
    dataSource: 'Demo Mode (Sample Data)',
    notice:
      reason ||
      'Showing clearly labeled sample data. Regional model estimates are currently unavailable or Demo Mode is enabled.',
  };
}
