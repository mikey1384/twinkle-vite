import React from 'react';
import Icon from '~/components/Icon';
import { mobileMaxWidth } from '~/constants/css';
import { css } from '@emotion/css';

export default function EnoughKarmaInstructions({
  requiredKarmaPoints
}: {
  requiredKarmaPoints: number;
}) {
  return (
    <div
      className={css`
        width: 68%;
        max-width: 52rem;
        padding: 1.8rem 2rem;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 12px;
        text-align: center;
        @media (max-width: ${mobileMaxWidth}) {
          width: 92%;
          padding: 1.5rem 1.4rem;
        }
      `}
    >
      <div
        className={css`
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.35rem 1rem;
          border-radius: 9999px;
          background: #eaf8eb;
          border: 1px solid #bbf7d0;
          color: #15803d;
          font-size: 1.35rem;
          font-weight: 700;
          margin-bottom: 1.2rem;
        `}
      >
        <Icon icon="unlock" />
        <span>Ready to unlock</span>
      </div>
      <p style={{ lineHeight: 1.65 }}>
        You have earned the <b>{requiredKarmaPoints} Karma Points</b> needed to
        unlock <b>Change Username</b>!
      </p>
      <p style={{ marginTop: '2rem', lineHeight: 1.65 }}>
        Open{' '}
        <a
          style={{
            fontWeight: 700,
            color: 'var(--tw-accent-ink, #2563eb)'
          }}
          href="/settings"
          target="_blank"
          rel="noopener noreferrer"
        >
          Settings
        </a>
        , press the green{' '}
        <span style={{ color: '#15803d', fontWeight: 700 }}>
          <Icon icon="unlock" /> Unlock
        </span>{' '}
        button on <b>Change Username</b> (labeled <b>Ready to unlock</b>), then
        come back here to collect your reward.
      </p>
    </div>
  );
}
