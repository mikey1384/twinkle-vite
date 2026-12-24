import React, { useEffect, useMemo, useState } from 'react';
import { css } from '@emotion/css';
import GuardianConsent from '~/containers/Signin/SignUpForm/GuardianConsent';
import FriendCodeField from '~/containers/Signin/SignUpForm/MainForm/FriendCodeField';
import { useAppContext } from '~/contexts';
import {
  clearAmbassadorAttribution,
  normalizeReferralCode
} from '~/helpers/ambassadorAttribution';
import { getErrorMessage } from '~/helpers/errorMessageHelpers';
import { isValidUsername } from '~/helpers/stringHelpers';
import {
  getGuardianConsent,
  clearGuardianConsent,
  isGrownUpBirthMonth,
  needsGuardianConsent
} from '~/helpers/signupPasses';
import { readAppPass, removeAppPass, saveAppPass, type StoredAppPass } from './appSignupPass';
import type { SignInLang, SignInText } from './text';

// "Create a free account" in an app's sign-in window (Mikey, 2026-11-25):
// a free Twinkle account in three short steps, with the app's maker as the
// inviter (the app's sign-up pass, twinkle-api POST /user/signup/app):
//   1. birth month and year;
//   2. under 14: a parent's or guardian's approval (the invite sign-up's own
//      step, GuardianConsent, bound to this app's pass);
//   3. username and password.
// A grown-up gets an account for this app only, not a Twinkle one (Mikey,
// 2026-12-24): the server answers with the app's sign-in code instead.
// No email, no passphrase, no student/teacher or branch questions. The pass
// and a guardian request are kept in this browser, so closing the window and
// coming back from the app resumes where it stopped.

type Step = 'birth' | 'guardian' | 'account' | 'noLink';

export default function AppSignUp({
  buildId,
  origin,
  appTitle,
  lang,
  t,
  initialReferralCode = '',
  ambassadorToken = '',
  shareCode = '',
  link = false,
  keepSession = false,
  signin,
  onBack,
  onCreated,
  onAppAccount
}: {
  buildId: number;
  origin: string;
  appTitle: string;
  lang: SignInLang;
  t: SignInText;
  initialReferralCode?: string;
  ambassadorToken?: string;
  shareCode?: string;
  // opened by an app account to link a Twinkle account
  link?: boolean;
  // a parent is signed in here, and stays so whoever this account is for
  keepSession?: boolean;
  signin: { origin: string; codeChallenge: string; returnUrl: string };
  onBack: () => void;
  onCreated: (account: any) => void;
  onAppAccount: (code: { code: string; origin: string; returnUrl: string }) => void;
}) {
  const loadAppSignupPass = useAppContext((v) => v.requestHelpers.loadAppSignupPass);
  const signupFromApp = useAppContext((v) => v.requestHelpers.signupFromApp);
  const [pass, setPass] = useState(() => readAppPass(buildId, origin, shareCode));
  const resumed = pass ? getGuardianConsent(pass.token) : null;
  const [birth, setBirth] = useState<{ birthYear: number; birthMonth: number } | null>(
    resumed ? { birthYear: resumed.birthYear, birthMonth: resumed.birthMonth } : null
  );
  // a grown-up's account is for the app alone: nothing to link
  const stepFor = (value: { birthYear: number; birthMonth: number }): Step =>
    link && isGrownUpBirthMonth(value.birthYear, value.birthMonth) ? 'noLink' : 'account';
  const [step, setStep] = useState<Step>(() =>
    !resumed ? 'birth' : stepFor(resumed) === 'noLink' ? 'noLink' : 'guardian'
  );
  const [consent, setConsent] = useState<{ consentId: number; secret: string } | null>(null);
  const [error, setError] = useState('');
  const grownUp = !!birth && isGrownUpBirthMonth(birth.birthYear, birth.birthMonth);

  useEffect(() => {
    if (pass) return;
    let cancelled = false;
    loadAppSignupPass({ buildId, origin, shareCode: shareCode || undefined })
      .then((data: any) => {
        if (cancelled || !data?.token) return;
        const next: StoredAppPass = {
          token: String(data.token),
          expiresAt: Number(data.expiresAt),
          ...(shareCode ? { shareCode } : {})
        };
        saveAppPass(buildId, origin, next);
        setPass(next);
      })
      .catch(() => {
        if (!cancelled) setError(t.passFailed);
      });
    return () => {
      cancelled = true;
    };
  }, [pass, buildId, origin, shareCode, loadAppSignupPass, t.passFailed]);

  if (step === 'guardian' && pass && birth) {
    return (
      <div className={stepWrapClass}>
        <GuardianConsent
          lang={lang}
          variant="card"
          inviteToken={pass.token}
          birthYear={birth.birthYear}
          birthMonth={birth.birthMonth}
          approvedBody={t.guardianApproved}
          onChangeBirth={() => {
            setBirth(null);
            setStep('birth');
          }}
          onApproved={({ consentId, secret }) => {
            setConsent({ consentId, secret });
            setStep(stepFor(birth));
          }}
        />
      </div>
    );
  }

  if (step === 'noLink') {
    return (
      <div className={formClass}>
        <h3 className={stepTitleClass}>{t.noLinkTitle}</h3>
        <p className={mutedClass}>{t.noLinkBody(appTitle)}</p>
        <button
          type="button"
          onClick={() => {
            // someone else on this device may be the one linking
            setBirth(null);
            setStep('birth');
          }}
          className={secondaryClass}>
          {t.back}
        </button>
      </div>
    );
  }

  if (step === 'account' && pass && birth) {
    return (
      <AccountStep
        t={t}
        lang={lang}
        appOnly={grownUp}
        appTitle={appTitle}
        initialReferralCode={initialReferralCode}
        onBack={() => setStep(consent ? 'guardian' : 'birth')}
        onSubmit={async ({ username, password, email, referralCode }) => {
          let account;
          const cleanCode = normalizeReferralCode(referralCode);
          try {
            account = await signupFromApp({
              invite: pass.token,
              username,
              password,
              email,
              birthYear: birth.birthYear,
              birthMonth: birth.birthMonth,
              guardianConsent: consent || undefined,
              // the server decides who is grown up; never a code to link with
              ...(link ? {} : { signin }),
              keepSession,
              ...(cleanCode ? { referralCode: cleanCode } : {}),
              ...(ambassadorToken ? { ambassadorToken } : {})
            });
          } catch (error: any) {
            // someone on this device said they're under 14 lately: a parent
            // approves first, whatever birth month was given now
            if (error?.code === 'guardian_consent' && !consent) {
              setStep('guardian');
              return;
            }
            throw error;
          }
          removeAppPass(buildId, origin, pass.token);
          if (getGuardianConsent(pass.token)) clearGuardianConsent();
          if (account.appSignin) return onAppAccount(account.appSignin);
          clearAmbassadorAttribution();
          onCreated(account);
        }}
      />
    );
  }

  return (
    <BirthStep
      t={t}
      initial={birth}
      error={error}
      ready={!!pass}
      onBack={onBack}
      onContinue={(value) => {
        setBirth(value);
        if (needsGuardianConsent(value.birthYear, value.birthMonth)) return setStep('guardian');
        setStep(stepFor(value));
      }}
    />
  );
}

function BirthStep({
  t,
  initial,
  error,
  ready,
  onBack,
  onContinue
}: {
  t: SignInText;
  initial: { birthYear: number; birthMonth: number } | null;
  error: string;
  ready: boolean;
  onBack: () => void;
  onContinue: (birth: { birthYear: number; birthMonth: number }) => void;
}) {
  const [year, setYear] = useState(initial ? String(initial.birthYear) : '');
  const [month, setMonth] = useState(initial ? String(initial.birthMonth) : '');
  const years = useMemo(() => {
    const thisYear = new Date().getUTCFullYear();
    return Array.from({ length: 100 }, (_, index) => thisYear - index);
  }, []);
  const isFuture = useMemo(() => {
    if (!year || !month) return false;
    const now = new Date();
    return Number(year) * 12 + Number(month) > now.getUTCFullYear() * 12 + now.getUTCMonth() + 1;
  }, [year, month]);
  const canGo = ready && !!year && !!month && !isFuture;
  return (
    <form
      className={formClass}
      onSubmit={(event) => {
        event.preventDefault();
        if (canGo) onContinue({ birthYear: Number(year), birthMonth: Number(month) });
      }}
    >
      <h3 className={stepTitleClass}>{t.birthTitle}</h3>
      <p className={mutedClass}>{t.birthBody}</p>
      <div className={rowClass}>
        <label className={fieldClass}>
          <span>{t.month}</span>
          <select autoFocus value={month} onChange={(event) => setMonth(event.target.value)}>
            <option value="">{t.chooseMonth}</option>
            {t.months.map((name, index) => (
              <option key={name} value={index + 1}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className={fieldClass}>
          <span>{t.year}</span>
          <select value={year} onChange={(event) => setYear(event.target.value)}>
            <option value="">{t.chooseYear}</option>
            {years.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
      </div>
      {isFuture && <p className={errorClass}>{t.futureBirth}</p>}
      {error && <p className={errorClass}>{error}</p>}
      <button type="submit" disabled={!canGo} className={primaryClass}>
        {t.next}
      </button>
      <button type="button" onClick={onBack} className={secondaryClass}>
        {t.back}
      </button>
      <p className={fineClass}>{t.birthNote}</p>
    </form>
  );
}

function AccountStep({
  t,
  lang,
  appOnly,
  appTitle,
  initialReferralCode,
  onBack,
  onSubmit
}: {
  t: SignInText;
  lang: SignInLang;
  // an account for this app only (a grown-up's)
  appOnly: boolean;
  appTitle: string;
  initialReferralCode: string;
  onBack: () => void;
  onSubmit: (values: {
    username: string;
    password: string;
    email: string;
    referralCode: string;
  }) => Promise<void>;
}) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [referralCode, setReferralCode] = useState(initialReferralCode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <form
      className={formClass}
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy) return;
        const name = username.trim();
        if (!isValidUsername(name)) return setError(t.badUsername);
        if (password.trim().length < 5) return setError(t.shortPassword);
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError(t.badEmail);
        setBusy(true);
        setError('');
        try {
          await onSubmit({ username: name, password, email, referralCode });
        } catch (err) {
          setError(getErrorMessage(err, t.failed));
          setBusy(false);
        }
      }}
    >
      <h3 className={stepTitleClass}>{t.accountTitle}</h3>
      <p className={mutedClass}>{(appOnly ? t.appOnlyBody : t.accountBody)(appTitle)}</p>
      <label className={fieldClass}>
        <span>{t.username}</span>
        <input
          autoFocus
          value={username}
          maxLength={19}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          onChange={(event) => {
            setError('');
            setUsername(event.target.value.replace(/\s/g, ''));
          }}
        />
        <small>{t.usernameHint}</small>
      </label>
      <label className={fieldClass}>
        <span>{t.password}</span>
        <span className={passwordRowClass}>
          <input
            type={showPassword ? 'text' : 'password'}
            value={password}
            autoComplete="new-password"
            onChange={(event) => {
              setError('');
              setPassword(event.target.value);
            }}
          />
          <button type="button" onClick={() => setShowPassword((value) => !value)}>
            {showPassword ? t.hidePassword : t.showPassword}
          </button>
        </span>
        <small>{t.passwordHint}</small>
      </label>
      <label className={fieldClass}>
        <span>{t.email}</span>
        <input type="email" value={email} autoComplete="email" onChange={(event) => setEmail(event.target.value.trim())} />
        <small>{appOnly ? t.emailHint : `${t.emailHint} ${t.emailHintParent}`}</small>
      </label>
      {!appOnly && (
        <FriendCodeField
          value={referralCode}
          onChange={setReferralCode}
          variant="app"
          lang={lang === 'ko' ? 'ko' : 'en'}
        />
      )}
      {error && <p className={errorClass}>{error}</p>}
      <button type="submit" disabled={busy || !username || !password} className={primaryClass}>
        {busy ? t.creating : t.create}
      </button>
      <button type="button" onClick={onBack} disabled={busy} className={secondaryClass}>
        {t.back}
      </button>
      <p className={fineClass}>
        {t.terms.split(t.privacy)[0]}
        <a href="/privacy" target="_blank" rel="noopener noreferrer">
          {t.privacy}
        </a>
        {t.terms.split(t.privacy)[1] || ''}
      </p>
    </form>
  );
}

// The window's own look (SignInCardView): px sizes, so it reads the same on
// twin-kle.com (10px root) and in the preview.
const stepWrapClass = css`
  font-size: 10px;
  text-align: center;
`;
const formClass = css`
  display: flex;
  flex-direction: column;
  gap: 10px;
  text-align: left;
`;
const stepTitleClass = css`
  margin: 4px 0 0;
  font-size: 20px;
  font-weight: 750;
`;
const mutedClass = css`
  margin: 0 0 6px;
  color: #5f6270;
  font-size: 15px;
  line-height: 1.45;
`;
const rowClass = css`
  display: flex;
  gap: 10px;
  > * {
    flex: 1;
  }
`;
const fieldClass = css`
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-weight: 650;
  font-size: 15px;
  select,
  input {
    width: 100%;
    box-sizing: border-box;
    min-height: 46px;
    padding: 10px 12px;
    border: 1px solid #d6d6e0;
    border-radius: 12px;
    background: #fff;
    color: #16161f;
    font: inherit;
    font-weight: 400;
    font-size: 16px;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
    &:focus {
      outline: none;
      border-color: #2f7be0;
      box-shadow: 0 0 0 3px rgba(47, 123, 224, 0.18);
    }
  }
  small {
    font-weight: 400;
    font-size: 13px;
    color: #6b6b7b;
  }
`;
const passwordRowClass = css`
  display: flex;
  gap: 8px;
  button {
    flex: none;
    border: 0;
    border-radius: 12px;
    padding: 0 14px;
    background: #f0f0f6;
    color: #16161f;
    font: inherit;
    font-weight: 650;
    cursor: pointer;
  }
`;
const errorClass = css`
  margin: 0;
  color: #b42318;
  font-size: 14px;
  text-align: center;
`;
const primaryClass = css`
  width: 100%;
  min-height: 50px;
  margin-top: 6px;
  border: 0;
  border-radius: 999px;
  padding: 12px 18px;
  background: #2f7be0;
  color: #fff;
  font: inherit;
  font-weight: 700;
  font-size: 16px;
  cursor: pointer;
  box-shadow: 0 1px 2px rgba(20, 60, 140, 0.25);
  transition: background-color 0.15s ease, box-shadow 0.15s ease;
  &:hover:not(:disabled) {
    background: #2468c4;
    box-shadow: 0 4px 14px rgba(36, 104, 196, 0.3);
  }
  &:focus-visible {
    outline: 3px solid rgba(47, 123, 224, 0.35);
    outline-offset: 2px;
  }
  &:disabled {
    opacity: 0.45;
    cursor: default;
  }
`;
const secondaryClass = css`
  width: 100%;
  min-height: 50px;
  border: 1px solid #cfd3de;
  border-radius: 999px;
  padding: 12px 18px;
  background: #fff;
  color: #14151c;
  font: inherit;
  font-weight: 700;
  font-size: 16px;
  cursor: pointer;
  &:hover:not(:disabled) {
    background: #f6f7fb;
  }
  &:focus-visible {
    outline: 3px solid rgba(47, 123, 224, 0.35);
    outline-offset: 2px;
  }
`;
const fineClass = css`
  margin: 2px 0 0;
  font-size: 13px;
  color: #6b6b7b;
  text-align: center;
  a {
    color: inherit;
  }
`;
