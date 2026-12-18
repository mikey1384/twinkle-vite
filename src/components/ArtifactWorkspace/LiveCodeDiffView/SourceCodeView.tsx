import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { resolvePrismLanguage, tokenizeLines, VSCODE } from './highlight';
import { languageForPath } from './liveDiff';

export interface SourceCodeViewProps {
  code: string;
  filePath?: string;
  language?: string;
  title?: string;
  className?: string;
}

const MONO = "'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace";

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      /* Fallback below. */
    }
  }
  if (typeof document === 'undefined') return false;
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  } finally {
    document.body.removeChild(textarea);
  }
  return ok;
}

export default function SourceCodeView({
  code,
  filePath = 'artifact.html',
  language,
  title,
  className
}: SourceCodeViewProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);
  const langInfo = useMemo(() => languageForPath(filePath), [filePath]);
  const prismLang = useMemo(
    () => (language ? resolvePrismLanguage(language) : langInfo.prism),
    [language, langInfo.prism]
  );
  const tokenizedLines = useMemo(
    () => tokenizeLines(code, prismLang),
    [code, prismLang]
  );

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = useCallback(async () => {
    const ok = await copyTextToClipboard(code);
    if (!ok) return;
    setCopied(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setCopied(false);
      timerRef.current = null;
    }, 1800);
  }, [code]);

  const displayName = title || filePath;

  return (
    <div
      className={className ? `${rootCls} ${className}` : rootCls}
      data-testid="artifact-source-code-view"
    >
      <div className={headerCls}>
        <div className={fileMetaCls}>
          <span className={badgeCls} style={{ color: langInfo.color }}>
            {langInfo.badge}
          </span>
          <span className={fileNameCls} title={displayName}>
            {displayName}
          </span>
          <span className={lineCountCls}>
            {tokenizedLines.length}{' '}
            {tokenizedLines.length === 1 ? 'line' : 'lines'}
          </span>
        </div>
        <button
          type="button"
          className={copyBtnCls}
          onClick={handleCopy}
          aria-label={copied ? 'Copied source code' : 'Copy source code'}
        >
          <Icon icon={copied ? 'check' : 'copy'} />
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <div
        className={scrollerCls}
        role="region"
        aria-label={`Source code for ${displayName}`}
      >
        {tokenizedLines.map((tokens, index) => (
          <div key={index} className={rowCls}>
            <span className={lineNumCls} aria-hidden="true">
              {index + 1}
            </span>
            <span className={codeCellCls}>
              {tokens.length === 0 ? ' ' : null}
              {tokens.map((token, tokenIdx) => (
                <span key={tokenIdx} style={{ color: token.color }}>
                  {token.text}
                </span>
              ))}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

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
  padding: 6px 12px;
  background: ${VSCODE.tabBarBg};
  border-bottom: 1px solid ${VSCODE.border};
  flex-shrink: 0;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
`;

const fileMetaCls = css`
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

const fileNameCls = css`
  color: #e6edf3;
  font-size: 1.3rem;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const lineCountCls = css`
  color: #a8b2bd;
  font-size: 1.2rem;
  flex-shrink: 0;
`;

const copyBtnCls = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 36px;
  min-width: 42px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid #3c424b;
  background: #282d35;
  color: #eef3f8;
  font-size: 1.25rem;
  font-weight: 600;
  cursor: pointer;
  flex-shrink: 0;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: #353c47;
      border-color: #566070;
      color: #ffffff;
    }
  }
  &:active {
    background: #3d4552;
  }
  &:focus-visible {
    outline: 2px solid #60a5fa;
    outline-offset: 2px;
  }
`;

const scrollerCls = css`
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 8px 0 24px;
  font-size: 1.3rem;
  line-height: 1.6;
  @media (max-width: 640px) {
    font-size: 1.2rem;
  }
`;

const rowCls = css`
  display: flex;
  align-items: stretch;
  min-width: max-content;
  white-space: pre;
`;

const lineNumCls = css`
  position: sticky;
  left: 0;
  width: 4.6rem;
  flex-shrink: 0;
  padding-right: 1rem;
  text-align: right;
  color: ${VSCODE.gutterFg};
  background: ${VSCODE.editorBg};
  user-select: none;
`;

const codeCellCls = css`
  padding-left: 0.4rem;
  padding-right: 2rem;
`;
