import React, { useEffect, useState } from 'react';
import Input from '~/components/Texts/Input';
import { isValidPassword, stringIsEmpty } from '~/helpers/stringHelpers';

export default function Password({
  fullWidth = false,
  password,
  reenteredPassword,
  onSetPassword,
  onSetReenteredPassword
}: {
  fullWidth?: boolean;
  password: string;
  reenteredPassword: string;
  onSetPassword: (password: string) => void;
  onSetReenteredPassword: (password: string) => void;
}) {
  const [errorMessage, setErrorMessage] = useState('');
  const [isPasswordMatch, setIsPasswordMatch] = useState(false);
  const [showReenterField, setShowReenterField] = useState(false);

  useEffect(() => {
    setIsPasswordMatch(false);
    const timer = setTimeout(() => {
      setShowReenterField(false);
      if (!stringIsEmpty(password)) {
        if (!isValidPassword(password)) {
          setErrorMessage('Passwords need to be at least 5 characters long');
          setShowReenterField(false);
        } else {
          setErrorMessage('');
          setShowReenterField(true);
        }
      }
    }, 1000);

    return () => clearTimeout(timer);
  }, [password]);

  useEffect(() => {
    setIsPasswordMatch(false);
    setErrorMessage('');
    const timer = setTimeout(() => {
      if (showReenterField && !stringIsEmpty(reenteredPassword)) {
        if (password === reenteredPassword) {
          setErrorMessage('');
          setIsPasswordMatch(true);
        } else {
          setErrorMessage('Passwords do not match');
        }
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [showReenterField, password, reenteredPassword]);

  return (
    <div>
      <section style={{ display: 'flex', justifyContent: 'center' }}>
        <div
          style={
            fullWidth ? { width: '100%' } : { textAlign: 'center' }
          }
        >
          <div>
            <label htmlFor="signup-password">
              Password (5 characters or longer)
            </label>
          </div>
          <Input
            id="signup-password"
            autoFocus
            value={password}
            style={{ width: fullWidth ? '100%' : 'auto', marginTop: '0.5rem' }}
            hasError={!!errorMessage}
            placeholder="Password..."
            onChange={(text) => {
              setErrorMessage('');
              onSetPassword(text.trim());
            }}
            type="password"
          />
          {showReenterField && (
            <div style={{ marginTop: '1rem' }}>
              <div>
                <label htmlFor="signup-password-again">Re-enter password</label>
              </div>
              <Input
                id="signup-password-again"
                value={reenteredPassword}
                style={{
                  width: fullWidth ? '100%' : 'auto',
                  marginTop: '0.5rem'
                }}
                hasError={!!errorMessage}
                placeholder="Reenter password..."
                onChange={(text) => onSetReenteredPassword(text.trim())}
                type="password"
              />
            </div>
          )}
          {isPasswordMatch && (
            <p
              style={{
                marginTop: '1rem',
                color: 'var(--tw-success-ink, #15803d)',
                fontWeight: 'bold'
              }}
            >
              Passwords match! You can move on to the next step.
            </p>
          )}
          {!errorMessage && !isPasswordMatch && (
            <p
              style={{
                marginTop: '1rem',
                fontSize: '1.3rem'
              }}
            >
              You MUST remember your password. Write it down somewhere!
            </p>
          )}
          {errorMessage && (
            <p style={{ marginTop: '1rem', color: 'red' }}>{errorMessage}</p>
          )}
        </div>
      </section>
    </div>
  );
}
