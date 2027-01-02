import React, { useState } from 'react';
import usePendingAction from '~/helpers/hooks/usePendingAction';
import BothLanguages from '~/components/BothLanguages';
import Input from '~/components/Texts/Input';
import Button from '~/components/Button';
import { useAppContext } from '~/contexts';
import { stringIsEmpty } from '~/helpers/stringHelpers';
import { getErrorMessage } from '~/helpers/errorMessageHelpers';
import { useNavigate } from 'react-router-dom';

export default function PasswordForm({
  resetToken,
  username
}: {
  resetToken: string;
  username: string;
}) {
  const { pendingAction, runAction } = usePendingAction();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const onLogin = useAppContext((v) => v.user.actions.onLogin);
  const changePassword = useAppContext((v) => v.requestHelpers.changePassword);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);

  return (
    <div>
      <p>
        <BothLanguages
          en={`New password for ${username}`}
          ko="새 비밀번호를 정해 주세요"
        />
      </p>
      <div style={{ marginTop: '1rem' }}>
        <Input
          autoFocus
          value={password}
          aria-label="New password · 새 비밀번호"
          autoComplete="new-password"
          placeholder="New password · 새 비밀번호"
          onChange={(text) => {
            setErrorMsg('');
            setPassword(text.trim());
          }}
          type="password"
        />
        {errorMsg && (
          <p
            style={{
              marginTop: '1rem',
              fontSize: '1.5rem',
              fontWeight: 'normal',
              color: 'red'
            }}
          >
            {errorMsg}
          </p>
        )}
      </div>
      <div
        style={{
          marginTop: '1rem',
          display: 'flex',
          justifyContent: 'center',
          width: '100%'
        }}
      >
        <Button
          loading={pendingAction === 'handleSubmit'}
          style={{ fontSize: '2rem' }}
          disabled={!!errorMsg || stringIsEmpty(password)}
          variant="solid"
          color="blue"
          onClick={handleSubmit}
        >
          <BothLanguages inline en="Save" ko="저장" />
        </Button>
      </div>
    </div>
  );

  function handleSubmit(...args: Parameters<typeof handleSubmitRequest>) {
    return runAction('handleSubmit', () => handleSubmitRequest(...args));
  }

  async function handleSubmitRequest() {
    if (!isValidPassword(password)) {
      return setErrorMsg('At least 5 characters, please. · 5자 이상으로 정해 주세요.');
    }
    try {
      const { profilePicUrl, userId, username } = await changePassword({
        password,
        resetToken
      });
      onLogin({ userId, username });
      onSetUserState({
        userId,
        newState: { profilePicUrl, userId, username }
      });
      navigate('/');
    } catch (error) {
      setErrorMsg(
        getErrorMessage(error, 'Failed to start your new login session.')
      );
    }
  }

  function isValidPassword(password: string) {
    return password.length > 4 && !stringIsEmpty(password);
  }
}
