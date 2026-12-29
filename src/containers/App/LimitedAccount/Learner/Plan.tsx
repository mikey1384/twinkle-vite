import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import { useAppContext, useKeyContext } from '~/contexts';
import { messageOf } from './shared';
import type { LearnerPlan } from './types';

// word for word what the server keeps (twinkle-api helpers/learnerPay.ts)
const CONSENT =
  'I’m 19 or older, the card is in my name, and I agree to Stage5 Tools LLC’s terms and privacy notice. I can get my first payment back in full within 7 days if I haven’t used it yet.';
const CONFIRMING_MS = 3000;
const CONFIRMING_TRIES = 20;

// Paying for Lumine, on their app page. It opens more building and never the
// community. Stripe has its own pages for the card, the receipts and ending it.
export default function Plan({ onPaid }: { onPaid: () => void }) {
  const requests = useAppContext((v) => v.requestHelpers);
  const verifiedEmail = useKeyContext((v) => v.myState.verifiedEmail);
  const [plan, setPlan] = useState<LearnerPlan | null>(null);
  const [asking, setAsking] = useState(false);
  const [email, setEmail] = useState(verifiedEmail || '');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');
  // back from Stripe: its word that it is paid can take a few seconds
  const [confirming, setConfirming] = useState(
    () => new URLSearchParams(window.location.search).get('paid') === '1'
  );

  // the browser's Back from Stripe can show this page as it was left
  useEffect(() => {
    const handleShow = (event: PageTransitionEvent) => {
      if (event.persisted) setBusy(false);
    };
    window.addEventListener('pageshow', handleShow);
    return () => window.removeEventListener('pageshow', handleShow);
  }, []);

  useEffect(() => {
    let gone = false;
    let timer: ReturnType<typeof setTimeout>;
    void look(0);
    return () => {
      gone = true;
      clearTimeout(timer);
    };

    async function look(tries: number) {
      // without an answer the box stays away
      const found = await requests
        .loadLearnerPlan()
        .then((answer: any) => answer?.plan ?? null)
        .catch(() => null);
      if (gone) return;
      setPlan(found);
      if (!confirming) return;
      if (found?.pays) {
        setConfirming(false);
        onPaid();
      } else if (tries < CONFIRMING_TRIES) {
        timer = setTimeout(() => void look(tries + 1), CONFIRMING_MS);
      } else {
        setConfirming(false);
      }
    }
    // once, when the page opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (confirming && !plan?.pays) {
    return <p role="status">Thank you. We’re confirming your payment…</p>;
  }
  if (!plan) return null;
  const price = `$${plan.amountCents / 100} a month`;

  if (plan.pays) {
    const until = plan.paidUntil
      ? new Date(plan.paidUntil * 1000).toLocaleDateString('en-US', {
          month: 'long',
          day: 'numeric'
        })
      : '';
    return (
      <section className={box} aria-label="Your plan">
        <p>
          <b>Paid Lumine, {price}.</b>{' '}
          {plan.late
            ? 'Your last payment didn’t go through. Please check your card.'
            : plan.ending
            ? `It ends on ${until}. Your apps and files stay yours.`
            : until
            ? `Your next payment is on ${until}.`
            : ''}
        </p>
        {plan.here ? (
          <Button
            variant="ghost"
            size="sm"
            loading={busy}
            disabled={busy}
            onClick={() => go(() => requests.manageLearnerPlan())}
          >
            Change card or cancel
          </Button>
        ) : (
          <p>
            Change or cancel it on{' '}
            <a href="https://www.lumine.network/learn/app">lumine.network</a>.
          </p>
        )}
        {renderFailed()}
      </section>
    );
  }

  return (
    <section className={box} aria-label="Paid Lumine">
      <h2>Build more with Lumine</h2>
      <p>
        <b>{price}.</b> Make up to 20 apps, with a battery that fills up again
        every day. You can ask for a public link to an app, and Mikey looks at
        it before saying yes.
      </p>
      <p>
        It opens Lumine only. The rest of Twinkle stays closed, and paying
        doesn’t change that. Cancel any time. Building stops when the month
        ends, and your apps and files stay yours.
      </p>
      {!plan.here ? (
        <p>
          To subscribe, sign in on{' '}
          <a href="https://www.lumine.network/learn/app">lumine.network</a>.
        </p>
      ) : asking ? (
        <form onSubmit={handleSubmit}>
          <label htmlFor="plan-email">Email for receipts</label>
          <input
            id="plan-email"
            type="email"
            required
            maxLength={190}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <label className="agree">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(event) => setAgreed(event.target.checked)}
            />
            <span>{CONSENT}</span>
          </label>
          {renderFailed()}
          <Button
            type="submit"
            color="logoBlue"
            variant="solid"
            loading={busy}
            disabled={busy || !agreed || !email.trim()}
          >
            Continue to payment
          </Button>
        </form>
      ) : (
        <Button
          color="logoBlue"
          variant="soft"
          onClick={() => setAsking(true)}
        >
          Subscribe
        </Button>
      )}
    </section>
  );

  function renderFailed() {
    return failed ? <p role="alert">{failed}</p> : null;
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!busy && agreed && email.trim()) void go(() => requests.startLearnerPlan({ email, agreed }));
  }

  // to a page of Stripe's; the button stays busy while it opens
  async function go(ask: () => Promise<{ url: string }>) {
    setBusy(true);
    setFailed('');
    try {
      const { url } = await ask();
      if (!url) throw new Error('That didn’t open. Please try again.');
      window.location.assign(url);
    } catch (error) {
      setFailed(messageOf(error));
      setBusy(false);
    }
  }
}

const box = css`
  margin-top: 2.4rem;
  padding: 1.8rem 2rem;
  border: 1px solid var(--ui-border);
  border-radius: 1.2rem;
  h2 {
    margin: 0 0 0.6rem;
    font-size: 2rem;
  }
  p {
    margin: 0 0 1rem;
    font-size: 1.6rem;
  }
  form {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.8rem;
  }
  input[type='email'] {
    width: 100%;
    max-width: 42rem;
    padding: 1rem 1.2rem;
    border: 1px solid var(--ui-border);
    border-radius: 0.8rem;
    font-size: 1.7rem;
  }
  .agree {
    display: flex;
    gap: 1rem;
    align-items: flex-start;
    font-size: 1.5rem;
    line-height: 1.5;
    input {
      margin-top: 0.4rem;
      flex-shrink: 0;
    }
  }
`;
