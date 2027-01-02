import React from 'react';
import { css } from '@emotion/css';
import ChatFlatButton from '../../FlatButton';

const callLabel = 'Call';
const hangUpLabel = 'Hang Up';
const endingLabel = 'Ending...';

export default function CallButton({
  callOngoing,
  ending,
  connecting = false,
  disabled,
  onCall
}: {
  callOngoing: boolean;
  ending: boolean;
  connecting?: boolean;
  disabled: boolean;
  onCall: () => void;
}) {

  return (
    <div
      className={css`
        padding: 1rem;
      `}
    >
      <ChatFlatButton
        label={
          ending
            ? endingLabel
            : connecting
              ? 'Connecting...'
              : callOngoing
                ? hangUpLabel
                : callLabel
        }
        onClick={onCall}
        buttonColor={callOngoing ? 'danger' : 'theme'}
        icon={
          ending || connecting
            ? 'spinner'
            : callOngoing
              ? 'phone-slash'
              : 'phone-volume'
        }
        disabled={disabled}
        style={{ padding: '1.2rem' }}
      />
    </div>
  );
}
