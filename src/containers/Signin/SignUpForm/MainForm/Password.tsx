import React, { useEffect, useState } from 'react';
import Input from '~/components/Texts/Input';
import { useSignupVoice } from '../../signupVoice';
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
  const { say } = useSignupVoice();
  const [error, setError] = useState<'' | 'short' | 'different'>('');
  const [isPasswordMatch, setIsPasswordMatch] = useState(false);
  const [showReenterField, setShowReenterField] = useState(false);

  useEffect(() => {
    setIsPasswordMatch(false);
    const timer = setTimeout(() => {
      setShowReenterField(false);
      if (!stringIsEmpty(password)) {
        if (!isValidPassword(password)) {
          setError('short');
          setShowReenterField(false);
        } else {
          setError('');
          setShowReenterField(true);
        }
      }
    }, 1000);

    return () => clearTimeout(timer);
  }, [password]);

  useEffect(() => {
    setIsPasswordMatch(false);
    setError('');
    const timer = setTimeout(() => {
      if (showReenterField && !stringIsEmpty(reenteredPassword)) {
        if (password === reenteredPassword) {
          setError('');
          setIsPasswordMatch(true);
        } else {
          setError('different');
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
              {say('Password (5 characters or longer)', '비밀번호 (5자 이상)')}
            </label>
          </div>
          <Input
            id="signup-password"
            autoFocus
            value={password}
            style={{ width: fullWidth ? '100%' : 'auto', marginTop: '0.5rem' }}
            hasError={!!error}
            placeholder={say('Password...', '비밀번호')}
            onChange={(text) => {
              setError('');
              onSetPassword(text.trim());
            }}
            type="password"
          />
          {showReenterField && (
            <div style={{ marginTop: '1rem' }}>
              <div>
                <label htmlFor="signup-password-again">
                  {say('Re-enter password', '비밀번호 다시 입력')}
                </label>
              </div>
              <Input
                id="signup-password-again"
                value={reenteredPassword}
                style={{
                  width: fullWidth ? '100%' : 'auto',
                  marginTop: '0.5rem'
                }}
                hasError={!!error}
                placeholder={say('Reenter password...', '같은 비밀번호를 한 번 더 입력해 주세요')}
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
              {say(
                'Passwords match! You can move on to the next step.',
                '비밀번호가 일치합니다. 다음 단계로 넘어가 주세요.'
              )}
            </p>
          )}
          {!error && !isPasswordMatch && (
            <p
              style={{
                marginTop: '1rem',
                fontSize: '1.3rem'
              }}
            >
              {say(
                'You MUST remember your password. Write it down somewhere!',
                '비밀번호를 잊지 않도록 따로 적어 두시기 바랍니다.'
              )}
            </p>
          )}
          {error && (
            <p style={{ marginTop: '1rem', color: 'red' }}>
              {error === 'short'
                ? say(
                    'Passwords need to be at least 5 characters long',
                    '비밀번호는 5자 이상이어야 합니다.'
                  )
                : say('Passwords do not match', '비밀번호가 서로 다릅니다.')}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
