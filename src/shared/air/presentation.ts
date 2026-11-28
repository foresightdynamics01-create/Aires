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
        accentHex: '#23634D',
        bgTintClass: 'bg-[#EEF6F2]',
        textClass: 'text-[#23634D]',
        borderClass: 'border-[#CFE4DA]',
      };
    case 2:
      return {
        accentHex: '#2E6B47',
        bgTintClass: 'bg-[#F1F6EE]',
        textClass: 'text-[#28593B]',
        borderClass: 'border-[#D5E3CE]',
      };
    case 3:
      return {
        accentHex: '#925209',
        bgTintClass: 'bg-[#FEF7EC]',
        textClass: 'text-[#925209]',
        borderClass: 'border-[#F5DFB8]',
      };
    case 4:
      return {
        accentHex: '#9A3412',
        bgTintClass: 'bg-[#FFF3ED]',
        textClass: 'text-[#9A3412]',
        borderClass: 'border-[#F7CDB9]',
      };
    case 5:
      return {
        accentHex: '#991B1B',
        bgTintClass: 'bg-[#FEF2F2]',
        textClass: 'text-[#991B1B]',
        borderClass: 'border-[#F6C8C8]',
      };
    case 6:
      return {
        accentHex: '#6B21A8',
        bgTintClass: 'bg-[#FAF5FF]',
        textClass: 'text-[#6B21A8]',
        borderClass: 'border-[#E9D5FF]',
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
      colorClass: 'text-[#4B5563]',
      borderClass: 'border-[#E5E7EB]',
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
      colorClass: 'text-[#23634D]',
      borderClass: 'border-[#CFE4DA]',
    };
  }
  if (value <= modMax) {
    return {
      label: 'Moderate',
      colorClass: 'text-[#925209]',
      borderClass: 'border-[#F5DFB8]',
    };
  }
  return {
    label: 'Elevated',
    colorClass: 'text-[#9A3412]',
    borderClass: 'border-[#F7CDB9]',
  };
}
