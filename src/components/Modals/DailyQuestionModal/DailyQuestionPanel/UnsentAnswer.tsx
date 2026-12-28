import React, { useEffect, useRef, useState } from 'react';
import Icon from '~/components/Icon';
import { css } from '@emotion/css';
import {
  PAPER,
  paperPrimaryButtonCls,
  paperSecondaryButtonCls,
  paperTextButtonCls
} from '../paperTheme';
import { centeredContainerCls } from './styles';

// What the panel shows when it can't go on. Words that weren't sent stay in
// view with a way to take them along: nobody loses what they wrote.
export default function UnsentAnswer({
  message,
  words,
  actionLabel,
  onAction,
  onClose
}: {
  message: string;
  words: string;
  actionLabel: string;
  // none when there is nothing to do but take the words along
  onAction?: () => void;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null);
  const wordsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (copied !== 'yes') return;
    const timer = setTimeout(() => setCopied(null), 2500);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <div className={centeredContainerCls}>
      <p role="alert" className={messageCls}>
        {message}
      </p>
      {words && (
        <div className={wordsCardCls}>
          <div className={wordsHeadCls}>
            <span>Your words</span>
            <button
              type="button"
              className={paperTextButtonCls}
              onClick={handleCopy}
            >
              <Icon
                icon={copied === 'yes' ? 'check' : 'copy'}
                style={{ marginRight: '0.5rem' }}
              />
              <span aria-live="polite">
                {copied === 'yes'
                  ? 'Copied'
                  : copied === 'failed'
                    ? 'Selected. Now copy it'
                    : 'Copy'}
              </span>
            </button>
          </div>
          <div ref={wordsRef} className={wordsCls} tabIndex={0}>
            {words}
          </div>
        </div>
      )}
      <div className={buttonsCls}>
        {onAction && (
          <button
            type="button"
            className={paperPrimaryButtonCls}
            onClick={onAction}
          >
            <span>{actionLabel}</span>
          </button>
        )}
        <button
          type="button"
          className={paperSecondaryButtonCls}
          onClick={onClose}
        >
          <span>Back</span>
        </button>
      </div>
    </div>
  );

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(words);
      setCopied('yes');
    } catch {
      // no clipboard access: select it so one more tap copies it
      const selection = window.getSelection();
      if (selection && wordsRef.current) {
        selection.selectAllChildren(wordsRef.current);
      }
      setCopied('failed');
    }
  }
}

const messageCls = css`
  margin: 0 0 1.4rem;
  max-width: 46ch;
  font-family: ${PAPER.serif};
  font-size: 1.9rem;
  line-height: 1.45;
  text-align: center;
  color: ${PAPER.ink};
`;

const wordsCardCls = css`
  width: 100%;
  max-width: calc(620 * var(--px));
  margin-bottom: 1.6rem;
  padding: 0.8rem 1.4rem 1.2rem;
  border: 1px solid ${PAPER.line};
  border-radius: 14px;
  background: ${PAPER.paperDeep};
`;

const wordsHeadCls = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem 1rem;
  font-size: 1.2rem;
  font-weight: 700;
  color: ${PAPER.inkSoft};
`;

const wordsCls = css`
  max-height: 32vh;
  overflow-y: auto;
  font-size: 1.5rem;
  line-height: 1.6;
  text-align: left;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  user-select: text;
  color: ${PAPER.ink};
`;

const buttonsCls = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.9rem;
`;
