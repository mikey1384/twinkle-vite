import React, { useEffect, useRef, useMemo, useState } from 'react';
import { css } from '@emotion/css';
import Input from '~/components/Texts/Input';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import { socket } from '~/constants/sockets/api';
import { Color, mobileMaxWidth } from '~/constants/css';
import { useAppContext, useKeyContext } from '~/contexts';
import { priceTable } from '~/constants/defaultValues';
import { validateUsername, stringIsEmpty } from '~/helpers/stringHelpers';
import { setStoredItem } from '~/helpers/userDataHelpers';
import { SITE_NAME } from '~/constants/siteBrand';

const changeLabel = 'Change username';
const notEnoughTwinkleCoinsLabel = `You don't have enough ${SITE_NAME} Coins`;
const enterNewUsernameLabel = 'Enter new username';
const usernameAvailableLabel = 'This username is available';
const usernameAlreadyTakenLabel = 'That username is already taken';

const wrapClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
`;

const formRowClass = css`
  display: flex;
  align-items: stretch;
  gap: 0.75rem;
  @media (max-width: ${mobileMaxWidth}) {
    flex-direction: column;
  }
`;

const inputWrapClass = css`
  flex: 1 1 auto;
  min-width: 0;
  input {
    border-radius: 10px !important;
    height: 4.2rem;
    font-size: 1.5rem;
    padding: 0 1.2rem;
    background: #ffffff;
  }
`;

const statusRowClass = css`
  display: flex;
  align-items: center;
  gap: 0.55rem;
  font-size: 1.3rem;
  min-height: 2rem;
`;

const coinCostClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  margin-left: 0.35rem;
  font-weight: 700;
`;

export default function ChangeUsername({
  style
}: {
  style?: React.CSSProperties;
}) {
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const changeUsername = useAppContext((v) => v.requestHelpers.changeUsername);
  const checkIfUsernameExists = useAppContext(
    (v) => v.requestHelpers.checkIfUsernameExists
  );
  const twinkleCoins = useKeyContext((v) => v.myState.twinkleCoins);
  const userId = useKeyContext((v) => v.myState.userId);
  const banned = useKeyContext((v) => v.myState.banned);
  const [loading, setLoading] = useState(false);
  const [changing, setChanging] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [usernameAvailable, setUsernameAvailable] = useState(false);
  const timerRef: React.RefObject<any> = useRef(null);
  const disabled = useMemo(() => {
    return !usernameAvailable || twinkleCoins < priceTable.username;
  }, [twinkleCoins, usernameAvailable]);

  useEffect(() => {
    setLoading(false);
    setUsernameAvailable(false);
    setErrorMessage('');
    clearTimeout(timerRef.current);
    if (!stringIsEmpty(newUsername)) {
      setLoading(true);
      timerRef.current = setTimeout(() => {
        handleUsernameInput(newUsername);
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
          if (twinkleCoins < priceTable.username) {
            setErrorMessage(notEnoughTwinkleCoinsLabel);
          } else {
            setErrorMessage('');
            setUsernameAvailable(true);
          }
        }
        setLoading(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newUsername]);

  return (
    <div className={wrapClass} style={style}>
      <div className={formRowClass}>
        <div className={inputWrapClass}>
          <Input
            name="username-to-change-to"
            maxLength={20}
            placeholder={`${enterNewUsernameLabel}...`}
            onChange={setNewUsername}
            value={newUsername}
          />
        </div>
        <Button
          loading={changing}
          variant={disabled ? 'outline' : 'solid'}
          tone={disabled ? 'flat' : 'raised'}
          shape="rounded"
          size="md"
          color={disabled ? 'neutral' : 'success'}
          disabled={disabled || changing}
          onClick={handleChangeUsername}
          style={{ minHeight: '4.2rem', whiteSpace: 'nowrap' }}
        >
          <span>{changeLabel}</span>
          <span
            className={coinCostClass}
            style={{
              color: disabled ? Color.brownOrange() : '#fef3c7'
            }}
          >
            (<Icon icon="coins" />
            <span>{priceTable.username}</span>)
          </span>
        </Button>
      </div>
      {(loading || usernameAvailable || errorMessage) && (
        <div
          className={statusRowClass}
          style={{
            color: loading
              ? '#64748b'
              : usernameAvailable
                ? Color.green()
                : '#dc2626',
            fontWeight: usernameAvailable ? 700 : 600
          }}
        >
          {loading ? (
            <>
              <Icon icon="spinner" pulse />
              <span>Checking availability…</span>
            </>
          ) : usernameAvailable ? (
            <>
              <Icon icon="check-circle" />
              <span>{usernameAvailableLabel}</span>
            </>
          ) : (
            <span>{errorMessage}</span>
          )}
        </div>
      )}
    </div>
  );

  async function handleChangeUsername() {
    if (banned?.posting) {
      return;
    }
    setChanging(true);
    try {
      const { coins, alreadyExists } = await changeUsername(newUsername);
      if (alreadyExists) {
        setUsernameAvailable(false);
        setErrorMessage(usernameAlreadyTakenLabel);
      } else {
        socket.emit('change_username', newUsername);
        onSetUserState({ userId, newState: { twinkleCoins: coins } });
        setStoredItem('username', newUsername);
        setNewUsername('');
      }
    } finally {
      setChanging(false);
    }
  }
}
