import React from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import { bodyClass, linkButtonClass } from './SignUpForm/stepStyles';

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
  return (
    <div className={boxClass}>
      {candidates.length > 0 ? (
        <>
          <p className={bodyClass}>
            <b>Choose your account</b>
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
            No account is linked to <b>{noAccountEmail}</b> yet.
          </p>
          <Button stretch onClick={onCreate}>
            Create an account
          </Button>
        </>
      )}
      <button
        type="button"
        disabled={loading}
        onClick={onReset}
        className={linkButtonClass}
      >
        Use a different Google account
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
