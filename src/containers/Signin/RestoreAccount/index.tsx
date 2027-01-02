import React, { useRef, useState } from 'react';
import { cx } from '@emotion/css';
import BothLanguages from '~/components/BothLanguages';
import Button from '~/components/Button';
import ErrorBoundary from '~/components/ErrorBoundary';
import Input from '~/components/Texts/Input';
import ModalFooter from '~/components/Modal/Footer';
import { useAppContext } from '~/contexts';
import StepHeading from '../StepHeading';
import {
  bodyClass,
  errorClass,
  noteClass,
  pageClass,
  stepClass
} from '../SignUpForm/stepStyles';
import AskMikey from './AskMikey';

interface FoundAccount {
  id: number;
  username: string;
  // masked by the server: this page is signed out (Mikey 2026-10-04: a hidden
  // email is shown to nobody but its owner)
  emailHint?: string;
  verifiedEmailHint?: string;
}
type Step =
  | { at: 'find' }
  | { at: 'choose'; account: FoundAccount }
  | { at: 'ask'; account: FoundAccount }
  | { at: 'sent'; to: string; byEmail?: boolean }
  | { at: 'asked'; to: string };
type Said = [en: string, ko: string];

// Getting back in with a username or an email. Kids, parents and English
// speakers all land here signed out, so everything is in both languages
// (Mikey, 2027-01-02).
export default function RestoreAccount({
  username,
  onShowLoginForm,
  onHide
}: {
  username: string;
  onShowLoginForm: () => void;
  onHide: () => void;
}) {
  const searchUsers = useAppContext((v) => v.requestHelpers.searchUsers);
  const recoverByEmail = useAppContext((v) => v.requestHelpers.recoverByEmail);
  const sendVerificationEmail = useAppContext(
    (v) => v.requestHelpers.sendVerificationEmail
  );
  const [text, setText] = useState(username);
  const [step, setStep] = useState<Step>({ at: 'find' });
  const [busy, setBusy] = useState('');
  const busyRef = useRef(false);
  const [error, setError] = useState<Said | null>(null);
  const done = step.at === 'sent' || step.at === 'asked';

  return (
    <ErrorBoundary componentPath="Signin/RestoreAccount/index">
      <div className={cx(pageClass, stepClass)}>
        {step.at === 'find' ? (
          <>
            <StepHeading
              icon="key"
              title={<BothLanguages en="Find your account" ko="계정을 찾아 드릴게요" />}
            />
            <div>
              <label htmlFor="restore-who">
                <BothLanguages inline en="Username or email" ko="아이디 또는 이메일" />
              </label>
              <Input
                id="restore-who"
                autoFocus
                autoComplete="username"
                autoCapitalize="none"
                value={text}
                onChange={(next: string) => {
                  setError(null);
                  setText(next);
                }}
                onKeyPress={(event: any) => {
                  if (event.key === 'Enter') handleFind();
                }}
              />
            </div>
            <p className={noteClass}>
              <BothLanguages
                en="Forgot your username? Type your email, and we’ll send you every username on it."
                ko="아이디가 기억나지 않으면 이메일을 적어 주세요. 그 이메일로 등록된 아이디를 모두 보내 드려요."
              />
            </p>
          </>
        ) : step.at === 'choose' ? (
          <StepHeading
            icon="envelope"
            title={<BothLanguages en={`Hi, ${step.account.username}!`} ko="어느 이메일로 보낼까요?" />}
          >
            Where should we send the link?
          </StepHeading>
        ) : step.at === 'ask' ? (
          <AskMikey
            account={step.account}
            onAsked={(to) => setStep({ at: 'asked', to })}
          />
        ) : (
          <StepHeading
            icon="check"
            tone="success"
            title={
              step.at === 'sent' ? (
                <BothLanguages en="Check your email" ko="이메일을 확인해 주세요" />
              ) : (
                <BothLanguages en="We got your message" ko="잘 받았어요" />
              )
            }
          />
        )}
        {step.at === 'choose' ? (
          (['email', 'verifiedEmail'] as const).map((which) => (
            <Button
              key={which}
              size="lg"
              stretch
              variant="soft"
              loading={busy === which}
              disabled={!!busy}
              onClick={() => handleSend(step.account, which)}
            >
              {which === 'email'
                ? step.account.emailHint
                : step.account.verifiedEmailHint}
            </Button>
          ))
        ) : null}
        {step.at === 'sent' ? (
          <>
            <p className={bodyClass}>
              {step.byEmail ? (
                <BothLanguages
                  en={
                    <>
                      If <b>{step.to}</b> has a Twinkle account, your username
                      and a link to choose a new password are on the way.
                    </>
                  }
                  ko="이 이메일로 등록된 계정이 있으면, 아이디와 새 비밀번호를 정하는 링크를 보내 드렸어요."
                />
              ) : (
                <BothLanguages
                  en={
                    <>
                      We sent a link to <b>{step.to}</b>. Use it to choose a new
                      password.
                    </>
                  }
                  ko="새 비밀번호를 정하는 링크를 보내 드렸어요."
                />
              )}
            </p>
            <p className={noteClass}>
              <BothLanguages
                en="The link works for 15 minutes. If you don’t see the email, look in your spam folder."
                ko="링크는 15분 동안 쓸 수 있어요. 메일이 안 보이면 스팸함도 확인해 주세요."
              />
            </p>
          </>
        ) : step.at === 'asked' ? (
          <p className={bodyClass}>
            <BothLanguages
              en={
                <>
                  A person will check it and write to <b>{step.to}</b>.
                </>
              }
              ko="담당자가 직접 확인하고 이 이메일로 답장해 드릴게요."
            />
          </p>
        ) : null}
        {error ? (
          <p role="alert" className={errorClass}>
            <BothLanguages en={error[0]} ko={error[1]} />
          </p>
        ) : null}
        {step.at === 'find' ? (
          <Button
            size="lg"
            stretch
            loading={busy === 'find'}
            disabled={!text.trim() || !!busy}
            onClick={handleFind}
          >
            <BothLanguages inline en="Continue" ko="계속" />
          </Button>
        ) : null}
      </div>
      <ModalFooter>
        {step.at === 'choose' || step.at === 'ask' ? (
          <Button
            variant="ghost"
            color="theme"
            disabled={!!busy}
            onClick={() => {
              setError(null);
              setStep({ at: 'find' });
            }}
          >
            <BothLanguages inline en="Back" ko="뒤로" />
          </Button>
        ) : (
          <Button
            variant="ghost"
            color="theme"
            onClick={done ? onHide : onShowLoginForm}
          >
            {done ? (
              <BothLanguages inline en="Close" ko="닫기" />
            ) : (
              <BothLanguages inline en="Back to log in" ko="로그인으로" />
            )}
          </Button>
        )}
      </ModalFooter>
    </ErrorBoundary>
  );

  async function run(name: string, work: () => Promise<void>) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(name);
    setError(null);
    try {
      await work();
    } catch (failure: any) {
      setError(
        failure?.status === 429 || failure?.response?.status === 429
          ? [
              'Too many tries. Please wait a few minutes.',
              '너무 여러 번 시도했어요. 몇 분 뒤에 다시 해 주세요.'
            ]
          : [
              'That didn’t go through, so no email was sent. Please try again.',
              '연결이 잘 안 되어 메일을 보내지 못했어요. 다시 시도해 주세요.'
            ]
      );
    } finally {
      busyRef.current = false;
      setBusy('');
    }
  }

  function handleFind() {
    const who = text.trim();
    if (!who) return;
    return run('find', async () => {
      if (who.includes('@')) {
        await recoverByEmail(who);
        return setStep({ at: 'sent', to: who, byEmail: true });
      }
      const users = (await searchUsers(who)) || [];
      const account = users.find(
        (user: any) => user.username?.toLowerCase() === who.toLowerCase()
      );
      if (!account) {
        return setError([
          'We can’t find that username. Try your email.',
          '그 아이디를 찾지 못했어요. 이메일로 찾아 보세요.'
        ]);
      }
      if (account.banned?.all) {
        return setError([
          'This account is banned.',
          '이용이 정지된 계정이에요.'
        ]);
      }
      if (account.emailHint && account.verifiedEmailHint) {
        return setStep({ at: 'choose', account });
      }
      if (!account.emailHint && !account.verifiedEmailHint) {
        return setStep({ at: 'ask', account });
      }
      await sendTo(account, account.emailHint ? 'email' : 'verifiedEmail');
    });
  }

  function handleSend(account: FoundAccount, which: 'email' | 'verifiedEmail') {
    return run(which, () => sendTo(account, which));
  }

  async function sendTo(
    account: FoundAccount,
    which: 'email' | 'verifiedEmail'
  ) {
    await sendVerificationEmail({
      which,
      userId: account.id,
      isPasswordReset: true
    });
    setStep({
      at: 'sent',
      to:
        (which === 'email' ? account.emailHint : account.verifiedEmailHint) ||
        ''
    });
  }
}
