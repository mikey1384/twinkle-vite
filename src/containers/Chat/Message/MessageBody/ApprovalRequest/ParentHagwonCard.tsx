import React, { useState } from 'react';
import BuildMessageCard, { BuildMessageCardChip } from '../BuildMessageCard';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import ErrorBoundary from '~/components/ErrorBoundary';
import { freeDay } from '~/containers/ParentDashboard/hagwonCopy';
import { useAppContext } from '~/contexts';
import { bodyClass } from './ParentReplyCard';

// A parent says which Twinkle hagwon their child goes to (twinkle-api
// controllers/user/services/parentHagwon.ts). Yes enrolls the child for 14 days,
// and for good once the branch confirms.
export interface ParentHagwon {
  parent: string;
  child: string;
  branch: string;
  enrolledAt: string | null;
  otherParents: { username: string; branch: string | null }[];
  // they answered the Twinkle question; without it Mikey can still say yes anyway
  passphrase?: boolean;
  forNow?: boolean;
  freeUntil?: number | null;
  // an earlier yes ran out: the branch never answered
  ranOutBefore?: boolean;
  state: 'waiting' | 'confirmed' | 'declined' | 'changed' | 'ended';
}

const CHIPS = { waiting: 'New', confirmed: 'Enrolled', declined: 'Not enrolled', changed: 'Changed since', ended: 'Free access ended' };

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
            {hagwon.state === 'confirmed' && hagwon.forNow ? 'Yes for now' : waiting || hagwon.state !== 'waiting' ? CHIPS[hagwon.state] : 'Answered'}
          </BuildMessageCardChip>
        }
        actions={
          waiting ? (
            <>
              <GameCTAButton
                variant={hagwon.passphrase ? 'success' : 'orange'}
                size="md"
                icon="check"
                loading={submitting === 'yes'}
                disabled={!!submitting}
                onClick={() => handleAnswer(true)}
              >
                {hagwon.passphrase ? 'Yes for 14 days' : 'Yes anyway, for 14 days'}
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
            {hagwon.parent} says their child {hagwon.child} goes to {hagwon.branch}.
          </p>
          {waiting ? (
            <>
              <p>{hagwon.passphrase ? '✓ They answered the Twinkle question right.' : '✗ No right answer to the Twinkle question on record.'}</p>
              <p>✗ {hagwon.branch} hasn’t confirmed it.</p>
            </>
          ) : null}
          {waiting && hagwon.ranOutBefore ? <p>You said yes before. It ran out because the branch never answered.</p> : null}
          {hagwon.enrolledAt ? <p>Enrolled at {hagwon.enrolledAt} now, so yes moves them.</p> : null}
          {hagwon.otherParents.map((other) => (
            <p key={other.username}>
              The other parent, {other.username}, {other.branch ? `said ${other.branch}` : 'said they don’t go to one'}.
            </p>
          ))}
          {waiting ? (
            <>
              {hagwon.passphrase ? null : <p>You can wait: free access starts by itself if {hagwon.branch} confirms.</p>}
              <p>
                Yes gives {hagwon.child} the free full version for 14 days and stops any family plan charges. It ends then unless {hagwon.branch} confirms. You’ll get a message at least three days before, with a button for 14 more days.
              </p>
            </>
          ) : null}
          {hagwon.state === 'confirmed' && hagwon.forNow ? (
            <p>
              {hagwon.branch} hasn’t confirmed it yet.{hagwon.freeUntil ? ` Free access ends ${freeDay(hagwon.freeUntil, 'en')} unless it does.` : ''}
            </p>
          ) : null}
          {hagwon.state === 'ended' ? <p>{hagwon.branch} never confirmed, so free access ended. It comes back if the branch says yes.</p> : null}
          {failed ? <p role="alert">{failed}</p> : null}
        </div>
      </BuildMessageCard>
    </ErrorBoundary>
  );

  async function handleAnswer(yes: boolean) {
    setSubmitting(yes ? 'yes' : 'no');
    setFailed('');
    try {
      onAnswered(await answerParentHagwon({ itemId: requestId, yes, anyway: yes && !hagwon.passphrase }));
    } catch (error: any) {
      console.error('Could not answer about the hagwon:', error);
      setFailed(error?.message || 'That didn’t go through. Try again.');
      onChanged();
    } finally {
      setSubmitting(null);
    }
  }
}
