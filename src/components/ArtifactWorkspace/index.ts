export {
  default as ArtifactWorkspaceShell,
  default,
  useArtifactWorkspacePortalContainer,
  clampConversationWidth,
  readStoredConversationWidth,
  writeStoredConversationWidth,
  shouldRenderWorkspaceTabs,
  resolveConversationVisibility,
  DEFAULT_CONVERSATION_WIDTH_KEY,
  DEFAULT_CONVERSATION_WIDTH,
  DEFAULT_MIN_CONVERSATION_WIDTH,
  DEFAULT_MAX_CONVERSATION_FRACTION,
  NARROW_BREAKPOINT_PX
} from './ArtifactWorkspaceShell';
export {
  ARTIFACT_WORKSPACE_TOKENS,
  inlineExpandableShellCls,
  pageWorkspaceShellCls
} from './styles';
export type {
  ArtifactWorkspaceMode,
  ArtifactWorkspaceTabId,
  ArtifactWorkspaceTab,
  ArtifactWorkspaceVersionNav,
  ArtifactWorkspaceConversationContext,
  ArtifactWorkspaceStageContext,
  ArtifactWorkspaceShellProps
} from './types';
export {
  LiveCodeEditor,
  SourceCodeView,
  SourceDiffView,
  VSCODE,
  resolvePrismLanguage,
  tokenizeLines,
  sliceTokens,
  splitLines,
  diffLines,
  foldRows,
  diffStats,
  computeSourceDiff,
  formatUnifiedDiff,
  freshLineNumbers,
  languageForPath,
  type LiveCodeEditorProps,
  type LiveCodeFile,
  type SourceCodeViewProps,
  type SourceDiffViewProps,
  type LiveToken,
  type LiveRowKind,
  type LiveRow,
  type LiveFold,
  type LiveDisplayItem,
  type DiffStats,
  type SourceDiffOptions,
  type SourceDiffResult,
  type LanguageDescriptor
} from './LiveCodeDiffView';
