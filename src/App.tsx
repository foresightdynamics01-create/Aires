import { useCallback, useEffect, useState } from 'react';
import { AssistantPage } from './features/assistant/AssistantPage.tsx';
import { DailyTipsPage } from './features/routine/DailyTipsPage.tsx';
import { HomePage } from './features/overview/HomePage.tsx';
import { ImpactPage } from './features/impact/ImpactPage.tsx';
import { LocationModal } from './features/household/LocationModal.tsx';
import { Navbar, type NavTab } from './components/Navbar.tsx';
import { PreferencesModal } from './features/household/PreferencesModal.tsx';
import { useAirQuality } from './hooks/useAirQuality.ts';
import type {
  AqiScale,
  ChatMessage,
  CityLocation,
  EmissionFactors,
  ImpactAction,
  UserPreferences,
} from './shared/types.ts';
import {
  getLocalDateKey,
  loadChatHistory,
  loadDailyHabitIds,
  loadDemoMode,
  loadEmissionFactors,
  loadImpactActions,
  loadPreferences,
  saveChatHistory,
  saveDailyHabitIds,
  saveDemoMode,
  saveEmissionFactors,
  saveImpactActions,
  savePreferences,
} from './utils/storage.ts';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [preferences, setPreferences] = useState<UserPreferences>(() =>
    loadPreferences(),
  );
  const [demoMode, setDemoMode] = useState<boolean>(() => loadDemoMode());
  const { aqiData, aqiLoading, aqiError, advice, adviceLoading, fetchAqi } =
    useAirQuality(preferences, demoMode);

  const [completedHabitIds, setCompletedHabitIds] = useState<string[]>(() =>
    loadDailyHabitIds(),
  );
  const [activeDateKey, setActiveDateKey] = useState<string>(() =>
    getLocalDateKey(),
  );
  const [impactActions, setImpactActions] = useState<ImpactAction[]>(() =>
    loadImpactActions(),
  );
  const [emissionFactors, setEmissionFactors] = useState<EmissionFactors>(() =>
    loadEmissionFactors(),
  );
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() =>
    loadChatHistory(),
  );

  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [preferencesModalOpen, setPreferencesModalOpen] = useState(false);

  // Check if local calendar day changed while app was open
  useEffect(() => {
    const checkDateRollover = () => {
      const current = getLocalDateKey();
      if (current !== activeDateKey) {
        setActiveDateKey(current);
        setCompletedHabitIds(loadDailyHabitIds());
      }
    };
    window.addEventListener('focus', checkDateRollover);
    const interval = setInterval(checkDateRollover, 60000);
    return () => {
      window.removeEventListener('focus', checkDateRollover);
      clearInterval(interval);
    };
  }, [activeDateKey]);

  const handleUpdatePreferences = useCallback((next: UserPreferences) => {
    setPreferences(next);
    savePreferences(next);
  }, []);

  const handleSelectCity = useCallback((city: CityLocation) => {
    setPreferences((prev) => {
      const next = { ...prev, city };
      savePreferences(next);
      return next;
    });
  }, []);

  const handleChangeScale = useCallback((scale: AqiScale) => {
    setPreferences((prev) => {
      if (scale === prev.preferredScale) return prev;
      const next = { ...prev, preferredScale: scale };
      savePreferences(next);
      return next;
    });
  }, []);

  const handleToggleDemoMode = useCallback((enabled: boolean) => {
    setDemoMode(enabled);
    saveDemoMode(enabled);
  }, []);

  const handleToggleHabit = useCallback(
    (habitId: string, title: string, willComplete: boolean) => {
      setCompletedHabitIds((prevIds) => {
        const nextIds = willComplete
          ? Array.from(new Set([...prevIds, habitId]))
          : prevIds.filter((id) => id !== habitId);
        saveDailyHabitIds(nextIds);
        return nextIds;
      });

      const todayKey = getLocalDateKey();
      const habitActionId = `habit-${todayKey}-${habitId}`;

      setImpactActions((prevActions) => {
        if (willComplete) {
          if (prevActions.some((a) => a.id === habitActionId)) {
            return prevActions;
          }
          const nextActions: ImpactAction[] = [
            {
              id: habitActionId,
              description: title,
              type: 'habit',
              co2AvoidedKg: 0,
              timestamp: new Date().toISOString(),
            },
            ...prevActions,
          ];
          saveImpactActions(nextActions);
          return nextActions;
        }
        const nextActions = prevActions.filter((a) => a.id !== habitActionId);
        saveImpactActions(nextActions);
        return nextActions;
      });
    },
    [],
  );

  const handleAddImpactAction = useCallback((action: ImpactAction) => {
    setImpactActions((prev) => {
      const next = [action, ...prev];
      saveImpactActions(next);
      return next;
    });
  }, []);

  const handleRemoveImpactAction = useCallback((id: string) => {
    setImpactActions((prev) => {
      const next = prev.filter((a) => a.id !== id);
      saveImpactActions(next);
      return next;
    });

    // Sync today's Daily Tips checklist if a today's habit entry is deleted
    const todayPrefix = `habit-${getLocalDateKey()}-`;
    if (id.startsWith(todayPrefix)) {
      const removedHabitId = id.slice(todayPrefix.length);
      setCompletedHabitIds((prevHabitIds) => {
        if (!prevHabitIds.includes(removedHabitId)) return prevHabitIds;
        const nextHabitIds = prevHabitIds.filter(
          (hid) => hid !== removedHabitId,
        );
        saveDailyHabitIds(nextHabitIds);
        return nextHabitIds;
      });
    }
  }, []);

  const handleUpdateFactors = useCallback((factors: EmissionFactors) => {
    setEmissionFactors(factors);
    saveEmissionFactors(factors);
  }, []);

  const handleChatMessagesChange = useCallback((next: ChatMessage[]) => {
    setChatMessages(next);
    saveChatHistory(next);
  }, []);

  const modalIsOpen = locationModalOpen || preferencesModalOpen;

  return (
    <div className="min-h-screen bg-[#F8FAF9] text-[#1F2937] flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-[#2E7D62] focus:text-white focus:text-sm focus:font-medium focus:shadow-md"
      >
        Skip to main content
      </a>

      <div
        aria-hidden={modalIsOpen || undefined}
        className="flex flex-col flex-1"
      >
        <Navbar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          cityLabel={preferences.city.name}
          onOpenLocationPicker={() => setLocationModalOpen(true)}
        />

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 w-full max-w-[1100px] mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-24 md:pb-12 focus:outline-none"
        >
          {activeTab === 'home' && (
            <HomePage
              preferences={preferences}
              aqiData={aqiData}
              aqiLoading={aqiLoading}
              aqiError={aqiError}
              advice={advice}
              adviceLoading={adviceLoading}
              demoMode={demoMode}
              onRefreshAqi={() =>
                fetchAqi(preferences.city, preferences.preferredScale, demoMode)
              }
              onChangeScale={handleChangeScale}
              onOpenLocationPicker={() => setLocationModalOpen(true)}
              onOpenPreferences={() => setPreferencesModalOpen(true)}
              onUpdatePreferences={handleUpdatePreferences}
              onEnableDemoMode={() => handleToggleDemoMode(true)}
              onOpenAssistant={() => setActiveTab('assistant')}
              onOpenDailyTips={() => setActiveTab('tips')}
            />
          )}

          {activeTab === 'assistant' && (
            <AssistantPage
              aqiData={aqiData}
              preferences={preferences}
              impactActions={impactActions}
              messages={chatMessages}
              onMessagesChange={handleChatMessagesChange}
            />
          )}

          {activeTab === 'tips' && (
            <DailyTipsPage
              aqiData={aqiData}
              preferences={preferences}
              completedIds={completedHabitIds}
              onToggleHabit={handleToggleHabit}
            />
          )}

          {activeTab === 'impact' && (
            <ImpactPage
              actions={impactActions}
              emissionFactors={emissionFactors}
              onAddAction={handleAddImpactAction}
              onRemoveAction={handleRemoveImpactAction}
              onUpdateFactors={handleUpdateFactors}
            />
          )}
        </main>
      </div>

      <LocationModal
        open={locationModalOpen}
        currentCity={preferences.city}
        demoMode={demoMode}
        onClose={() => setLocationModalOpen(false)}
        onSelectCity={handleSelectCity}
        onToggleDemoMode={handleToggleDemoMode}
      />

      <PreferencesModal
        open={preferencesModalOpen}
        preferences={preferences}
        onClose={() => setPreferencesModalOpen(false)}
        onSave={handleUpdatePreferences}
        onOpenLocationPicker={() => setLocationModalOpen(true)}
      />
    </div>
  );
}
