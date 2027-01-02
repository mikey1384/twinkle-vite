import React, { useState } from 'react';
import Button from '~/components/Button';
import ErrorBoundary from '~/components/ErrorBoundary';
import GoogleAuthButton from '~/components/GoogleAuthButton';
import { GuestWords } from '~/components/BothLanguages';
import Input from '~/components/Texts/Input';
import ModalFooter from '~/components/Modal/Footer';
import GoogleResult from './GoogleResult';
import StepHeading from './StepHeading';
import {
  errorClass,
  linkButtonClass,
  pageClass,
  stepClass
} from './SignUpForm/stepStyles';
import { stringIsEmpty } from '~/helpers/stringHelpers';
import { getErrorMessage } from '~/helpers/errorMessageHelpers';
import { setAnalyticsUser, trackEvent } from '~/helpers/analytics';
import { useAppContext } from '~/contexts';
import type { SessionInterruption } from '~/helpers/sessionInterruption';
import { cx } from '@emotion/css';
import { useSaidError, useSignupVoice } from './signupVoice';

const OFFLINE =
  'Server connection failed. Make sure your internet is connected';
const OFFLINE_KO = '연결하지 못했습니다. 인터넷 연결을 확인해 주세요.';

export default function LoginForm({
  asChild,
  sessionInterruption,
  username,
  onSetUsername,
  onShowForgotPasswordForm,
  onShowSignupForm,
  onShowSignupWithGoogleEmail
}: {
  // a parent came from their own page to log in to their child's account
  asChild?: boolean;
  sessionInterruption?: SessionInterruption | null;
  username: string;
  onSetUsername: (username: string) => void;
  onShowForgotPasswordForm: () => any;
  onShowSignupForm: () => void;
  onShowSignupWithGoogleEmail?: (params: {
    email: string;
    givenName?: string;
    familyName?: string;
  }) => void;
}) {
  const onLogin = useAppContext((v) => v.user.actions.onLogin);
  const login = useAppContext((v) => v.requestHelpers.login);
  const loginWithGoogle = useAppContext(
    (v) => v.requestHelpers.loginWithGoogle
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  // Korean for parents who came from their own page
  const { lang, both, say } = useSignupVoice();
  const [loggingIn, setLoggingIn] = useState(false);
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useSaidError();
  const [googleIdToken, setGoogleIdToken] = useState<string | null>(null);
  const [googleCandidates, setGoogleCandidates] = useState<
    Array<{ id: number; username: string; profilePicUrl?: string | null }>
  >([]);
  const [googleNoAccount, setGoogleNoAccount] = useState<{
    email: string;
    givenName?: string;
    familyName?: string;
  } | null>(null);

  return (
    <ErrorBoundary componentPath="Signin/LoginForm">
      <div className={cx(pageClass, stepClass)}>
        <StepHeading
          title={
            sessionInterruption?.title ||
            (asChild ? (
              say('Log in as your child', '자녀 계정으로 로그인')
            ) : both ? (
              <GuestWords en="Welcome back" ko="다시 오셨군요, 반갑습니다" />
            ) : (
              say('Welcome back', '다시 오셨군요, 반갑습니다')
            ))
          }
        >
          {sessionInterruption?.message ||
            (asChild
              ? say(
                  'Use the password you chose for your child.',
                  '자녀 계정을 만들 때 정하신 비밀번호를 입력해 주세요.'
                )
              : null)}
        </StepHeading>
        <div>
          <label htmlFor="login-username">{say('Username', '아이디')}</label>
          <Input
            id="login-username"
            autoFocus={!username}
            autoComplete="username"
            name="username"
            value={username}
            onChange={(text) => {
              setErrorMessage('');
              onSetUsername(text);
            }}
            onKeyPress={(event: any) => {
              if (
                !stringIsEmpty(username) &&
                !stringIsEmpty(password) &&
                event.key === 'Enter'
              ) {
                onSubmit();
              }
            }}
          />
        </div>
        <div>
          <label htmlFor="login-password">{say('Password', '비밀번호')}</label>
          <Input
            id="login-password"
            autoFocus={!!username}
            name="password"
            value={password}
            onChange={(text) => {
              setErrorMessage('');
              setPassword(text);
            }}
            type="password"
            onKeyPress={(event: any) => {
              if (
                !stringIsEmpty(username) &&
                !stringIsEmpty(password) &&
                event.key === 'Enter'
              ) {
                onSubmit();
              }
            }}
          />
        </div>
        {errorMessage && (
          <p role="alert" className={errorClass}>
            {typeof errorMessage === 'string'
              ? errorMessage
              : say(OFFLINE, OFFLINE_KO)}
          </p>
        )}
        <Button
          size="lg"
          stretch
          loading={loggingIn}
          disabled={stringIsEmpty(username) || stringIsEmpty(password)}
          onClick={onSubmit}
        >
          {say('Log in', '로그인')}
        </Button>
        <button
          type="button"
          onClick={onShowForgotPasswordForm}
          className={linkButtonClass}
        >
          {both
            ? say('Find my account', '계정 찾기')
            : say(
                'I forgot my username or password',
                '아이디나 비밀번호를 잊으셨습니까?'
              )}
        </button>
        {(googleCandidates.length > 0 && googleIdToken) || googleNoAccount ? (
          <GoogleResult
            candidates={googleIdToken ? googleCandidates : []}
            noAccountEmail={googleNoAccount?.email}
            loading={loggingIn}
            onPick={(userId) => handleGoogleLogin(googleIdToken!, userId)}
            onReset={() => {
              setErrorMessage('');
              setGoogleNoAccount(null);
              setGoogleCandidates([]);
              setGoogleIdToken(null);
            }}
            onCreate={() => {
              if (googleNoAccount && onShowSignupWithGoogleEmail) {
                onShowSignupWithGoogleEmail(googleNoAccount);
              } else {
                onShowSignupForm();
              }
            }}
          />
        ) : (
          <GoogleAuthButton
            mode="signin"
            lang={lang}
            disabled={loggingIn}
            onCredential={(idToken) => handleGoogleLogin(idToken)}
            onError={(msg) => setErrorMessage(msg)}
          />
        )}
      </div>
      <ModalFooter>
        <Button variant="ghost" color="theme" onClick={onShowSignupForm}>
          {say("I don't have an account", '계정이 없습니다')}
        </Button>
      </ModalFooter>
    </ErrorBoundary>
  );

  async function onSubmit() {
    if (loggingIn) return;
    try {
      setLoggingIn(true);
      const data = await login({ username, password });
      onLogin(data);
      onSetUserState({ userId: data.id, newState: data });
      setAnalyticsUser(data);
      trackEvent('login', { method: 'password' });
    } catch (error: any) {
      // the request helpers turn a wrong password into a plain string
      setErrorMessage(
        getErrorMessage(error, OFFLINE),
        typeof error === 'string' || error?.status === 401
          ? '아이디와 비밀번호를 확인해 주세요.'
          : error?.code === 'parent_set_password'
            ? '부모님이 새 비밀번호를 정하셨습니다. 부모님께 새 비밀번호를 여쭤보세요. 부모님이 바꾸신 게 아니라면 선생님께 말씀드리거나 mikey@twin-kle.com으로 알려 주세요.'
            : error?.isTransportError
              ? OFFLINE_KO
              : '로그인하지 못했습니다. 잠시 후 다시 시도해 주세요.'
      );
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleGoogleLogin(idToken: string, selectedUserId?: number) {
    try {
      setLoggingIn(true);
      setErrorMessage('');
      setGoogleNoAccount(null);
      const data = await loginWithGoogle({
        idToken,
        userId: selectedUserId
      });
      if (data?.requiresAccountSelection && Array.isArray(data.accounts)) {
        setGoogleIdToken(idToken);
        setGoogleCandidates(data.accounts);
        return;
      }
      if (data?.noAccount && data?.email) {
        setGoogleCandidates([]);
        setGoogleIdToken(null);
        setGoogleNoAccount({
          email: data.email,
          givenName: data.givenName,
          familyName: data.familyName
        });
        return;
      }
      if (data?.id && data?.token) {
        setGoogleCandidates([]);
        setGoogleIdToken(null);
        onLogin(data);
        onSetUserState({ userId: data.id, newState: data });
        setAnalyticsUser(data);
        trackEvent('login', { method: 'google' });
      }
    } catch (error: any) {
      setErrorMessage(
        getErrorMessage(
          error,
          'Google sign-in failed. Try signing in with your username and password.'
        ),
        'Google로 로그인하지 못했습니다. 아이디와 비밀번호로 로그인해 주세요.'
      );
    } finally {
      setLoggingIn(false);
    }
  }
}
