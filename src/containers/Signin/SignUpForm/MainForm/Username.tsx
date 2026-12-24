import React, { useEffect, useRef, useState } from 'react';
import Input from '~/components/Texts/Input';
import Icon from '~/components/Icon';
import { validateUsername, stringIsEmpty } from '~/helpers/stringHelpers';
import { useAppContext } from '~/contexts';
import { Color } from '~/constants/css';
import { useSignupVoice } from '../../signupVoice';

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
  const { say } = useSignupVoice();
  // in both languages: the switch can be tapped while it shows
  const [error, setError] = useState<{ en: string; ko: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const timerRef: React.RefObject<any> = useRef(null);

  useEffect(() => {
    setLoading(false);
    onSetIsUsernameAvailable(false);
    setError(null);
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
        setError({
          en: reason,
          ko: '영문자, 숫자, 밑줄(_)로 3자에서 19자까지 입력해 주세요.'
        });
        setLoading(false);
      } else {
        const exists = await checkIfUsernameExists(username);
        if (exists) {
          setError({
            en: 'That username is already taken',
            ko: '이미 사용 중인 아이디입니다.'
          });
        } else {
          setError(null);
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
            <label htmlFor="signup-username">
              {say('Enter your username', '아이디를 입력해 주세요')}
            </label>
          </div>
          <Input
            id="signup-username"
            value={username}
            style={{ width: fullWidth ? '100%' : 'auto' }}
            autoFocus
            hasError={!!error}
            placeholder={say('Username...', '영문자, 숫자, 밑줄(_)')}
            onChange={(text) => {
              setError(null);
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
                <span style={{ marginLeft: '0.7rem' }}>
                  {say('available!', '사용하실 수 있습니다')}
                </span>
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
          {error && (
            <p style={{ color: 'red', marginTop: '0.5rem' }}>
              {say(error.en, error.ko)}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
