import React from 'react';
import { Color } from '~/constants/css';
import { getAge } from '~/helpers';
import SignupReasonAnswer from '~/components/SignupReasonAnswer';
import type { SignupReason } from '~/helpers/signupReason';

export default function Dob({
  content,
  signupReason
}: {
  content: string;
  signupReason: SignupReason | null;
}) {
  return (
    <div>
      <SignupReasonAnswer reason={signupReason} />
      <p
        style={{
          color: Color.black(),
          fontWeight: 'bold',
          fontSize: '1.6rem'
        }}
      >
        {content}
      </p>
      <p style={{ fontSize: '1.2rem', color: Color.darkerGray() }}>
        ({getAge(content)} years old)
      </p>
    </div>
  );
}
