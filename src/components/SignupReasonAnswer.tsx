import React from 'react';
import { css } from '@emotion/css';
import { findSignupReason, type SignupReason } from '~/helpers/signupReason';

// On the birthdate approval card: the member's own answer to "What brings you
// to Twinkle?". Nobody checked it, so it is worded as what they say.
export default function SignupReasonAnswer({
  reason
}: {
  reason?: SignupReason | null;
}) {
  const option = findSignupReason(reason?.choice);
  if (!reason || !option) return null;
  return (
    <div className={answerClass}>
      <p>
        They say: <b>“{option.title}”</b>
      </p>
      {reason.detail && (
        <p>
          {option.detailName}: <b>{reason.detail}</b>
        </p>
      )}
    </div>
  );
}

const answerClass = css`
  max-width: calc(440 * var(--px));
  margin: 0 auto calc(12 * var(--px));
  padding: 0 calc(12 * var(--px));
  font-size: 1.5rem;
  line-height: 1.5;
  color: var(--tw-body, #334155);
  overflow-wrap: anywhere;
  b {
    color: var(--tw-ink, #0f172a);
  }
`;
