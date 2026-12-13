import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import type { ActiveLabContext, ConceptLabData } from '~/helpers/conceptLab';
import ArtifactConversation from './ArtifactConversation';

interface Props {
  children: React.ReactNode;
  lab: ConceptLabData;
  expanded: boolean;
  onToggle: (open: boolean) => void;
  assistant: 'Zero' | 'Ciel';
  channelId: number;
  topicId: number;
  context: ActiveLabContext;
  onAsk: () => void;
  attached: boolean;
  onRemix: () => void;
  remixing: boolean;
  onRefresh: () => void;
  error: string;
  onRevision: (next: ConceptLabData) => void;
  onBack?: () => void;
  onForward?: () => void;
  loadingVersion: boolean;
}

const widthKey = 'twinkle.artifact.conversationWidth';
function preferredWidth() {
  try {
    return Number(localStorage.getItem(widthKey)) || 360;
  } catch {
    return 360;
  }
}

export default function ConceptLabModal({
  children,
  lab,
  expanded,
  onToggle,
  assistant,
  channelId,
  topicId,
  context,
  onAsk,
  attached,
  onRemix,
  remixing,
  onRefresh,
  error,
  onRevision,
  onBack,
  onForward,
  loadingVersion
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const ownsFullscreen = useRef(false);
  const inlineHeight = useRef(0);
  const [width, setWidth] = useState(preferredWidth);
  const [full, setFull] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [menu, setMenu] = useState(false);
  const [narrow, setNarrow] = useState(() => window.innerWidth < 800);
  const showConversation = expanded && !!channelId && (narrow ? sheet : !full);
  const canGoBack = !!onBack || !!onForward;

  // A native dialog moves to the browser's top layer without moving DOM nodes.
  // Reparenting the iframe (even via a portal) would destroy its JS environment.
  useLayoutEffect(() => {
    const node = dialog.current!;
    const holder = slot.current!;
    if (!expanded) {
      node.setAttribute('open', '');
      setSheet(false);
      setFull(false);
      setMenu(false);
      const observer = new ResizeObserver(() => {
        inlineHeight.current = holder.offsetHeight;
      });
      observer.observe(holder);
      return () => observer.disconnect();
    }
    holder.style.height = inlineHeight.current + 'px';
    node.removeAttribute('open');
    node.querySelector('.bar strong')?.setAttribute('autofocus', '');
    node.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const viewport = window.visualViewport;
    function resize() {
      setNarrow(window.innerWidth < 800);
      node.style.height = (viewport?.height || window.innerHeight) + 'px';
      node.style.top = (viewport?.offsetTop || 0) + 'px';
    }
    resize();
    window.addEventListener('resize', resize);
    viewport?.addEventListener('resize', resize);
    viewport?.addEventListener('scroll', resize);
    return () => {
      viewport?.removeEventListener('resize', resize);
      viewport?.removeEventListener('scroll', resize);
      window.removeEventListener('resize', resize);
      document.body.style.overflow = old;
      if (
        ownsFullscreen.current &&
        document.fullscreenElement === document.documentElement
      )
        void document.exitFullscreen().catch(() => {});
      ownsFullscreen.current = false;
      node.close();
      node.style.height = '';
      node.style.top = '';
      holder.style.height = '';
    };
  }, [expanded]);

  useEffect(() => {
    if (!expanded) return;
    function changed() {
      if (ownsFullscreen.current && !document.fullscreenElement) {
        ownsFullscreen.current = false;
        setFull(false);
      }
    }
    document.addEventListener('fullscreenchange', changed);
    return () => document.removeEventListener('fullscreenchange', changed);
  }, [expanded]);

  return (
    <div ref={slot}>
      <dialog
        ref={dialog}
        aria-label={lab.title}
        aria-modal={expanded || undefined}
        role={expanded ? 'dialog' : 'region'}
        className={shell}
        style={{ '--chat-width': width + 'px' } as React.CSSProperties}
        onCancel={(event) => {
          event.preventDefault();
          if (menu) setMenu(false);
          else if (sheet) setSheet(false);
          else onToggle(false);
        }}
        onClick={(e) => {
          if (expanded) e.stopPropagation();
          if (menu) setMenu(false);
        }}
        onKeyDown={(e) => {
          if (expanded) e.stopPropagation();
        }}
      >
        {expanded && channelId > 0 && (
          <>
            {narrow && sheet && (
              <button
                className="shade"
                aria-label="Dismiss conversation"
                onClick={() => setSheet(false)}
              />
            )}
            <aside hidden={!showConversation}>
              <ArtifactConversation
                assistant={assistant}
                channelId={channelId}
                topicId={topicId}
                context={context}
                onRevision={(next) => {
                  onRevision(next);
                  setSheet(false);
                }}
                onHide={narrow ? () => setSheet(false) : undefined}
                visible={showConversation}
              />
              {!narrow && (
                <div
                  className="grip"
                  role="separator"
                  aria-label="Conversation width"
                  aria-orientation="vertical"
                  tabIndex={0}
                  aria-valuenow={Math.round(
                    Math.min(width, window.innerWidth * 0.5)
                  )}
                  aria-valuemin={288}
                  aria-valuemax={Math.floor(window.innerWidth * 0.5)}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setDragging(true);
                  }}
                  onPointerMove={(e) => {
                    if (e.currentTarget.hasPointerCapture(e.pointerId))
                      resizeTo(e.clientX);
                  }}
                  onLostPointerCapture={() => setDragging(false)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                      e.preventDefault();
                      resizeTo(
                        Math.min(width, window.innerWidth * 0.5) +
                          (e.key === 'ArrowRight' ? 24 : -24)
                      );
                    }
                  }}
                />
              )}
            </aside>
          </>
        )}
        <div className="preview">
          <div className="bar">
            {expanded && canGoBack && (
              <>
                {tool(
                  'Previous version',
                  'chevron-left',
                  onBack,
                  loadingVersion
                )}
                {tool(
                  'Next version',
                  'chevron-right',
                  onForward,
                  loadingVersion
                )}
              </>
            )}
            {expanded && tool('Reload preview', 'redo', onRefresh)}
            <strong tabIndex={-1} title={lab.title}>
              {lab.title}
            </strong>
            {expanded && (
              <div className="more">
                <button
                  type="button"
                  aria-label="More options"
                  aria-expanded={menu}
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenu(!menu);
                  }}
                >
                  <Icon icon="ellipsis-h" />
                </button>
                {menu && <div className="options">{remixButton()}</div>}
              </div>
            )}
            {expanded &&
              tool(
                full ? 'Exit fullscreen' : 'Fullscreen',
                full ? 'compress' : 'expand',
                fullscreen
              )}
            {expanded ? (
              tool('Close workspace', 'times', () => onToggle(false))
            ) : (
              <button
                type="button"
                aria-label="Open workspace"
                onClick={() => onToggle(true)}
              >
                <span>Open</span>
                <Icon icon="expand" />
              </button>
            )}
          </div>
          {error && <div role="alert">{error}</div>}
          <div
            className="stage"
            style={{ pointerEvents: dragging ? 'none' : undefined }}
          >
            {children}
          </div>
          {(!expanded || (!full && (narrow || !channelId))) && (
            <div className="actions">
              <button
                type="button"
                onClick={() => {
                  if (expanded && channelId) setSheet(true);
                  else {
                    if (expanded) onToggle(false);
                    onAsk();
                  }
                }}
              >
                <Icon icon={attached ? 'check' : 'comment'} />
                <span>
                  {attached
                    ? 'Attached'
                    : expanded
                      ? 'Ask ' + assistant + ' about this'
                      : 'Ask about this'}
                </span>
              </button>
              {!expanded && remixButton()}
            </div>
          )}
        </div>
      </dialog>
    </div>
  );

  function tool(
    label: string,
    icon: string,
    action?: () => void,
    disabled = false
  ) {
    return (
      <button
        type="button"
        aria-label={label}
        title={label}
        onClick={action}
        disabled={!action || disabled}
      >
        <Icon icon={icon} />
      </button>
    );
  }
  function remixButton() {
    return (
      <button
        type="button"
        aria-label="Continue in Lumine"
        disabled={remixing}
        onClick={onRemix}
      >
        <Icon icon="code-branch" />
        <span>{remixing ? 'Opening…' : 'Continue in Lumine'}</span>
      </button>
    );
  }
  function resizeTo(px: number) {
    const next = Math.max(288, Math.min(px, window.innerWidth * 0.5));
    setWidth(next);
    try {
      localStorage.setItem(widthKey, String(next));
    } catch {
      /* Storage is optional. */
    }
  }
  function fullscreen() {
    if (full) {
      if (
        ownsFullscreen.current &&
        document.fullscreenElement === document.documentElement
      )
        void document.exitFullscreen().catch(() => {});
      ownsFullscreen.current = false;
      setFull(false);
    } else {
      setFull(true);
      // The desktop Fullscreen API rejects a dialog element. Request the root
      // and keep the workspace in the top layer, with a CSS fallback on phones.
      if (!document.fullscreenElement && document.fullscreenEnabled) {
        ownsFullscreen.current = true;
        void document.documentElement.requestFullscreen().catch(() => {
          ownsFullscreen.current = false;
        });
      }
    }
  }
}

const shell = css`
  &,
  & * {
    box-sizing: border-box;
  }
  position: relative;
  padding: 0;
  margin: 0;
  border: 1px solid #dce2eb;
  border-radius: 16px;
  width: 100%;
  max-width: 680px;
  background: #fff;
  color: #192332;
  font:
    normal 1.4rem/1.45 -apple-system,
    BlinkMacSystemFont,
    'Segoe UI',
    sans-serif;
  text-align: left;
  overflow: hidden;
  &[open] {
    display: flex;
  }
  &[aria-modal='true'] {
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100dvh;
    max-width: none;
    max-height: none;
    border: 0;
    border-radius: 0;
    padding: env(safe-area-inset-top) env(safe-area-inset-right)
      env(safe-area-inset-bottom) env(safe-area-inset-left);
    overscroll-behavior: none;
  }
  &::backdrop {
    background: #f7f9fc;
  }
  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    color: #435367;
    background: transparent;
    border: 0;
    cursor: pointer;
    font: inherit;
    font-weight: 550;
    min-width: 42px;
    min-height: 42px;
    border-radius: 10px;
    padding: 0 10px;
    white-space: nowrap;
    font-size: 1.4rem;
    > span {
      overflow: hidden;
      text-overflow: ellipsis;
    }
    svg {
      flex-shrink: 0;
    }
    &:hover:not(:disabled) {
      background: #edf2f8;
      color: #192332;
    }
    &:disabled {
      opacity: 0.4;
      cursor: default;
    }
    &:focus-visible {
      outline: 2px solid #418ceb;
      outline-offset: -2px;
    }
  }
  .preview {
    display: flex;
    flex-direction: column;
    min-width: 0;
    flex: 1;
  }
  .bar,
  .actions {
    display: flex;
    align-items: center;
    padding: 5px 8px;
    flex: none;
  }
  .bar {
    border-bottom: 1px solid #e4e8ef;
  }
  .bar strong {
    outline: none;
    margin: 0 10px;
    flex: 1;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: 1.5rem;
    letter-spacing: -0.02em;
  }
  .actions {
    border-top: 1px solid #e4e8ef;
    justify-content: space-between;
    flex-wrap: wrap;
  }
  .actions button:first-child {
    color: #225eba;
  }
  .stage {
    flex: 1;
    min-height: 0;
  }
  &:not([aria-modal='true']) .stage {
    flex: auto;
  }
  .more {
    position: relative;
  }
  .options {
    position: absolute;
    top: 100%;
    right: 0;
    background: #fff;
    border: 1px solid #e4e8ef;
    box-shadow: 0 6px 24px #14213b20;
    border-radius: 14px;
    padding: 5px;
    z-index: 1;
  }
  [role='alert'] {
    color: #a72a2a;
    font-size: 1.3rem;
    padding: 8px 14px;
  }
  aside:not([hidden]) {
    display: flex;
    flex-direction: column;
    position: relative;
    background: #f7f9fc;
    border-right: 1px solid #e0e5ee;
    width: min(50%, var(--chat-width));
    min-width: 0;
  }
  .grip {
    position: absolute;
    right: -5px;
    top: 0;
    bottom: 0;
    width: 10px;
    cursor: col-resize;
    touch-action: none;
    z-index: 2;
  }
  .grip:after {
    content: '';
    position: absolute;
    top: calc(50% - 18px);
    left: 3px;
    width: 4px;
    height: 36px;
    border-radius: 4px;
    background: #c7d0df;
  }
  .grip:hover:after,
  .grip:focus-visible:after {
    background: #418ceb;
  }
  @media (max-width: 799px) {
    &[aria-modal='true'] .bar {
      padding: 4px;
    }
    &[aria-modal='true'] .bar strong {
      margin: 0 5px;
      font-size: 1.35rem;
    }
    &[aria-modal='true'] .actions button {
      width: 100%;
      background: #eff5ff;
    }
    .shade {
      position: absolute;
      inset: 0;
      border-radius: 0;
      background: #101c3560 !important;
      z-index: 3;
    }
    aside:not([hidden]) {
      position: absolute;
      inset: auto 0 0;
      width: 100%;
      height: min(78%, 620px);
      padding-bottom: env(safe-area-inset-bottom);
      border-radius: 20px 20px 0 0;
      z-index: 4;
    }
    @media (prefers-reduced-motion: no-preference) {
      aside:not([hidden]) {
        animation: artifact-sheet 0.22s ease-out;
      }
      @keyframes artifact-sheet {
        from {
          transform: translateY(30px);
          opacity: 0.7;
        }
      }
    }
  }
`;
