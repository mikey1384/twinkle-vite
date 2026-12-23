import React from 'react';
import { css } from '@emotion/css';
import LabeledFacts from '~/components/LabeledFacts';
import { birthdateFact, signupReasonFacts } from '~/helpers/approvalFacts';
import type { SignupReason } from '~/helpers/signupReason';

export default function Dob({
  username,
  content,
  signupReason
}: {
  username: string;
  content: string;
  signupReason?: SignupReason | null;
}) {
  return (
    <div className={wrapClass}>
      <h3>{username}</h3>
      <LabeledFacts
        facts={[birthdateFact(content), ...signupReasonFacts(signupReason)]}
      />
    </div>
  );
}

const wrapClass = css`
  width: 100%;
  h3 {
    margin: 0 0 calc(12 * var(--px));
    font-size: 2rem;
    font-weight: 900;
  }
`;
