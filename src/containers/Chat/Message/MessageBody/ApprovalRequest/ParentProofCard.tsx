import React, { useState } from 'react';
import BuildMessageCard, { BuildMessageCardChip } from '../BuildMessageCard';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import ErrorBoundary from '~/components/ErrorBoundary';
import { useAppContext } from '~/contexts';
import { bodyClass } from './ParentReplyCard';

// A connected parent without a card asks Mikey to confirm them (twinkle-api
// controllers/user/services/parentProof.ts).
export interface ParentProof {
  child: string;
  parent: string | null;
  open: boolean;
  // he said no, and can still change it to a yes
  refused: boolean;
  approved: boolean;
  childAge: number | null;
  connectedAt: number;
  via: string;
  // null: could not tell
  sameDevice: boolean | null;
  email: string;
  // to an earlier request of theirs
  saidNoBefore: boolean;
}

const HOW: Record<string, string> = {
  made: 'The parent made the child’s account.',
  email: 'Connected because their email matches the address that approved the sign-up.',
  code: 'Connected with a code from the child.',
  name: 'Connected by typing the child’s username.',
  parent: 'Invited by the other parent.'
};

export default function ParentProofCard({
  proof,
  requestId,
  onAnswered,
  onChanged
}: {
  proof: ParentProof;
  requestId: number;
  onAnswered: (status: string) => void;
  // answered elsewhere, or no longer connected
  onChanged: () => void;
}) {
  const answer = useAppContext((v) => v.requestHelpers.answerParentProof);
  const [submitting, setSubmitting] = useState<'yes' | 'no' | null>(null);
  const [failed, setFailed] = useState('');
  const { child, parent, open, refused, saidNoBefore, approved, childAge, connectedAt, via, sameDevice, email } = proof;
  const since = new Date(connectedAt * 1000).toLocaleDateString('en-US', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric' });

  return (
    <ErrorBoundary componentPath="Chat/Message/ApprovalRequest/ParentProofCard">
      <BuildMessageCard
        bannerIcon="user"
        bannerText="From a parent"
        title={`Is ${parent || 'this person'} really ${child}’s parent?`}
        chips={
          <BuildMessageCardChip icon={open ? 'clock' : 'check'} muted={!open}>
            {open ? 'Waiting for you' : approved ? 'Confirmed' : refused ? 'Not confirmed' : 'Answered'}
          </BuildMessageCardChip>
        }
        actions={
          open || refused ? (
            <>
              {open ? (
                <GameCTAButton variant="neutral" size="md" loading={submitting === 'no'} disabled={!!submitting} onClick={() => handleAnswer(false)}>
                  Not confirmed
                </GameCTAButton>
              ) : null}
              <GameCTAButton variant="success" size="md" loading={submitting === 'yes'} disabled={!!submitting} onClick={() => handleAnswer(true)}>
                Confirm parent
              </GameCTAButton>
            </>
          ) : null
        }
      >
        <div className={bodyClass}>
          {open || refused ? (
            <>
              {saidNoBefore ? <p>You said no to an earlier request from them.</p> : null}
              <p>
                No card check. Your yes lets them set {child}’s password, ask to delete the account and invite another parent.
              </p>
              <p>
                {childAge === null ? 'We don’t know the child’s age.' : `The child is ${childAge}.`} {HOW[via] || ''} Connected since {since}.
              </p>
              {sameDevice ? <p>Both accounts were used on the same device. That is normal in a family, and also what a child with two accounts looks like.</p> : null}
              {sameDevice === null ? <p>We couldn’t tell if they share a device.</p> : null}
              <p>{email || 'No confirmed email.'}</p>
            </>
          ) : (
            <p>Nothing to do here any more.</p>
          )}
          {failed ? <p role="alert">{failed}</p> : null}
        </div>
      </BuildMessageCard>
    </ErrorBoundary>
  );

  async function handleAnswer(yes: boolean) {
    setSubmitting(yes ? 'yes' : 'no');
    setFailed('');
    try {
      onAnswered(await answer({ itemId: requestId, yes }));
    } catch (error: any) {
      console.error('Could not answer about the parent:', error);
      setFailed(error?.message || 'That didn’t go through. Try again.');
      onChanged();
    } finally {
      setSubmitting(null);
    }
  }
}
