import React, { memo, useEffect, useMemo, useState } from 'react';
import { css, cx } from '@emotion/css';
import {
  resolvePrismLanguage,
  tokenizeLines,
  VSCODE,
  type LiveToken
} from './highlight';
import {
  computeSourceDiff,
  languageForPath,
  type LiveRow
} from './liveDiff';

export interface SourceDiffViewProps {
  previousCode: string;
  currentCode: string;
  filePath?: string;
  language?: string;
  previousLabel?: string;
  currentLabel?: string;
  emptyMessage?: string;
  className?: string;
}

const MONO = "'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace";
const EMPTY_TOKENS: LiveToken[] = [];

export default function SourceDiffView({
  previousCode,
  currentCode,
  filePath = 'artifact.html',
  language,
  previousLabel = 'Previous version',
  currentLabel = 'Current version',
  emptyMessage = 'No code changes between these versions.',
  className
}: SourceDiffViewProps) {
  const [expandedFolds, setExpandedFolds] = useState<Set<string>>(
    () => new Set()
  );

  useEffect(() => {
    setExpandedFolds(new Set());
  }, [previousCode, currentCode]);

  const langInfo = useMemo(() => languageForPath(filePath), [filePath]);
  const prismLang = useMemo(
    () => (language ? resolvePrismLanguage(language) : langInfo.prism),
    [language, langInfo.prism]
  );
  const diff = useMemo(
    () =>
      computeSourceDiff(previousCode, currentCode, {
        expanded: expandedFolds
      }),
    [previousCode, currentCode, expandedFolds]
  );
  const oldTokens = useMemo(
    () => tokenizeLines(previousCode, prismLang),
    [previousCode, prismLang]
  );
  const newTokens = useMemo(
    () => tokenizeLines(currentCode, prismLang),
    [currentCode, prismLang]
  );

  const totalItems = diff.items.length || 1;

  return (
    <div
      className={className ? `${rootCls} ${className}` : rootCls}
      data-testid="artifact-source-diff-view"
    >
      <div className={headerCls}>
        <div className={metaCls}>
          <span className={badgeCls} style={{ color: langInfo.color }}>
            {langInfo.badge}
          </span>
          <span className={titleCls} title={filePath}>
            {filePath}
          </span>
          <span className={compareLabelCls}>
            {previousLabel} → {currentLabel}
          </span>
        </div>
        <div className={statsCls} aria-label="Diff summary">
          <span className={addedStatCls}>+{diff.stats.added}</span>
          <span className={removedStatCls}>−{diff.stats.removed}</span>
        </div>
      </div>
      {!diff.hasChanges ? (
        <div className={emptyCls} role="status">
          {emptyMessage}
        </div>
      ) : (
        <div className={bodyWrapCls}>
          <div
            className={scrollerCls}
            role="region"
            aria-label={`Changes in ${filePath}`}
          >
            {diff.items.map((item) => {
              if (item.kind === 'fold') {
                return (
                  <button
                    key={item.key}
                    type="button"
                    className={foldCls}
                    onClick={() =>
                      setExpandedFolds((prev) => new Set(prev).add(item.key))
                    }
                  >
                    ⋯ {item.count} unchanged lines
                  </button>
                );
              }
              const row = item as LiveRow;
              const tokens =
                row.kind === 'removed'
                  ? oldTokens[(row.oldNo || 1) - 1]
                  : newTokens[(row.newNo || 1) - 1];
              return (
                <DiffCodeRow
                  key={`${row.kind}-${row.oldNo}-${row.newNo}`}
                  row={row}
                  tokens={tokens || EMPTY_TOKENS}
                />
              );
            })}
          </div>
          <div className={rulerCls} aria-hidden="true">
            {diff.items.map((item, index) =>
              item.kind === 'added' || item.kind === 'removed' ? (
                <span
                  key={index}
                  style={{
                    top: `${(index / totalItems) * 100}%`,
                    background:
                      item.kind === 'removed'
                        ? VSCODE.removedGutter
                        : (item as LiveRow).modified
                          ? VSCODE.modifiedGutter
                          : VSCODE.addedGutter
                  }}
                />
              ) : null
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const DiffCodeRow = memo(function DiffCodeRow({
  row,
  tokens
}: {
  row: LiveRow;
  tokens: LiveToken[];
}) {
  return (
    <div
      className={cx(
        rowCls,
        row.kind === 'added' && rowAddedCls,
        row.kind === 'removed' && rowRemovedCls
      )}
      data-kind={row.kind}
    >
      <span className={cx(numCls, numOldCls)}>{row.oldNo ?? ''}</span>
      <span className={cx(numCls, numNewCls)}>{row.newNo ?? ''}</span>
      <span
        className={markerCls}
        style={{
          background:
            row.kind === 'removed'
              ? VSCODE.removedGutter
              : row.kind === 'added'
                ? row.modified
                  ? VSCODE.modifiedGutter
                  : VSCODE.addedGutter
                : 'transparent'
        }}
      />
      <span className={cx(codeCls, row.kind === 'removed' && codeRemovedCls)}>
        {tokens.length === 0 ? ' ' : null}
        {tokens.map((token, index) => (
          <span key={index} style={{ color: token.color }}>
            {token.text}
          </span>
        ))}
      </span>
    </div>
  );
});

const rootCls = css`
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: ${VSCODE.editorBg};
  color: ${VSCODE.editorFg};
  font-family: ${MONO};
`;

const headerCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 12px;
  background: ${VSCODE.tabBarBg};
  border-bottom: 1px solid ${VSCODE.border};
  flex-shrink: 0;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
`;

const metaCls = css`
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
`;

const badgeCls = css`
  font-family: ${MONO};
  font-size: 1.15rem;
  font-weight: 800;
  flex-shrink: 0;
`;

const titleCls = css`
  color: #e6edf3;
  font-size: 1.3rem;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const compareLabelCls = css`
  color: #a8b2bd;
  font-size: 1.2rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  @media (max-width: 640px) {
    display: none;
  }
`;

const statsCls = css`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-family: ${MONO};
  font-size: 1.2rem;
  font-weight: 700;
  flex-shrink: 0;
`;

const addedStatCls = css`
  color: #8ce99a;
`;

const removedStatCls = css`
  color: #ffa8a8;
`;

const emptyCls = css`
  flex: 1;
  display: grid;
  place-items: center;
  padding: 24px;
  color: #b5bec8;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  font-size: 1.4rem;
`;

const bodyWrapCls = css`
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  padding-bottom: 8px;
`;

const scrollerCls = css`
  position: relative;
  flex: 1;
  min-width: 0;
  overflow: auto;
  padding: 6px 0 24px;
  font-size: 1.3rem;
  line-height: 1.6;
  @media (max-width: 640px) {
    font-size: 1.2rem;
  }
`;

const rulerCls = css`
  position: relative;
  width: 1.1rem;
  flex-shrink: 0;
  border-left: 1px solid ${VSCODE.border};
  span {
    position: absolute;
    left: 0.25rem;
    right: 0.25rem;
    height: 3px;
  }
`;

const rowCls = css`
  display: flex;
  align-items: stretch;
  min-width: max-content;
  white-space: pre;
`;

const rowAddedCls = css`
  --row-tint: ${VSCODE.addedBg};
  background: ${VSCODE.addedBg};
`;

const rowRemovedCls = css`
  --row-tint: ${VSCODE.removedBg};
  background: ${VSCODE.removedBg};
`;

const numCls = css`
  position: sticky;
  left: 0;
  width: 4.2rem;
  flex-shrink: 0;
  padding-right: 0.6rem;
  text-align: right;
  color: ${VSCODE.gutterFg};
  background: ${VSCODE.editorBg};
  box-shadow: inset 0 0 0 999px var(--row-tint, transparent);
  user-select: none;
`;

const numOldCls = css`
  @media (max-width: 640px) {
    display: none;
  }
`;

const numNewCls = css`
  left: 4.2rem;
  @media (max-width: 640px) {
    left: 0;
  }
`;

const markerCls = css`
  width: 3px;
  flex-shrink: 0;
  margin-right: 1.2rem;
`;

const codeCls = css`
  padding-right: 2rem;
`;

const codeRemovedCls = css`
  opacity: 0.85;
`;

const foldCls = css`
  display: block;
  width: 100%;
  margin: 0.15rem 0;
  padding: 0.25rem 0 0.25rem 9.6rem;
  border: none;
  background: ${VSCODE.foldBg};
  color: ${VSCODE.foldFg};
  font-family: ${MONO};
  font-size: 1.15rem;
  text-align: left;
  cursor: pointer;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      color: #ffffff;
    }
  }
  @media (max-width: 640px) {
    padding-left: 5.4rem;
  }
`;
