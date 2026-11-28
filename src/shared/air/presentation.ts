import type { AqiScale, SeverityLevel } from '../types.ts';
export function getSeverityStyle(level: SeverityLevel): {
  accentHex: string;
  bgTintClass: string;
  textClass: string;
  borderClass: string;
} {
  switch (level) {
    case 1:
      return {
        accentHex: '#34D399',
        bgTintClass: 'bg-[#064E3B]/40',
        textClass: 'text-[#34D399]',
        borderClass: 'border-[#065F46]',
      };
    case 2:
      return {
        accentHex: '#4ADE80',
        bgTintClass: 'bg-[#14532D]/40',
        textClass: 'text-[#4ADE80]',
        borderClass: 'border-[#166534]',
      };
    case 3:
      return {
        accentHex: '#FBBF24',
        bgTintClass: 'bg-[#78350F]/40',
        textClass: 'text-[#FBBF24]',
        borderClass: 'border-[#92400E]',
      };
    case 4:
      return {
        accentHex: '#FB923C',
        bgTintClass: 'bg-[#7C2D12]/40',
        textClass: 'text-[#FB923C]',
        borderClass: 'border-[#9A3412]',
      };
    case 5:
      return {
        accentHex: '#F87171',
        bgTintClass: 'bg-[#7F1D1D]/40',
        textClass: 'text-[#F87171]',
        borderClass: 'border-[#991B1B]',
      };
    case 6:
      return {
        accentHex: '#C084FC',
        bgTintClass: 'bg-[#581C87]/40',
        textClass: 'text-[#C084FC]',
        borderClass: 'border-[#6B21A8]',
      };
  }
}

export function getPollutantStatus(
  pollutant: 'pm25' | 'pm10' | 'no2' | 'o3',
  value: number | null,
  scale: AqiScale = 'india',
): { label: string; colorClass: string; borderClass: string } {
  if (value === null || !Number.isFinite(value)) {
    return {
      label: '—',
      colorClass: 'text-[#94A3B8]',
      borderClass: 'border-[#243342]',
    };
  }

  // Scale-aware concentration thresholds (ug/m3): CPCB India vs US EPA / WHO
  const thresholds: Record<'pm25' | 'pm10' | 'no2' | 'o3', [number, number]> =
    scale === 'us'
      ? {
          pm25: [9.0, 35.4],
          pm10: [54, 154],
          no2: [40, 100],
          o3: [100, 140],
        }
      : {
          pm25: [30, 60],
          pm10: [50, 100],
          no2: [40, 80],
          o3: [50, 100],
        };

  const [goodMax, modMax] = thresholds[pollutant];
  if (value <= goodMax) {
    return {
      label: 'Good',
      colorClass: 'text-[#34D399]',
      borderClass: 'border-[#065F46]',
    };
  }
  if (value <= modMax) {
    return {
      label: 'Moderate',
      colorClass: 'text-[#FBBF24]',
      borderClass: 'border-[#92400E]',
    };
  }
  return {
    label: 'Elevated',
    colorClass: 'text-[#FB923C]',
    borderClass: 'border-[#9A3412]',
  };
}
