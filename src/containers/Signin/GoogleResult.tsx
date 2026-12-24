import React from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import { bodyClass, linkButtonClass } from './SignUpForm/stepStyles';
import { useSignupVoice } from './signupVoice';

// After Google sign-in: pick between several linked accounts, or make a new
// one when no account uses that Google email.
export default function GoogleResult({
  candidates,
  noAccountEmail,
  loading,
  onPick,
  onCreate,
  onReset
}: {
  candidates: Array<{ id: number; username: string }>;
  noAccountEmail?: string;
  loading: boolean;
  onPick: (userId: number) => void;
  onCreate: () => void;
  onReset: () => void;
}) {
  const { say } = useSignupVoice();
  return (
    <div className={boxClass}>
      {candidates.length > 0 ? (
        <>
          <p className={bodyClass}>
            <b>{say('Choose your account', '계정을 선택해 주세요')}</b>
          </p>
          {candidates.map((candidate) => (
            <Button
              key={candidate.id}
              variant="outline"
              color="neutral"
              tone="raised"
              stretch
              loading={loading}
              style={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}
              onClick={() => onPick(candidate.id)}
            >
              {candidate.username}
            </Button>
          ))}
        </>
      ) : (
        <>
          <p className={bodyClass}>
            {say('No account is linked to ', '아직 연결된 계정이 없습니다: ')}
            <b>{noAccountEmail}</b>
            {say(' yet.', '')}
          </p>
          <Button stretch onClick={onCreate}>
            {say('Create an account', '계정 만들기')}
          </Button>
        </>
      )}
      <button
        type="button"
        disabled={loading}
        onClick={onReset}
        className={linkButtonClass}
      >
        {say('Use a different Google account', '다른 Google 계정 사용하기')}
      </button>
    </div>
  );
}

const boxClass = css`
  display: flex;
  flex-direction: column;
  gap: calc(10 * var(--px));
  padding: calc(16 * var(--px));
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: var(--tw-radius-lg, 16px);
  background: var(--tw-well, #f8fafc);
`;
