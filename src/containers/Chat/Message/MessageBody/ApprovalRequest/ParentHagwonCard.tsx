import React, { useState } from 'react';
import BuildMessageCard, { BuildMessageCardChip } from '../BuildMessageCard';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import ErrorBoundary from '~/components/ErrorBoundary';
import { useAppContext } from '~/contexts';
import { bodyClass } from './ParentReplyCard';

// A parent says which Twinkle hagwon their child goes to (twinkle-api
// controllers/user/services/parentHagwon.ts). Yes enrolls the child.
export interface ParentHagwon {
  parent: string;
  child: string;
  branch: string;
  enrolledAt: string | null;
  otherParents: { username: string; branch: string | null }[];
  state: 'waiting' | 'confirmed' | 'declined' | 'changed';
}

const CHIPS = { waiting: 'New', confirmed: 'Enrolled', declined: 'Not enrolled', changed: 'Changed since' };

export default function ParentHagwonCard({
  hagwon,
  requestId,
  status,
  onAnswered,
  onChanged
}: {
  hagwon: ParentHagwon;
  requestId: number;
  status: string;
  onAnswered: (status: string) => void;
  // the family said something else meanwhile
  onChanged: () => void;
}) {
  const answerParentHagwon = useAppContext((v) => v.requestHelpers.answerParentHagwon);
  const [submitting, setSubmitting] = useState<'yes' | 'no' | null>(null);
  const [failed, setFailed] = useState('');
  const waiting = status === 'pending' && hagwon.state === 'waiting';

  return (
    <ErrorBoundary componentPath="Chat/Message/ApprovalRequest/ParentHagwonCard">
      <BuildMessageCard
        bannerIcon="school"
        bannerText="From a parent"
        title={`Does ${hagwon.child} go to ${hagwon.branch}?`}
        chips={
          <BuildMessageCardChip icon={waiting ? 'clock' : 'check'} muted={!waiting}>
            {waiting || hagwon.state !== 'waiting' ? CHIPS[hagwon.state] : 'Answered'}
          </BuildMessageCardChip>
        }
        actions={
          waiting ? (
            <>
              <GameCTAButton
                variant="success"
                size="md"
                icon="check"
                loading={submitting === 'yes'}
                disabled={!!submitting}
                onClick={() => handleAnswer(true)}
              >
                Yes for now
              </GameCTAButton>
              <GameCTAButton
                variant="neutral"
                size="md"
                loading={submitting === 'no'}
                disabled={!!submitting}
                onClick={() => handleAnswer(false)}
              >
                No
              </GameCTAButton>
            </>
          ) : null
        }
      >
        <div className={bodyClass}>
          <p>
            {hagwon.parent} says their child {hagwon.child} goes to {hagwon.branch}. Nobody has checked it.
          </p>
          {hagwon.enrolledAt ? <p>Enrolled at {hagwon.enrolledAt} now, so yes moves them.</p> : null}
          {hagwon.otherParents.map((other) => (
            <p key={other.username}>
              The other parent, {other.username}, {other.branch ? `said ${other.branch}` : 'said they don’t go to one'}.
            </p>
          ))}
          {waiting ? <p>Yes gives {hagwon.child} the free full version now and stops any family plan charges. The branch can still say no later.</p> : null}
          {failed ? <p role="alert">{failed}</p> : null}
        </div>
      </BuildMessageCard>
    </ErrorBoundary>
  );

  async function handleAnswer(yes: boolean) {
    setSubmitting(yes ? 'yes' : 'no');
    setFailed('');
    try {
      onAnswered(await answerParentHagwon({ itemId: requestId, yes }));
    } catch (error: any) {
      console.error('Could not answer about the hagwon:', error);
      setFailed(error?.message || 'That didn’t go through. Try again.');
      onChanged();
    } finally {
      setSubmitting(null);
    }
  }
}
