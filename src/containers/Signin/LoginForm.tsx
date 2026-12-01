import React, { useState } from 'react';
import Button from '~/components/Button';
import ErrorBoundary from '~/components/ErrorBoundary';
import GoogleAuthButton from '~/components/GoogleAuthButton';
import Input from '~/components/Texts/Input';
import Banner from '~/components/Banner';
import { borderRadius, Color, mobileMaxWidth } from '~/constants/css';
import { stringIsEmpty } from '~/helpers/stringHelpers';
import { getErrorMessage } from '~/helpers/errorMessageHelpers';
import { setAnalyticsUser, trackEvent } from '~/helpers/analytics';
import { useAppContext } from '~/contexts';
import type { SessionInterruption } from '~/helpers/sessionInterruption';
import { css } from '@emotion/css';
const enterYourUsernameLabel = 'Enter your username';
const enterYourPasswordLabel = 'Enter your password';
const iDontHaveAnAccountLabel = `I don't have an account`;
const iForgotMyPasswordLabel = 'I forgot my password';
const logMeInLabel = 'Log me in!';
const yourUsernameAndPasswordLabel = `What's your username and password?`;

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
      <header>
        {sessionInterruption?.title || yourUsernameAndPasswordLabel}
      </header>
      {sessionInterruption ? (
        <Banner color="logoBlue">{sessionInterruption.message}</Banner>
      ) : null}
      {errorMessage && (
        <Banner>
          {typeof errorMessage === 'string'
            ? errorMessage
            : 'Server connection failed. Make sure your internet is connected'}
        </Banner>
      )}
      <main
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: '25vh'
        }}
      >
        <div style={{ width: '100%' }}>
          <div>
            <Input
              name="username"
              value={username}
              onChange={(text) => {
                setErrorMessage('');
                onSetUsername(text);
              }}
              placeholder={enterYourUsernameLabel}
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
          <div style={{ marginTop: '1rem' }}>
            <Input
              name="password"
              value={password}
              onChange={(text) => {
                setErrorMessage('');
                setPassword(text);
              }}
              placeholder={enterYourPasswordLabel}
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
          {googleCandidates.length > 0 && googleIdToken ? (
            <div
              style={{
                marginTop: '1.6rem',
                padding: '1.2rem 1.4rem',
                borderRadius,
                border: '1px solid var(--ui-border)',
                background: 'var(--chat-surface-soft, #f8fafc)',
                textAlign: 'center'
              }}
            >
              <div
                style={{
                  fontWeight: 700,
                  fontSize: '1.5rem',
                  marginBottom: '0.8rem',
                  color: Color.darkerGray()
                }}
              >
                Choose your Twinkle account
              </div>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '0.8rem',
                  justifyContent: 'center'
                }}
              >
                {googleCandidates.map((candidate) => (
                  <Button
                    key={candidate.id}
                    variant="soft"
                    tone="raised"
                    color="logoBlue"
                    loading={loggingIn}
                    onClick={() =>
                      handleGoogleLogin(googleIdToken, candidate.id)
                    }
                  >
                    {candidate.username}
                  </Button>
                ))}
              </div>
            </div>
          ) : googleNoAccount ? (
            <div
              style={{
                marginTop: '1.6rem',
                padding: '1.2rem 1.4rem',
                borderRadius,
                border: '1px solid #f2cc8f',
                background: '#fff8eb',
                color: '#7c4a03',
                fontSize: '1.4rem',
                lineHeight: 1.45,
                textAlign: 'center'
              }}
            >
              <div>
                No Twinkle account is linked to{' '}
                <b>{googleNoAccount.email}</b> yet.
              </div>
              <div
                style={{
                  marginTop: '0.9rem',
                  display: 'flex',
                  justifyContent: 'center',
                  gap: '0.8rem',
                  flexWrap: 'wrap'
                }}
              >
                <Button
                  variant="soft"
                  tone="raised"
                  color="logoBlue"
                  onClick={() => {
                    if (onShowSignupWithGoogleEmail) {
                      onShowSignupWithGoogleEmail(googleNoAccount);
                    } else {
                      onShowSignupForm();
                    }
                  }}
                >
                  Create an account with this email
                </Button>
              </div>
            </div>
          ) : (
            <GoogleAuthButton
              mode="signin"
              disabled={loggingIn}
              onCredential={(idToken) => handleGoogleLogin(idToken)}
              onError={(msg) => setErrorMessage(msg)}
            />
          )}
        </div>
      </main>
      <footer>
        <Button
          className={css`
            margin-right: 1.5rem;
            @media (max-width: ${mobileMaxWidth}) {
              max-width: 30%;
              margin-right: 0;
            }
          `}
          color="blue"
          variant="ghost"
          onClick={onShowForgotPasswordForm}
        >
          {iForgotMyPasswordLabel}
        </Button>
        <Button
          className={css`
            margin-right: 1.5rem;
            @media (max-width: ${mobileMaxWidth}) {
              margin-right: 1rem;
              max-width: 30%;
            }
          `}
          color="orange"
          variant="ghost"
          onClick={onShowSignupForm}
        >
          {iDontHaveAnAccountLabel}
        </Button>
        <Button
          color="blue"
          style={{ fontSize: '2rem' }}
          loading={loggingIn}
          disabled={stringIsEmpty(username) || stringIsEmpty(password)}
          onClick={onSubmit}
        >
          {sessionInterruption ? 'Sign in' : logMeInLabel}
        </Button>
      </footer>
    </ErrorBoundary>
  );

  async function onSubmit() {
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
