import React, { useEffect, useRef, useState } from 'react';
import Input from '~/components/Texts/Input';
import Icon from '~/components/Icon';
import { validateUsername, stringIsEmpty } from '~/helpers/stringHelpers';
import { useAppContext } from '~/contexts';
import { Color } from '~/constants/css';
const usernameAlreadyTakenLabel = 'That username is already taken';

export default function Username({
  username,
  fullWidth = false,
  isUsernameAvailable,
  onSetUsername,
  onSetIsUsernameAvailable
}: {
  // the sign-in window's look; the class join page centers a short field
  fullWidth?: boolean;
  isUsernameAvailable: boolean;
  username: string;
  onSetUsername: (username: string) => void;
  onSetIsUsernameAvailable: (value: boolean) => void;
}) {
  const checkIfUsernameExists = useAppContext(
    (v) => v.requestHelpers.checkIfUsernameExists
  );
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const timerRef: React.RefObject<any> = useRef(null);

  useEffect(() => {
    setLoading(false);
    onSetIsUsernameAvailable(false);
    setErrorMessage('');
    clearTimeout(timerRef.current);
    if (!stringIsEmpty(username)) {
      setLoading(true);
      timerRef.current = setTimeout(() => {
        handleUsernameInput(username);
      }, 1000);
    }
    async function handleUsernameInput(username: string) {
      const { isValid, reason } = validateUsername(username);
      if (!isValid) {
        setErrorMessage(reason);
        setLoading(false);
      } else {
        const exists = await checkIfUsernameExists(username);
        if (exists) {
          setErrorMessage(usernameAlreadyTakenLabel);
        } else {
          setErrorMessage('');
          onSetIsUsernameAvailable(true);
        }
        setLoading(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username]);

  return (
    <div>
      <section
        style={{
          display: 'flex',
          justifyContent: 'center',
          textAlign: fullWidth ? 'left' : 'center'
        }}
      >
        <div style={fullWidth ? { width: '100%' } : undefined}>
          <div>
            <label htmlFor="signup-username">Enter your username</label>
          </div>
          <Input
            id="signup-username"
            value={username}
            style={{ width: fullWidth ? '100%' : 'auto' }}
            autoFocus
            hasError={!!errorMessage}
            placeholder="Username..."
            onChange={(text) => {
              setErrorMessage('');
              onSetUsername(text.trim());
            }}
          />
          {isUsernameAvailable && (
            <div
              style={{
                display: 'inline-block',
                marginTop: fullWidth ? '0.8rem' : undefined,
                marginLeft: fullWidth ? '-1rem' : undefined
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <Icon
                  style={{ marginLeft: '1rem', color: Color.green() }}
                  icon="check-circle"
                />
                <span style={{ marginLeft: '0.7rem' }}>available!</span>
              </div>
            </div>
          )}
          {loading && (
            <Icon
              style={{ marginLeft: '1rem', color: Color.logoBlue() }}
              icon="spinner"
              pulse
            />
          )}
          {errorMessage && (
            <p style={{ color: 'red', marginTop: '0.5rem' }}>{errorMessage}</p>
          )}
        </div>
      </section>
    </div>
  );
}
