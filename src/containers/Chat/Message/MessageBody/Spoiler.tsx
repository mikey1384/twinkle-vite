import React, { useMemo, useState } from 'react';
import { limitBrs, processMentionLink } from '~/helpers/stringHelpers';
import RichText from '~/components/Texts/RichText';
import { Color } from '~/constants/css';
import { chatTextClass, CHAT_TEXT_LINE_HEIGHT } from '../../typography';

export default function Spoiler({ content = '' }: { content: string }) {
  const [spoilerShown, setSpoilerShown] = useState(false);
  const [grayness, setGrayness] = useState(105);
  const contentLength = useMemo(() => {
    if ((content || '').startsWith('/spoiler ')) {
      return content.substring(9).length;
    }
    if ((content || '').startsWith('/secret ')) {
      return content.substring(8).length;
    }
    return 0;
  }, [content]);

  const processedText = useMemo(() => {
    if ((content || '').startsWith('/spoiler ')) {
      return content.substring(9);
    }
    if ((content || '').startsWith('/secret ')) {
      return content.substring(8);
    }
    return '';
  }, [content]);

  const finalText = useMemo(
    () => processMentionLink(limitBrs(processedText)),
    [processedText]
  );

  return (
    <div>
      {spoilerShown ? (
        <div
          style={{
            display: 'inline-block',
            padding: '0 0.5rem',
            background: Color.lighterGray(),
            borderRadius: '2px'
          }}
        >
          <RichText contentType="chat" className={chatTextClass} lineHeight={CHAT_TEXT_LINE_HEIGHT}>
            {finalText}
          </RichText>
        </div>
      ) : (
        <div
          style={{
            cursor: 'pointer',
            background: `rgb(${grayness},${grayness},${grayness})`,
            height: '2.5rem',
            maxWidth: '100%',
            width: contentLength > 50 ? '80%' : 0.8 * contentLength + 'rem',
            borderRadius: '5px'
          }}
          onClick={handleSpoilerClick}
          onMouseEnter={() => setGrayness(128)}
          onMouseLeave={() => setGrayness(105)}
        />
      )}
    </div>
  );

  function handleSpoilerClick() {
    setSpoilerShown(true);
  }
}
