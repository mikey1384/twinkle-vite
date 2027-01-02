import React, { useEffect, useState } from 'react';
import { uiLang } from '~/ko';
import { css } from '@emotion/css';
import { Link } from 'react-router-dom';
import Button from '~/components/Button';
import TwinkleWorldChoice from '~/components/TwinkleWorldChoice';
import { useAppContext, useKeyContext } from '~/contexts';
import {
  TWINKLE_WORLD_VERSION,
  twinkleWorldCopy,
  type TwinkleWorldPreference
} from '~/helpers/twinkleWorldEmail';
import ItemPanel from './ItemPanel';

export default function TwinkleWorldItem() {
  const userId = useKeyContext((v) => v.myState.userId);
  const verifiedEmail = useKeyContext((v) => v.myState.verifiedEmail);
  // Siblings can share an address. Keep consent and OTP state per account.
  return (
    <Preference
      key={`${userId}:${verifiedEmail || ''}`}
      email={verifiedEmail || ''}
    />
  );
}

function Preference({ email }: { email: string }) {
  const send = useAppContext(
    (v) => v.requestHelpers.sendVerificationOTPEmailForSignup
  );
  const verify = useAppContext(
    (v) => v.requestHelpers.verifyEmailViaOTPForSignup
  );
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState('');
  const load = useAppContext((v) => v.requestHelpers.getTwinkleWorldPreference);
  const save = useAppContext((v) => v.requestHelpers.setTwinkleWorldPreference);
  const username = useKeyContext((v) => v.myState.username);
  const [preference, setPreference] = useState<TwinkleWorldPreference | null>(
    null
  );
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const copy = twinkleWorldCopy(uiLang === 'ko' ? 'ko' : undefined);

  useEffect(() => {
    let active = true;
    load()
      .then((result: TwinkleWorldPreference) => {
        if (!active) return;
        if (validPreference(result)) setPreference(result);
        else setFailed(true);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
    // The request helper is stable. An account or mailbox change remounts us.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  const subscribed = preference?.subscribed;
  const paused = subscribed && !preference?.canSubscribe;
  const eligible = Boolean(preference?.canSubscribe && email);
  const requireAge = !subscribed && preference?.needsAgeConfirmation;
  if (!subscribed && preference?.reason === 'role') return null;

  return (
    <div data-scroll-anchor-id="home-settings:twinkle-world">
      <ItemPanel itemKey="twinkleWorld" itemName="Twinkle World">
        <div className={body} lang={copy.lang} aria-busy={saving}>
          <div>
            <p role="status" className="email-status">
              {failed
                ? copy.error
                : paused
                  ? copy.deliveryPaused
                  : preference
                    ? copy.status(preference.subscribed, preference.changedAt)
                    : '…'}
            </p>
            {preference && (
              <>
                {!paused &&
                  (preference.reason !== 'suppressed' || eligible) && (
                    <p>{copy.value}</p>
                  )}
                {subscribed || eligible ? (
                  <p>{copy.terms}</p>
                ) : (preference.reason === 'verify_email' || !email) &&
                  username ? (
                  <Link to={'/users/' + encodeURIComponent(username)}>
                    {copy.verify}
                  </Link>
                ) : (
                  <p>
                    {preference.reason === 'guardian_required'
                      ? copy.guardian
                      : copy.unavailable}
                  </p>
                )}
                {requireAge && eligible && (
                  <TwinkleWorldChoice
                    age
                    checked={ageConfirmed}
                    disabled={saving}
                    onChange={setAgeConfirmed}
                  />
                )}
                {!subscribed && eligible && (
                  <>
                    <p>
                      {copy.destination} <b>{email}</b>
                    </p>
                    {sent && (
                      <div className="email-code">
                        <label>
                          {copy.code}
                          <input
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            value={code}
                            disabled={saving}
                            onChange={(event) => {
                              setProblem('');
                              setCode(
                                event.target.value
                                  .replace(/[^0-9]/g, '')
                                  .slice(0, 6)
                              );
                            }}
                          />
                        </label>
                        <Button
                          variant="ghost"
                          color="logoBlue"
                          disabled={saving}
                          onClick={sendCode}
                        >
                          {copy.resend}
                        </Button>
                      </div>
                    )}
                    {problem && <p role="alert">{problem}</p>}
                  </>
                )}
              </>
            )}
          </div>
          {failed ? (
            <Button
              variant="soft"
              color="logoBlue"
              onClick={() => {
                setFailed(false);
                setAttempt((n) => n + 1);
              }}
            >
              {copy.retry}
            </Button>
          ) : preference && (subscribed || eligible) ? (
            <Button
              variant="soft"
              color={subscribed ? 'darkGray' : 'logoBlue'}
              loading={saving}
              disabled={
                saving ||
                (requireAge && !ageConfirmed) ||
                (sent && code.length !== 6)
              }
              onClick={subscribed || sent ? update : sendCode}
            >
              {subscribed
                ? copy.unsubscribe
                : !sent
                  ? copy.send
                  : preference.needsResubscribeConfirmation
                    ? copy.resubscribe
                    : copy.subscribe}
            </Button>
          ) : null}
        </div>
      </ItemPanel>
    </div>
  );

  async function sendCode() {
    if (!email || !eligible || saving || (requireAge && !ageConfirmed)) return;
    setSaving(true);
    setProblem('');
    setCode('');
    try {
      const result = await send(email);
      if (result?.success) setSent(true);
      else setProblem(copy.sendFailed);
    } catch {
      setProblem(copy.sendFailed);
    } finally {
      setSaving(false);
    }
  }

  async function update() {
    if (!preference?.addressBinding || saving) return;
    const subscribe = !preference.subscribed;
    if (
      subscribe &&
      (!preference.canSubscribe ||
        (preference.needsAgeConfirmation && !ageConfirmed))
    )
      return;
    setSaving(true);
    let emailTicket;
    if (subscribe) {
      try {
        emailTicket = await verify({ email, otp: code, purpose: 'twinkleWorld' });
      } catch {
        // An unavailable verification service cannot authorize a subscription.
      }
      if (!emailTicket) {
        setProblem(copy.invalid);
        setSaving(false);
        return;
      }
    }
    try {
      const result = await save({
        emailTicket,
        subscribe,
        addressBinding: preference.addressBinding,
        ageConfirmed,
        resubscribe: preference.needsResubscribeConfirmation
      });
      if (!validPreference(result) || result.subscribed !== subscribe) {
        throw new Error('Unconfirmed preference');
      }
      setPreference(result);
    } catch {
      // The destination or subscription may have changed. Read the current
      // state on retry instead of replaying consent against a new address.
      setPreference(null);
      setFailed(true);
    } finally {
      setCode('');
      setSent(false);
      setProblem('');
      setAgeConfirmed(false);
      setSaving(false);
    }
  }
}

function validPreference(value: TwinkleWorldPreference) {
  return (
    value?.version === TWINKLE_WORLD_VERSION &&
    typeof value.subscribed === 'boolean' &&
    typeof value.canSubscribe === 'boolean' &&
    (!(value.subscribed || value.canSubscribe) || Boolean(value.addressBinding))
  );
}

const body = css`
  display: flex;
  gap: 1rem 2rem;
  flex-wrap: wrap;
  align-items: center;
  font-size: max(1.4rem, 13px);
  line-height: 1.5;
  word-break: keep-all;
  overflow-wrap: anywhere;
  color: #475569;
  > div {
    flex: 1 1 32rem;
    min-width: 0;
  }
  .email-code {
    display: flex;
    flex-wrap: wrap;
    gap: 0.8rem;
    align-items: flex-end;
    input {
      display: block;
      box-sizing: border-box;
      margin-top: 0.35rem;
      width: 15rem;
      max-width: 100%;
      min-height: max(4.4rem, 44px);
      padding: 0 1rem;
      border: 1px solid #8596ae;
      border-radius: 0.8rem;
      font-size: 16px;
      letter-spacing: 0.18em;
    }
  }
  [role='alert'] {
    color: #aa2634;
  }
  p {
    margin: 0 0 0.5rem;
  }
  .email-status {
    font-weight: 700;
    color: #213454;
  }
  a {
    color: #125fb4;
    text-decoration: underline;
  }
`;
