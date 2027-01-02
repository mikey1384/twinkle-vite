import React from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import { Color } from '~/constants/css';
import {
  buildRunMessageStartsLater,
  describeBuildRunMessage
} from '../helpers/runMessages';
import type { BuildRunMessage } from '../types';

const ICONS = {
  waiting: 'clock',
  read: 'check',
  deferred: 'clock',
  held: 'clock',
  next: 'clock',
  not_read: 'info-circle',
  refused: 'info-circle'
};

// What happened to a message sent while Lumine was working. The site says it,
// under the message, never in Lumine's own words.
export default function RunMessageStatus({
  message,
  inLine,
  switching,
  stopping,
  onSwitch,
  onStop
}: {
  message: BuildRunMessage;
  inLine: boolean;
  switching: boolean;
  // Absent when there is nothing to switch away from.
  onSwitch?: (messageId: number) => void;
  stopping: boolean;
  // Absent while a run is going: its own Stop covers this too.
  onStop?: (messageId: number) => void;
}) {
  const waiting = message.status === 'waiting';
  const text =
    waiting && switching
      ? 'Switching to this'
      : describeBuildRunMessage({
          status: message.status,
          nextRequestId: message.nextRequestId,
          inLine
        });
  if (!text) return null;
  return (
    <div
      className={css`
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: flex-end;
        gap: 0.5rem 0.8rem;
        max-width: 100%;
        margin-top: 0.4rem;
        color: var(--chat-text);
        font-size: var(--build-workshop-label-font-size);
        line-height: 1.35;
      `}
    >
      <span
        role="status"
        className={css`
          display: inline-flex;
          align-items: baseline;
          gap: 0.45rem;
          min-width: 0;
          text-align: right;
        `}
      >
        <Icon
          icon={ICONS[message.status]}
          aria-hidden="true"
          className={css`
            color: ${message.status === 'read'
              ? Color.green()
              : Color.logoBlue()};
          `}
        />
        <span>{text}</span>
      </span>
      {waiting && !inLine && onSwitch ? (
        <GameCTAButton
          size="sm"
          variant="neutral"
          loading={switching}
          onClick={() => onSwitch(message.messageId)}
        >
          Switch to this now
        </GameCTAButton>
      ) : null}
      {buildRunMessageStartsLater(message) && onStop ? (
        <GameCTAButton
          size="sm"
          variant="neutral"
          icon="stop"
          loading={stopping}
          onClick={() => onStop(message.messageId)}
        >
          Stop
        </GameCTAButton>
      ) : null}
    </div>
  );
}
