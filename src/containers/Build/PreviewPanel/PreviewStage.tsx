import React from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import GameProgressBar from '~/components/GameProgressBar';
import { BUILD_APP_IFRAME_ALLOW } from '~/helpers/buildIframePermissions';
import { buildPreviewFrameWindowName } from '~/helpers/buildPreviewOriginHelpers';
import type { BuildRuntimeObservationIssue } from '../types/runtimeObservationTypes';
import type {
  PreviewBootFailure,
  PreviewFrameMeta
} from './types';
import type {
  BuildLiveSafetyHostSession,
  BuildLiveSafetyStopRequest
} from './types/previewHostBridgeTypes';
import {
  getRuntimeIssueLocationText,
  getRuntimePreviewIframeSandbox
} from './helpers/previewHelpers';
import { SITE_NAME } from '~/constants/siteBrand';
import LumineAtWork from './LumineAtWork';
import type { LumineWorkMode } from './LumineAtWork/activity';

export interface LumineSceneProps {
  stage: boolean;
  corner: boolean;
  mode: LumineWorkMode;
  saveSignal: number;
  title: string;
  subtitle: string | null;
  note: string | null;
}

type PreviewFrameKey = 'primary' | 'secondary';

const INSTANCE_IFRAME_ALLOW = /\bfullscreen\b/i.test(BUILD_APP_IFRAME_ALLOW)
  ? BUILD_APP_IFRAME_ALLOW.replace(/\bfullscreen\b[^;]*/gi, "fullscreen 'none'")
  : `${BUILD_APP_IFRAME_ALLOW}; fullscreen 'none'`;

const previewStageClass = css`
  position: relative;
  width: 100%;
  height: 100%;
  background: #fff;
  overflow: hidden;
`;

const previewPreloadSurfaceClass = css`
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.8rem;
  background: #fafbff;
  color: var(--chat-text);
  z-index: 1;
`;

const previewIframeClass = css`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: none;
  background: #fff;
  transition: opacity 0.18s ease;
`;

const previewLoadingOverlayClass = css`
  position: absolute;
  right: 0.9rem;
  bottom: 0.9rem;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.45rem 0.7rem;
  border: 1px solid var(--ui-border);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.92);
  color: var(--chat-text);
  font-size: 1.1rem;
  font-weight: 700;
  z-index: 4;
  backdrop-filter: blur(1px);
`;

const previewRuntimeIssuePanelClass = css`
  position: absolute;
  left: 0.9rem;
  right: 0.9rem;
  bottom: 0.9rem;
  max-width: 44rem;
  max-height: min(48%, 22rem);
  overflow: auto;
  border: 1px solid rgba(248, 113, 113, 0.42);
  border-radius: 10px;
  background: rgba(127, 29, 29, 0.92);
  color: #fee2e2;
  z-index: 5;
  padding: 0.7rem 0.78rem;
  box-shadow: 0 16px 38px rgba(15, 23, 42, 0.28);
  font-size: 1.1rem;
  line-height: 1.42;
  backdrop-filter: blur(2px);
`;

const previewRuntimeIssueHeaderClass = css`
  display: flex;
  align-items: center;
  gap: 0.45rem;
  font-weight: 900;
  margin-bottom: 0.35rem;
`;

const previewRuntimeIssueMetaClass = css`
  margin-top: 0.42rem;
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex-wrap: wrap;
  color: #fecaca;
  font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
  font-size: 1.1rem;
`;

const previewRuntimeIssueOpenButtonClass = css`
  border: 1px solid rgba(254, 226, 226, 0.42);
  border-radius: 999px;
  background: rgba(254, 226, 226, 0.14);
  color: #fff7ed;
  padding: 0.24rem 0.55rem;
  font-size: 1.1rem;
  font-weight: 800;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  &:hover {
    background: rgba(254, 226, 226, 0.22);
  }
`;

const previewRuntimeIssueStackClass = css`
  margin: 0.5rem 0 0;
  white-space: pre-wrap;
  word-break: break-word;
  color: #fecaca;
  font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
  font-size: 1.1rem;
`;

const liveSafetyLabelClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-weight: 800;
`;

const liveSafetyButtonClass = css`
  min-height: 2.2rem;
  border: 1px solid #b91c1c;
  border-radius: 7px;
  background: #b91c1c;
  color: #fff;
  padding: 0.3rem 0.58rem;
  font: inherit;
  font-weight: 800;
  cursor: pointer;

  &:hover:not(:disabled) {
    background: #991b1b;
  }

  &:disabled {
    cursor: wait;
    opacity: 0.68;
  }
`;

const liveSafetyErrorClass = css`
  flex-basis: 100%;
  color: #991b1b;
  font-size: 1.1rem;
  text-align: right;
`;

const liveHostSafetyControlsClass = css`
  position: absolute;
  top: 0.8rem;
  left: 0.8rem;
  z-index: 7;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.5rem;
  max-width: min(28rem, calc(100% - 1.6rem));
`;

const liveHostSafetyControlClass = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.48rem;
  padding: 0.55rem;
  border: 2px solid #b91c1c;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.98);
  color: var(--chat-text);
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.24);
  font-size: 1.1rem;
  backdrop-filter: blur(2px);
`;

const liveHostSafetyDetailClass = css`
  flex-basis: 100%;
  color: #7f1d1d;
  font-size: 1.1rem;
`;

const previewSpinnerClass = css`
  animation: previewSpin 0.9s linear infinite;
  @keyframes previewSpin {
    from {
      transform: rotate(0deg);
    }
    to {
      transform: rotate(360deg);
    }
  }
`;

const emptyPreviewClass = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: var(--chat-text);
  text-align: center;
  padding: 2rem;
  background: #fff;
`;

const emptyPreviewIconStyle: React.CSSProperties = {
  marginBottom: '1rem',
  opacity: 0.6
};

const emptyPreviewTitleStyle: React.CSSProperties = {
  margin: 0,
  fontSize: '1.1rem'
};

const emptyPreviewBodyStyle: React.CSSProperties = {
  margin: '0.5rem 0 0 0',
  fontSize: '1.1rem',
  color: 'var(--chat-text)',
  opacity: 0.6
};

const previewRecoveryBackdropClass = css`
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: #fafbff;
  z-index: 2;
`;

const previewRecoveryCardClass = css`
  box-sizing: border-box;
  width: 100%;
  max-width: 420px;
  padding: 28px 24px;
  border: 1px solid var(--ui-border, #d8e1ee);
  border-radius: 14px;
  background: #fff;
  color: var(--chat-text, #14233d);
  box-shadow: 0 10px 28px rgba(15, 23, 42, 0.08);
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
`;

const previewRecoveryIconWrapClass = css`
  width: 48px;
  height: 48px;
  border-radius: 999px;
  background: rgba(65, 140, 235, 0.12);
  color: #285d9e;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
`;

const previewRecoveryTitleClass = css`
  margin: 0;
  font-size: 18px;
  font-weight: 800;
  line-height: 1.3;
  color: var(--chat-text, #14233d);
`;

const previewRecoverySubtitleClass = css`
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
  color: var(--chat-text, #475569);
  opacity: 0.78;
`;

const previewRecoveryActionsClass = css`
  margin-top: 8px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 100%;
`;

const previewRecoveryPrimaryButtonClass = css`
  min-height: 44px;
  padding: 10px 18px;
  border: 1px solid #285d9e;
  border-radius: 10px;
  background: #285d9e;
  color: #fff;
  font-family: inherit;
  font-size: 15px;
  font-weight: 700;
  line-height: 1.2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease;
  &:hover {
    background: #1f4c84;
    border-color: #1f4c84;
  }
  &:focus-visible {
    outline: 3px solid #f2b73a;
    outline-offset: 2px;
  }
`;

const previewRecoverySecondaryLinkClass = css`
  min-height: 44px;
  padding: 10px 18px;
  border: 1px solid var(--ui-border, #c7d4e6);
  border-radius: 10px;
  background: #fff;
  color: #18385d;
  font-family: inherit;
  font-size: 15px;
  font-weight: 700;
  line-height: 1.2;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease;
  &:hover {
    background: #f4f8ff;
    border-color: #9bb8dd;
  }
  &:focus-visible {
    outline: 3px solid #f2b73a;
    outline-offset: 2px;
  }
`;

function getSafeExternalUrl(rawUrl: string | null | undefined): string | null {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export default function PreviewStage({
  audioMuted,
  isInstance = false,
  accessError,
  onRetryAccess,
  previewBootError = null,
  onRetryPreviewBoot,
  publicAddress = null,
  activePreviewFrame,
  codeWorkspaceAvailable,
  isOwner,
  latestRuntimeObservationIssue,
  latestRuntimeObservationProjectFilePath,
  latestRuntimeObservationStackPreview,
  previewFrameMetaRef,
  previewFrameReady,
  previewFrameSources,
  previewTransitioning,
  primaryIframeRef,
  runtimePreviewFrameNonce,
  runtimePreviewFrameSrc,
  secondaryIframeRef,
  shouldMountRuntimePreviewFrame,
  shouldShowRuntimePreviewStage,
  shouldShowWorkspacePreviewStage,
  variant,
  lumineScene = null,
  onOpenRuntimeIssueProjectFile,
  onPreviewFrameLoad
}: {
  audioMuted: boolean;
  isInstance?: boolean;
  accessError?: string | null;
  onRetryAccess?: () => void;
  previewBootError?: PreviewBootFailure | null;
  onRetryPreviewBoot?: () => void;
  publicAddress?: { kind: 'domain' | 'free'; host: string; url: string } | null;
  activePreviewFrame: PreviewFrameKey;
  codeWorkspaceAvailable: boolean;
  isOwner: boolean;
  latestRuntimeObservationIssue: BuildRuntimeObservationIssue | null;
  latestRuntimeObservationProjectFilePath: string | null;
  latestRuntimeObservationStackPreview: string;
  previewFrameMetaRef: React.MutableRefObject<{
    primary: PreviewFrameMeta;
    secondary: PreviewFrameMeta;
  }>;
  previewFrameReady: Record<PreviewFrameKey, boolean>;
  previewFrameSources: Record<PreviewFrameKey, string | null>;
  previewTransitioning: boolean;
  primaryIframeRef: React.RefObject<HTMLIFrameElement | null>;
  runtimePreviewFrameNonce: string | null;
  runtimePreviewFrameSrc: string | null;
  secondaryIframeRef: React.RefObject<HTMLIFrameElement | null>;
  shouldMountRuntimePreviewFrame: boolean;
  shouldShowRuntimePreviewStage: boolean;
  shouldShowWorkspacePreviewStage: boolean;
  variant: 'runtime' | 'workspace';
  lumineScene?: LumineSceneProps | null;
  onOpenRuntimeIssueProjectFile: (path: string) => void;
  onPreviewFrameLoad: (frame: PreviewFrameKey, src: string) => void;
}) {
  if (accessError) {
    return (
      <div className={previewPreloadSurfaceClass} role="alert">
        <p
          className={css`
            font-size: 1.1rem;
            margin: 0;
            padding: 0 1rem;
            text-align: center;
          `}
        >
          {accessError}
        </p>
        <button
          type="button"
          onClick={onRetryAccess}
          className={css`
            min-height: 44px;
            padding: 0.5rem 1rem;
            border: 1px solid var(--ui-border);
            border-radius: 8px;
            background: #fff;
            color: var(--chat-text);
            font-size: 1.1rem;
            cursor: pointer;
          `}
        >
          Try again
        </button>
      </div>
    );
  }
  if (variant === 'runtime') {
    if (previewBootError) {
      return (
        <div className={previewStageClass}>
          <PreviewBootRecoverySurface
            variant={variant}
            publicAddress={publicAddress}
            onRetry={onRetryPreviewBoot}
          />
        </div>
      );
    }
    if (!shouldShowRuntimePreviewStage) {
      return <EmptyPreviewState body="This build has no code yet" />;
    }
    return (
      <div className={previewStageClass}>
        {(!shouldMountRuntimePreviewFrame || !previewFrameReady.primary) && (
          <PreviewLoadingSurface />
        )}
        {shouldMountRuntimePreviewFrame && runtimePreviewFrameSrc ? (
          <iframe
            key={runtimePreviewFrameNonce || 'primary'}
            ref={primaryIframeRef}
            src={runtimePreviewFrameSrc}
            title="App preview"
            name={buildPreviewFrameWindowName(
              runtimePreviewFrameNonce,
              audioMuted,
              isInstance
            )}
            allow={isInstance ? INSTANCE_IFRAME_ALLOW : BUILD_APP_IFRAME_ALLOW}
            allowFullScreen={!isInstance}
            sandbox={getRuntimePreviewIframeSandbox(runtimePreviewFrameSrc)}
            onLoad={() => onPreviewFrameLoad('primary', runtimePreviewFrameSrc)}
            className={previewIframeClass}
            style={{
              opacity: previewFrameReady.primary ? 1 : 0,
              pointerEvents: previewFrameReady.primary ? 'auto' : 'none'
            }}
          />
        ) : null}
      </div>
    );
  }

  const lumineStage = lumineScene?.stage ? (
    <LumineAtWork
      variant="stage"
      mode={lumineScene.mode}
      saveSignal={lumineScene.saveSignal}
      title={lumineScene.title}
      subtitle={lumineScene.subtitle}
      note={lumineScene.note}
    />
  ) : null;
  if (previewBootError) {
    if (lumineStage) {
      return <div className={previewStageClass}>{lumineStage}</div>;
    }
    return (
      <div className={previewStageClass}>
        <PreviewBootRecoverySurface
          variant={variant}
          publicAddress={publicAddress}
          onRetry={onRetryPreviewBoot}
        />
      </div>
    );
  }
  if (!shouldShowWorkspacePreviewStage) {
    if (lumineStage) {
      return <div className={previewStageClass}>{lumineStage}</div>;
    }
    return (
      <EmptyPreviewState
        body={
          isOwner
            ? 'Use the chat to describe what you want to build'
            : 'This build has no code yet'
        }
      />
    );
  }
  return (
    <div className={previewStageClass}>
      {lumineStage ||
        (!previewFrameReady[activePreviewFrame] && <PreviewLoadingSurface />)}
      {lumineScene?.corner && previewFrameReady[activePreviewFrame] ? (
        <LumineAtWork
          variant="corner"
          mode={lumineScene.mode}
          saveSignal={lumineScene.saveSignal}
          title={lumineScene.title}
        />
      ) : null}
      {previewFrameSources.primary && (
        <iframe
          key={
            previewFrameMetaRef.current.primary.messageNonce ||
            previewFrameSources.primary ||
            'primary'
          }
          ref={primaryIframeRef}
          src={previewFrameSources.primary}
          title="Preview (primary)"
          name={buildPreviewFrameWindowName(
            previewFrameMetaRef.current.primary.messageNonce,
            audioMuted
          )}
          allow={BUILD_APP_IFRAME_ALLOW}
          allowFullScreen
          sandbox={getRuntimePreviewIframeSandbox(previewFrameSources.primary)}
          onLoad={() =>
            onPreviewFrameLoad('primary', previewFrameSources.primary || '')
          }
          className={previewIframeClass}
          style={{
            opacity:
              activePreviewFrame === 'primary' && previewFrameReady.primary
                ? 1
                : 0,
            pointerEvents:
              activePreviewFrame === 'primary' && previewFrameReady.primary
                ? 'auto'
                : 'none'
          }}
        />
      )}
      {previewFrameSources.secondary && (
        <iframe
          key={
            previewFrameMetaRef.current.secondary.messageNonce ||
            previewFrameSources.secondary ||
            'secondary'
          }
          ref={secondaryIframeRef}
          src={previewFrameSources.secondary}
          title="Preview (secondary)"
          name={buildPreviewFrameWindowName(
            previewFrameMetaRef.current.secondary.messageNonce,
            audioMuted
          )}
          allow={BUILD_APP_IFRAME_ALLOW}
          allowFullScreen
          sandbox={getRuntimePreviewIframeSandbox(
            previewFrameSources.secondary
          )}
          onLoad={() =>
            onPreviewFrameLoad('secondary', previewFrameSources.secondary || '')
          }
          className={previewIframeClass}
          style={{
            opacity:
              activePreviewFrame === 'secondary' && previewFrameReady.secondary
                ? 1
                : 0,
            pointerEvents:
              activePreviewFrame === 'secondary' && previewFrameReady.secondary
                ? 'auto'
                : 'none'
          }}
        />
      )}
      {isOwner && latestRuntimeObservationIssue && (
        <RuntimeIssuePanel
          codeWorkspaceAvailable={codeWorkspaceAvailable}
          issue={latestRuntimeObservationIssue}
          projectFilePath={latestRuntimeObservationProjectFilePath}
          stackPreview={latestRuntimeObservationStackPreview}
          onOpenProjectFile={onOpenRuntimeIssueProjectFile}
        />
      )}
      {previewTransitioning && (
        <div className={previewLoadingOverlayClass}>
          <Icon icon="spinner" className={previewSpinnerClass} />
          Updating preview
        </div>
      )}
    </div>
  );
}

export function BuildLiveHostSafetyControls({
  sessions,
  onStop
}: {
  sessions: BuildLiveSafetyHostSession[];
  onStop: (request: BuildLiveSafetyStopRequest) => Promise<void>;
}) {
  if (sessions.length === 0) return null;
  return (
    <div
      className={liveHostSafetyControlsClass}
      data-testid="build-live-host-safety-controls"
    >
      {sessions.map((session) => (
        <BuildLiveHostSafetyControl
          key={session.sessionId}
          session={session}
          onStop={onStop}
        />
      ))}
    </div>
  );
}

function BuildLiveHostSafetyControl({
  session,
  onStop
}: {
  session: BuildLiveSafetyHostSession;
  onStop: (request: BuildLiveSafetyStopRequest) => Promise<void>;
}) {
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState('');
  const statusLabel = !session.statusConfirmed
    ? 'Live status unconfirmed'
    : session.status === 'live'
      ? 'You are live'
      : ['ending', 'cleanup_failed'].includes(session.status)
        ? 'Livestream cleanup pending'
        : 'Livestream starting — camera may be on';
  const detail = !session.statusConfirmed
    ? `${SITE_NAME} has not confirmed that this stream ended. Keep this warning open and retry End.`
    : ['ending', 'cleanup_failed'].includes(session.status)
      ? `${SITE_NAME} is still stopping the provider stream. This warning stays until cleanup is confirmed.`
      : session.hardEndsAt
        ? `${SITE_NAME} will force-stop it by ${new Date(
            session.hardEndsAt * 1000
          ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`
        : `${SITE_NAME} will keep this warning visible until the stream is confirmed ended.`;

  async function stopHostedStream() {
    if (submitting) return;
    setSubmitting(true);
    setError('');
    try {
      await onStop({ sessionId: session.sessionId });
    } catch (stopError: any) {
      setError(
        stopError?.message ||
          `${SITE_NAME} could not confirm the stream ended. Retry now.`
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className={liveHostSafetyControlClass}
      data-build-live-host-session={session.sessionId}
      role="status"
      aria-live="assertive"
      aria-label="Hosted livestream safety"
    >
      <span className={liveSafetyLabelClass}>
        <Icon icon="exclamation-triangle" />
        {statusLabel}
      </span>
      <button
        aria-busy={submitting}
        type="button"
        className={liveSafetyButtonClass}
        disabled={submitting}
        onClick={() => {
          void stopHostedStream();
        }}
      >
        {submitting ? 'Ending…' : 'End stream'}
        {(submitting) && (
          <Icon icon="spinner" pulse style={{ marginLeft: '0.7rem' }} />
        )}
      </button>
      <span className={liveHostSafetyDetailClass}>{detail}</span>
      {error ? (
        <span className={liveSafetyErrorClass} role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}

function PreviewLoadingSurface() {
  return (
    <div className={previewPreloadSurfaceClass}>
      <GameProgressBar />
    </div>
  );
}

function PreviewBootRecoverySurface({
  variant,
  publicAddress,
  onRetry
}: {
  variant: 'runtime' | 'workspace';
  publicAddress?: { kind: 'domain' | 'free'; host: string; url: string } | null;
  onRetry?: () => void;
}) {
  const safePublicUrl = getSafeExternalUrl(publicAddress?.url);
  return (
    <div
      className={previewRecoveryBackdropClass}
      role="alert"
      data-testid="build-preview-boot-recovery"
    >
      <div className={previewRecoveryCardClass}>
        <div className={previewRecoveryIconWrapClass} aria-hidden="true">
          <Icon icon="exclamation-circle" />
        </div>
        <h2 className={previewRecoveryTitleClass}>
          {variant === 'runtime'
            ? 'Couldn’t load this app right now'
            : 'Couldn’t load the preview right now'}
        </h2>
        <p className={previewRecoverySubtitleClass}>
          This can happen if a school or home network blocks embedded app
          previews, or after a brief connection drop.
        </p>
        <div className={previewRecoveryActionsClass}>
          {onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className={previewRecoveryPrimaryButtonClass}
            >
              <Icon icon="redo" />
              <span>Try again</span>
            </button>
          ) : null}
          {safePublicUrl ? (
            <a
              href={safePublicUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={
                publicAddress?.host
                  ? `Open ${publicAddress.host}`
                  : 'Open directly'
              }
              className={previewRecoverySecondaryLinkClass}
            >
              <span>Open directly</span>
              <Icon icon="external-link-alt" />
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function EmptyPreviewState({ body }: { body: string }) {
  return (
    <div className={emptyPreviewClass}>
      <Icon icon="laptop-code" size="3x" style={emptyPreviewIconStyle} />
      <p style={emptyPreviewTitleStyle}>No preview available yet</p>
      <p style={emptyPreviewBodyStyle}>{body}</p>
    </div>
  );
}

function RuntimeIssuePanel({
  codeWorkspaceAvailable,
  issue,
  projectFilePath,
  stackPreview,
  onOpenProjectFile
}: {
  codeWorkspaceAvailable: boolean;
  issue: BuildRuntimeObservationIssue;
  projectFilePath: string | null;
  stackPreview: string;
  onOpenProjectFile: (path: string) => void;
}) {
  return (
    <div
      role="alert"
      aria-live="assertive"
      data-testid="build-preview-runtime-error"
      data-agent-status="preview-error"
      className={previewRuntimeIssuePanelClass}
    >
      <div className={previewRuntimeIssueHeaderClass}>
        <Icon icon="exclamation-triangle" />
        <span>Preview error</span>
      </div>
      <div>{issue.message}</div>
      <div className={previewRuntimeIssueMetaClass}>
        <span>
          {getRuntimeIssueLocationText({
            issue,
            projectFilePath
          })}
        </span>
        {projectFilePath && codeWorkspaceAvailable ? (
          <button
            type="button"
            onClick={() => onOpenProjectFile(projectFilePath)}
            className={previewRuntimeIssueOpenButtonClass}
          >
            <Icon icon="code" />
            <span>Open source</span>
          </button>
        ) : null}
      </div>
      {stackPreview ? (
        <pre className={previewRuntimeIssueStackClass}>{stackPreview}</pre>
      ) : null}
    </div>
  );
}
