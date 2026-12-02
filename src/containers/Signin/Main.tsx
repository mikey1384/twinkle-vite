import React, { useState } from 'react';
import Button from '~/components/Button';
import Banner from '~/components/Banner';
import ErrorBoundary from '~/components/ErrorBoundary';
import GoogleAuthButton from '~/components/GoogleAuthButton';
import Icon from '~/components/Icon';
import { borderRadius, Color } from '~/constants/css';
import { getErrorMessage } from '~/helpers/errorMessageHelpers';
import { setAnalyticsUser, trackEvent } from '~/helpers/analytics';
import { useAppContext } from '~/contexts';
import { SITE_NAME } from '~/constants/siteBrand';
const createDevAccountLabel = 'Create dev account';
const iForgotMyPasswordLabel = 'I forgot my password';
const noIDontHaveAnAccountLabel = `No, I don't have an account`;
const welcomeLabel = `Welcome to ${SITE_NAME}. Do you have a ${SITE_NAME} account?`;
const yesIHaveAnAccountLabel = 'Yes, I have an account';

export default function Main({
  onShowForgotPasswordForm,
  onShowLoginForm,
  onShowSignUpForm,
  onShowSignupWithGoogleEmail
}: {
  onShowForgotPasswordForm: () => void;
  onShowLoginForm: () => void;
  onShowSignUpForm: () => void;
  onShowSignupWithGoogleEmail?: (params: {
    email: string;
    givenName?: string;
    familyName?: string;
  }) => void;
}) {
  const onLogin = useAppContext((v) => v.user.actions.onLogin);
  const onSignup = useAppContext((v) => v.user.actions.onSignup);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const sessionInterruption = useAppContext(
    (v) => v.user.state.sessionInterruption
  );
  const createDevAccount = useAppContext(
    (v) => v.requestHelpers.createDevAccount
  );
  const loginWithGoogle = useAppContext(
    (v) => v.requestHelpers.loginWithGoogle
  );
  const [creatingDevAccount, setCreatingDevAccount] = useState(false);
  const [loggingInWithGoogle, setLoggingInWithGoogle] = useState(false);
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
    <ErrorBoundary componentPath="Signin/Main">
      <header>{sessionInterruption?.title || welcomeLabel}</header>
      {sessionInterruption ? (
        <Banner>{sessionInterruption.message}</Banner>
      ) : null}
      {errorMessage ? <Banner>{errorMessage}</Banner> : null}
      <main
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          paddingBottom: '2rem',
          minHeight: '25vh'
        }}
      >
        <Button
          color="logoBlue"
          variant="soft"
          tone="raised"
          style={{ display: 'block', fontSize: '2.7rem', padding: '1rem' }}
          onClick={onShowLoginForm}
        >
          {sessionInterruption ? 'Sign in again' : yesIHaveAnAccountLabel}
        </Button>
        <Button
          color="pink"
          variant="soft"
          tone="raised"
          style={{ marginTop: '1rem', fontSize: '2.5rem', padding: '1rem' }}
          onClick={onShowSignUpForm}
        >
          {noIDontHaveAnAccountLabel}
        </Button>
        {googleCandidates.length > 0 && googleIdToken ? (
          <div
            style={{
              marginTop: '1.6rem',
              padding: '1.2rem 1.4rem',
              borderRadius,
              border: '1px solid var(--ui-border)',
              background: 'var(--chat-surface-soft, #f8fafc)',
              textAlign: 'center',
              width: '100%',
              maxWidth: '40rem'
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
                  loading={loggingInWithGoogle}
                  onClick={() => handleGoogleLogin(googleIdToken, candidate.id)}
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
              textAlign: 'center',
              width: '100%',
              maxWidth: '42rem'
            }}
          >
            <div>
              No Twinkle account is linked to <b>{googleNoAccount.email}</b>{' '}
              yet.
            </div>
            <div
              style={{
                marginTop: '0.9rem',
                display: 'flex',
                justifyContent: 'center'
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
                    onShowSignUpForm();
                  }
                }}
              >
                Create an account with this Google email
              </Button>
            </div>
          </div>
        ) : (
          <GoogleAuthButton
            mode="signin"
            disabled={loggingInWithGoogle}
            onCredential={(idToken) => handleGoogleLogin(idToken)}
            onError={(msg) => setErrorMessage(msg)}
          />
        )}
        {import.meta.env.DEV ? (
          <Button
            color="green"
            variant="soft"
            tone="raised"
            loading={creatingDevAccount}
            style={{ marginTop: '1rem', fontSize: '2rem', padding: '1rem' }}
            onClick={handleCreateDevAccount}
          >
            <Icon icon="user-plus" />
            <span style={{ marginLeft: '0.7rem' }}>
              {createDevAccountLabel}
            </span>
          </Button>
        ) : null}
        <Button
          color="purple"
          variant="soft"
          tone="raised"
          style={{
            marginTop: '1.5rem',
            fontSize: '2rem',
            padding: '1rem'
          }}
          onClick={onShowForgotPasswordForm}
        >
          {iForgotMyPasswordLabel}
        </Button>
      </main>
    </ErrorBoundary>
  );

  async function handleGoogleLogin(idToken: string, selectedUserId?: number) {
    try {
      setLoggingInWithGoogle(true);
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
      setLoggingInWithGoogle(false);
    }
  }

  async function handleCreateDevAccount() {
    try {
      setCreatingDevAccount(true);
      setErrorMessage('');
      const data = await createDevAccount();
      onSignup(data);
      onSetUserState({ userId: data.id, newState: data });
    } catch (error: any) {
      setErrorMessage(
        typeof error === 'string'
          ? error
          : error?.message || 'Failed to create dev account'
      );
    } finally {
      setCreatingDevAccount(false);
    }
  }
}
