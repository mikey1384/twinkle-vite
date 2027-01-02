import type React from 'react';

export type ArtifactWorkspaceMode = 'inline-expandable' | 'page';

export type ArtifactWorkspaceTabId =
  | 'preview'
  | 'code'
  | 'changes'
  | 'manual'
  | (string & {});

export interface ArtifactWorkspaceTab {
  id: ArtifactWorkspaceTabId;
  label: string;
  icon?: string;
  badge?: string | number;
  disabled?: boolean;
}

export interface ArtifactWorkspaceVersionNav {
  onPrev?: () => void;
  onNext?: () => void;
  prevDisabled?: boolean;
  nextDisabled?: boolean;
  prevLabel?: string;
  nextLabel?: string;
  onHistory?: () => void;
  historyLabel?: string;
  historyDisabled?: boolean;
  versionLabel?: string;
}

export type ArtifactWorkspaceSheetSize = 'half' | 'tall';

export interface ArtifactWorkspaceConversationContext {
  narrow: boolean;
  visible: boolean;
  closeSheet: () => void;
  /** How much of the workspace the phone sheet covers. */
  sheetSize: ArtifactWorkspaceSheetSize;
  portalContainer: HTMLDivElement | null;
}

export interface ArtifactWorkspaceStageContext {
  expanded: boolean;
  narrow: boolean;
  fullscreen: boolean;
  dragging: boolean;
  portalContainer: HTMLDivElement | null;
}

export interface ArtifactWorkspaceShellProps {
  /**
   * Presentation mode:
   * - 'inline-expandable': inline <dialog open> card promoted via dialog.showModal()
   *   to full-viewport top-layer split workspace with zero DOM reparenting / zero
   *   iframe reload, exposing a dialog-local portalContainer.
   * - 'page': full-viewport split workspace WITHOUT <dialog>.showModal(), so
   *   document.body portals (Publish, Rewards, VersionHistory, Secrets, etc.)
   *   continue working untouched.
   */
  mode: ArtifactWorkspaceMode;
  title: string;
  subtitle?: React.ReactNode;
  badge?: React.ReactNode;

  /** Required for mode="inline-expandable"; always expanded in mode="page". */
  expanded?: boolean;
  onExpandedChange?: (open: boolean) => void;

  /** Optional version navigation (Prev/Next chevrons and/or History button). */
  versionNav?: ArtifactWorkspaceVersionNav;

  /** Optional reload trigger in the toolbar. */
  onReload?: () => void;
  reloadLabel?: string;
  reloadDisabled?: boolean;

  /**
   * Progressive stage tabs (e.g. Preview | Code | Changes | Manual).
   * Rendered cleanly ONLY when more than one tab is provided.
   */
  tabs?: ArtifactWorkspaceTab[];
  activeTabId?: ArtifactWorkspaceTabId;
  onTabChange?: (tabId: ArtifactWorkspaceTabId) => void;

  /** Fullscreen support (controlled or uncontrolled with root Fullscreen API + CSS fallback). */
  enableFullscreen?: boolean;
  fullscreen?: boolean;
  onFullscreenChange?: (full: boolean) => void;
  onFullscreen?: () => void;

  /** Right toolbar actions slot (e.g. Continue in Lumine, Play, Publish, Open Full Studio). */
  headerActions?: React.ReactNode;
  /** Optional overflow actions rendered inside the toolbar ellipsis menu when expanded. */
  overflowActions?: React.ReactNode;

  /** Close callback (shown in expanded inline-expandable mode, or in page mode if provided). */
  onClose?: () => void;
  closeLabel?: string;

  /** Optional alert/error banner displayed above the stage. */
  error?: React.ReactNode;

  /**
   * Left conversation rail on desktop / slide-up bottom sheet on < 800px mobile.
   * Accepts either a ReactNode or a render prop receiving layout/sheet helpers.
   */
  conversationSlot?:
    | React.ReactNode
    | ((ctx: ArtifactWorkspaceConversationContext) => React.ReactNode);
  conversationAriaLabel?: string;

  /** Mobile (< 800px) slide-up bottom sheet controls. */
  mobileChatTriggerLabel?: string;
  mobileChatTriggerIcon?: string;
  /** Drawn inside the trigger in place of its icon and label. */
  mobileChatTrigger?: React.ReactNode;
  mobileSheetOpen?: boolean;
  onMobileSheetOpenChange?: (open: boolean) => void;
  /** The size it opens at. Dragging the handle moves between sizes. */
  mobileSheetInitialSize?: ArtifactWorkspaceSheetSize;
  onMobileChatTriggerClick?: () => void;
  hideMobileChatTrigger?: boolean;

  /**
   * Main stage content (Preview / active tab body).
   * Accepts either a ReactNode or a render prop receiving live shell context.
   */
  stageSlot:
    | React.ReactNode
    | ((ctx: ArtifactWorkspaceStageContext) => React.ReactNode);

  /** Optional inline card footer actions in collapsed inline-expandable mode. */
  inlineFooterSlot?: React.ReactNode;

  /** Notified whenever the dialog-local portal container mounts or unmounts. */
  onPortalContainerChange?: (el: HTMLDivElement | null) => void;

  /** Persisted left-rail width settings. */
  widthStorageKey?: string;
  defaultConversationWidth?: number;
  minConversationWidth?: number;
  maxConversationWidthFraction?: number;

  /** Collapsed inline Expand button label (default: 'Open'). */
  expandLabel?: string;
  className?: string;
  testId?: string;
}
