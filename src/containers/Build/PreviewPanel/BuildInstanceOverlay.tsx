import React from 'react';
import { createPortal } from 'react-dom';
import { css, keyframes } from '@emotion/css';
import Icon from '~/components/Icon';
import { Z_INDEX } from '~/constants/zIndex';
import { sanitizeInstanceTitle } from './helpers/buildInstanceBridge';
import { mobileMaxWidth } from '~/constants/css';

const overlayFadeIn = keyframes`
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
`;

const loadingBarSlide = keyframes`
  0% {
    transform: translateX(-100%);
  }
  100% {
    transform: translateX(260%);
  }
`;

const overlayRootClass = css`
  position: fixed;
  inset: 0;
  z-index: ${Z_INDEX.fullscreenActivity};
  background: #0f172a;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  animation: ${overlayFadeIn} 0.22s cubic-bezier(0.22, 1, 0.36, 1);

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const stageContainerClass = css`
  position: relative;
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: #0f172a;
`;

const topBarClass = css`
  flex: 0 0 auto;
  z-index: 4;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: calc(env(safe-area-inset-top, 0px) + 7px)
    calc(env(safe-area-inset-right, 0px) + 12px) 7px
    calc(env(safe-area-inset-left, 0px) + 12px);
  background: #0f172a;
  border-bottom: 1px solid rgba(148, 163, 184, 0.2);
  min-width: 0;
`;

const returnPillButtonClass = css`
  flex: 0 1 auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 36px;
  max-width: min(320px, 100%);
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 184, 0.32);
  background: #162033;
  color: #ffffff;
  font-family:
    system-ui,
    -apple-system,
    'Segoe UI',
    Roboto,
    sans-serif;
  font-size: 13.5px;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.01em;
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease,
    transform 0.12s ease;

  &:hover {
    background: #1e293b;
    border-color: #418ceb;
  }

  &:active {
    transform: scale(0.97);
  }

  &:focus-visible {
    outline: 2px solid #418ceb;
    outline-offset: 2px;
  }

  @media (pointer: coarse) {
    min-height: 44px;
    padding: 0 15px;
  }

  @media (max-width: ${mobileMaxWidth}) {
    max-width: 100%;
    font-size: 13px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
    &:active {
      transform: none;
    }
  }
`;

const topBarInstanceLabelClass = css`
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family:
    system-ui,
    -apple-system,
    'Segoe UI',
    Roboto,
    sans-serif;
  font-size: 13px;
  font-weight: 600;
  color: #94a3b8;
  padding-right: 4px;

  @media (max-width: 520px) {
    display: none;
  }
`;

const returnPillIconClass = css`
  flex: 0 0 auto;
  color: #93c5fd;
  font-size: 13px;
`;

const returnPillLabelClass = css`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const loadingCurtainClass = css`
  position: absolute;
  inset: 0;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px calc(env(safe-area-inset-right, 0px) + 16px)
    calc(env(safe-area-inset-bottom, 0px) + 24px)
    calc(env(safe-area-inset-left, 0px) + 16px);
  background: #0f172a;
  transition:
    opacity 0.22s ease,
    visibility 0s linear 0.22s;

  &[data-visible='true'] {
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
    transition: opacity 0.18s ease;
  }

  &[data-visible='false'] {
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const loadingCardClass = css`
  width: 100%;
  max-width: 380px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 14px;
  padding: 28px 26px 26px;
  border-radius: 16px;
  border: 1px solid rgba(148, 163, 184, 0.24);
  background: #162033;
  color: #f8fafc;
  box-shadow: 0 18px 44px rgba(0, 0, 0, 0.36);
  font-family:
    system-ui,
    -apple-system,
    'Segoe UI',
    Roboto,
    sans-serif;

  @media (max-width: ${mobileMaxWidth}) {
    padding: 24px 20px 22px;
    border-radius: 14px;
  }
`;

const loadingEmblemClass = css`
  width: 48px;
  height: 48px;
  border-radius: 14px;
  border: 1px solid rgba(65, 140, 235, 0.45);
  background: #1e293b;
  color: #60a5fa;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
`;

const loadingEyebrowClass = css`
  margin: 0;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #93c5fd;
`;

const loadingTitleClass = css`
  margin: 0;
  max-width: 100%;
  font-size: 20px;
  font-weight: 800;
  line-height: 1.25;
  letter-spacing: -0.02em;
  color: #ffffff;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  word-break: break-word;

  @media (max-width: ${mobileMaxWidth}) {
    font-size: 18px;
  }
`;

const loadingTrackClass = css`
  width: 100%;
  max-width: 240px;
  height: 5px;
  border-radius: 999px;
  background: #1e293b;
  overflow: hidden;
  position: relative;
`;

const loadingBarClass = css`
  position: absolute;
  top: 0;
  left: 0;
  width: 42%;
  height: 100%;
  border-radius: 999px;
  background: #418ceb;
  animation: ${loadingBarSlide} 1.25s cubic-bezier(0.4, 0, 0.2, 1) infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
    width: 60%;
    left: 20%;
  }
`;

const loadingSublineClass = css`
  margin: 0;
  max-width: 100%;
  font-size: 13px;
  font-weight: 500;
  line-height: 1.4;
  color: #94a3b8;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export interface BuildInstanceOverlayProps {
  parentTitle: string;
  targetTitle: string;
  loading: boolean;
  onReturn: () => void;
  children?: React.ReactNode;
}

export default function BuildInstanceOverlay({
  parentTitle,
  targetTitle,
  loading,
  onReturn,
  children
}: BuildInstanceOverlayProps) {
  const overlayRef = React.useRef<HTMLDivElement | null>(null);
  // Focus the dialog container (not the Return <button>) on mount so pressing
  // Space/Enter in a newly entered game never accidentally exits the instance.
  React.useEffect(() => {
    try {
      overlayRef.current?.focus({ preventScroll: true });
    } catch {
      overlayRef.current?.focus();
    }
  }, []);
  // Once the child iframe finishes loading, move keyboard focus into it.
  React.useEffect(() => {
    if (loading) return;
    const childIframe = overlayRef.current?.querySelector('iframe');
    if (!childIframe) return;
    try {
      childIframe.focus({ preventScroll: true });
    } catch {
      childIframe.focus();
    }
  }, [loading]);
  const cleanParentTitle = sanitizeInstanceTitle(parentTitle);
  const cleanTargetTitle = sanitizeInstanceTitle(targetTitle) || 'App';
  const returnLabel = cleanParentTitle
    ? `Return to ${cleanParentTitle}`
    : 'Return';
  const savedSubline = cleanParentTitle
    ? `Your place in ${cleanParentTitle} is paused & saved`
    : 'Your place is paused & saved';

  const overlayContent = (
    <div
      ref={overlayRef}
      tabIndex={-1}
      className={overlayRootClass}
      style={{ outline: 'none' }}
      role="dialog"
      aria-modal="true"
      aria-label={cleanTargetTitle}
      data-testid="build-instance-overlay"
      data-loading={loading ? 'true' : 'false'}
    >
      <div className={topBarClass}>
        <button
          type="button"
          className={returnPillButtonClass}
          onClick={onReturn}
          aria-label={returnLabel}
          title={returnLabel}
          data-testid="build-instance-return-pill"
        >
          <Icon icon="arrow-left" className={returnPillIconClass} />
          <span className={returnPillLabelClass}>{returnLabel}</span>
        </button>
        {!loading ? (
          <span className={topBarInstanceLabelClass} title={cleanTargetTitle}>
            {cleanTargetTitle}
          </span>
        ) : null}
      </div>
      <div className={stageContainerClass}>
        {children}
        <div
          className={loadingCurtainClass}
          data-visible={loading ? 'true' : 'false'}
          data-testid="build-instance-loading-curtain"
          aria-hidden={!loading}
        >
          <div className={loadingCardClass} role="status" aria-live="polite">
            <div className={loadingEmblemClass} aria-hidden="true">
              <Icon icon="compass" />
            </div>
            <p className={loadingEyebrowClass}>Entering</p>
            <h2 className={loadingTitleClass}>{cleanTargetTitle}</h2>
            <div className={loadingTrackClass} aria-hidden="true">
              <div className={loadingBarClass} />
            </div>
            <p className={loadingSublineClass}>{savedSubline}</p>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined' || !document.body) {
    return overlayContent;
  }
  return createPortal(overlayContent, document.body);
}
