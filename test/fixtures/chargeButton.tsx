import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { library } from '@fortawesome/fontawesome-svg-core';
import { fas } from '@fortawesome/pro-solid-svg-icons';
import '~/styles.css';
import {
  AppContextProvider,
  KeyContext,
  useAppContext,
  useNotiContext,
  useViewContext
} from '~/contexts';
import { RootThemeProvider } from '~/theme/RootThemeProvider';
import { getThemeRoles } from '~/theme';
import { ToastProvider } from '~/contexts/Toast';
import Modal from '~/components/Modal';
import TodayStats from '~/components/Notification/TodayStats';
import { container as columnClass } from '~/components/Notification/Styles';
import ImageGenerator from '~/components/Modals/UploadModal/ImageGenerator';
import FollowUpInput from '~/components/Modals/UploadModal/ImageGenerator/ImageArea/GeneratedImageDisplay/FollowUpInput';
import ImageEditModal from '~/components/Modals/ImageModal/ImageEditModal';
import ClearScreen from '~/containers/Arena/AIStory/ClearScreen';
import StudioHeader from '~/containers/Build/Editor/ChatPanel/Header';
import { workshopThemeClass } from '~/containers/Build/Editor/ChatPanel/workshopTheme';

// Every real screen, other than the chat, that shows the Charge button.
library.add(fas as any);
const win = window as any;
const {
  place,
  free,
  width = '100%',
  mode,
  charged,
  gift,
  theme
} = win.scene;
const none = () => {};
const energy = {
  dayIndex: 1,
  dayKey: '2026-12-27',
  energyPercent: charged ? 80 : 0,
  energySegments: 5,
  energySegmentsRemaining: charged ? 4 : 0,
  energyRemaining: charged ? 680000 : 0,
  baseEnergyUnitsPerDay: 850000,
  canRecharge: !charged,
  resetCost: 100,
  currentMode: mode || 'full_quality',
  communityFundRechargeCoinsRemaining: free ? 1000 : 0,
  communityFundResetEligibility: { eligible: !!free, requirements: [] }
};
win.requests = {
  getAiEnergyPolicy: async () => ({ aiUsagePolicy: energy }),
  ...(gift
    ? { resolveLumineRescue: async () => ({ offerAvailable: true }) }
    : {})
};
const picture =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='600' height='300'%3E%3Crect width='600' height='300' fill='%23a7c7e7'/%3E%3C/svg%3E";
const modelOption = {
  mode: 'medium',
  model: 'claude-sonnet-5-6',
  label: 'Sonnet',
  description: 'For building',
  defaultReasoningEffort: 'medium',
  supportedReasoningEfforts: ['medium']
};
const modelChoice = {
  mode: 'medium',
  model: 'claude-sonnet-5-6',
  reasoningEffort: 'medium',
  source: 'stored'
};

function Studio({ minimized = false, compact = false }) {
  return (
    <div className={workshopThemeClass} style={{ width, background: '#fff' }}>
      <StudioHeader
        {...({
          compact,
          minimized,
          copilotPolicy: { limits: {}, usage: {} },
          aiUsagePolicy: energy,
          lumineChatVisibilityControl: {
            value: 'private',
            savedValue: 'private',
            loading: false,
            error: '',
            onSave: () => true
          },
          lumineModelSelectionControl: {
            value: modelChoice,
            savedValue: modelChoice,
            modelOptions: [modelOption],
            loading: false,
            error: '',
            onSave: none
          },
          pageFeedbackEvents: [],
          twinkleCoins: 500,
          generationResetUi: charged
            ? null
            : { resetCost: 100, resetPurchasesToday: 0 },
          limitsExpanded: false,
          onToggleMinimized: none,
          onToggleLimitsExpanded: none
        } as any)}
      />
      <div style={{ padding: '1rem', fontSize: '1.4rem' }}>Conversation</div>
    </div>
  );
}

const places: Record<string, () => React.ReactNode> = {
  today: () => (
    <div className={columnClass} style={{ width }}>
      <TodayStats
        isDailyRewardChecked={false}
        isDailyBonusButtonShown={false}
        myAchievementsObj={{}}
        onSetMyAchievementsObj={none}
      />
    </div>
  ),
  generator: () => (
    <Modal modalKey="Upload" isOpen onClose={none} size="lg" title="Upload">
      <ImageGenerator onImageGenerated={none} onBack={none} />
    </Modal>
  ),
  followUp: () => (
    <Modal modalKey="Upload" isOpen onClose={none} size="lg" title="Upload">
      <FollowUpInput
        followUpPrompt=""
        onFollowUpPromptChange={none}
        onFollowUpGenerate={none}
        isGenerating={false}
        isFollowUpGenerating={false}
        followUpModel={'gpt-image-2.6-sunburst' as any}
        onFollowUpModelChange={none}
        onFollowUpEngineChange={none}
        onFollowUpQualityChange={none}
        energyPercent={energy.energyPercent}
        energyPolicy={energy as any}
        energySegments={5}
        resetNeeded={!charged}
        resetCost={100}
        communityFundsEligible={!!free}
      />
    </Modal>
  ),
  imageEdit: () => <ImageEditModal imageUrl={picture} onClose={none} />,
  story: () => (
    <ClearScreen
      difficulty={2}
      isListening={false}
      onHide={none}
      onStoryMenu={none}
      numQuestions={5}
      xpRewardAmount={1000}
      coinRewardAmount={100}
      storyId={4}
    />
  ),
  studio: () => <Studio />,
  studioMinimized: () => <Studio minimized />,
  studioPhone: () => <Studio compact />
};

function Place() {
  const onUpdateTodayStats = useNotiContext(
    (v: any) => v.actions.onUpdateTodayStats
  );
  const onSetAiFeaturesDisabled = useViewContext(
    (v: any) => v.actions.onSetAiFeaturesDisabled
  );
  const onInitMyState = useAppContext(
    (v: any) => v.user.actions.onInitMyState
  );
  const [ready, setReady] = useState(false);
  useEffect(() => {
    onUpdateTodayStats({
      newStats: {
        loaded: true,
        xpEarned: 1250,
        coinsEarned: 85,
        aiUsagePolicy: energy
      }
    });
    onSetAiFeaturesDisabled(false);
    if (theme) onInitMyState({ userId: 5, profileTheme: theme });
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return ready ? <>{places[place]()}</> : null;
}

const nothing = new Proxy({}, { get: () => none });
function App() {
  const key = useMemo(
    () => ({
      myState: {
        userId: 5,
        username: 'me',
        profileTheme: theme || 'logoBlue',
        level: 1,
        twinkleCoins: 500,
        communityFunds: 5000,
        communityFundsLoaded: true
      },
      theme: getThemeRoles((theme || 'logoBlue') as any),
      helpers: nothing
    }),
    []
  );
  return (
    <KeyContext.Provider value={key as any}>
      <Place />
    </KeyContext.Provider>
  );
}

createRoot(document.getElementById('App')!).render(
  <MemoryRouter>
    <AppContextProvider>
      <RootThemeProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </RootThemeProvider>
    </AppContextProvider>
  </MemoryRouter>
);
