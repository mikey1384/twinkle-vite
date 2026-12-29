import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import { useAppContext } from '~/contexts';

// A parent asked to delete a teen's account. From 14 it is theirs to answer, and
// yes takes a second press because it signs them out at once.
export default function MyClosing() {
  const load = useAppContext((v) => v.requestHelpers.loadMyClosing);
  const answer = useAppContext((v) => v.requestHelpers.answerMyClosing);
  const [asked, setAsked] = useState<{ askedAt: number; parentName: string } | null>(null);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => {
    let current = true;
    load()
      .then(({ request }: { request: typeof asked }) => {
        if (current) setAsked(request);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [load]);

  if (!asked) return note ? <p role="status">{note}</p> : null;
  return (
    <section className={box}>
      <h3>{sure ? 'Close your account?' : 'Your parent asked to delete your account'}</h3>
      <p>
        {sure
          ? 'You’ll be signed out right away. For 30 days your parent can bring it back. After that it is deleted for good.'
          : `${asked.parentName} asked if your Twinkle account can be deleted. You decide. Nothing changes unless you say yes.`}
      </p>
      {note ? <p role="alert">{note}</p> : null}
      <div className="row">
        <Button color="logoBlue" variant="solid" disabled={busy} onClick={() => (sure ? setSure(false) : handleAnswer(false))}>
          {sure ? 'Go back' : 'Keep my account'}
        </Button>
        <Button color="red" variant="soft" disabled={busy} onClick={() => (sure ? handleAnswer(true) : setSure(true))}>
          {sure ? 'Yes, close it' : 'Close it'}
        </Button>
      </div>
    </section>
  );

  async function handleAnswer(yes: boolean) {
    if (!asked || busy) return;
    setBusy(true);
    setNote('');
    try {
      await answer({ askedAt: asked.askedAt, yes });
      if (yes) return window.location.reload();
      setAsked(null);
      setNote('Your account stays. We’ll show your parent your answer.');
    } catch (error: any) {
      setNote(error?.message || 'Something went wrong. Please try again.');
      if (error?.code === 'changed') {
        setSure(false);
        await load().then((next: { request: typeof asked }) => setAsked(next.request), () => {});
      }
    } finally {
      setBusy(false);
    }
  }
}

const box = css`
  margin-bottom: 2rem;
  padding-bottom: 2rem;
  border-bottom: 1px solid var(--ui-border);
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.8rem;
  }
`;
