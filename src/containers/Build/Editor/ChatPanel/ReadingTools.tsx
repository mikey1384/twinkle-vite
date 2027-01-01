import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { TactileActionButton } from '~/components/ContentActions';
import { copyText } from '~/helpers/copyText';
import AIAudioButton from '~/components/Texts/RichText/AIAudioButton';

// On a phone these sit beside the time, under the bubble. Inside it they take
// a whole line from Lumine's words.
export default function ReadingTools({
  messageId,
  text
}: {
  messageId: number;
  text: string;
}) {
  const [copyStatus, setCopyStatus] = useState<'' | 'copied' | 'failed'>('');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const copyLabel =
    copyStatus === 'copied'
      ? 'Message copied'
      : copyStatus === 'failed'
        ? 'Could not copy. Try again'
        : 'Copy message';

  return (
    <div role="group" aria-label="Message reading tools" className={toolsClass}>
      <TactileActionButton
        iconOnly
        aria-label={copyLabel}
        title={copyLabel}
        onClick={handleCopy}
      >
        <Icon
          icon={
            copyStatus === 'copied'
              ? 'check'
              : copyStatus === 'failed'
                ? 'exclamation-triangle'
                : 'copy'
          }
        />
      </TactileActionButton>
      <AIAudioButton contentKey={`build-chat-${messageId}`} text={text} />
    </div>
  );

  async function handleCopy() {
    if (timerRef.current) clearTimeout(timerRef.current);
    try {
      await copyText(text);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('failed');
    }
    timerRef.current = setTimeout(() => setCopyStatus(''), 2000);
  }
}

const toolsClass = css`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  min-width: 0;
  && button {
    width: 36px;
    min-width: 36px;
    height: 32px;
    min-height: 32px;
    padding: 0;
    border-color: transparent;
    background: transparent;
    box-shadow: none;
  }
  && button:not([aria-pressed='true'], [aria-describedby]) {
    color: #76839a;
  }
`;
