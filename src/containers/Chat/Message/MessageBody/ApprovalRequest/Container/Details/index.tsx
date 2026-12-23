import React, { useMemo } from 'react';
import Dob from './Dob';
import Mentor from './Mentor';
import RichText from '~/components/Texts/RichText';
import type { SignupReason } from '~/helpers/signupReason';
import { v1 as uuidv1 } from 'uuid';
import { useReplyCardPresentation } from '../../../ReplyCardPresentation';

export default function Details({
  content,
  displayedThemeColor,
  signupReason,
  type,
  messageId
}: {
  content: string;
  displayedThemeColor: string;
  signupReason: SignupReason | null;
  type: string;
  messageId: number;
}) {
  const inReply = useReplyCardPresentation();
  const richTextId = useMemo(() => {
    if (messageId) return messageId;
    return uuidv1();
  }, [messageId]);

  return (
    <div
      style={{
        width: '100%',
        marginTop: inReply ? 0 : '1.5rem',
        lineHeight: 1.7,
        textAlign: 'center'
      }}
    >
      {type === 'dob' && <Dob content={content} signupReason={signupReason} />}
      {type === 'mentor' && <Mentor content={content} />}
      {type === 'meetup' && (
        <RichText
          contentId={richTextId}
          contentType="chat"
          section="main"
          theme={displayedThemeColor}
        >
          {(content || '').trimEnd()}
        </RichText>
      )}
    </div>
  );
}
