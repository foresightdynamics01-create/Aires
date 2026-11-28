import type { AqiScale, PollutantReadings, SeverityLevel } from '../types.ts';
interface Breakpoint {
  cLow: number;
  cHigh: number;
  iLow: number;
  iHigh: number;
}

// Official CPCB India National AQI breakpoints (continuous lower bounds prevent gap clamping)
const INDIA_PM25_BP: Breakpoint[] = [
  { cLow: 0, cHigh: 30, iLow: 0, iHigh: 50 },
  { cLow: 30, cHigh: 60, iLow: 51, iHigh: 100 },
  { cLow: 60, cHigh: 90, iLow: 101, iHigh: 200 },
  { cLow: 90, cHigh: 120, iLow: 201, iHigh: 300 },
  { cLow: 120, cHigh: 250, iLow: 301, iHigh: 400 },
  { cLow: 250, cHigh: 500, iLow: 401, iHigh: 500 },
];

const INDIA_PM10_BP: Breakpoint[] = [
  { cLow: 0, cHigh: 50, iLow: 0, iHigh: 50 },
  { cLow: 50, cHigh: 100, iLow: 51, iHigh: 100 },
  { cLow: 100, cHigh: 250, iLow: 101, iHigh: 200 },
  { cLow: 250, cHigh: 350, iLow: 201, iHigh: 300 },
  { cLow: 350, cHigh: 430, iLow: 301, iHigh: 400 },
  { cLow: 430, cHigh: 600, iLow: 401, iHigh: 500 },
];

const INDIA_NO2_BP: Breakpoint[] = [
  { cLow: 0, cHigh: 40, iLow: 0, iHigh: 50 },
  { cLow: 40, cHigh: 80, iLow: 51, iHigh: 100 },
  { cLow: 80, cHigh: 180, iLow: 101, iHigh: 200 },
  { cLow: 180, cHigh: 280, iLow: 201, iHigh: 300 },
  { cLow: 280, cHigh: 400, iLow: 301, iHigh: 400 },
  { cLow: 400, cHigh: 800, iLow: 401, iHigh: 500 },
];

const INDIA_O3_BP: Breakpoint[] = [
  { cLow: 0, cHigh: 50, iLow: 0, iHigh: 50 },
  { cLow: 50, cHigh: 100, iLow: 51, iHigh: 100 },
  { cLow: 100, cHigh: 168, iLow: 101, iHigh: 200 },
  { cLow: 168, cHigh: 208, iLow: 201, iHigh: 300 },
  { cLow: 208, cHigh: 748, iLow: 301, iHigh: 400 },
  { cLow: 748, cHigh: 1000, iLow: 401, iHigh: 500 },
];

const INDIA_SO2_BP: Breakpoint[] = [
  { cLow: 0, cHigh: 40, iLow: 0, iHigh: 50 },
  { cLow: 40, cHigh: 80, iLow: 51, iHigh: 100 },
  { cLow: 80, cHigh: 380, iLow: 101, iHigh: 200 },
  { cLow: 380, cHigh: 800, iLow: 201, iHigh: 300 },
  { cLow: 800, cHigh: 1600, iLow: 301, iHigh: 400 },
  { cLow: 1600, cHigh: 2400, iLow: 401, iHigh: 500 },
];

// Official CPCB India CO breakpoints in mg/m3 (Open-Meteo returns CO in ug/m3)
const INDIA_CO_MG_BP: Breakpoint[] = [
  { cLow: 0, cHigh: 1.0, iLow: 0, iHigh: 50 },
  { cLow: 1.0, cHigh: 2.0, iLow: 51, iHigh: 100 },
  { cLow: 2.0, cHigh: 10.0, iLow: 101, iHigh: 200 },
  { cLow: 10.0, cHigh: 17.0, iLow: 201, iHigh: 300 },
  { cLow: 17.0, cHigh: 34.0, iLow: 301, iHigh: 400 },
  { cLow: 34.0, cHigh: 50.0, iLow: 401, iHigh: 500 },
];

// US EPA PM2.5 (2024 revision) and PM10 fallback breakpoints
const US_PM25_BP: Breakpoint[] = [
  { cLow: 0, cHigh: 9.0, iLow: 0, iHigh: 50 },
  { cLow: 9.0, cHigh: 35.4, iLow: 51, iHigh: 100 },
  { cLow: 35.4, cHigh: 55.4, iLow: 101, iHigh: 150 },
  { cLow: 55.4, cHigh: 125.4, iLow: 151, iHigh: 200 },
  { cLow: 125.4, cHigh: 225.4, iLow: 201, iHigh: 300 },
  { cLow: 225.4, cHigh: 500.4, iLow: 301, iHigh: 500 },
];

const US_PM10_BP: Breakpoint[] = [
  { cLow: 0, cHigh: 54, iLow: 0, iHigh: 50 },
  { cLow: 54, cHigh: 154, iLow: 51, iHigh: 100 },
  { cLow: 154, cHigh: 254, iLow: 101, iHigh: 150 },
  { cLow: 254, cHigh: 354, iLow: 151, iHigh: 200 },
  { cLow: 354, cHigh: 424, iLow: 201, iHigh: 300 },
  { cLow: 424, cHigh: 604, iLow: 301, iHigh: 500 },
];

function calcSubIndex(value: number | null, bps: Breakpoint[]): number | null {
  if (value === null || !Number.isFinite(value) || value < 0) return null;
  for (const bp of bps) {
    if (value <= bp.cHigh) {
      const span = bp.cHigh - bp.cLow;
      const ratio = span > 0 ? Math.max(0, value - bp.cLow) / span : 0;
      return Math.round(bp.iLow + ratio * (bp.iHigh - bp.iLow));
    }
  }
  return 500;
}

export function computeIndiaNaqi(pollutants: PollutantReadings): {
  aqi: number;
  dominantPollutant: string | null;
} {
  const coMg =
    pollutants.co !== null && Number.isFinite(pollutants.co)
      ? pollutants.co / 1000
      : null;

  const candidates: Array<{ name: string; sub: number | null }> = [
    { name: 'PM2.5', sub: calcSubIndex(pollutants.pm25, INDIA_PM25_BP) },
    { name: 'PM10', sub: calcSubIndex(pollutants.pm10, INDIA_PM10_BP) },
    { name: 'NO2', sub: calcSubIndex(pollutants.no2, INDIA_NO2_BP) },
    { name: 'O3', sub: calcSubIndex(pollutants.o3, INDIA_O3_BP) },
    { name: 'SO2', sub: calcSubIndex(pollutants.so2, INDIA_SO2_BP) },
    { name: 'CO', sub: calcSubIndex(coMg, INDIA_CO_MG_BP) },
  ];

  let maxSub = -1;
  let dominant: string | null = null;
  for (const item of candidates) {
    if (item.sub !== null && item.sub > maxSub) {
      maxSub = item.sub;
      dominant = item.name;
    }
  }

  return {
    aqi: maxSub >= 0 ? Math.min(500, maxSub) : 0,
    dominantPollutant: dominant,
  };
}

export function computeUsAqiFallback(pollutants: PollutantReadings): {
  aqi: number;
  dominantPollutant: string | null;
} {
  const candidates: Array<{ name: string; sub: number | null }> = [
    { name: 'PM2.5', sub: calcSubIndex(pollutants.pm25, US_PM25_BP) },
    { name: 'PM10', sub: calcSubIndex(pollutants.pm10, US_PM10_BP) },
  ];
  let maxSub = -1;
  let dominant: string | null = null;
  for (const item of candidates) {
    if (item.sub !== null && item.sub > maxSub) {
      maxSub = item.sub;
      dominant = item.name;
    }
  }
  return {
    aqi: maxSub >= 0 ? Math.min(500, maxSub) : 0,
    dominantPollutant: dominant,
  };
}

export function categorizeAqi(
  aqi: number,
  scale: AqiScale,
): {
  categoryLabel: string;
  severityLevel: SeverityLevel;
  explanation: string;
} {
  const rounded = Math.max(0, Math.round(Number.isFinite(aqi) ? aqi : 0));

  if (scale === 'india') {
    if (rounded <= 50) {
      return {
        categoryLabel: 'Good',
        severityLevel: 1,
        explanation:
          'Air quality is clean with minimal impact on everyday outdoor activities.',
      };
    }
    if (rounded <= 100) {
      return {
        categoryLabel: 'Satisfactory',
        severityLevel: 2,
        explanation:
          'Air quality is acceptable for most people, though very sensitive individuals may notice mild discomfort.',
      };
    }
    if (rounded <= 200) {
      return {
        categoryLabel: 'Moderate',
        severityLevel: 3,
        explanation:
          'Sensitive groups—including children, older adults, and people with breathing sensitivities—may feel mild irritation during extended outdoor exertion.',
      };
    }
    if (rounded <= 300) {
      return {
        categoryLabel: 'Poor',
        severityLevel: 4,
        explanation:
          'Breathing discomfort is possible for most people on prolonged exposure, and sensitive groups may feel effects sooner.',
      };
    }
    if (rounded <= 400) {
      return {
        categoryLabel: 'Very Poor',
        severityLevel: 5,
        explanation:
          'Air pollution is elevated enough to affect healthy adults during outdoor exertion and poses higher risk to sensitive groups.',
      };
    }
    return {
      categoryLabel: 'Severe',
      severityLevel: 6,
      explanation:
        'Air quality is severely polluted. Minimize outdoor exposure and prioritize clean indoor air.',
    };
  }

  // US EPA AQI scale
  if (rounded <= 50) {
    return {
      categoryLabel: 'Good',
      severityLevel: 1,
      explanation:
        'Air quality is clean and poses little or no risk for outdoor plans today.',
    };
  }
  if (rounded <= 100) {
    return {
      categoryLabel: 'Moderate',
      severityLevel: 2,
      explanation:
        'Air quality is acceptable overall, though unusually sensitive people may want to pace intense outdoor exercise.',
    };
  }
  if (rounded <= 150) {
    return {
      categoryLabel: 'Unhealthy for Sensitive Groups',
      severityLevel: 3,
      explanation:
        'Children, older adults, and people sensitive to air pollution should shorten prolonged or heavy outdoor exertion.',
    };
  }
  if (rounded <= 200) {
    return {
      categoryLabel: 'Unhealthy',
      severityLevel: 4,
      explanation:
        'Everyone may begin to experience irritation outdoors; moving strenuous exercise indoors is a safer choice.',
    };
  }
  if (rounded <= 300) {
    return {
      categoryLabel: 'Very Unhealthy',
      severityLevel: 5,
      explanation:
        'Health risk is elevated for everyone. Keep outdoor time brief and protect your indoor air quality.',
    };
  }
  return {
    categoryLabel: 'Hazardous',
    severityLevel: 6,
    explanation:
      'Emergency air quality conditions. Stay indoors with filtered air where possible and avoid outdoor exertion.',
  };
}
