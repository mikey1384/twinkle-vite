import React, { useState } from 'react';
import Button from '~/components/Button';
import ErrorBoundary from '~/components/ErrorBoundary';
import GoogleAuthButton from '~/components/GoogleAuthButton';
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
const iDontHaveAnAccountLabel = `I don't have an account`;
const iForgotMyPasswordLabel = 'I forgot my password';

export default function LoginForm({
  sessionInterruption,
  username,
  onSetUsername,
  onShowForgotPasswordForm,
  onShowSignupForm,
  onShowSignupWithGoogleEmail
}: {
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
  const [loggingIn, setLoggingIn] = useState(false);
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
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
        <StepHeading title={sessionInterruption?.title || 'Welcome back'}>
          {sessionInterruption?.message}
        </StepHeading>
        <div>
          <label htmlFor="login-username">Username</label>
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
            <label htmlFor="login-password">Password</label>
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
              : 'Server connection failed. Make sure your internet is connected'}
          </p>
        )}
        <Button
          size="lg"
          stretch
          loading={loggingIn}
          disabled={stringIsEmpty(username) || stringIsEmpty(password)}
          onClick={onSubmit}
        >
          Log in
        </Button>
        <button
          type="button"
          onClick={onShowForgotPasswordForm}
          className={linkButtonClass}
        >
          {iForgotMyPasswordLabel}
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
              disabled={loggingIn}
              onCredential={(idToken) => handleGoogleLogin(idToken)}
              onError={(msg) => setErrorMessage(msg)}
            />
          )}
      </div>
      <ModalFooter>
        <Button variant="ghost" color="theme" onClick={onShowSignupForm}>
          {iDontHaveAnAccountLabel}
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
      setErrorMessage(
        getErrorMessage(
          error,
          'Server connection failed. Make sure your internet is connected'
        )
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
        )
      );
    } finally {
      setLoggingIn(false);
    }
  }
}
