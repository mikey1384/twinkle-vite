import React, { useState } from 'react';
import BuildMessageCard, { BuildMessageCardChip } from '../BuildMessageCard';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import Button from '~/components/Button';
import ErrorBoundary from '~/components/ErrorBoundary';
import { freeDay } from '~/containers/ParentDashboard/hagwonCopy';
import { useAppContext } from '~/contexts';
import { bodyClass } from './ParentReplyCard';

// Students whose 14 free days end soon because their branch hasn't confirmed
// them (twinkle-api controllers/user/services/hagwonEndings.ts).
export interface HagwonEnding {
  open: boolean;
  students: {
    userId: number;
    username: string;
    branch: string;
    until: number;
    // their parent asked the branch, and when anyone there last opened a list
    askedAt?: number | null;
    staffOpenedAt?: number | null;
    state: 'ending' | 'ended' | 'extended' | 'confirmed' | 'gone';
  }[];
}

const DONE = { ended: 'Ended', extended: '14 more days given', confirmed: 'Branch confirmed', gone: 'No longer waiting' };

export default function HagwonEndingCard({
  ending,
  requestId,
  onAnswered,
  onChanged
}: {
  ending: HagwonEnding;
  requestId: number;
  onAnswered: (status: string) => void;
  // answered elsewhere, or a branch or family said something meanwhile
  onChanged: () => void;
}) {
  const answer = useAppContext((v) => v.requestHelpers.answerHagwonEnding);
  const [submitting, setSubmitting] = useState<number | 'all' | 'no' | null>(null);
  const [failed, setFailed] = useState('');
  const { open, students } = ending;
  const left = students.filter((s) => s.state === 'ending' || s.state === 'ended');

  return (
    <ErrorBoundary componentPath="Chat/Message/ApprovalRequest/HagwonEndingCard">
      <BuildMessageCard
        bannerIcon="school"
        bannerText="Hagwon students"
        title={`Free access ends soon for ${students.length === 1 ? students[0].username : `${students.length} students`}`}
        chips={
          <BuildMessageCardChip icon={open ? 'clock' : 'check'} muted={!open}>
            {open ? 'Ends unless you say so' : 'Done'}
          </BuildMessageCardChip>
        }
        actions={
          open ? (
            <>
              <GameCTAButton variant="success" size="md" loading={submitting === 'all'} disabled={!!submitting} onClick={() => handleAnswer('all')}>
                {left.length > 1 ? `14 more days for all ${left.length}` : '14 more days'}
              </GameCTAButton>
              <GameCTAButton variant="neutral" size="md" loading={submitting === 'no'} disabled={!!submitting} onClick={() => handleAnswer('no')}>
                Let it end
              </GameCTAButton>
            </>
          ) : null
        }
      >
        <div className={bodyClass}>
          <p>You said yes for now, and their branch hasn’t confirmed them. Their accounts stay either way.</p>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {students.map((s) => (
              <li
                key={s.userId}
                style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem 1rem', minHeight: 44 }}
              >
                <span style={{ overflowWrap: 'anywhere' }}>
                  <b>{s.username}</b> · {s.branch} · {s.state === 'ending' ? `ends ${freeDay(s.until, 'en')}` : DONE[s.state]}
                  {s.state === 'ending' || s.state === 'ended' ? (
                    <small style={{ display: 'block', color: 'var(--tw-muted)' }}>
                      {s.askedAt ? `Parent asked the branch on ${freeDay(s.askedAt, 'en')}` : 'Parent hasn’t asked the branch'} ·{' '}
                      {s.staffOpenedAt ? `staff there last opened it ${freeDay(s.staffOpenedAt, 'en')}` : 'no one there has opened it, so our emails may not reach them'}
                    </small>
                  ) : null}
                </span>
                {open && left.length > 1 && left.includes(s) ? (
                  <Button variant="soft" style={{ minHeight: 44 }} loading={submitting === s.userId} disabled={!!submitting} onClick={() => handleAnswer(s.userId)}>
                    14 more days
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
          {failed ? <p role="alert">{failed}</p> : null}
        </div>
      </BuildMessageCard>
    </ErrorBoundary>
  );

  async function handleAnswer(who: number | 'all' | 'no') {
    setSubmitting(who);
    setFailed('');
    try {
      onAnswered(
        await answer({ itemId: requestId, yes: who !== 'no', ...(typeof who === 'number' && { userIds: [who] }) })
      );
    } catch (error: any) {
      console.error('Could not answer about the ending access:', error);
      setFailed(error?.message || 'That didn’t go through. Try again.');
      onChanged();
    } finally {
      setSubmitting(null);
    }
  }
}
