import React from 'react';
import { css } from '@emotion/css';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import type { BranchCreatorChange } from '~/components/Build/ProjectChannel/types';
import { mobileMaxWidth } from '~/constants/css';

export type BranchSwitchState = 'working' | 'waiting_energy' | 'failed';

// Shown before sending, only when the branch changes something the creator
// made and the note doesn't mention it. Sending is the member's yes.
export default function SuggestionAgreement({
  changes,
  ownerName,
  switching,
  busy,
  onSend,
  onUseCreators,
  onPlay,
  onBack
}: {
  changes: BranchCreatorChange[];
  ownerName: string;
  switching?: BranchSwitchState;
  busy: '' | 'send' | 'switch';
  onSend: () => void;
  onUseCreators: () => void;
  onPlay: () => void;
  onBack: () => void;
}) {
  const isSwitching = switching === 'working' || busy === 'switch';
  const many = changes.length > 1;
  return (
    <div className={wrapClass}>
      <h3>
        Your version changes {many ? 'some things' : 'something'} {ownerName} made
      </h3>
      <ul>
        {changes.map((change) => (
          <li key={change.what}>
            <strong>{change.what}</strong>
            <span>Yours: {change.theirs}</span>
            <span>
              {ownerName}’s: {change.yours}
            </span>
          </li>
        ))}
      </ul>
      {isSwitching ? (
        <p role="status">
          Lumine is switching your branch to {ownerName}’s. This can take a few
          minutes, and your version before this stays in your saved versions.
        </p>
      ) : (
        <p>
          {ownerName} will pick which {many ? 'ones' : 'one'} to keep. If {ownerName}{' '}
          keeps theirs, Lumine will switch your branch to it with your AI Energy.
        </p>
      )}
      {!isSwitching && switching === 'waiting_energy' && (
        <p className={problemClass} role="alert">
          You don’t have enough AI Energy to switch it now. You can still send it.
        </p>
      )}
      {!isSwitching && switching === 'failed' && (
        <p className={problemClass} role="alert">
          Lumine couldn’t switch it this time. Your branch is the same as before.
        </p>
      )}
      <div className={buttonsClass}>
        <GameCTAButton
          variant="logoBlue"
          size="md"
          loading={busy === 'send'}
          disabled={isSwitching || Boolean(busy)}
          onClick={onSend}
        >
          Send suggestion
        </GameCTAButton>
        <GameCTAButton
          variant="neutral"
          size="md"
          loading={isSwitching}
          disabled={isSwitching || Boolean(busy)}
          onClick={onUseCreators}
        >
          Use {ownerName}’s now
        </GameCTAButton>
        <GameCTAButton variant="neutral" size="md" onClick={onPlay}>
          Play it
        </GameCTAButton>
        <button
          type="button"
          className={backClass}
          disabled={Boolean(busy)}
          onClick={onBack}
        >
          Back
        </button>
      </div>
    </div>
  );
}

const wrapClass = css`
  display: flex;
  flex-direction: column;
  gap: 1rem;
  h3 {
    margin: 0;
    color: #172554;
    font-size: 1.7rem;
    font-weight: 700;
    line-height: 1.3;
  }
  ul {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    flex-direction: column;
    padding: 0.9rem 1.1rem;
    border-radius: 10px;
    background: #fff6d8;
    color: #4a3500;
    font-size: 1.4rem;
    line-height: 1.45;
  }
  p {
    margin: 0;
    color: #334155;
    font-size: 1.4rem;
    line-height: 1.5;
  }
`;

const problemClass = css`
  && {
    color: #b91c1c;
  }
`;

const buttonsClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.8rem;
  @media (max-width: ${mobileMaxWidth}) {
    > button {
      flex: 1 1 100%;
    }
  }
`;

const backClass = css`
  min-height: 4.4rem;
  padding: 0 0.8rem;
  border: 0;
  background: none;
  color: #1d4ed8;
  font: inherit;
  font-size: 1.4rem;
  text-decoration: underline;
  cursor: pointer;
  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
`;
