import React, { useState } from 'react';
import BuildMessageCard from '../BuildMessageCard';
import Button from '~/components/Button';
import { useAppContext } from '~/contexts';
import { bodyClass } from './ParentReplyCard';

type Checker = { username: string; email: boolean };
export interface BranchChecker {
  branch: string;
  username: string;
  name?: string;
  nobody: boolean;
  candidate: Checker | null;
  chosen?: Checker;
}

export default function BranchCheckerCard({
  card,
  requestId,
  status,
  onAnswered,
  onChanged
}: {
  card: BranchChecker;
  requestId: number;
  status: string;
  onAnswered: (status: string) => void;
  onChanged: () => void;
}) {
  const answer = useAppContext((v) => v.requestHelpers.answerBranchChecker);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const waiting = status === 'pending';
  const person = waiting ? card.candidate : card.chosen;
  const username = person?.username || name.trim();

  return (
    <BuildMessageCard bannerIcon="school" bannerText="Hagwon students" title={card.branch}>
      <div className={bodyClass} style={{ overflowWrap: 'anywhere' }}>
        {card.name && (
          <p>
            {card.username} says {card.name} checks students at {card.branch}.
          </p>
        )}
        {card.nobody && <p>Nobody checks students at {card.branch} now.</p>}
        {person && !person.email && <p>{person.username} has no confirmed email address.</p>}
        {waiting ? (
          <>
            {!person && (
              <input
                placeholder="Supermod username"
                aria-label="Supermod username"
                style={{ width: '100%', minHeight: 44 }}
                value={name}
                disabled={busy}
                onChange={(e) => setName(e.target.value)}
              />
            )}
            <Button
              style={{ minHeight: 44, maxWidth: '100%', whiteSpace: 'normal' }}
              variant="solid"
              disabled={busy || !username}
              onClick={() => submit(true)}
            >
              {person ? `Make ${username} the checker` : 'Make checker'}
            </Button>
            <Button style={{ minHeight: 44 }} variant="ghost" disabled={busy} onClick={() => submit(false)}>
              Close
            </Button>
          </>
        ) : (
          <p>
            {card.chosen
              ? `${card.chosen.username} added as checker.`
              : status === 'settled'
                ? 'Withdrawn'
                : status === 'approved'
                  ? 'Approved'
                  : 'Closed'}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </BuildMessageCard>
  );

  async function submit(yes: boolean) {
    setBusy(true);
    setError('');
    try {
      onAnswered((await answer({ itemId: requestId, yes, username })).status);
    } catch (err: any) {
      if (err.response?.status === 409) onChanged();
      else setError(err.response?.data?.error || 'Please try again.');
    } finally {
      setBusy(false);
    }
  }
}
