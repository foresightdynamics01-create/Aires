import { useState } from 'react';
import {
  AlertTriangle,
  Bus,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Home as HomeIcon,
  Leaf,
  Loader2,
  MapPin,
  MessageCircle,
  RefreshCw,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import { getPollutantStatus, getSeverityStyle } from '../../shared/aqi.ts';
import { IMAGE_ASSETS } from '../../shared/constants.ts';
import type {
  AdviceRecommendations,
  AirQualityData,
  AqiScale,
  UserPreferences,
} from '../../shared/types.ts';
import { AqiArcGauge } from './AqiArcGauge.tsx';
import { OnboardingBanner } from '../household/OnboardingBanner.tsx';

interface HomePageProps {
  preferences: UserPreferences;
  aqiData: AirQualityData | null;
  aqiLoading: boolean;
  aqiError: string | null;
  advice: AdviceRecommendations | null;
  adviceLoading: boolean;
  demoMode: boolean;
  onRefreshAqi: () => void;
  onChangeScale: (scale: AqiScale) => void;
  onOpenLocationPicker: () => void;
  onOpenPreferences: () => void;
  onUpdatePreferences: (next: UserPreferences) => void;
  onEnableDemoMode: () => void;
  onOpenAssistant: () => void;
  onOpenDailyTips: () => void;
}

type AdviceFocus = 'outdoor' | 'indoor' | 'travel';

function formatMeasuredTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recently';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatHourlyTimeLabel(
  isoTime: string,
  idx: number,
  fallback: string,
): string {
  if (idx === 0) return 'Now';
  const date = new Date(isoTime);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function CircularIllustIcon({
  src,
  alt,
  active,
  fallback,
}: {
  src: string;
  alt: string;
  active?: boolean;
  fallback: React.ReactNode;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <span
      className={`w-14 h-14 rounded-full border-2 overflow-hidden flex items-center justify-center bg-[#121921] transition-colors ${
        active
          ? 'border-[#2E7D62] ring-2 ring-[#2E7D62]/15'
          : 'border-[#E5E7EB] group-hover:border-[#2E7D62]'
      }`}
    >
      {!failed ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span className="text-[#10B981]">{fallback}</span>
      )}
    </span>
  );
}

function AdviceCard({
  title,
  icon,
  active,
  loading,
  body,
  why,
  skeletonWidths,
}: {
  title: string;
  icon: React.ReactNode;
  active: boolean;
  loading: boolean;
  body?: string;
  why?: string;
  skeletonWidths: [string, string];
}) {
  return (
    <article
      className={`rounded-2xl border p-4 transition-colors ${
        active
          ? 'bg-[#EEF6F2]/60 border-[#CFE4DA]'
          : 'bg-[#F8FAF9] border-[#E5E7EB]'
      }`}
    >
      <div className="flex items-center gap-2 mb-1.5">
        {icon}
        <h3 className="text-sm font-semibold text-[#F1F5F9]">{title}</h3>
      </div>
      {loading ? (
        <div
          className="space-y-1.5 py-1"
          aria-label={`Loading ${title.toLowerCase()} advice`}
        >
          <div
            className={`h-3 bg-[#1E293B] rounded animate-pulse ${skeletonWidths[0]}`}
          />
          <div
            className={`h-3 bg-[#1E293B] rounded animate-pulse ${skeletonWidths[1]}`}
          />
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
            {body}
          </p>
          {why && (
            <p className="pt-2 border-t border-[#1E293B]/80 text-xs text-[#94A3B8] leading-relaxed">
              <span className="font-semibold text-[#23634D]">
                Why it helps:
              </span>{' '}
              {why}
            </p>
          )}
        </div>
      )}
    </article>
  );
}

export function HomePage({
  preferences,
  aqiData,
  aqiLoading,
  aqiError,
  advice,
  adviceLoading,
  demoMode,
  onRefreshAqi,
  onChangeScale,
  onOpenLocationPicker,
  onOpenPreferences,
  onUpdatePreferences,
  onEnableDemoMode,
  onOpenAssistant,
  onOpenDailyTips,
}: HomePageProps) {
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const [selectedFocus, setSelectedFocus] = useState<AdviceFocus>('outdoor');
  const [showHourly, setShowHourly] = useState(true);
  const [showPollutants, setShowPollutants] = useState(true);
  const [skyImgFailed, setSkyImgFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const pollutantCards = aqiData
    ? [
        {
          id: 'pm25' as const,
          label: 'PM2.5',
          value: aqiData.pollutants.pm25,
          unit: 'µg/m³',
        },
        {
          id: 'pm10' as const,
          label: 'PM10',
          value: aqiData.pollutants.pm10,
          unit: 'µg/m³',
        },
        {
          id: 'no2' as const,
          label: 'NO2',
          value: aqiData.pollutants.no2,
          unit: 'µg/m³',
        },
        {
          id: 'o3' as const,
          label: 'O3',
          value: aqiData.pollutants.o3,
          unit: 'µg/m³',
        },
      ]
    : [];

  const bestHourly =
    aqiData?.hourly && aqiData.hourly.length > 0
      ? aqiData.hourly.reduce(
          (best, cur, idx) =>
            cur.aqi < best.slot.aqi ? { slot: cur, idx } : best,
          { slot: aqiData.hourly[0], idx: 0 },
        )
      : null;
  const bestHourlyLabel = bestHourly
    ? formatHourlyTimeLabel(
        bestHourly.slot.isoTime,
        bestHourly.idx,
        bestHourly.slot.timeLabel,
      )
    : '';

  const friendlyHeadline = advice?.summary
    ? advice.summary
    : aqiData
      ? aqiData.severityLevel <= 2
        ? `Take a breath of fresh air — ${aqiData.city.name} air quality is ${aqiData.categoryLabel.toLowerCase()} today.`
        : `${aqiData.city.name} air quality is ${aqiData.categoryLabel.toLowerCase()} right now. Plan lighter outdoor time.`
      : 'Check local air quality and get tailored daily guidance.';

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="overview-heading flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F5F9]">
            Your air today
          </h1>
          <p className="text-sm sm:text-base text-[#94A3B8] mt-0.5">
            Outdoor conditions and your household plan
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={onOpenLocationPicker}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#121921] border border-[#202D3A] hover:border-[#10B981] text-sm font-medium text-[#F1F5F9] flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <MapPin className="w-4 h-4 text-[#2E7D62] shrink-0" />
            <span className="truncate max-w-[160px] sm:max-w-[200px]">
              {preferences.city.name}
            </span>
            <ChevronDown className="w-4 h-4 text-[#4B5563] shrink-0" />
          </button>

          <button
            type="button"
            onClick={onOpenPreferences}
            aria-label="Edit household preferences"
            title="Household preferences"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#121921] border border-[#202D3A] hover:border-[#10B981] text-[#94A3B8] hover:text-[#F1F5F9] transition-colors shrink-0"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Optional 3-question onboarding */}
      {!preferences.onboardingCompleted && (
        <OnboardingBanner
          preferences={preferences}
          onComplete={onUpdatePreferences}
          onSkip={() =>
            onUpdatePreferences({
              ...preferences,
              onboardingCompleted: true,
            })
          }
          onOpenLocationPicker={onOpenLocationPicker}
        />
      )}

      {/* Main Responsive Split: Atmospheric Hero Gauge Card + White "For today" Sheet */}
      {aqiLoading && !aqiData ? (
        <div
          role="status"
          aria-live="polite"
          className="bg-[#121921] border border-[#202D3A] rounded-3xl py-16 flex flex-col items-center justify-center text-center gap-3"
        >
          <Loader2
            className="w-6 h-6 text-[#2E7D62] animate-spin"
            aria-hidden="true"
          />
          <p className="text-sm text-[#4B5563]">
            Checking air quality in {preferences.city.name}…
          </p>
        </div>
      ) : aqiError && !aqiData ? (
        <div
          role="alert"
          className="bg-[#121921] border border-[#202D3A] rounded-3xl p-6 space-y-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="w-5 h-5 text-[#9A3412] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-base font-semibold text-[#1F2937]">
                Unable to load live air quality
              </h2>
              <p className="text-sm text-[#94A3B8] mt-1">{aqiError}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onRefreshAqi}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#059669] text-white text-sm font-medium hover:bg-[#047857] transition-colors"
            >
              Try again
            </button>
            <button
              type="button"
              onClick={onEnableDemoMode}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#16222E] border border-[#243342] text-[#F1F5F9] text-sm font-medium hover:bg-[#1A2634] transition-colors"
            >
              View Demo Mode (Sample Data)
            </button>
          </div>
        </div>
      ) : aqiData ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 lg:gap-6 items-start">
          {/* LEFT / TOP: Atmospheric Sky Hero AQI Gauge Card */}
          <section
            aria-label="Current air quality gauge"
            className="lg:col-span-5 relative overflow-hidden rounded-t-3xl lg:rounded-3xl border border-[#DCE5DF] bg-[#E5EEE8] p-5 pb-10 lg:pb-6"
          >
            {!skyImgFailed && (
              <img
                src={IMAGE_ASSETS.HERO_SKY}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                onError={() => setSkyImgFailed(true)}
                className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-90"
              />
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0B0F14]/80 via-[#0B0F14]/60 to-[#0B0F14]/20"
            />

            <div className="relative z-10 space-y-4">
              {(aqiData.isDemo || demoMode || aqiData.isStale || aqiError) && (
                <div
                  role="status"
                  className="rounded-xl bg-[#1C1407]/80 border border-[#78350F] px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-[#FCD34D]"
                >
                  <span className="flex items-center gap-1.5">
                    <AlertTriangle
                      className="w-3.5 h-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      {aqiData.isDemo
                        ? 'Demo Mode: Sample data, not live readings.'
                        : aqiError || aqiData.notice}
                    </span>
                  </span>
                  {aqiData.isDemo && (
                    <button
                      type="button"
                      onClick={onOpenLocationPicker}
                      className="min-h-[36px] px-1.5 font-semibold underline shrink-0"
                    >
                      Live data
                    </button>
                  )}
                </div>
              )}

              {/* Top hero row: location + scale toggle + refresh */}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onOpenLocationPicker}
                  className="min-h-[44px] flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#F1F5F9] hover:text-[#34D399] transition-colors min-w-0"
                >
                  <MapPin
                    className="w-3.5 h-3.5 text-[#2E7D62] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">
                    {aqiData.city.name}
                    {aqiData.city.country ? `, ${aqiData.city.country}` : ''}
                  </span>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  <div
                    className="flex items-center p-0.5 rounded-lg bg-[#0F1720]/90 border border-[#1E293B]"
                    role="group"
                    aria-label="AQI scale selector"
                  >
                    <button
                      type="button"
                      aria-pressed={aqiData.scale === 'india'}
                      onClick={() => onChangeScale('india')}
                      className={`min-h-[40px] px-2.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        aqiData.scale === 'india'
                          ? 'bg-white text-[#1F2937] shadow-xs'
                          : 'text-[#4B5563] hover:text-[#1F2937]'
                      }`}
                    >
                      India NAQI
                    </button>
                    <button
                      type="button"
                      aria-pressed={aqiData.scale === 'us'}
                      onClick={() => onChangeScale('us')}
                      className={`min-h-[40px] px-2.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        aqiData.scale === 'us'
                          ? 'bg-white text-[#1F2937] shadow-xs'
                          : 'text-[#4B5563] hover:text-[#1F2937]'
                      }`}
                    >
                      US AQI
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={onRefreshAqi}
                    disabled={aqiLoading}
                    aria-label="Refresh air quality data"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-[#0F1720]/90 border border-[#1E293B] text-[#94A3B8] hover:bg-[#121921] transition-colors"
                  >
                    <RefreshCw
                      className={`w-4 h-4 ${aqiLoading ? 'animate-spin' : ''}`}
                    />
                  </button>
                </div>
              </div>

              {/* Semicircle Gauge & Big Numeral */}
              <AqiArcGauge
                aqi={aqiData.aqi}
                scale={aqiData.scale}
                categoryLabel={aqiData.categoryLabel}
                severityLevel={aqiData.severityLevel}
                detailsExpanded={detailsExpanded}
                onToggleDetails={() => setDetailsExpanded((v) => !v)}
              />

              {/* Plain-language explanation */}
              <p className="text-xs sm:text-sm text-[#CBD5E1] text-center leading-relaxed max-w-sm mx-auto">
                {aqiData.explanation}
              </p>

              {/* Expandable "See more" extra details */}
              {detailsExpanded && (
                <div className="rounded-2xl bg-[#0F1720]/95 border border-[#1E293B] p-4 space-y-2.5 text-xs text-[#374151]">
                  <div className="flex flex-wrap items-center justify-between gap-2 tabular-nums">
                    <span>
                      <strong className="text-[#F1F5F9]">SO2:</strong>{' '}
                      {aqiData.pollutants.so2 !== null
                        ? `${aqiData.pollutants.so2} µg/m³`
                        : '—'}
                    </span>
                    <span>
                      <strong className="text-[#F1F5F9]">CO:</strong>{' '}
                      {aqiData.pollutants.co !== null
                        ? `${aqiData.pollutants.co} µg/m³`
                        : '—'}
                    </span>
                    <span>
                      <strong className="text-[#F1F5F9]">Dominant:</strong>{' '}
                      {aqiData.dominantPollutant || 'Mixed'}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-[#1E293B] text-xs text-[#94A3B8]">
                    Note: Individual pollutant concentrations are measured in
                    µg/m³ and converted separately into the{' '}
                    {aqiData.scale === 'india' ? 'India NAQI' : 'US EPA AQI'}{' '}
                    scale.
                  </div>
                </div>
              )}

              {/* Clean unboxed timestamp & source */}
              <div className="text-xs text-[#94A3B8] text-center">
                <span>Updated {formatMeasuredTime(aqiData.measuredAt)}</span>
                <span aria-hidden="true" className="mx-1.5">
                  ·
                </span>
                <span>
                  {aqiData.isDemo
                    ? aqiData.dataSource
                    : `${aqiData.dataSource} (${aqiData.scale === 'india' ? 'India scale estimate' : 'US EPA'})`}
                </span>
                {aqiData.city.isSample && (
                  <>
                    <span aria-hidden="true" className="mx-1.5">
                      ·
                    </span>
                    <span>Sample city</span>
                  </>
                )}
              </div>
            </div>
          </section>

          {/* RIGHT / OVERLAPPING WHITE SHEET: "For today", Hourly, Pollutants, Advice */}
          <div className="lg:col-span-7 -mt-5 lg:mt-0 relative z-20 bg-[#121921] border border-[#202D3A] rounded-3xl p-5 sm:p-6 space-y-6 shadow-xs">
            {/* "For today" bubble + 4 circular illustrated buttons */}
            <section aria-label="For today summary" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[#1F2937]">
                  For today
                </h2>
                {advice?.notice && (
                  <span className="text-xs text-[#4B5563]">
                    {advice.notice}
                  </span>
                )}
              </div>

              {/* Friendly guide speech card with generated avatar */}
              <div className="flex items-center gap-3 rounded-2xl border border-[#202D3A] bg-[#0F1720] px-4 py-3">
                {!avatarFailed ? (
                  <img
                    src={IMAGE_ASSETS.GUIDE_AVATAR}
                    alt="Aires guide"
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-10 h-10 rounded-full object-cover border border-[#065F46] shrink-0 bg-[#133328]"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-[#133328] border border-[#065F46] flex items-center justify-center text-[#10B981] shrink-0">
                    <Leaf className="w-4 h-4" />
                  </div>
                )}
                <p className="text-sm text-[#E2E8F0] leading-snug">
                  {friendlyHeadline}
                </p>
              </div>

              {/* 4 Circular Illustrated Quick Buttons (Outdoor, Indoor, Travel, Routine) */}
              <div className="grid grid-cols-4 gap-2 pt-1">
                <button
                  type="button"
                  aria-pressed={selectedFocus === 'outdoor'}
                  onClick={() => setSelectedFocus('outdoor')}
                  className="flex flex-col items-center gap-1.5 group min-h-[44px] py-1"
                >
                  <CircularIllustIcon
                    src={IMAGE_ASSETS.ICON_OUTDOOR}
                    alt=""
                    active={selectedFocus === 'outdoor'}
                    fallback={<Sun className="w-5 h-5" />}
                  />
                  <span className="text-xs font-medium text-[#1F2937]">
                    Outdoor
                  </span>
                </button>

                <button
                  type="button"
                  aria-pressed={selectedFocus === 'indoor'}
                  onClick={() => setSelectedFocus('indoor')}
                  className="flex flex-col items-center gap-1.5 group min-h-[44px] py-1"
                >
                  <CircularIllustIcon
                    src={IMAGE_ASSETS.ICON_INDOOR}
                    alt=""
                    active={selectedFocus === 'indoor'}
                    fallback={<HomeIcon className="w-5 h-5" />}
                  />
                  <span className="text-xs font-medium text-[#1F2937]">
                    Indoor
                  </span>
                </button>

                <button
                  type="button"
                  aria-pressed={selectedFocus === 'travel'}
                  onClick={() => setSelectedFocus('travel')}
                  className="flex flex-col items-center gap-1.5 group min-h-[44px] py-1"
                >
                  <CircularIllustIcon
                    src={IMAGE_ASSETS.ICON_TRAVEL}
                    alt=""
                    active={selectedFocus === 'travel'}
                    fallback={<Bus className="w-5 h-5" />}
                  />
                  <span className="text-xs font-medium text-[#1F2937]">
                    Travel
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onOpenDailyTips}
                  className="flex flex-col items-center gap-1.5 group min-h-[44px] py-1"
                >
                  <CircularIllustIcon
                    src={IMAGE_ASSETS.ICON_ROUTINE}
                    alt=""
                    fallback={<CheckSquare className="w-5 h-5" />}
                  />
                  <span className="text-xs font-medium text-[#1F2937]">
                    Routine
                  </span>
                </button>
              </div>
            </section>

            {/* Three Today's Advice Cards */}
            <section
              aria-label="Today's personalized advice"
              className="space-y-3"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <AdviceCard
                  title="Outdoor Activity"
                  icon={
                    <Sun
                      className="w-4 h-4 text-[#2E7D62] shrink-0"
                      aria-hidden="true"
                    />
                  }
                  active={selectedFocus === 'outdoor'}
                  loading={adviceLoading && !advice}
                  body={advice?.outdoor}
                  why={advice?.outdoorWhy}
                  skeletonWidths={['w-full', 'w-4/5']}
                />
                <AdviceCard
                  title="Indoor Air"
                  icon={
                    <HomeIcon
                      className="w-4 h-4 text-[#2E7D62] shrink-0"
                      aria-hidden="true"
                    />
                  }
                  active={selectedFocus === 'indoor'}
                  loading={adviceLoading && !advice}
                  body={advice?.indoor}
                  why={advice?.indoorWhy}
                  skeletonWidths={['w-full', 'w-3/4']}
                />
                <AdviceCard
                  title="Travel Choice"
                  icon={
                    <Bus
                      className="w-4 h-4 text-[#2E7D62] shrink-0"
                      aria-hidden="true"
                    />
                  }
                  active={selectedFocus === 'travel'}
                  loading={adviceLoading && !advice}
                  body={advice?.travel}
                  why={advice?.travelWhy}
                  skeletonWidths={['w-full', 'w-5/6']}
                />
              </div>
            </section>

            {/* Hourly outlook row */}
            {aqiData.hourly && aqiData.hourly.length > 0 && bestHourly && (
              <section
                aria-label="Hourly air quality outlook"
                className="space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    aria-expanded={showHourly}
                    onClick={() => setShowHourly((v) => !v)}
                    className="min-h-[44px] inline-flex items-center gap-1 text-sm font-semibold text-[#F1F5F9] hover:text-[#34D399] transition-colors"
                  >
                    <span>Hourly outlook</span>
                    <ChevronRight
                      className={`w-4 h-4 transition-transform ${showHourly ? 'rotate-90' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                  <span className="text-xs text-[#34D399] font-medium tabular-nums">
                    {bestHourly.idx === 0
                      ? `Cleanest right now (AQI ${bestHourly.slot.aqi})`
                      : `Cleaner window around ${bestHourlyLabel} (AQI ${bestHourly.slot.aqi})`}
                  </span>
                </div>

                {showHourly && (
                  <div className="grid grid-cols-4 gap-2.5">
                    {aqiData.hourly.map((slot, idx) => {
                      const slotStyle = getSeverityStyle(slot.severityLevel);
                      const isNow = idx === 0;
                      const label = formatHourlyTimeLabel(
                        slot.isoTime,
                        idx,
                        slot.timeLabel,
                      );
                      return (
                        <div
                          key={`${slot.isoTime || slot.timeLabel}-${idx}`}
                          className={`rounded-2xl py-3 px-2 text-center border ${
                            isNow
                              ? 'bg-white border-[#2E7D62]'
                              : 'bg-[#F8FAF9] border-[#E5E7EB]'
                          }`}
                        >
                          <div className="text-xs text-[#94A3B8] font-medium">
                            {label}
                          </div>
                          <div
                            className="mt-1 text-lg font-bold tabular-nums"
                            style={{ color: slotStyle.accentHex }}
                          >
                            {slot.aqi}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* Pollutants row */}
            <section
              aria-label="Estimated pollutant levels"
              className="space-y-3"
            >
              <button
                type="button"
                aria-expanded={showPollutants}
                onClick={() => setShowPollutants((v) => !v)}
                className="min-h-[44px] inline-flex items-center gap-1 text-sm font-semibold text-[#F1F5F9] hover:text-[#34D399] transition-colors"
              >
                <span>Pollutants</span>
                <ChevronRight
                  className={`w-4 h-4 transition-transform ${showPollutants ? 'rotate-90' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {showPollutants && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {pollutantCards.map((p) => {
                    const status = getPollutantStatus(
                      p.id,
                      p.value,
                      aqiData.scale,
                    );
                    return (
                      <div
                        key={p.id}
                        className={`rounded-2xl border bg-[#121921] px-3 py-3 text-center ${status.borderClass}`}
                      >
                        <div className="text-xs font-semibold text-[#1F2937]">
                          {p.label}
                        </div>
                        <div className="mt-1 text-xs text-[#94A3B8] tabular-nums">
                          {p.value !== null ? `${p.value} ${p.unit}` : '—'}
                        </div>
                        <div
                          className={`mt-1 text-xs font-medium ${status.colorClass}`}
                        >
                          {status.label}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Primary Ask AirWise Button */}
            <div className="pt-1">
              <button
                type="button"
                onClick={onOpenAssistant}
                className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#059669] text-white font-semibold text-base hover:bg-[#047857] transition-colors inline-flex items-center justify-center gap-2.5 shadow-xs"
              >
                <MessageCircle className="w-5 h-5" aria-hidden="true" />
                <span>Ask Aires</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
