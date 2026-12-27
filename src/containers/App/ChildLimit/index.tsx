import React from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import TwinkleLogo from '~/containers/App/Header/TwinkleLogo';
import { mobileMaxWidth } from '~/constants/css';
import type { ChildLimitNow } from './useChildLimit';

const at = (seconds: number) =>
  new Date(seconds * 1000).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

const whose = (now: ChildLimitNow) => {
  const names = now.limits.filter((item) => item.on).map((item) => item.parentName);
  return names.join(' and ');
};

// Before the end and in the last few minutes: a note, never in the way.
export function ChildLimitNote({ now }: { now: ChildLimitNow }) {
  const { phase, reason, closesAt } = now.state;
  if ((phase !== 'soon' && phase !== 'finishing') || !closesAt) return null;
  return (
    <div className={note} role="status">
      <b>{phase === 'soon' ? (reason === 'bedtime' ? 'Almost bedtime' : 'Almost time') : 'Time to finish up'}</b>
      <span>
        {phase === 'soon'
          ? `Twinkle time ends at ${at(closesAt)}.`
          : `Finish your game or message. Twinkle closes at ${at(closesAt)}.`}
      </span>
    </div>
  );
}

// The whole site once time is up.
export default function ChildLimitPage({
  now,
  help,
  onLogout
}: {
  now: ChildLimitNow;
  help?: React.ReactNode;
  onLogout: () => void;
}) {
  const { reason, opensAt } = now.state;
  const bedtime = reason === 'bedtime';
  return (
    <main className={page}>
      <section>
        <TwinkleLogo alwaysVisible linkHome={false} style={{ width: 'auto', height: 'auto' }} />
        <h1>{bedtime ? 'Good night! See you in the morning' : 'That’s all for today. See you tomorrow!'}</h1>
        <p>Everything you did is saved.{opensAt ? ` Twinkle opens again at ${at(opensAt)}${bedtime ? '' : ', a new day'}.` : ''}</p>
        <p className="who">
          {now.decides ? `You agreed to this time with ${whose(now)}.` : `This time was set by ${whose(now)}. If it doesn’t feel right, talk with them about it.`}
        </p>
        {help}
        <div>
          <Button variant="ghost" onClick={onLogout}>Log out</Button>
        </div>
      </section>
    </main>
  );
}

const note = css`
  position: fixed;
  z-index: 100000;
  left: 50%;
  top: calc(env(safe-area-inset-top, 0px) + 1rem);
  transform: translateX(-50%);
  max-width: calc(100vw - 2rem);
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.2rem 1rem;
  padding: 0.9rem 1.8rem;
  border-radius: 1.6rem;
  border: 1px solid var(--ui-border);
  background: #fff;
  color: #1e293b;
  font-size: 1.5rem;
  line-height: 1.4;
  text-align: center;
  pointer-events: none;
`;

const page = css`
  min-height: 100%;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding: 10vh 2rem 4rem;
  > section {
    width: 100%;
    max-width: 56rem;
    background: #fff;
    border: 1px solid var(--ui-border);
    border-radius: 1.6rem;
    padding: 3.2rem;
    font-size: 1.7rem;
    line-height: 1.6;
  }
  h1 {
    font-size: 2.6rem;
    line-height: 1.3;
    margin: 2.4rem 0 1.2rem;
  }
  p {
    margin: 0 0 1.2rem;
    overflow-wrap: anywhere;
  }
  .who {
    color: #64748b;
  }
  section > div:last-child {
    margin-top: 2.4rem;
  }
  @media (max-width: ${mobileMaxWidth}) {
    padding: 2rem 1.2rem;
    > section {
      padding: 2.2rem 1.8rem;
    }
  }
`;
