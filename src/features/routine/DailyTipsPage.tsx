import { useMemo } from 'react';
import { Check, Flower2, Wind } from 'lucide-react';
import type {
  AirQualityData,
  HabitPeriod,
  UserPreferences,
} from '../../shared/types.ts';
import {
  getAdaptiveDailyHabits,
  getIndoorAirQualityHacks,
} from '../../utils/habits.ts';

interface DailyTipsPageProps {
  aqiData: AirQualityData | null;
  preferences: UserPreferences;
  completedIds: string[];
  onToggleHabit: (
    habitId: string,
    title: string,
    willComplete: boolean,
  ) => void;
}

const PERIOD_LABELS: Array<{ key: HabitPeriod; label: string }> = [
  { key: 'morning', label: 'Morning' },
  { key: 'afternoon', label: 'Afternoon' },
  { key: 'evening', label: 'Evening' },
];

export function DailyTipsPage({
  aqiData,
  preferences,
  completedIds,
  onToggleHabit,
}: DailyTipsPageProps) {
  const habits = useMemo(
    () => getAdaptiveDailyHabits(aqiData, preferences),
    [aqiData, preferences],
  );
  const indoorHacks = useMemo(
    () => getIndoorAirQualityHacks(aqiData),
    [aqiData],
  );

  const completedCount = habits.filter((h) =>
    completedIds.includes(h.id),
  ).length;
  const progressPercent = Math.round((completedCount / habits.length) * 100);

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F5F9]">
          Your Cleaner Air Routine
        </h1>
        <p className="text-sm sm:text-base text-[#94A3B8]">
          Low-emission daily habits and practical indoor air hacks adapted to{' '}
          {aqiData ? `${aqiData.city.name}’s current AQI` : 'your local air'}.
        </p>
      </div>

      {/* Single compact progress indicator */}
      <div className="bg-[#121921] border border-[#202D3A] rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            aria-live="polite"
            className="text-sm font-medium text-[#F1F5F9] tabular-nums"
          >
            {completedCount} of {habits.length} habits completed today
          </span>
          <span className="text-xs text-[#94A3B8]">
            Resets automatically each day
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Daily cleaner air routine progress"
          aria-valuenow={completedCount}
          aria-valuemin={0}
          aria-valuemax={habits.length}
          className="h-2 w-full bg-[#1E293B] rounded-full overflow-hidden"
        >
          <div
            className="h-full bg-[#10B981] rounded-full transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Morning, Afternoon, Evening groups */}
      <div className="space-y-6">
        {PERIOD_LABELS.map((group) => {
          const groupHabits = habits.filter((h) => h.period === group.key);
          return (
            <section key={group.key} className="space-y-3">
              <h2 className="text-base font-semibold text-[#F1F5F9]">
                {group.label}
              </h2>

              <div className="space-y-2.5">
                {groupHabits.map((habit) => {
                  const checked = completedIds.includes(habit.id);
                  return (
                    <button
                      key={habit.id}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() =>
                        onToggleHabit(habit.id, habit.title, !checked)
                      }
                      className={`w-full min-h-[60px] text-left rounded-2xl border px-4 py-3.5 flex items-start gap-3.5 transition-colors ${
                        checked
                          ? 'bg-[#064E3B]/40 border-[#065F46]'
                          : 'bg-[#121921] border-[#202D3A] hover:border-[#243342]'
                      }`}
                    >
                      <span
                        className={`mt-0.5 w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                          checked
                            ? 'bg-[#059669] border-[#059669] text-white'
                            : 'bg-[#16222E] border-[#2B3F54]'
                        }`}
                      >
                        {checked && <Check className="w-4 h-4 stroke-[2.5]" />}
                      </span>

                      <span className="min-w-0 flex-1 space-y-1">
                        <span
                          className={`block text-sm sm:text-base font-medium ${
                            checked
                              ? 'text-[#34D399] line-through decoration-[#10B981]/50'
                              : 'text-[#F1F5F9]'
                          }`}
                        >
                          {habit.title}
                        </span>
                        <span className="block text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
                          {habit.detail}
                        </span>
                        <span className="block text-xs text-[#94A3B8] leading-relaxed pt-1">
                          <strong className="font-semibold text-[#34D399]">
                            Why it helps:
                          </strong>{' '}
                          {habit.why}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Dedicated Indoor Air Quality Hacks Section */}
      <section
        aria-label="Indoor air quality hacks"
        className="space-y-4 pt-2 border-t border-[#1E293B]"
      >
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-[#F1F5F9]">
            Indoor Air Quality Hacks
          </h2>
          <p className="text-xs sm:text-sm text-[#94A3B8]">
            Practical ways to keep indoor rooms cleaner using purifiers,
            supportive plants, and source control.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {indoorHacks.map((hack) => (
            <article
              key={hack.id}
              className="bg-[#121921] border border-[#202D3A] rounded-2xl p-4 sm:p-5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#34D399]">
                  {hack.category}
                </span>
                {hack.id === 'hack-plants' ? (
                  <Flower2
                    className="w-4 h-4 text-[#10B981] shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <Wind
                    className="w-4 h-4 text-[#10B981] shrink-0"
                    aria-hidden="true"
                  />
                )}
              </div>
              <h3 className="text-sm sm:text-base font-semibold text-[#F1F5F9]">
                {hack.title}
              </h3>
              <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                {hack.action}
              </p>
              <p className="pt-2 border-t border-[#243342] text-xs text-[#94A3B8] leading-relaxed">
                <strong className="font-semibold text-[#34D399]">
                  Why it helps:
                </strong>{' '}
                {hack.why}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
