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
  // a former student's answers come as one line (reasonFromParts): each on its own
  const lines = (
    option.parts ? (reason.detail || '').split(' · ') : [reason.detail]
  )
    .filter(Boolean)
    .map((text) => {
      const name = option.parts
        ? option.parts.find((part) => text.startsWith(`${part.name}: `))?.name
        : option.detailName;
      return {
        name,
        text: option.parts && name ? text.slice(name.length + 2) : text
      };
    });
  return (
    <div className={answerClass}>
      <p>
        They say: <b>“{option.title}”</b>
      </p>
      {lines.map(({ name, text }, index) => (
        <p key={index}>
          {name && `${name}: `}
          <b>{text}</b>
        </p>
      ))}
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
