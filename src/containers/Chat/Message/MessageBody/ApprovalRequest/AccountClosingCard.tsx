import React, { useState } from 'react';
import BuildMessageCard, { BuildMessageCardChip } from '../BuildMessageCard';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import ErrorBoundary from '~/components/ErrorBoundary';
import { useAppContext } from '~/contexts';
import { bodyClass } from './ParentReplyCard';

// An account being closed (twinkle-api controllers/user/services/closingNews.ts).
// Nothing is erased from here: Mikey can stop it, or settle two parents who
// don't agree.
export interface AccountClosing {
  username: string;
  xp: number;
  coins: number;
  apps: number;
  state: 'asked' | 'closing' | 'review' | 'stopped';
  eraseAt: number;
  askedBy: string | null;
  otherParents: string[];
}

const CHIPS = { asked: 'Waiting', closing: 'Closing', review: 'Your call', stopped: 'Answered' };

export default function AccountClosingCard({
  closing,
  requestId,
  onAnswered,
  onChanged
}: {
  closing: AccountClosing;
  requestId: number;
  onAnswered: (status: string) => void;
  // the family changed it meanwhile
  onChanged: () => void;
}) {
  const answer = useAppContext((v) => v.requestHelpers.answerAccountClosing);
  const [submitting, setSubmitting] = useState<'close' | 'keep' | null>(null);
  const [failed, setFailed] = useState('');
  const { state, username, xp, coins, apps, askedBy, otherParents } = closing;
  const open = state === 'closing' || state === 'review';
  const others = otherParents.join(', ');
  const date = new Date(closing.eraseAt * 1000).toLocaleDateString('en-US', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric' });

  return (
    <ErrorBoundary componentPath="Chat/Message/ApprovalRequest/AccountClosingCard">
      <BuildMessageCard
        bannerIcon="user"
        bannerText="From a parent"
        title={state === 'review' ? `Should ${username} be deleted?` : `Delete ${username}’s account`}
        chips={
          <BuildMessageCardChip icon={open ? 'clock' : 'check'} muted={!open}>
            {CHIPS[state]}
          </BuildMessageCardChip>
        }
        actions={
          open ? (
            <>
              <GameCTAButton variant="success" size="md" loading={submitting === 'keep'} disabled={!!submitting} onClick={() => handleAnswer(false)}>
                Keep the account
              </GameCTAButton>
              {state === 'review' ? (
                <GameCTAButton variant="neutral" size="md" loading={submitting === 'close'} disabled={!!submitting} onClick={() => handleAnswer(true)}>
                  Close it
                </GameCTAButton>
              ) : null}
            </>
          ) : null
        }
      >
        <div className={bodyClass}>
          {state === 'closing' ? (
            <p>
              {askedBy || 'A parent who is no longer connected'} asked for this. Nobody can sign in to it now. It comes back to you on {date}, before anything is deleted.
            </p>
          ) : null}
          {state === 'review' ? (
            <p>
              {askedBy || 'One parent'} asked for it, and {others || 'the other parent'} stopped it. The account works as usual until you decide. Closing it still leaves 30 days to undo.
            </p>
          ) : null}
          {state === 'closing' && others ? <p>The other parent, {others}, was told and can stop it.</p> : null}
          {open ? (
            <p>
              On it: {xp.toLocaleString()} XP, {coins.toLocaleString()} Coins, {apps.toLocaleString()} {apps === 1 ? 'app' : 'apps'}.
            </p>
          ) : (
            <p>Nothing to do here any more.</p>
          )}
          {failed ? <p role="alert">{failed}</p> : null}
        </div>
      </BuildMessageCard>
    </ErrorBoundary>
  );

  async function handleAnswer(close: boolean) {
    setSubmitting(close ? 'close' : 'keep');
    setFailed('');
    try {
      onAnswered(await answer({ itemId: requestId, close }));
    } catch (error: any) {
      console.error('Could not answer about the account:', error);
      setFailed(error?.message || 'That didn’t go through. Try again.');
      onChanged();
    } finally {
      setSubmitting(null);
    }
  }
}
