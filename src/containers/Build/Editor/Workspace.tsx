import React, { RefObject, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { css } from '@emotion/css';
import {
  ArtifactWorkspaceShell,
  type ArtifactWorkspaceTab,
  type ArtifactWorkspaceTabId
} from '~/components/ArtifactWorkspace';
import Icon from '~/components/Icon';
import StudioChatTrigger from '~/components/Build/StudioChatTrigger';
import { playBtnClass } from '~/components/Build/ProjectChannel/styles';
import MainProjectButton from './MainProjectButton';
import PreviewPanel from '../PreviewPanel';
import { panelShellClass, shellFrameClass } from './studioFrame';
import useBranchSendToOwner from './useBranchSendToOwner';
import type { WorkspaceViewMode } from '../PreviewPanel/constants/workspaceView';
import type {
  PreviewPanelHandle,
  PreviewPanelProps
} from '../PreviewPanel/types';
import ChatPanel from './ChatPanel';
import type { ChatPanelProps } from './ChatPanel/types';
import {
  DEFAULT_BUILD_CHAT_PANEL_WIDTH,
  MIN_BUILD_CHAT_PANEL_WIDTH
} from './constants';
import {
  canApplyWorkspaceStageTab,
  resolveInitialWorkspaceStageTab,
  resolveNextInitialStageTabTransition,
  type InitialStageTabIntent
} from './helpers/initialStageTab';
import {
  getChatTriggerLine,
  getNextRunWatch
} from './helpers/chatTriggerLine';
import { resolveIndexHtmlFromProjectFiles } from './helpers/projectFiles';
import type { MobilePanelTab, MobilePanelTabIntent } from './types';

const stageWrapperClass = css`
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #ffffff;
`;

interface WorkspaceProps {
  secretsSheet?: React.ReactNode;
  buildChatPanelWidth: number;
  buildWorkshopScale: number;
  chatPanelProps: Omit<ChatPanelProps, 'className' | 'workshopScale'>;
  communicationPanelShown: boolean;
  isDesktopWorkspaceLayout: boolean;
  initialStageTabIntent?: InitialStageTabIntent | null;
  onConsumeInitialStageTabIntent?: (
    key: string,
    options?: { applied: boolean }
  ) => void;
  mobilePanelTabIntent: MobilePanelTabIntent;
  onMobilePanelTabChange: (tab: MobilePanelTab) => void;
  onWorkspaceResizeKeyDown: (
    event: React.KeyboardEvent<HTMLButtonElement>
  ) => void;
  onWorkspaceResizePointerDown: (
    event: React.PointerEvent<HTMLButtonElement>
  ) => void;
  showMainProjectNavigation?: boolean;
  onOpenMainProject?: () => void;
  previewPanelProps: Omit<PreviewPanelProps, 'className'>;
  previewPanelRef: RefObject<PreviewPanelHandle | null>;
  workspaceShellRef: RefObject<HTMLDivElement | null>;
  workspaceShellStyle?: React.CSSProperties;
}

export default function Workspace({
  secretsSheet,
  buildWorkshopScale,
  chatPanelProps,
  communicationPanelShown,
  initialStageTabIntent = null,
  onConsumeInitialStageTabIntent,
  mobilePanelTabIntent,
  onMobilePanelTabChange,
  showMainProjectNavigation,
  onOpenMainProject,
  previewPanelProps,
  previewPanelRef,
  workspaceShellRef
}: WorkspaceProps) {
  const navigate = useNavigate();
  const codeWorkspaceAvailable =
    previewPanelProps.codeWorkspaceAvailable !== false;
  const [activeStageTab, setActiveStageTab] = useState<WorkspaceViewMode>(() =>
    resolveInitialWorkspaceStageTab({
      requestedTab: initialStageTabIntent?.tab || null,
      codeWorkspaceAvailable
    })
  );
  const consumedInitialStageTabKeyRef = useRef<string | null>(
    initialStageTabIntent &&
      canApplyWorkspaceStageTab(
        initialStageTabIntent.tab,
        codeWorkspaceAvailable
      )
      ? initialStageTabIntent.key
      : null
  );
  const notifiedConsumedInitialStageTabKeyRef = useRef<string | null>(null);
  const onConsumeInitialStageTabIntentRef = useRef(
    onConsumeInitialStageTabIntent
  );
  onConsumeInitialStageTabIntentRef.current = onConsumeInitialStageTabIntent;
  const [appHelperSlotEl, setAppHelperSlotEl] =
    useState<HTMLSpanElement | null>(null);
  const { waitingToSend: branchWaitingToSend } = useBranchSendToOwner(
    chatPanelProps.branchSendToOwnerBuild
  );
  const [mobileSheetOpen, setMobileSheetOpen] = useState(
    mobilePanelTabIntent.tab !== 'preview'
  );

  useEffect(() => {
    setMobileSheetOpen(mobilePanelTabIntent.tab !== 'preview');
  }, [mobilePanelTabIntent.tab, mobilePanelTabIntent.version]);

  useEffect(() => {
    if (!initialStageTabIntent) return;
    if (consumedInitialStageTabKeyRef.current === initialStageTabIntent.key) {
      if (
        notifiedConsumedInitialStageTabKeyRef.current !==
        initialStageTabIntent.key
      ) {
        notifiedConsumedInitialStageTabKeyRef.current =
          initialStageTabIntent.key;
        onConsumeInitialStageTabIntentRef.current?.(
          initialStageTabIntent.key,
          { applied: true }
        );
      }
      return;
    }
    const transition = resolveNextInitialStageTabTransition({
      intent: initialStageTabIntent,
      consumedKey: consumedInitialStageTabKeyRef.current,
      codeWorkspaceAvailable
    });
    if (!transition.shouldApply || !transition.nextTab) return;
    consumedInitialStageTabKeyRef.current = transition.nextConsumedKey;
    notifiedConsumedInitialStageTabKeyRef.current = transition.nextConsumedKey;
    setActiveStageTab(transition.nextTab);
    onConsumeInitialStageTabIntentRef.current?.(initialStageTabIntent.key, {
      applied: true
    });
  }, [codeWorkspaceAvailable, initialStageTabIntent]);

  const stageTabs = useMemo<ArtifactWorkspaceTab[]>(() => {
    const list: ArtifactWorkspaceTab[] = [
      { id: 'preview', label: 'Preview', icon: 'eye' }
    ];
    if (codeWorkspaceAvailable) {
      list.push({ id: 'code', label: 'Code', icon: 'code' });
      list.push({ id: 'changes', label: 'Changes', icon: 'code-branch' });
    }
    list.push({ id: 'manual', label: 'Manual', icon: 'book-open' });
    return list;
  }, [codeWorkspaceAvailable]);

  function handleTabChange(nextTabId: ArtifactWorkspaceTabId) {
    if (
      initialStageTabIntent &&
      consumedInitialStageTabKeyRef.current !== initialStageTabIntent.key
    ) {
      consumedInitialStageTabKeyRef.current = initialStageTabIntent.key;
      notifiedConsumedInitialStageTabKeyRef.current = initialStageTabIntent.key;
      onConsumeInitialStageTabIntentRef.current?.(initialStageTabIntent.key, {
        applied: false
      });
    }
    const resolved = (
      nextTabId === 'code' ||
      nextTabId === 'changes' ||
      nextTabId === 'manual'
        ? nextTabId
        : 'preview'
    ) as WorkspaceViewMode;
    setActiveStageTab(resolved);
  }

  function handleMobileSheetChange(open: boolean) {
    setMobileSheetOpen(open);
    onMobilePanelTabChange(
      open
        ? chatPanelProps.unifiedProjectChannelActive
          ? 'people'
          : 'lumine'
        : 'preview'
    );
  }

  const [savedRunWatch, setRunWatch] = useState({
    buildId: chatPanelProps.buildId,
    generating: chatPanelProps.generating,
    unseenReply: false
  });
  const runWatch = getNextRunWatch({
    watch: savedRunWatch,
    buildId: chatPanelProps.buildId,
    generating: chatPanelProps.generating,
    chatOpen: mobileSheetOpen
  });
  if (runWatch !== savedRunWatch) setRunWatch(runWatch);
  const chatTriggerLine = getChatTriggerLine({
    isOwner: chatPanelProps.isOwner,
    hasApp: Boolean(
      resolveIndexHtmlFromProjectFiles(
        previewPanelProps.projectFiles,
        previewPanelProps.code || ''
      ).trim()
    ),
    generating: chatPanelProps.generating,
    waitingForAnswer: Boolean(chatPanelProps.pendingToolApproval),
    planToApprove:
      chatPanelProps.executionPlan?.status === 'awaiting_confirmation',
    runFailed: Boolean(chatPanelProps.runError),
    unseenReply: runWatch.unseenReply,
    branchWaitingToSend,
    hasDraft: Boolean(chatPanelProps.draftMessage.trim())
  });

  const mainProjectNavigationShown =
    Boolean(showMainProjectNavigation) && Boolean(onOpenMainProject);
  const buildId = Number(previewPanelProps.build?.id || 0);
  const buildVersionNumber = Number(
    (previewPanelProps.build as any)?.latestVersionNumber ||
      (previewPanelProps.build as any)?.versionNumber ||
      0
  );
  const versionBadge =
    buildVersionNumber > 0
      ? `v${buildVersionNumber}`
      : previewPanelProps.build?.isPublic
        ? 'Live'
        : 'Draft';

  return (
    <div className={panelShellClass} ref={workspaceShellRef}>
      <ArtifactWorkspaceShell
        mode="page"
        className={shellFrameClass}
        testId="build-studio-artifact-workspace"
        title={previewPanelProps.build?.title || 'Workspace'}
        badge={versionBadge}
        tabs={stageTabs}
        activeTabId={activeStageTab}
        onTabChange={handleTabChange}
        versionNav={
          previewPanelProps.isOwner
            ? {
                onHistory: () => previewPanelRef.current?.openHistory(),
                historyLabel: 'Version history'
              }
            : undefined
        }
        onReload={() => previewPanelRef.current?.reloadPreview()}
        reloadLabel="Reload preview"
        enableFullscreen
        defaultConversationWidth={DEFAULT_BUILD_CHAT_PANEL_WIDTH}
        minConversationWidth={MIN_BUILD_CHAT_PANEL_WIDTH}
        mobileSheetOpen={mobileSheetOpen}
        mobileSheetInitialSize="tall"
        onMobileSheetOpenChange={handleMobileSheetChange}
        mobileChatTriggerLabel="Branches"
        mobileChatTriggerIcon="code-branch"
        mobileChatTrigger={
          chatPanelProps.unifiedProjectChannelActive ? (
            <StudioChatTrigger
              name="Team & Lumine"
              line={
                chatPanelProps.generating
                  ? 'Lumine is working'
                  : 'Open the team chat'
              }
              working={chatPanelProps.generating}
            />
          ) : chatPanelProps.luminePanelOverride ? null : (
            <StudioChatTrigger {...chatTriggerLine} />
          )
        }
        headerActions={
          <>
            <span
              ref={setAppHelperSlotEl}
              style={{ display: 'inline-flex', alignItems: 'center' }}
            />
            {mainProjectNavigationShown && onOpenMainProject ? (
              <MainProjectButton onClick={onOpenMainProject} />
            ) : null}
            {buildId > 0 ? (
              <button
                type="button"
                className={playBtnClass}
                onClick={() => navigate(`/app/${buildId}`)}
              >
                <Icon icon="play" />
                Play
              </button>
            ) : null}
          </>
        }
        conversationSlot={
          communicationPanelShown
            ? ({ narrow, closeSheet, sheetSize }) => (
                <ChatPanel
                  {...chatPanelProps}
                  workshopScale={buildWorkshopScale}
                  onSeeApp={narrow ? closeSheet : undefined}
                  sheetSize={sheetSize}
                />
              )
            : undefined
        }
        stageSlot={
          <div className={stageWrapperClass}>
            <PreviewPanel
              {...previewPanelProps}
              hideToolbar
              appHelperToolbarSlot={appHelperSlotEl}
              controlledViewMode={activeStageTab}
              onViewModeChange={setActiveStageTab}
              runtimeHostVisible
              ref={previewPanelRef}
            />
            {!showMainProjectNavigation && secretsSheet}
          </div>
        }
      />
    </div>
  );
}
