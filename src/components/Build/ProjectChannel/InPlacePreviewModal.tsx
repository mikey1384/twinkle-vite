import type { AskQueue } from './askQueue';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { css } from '@emotion/css';
import {
  ArtifactWorkspaceShell,
  SourceCodeView,
  SourceDiffView,
  type ArtifactWorkspaceTab,
  type ArtifactWorkspaceTabId
} from '~/components/ArtifactWorkspace';
import StudioChatTrigger from '~/components/Build/StudioChatTrigger';
import Icon from '~/components/Icon';
import PreviewPanel from '~/containers/Build/PreviewPanel';
import type {
  Build as PreviewBuild,
  PreviewPanelHandle
} from '~/containers/Build/PreviewPanel/types';
import { useAppContext, useKeyContext } from '~/contexts';
import ProjectMessageRow from './ProjectMessageRow';
import ProjectMessageList from './ProjectMessageList';
import StudioReplyBar from './StudioReplyBar';
import type {
  AskLumineTargetOptions,
  ProjectChannelLiveRunState,
  ProjectChannelMessage,
  ProjectChannelState,
  ProjectChannelVoteKind
} from './types';
import {
  composerInputClass,
  composerWrapClass,
  openStudioBtnClass,
  playBtnClass,
  sendBtnClass,
  studioComposerOuterClass
} from './styles';

const stagePaneClass = css`
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: #ffffff;
  overflow: hidden;
`;

const fileTabStripClass = css`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.7rem 1rem;
  border-bottom: 1px solid var(--chat-panel-border, #e2e8f0);
  background: #f8fafc;
  overflow-x: auto;
  flex-shrink: 0;
`;

const fileTabBtnClass = css`
  padding: 0.42rem 0.9rem;
  border-radius: 999px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 1.2rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  &[data-active='true'] {
    background: #eff6ff;
    border-color: #60a5fa;
    color: #1d4ed8;
  }
`;

const codeBodyWrapClass = css`
  flex: 1 1 0;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
`;

const sideConversationClass = css`
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  background: var(--chat-panel-bg, #ffffff);
  container-type: inline-size;
`;

const sideHeaderClass = css`
  flex-shrink: 0;
  min-height: 52px;
  padding: 0.9rem 1.2rem;
  border-bottom: 1px solid var(--chat-panel-border, #e2e8f0);
  background: var(--chat-side-bg, #f8fafc);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  font-size: 1.3rem;
  font-weight: 800;
  color: var(--chat-text, #0f172a);
`;

const loadingStateClass = css`
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.9rem;
  color: #475569;
  font-size: 1.4rem;
  font-weight: 600;
  padding: 2rem;
`;

interface LoadedBuildSnapshot {
  build: PreviewBuild;
  code: string;
  projectFiles: Array<{ path: string; content: string }>;
  previousFilesByPath: Record<string, string>;
  hasCodeAccess: boolean;
}

const noopReplaceCode = () => {};
const noopApplyRestoredProjectFiles = () => {};
const noopSaveProjectFiles = async () => ({ success: false });

export default function InPlacePreviewModal({
  isOpen,
  initialTab = 'preview',
  focusPaths = [],
  artifactVersionId,
  state,
  messages,
  liveRunsByMessageId,
  askQueue,
  activeRunState = 'idle',
  actionBusyId,
  onPortalContainerChange,
  onClose,
  onOpenFullStudio,
  onWatchLumineCode,
  onOpenPlay,
  onAskLumine,
  onApproveProposal,
  onDismissProposal,
  onFallbackCliTask,
  onCancelCliTask,
  onTryOptionB,
  onHandToCli,
  onOpenCliGuide,
  onToggleVote,
  onSendMessage
}: {
  isOpen: boolean;
  initialTab?: 'preview' | 'code' | 'changes';
  focusPaths?: string[];
  versionLabel?: string;
  artifactVersionId?: number | null;
  state: ProjectChannelState;
  messages: ProjectChannelMessage[];
  liveRunsByMessageId?: Map<number, ProjectChannelLiveRunState>;
  askQueue?: AskQueue;
  activeRunState?: 'idle' | 'running' | 'paused';
  actionBusyId: string;
  onPortalContainerChange?: (el: HTMLDivElement | null) => void;
  onClose: () => void;
  onOpenFullStudio: (intent?: 'history') => void;
  onWatchLumineCode?: () => void;
  onOpenPlay: () => void;
  onAskLumine?: (messageId: number, target?: AskLumineTargetOptions) => void;
  onApproveProposal: (messageId: number) => void;
  onDismissProposal: (messageId: number) => void;
  onFallbackCliTask?: (taskId: number) => void;
  onCancelCliTask?: (taskId: number) => void;
  onTryOptionB: (sourceMessageId: number) => void;
  onHandToCli: (message: ProjectChannelMessage) => void;
  onOpenCliGuide: (agentLabel?: string | null) => void;
  onToggleVote: (messageId: number, voteKind: ProjectChannelVoteKind) => void;
  onSendMessage?: (
    text: string,
    targetMessageId?: number | null
  ) => Promise<void>;
}) {
  const myUserId = useKeyContext((v) => v.myState.userId);
  const loadBuild = useAppContext((v) => v.requestHelpers.loadBuild);
  const loadRuntimeBuild = useAppContext(
    (v) => v.requestHelpers.loadRuntimeBuild
  );
  const listBuildArtifacts = useAppContext(
    (v) => v.requestHelpers.listBuildArtifacts
  );
  const listBuildArtifactVersions = useAppContext(
    (v) => v.requestHelpers.listBuildArtifactVersions
  );
  const loadBuildArtifactVersionFiles = useAppContext(
    (v) => v.requestHelpers.loadBuildArtifactVersionFiles
  );
  const previewPanelRef = useRef<PreviewPanelHandle>(null);
  const [activeTab, setActiveTab] = useState<ArtifactWorkspaceTabId>(initialTab);
  const [loading, setLoading] = useState(false);
  const [snapshot, setSnapshot] = useState<LoadedBuildSnapshot | null>(null);
  const [previousVersionFilesByPath, setPreviousVersionFilesByPath] = useState<
    Record<string, string> | null
  >(null);
  const [selectedFilePath, setSelectedFilePath] = useState<string>('');
  const [draftText, setDraftText] = useState('');
  const [replyTarget, setReplyTarget] = useState<ProjectChannelMessage | null>(
    null
  );
  const [sending, setSending] = useState(false);
  const composerInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    } else {
      setReplyTarget(null);
    }
  }, [initialTab, isOpen]);

  const activeModalBuildId = state?.build?.id || 0;
  const activeModalChannelId = state?.link?.channelId || 0;
  useEffect(() => {
    setReplyTarget(null);
  }, [activeModalBuildId, activeModalChannelId]);

  // Only load the Build workspace/runtime payload (and mount the preview host)
  // once the user explicitly opens the in-place preview — never in scrolling chat rows.
  useEffect(() => {
    if (!isOpen || !state.build.id) return;
    let cancelled = false;
    setLoading(true);
    setPreviousVersionFilesByPath(null);
    const hasWorkspacePermissions = Boolean(
      state.permissions.isFounder || state.permissions.isCollaborator
    );

    async function loadPreviewSnapshot() {
      let workspaceData: any = null;
      if (hasWorkspacePermissions && loadBuild) {
        try {
          workspaceData = await loadBuild(state.build.id, {
            fromWriter: true
          });
        } catch {
          workspaceData = null;
        }
      }
      if (cancelled) return;

      if (workspaceData?.build) {
        const b = workspaceData.build;
        const rawFiles = Array.isArray(workspaceData?.projectFiles)
          ? workspaceData.projectFiles
          : Array.isArray(b.projectFiles)
            ? b.projectFiles
            : null;
        const files: Array<{ path: string; content: string }> = rawFiles
          ? rawFiles.map((f: any) => ({
              path: String(f.path || '/index.html'),
              content: String(f.content || '')
            }))
          : b.code
            ? [{ path: '/index.html', content: String(b.code) }]
            : [];
        const previousFilesByPath: Record<string, string> = {};
        if (b.previousProjectFiles && Array.isArray(b.previousProjectFiles)) {
          for (const pf of b.previousProjectFiles) {
            previousFilesByPath[String(pf.path || '')] = String(
              pf.content || ''
            );
          }
        }
        const previewBuild: PreviewBuild = {
          id: Number(b.id || state.build.id),
          title: String(b.title || state.build.title),
          username: String(b.username || state.build.ownerUsername || ''),
          userId:
            b.userId !== undefined ? Number(b.userId) : state.build.ownerId,
          primaryArtifactId: b.primaryArtifactId
            ? Number(b.primaryArtifactId)
            : null,
          currentArtifactVersionId: b.currentArtifactVersionId
            ? Number(b.currentArtifactVersionId)
            : null,
          publishedArtifactVersionId: b.publishedArtifactVersionId
            ? Number(b.publishedArtifactVersionId)
            : null,
          isPublic: b.isPublic ?? state.build.isPublic,
          canOpenContributionWorkspace: Boolean(
            b.canOpenContributionWorkspace ?? state.permissions.isCollaborator
          ),
          updatedAt: b.updatedAt ? Number(b.updatedAt) : null,
          projectFilesHash: b.projectFilesHash || null
        };
        setSnapshot({
          build: previewBuild,
          code: String(b.code || files[0]?.content || ''),
          projectFiles: files,
          previousFilesByPath,
          hasCodeAccess: true
        });
        return;
      }

      // Non-owner / non-collaborator linked group member (or workspace returned
      // { access: { kind: 'redirect-runtime' } }): fall back to published runtime
      // build so members can play the live preview in-place without workspace source access.
      if (state.build.isPublic && loadRuntimeBuild) {
        try {
          const runtimeData = await loadRuntimeBuild(state.build.id, {
            fromWriter: false
          });
          if (cancelled) return;
          const rb = runtimeData?.build;
          if (rb) {
            const previewBuild: PreviewBuild = {
              id: Number(rb.id || state.build.id),
              title: String(rb.title || state.build.title),
              username: String(rb.username || state.build.ownerUsername || ''),
              userId:
                rb.userId !== undefined
                  ? Number(rb.userId)
                  : state.build.ownerId,
              primaryArtifactId: null,
              currentArtifactVersionId: rb.publishedArtifactVersionId
                ? Number(rb.publishedArtifactVersionId)
                : rb.currentArtifactVersionId
                  ? Number(rb.currentArtifactVersionId)
                  : null,
              publishedArtifactVersionId: rb.publishedArtifactVersionId
                ? Number(rb.publishedArtifactVersionId)
                : null,
              isPublic: rb.isPublic ?? state.build.isPublic,
              updatedAt: rb.updatedAt ? Number(rb.updatedAt) : null,
              projectFilesHash: null
            };
            setSnapshot({
              build: previewBuild,
              code: String(rb.code || ''),
              projectFiles: [],
              previousFilesByPath: {},
              hasCodeAccess: false
            });
            return;
          }
        } catch {
          // fall through to clean fallback
        }
      }

      if (!cancelled) {
        setSnapshot(null);
      }
    }

    void loadPreviewSnapshot().finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [
    artifactVersionId,
    isOpen,
    loadBuild,
    loadRuntimeBuild,
    state.build.id,
    state.build.isPublic,
    state.build.ownerId,
    state.build.ownerUsername,
    state.build.title,
    state.permissions.isCollaborator,
    state.permissions.isFounder
  ]);

  // P1 #5: Lazily load the real previous saved artifact version's files when
  // viewing the Changes tab so diffs reflect real saved version changes.
  useEffect(() => {
    if (
      !isOpen ||
      activeTab !== 'changes' ||
      !snapshot ||
      !snapshot.hasCodeAccess ||
      previousVersionFilesByPath !== null ||
      !loadBuildArtifactVersionFiles ||
      !listBuildArtifactVersions
    ) {
      return;
    }
    let cancelled = false;
    async function loadPreviousVersionDiffBase() {
      try {
        let artifactId = Number(snapshot?.build.primaryArtifactId || 0);
        if (!artifactId && listBuildArtifacts) {
          const artifactsRes = await listBuildArtifacts(snapshot!.build.id);
          artifactId = Number(artifactsRes?.artifacts?.[0]?.id || 0);
        }
        if (!artifactId) {
          if (!cancelled) setPreviousVersionFilesByPath({});
          return;
        }
        const versionsRes = await listBuildArtifactVersions({
          buildId: snapshot!.build.id,
          artifactId,
          limit: 6
        });
        const versions = Array.isArray(versionsRes?.versions)
          ? versionsRes.versions
          : [];
        const currentVerId = Number(
          snapshot!.build.currentArtifactVersionId || 0
        );
        const currentIdx = currentVerId
          ? versions.findIndex((v: any) => Number(v?.id) === currentVerId)
          : 0;
        const prevVersion =
          currentIdx >= 0 ? versions[currentIdx + 1] : versions[1];
        if (!prevVersion?.id) {
          if (!cancelled) setPreviousVersionFilesByPath({});
          return;
        }
        const filesRes = await loadBuildArtifactVersionFiles({
          buildId: snapshot!.build.id,
          artifactId,
          versionId: Number(prevVersion.id)
        });
        if (cancelled) return;
        const map: Record<string, string> = {};
        if (Array.isArray(filesRes?.files)) {
          for (const f of filesRes.files) {
            const p = String(f?.path || '');
            if (p) map[p] = String(f?.content || '');
          }
        }
        setPreviousVersionFilesByPath(map);
      } catch {
        if (!cancelled) setPreviousVersionFilesByPath({});
      }
    }
    void loadPreviousVersionDiffBase();
    return () => {
      cancelled = true;
    };
  }, [
    activeTab,
    isOpen,
    listBuildArtifacts,
    listBuildArtifactVersions,
    loadBuildArtifactVersionFiles,
    previousVersionFilesByPath,
    snapshot
  ]);

  const displayFiles = useMemo(() => {
    if (!snapshot) return [];
    if (snapshot.projectFiles.length > 0) return snapshot.projectFiles;
    if (snapshot.code) {
      return [{ path: '/index.html', content: snapshot.code }];
    }
    return [];
  }, [snapshot]);

  const effectiveFilePath = useMemo(() => {
    if (
      selectedFilePath &&
      displayFiles.some((f) => f.path === selectedFilePath)
    ) {
      return selectedFilePath;
    }
    if (focusPaths.length > 0) {
      const normalized = focusPaths.map((p) =>
        p.startsWith('/') ? p : `/${p}`
      );
      const hit = displayFiles.find((f) =>
        normalized.some((np) => f.path === np || f.path.endsWith(np))
      );
      if (hit) return hit.path;
    }
    return displayFiles[0]?.path || '/index.html';
  }, [displayFiles, focusPaths, selectedFilePath]);

  const activeFile = useMemo(
    () =>
      displayFiles.find((f) => f.path === effectiveFilePath) ||
      displayFiles[0] ||
      null,
    [displayFiles, effectiveFilePath]
  );

  const hasCodeAccess = Boolean(snapshot?.hasCodeAccess);
  const effectiveActiveTab: ArtifactWorkspaceTabId = hasCodeAccess
    ? activeTab
    : 'preview';

  const tabs = useMemo<ArtifactWorkspaceTab[]>(() => {
    const list: ArtifactWorkspaceTab[] = [
      { id: 'preview', label: 'Preview', icon: 'eye' }
    ];
    if (hasCodeAccess) {
      list.push({ id: 'code', label: 'Code', icon: 'code' });
      list.push({ id: 'changes', label: 'Changes', icon: 'code-branch' });
    }
    return list;
  }, [hasCodeAccess]);

  if (!isOpen) return null;

  async function handleComposerSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = draftText.trim();
    if (!trimmed || !onSendMessage || sending) return;
    const activeTargetId = replyTarget?.id || null;
    setSending(true);
    try {
      await onSendMessage(trimmed, activeTargetId);
      setDraftText('');
      setReplyTarget(null);
    } finally {
      setSending(false);
    }
  }

  return (
    <ArtifactWorkspaceShell
      mode="inline-expandable"
      expanded={isOpen}
      onExpandedChange={(open) => {
        if (!open) onClose();
      }}
      onClose={onClose}
      title={state.build.title}
      badge={
        loading || !snapshot
          ? 'Preview'
          : snapshot.hasCodeAccess
            ? 'Current draft'
            : 'Published'
      }
      tabs={tabs}
      activeTabId={effectiveActiveTab}
      onTabChange={(nextTab) => {
        if (!hasCodeAccess && nextTab !== 'preview') {
          setActiveTab('preview');
          return;
        }
        setActiveTab(nextTab);
      }}
      versionNav={
        state.permissions.isFounder || state.permissions.isCeo
          ? { onHistory: () => onOpenFullStudio('history') }
          : undefined
      }
      onReload={() => previewPanelRef.current?.reloadPreview()}
      onPortalContainerChange={onPortalContainerChange}
      enableFullscreen
      mobileChatTrigger={
        <StudioChatTrigger
          name="Team & Lumine"
          line="Open the team chat"
        />
      }
      testId="chat-in-place-preview-shell"
      headerActions={
        <>
          <button type="button" className={playBtnClass} onClick={onOpenPlay}>
            <Icon icon="play" />
            Play
          </button>
          <button
            type="button"
            className={openStudioBtnClass}
            onClick={() => onOpenFullStudio()}
          >
            Open Full Studio &rarr;
          </button>
        </>
      }
      conversationSlot={
        <div className={sideConversationClass}>
          <div className={sideHeaderClass}>
            <span>
              <Icon icon="comments" style={{ marginRight: '0.5rem' }} />
              {state.channel?.channelName || state.build.title}
            </span>
          </div>
          <ProjectMessageList
            channelId={state.link?.channelId || 0}
            testId="preview-project-message-list"
          >
            {messages.map((msg) => (
              <ProjectMessageRow
                key={msg.id}
                surface="studio"
                message={msg}
                project={state.build}
                liveRun={liveRunsByMessageId?.get(msg.id) || msg.liveRun}
                cliDuty={state.permissions.isFounder ? state.cliDuty : null}
                batteryOffers={
                  state.permissions.isFounder ? state.batteryOffers : null
                }
                ownerUserId={state.build.ownerId}
                ownerUsername={state.build.ownerUsername}
                isFounder={state.permissions.isFounder}
                isCeo={state.permissions.isCeo}
                viewerUserId={myUserId}
                askQueue={askQueue}
                activeRunState={activeRunState}
                actionBusyId={actionBusyId}
                onAskLumine={onAskLumine}
                onApproveProposal={onApproveProposal}
                onDismissProposal={onDismissProposal}
                onFallbackCliTask={onFallbackCliTask}
                onCancelCliTask={onCancelCliTask}
                onWatchLumineCode={onWatchLumineCode}
                onTryOptionB={onTryOptionB}
                onHandToCli={onHandToCli}
                onOpenCliGuide={onOpenCliGuide}
                onInspectPreview={() => setActiveTab('preview')}
                onInspectDiff={(_id, paths) => {
                  if (!hasCodeAccess) {
                    setActiveTab('preview');
                    return;
                  }
                  if (paths[0]) {
                    setSelectedFilePath(
                      paths[0].startsWith('/') ? paths[0] : `/${paths[0]}`
                    );
                  }
                  setActiveTab('changes');
                }}
                onToggleVote={onToggleVote}
                onReply={
                  state.permissions.canWrite && onSendMessage
                    ? (targetMsg) => {
                        setReplyTarget(targetMsg);
                        composerInputRef.current?.focus();
                      }
                    : undefined
                }
              />
            ))}
          </ProjectMessageList>
          {state.permissions.canWrite && onSendMessage ? (
            <div className={studioComposerOuterClass}>
              {replyTarget ? (
                <StudioReplyBar
                  replyTarget={replyTarget}
                  isFounder={Boolean(
                    state.permissions.isFounder || state.permissions.isCeo
                  )}
                  cliDuty={state.permissions.isFounder ? state.cliDuty : null}
                  onClear={() => setReplyTarget(null)}
                />
              ) : null}
              <form className={composerWrapClass} onSubmit={handleComposerSubmit}>
                <input
                  ref={composerInputRef}
                  type="text"
                  className={composerInputClass}
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  placeholder={
                    replyTarget ? 'Write a reply...' : 'Message your team...'
                  }
                  disabled={sending}
                />
                <button
                  type="submit"
                  className={sendBtnClass}
                  disabled={sending || !draftText.trim()}
                >
                  <Icon icon="paper-plane" />
                  Send
                </button>
              </form>
            </div>
          ) : null}
        </div>
      }
      stageSlot={
        <div className={stagePaneClass}>
          {loading && !snapshot ? (
            <div className={loadingStateClass}>
              <Icon icon="spinner" spin />
              <span>Loading playable preview&hellip;</span>
            </div>
          ) : (
            <>
              <div
                style={{
                  display: effectiveActiveTab === 'preview' ? 'flex' : 'none',
                  flex: '1 1 0',
                  minHeight: 0,
                  width: '100%'
                }}
              >
                {snapshot ? (
                  <PreviewPanel
                    ref={previewPanelRef}
                    build={snapshot.build}
                    code={snapshot.code}
                    projectFiles={snapshot.projectFiles}
                    isOwner={Boolean(
                      state.permissions.isFounder || state.permissions.isCeo
                    )}
                    runtimeOnly
                    runtimeHostVisible={effectiveActiveTab === 'preview'}
                    preventFrameSuspend
                    onReplaceCode={noopReplaceCode}
                    onApplyRestoredProjectFiles={noopApplyRestoredProjectFiles}
                    onSaveProjectFiles={noopSaveProjectFiles}
                  />
                ) : (
                  <div className={loadingStateClass}>
                    <span>
                      {state.build.isPublic
                        ? 'Preview is unavailable right now.'
                        : 'This project is private — ask the founder to invite you or publish a playable version.'}
                    </span>
                  </div>
                )}
              </div>

              {hasCodeAccess && effectiveActiveTab === 'code' ? (
                <div className={stagePaneClass}>
                  {displayFiles.length > 1 ? (
                    <div className={fileTabStripClass}>
                      {displayFiles.map((f) => (
                        <button
                          key={f.path}
                          type="button"
                          className={fileTabBtnClass}
                          data-active={
                            f.path === effectiveFilePath ? 'true' : 'false'
                          }
                          onClick={() => setSelectedFilePath(f.path)}
                        >
                          {f.path.replace(/^\//, '')}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  <div className={codeBodyWrapClass}>
                    <SourceCodeView
                      code={activeFile?.content || ''}
                      filePath={activeFile?.path || '/index.html'}
                    />
                  </div>
                </div>
              ) : null}

              {hasCodeAccess && effectiveActiveTab === 'changes' ? (
                <div className={stagePaneClass}>
                  {displayFiles.length > 1 ? (
                    <div className={fileTabStripClass}>
                      {displayFiles.map((f) => (
                        <button
                          key={f.path}
                          type="button"
                          className={fileTabBtnClass}
                          data-active={
                            f.path === effectiveFilePath ? 'true' : 'false'
                          }
                          onClick={() => setSelectedFilePath(f.path)}
                        >
                          {f.path.replace(/^\//, '')}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  <div className={codeBodyWrapClass}>
                    <SourceDiffView
                      previousCode={
                        (previousVersionFilesByPath &&
                        activeFile?.path &&
                        previousVersionFilesByPath[activeFile.path] !==
                          undefined
                          ? previousVersionFilesByPath[activeFile.path]
                          : snapshot?.previousFilesByPath[
                              activeFile?.path || ''
                            ]) ?? ''
                      }
                      currentCode={activeFile?.content || ''}
                      filePath={activeFile?.path || '/index.html'}
                      previousLabel="Previous version"
                      currentLabel="Current draft"
                    />
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>
      }
    />
  );
}
