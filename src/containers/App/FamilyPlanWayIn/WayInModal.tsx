import React, { useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import Modal from '~/components/Modal';
import { useAppContext } from '~/contexts';
import { isLumineHost, isTwinkleNetworkHost } from '~/constants/siteBrand';
import { detectSavedParentLang } from '~/containers/ParentDashboard/parentLang';
import { trackEvent } from '~/helpers/analytics';
import {
  askParentPath,
  planFeatureTitle,
  type PlanFeature
} from '~/helpers/familyPlanWayIn';
import { handoffToTwinkleOrigin } from '~/helpers/originHandoff';

export interface WayIn {
  open: boolean;
  canAsk: boolean;
  parentEmailMasked: string | null;
}

const NETWORK = 'https://www.twinkle.network';
// asking runs on twinkle.network only; twin-kle.com carries on there
const asksHere =
  isTwinkleNetworkHost ||
  isLumineHost ||
  /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname);

// Never a price: the child can only ask, and the parent decides on their page.
export default function WayInModal({
  feature,
  wayIn,
  startAsking,
  onHide
}: {
  feature: PlanFeature;
  wayIn: WayIn;
  startAsking: boolean;
  onHide: () => void;
}) {
  const askParent = useAppContext(
    (v) => v.requestHelpers.requestLuminePassParentApproval
  );
  const [step, setStep] = useState<'offer' | 'email' | 'sent'>(
    startAsking && asksHere && wayIn.canAsk ? 'email' : 'offer'
  );
  const [typing, setTyping] = useState(!wayIn.parentEmailMasked);
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [lang, setLang] = useState(detectSavedParentLang);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const title =
    step === 'sent'
      ? 'Sent!'
      : step === 'email'
        ? 'Ask my parent'
        : planFeatureTitle(feature);

  return (
    <Modal isOpen onClose={onHide} title={title} size="sm">
      <div className={bodyClass}>{renderStep()}</div>
    </Modal>
  );

  function renderStep() {
    if (step === 'sent') {
      return (
        <>
          <p role="status">
            We emailed your parent at {sentTo}. When they say yes, it turns on by
            itself.
          </p>
          <Button stretch size="lg" color="success" variant="solid" onClick={onHide}>
            OK
          </Button>
          {free}
        </>
      );
    }
    if (!wayIn.canAsk) {
      return (
        <>
          <p>This isn’t open for your account yet.</p>
          <Button stretch size="lg" color="success" variant="solid" onClick={onHide}>
            OK
          </Button>
          {free}
        </>
      );
    }
    if (step === 'offer') {
      return (
        <>
          <p>
            This comes with the Twinkle Family Membership. A parent can start it
            for you.
          </p>
          <p>It’s free for 14 days, and they don’t need a card.</p>
          <Button
            stretch
            size="lg"
            color="success"
            variant="solid"
            loading={busy}
            onClick={handleAsk}
          >
            Ask my parent
          </Button>
          <Button
            stretch
            size="lg"
            color="neutral"
            variant="ghost"
            onClick={onHide}
          >
            Not now
          </Button>
          {free}
        </>
      );
    }
    return (
      <form onSubmit={handleSend}>
        <p>
          We’ll email your parent. They decide, and nothing starts until they say
          yes.
        </p>
        {typing ? (
          <>
            <label htmlFor="way-in-parent-email">Your parent’s email</label>
            <input
              id="way-in-parent-email"
              type="email"
              autoComplete="off"
              required
              disabled={busy}
              value={email}
              placeholder="parent@example.com"
              onChange={(event) => {
                setEmail(event.target.value);
                setError('');
              }}
            />
          </>
        ) : (
          <>
            <div className="saved">{wayIn.parentEmailMasked}</div>
            <p className="note">The parent email from when you joined</p>
          </>
        )}
        <fieldset disabled={busy}>
          <legend>Language for the email</legend>
          {LANGUAGES.map(([value, label]) => (
            <label key={value} className={lang === value ? 'picked' : ''}>
              <input
                type="radio"
                name="way-in-lang"
                checked={lang === value}
                onChange={() => setLang(value)}
              />
              {label}
            </label>
          ))}
        </fieldset>
        {error ? <p role="alert">{error}</p> : null}
        <Button
          stretch
          size="lg"
          color="success"
          variant="solid"
          type="submit"
          loading={busy}
          disabled={typing && !email.trim()}
        >
          Send it
        </Button>
        {wayIn.parentEmailMasked ? (
          <Button
            stretch
            size="lg"
            color="neutral"
            variant="ghost"
            disabled={busy}
            onClick={() => {
              setTyping(!typing);
              setError('');
            }}
          >
            {typing ? 'Use the saved email' : 'Use another email'}
          </Button>
        ) : null}
      </form>
    );
  }

  async function handleAsk() {
    if (asksHere) {
      setStep('email');
      return;
    }
    if (busy) return;
    setBusy(true);
    const nextPath = askParentPath(feature);
    const handedOff = await handoffToTwinkleOrigin({
      targetOrigin: NETWORK,
      nextPath
    });
    if (!handedOff) window.location.assign(`${NETWORK}${nextPath}`);
  }

  async function handleSend(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await askParent({
        ...(typing ? { payerEmail: email.trim() } : { useSavedEmail: true }),
        lang
      });
      if (result?.status === 'awaiting_admin') {
        // nobody looks at these, so don't say someone will
        setTyping(true);
        setError(
          'We can’t send it to that email. Try another email your parent uses.'
        );
      } else if (result?.approvalEmailSent || result?.billingLinkSent) {
        setSentTo(
          result.payerEmailMasked ||
            (typing ? email.trim() : wayIn.parentEmailMasked)
        );
        setStep('sent');
        trackEvent('pass_parent_request', {
          tier: 'founding_50',
          audience: 'public'
        });
      } else {
        setError('We couldn’t send it. Please try again.');
      }
    } catch (err: any) {
      setError(err?.message || 'We couldn’t send it. Please try again.');
    } finally {
      setBusy(false);
    }
  }
}

const LANGUAGES = [
  ['ko', 'Korean'],
  ['en', 'English']
] as const;

const free = (
  <div className="free">
    <b>Already free for you:</b> games, word practice, and chatting with Zero and
    Ciel.
  </div>
);

const bodyClass = css`
  width: 100%;
  padding: 0.6rem 0.8rem;
  font-size: 1.7rem;
  line-height: 1.5;
  color: #334155;
  p {
    margin: 0 0 1.4rem;
  }
  button {
    margin-top: 1rem;
  }
  label {
    display: block;
    font-weight: 700;
    margin-bottom: 0.6rem;
  }
  input[type='email'],
  .saved {
    width: 100%;
    box-sizing: border-box;
    padding: 1.3rem 1.4rem;
    font-size: 1.7rem;
    border-radius: 1rem;
  }
  input[type='email'] {
    margin-bottom: 0.8rem;
    border: 1px solid #64748b;
  }
  .saved {
    font-weight: 700;
    overflow-wrap: anywhere;
    border: 2px solid #28b62c;
    background: #eaf8eb;
  }
  .note {
    margin: 0.8rem 0;
    font-size: 1.5rem;
    color: #64748b;
  }
  fieldset {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.8rem;
    margin: 0.8rem 0 0.4rem;
    padding: 0;
    border: 0;
  }
  legend {
    padding: 0;
    margin-bottom: 0.6rem;
    font-weight: 700;
  }
  fieldset label {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    margin: 0;
    padding: 1rem 1.2rem;
    border: 2px solid #cbd5e1;
    border-radius: 1rem;
    cursor: pointer;
  }
  fieldset label.picked {
    border-color: #28b62c;
    background: #eaf8eb;
  }
  fieldset input {
    margin: 0;
    width: 1.8rem;
    height: 1.8rem;
    accent-color: #1e8e22;
  }
  p[role='alert'] {
    margin: 1rem 0 0;
    color: #b91c1c;
  }
  .free {
    margin-top: 2rem;
    padding: 1.4rem 1.6rem;
    border-radius: 1.2rem;
    background: #f1f5f9;
    font-size: 1.5rem;
  }
`;
