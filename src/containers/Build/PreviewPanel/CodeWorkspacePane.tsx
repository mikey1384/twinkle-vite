import React, { useMemo, useState } from 'react';
import { css } from '@emotion/css';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import LiveCodeEditor from './LiveCode';
import Icon from '~/components/Icon';
import { mobileMaxWidth } from '~/constants/css';
import { getFileNameFromPath, isIndexHtmlPath } from './helpers/projectFiles';
import {
  countProjectFileEffectiveLines,
  formatProjectFileEffectiveLineCount,
  resolveProjectFileEffectiveLineLimit
} from './helpers/projectFileEffectiveLines';
import {
  buildProjectFileLineDiagnostics,
  searchProjectFileLines,
  truncateSearchLine,
  type ProjectFileLineDiagnostic
} from './helpers/codeWorkspaceSearch';
import type {
  EditableProjectFile,
  PreviewRuntimeUploadAsset,
  ProjectExplorerEntry
} from './types';

const BROWSER_PREVIEWABLE_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  'image/bmp',
  'image/avif'
]);

const BROWSER_PREVIEWABLE_IMAGE_EXTENSIONS = new Set([
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'svg',
  'bmp',
  'avif'
]);

function canPreviewRuntimeAssetImage(asset: PreviewRuntimeUploadAsset) {
  if (asset.fileType !== 'image') return false;
  if (asset.thumbUrl) return true;
  const normalizedMimeType = String(asset.mimeType || '').toLowerCase();
  if (BROWSER_PREVIEWABLE_IMAGE_MIME_TYPES.has(normalizedMimeType)) {
    return true;
  }
  const fileName = String(asset.originalFileName || asset.fileName || '');
  const extension = fileName.split('.').pop()?.toLowerCase() || '';
  return BROWSER_PREVIEWABLE_IMAGE_EXTENSIONS.has(extension);
}

interface CodeWorkspacePaneProps {
  displayedProjectFiles: EditableProjectFile[];
  projectExplorerEntries: ProjectExplorerEntry[];
  selectedFolderPath: string | null;
  folderMoveTargetPath: string;
  newFilePath: string;
  activeFilePath: string;
  activeFile: EditableProjectFile | null;
  renamePathInput: string;
  isOwner: boolean;
  isShowingStreamingCode: boolean;
  hasUnsavedProjectFileChanges: boolean;
  savingProjectFiles: boolean;
  downloadingProjectArchive: boolean;
  projectFilesLocked: boolean;
  projectFileError: string;
  projectFileSaveError: string;
  maxProjectFileLines: number;
  currentBuildRuntimeAssets: PreviewRuntimeUploadAsset[];
  streamingAutoFollowEnabled: boolean;
  persistedFileContentByPath: Map<string, string>;
  onNewFilePathChange: (value: string) => void;
  onAddProjectFile: () => void;
  onOpenProjectFileUploadPicker: () => void;
  onOpenProjectFolderImportPicker: () => void;
  onOpenProjectAssetUploadPicker: () => void;
  onOpenRuntimeUploadsManager: () => void;
  onFolderMoveTargetPathChange: (value: string) => void;
  onMoveSelectedFolder: () => void;
  onSelectFolder: (path: string) => void;
  onToggleFolderCollapsed: (path: string) => void;
  onSelectFile: (path: string) => void;
  onDeleteProjectFile: (path: string) => void | Promise<void>;
  onRenamePathInputChange: (value: string) => void;
  onRenameOrMoveActiveFile: () => void;
  onSaveEditableProjectFiles: () => void;
  onDownloadProjectArchive: () => void;
  onDismissProjectFileError: () => void;
  onActiveFileContentChange: (value: string) => void;
}

export default function CodeWorkspacePane({
  displayedProjectFiles,
  projectExplorerEntries,
  selectedFolderPath,
  folderMoveTargetPath,
  newFilePath,
  activeFilePath,
  activeFile,
  renamePathInput,
  isOwner,
  isShowingStreamingCode,
  hasUnsavedProjectFileChanges,
  savingProjectFiles,
  downloadingProjectArchive,
  projectFilesLocked,
  projectFileError,
  projectFileSaveError,
  maxProjectFileLines,
  currentBuildRuntimeAssets,
  streamingAutoFollowEnabled,
  persistedFileContentByPath,
  onNewFilePathChange,
  onAddProjectFile,
  onOpenProjectFileUploadPicker,
  onOpenProjectFolderImportPicker,
  onOpenProjectAssetUploadPicker,
  onOpenRuntimeUploadsManager,
  onFolderMoveTargetPathChange,
  onMoveSelectedFolder,
  onSelectFolder,
  onToggleFolderCollapsed,
  onSelectFile,
  onDeleteProjectFile,
  onRenamePathInputChange,
  onRenameOrMoveActiveFile,
  onSaveEditableProjectFiles,
  onDownloadProjectArchive,
  onDismissProjectFileError,
  onActiveFileContentChange
}: CodeWorkspacePaneProps) {
  const [projectFileSearchQuery, setProjectFileSearchQuery] = useState('');
  const resolvedMaxProjectFileLines =
    resolveProjectFileEffectiveLineLimit(maxProjectFileLines);
  const displayedAssetEntries = currentBuildRuntimeAssets.slice(0, 8);
  const projectFileLineDiagnostics = useMemo(
    () =>
      buildProjectFileLineDiagnostics(
        displayedProjectFiles,
        resolvedMaxProjectFileLines,
        persistedFileContentByPath
      ),
    [displayedProjectFiles, resolvedMaxProjectFileLines, persistedFileContentByPath]
  );
  const projectFileLineDiagnosticByPath = useMemo(() => {
    const diagnosticByPath = new Map<string, ProjectFileLineDiagnostic>();
    for (const diagnostic of projectFileLineDiagnostics) {
      diagnosticByPath.set(diagnostic.path, diagnostic);
    }
    return diagnosticByPath;
  }, [projectFileLineDiagnostics]);
  const blockingLineDiagnostics = projectFileLineDiagnostics.filter(
    (diagnostic) => diagnostic.severity === 'error'
  );
  const activeFileEffectiveLineCount = activeFile
    ? countProjectFileEffectiveLines(activeFile.content)
    : 0;
  const activeFileLineDiagnostic = activeFile
    ? projectFileLineDiagnosticByPath.get(activeFile.path) || null
    : null;
  const projectFileSearchResults = useMemo(
    () => searchProjectFileLines(displayedProjectFiles, projectFileSearchQuery),
    [displayedProjectFiles, projectFileSearchQuery]
  );
  const trimmedProjectFileSearchQuery = projectFileSearchQuery.trim();
  const firstBlockingLineDiagnostic = blockingLineDiagnostics[0] || null;
  const saveBlockedByLineLimit = Boolean(
    firstBlockingLineDiagnostic && !isShowingStreamingCode
  );
  const saveStatus = projectFileSaveError
    ? 'save-failed'
    : saveBlockedByLineLimit
      ? 'save-blocked'
      : hasUnsavedProjectFileChanges
        ? 'unsaved'
        : 'saved';
  const showProjectFileSaveStatus =
    Boolean(projectFileSaveError) ||
    saveBlockedByLineLimit ||
    hasUnsavedProjectFileChanges;

  return (
    <div
      className={css`
        height: 100%;
        min-height: 0;
        display: grid;
        grid-template-columns: 280px 1fr;
        background: #111827;
        @media (max-width: ${mobileMaxWidth}) {
          grid-template-columns: 1fr;
          grid-template-rows: 220px 1fr;
        }
      `}
    >
      <div
        className={css`
          border-right: 1px solid rgba(255, 255, 255, 0.08);
          background: #0b1220;
          min-height: 0;
          display: flex;
          flex-direction: column;
          /* the whole column scrolls only when its fixed parts alone overflow
             (short windows, the phone's 220px row) */
          overflow-y: auto;
          @media (max-width: ${mobileMaxWidth}) {
            border-right: none;
            border-bottom: 1px solid rgba(255, 255, 255, 0.08);
          }
        `}
      >
        <div
          className={css`
            padding: 0.7rem 0.8rem;
            border-bottom: 1px solid rgba(255, 255, 255, 0.08);
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 0.5rem;
            color: #e5e7eb;
            font-size: 1.1rem;
            letter-spacing: 0.02em;
            text-transform: uppercase;
            font-weight: 800;
          `}
        >
          <span>Project files</span>
          <span>{displayedProjectFiles.length}</span>
        </div>
        {isOwner && !isShowingStreamingCode && (
          <div
            className={css`
              padding: 0.6rem 0.65rem;
              border-bottom: 1px solid rgba(255, 255, 255, 0.08);
              display: flex;
              gap: 0.4rem;
              flex-wrap: wrap;
            `}
          >
            <input
              value={newFilePath}
              onChange={(e) => onNewFilePathChange(e.target.value)}
              disabled={projectFilesLocked}
              placeholder="/src/app.js"
              aria-label="New project file path"
              data-testid="build-new-project-file-path"
              className={css`
                flex: 1;
                min-width: 0;
                border: 1px solid rgba(255, 255, 255, 0.16);
                border-radius: 8px;
                background: rgba(17, 24, 39, 0.8);
                color: #e5e7eb;
                padding: 0.45rem 0.5rem;
                font-size: 1.1rem;
                &:focus {
                  outline: none;
                  border-color: rgba(65, 140, 235, 0.8);
                }
              `}
            />
            <button
              type="button"
              onClick={onAddProjectFile}
              disabled={projectFilesLocked}
              className={css`
                border: 1px solid rgba(255, 255, 255, 0.16);
                border-radius: 8px;
                background: rgba(65, 140, 235, 0.18);
                color: #dbeafe;
                padding: 0.4rem 0.55rem;
                cursor: pointer;
                font-size: 1.1rem;
                font-weight: 700;
                &:hover {
                  background: rgba(65, 140, 235, 0.3);
                }
              `}
              aria-label="Add file"
              title="Add file"
            >
              <Icon icon="plus" />
            </button>
            <button
              type="button"
              onClick={onOpenProjectFileUploadPicker}
              disabled={projectFilesLocked}
              className={css`
                border: 1px solid rgba(255, 255, 255, 0.16);
                border-radius: 8px;
                background: rgba(148, 163, 184, 0.16);
                color: #e5e7eb;
                padding: 0.4rem 0.6rem;
                cursor: pointer;
                font-size: 1.1rem;
                font-weight: 700;
                display: inline-flex;
                align-items: center;
                gap: 0.35rem;
                white-space: nowrap;
                &:hover {
                  background: rgba(148, 163, 184, 0.26);
                }
              `}
              aria-label="Import project files"
              title="Import project files into the workspace"
            >
              <Icon icon="file" />
              <span>Files</span>
            </button>
            <button
              type="button"
              onClick={onOpenProjectFolderImportPicker}
              disabled={projectFilesLocked}
              className={css`
                border: 1px solid rgba(255, 255, 255, 0.16);
                border-radius: 8px;
                background: rgba(148, 163, 184, 0.16);
                color: #e5e7eb;
                padding: 0.4rem 0.6rem;
                cursor: pointer;
                font-size: 1.1rem;
                font-weight: 700;
                display: inline-flex;
                align-items: center;
                gap: 0.35rem;
                white-space: nowrap;
                &:hover {
                  background: rgba(148, 163, 184, 0.26);
                }
              `}
              aria-label="Import project folder"
              title="Import a project folder and preserve nested paths"
            >
              <Icon icon="folder-open" />
              <span>Folder</span>
            </button>
            <button
              type="button"
              onClick={onOpenProjectAssetUploadPicker}
              disabled={projectFilesLocked}
              className={css`
                border: 1px solid rgba(255, 255, 255, 0.16);
                border-radius: 8px;
                background: rgba(148, 163, 184, 0.16);
                color: #e5e7eb;
                padding: 0.4rem 0.6rem;
                cursor: pointer;
                font-size: 1.1rem;
                font-weight: 700;
                display: inline-flex;
                align-items: center;
                gap: 0.35rem;
                white-space: nowrap;
                &:hover {
                  background: rgba(148, 163, 184, 0.26);
                }
              `}
              aria-label="Upload build assets"
              title="Upload images or audio as build assets"
            >
              <Icon icon="images" />
              <span>Assets</span>
            </button>
          </div>
        )}
        {isOwner && !isShowingStreamingCode && (
          <div
            className={css`
              padding: 0.55rem 0.7rem;
              border-bottom: 1px solid rgba(255, 255, 255, 0.08);
              display: flex;
              flex-direction: column;
              gap: 0.45rem;
            `}
          >
            {selectedFolderPath && (
              <div
                className={css`
                  display: flex;
                  align-items: center;
                  gap: 0.4rem;
                `}
              >
                <input
                  value={folderMoveTargetPath}
                  onChange={(e) => onFolderMoveTargetPathChange(e.target.value)}
                  disabled={projectFilesLocked}
                  placeholder="/new/folder/path"
                  aria-label={`Move folder ${selectedFolderPath} to path`}
                  className={css`
                    flex: 1;
                    min-width: 0;
                    border: 1px solid rgba(255, 255, 255, 0.16);
                    border-radius: 8px;
                    background: rgba(17, 24, 39, 0.82);
                    color: #e5e7eb;
                    padding: 0.42rem 0.5rem;
                    font-size: 1.1rem;
                  `}
                />
                <button
                  type="button"
                  onClick={onMoveSelectedFolder}
                  disabled={projectFilesLocked}
                  aria-label={`Move folder ${selectedFolderPath}`}
                  className={css`
                    border: 1px solid rgba(255, 255, 255, 0.18);
                    border-radius: 8px;
                    background: rgba(34, 197, 94, 0.2);
                    color: #bbf7d0;
                    padding: 0.36rem 0.52rem;
                    font-size: 1.1rem;
                    font-weight: 700;
                    cursor: pointer;
                  `}
                  title={`Move folder ${selectedFolderPath}`}
                >
                  Move folder
                </button>
              </div>
            )}
          </div>
        )}
        <div
          role="search"
          className={css`
            padding: 0.6rem 0.65rem;
            border-bottom: 1px solid rgba(255, 255, 255, 0.08);
            display: flex;
            flex-direction: column;
            gap: 0.45rem;
            background: rgba(15, 23, 42, 0.58);
          `}
        >
          <label
            htmlFor="build-project-file-search"
            className={css`
              color: #cbd5e1;
              font-size: 1.1rem;
              font-weight: 800;
              text-transform: uppercase;
              letter-spacing: 0.03em;
            `}
          >
            Workspace search
          </label>
          <div
            className={css`
              position: relative;
            `}
          >
            <Icon
              icon="search"
              className={css`
                position: absolute;
                left: 0.55rem;
                top: 50%;
                transform: translateY(-50%);
                color: #94a3b8;
                font-size: 1.1rem;
                pointer-events: none;
              `}
            />
            <input
              id="build-project-file-search"
              value={projectFileSearchQuery}
              onChange={(e) => setProjectFileSearchQuery(e.target.value)}
              placeholder="Find text in all files"
              aria-label="Search project files"
              data-testid="build-project-file-search-input"
              className={css`
                width: 100%;
                border: 1px solid rgba(255, 255, 255, 0.16);
                border-radius: 8px;
                background: rgba(17, 24, 39, 0.86);
                color: #e5e7eb;
                padding: 0.43rem 0.55rem 0.43rem 1.75rem;
                font-size: 1.1rem;
                &:focus {
                  outline: none;
                  border-color: rgba(65, 140, 235, 0.8);
                }
              `}
            />
          </div>
          {trimmedProjectFileSearchQuery && (
            <div
              data-testid="build-project-file-search-results"
              className={css`
                max-height: 13rem;
                overflow: auto;
                border: 1px solid rgba(148, 163, 184, 0.18);
                border-radius: 10px;
                background: rgba(2, 6, 23, 0.8);
              `}
            >
              {projectFileSearchResults.length > 0 ? (
                projectFileSearchResults.map((result) => (
                  <button
                    key={`${result.path}:${result.lineNumber}:${result.lineText}`}
                    type="button"
                    onClick={() => onSelectFile(result.path)}
                    className={css`
                      width: 100%;
                      border: none;
                      border-bottom: 1px solid rgba(148, 163, 184, 0.12);
                      background: transparent;
                      color: #dbeafe;
                      padding: 0.5rem 0.55rem;
                      text-align: left;
                      cursor: pointer;
                      display: flex;
                      flex-direction: column;
                      gap: 0.25rem;
                      &:hover {
                        background: rgba(65, 140, 235, 0.14);
                      }
                      &:last-child {
                        border-bottom: none;
                      }
                    `}
                    title={`${result.path}:${result.lineNumber}`}
                  >
                    <span
                      className={css`
                        max-width: 100%;
                        overflow: hidden;
                        text-overflow: ellipsis;
                        white-space: nowrap;
                        color: #93c5fd;
                        font-size: 1.1rem;
                        font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
                        font-weight: 800;
                      `}
                    >
                      {result.path}:{result.lineNumber}
                    </span>
                    {result.beforeText && (
                      <span
                        className={css`
                          color: #64748b;
                          font-size: 1.1rem;
                          font-family:
                            'SF Mono', 'Menlo', 'Consolas', monospace;
                        `}
                      >
                        {truncateSearchLine(result.beforeText)}
                      </span>
                    )}
                    <span
                      className={css`
                        color: #e5e7eb;
                        font-size: 1.1rem;
                        line-height: 1.35;
                        font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
                      `}
                    >
                      {truncateSearchLine(result.lineText)}
                    </span>
                    {result.afterText && (
                      <span
                        className={css`
                          color: #64748b;
                          font-size: 1.1rem;
                          font-family:
                            'SF Mono', 'Menlo', 'Consolas', monospace;
                        `}
                      >
                        {truncateSearchLine(result.afterText)}
                      </span>
                    )}
                  </button>
                ))
              ) : (
                <div
                  className={css`
                    padding: 0.6rem;
                    color: #94a3b8;
                    font-size: 1.1rem;
                  `}
                >
                  No matches
                </div>
              )}
            </div>
          )}
          {projectFileLineDiagnostics.length > 0 && (
            <div
              role={blockingLineDiagnostics.length > 0 ? 'alert' : 'status'}
              data-testid="build-project-file-line-diagnostics"
              className={css`
                border: 1px solid
                  ${
                    blockingLineDiagnostics.length > 0
                      ? 'rgba(248, 113, 113, 0.45)'
                      : 'rgba(251, 191, 36, 0.36)'
                  };
                border-radius: 10px;
                background: ${
                  blockingLineDiagnostics.length > 0
                    ? 'rgba(127, 29, 29, 0.24)'
                    : 'rgba(120, 53, 15, 0.22)'
                };
                color: ${
                  blockingLineDiagnostics.length > 0 ? '#fecaca' : '#fde68a'
                };
                padding: 0.52rem 0.58rem;
                font-size: 1.1rem;
                line-height: 1.4;
              `}
            >
              <div
                className={css`
                  display: flex;
                  align-items: center;
                  gap: 0.35rem;
                  font-weight: 900;
                  margin-bottom: 0.25rem;
                `}
              >
                <Icon icon="exclamation-triangle" />
                <span>
                  {blockingLineDiagnostics.length > 0
                    ? 'Save blocked by effective-line limit'
                    : 'Near effective-line limit'}
                </span>
              </div>
              {projectFileLineDiagnostics.slice(0, 3).map((diagnostic) => (
                <div key={diagnostic.path}>
                  {diagnostic.path}{' '}
                  {formatProjectFileEffectiveLineCount(
                    diagnostic.effectiveLineCount,
                    diagnostic.maxLines
                  )}{' '}
                  effective lines
                </div>
              ))}
            </div>
          )}
        </div>
        <div
          className={css`
            flex: 1 1 0;
            min-height: 9rem;
            overflow: auto;
            padding: 0.45rem;
            display: flex;
            flex-direction: column;
            gap: 0.35rem;
          `}
        >
          {projectExplorerEntries.map((entry) => {
            if (entry.kind === 'folder') {
              const isSelected = selectedFolderPath === entry.path;
              return (
                <div
                  key={`folder-${entry.path}`}
                  className={css`
                    display: flex;
                    align-items: center;
                    gap: 0.28rem;
                  `}
                  style={{
                    marginLeft: `${entry.depth * 0.8}rem`
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onToggleFolderCollapsed(entry.path)}
                    aria-label={`Toggle folder ${entry.path}`}
                    className={css`
                      border: 1px solid rgba(255, 255, 255, 0.12);
                      border-radius: 8px;
                      background: rgba(148, 163, 184, 0.16);
                      color: #cbd5e1;
                      padding: 0.3rem 0.45rem;
                      font-size: 1.1rem;
                      cursor: pointer;
                    `}
                  >
                    {entry.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectFolder(entry.path)}
                    aria-label={`Select folder ${entry.path}`}
                    className={css`
                      flex: 1;
                      min-width: 0;
                      text-align: left;
                      border: 1px solid
                        ${
                          isSelected
                            ? 'rgba(65, 140, 235, 0.7)'
                            : 'rgba(255, 255, 255, 0.08)'
                        };
                      background: ${
                        isSelected
                          ? 'rgba(65, 140, 235, 0.25)'
                          : 'rgba(148, 163, 184, 0.1)'
                      };
                      color: #cbd5e1;
                      border-radius: 8px;
                      padding: 0.34rem 0.48rem;
                      cursor: pointer;
                      font-size: 1.1rem;
                      display: flex;
                      align-items: center;
                      justify-content: space-between;
                      gap: 0.5rem;
                    `}
                    title={entry.path}
                  >
                    <span
                      className={css`
                        overflow: hidden;
                        text-overflow: ellipsis;
                        white-space: nowrap;
                      `}
                    >
                      {entry.name}
                    </span>
                    <span>{entry.fileCount}</span>
                  </button>
                </div>
              );
            }

            const file = entry.file;
            const isActive = file.path === activeFilePath;
            const isDirty =
              !isShowingStreamingCode &&
              persistedFileContentByPath.get(file.path) !== file.content;
            // While Lumine streams, changed files read like VS Code's git
            // colours: green "U" for new, amber "M" for modified.
            const streamingChange = !isShowingStreamingCode
              ? null
              : !persistedFileContentByPath.has(file.path)
                ? 'added'
                : persistedFileContentByPath.get(file.path) !== file.content
                  ? 'modified'
                  : null;
            const streamingWriting =
              isShowingStreamingCode && isActive && streamingAutoFollowEnabled;
            const displayName = getFileNameFromPath(file.path);
            const fileEffectiveLineCount = countProjectFileEffectiveLines(
              file.content
            );
            const fileLineDiagnostic =
              projectFileLineDiagnosticByPath.get(file.path) || null;

            return (
              <div
                key={`file-${file.path}`}
                className={css`
                  display: flex;
                  align-items: center;
                  gap: 0.3rem;
                  margin-left: ${(entry.depth + 1) * 0.8}rem;
                `}
              >
                <button
                  type="button"
                  onClick={() => onSelectFile(file.path)}
                  aria-label={`Open file ${file.path}`}
                  className={css`
                    flex: 1;
                    min-width: 0;
                    text-align: left;
                    border: 1px solid
                      ${
                        fileLineDiagnostic?.severity === 'error'
                          ? 'rgba(248, 113, 113, 0.62)'
                          : fileLineDiagnostic?.severity === 'warning'
                            ? 'rgba(251, 191, 36, 0.5)'
                            : isActive
                              ? 'rgba(65, 140, 235, 0.65)'
                              : 'rgba(255, 255, 255, 0.08)'
                      };
                    background: ${
                      fileLineDiagnostic?.severity === 'error'
                        ? 'rgba(127, 29, 29, 0.18)'
                        : fileLineDiagnostic?.severity === 'warning'
                          ? 'rgba(120, 53, 15, 0.18)'
                          : isActive
                            ? 'rgba(65, 140, 235, 0.2)'
                            : 'rgba(17, 24, 39, 0.6)'
                    };
                    color: ${
                      streamingChange === 'added'
                        ? '#73c991'
                        : streamingChange === 'modified'
                          ? '#e2c08d'
                          : isActive
                            ? '#dbeafe'
                            : '#e5e7eb'
                    };
                    border-radius: 8px;
                    padding: 0.42rem 0.5rem;
                    cursor: pointer;
                    font-size: 1.1rem;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 0.45rem;
                  `}
                  title={file.path}
                >
                  <span
                    className={css`
                      flex: 1;
                      min-width: 0;
                      overflow: hidden;
                      text-overflow: ellipsis;
                      white-space: nowrap;
                    `}
                  >
                    {streamingWriting ? (
                      <span
                        aria-hidden="true"
                        className={css`
                          display: inline-block;
                          width: 0.7rem;
                          height: 0.7rem;
                          margin-right: 0.45rem;
                          border-radius: 50%;
                          background: #73c991;
                          vertical-align: middle;
                          animation: build-tree-writing 1.2s ease-in-out
                            infinite;
                          @keyframes build-tree-writing {
                            50% {
                              opacity: 0.3;
                            }
                          }
                          @media (prefers-reduced-motion: reduce) {
                            animation: none;
                          }
                        `}
                      />
                    ) : null}
                    {displayName}
                  </span>
                  {streamingChange ? (
                    <span
                      className={css`
                        flex-shrink: 0;
                        color: ${streamingChange === 'added'
                          ? '#73c991'
                          : '#e2c08d'};
                        font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
                        font-size: 1.1rem;
                        font-weight: 800;
                      `}
                      aria-label={
                        streamingChange === 'added' ? 'New file' : 'Modified'
                      }
                      title={
                        streamingChange === 'added' ? 'New file' : 'Modified'
                      }
                    >
                      {streamingChange === 'added' ? 'U' : 'M'}
                    </span>
                  ) : null}
                  <span
                    data-testid="build-project-file-line-count"
                    className={css`
                      display: inline-flex;
                      align-items: center;
                      gap: 0.25rem;
                      flex-shrink: 0;
                      color: ${
                        fileLineDiagnostic?.severity === 'error'
                          ? '#fecaca'
                          : fileLineDiagnostic?.severity === 'warning'
                            ? '#fde68a'
                            : '#94a3b8'
                      };
                      font-size: 1.1rem;
                      font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
                      font-weight: 800;
                    `}
                    title={`${file.path} has ${formatProjectFileEffectiveLineCount(
                      fileEffectiveLineCount,
                      resolvedMaxProjectFileLines
                    )} effective lines`}
                  >
                    {fileLineDiagnostic && <Icon icon="exclamation-triangle" />}
                    {formatProjectFileEffectiveLineCount(
                      fileEffectiveLineCount,
                      resolvedMaxProjectFileLines
                    )}
                  </span>
                  {isDirty && (
                    <span
                      className={css`
                        color: #fbbf24;
                        font-weight: 900;
                      `}
                      aria-label="Unsaved changes"
                      title="Unsaved changes"
                    >
                      •
                    </span>
                  )}
                </button>
                {isOwner &&
                  !isShowingStreamingCode &&
                  !isIndexHtmlPath(file.path) && (
                    <button
                      type="button"
                      onClick={() => void onDeleteProjectFile(file.path)}
                      disabled={projectFilesLocked}
                      className={css`
                        border: 1px solid rgba(255, 255, 255, 0.12);
                        background: rgba(239, 68, 68, 0.14);
                        color: #fecaca;
                        border-radius: 8px;
                        padding: 0.38rem 0.5rem;
                        cursor: pointer;
                        &:hover {
                          background: rgba(239, 68, 68, 0.24);
                        }
                      `}
                      title={`Delete ${file.path}`}
                    >
                      <Icon icon="trash-alt" />
                    </button>
                  )}
              </div>
            );
          })}
        </div>
        {isOwner && (
          <div
            className={css`
              border-top: 1px solid rgba(255, 255, 255, 0.08);
              background: rgba(2, 6, 23, 0.94);
              padding: 0.65rem 0.6rem 0.7rem;
              display: flex;
              flex-direction: column;
              gap: 0.5rem;
              flex: 0 1 auto;
              max-height: 40%;
              min-height: 8rem;
            `}
          >
            <div
              className={css`
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 0.5rem;
                color: #cbd5e1;
                font-size: 1.1rem;
                font-weight: 800;
                text-transform: uppercase;
                letter-spacing: 0.03em;
              `}
            >
              <span>Build assets</span>
              <button
                type="button"
                onClick={onOpenRuntimeUploadsManager}
                className={css`
                  border: 1px solid rgba(255, 255, 255, 0.14);
                  border-radius: 999px;
                  background: rgba(148, 163, 184, 0.14);
                  color: #e2e8f0;
                  padding: 0.2rem 0.5rem;
                  font-size: 1.1rem;
                  font-weight: 700;
                  cursor: pointer;
                `}
              >
                Manage
              </button>
            </div>
            {displayedAssetEntries.length === 0 ? (
              <div
                className={css`
                  border: 1px dashed rgba(255, 255, 255, 0.14);
                  border-radius: 10px;
                  padding: 0.75rem 0.7rem;
                  color: #94a3b8;
                  font-size: 1.1rem;
                  line-height: 1.45;
                `}
              >
                Uploaded sprites, backgrounds, GIFs, and audio will show up
                here.
              </div>
            ) : (
              <div
                className={css`
                  display: flex;
                  flex-direction: column;
                  gap: 0.35rem;
                  min-height: 0;
                  overflow-y: auto;
                `}
              >
                {displayedAssetEntries.map((asset) => {
                  const shouldPreviewImage = canPreviewRuntimeAssetImage(asset);
                  const label = asset.originalFileName || asset.fileName;
                  return (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() =>
                        window.open(asset.url, '_blank', 'noopener')
                      }
                      className={css`
                        width: 100%;
                        border: 1px solid rgba(255, 255, 255, 0.1);
                        border-radius: 10px;
                        background: rgba(15, 23, 42, 0.9);
                        color: #e5e7eb;
                        padding: 0.45rem 0.5rem;
                        display: flex;
                        align-items: center;
                        gap: 0.5rem;
                        cursor: pointer;
                        text-align: left;
                      `}
                      title={label}
                    >
                      <div
                        className={css`
                          width: 2rem;
                          height: 2rem;
                          border-radius: 8px;
                          overflow: hidden;
                          flex-shrink: 0;
                          background: rgba(30, 41, 59, 0.95);
                          display: flex;
                          align-items: center;
                          justify-content: center;
                          color: #93c5fd;
                        `}
                      >
                        {shouldPreviewImage ? (
                          <img
                            src={asset.thumbUrl || asset.url}
                            alt={label}
                            className={css`
                              width: 100%;
                              height: 100%;
                              object-fit: cover;
                              display: block;
                            `}
                          />
                        ) : (
                          <Icon
                            icon={
                              asset.fileType === 'audio'
                                ? 'music'
                                : asset.fileType === 'video'
                                  ? 'file-video'
                                  : 'file'
                            }
                          />
                        )}
                      </div>
                      <div
                        className={css`
                          flex: 1;
                          min-width: 0;
                          display: flex;
                          flex-direction: column;
                          gap: 0.12rem;
                        `}
                      >
                        <span
                          className={css`
                            overflow: hidden;
                            text-overflow: ellipsis;
                            white-space: nowrap;
                            font-size: 1.1rem;
                            font-weight: 700;
                          `}
                        >
                          {label}
                        </span>
                        <span
                          className={css`
                            font-size: 1.1rem;
                            color: #94a3b8;
                            text-transform: uppercase;
                            letter-spacing: 0.03em;
                          `}
                        >
                          {asset.fileType}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
      <div
        className={css`
          position: relative;
          min-height: 0;
          min-width: 0;
          display: grid;
          grid-template-rows: ${isShowingStreamingCode && activeFile
            ? 'minmax(0, 1fr)'
            : 'auto 1fr'};
        `}
      >
        {!(isShowingStreamingCode && activeFile) && (
        <div
          className={css`
            padding: 0.55rem 0.75rem;
            border-bottom: 1px solid rgba(255, 255, 255, 0.08);
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 0.75rem;
            background: #0f172a;
          `}
        >
          <div
            className={css`
              min-width: 0;
              flex: 1;
              display: flex;
              flex-direction: column;
              gap: 0.35rem;
            `}
          >
            <div
              className={css`
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
                color: #e5e7eb;
                font-size: 1.1rem;
                font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
              `}
              title={activeFile?.path || '/index.html'}
            >
              {activeFile?.path || '/index.html'}
            </div>
            {activeFile && !isShowingStreamingCode && (
              <div
                data-testid="build-active-file-line-count"
                className={css`
                  display: inline-flex;
                  align-items: center;
                  gap: 0.35rem;
                  color: ${
                    activeFileLineDiagnostic?.severity === 'error'
                      ? '#fecaca'
                      : activeFileLineDiagnostic?.severity === 'warning'
                        ? '#fde68a'
                        : '#94a3b8'
                  };
                  font-size: 1.1rem;
                  font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
                  font-weight: 800;
                `}
              >
                {activeFileLineDiagnostic && (
                  <Icon icon="exclamation-triangle" />
                )}
                <span>
                  Effective lines{' '}
                  {formatProjectFileEffectiveLineCount(
                    activeFileEffectiveLineCount,
                    resolvedMaxProjectFileLines
                  )}
                </span>
              </div>
            )}
            {isOwner && activeFile && !isShowingStreamingCode && (
              <div
                className={css`
                  display: flex;
                  align-items: center;
                  gap: 0.4rem;
                `}
              >
                <input
                  value={renamePathInput}
                  onChange={(e) => onRenamePathInputChange(e.target.value)}
                  disabled={projectFilesLocked}
                  placeholder="/src/new-path.js"
                  aria-label="Active file path"
                  data-testid="build-active-file-path"
                  className={css`
                    flex: 1;
                    min-width: 0;
                    border: 1px solid rgba(255, 255, 255, 0.16);
                    border-radius: 8px;
                    background: rgba(17, 24, 39, 0.85);
                    color: #e5e7eb;
                    padding: 0.3rem 0.45rem;
                    font-size: 1.1rem;
                    font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
                    &:focus {
                      outline: none;
                      border-color: rgba(65, 140, 235, 0.8);
                    }
                  `}
                />
                <button
                  type="button"
                  onClick={onRenameOrMoveActiveFile}
                  disabled={projectFilesLocked}
                  aria-label={`Move active file ${activeFile.path}`}
                  className={css`
                    border: 1px solid rgba(255, 255, 255, 0.18);
                    border-radius: 8px;
                    background: rgba(65, 140, 235, 0.18);
                    color: #dbeafe;
                    padding: 0.3rem 0.55rem;
                    font-size: 1.1rem;
                    font-weight: 700;
                    cursor: pointer;
                    &:hover {
                      background: rgba(65, 140, 235, 0.3);
                    }
                  `}
                >
                  Move
                </button>
              </div>
            )}
          </div>
          <div
            className={css`
              display: flex;
              flex-direction: column;
              align-items: flex-end;
              gap: 0.35rem;
              color: #e5e7eb;
              font-size: 1.1rem;
            `}
          >
            {isShowingStreamingCode ? (
              <div
                className={css`
                  display: flex;
                  align-items: center;
                  gap: 0.45rem;
                  flex-wrap: wrap;
                  justify-content: flex-end;
                `}
              >
                <span
                  className={css`
                    color: #93c5fd;
                    font-weight: 700;
                  `}
                >
                  Lumine is writing...
                </span>
                {streamingAutoFollowEnabled && (
                  <span
                    className={css`
                      color: #cbd5e1;
                      opacity: 0.85;
                      font-size: 1.1rem;
                      font-weight: 700;
                      text-transform: uppercase;
                      letter-spacing: 0.03em;
                    `}
                  >
                    Following edits
                  </span>
                )}
              </div>
            ) : null}
            {isOwner && !isShowingStreamingCode && (
              <>
                <div
                  className={css`
                    display: flex;
                    align-items: center;
                    gap: 0.5rem;
                    flex-wrap: wrap;
                    justify-content: flex-end;
                  `}
                >
                  <GameCTAButton
                    variant="neutral"
                    size="sm"
                    icon="download"
                    disabled={
                      savingProjectFiles ||
                      downloadingProjectArchive ||
                      (hasUnsavedProjectFileChanges && saveBlockedByLineLimit)
                    }
                    loading={downloadingProjectArchive}
                    onClick={onDownloadProjectArchive}
                  >
                    {hasUnsavedProjectFileChanges
                      ? 'Save & download'
                      : 'Download zip'}
                  </GameCTAButton>
                  <GameCTAButton
                    variant="primary"
                    size="sm"
                    disabled={
                      savingProjectFiles ||
                      downloadingProjectArchive ||
                      !hasUnsavedProjectFileChanges ||
                      saveBlockedByLineLimit
                    }
                    loading={savingProjectFiles}
                    onClick={onSaveEditableProjectFiles}
                  >
                    {savingProjectFiles
                      ? 'Saving...'
                      : saveBlockedByLineLimit
                        ? 'Fix effective-line limit'
                        : hasUnsavedProjectFileChanges
                          ? 'Save files'
                          : 'Saved'}
                  </GameCTAButton>
                </div>
                {showProjectFileSaveStatus ? (
                  <div
                    role={
                      projectFileSaveError || saveBlockedByLineLimit
                        ? 'alert'
                        : 'status'
                    }
                    aria-live={
                      projectFileSaveError || saveBlockedByLineLimit
                        ? 'assertive'
                        : 'polite'
                    }
                    data-testid="build-project-file-save-status"
                    data-agent-status={saveStatus}
                    className={css`
                      max-width: 34rem;
                      border: 1px solid
                        ${
                          projectFileSaveError || saveBlockedByLineLimit
                            ? 'rgba(248, 113, 113, 0.45)'
                            : 'rgba(251, 191, 36, 0.34)'
                        };
                      border-radius: 8px;
                      background: ${
                        projectFileSaveError || saveBlockedByLineLimit
                          ? 'rgba(127, 29, 29, 0.2)'
                          : 'rgba(120, 53, 15, 0.16)'
                      };
                      color: ${
                        projectFileSaveError || saveBlockedByLineLimit
                          ? '#fecaca'
                          : '#fde68a'
                      };
                      padding: 0.35rem 0.5rem;
                      font-size: 1.1rem;
                      line-height: 1.35;
                      text-align: right;
                    `}
                  >
                    {projectFileSaveError
                      ? `Save failed: ${projectFileSaveError}`
                      : firstBlockingLineDiagnostic
                        ? `Save blocked: ${firstBlockingLineDiagnostic.path} has ${formatProjectFileEffectiveLineCount(
                            firstBlockingLineDiagnostic.effectiveLineCount,
                            firstBlockingLineDiagnostic.maxLines
                          )} effective lines. Split it before saving.`
                        : 'Unsaved changes'}
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
        )}
        {activeFile ? (
          isShowingStreamingCode ? (
            <LiveCodeEditor
              files={displayedProjectFiles}
              persistedFileContentByPath={persistedFileContentByPath}
              activeFilePath={activeFile.path}
              following={streamingAutoFollowEnabled}
              onSelectFile={onSelectFile}
            />
          ) : (
            <div
              className={css`
                width: 100%;
                height: 100%;
                min-height: 0;
                display: flex;
                flex-direction: column;
              `}
            >
              {activeFileLineDiagnostic && (
                <div
                  role={
                    activeFileLineDiagnostic.severity === 'error'
                      ? 'alert'
                      : 'status'
                  }
                  data-testid="build-active-file-line-diagnostic"
                  className={css`
                    border-bottom: 1px solid
                      ${
                        activeFileLineDiagnostic.severity === 'error'
                          ? 'rgba(248, 113, 113, 0.35)'
                          : 'rgba(251, 191, 36, 0.3)'
                      };
                    background: ${
                      activeFileLineDiagnostic.severity === 'error'
                        ? 'rgba(127, 29, 29, 0.18)'
                        : 'rgba(120, 53, 15, 0.18)'
                    };
                    color: ${
                      activeFileLineDiagnostic.severity === 'error'
                        ? '#fecaca'
                        : '#fde68a'
                    };
                    padding: 0.55rem 0.75rem;
                    font-size: 1.1rem;
                    line-height: 1.45;
                    display: flex;
                    align-items: center;
                    gap: 0.45rem;
                  `}
                >
                  <Icon icon="exclamation-triangle" />
                  <span>
                    {activeFileLineDiagnostic.severity === 'error'
                      ? `This file is too long to save: ${formatProjectFileEffectiveLineCount(
                          activeFileLineDiagnostic.effectiveLineCount,
                          activeFileLineDiagnostic.maxLines
                        )} effective lines. Split it before saving.`
                      : activeFileLineDiagnostic.unchangedOverLimit
                        ? `This file is over the save limit: ${formatProjectFileEffectiveLineCount(
                            activeFileLineDiagnostic.effectiveLineCount,
                            activeFileLineDiagnostic.maxLines
                          )} effective lines. It still saves while you leave it unchanged. Split it before you change it.`
                        : `This file is near the save limit: ${formatProjectFileEffectiveLineCount(
                            activeFileLineDiagnostic.effectiveLineCount,
                            activeFileLineDiagnostic.maxLines
                          )} effective lines.`}
                  </span>
                </div>
              )}
              <textarea
                data-plain-text
                value={activeFile.content}
                onChange={(e) => onActiveFileContentChange(e.target.value)}
                readOnly={
                  !isOwner || isShowingStreamingCode || projectFilesLocked
                }
                aria-label={`Code editor for ${activeFile.path}`}
                data-testid="build-code-editor"
                spellCheck={false}
                className={css`
                  width: 100%;
                  flex: 1;
                  min-height: 0;
                  padding: 1rem;
                  border: none;
                  resize: none;
                  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
                  font-size: 1.1rem;
                  line-height: 1.5;
                  background: #111827;
                  color: #d4d4d4;
                  &:focus {
                    outline: none;
                  }
                `}
              />
            </div>
          )
        ) : (
          <div
            className={css`
              display: flex;
              align-items: center;
              justify-content: center;
              height: 100%;
              color: #cbd5e1;
              background: #111827;
            `}
          >
            No file selected
          </div>
        )}
        {projectFileError && (
          <div
            role="alert"
            data-testid="build-project-file-save-error-toast"
            className={css`
              position: absolute;
              right: 0.8rem;
              bottom: 0.8rem;
              background: rgba(239, 68, 68, 0.16);
              border: 1px solid rgba(239, 68, 68, 0.35);
              color: #fecaca;
              border-radius: 8px;
              padding: 0.45rem 0.5rem 0.45rem 0.6rem;
              font-size: 1.1rem;
              max-width: 28rem;
              display: flex;
              align-items: flex-start;
              gap: 0.45rem;
            `}
          >
            <div
              className={css`
                flex: 1;
                min-width: 0;
                line-height: 1.45;
              `}
            >
              {projectFileError}
            </div>
            <button
              type="button"
              onClick={onDismissProjectFileError}
              className={css`
                border: none;
                background: transparent;
                color: #fecaca;
                cursor: pointer;
                padding: 0.05rem;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                opacity: 0.9;
                &:hover {
                  opacity: 1;
                }
              `}
              aria-label="Close warning"
              title="Close"
            >
              <Icon icon="times" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
