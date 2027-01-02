import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from 'react';
import { cx } from '@emotion/css';
import Icon from '~/components/Icon';
import { inlineExpandableShellCls, pageWorkspaceShellCls } from './styles';
import type {
  ArtifactWorkspaceMode,
  ArtifactWorkspaceShellProps,
  ArtifactWorkspaceTab
} from './types';
import useSheetDrag from './useSheetDrag';

export const DEFAULT_CONVERSATION_WIDTH_KEY =
  'twinkle.artifact.conversationWidth';
export const DEFAULT_CONVERSATION_WIDTH = 360;
export const DEFAULT_MIN_CONVERSATION_WIDTH = 288;
export const DEFAULT_MAX_CONVERSATION_FRACTION = 0.5;
export const NARROW_BREAKPOINT_PX = 800;

const ArtifactWorkspacePortalContext = createContext<HTMLDivElement | null>(
  null
);

/**
 * Returns the dialog-local portal container element when rendered inside an
 * ArtifactWorkspaceShell (essential for child confirmations/popovers inside
 * mode="inline-expandable" <dialog>.showModal() top-layer workspaces).
 */
export function useArtifactWorkspacePortalContainer(): HTMLDivElement | null {
  return useContext(ArtifactWorkspacePortalContext);
}

export function clampConversationWidth(
  px: number,
  viewportWidth: number,
  minWidth = DEFAULT_MIN_CONVERSATION_WIDTH,
  maxFraction = DEFAULT_MAX_CONVERSATION_FRACTION
): number {
  const safeViewport = viewportWidth > 0 ? viewportWidth : 1280;
  const maxWidth = Math.max(minWidth, safeViewport * maxFraction);
  return Math.max(minWidth, Math.min(px, maxWidth));
}

export function readStoredConversationWidth(
  storageKey = DEFAULT_CONVERSATION_WIDTH_KEY,
  fallback = DEFAULT_CONVERSATION_WIDTH
): number {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = Number(localStorage.getItem(storageKey));
    return Number.isFinite(raw) && raw > 0 ? raw : fallback;
  } catch {
    return fallback;
  }
}

export function writeStoredConversationWidth(
  storageKey: string,
  width: number
): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(storageKey, String(width));
  } catch {
    /* Storage is optional. */
  }
}

export function shouldRenderWorkspaceTabs(
  tabs: ArtifactWorkspaceTab[] | undefined,
  mode: ArtifactWorkspaceMode,
  expanded: boolean
): boolean {
  if (!Array.isArray(tabs) || tabs.length <= 1) return false;
  return mode === 'page' || expanded;
}

export function resolveConversationVisibility({
  isExpanded,
  hasConversation,
  narrow,
  sheetOpen,
  fullscreen
}: {
  isExpanded: boolean;
  hasConversation: boolean;
  narrow: boolean;
  sheetOpen: boolean;
  fullscreen: boolean;
}): boolean {
  return isExpanded && hasConversation && (narrow ? sheetOpen : !fullscreen);
}

export default function ArtifactWorkspaceShell({
  mode,
  title,
  subtitle,
  badge,
  expanded = false,
  onExpandedChange,
  versionNav,
  onReload,
  reloadLabel = 'Reload preview',
  reloadDisabled = false,
  tabs,
  activeTabId,
  onTabChange,
  enableFullscreen,
  fullscreen: controlledFullscreen,
  onFullscreenChange,
  onFullscreen,
  headerActions,
  overflowActions,
  onClose,
  closeLabel = 'Close workspace',
  error,
  conversationSlot,
  conversationAriaLabel = 'Conversation',
  mobileChatTriggerLabel = 'Open conversation',
  mobileChatTriggerIcon = 'comment',
  mobileChatTrigger,
  mobileSheetOpen: controlledSheetOpen,
  onMobileSheetOpenChange,
  mobileSheetInitialSize = 'half',
  onMobileChatTriggerClick,
  hideMobileChatTrigger = false,
  stageSlot,
  inlineFooterSlot,
  onPortalContainerChange,
  widthStorageKey = DEFAULT_CONVERSATION_WIDTH_KEY,
  defaultConversationWidth = DEFAULT_CONVERSATION_WIDTH,
  minConversationWidth = DEFAULT_MIN_CONVERSATION_WIDTH,
  maxConversationWidthFraction = DEFAULT_MAX_CONVERSATION_FRACTION,
  expandLabel = 'Open',
  className,
  testId
}: ArtifactWorkspaceShellProps) {
  const isPage = mode === 'page';
  const isExpanded = isPage ? true : expanded;

  const dialogRef = useRef<HTMLDialogElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const pageRootRef = useRef<HTMLDivElement>(null);
  const ownsFullscreen = useRef(false);
  const inlineHeight = useRef(0);
  const controlledSheetOpenRef = useRef(controlledSheetOpen);
  const controlledFullscreenRef = useRef(controlledFullscreen);
  const onMobileSheetOpenChangeRef = useRef(onMobileSheetOpenChange);
  const onFullscreenChangeRef = useRef(onFullscreenChange);
  const onPortalContainerChangeRef = useRef(onPortalContainerChange);

  controlledSheetOpenRef.current = controlledSheetOpen;
  controlledFullscreenRef.current = controlledFullscreen;
  onMobileSheetOpenChangeRef.current = onMobileSheetOpenChange;
  onFullscreenChangeRef.current = onFullscreenChange;
  onPortalContainerChangeRef.current = onPortalContainerChange;

  const [width, setWidth] = useState(() =>
    readStoredConversationWidth(widthStorageKey, defaultConversationWidth)
  );
  const [internalFullscreen, setInternalFullscreen] = useState(false);
  const [internalSheetOpen, setInternalSheetOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [narrow, setNarrow] = useState(
    () =>
      typeof window !== 'undefined' && window.innerWidth < NARROW_BREAKPOINT_PX
  );
  const [portalContainer, setPortalContainer] =
    useState<HTMLDivElement | null>(null);

  const isFullscreen =
    controlledFullscreen !== undefined
      ? controlledFullscreen
      : internalFullscreen;
  const isSheetOpen =
    controlledSheetOpen !== undefined ? controlledSheetOpen : internalSheetOpen;

  const setSheetOpen = useCallback((next: boolean) => {
    if (controlledSheetOpenRef.current === undefined) {
      setInternalSheetOpen(next);
    }
    onMobileSheetOpenChangeRef.current?.(next);
  }, []);

  const setFullscreenState = useCallback((next: boolean) => {
    if (controlledFullscreenRef.current === undefined) {
      setInternalFullscreen(next);
    }
    onFullscreenChangeRef.current?.(next);
  }, []);

  const handlePortalRef = useCallback((el: HTMLDivElement | null) => {
    setPortalContainer(el);
    onPortalContainerChangeRef.current?.(el);
  }, []);

  const hasConversation = conversationSlot !== undefined && conversationSlot !== null;
  const showConversation = resolveConversationVisibility({
    isExpanded,
    hasConversation,
    narrow,
    sheetOpen: isSheetOpen,
    fullscreen: isFullscreen
  });
  const closeSheet = () => setSheetOpen(false);
  const opensTall = mobileSheetInitialSize === 'tall';
  const sheet = useSheetDrag({
    open: narrow && showConversation,
    initialSize: mobileSheetInitialSize,
    // A conversation that opens at half has no close button of its own, so a
    // tap on the handle closes it.
    onTap: opensTall ? undefined : closeSheet,
    onClose: closeSheet
  });

  const showTabs = shouldRenderWorkspaceTabs(tabs, mode, isExpanded);
  const showFullscreenButton =
    isExpanded &&
    (enableFullscreen ??
      (mode === 'inline-expandable' ||
        Boolean(onFullscreen || onFullscreenChange)));

  // Mode: 'inline-expandable' — native <dialog>.showModal() promotes the exact
  // same DOM node to the browser's top layer with zero DOM reparenting and zero
  // iframe reload, while tracking window.visualViewport for mobile keyboards.
  useLayoutEffect(() => {
    if (isPage) return;
    const node = dialogRef.current;
    const holder = slotRef.current;
    if (!node || !holder) return;

    if (!isExpanded) {
      node.setAttribute('open', '');
      if (controlledSheetOpenRef.current === undefined) {
        setInternalSheetOpen(false);
      }
      onMobileSheetOpenChangeRef.current?.(false);
      if (controlledFullscreenRef.current === undefined) {
        setInternalFullscreen(false);
      }
      onFullscreenChangeRef.current?.(false);
      setMenuOpen(false);
      if (typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(() => {
        inlineHeight.current = holder.offsetHeight;
      });
      observer.observe(holder);
      return () => observer.disconnect();
    }

    holder.style.height = inlineHeight.current + 'px';
    node.removeAttribute('open');
    node.querySelector('.bar strong')?.setAttribute('autofocus', '');
    if (typeof node.showModal === 'function') {
      node.showModal();
    } else {
      node.setAttribute('open', '');
    }

    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const viewport = window.visualViewport;
    function resize() {
      setNarrow(window.innerWidth < NARROW_BREAKPOINT_PX);
      node!.style.height = (viewport?.height || window.innerHeight) + 'px';
      node!.style.top = (viewport?.offsetTop || 0) + 'px';
    }
    resize();
    window.addEventListener('resize', resize);
    viewport?.addEventListener('resize', resize);
    viewport?.addEventListener('scroll', resize);

    return () => {
      viewport?.removeEventListener('resize', resize);
      viewport?.removeEventListener('scroll', resize);
      window.removeEventListener('resize', resize);
      document.body.style.overflow = oldOverflow;
      if (
        ownsFullscreen.current &&
        document.fullscreenElement === document.documentElement
      ) {
        void document.exitFullscreen().catch(() => {});
      }
      ownsFullscreen.current = false;
      if (typeof node.close === 'function' && node.open) {
        node.close();
      }
      node.style.height = '';
      node.style.top = '';
      holder.style.height = '';
    };
  }, [isPage, isExpanded]);

  useEffect(() => {
    if (narrow) {
      setDragging(false);
    }
  }, [narrow]);

  // Mode: 'page' — exit fullscreen cleanly if the shell unmounts while owning it.
  useEffect(() => {
    if (!isPage || typeof document === 'undefined') return;
    return () => {
      if (
        ownsFullscreen.current &&
        document.fullscreenElement === document.documentElement
      ) {
        void document.exitFullscreen().catch(() => {});
      }
      ownsFullscreen.current = false;
    };
  }, [isPage]);

  // Mode: 'page' — responsive breakpoint & visualViewport tracking when in
  // fullscreen or narrow mobile keyboard open state (no <dialog>.showModal()).
  useEffect(() => {
    if (!isPage || typeof window === 'undefined') return;
    const node = pageRootRef.current;
    const viewport = window.visualViewport;
    function syncViewport() {
      setNarrow(window.innerWidth < NARROW_BREAKPOINT_PX);
      if (!node) return;
      if (isFullscreen) {
        node.style.height = (viewport?.height || window.innerHeight) + 'px';
        node.style.top = (viewport?.offsetTop || 0) + 'px';
      } else {
        node.style.height = '';
        node.style.top = '';
      }
    }
    syncViewport();
    window.addEventListener('resize', syncViewport);
    viewport?.addEventListener('resize', syncViewport);
    viewport?.addEventListener('scroll', syncViewport);
    return () => {
      window.removeEventListener('resize', syncViewport);
      viewport?.removeEventListener('resize', syncViewport);
      viewport?.removeEventListener('scroll', syncViewport);
      if (node) {
        node.style.height = '';
        node.style.top = '';
      }
    };
  }, [isPage, isFullscreen]);

  // Sync browser Fullscreen API exit (e.g. Esc) back to workspace state.
  useEffect(() => {
    if (!isExpanded || typeof document === 'undefined') return;
    function handleFullscreenChange() {
      if (ownsFullscreen.current && !document.fullscreenElement) {
        ownsFullscreen.current = false;
        setFullscreenState(false);
      }
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () =>
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, [isExpanded, setFullscreenState]);

  // Page-mode Escape key handling for mobile sheet / overflow menu.
  useEffect(() => {
    if (!isPage || typeof window === 'undefined') return;
    if (!menuOpen && !isSheetOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      if (menuOpen) setMenuOpen(false);
      else if (isSheetOpen) setSheetOpen(false);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPage, menuOpen, isSheetOpen, setSheetOpen]);

  const handleClose = useCallback(() => {
    if (onClose) {
      onClose();
    } else if (!isPage) {
      onExpandedChange?.(false);
    }
  }, [onClose, isPage, onExpandedChange]);

  const resizeTo = useCallback(
    (px: number) => {
      const viewportWidth =
        typeof window !== 'undefined' ? window.innerWidth : 1280;
      const next = clampConversationWidth(
        px,
        viewportWidth,
        minConversationWidth,
        maxConversationWidthFraction
      );
      setWidth(next);
      writeStoredConversationWidth(widthStorageKey, next);
    },
    [minConversationWidth, maxConversationWidthFraction, widthStorageKey]
  );

  const toggleFullscreen = useCallback(() => {
    if (onFullscreen && controlledFullscreen !== undefined) {
      onFullscreen();
      return;
    }
    if (isFullscreen) {
      if (
        ownsFullscreen.current &&
        typeof document !== 'undefined' &&
        document.fullscreenElement === document.documentElement
      ) {
        void document.exitFullscreen().catch(() => {});
      }
      ownsFullscreen.current = false;
      setFullscreenState(false);
    } else {
      setFullscreenState(true);
      // Desktop Fullscreen API rejects a <dialog> element. Request the root
      // and keep the workspace in the top layer, with a CSS fallback on phones.
      if (
        typeof document !== 'undefined' &&
        !document.fullscreenElement &&
        document.fullscreenEnabled
      ) {
        ownsFullscreen.current = true;
        void document.documentElement.requestFullscreen().catch(() => {
          ownsFullscreen.current = false;
        });
      }
    }
    onFullscreen?.();
  }, [isFullscreen, controlledFullscreen, onFullscreen, setFullscreenState]);

  const renderedConversation =
    typeof conversationSlot === 'function'
      ? conversationSlot({
          narrow,
          visible: showConversation,
          closeSheet,
          sheetSize: sheet.size,
          portalContainer
        })
      : conversationSlot;

  const renderedStage =
    typeof stageSlot === 'function'
      ? stageSlot({
          expanded: isExpanded,
          narrow,
          fullscreen: isFullscreen,
          dragging,
          portalContainer
        })
      : stageSlot;

  const viewportWidth =
    typeof window !== 'undefined' ? window.innerWidth : 1280;
  const maxGripWidth = Math.floor(
    viewportWidth * maxConversationWidthFraction
  );
  const currentGripWidth = Math.round(Math.min(width, maxGripWidth));

  const showVersionStepping = Boolean(
    versionNav && (versionNav.onPrev || versionNav.onNext)
  );
  const showHistoryButton = Boolean(versionNav?.onHistory);
  const showMobileFooterTrigger =
    isExpanded &&
    !isFullscreen &&
    !hideMobileChatTrigger &&
    ((narrow && hasConversation) ||
      (!hasConversation && Boolean(onMobileChatTriggerClick)));

  const workspaceBody = (
    <ArtifactWorkspacePortalContext.Provider value={portalContainer}>
      {isExpanded && hasConversation ? (
        <aside
          ref={sheet.asideRef}
          hidden={!showConversation}
          data-size={narrow ? sheet.size : undefined}
          aria-label={conversationAriaLabel}
        >
          {narrow && (
            <button
              type="button"
              className="aw-sheet-handle"
              aria-label={`${!opensTall ? 'Collapse' : sheet.size === 'tall' ? 'Shrink' : 'Enlarge'} ${conversationAriaLabel.toLowerCase()}`}
              {...sheet.handleProps}
            >
              <span className="aw-sheet-pill" aria-hidden="true" />
            </button>
          )}
          <div className="aw-aside-body">{renderedConversation}</div>
          {!narrow && (
            <div
              className="grip"
              role="separator"
              aria-label="Conversation width"
              aria-orientation="vertical"
              tabIndex={0}
              aria-valuenow={currentGripWidth}
              aria-valuemin={minConversationWidth}
              aria-valuemax={maxGripWidth}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setDragging(true);
              }}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  resizeTo(e.clientX);
                }
              }}
              onLostPointerCapture={() => setDragging(false)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                  e.preventDefault();
                  resizeTo(
                    currentGripWidth + (e.key === 'ArrowRight' ? 24 : -24)
                  );
                }
              }}
            />
          )}
        </aside>
      ) : null}

      <div className="preview">
        <div className="bar">
          {isExpanded && showVersionStepping && (
            <>
              <button
                type="button"
                className="aw-tool-btn"
                aria-label={versionNav?.prevLabel || 'Previous version'}
                title={versionNav?.prevLabel || 'Previous version'}
                onClick={versionNav?.onPrev}
                disabled={!versionNav?.onPrev || versionNav?.prevDisabled}
              >
                <Icon icon="chevron-left" />
              </button>
              <button
                type="button"
                className="aw-tool-btn"
                aria-label={versionNav?.nextLabel || 'Next version'}
                title={versionNav?.nextLabel || 'Next version'}
                onClick={versionNav?.onNext}
                disabled={!versionNav?.onNext || versionNav?.nextDisabled}
              >
                <Icon icon="chevron-right" />
              </button>
            </>
          )}

          {isExpanded && showHistoryButton && (
            <button
              type="button"
              className="aw-tool-btn aw-history-btn"
              aria-label={versionNav?.historyLabel || 'Version history'}
              title={versionNav?.historyLabel || 'Version history'}
              onClick={versionNav?.onHistory}
              disabled={versionNav?.historyDisabled}
            >
              <Icon icon="clock-rotate-left" />
              <span>History</span>
            </button>
          )}

          {isExpanded && versionNav?.versionLabel && (
            <span className="aw-version-pill">{versionNav.versionLabel}</span>
          )}

          {isExpanded && onReload && (
            <button
              type="button"
              className="aw-tool-btn"
              aria-label={reloadLabel}
              title={reloadLabel}
              onClick={onReload}
              disabled={reloadDisabled}
            >
              <Icon icon="redo" />
            </button>
          )}

          <div className="bar-title-group">
            <strong tabIndex={-1} title={title}>
              {title}
            </strong>
            {badge ? <span className="bar-badge">{badge}</span> : null}
            {subtitle ? <span className="bar-subtitle">{subtitle}</span> : null}
          </div>

          {showTabs && tabs && (
            <div className="aw-tabs" role="tablist" aria-label="Workspace views">
              {tabs.map((tab) => {
                const selected = tab.id === activeTabId;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    className="aw-tab-btn"
                    aria-selected={selected}
                    disabled={tab.disabled}
                    onClick={() => onTabChange?.(tab.id)}
                  >
                    {tab.icon ? <Icon icon={tab.icon} /> : null}
                    <span>{tab.label}</span>
                    {tab.badge !== undefined && tab.badge !== null ? (
                      <span className="aw-tab-badge">{tab.badge}</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}

          {isExpanded && headerActions ? (
            <div className="aw-header-actions">{headerActions}</div>
          ) : null}

          {isExpanded && overflowActions ? (
            <div className="more">
              <button
                type="button"
                className="aw-tool-btn"
                aria-label="More options"
                aria-expanded={menuOpen}
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen((prev) => !prev);
                }}
              >
                <Icon icon="ellipsis-h" />
              </button>
              {menuOpen && (
                <div
                  className="options aw-options"
                  onClick={() => setMenuOpen(false)}
                >
                  {overflowActions}
                </div>
              )}
            </div>
          ) : null}

          {showFullscreenButton && (
            <button
              type="button"
              className="aw-tool-btn"
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              onClick={toggleFullscreen}
            >
              <Icon icon={isFullscreen ? 'compress' : 'expand'} />
            </button>
          )}

          {!isPage && !isExpanded ? (
            <button
              type="button"
              className="aw-expand-btn"
              aria-label="Open workspace"
              onClick={() => onExpandedChange?.(true)}
            >
              <span>{expandLabel}</span>
              <Icon icon="expand" />
            </button>
          ) : null}

          {((!isPage && isExpanded) || (isPage && Boolean(onClose))) && (
            <button
              type="button"
              className="aw-tool-btn aw-close-btn"
              aria-label={closeLabel}
              title={closeLabel}
              onClick={handleClose}
            >
              <Icon icon="times" />
            </button>
          )}
        </div>

        {error ? (
          <div className="aw-error" role="alert">
            {error}
          </div>
        ) : null}

        <div
          className="stage"
          style={{ pointerEvents: dragging ? 'none' : undefined }}
        >
          {renderedStage}
          {isExpanded && hasConversation && narrow && isSheetOpen && (
            <button
              type="button"
              className="shade"
              aria-label={`Dismiss ${conversationAriaLabel.toLowerCase()}`}
              onClick={() => setSheetOpen(false)}
            />
          )}
        </div>

        {!isPage && !isExpanded && inlineFooterSlot ? (
          <div className="actions aw-actions">{inlineFooterSlot}</div>
        ) : null}

        {showMobileFooterTrigger ? (
          <div className="actions aw-actions">
            <button
              type="button"
              className="aw-mobile-trigger"
              onClick={() => {
                if (hasConversation) {
                  setSheetOpen(true);
                } else {
                  onMobileChatTriggerClick?.();
                }
              }}
            >
              {mobileChatTrigger || (
                <>
                  <Icon icon={mobileChatTriggerIcon} />
                  <span>{mobileChatTriggerLabel}</span>
                </>
              )}
            </button>
          </div>
        ) : null}
      </div>

      <div
        ref={handlePortalRef}
        className="aw-portal-root"
        data-artifact-workspace-portal="true"
      />
    </ArtifactWorkspacePortalContext.Provider>
  );

  if (isPage) {
    return (
      <div
        ref={pageRootRef}
        role="region"
        aria-label={title}
        data-workspace-mode="page"
        data-fullscreen={isFullscreen ? 'true' : undefined}
        data-testid={testId}
        className={cx(pageWorkspaceShellCls, className)}
        style={{ '--chat-width': width + 'px' } as React.CSSProperties}
        onClick={() => {
          if (menuOpen) setMenuOpen(false);
        }}
      >
        {workspaceBody}
      </div>
    );
  }

  return (
    <div ref={slotRef}>
      <dialog
        ref={dialogRef}
        aria-label={title}
        aria-modal={isExpanded || undefined}
        role={isExpanded ? 'dialog' : 'region'}
        data-workspace-mode="inline-expandable"
        data-testid={testId}
        className={cx(inlineExpandableShellCls, className)}
        style={{ '--chat-width': width + 'px' } as React.CSSProperties}
        onCancel={(event) => {
          event.preventDefault();
          if (portalContainer && portalContainer.childElementCount > 0) {
            return;
          }
          if (menuOpen) setMenuOpen(false);
          else if (isSheetOpen) setSheetOpen(false);
          else handleClose();
        }}
        onClick={(e) => {
          if (isExpanded) e.stopPropagation();
          if (menuOpen) setMenuOpen(false);
        }}
        onKeyDown={(e) => {
          if (isExpanded) e.stopPropagation();
        }}
      >
        {workspaceBody}
      </dialog>
    </div>
  );
}
