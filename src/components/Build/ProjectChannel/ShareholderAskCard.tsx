import React from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { Color, mobileMaxWidth } from '~/constants/css';
import {
  canViewerRequestShareholderAsk,
  canViewerVoteShareholderAsk,
  formatShareholderCountdown,
  formatShareholderDeadlineDate,
  getShareholderOutcomeMeta
} from './shareholderAskHelpers';
import type {
  ShareholderAskChannelState,
  ShareholderAskRequest,
  ShareholderAskVoteChoice
} from './types';

const offerWrapClass = css`
  margin-top: 0.7rem;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.45rem;
`;

const cardClass = css`
  margin-top: 0.75rem;
  padding: 1.1rem 1.25rem;
  border-radius: 10px;
  border: 1px solid ${Color.logoBlue(0.32)};
  background: ${Color.highlightGray()};
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  max-width: 560px;
  &[data-tone='positive'] {
    border-color: ${Color.green(0.4)};
    background: ${Color.green(0.05)};
  }
  &[data-tone='warning'] {
    border-color: ${Color.orange(0.45)};
    background: ${Color.orange(0.06)};
  }
  &[data-tone='neutral'] {
    border-color: ${Color.borderGray()};
    background: ${Color.highlightGray()};
  }
`;

const summaryRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  flex-wrap: wrap;
`;

const summaryTitleClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 1.3rem;
  font-weight: 700;
  color: ${Color.darkerGray()};
`;

const badgeRowClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
`;

const statusPillClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.2rem 0.65rem;
  border-radius: 8px;
  font-size: 1.12rem;
  font-weight: 700;
  background: ${Color.logoBlue(0.12)};
  color: ${Color.darkerOceanBlue()};
  &[data-tone='positive'] {
    background: ${Color.green(0.14)};
    color: var(--tw-success-lip, #166534);
  }
  &[data-tone='warning'] {
    background: ${Color.orange(0.15)};
    color: ${Color.darkAmber()};
  }
  &[data-tone='neutral'] {
    background: ${Color.borderGray(0.45)};
    color: ${Color.darkerGray()};
  }
`;

const timerClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 1.15rem;
  font-weight: 700;
  color: ${Color.darkerGray()};
  white-space: nowrap;
`;

const tallyRowClass = css`
  display: flex;
  align-items: center;
  gap: 0.85rem;
  font-size: 1.2rem;
  color: ${Color.darkerGray()};
  font-variant-numeric: tabular-nums;
`;

const barTrackClass = css`
  flex: 1;
  height: 7px;
  border-radius: 4px;
  overflow: hidden;
  background: ${Color.borderGray()};
`;

const barFillClass = css`
  display: block;
  height: 100%;
  background: ${Color.logoBlue()};
  transition: width 0.2s ease;
  &[data-tone='positive'] {
    background: var(--tw-success-hover, #15803d);
  }
  &[data-tone='warning'] {
    background: ${Color.darkAmber()};
  }
  &[data-tone='neutral'] {
    background: ${Color.darkGray()};
  }
`;

const copyClass = css`
  margin: 0;
  font-size: 1.22rem;
  line-height: 1.5;
  color: ${Color.darkerGray()};
`;

const energyLineClass = css`
  display: inline-flex;
  align-items: baseline;
  gap: 0.45rem;
  font-size: 1.18rem;
  font-weight: 600;
  color: ${Color.darkerGray()};
`;

const votedLineClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 1.2rem;
  font-weight: 700;
  color: var(--tw-success-lip, #166534);
`;

const actionsRowClass = css`
  display: flex;
  align-items: center;
  gap: 0.65rem;
  flex-wrap: wrap;
  @media (max-width: ${mobileMaxWidth}) {
    width: 100%;
    & > button {
      flex: 1;
    }
  }
`;

const btnBaseClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  min-height: 36px;
  padding: 0 1.15rem;
  border-radius: 8px;
  border: 1px solid ${Color.borderGray()};
  background: ${Color.white()};
  color: ${Color.darkerGray()};
  font-size: 1.25rem;
  font-weight: 700;
  cursor: pointer;
  touch-action: manipulation;
  transition: background-color 0.12s ease, border-color 0.12s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background: ${Color.highlightGray()};
      border-color: ${Color.logoBlue(0.55)};
    }
  }
  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  &:focus-visible {
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: 2px;
  }
  @media (max-width: ${mobileMaxWidth}), (pointer: coarse) {
    min-height: 44px;
  }
`;

const btnPrimaryClass = css`
  background: ${Color.logoBlue()};
  border-color: ${Color.logoBlue()};
  color: ${Color.white()};
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background: ${Color.logoBlue(0.88)};
      border-color: ${Color.logoBlue(0.88)};
    }
  }
`;

const btnPressedClass = css`
  background: ${Color.logoBlue()};
  border-color: ${Color.logoBlue()};
  color: ${Color.white()};
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background: ${Color.logoBlue(0.9)};
      border-color: ${Color.logoBlue(0.9)};
    }
  }
`;

export default function ShareholderAskCard({
  messageId,
  hasMessageContent = true,
  activeSubchannelId = 0,
  shareholderAsk,
  request,
  viewerUserId,
  isFounder,
  ownerUsername,
  busyId = '',
  nowSeconds = Math.floor(Date.now() / 1000),
  onCreateRequest,
  onVote,
  onDecide
}: {
  messageId: number;
  hasMessageContent?: boolean;
  activeSubchannelId?: number;
  shareholderAsk?: ShareholderAskChannelState | null;
  request?: ShareholderAskRequest | null;
  viewerUserId: number;
  isFounder: boolean;
  ownerUsername: string;
  busyId?: string;
  nowSeconds?: number;
  onCreateRequest?: (messageId: number) => Promise<void> | void;
  onVote?: (
    requestId: number,
    vote: ShareholderAskVoteChoice
  ) => Promise<void> | void;
  onDecide?: (
    requestId: number,
    decision: 'approve' | 'dismiss'
  ) => Promise<void> | void;
}) {
  if (activeSubchannelId > 0) return null;

  const showOffer =
    !request &&
    Boolean(onCreateRequest) &&
    canViewerRequestShareholderAsk({
      shareholderAsk,
      existingRequest: request,
      isFounder,
      activeSubchannelId,
      hasMessageContent
    });

  if (showOffer && onCreateRequest) {
    const founderLabel = ownerUsername || 'The founder';
    const isBusy = busyId === `sh-create-${messageId}`;
    return (
      <div
        className={offerWrapClass}
        data-testid={`shareholder-ask-offer-${messageId}`}
      >
        <button
          type="button"
          className={`${btnBaseClass} ${btnPrimaryClass}`}
          disabled={isBusy}
          data-testid={`shareholder-request-btn-${messageId}`}
          onClick={() => onCreateRequest(messageId)}
        >
          <Icon icon="sparkles" />
          {isBusy ? 'Requesting...' : 'Request Lumine'}
        </button>
        <p className={copyClass}>
          Your request counts as a Yes vote. {founderLabel} has 48 hours to ask
          or dismiss. If {founderLabel} doesn&rsquo;t decide, the majority wins
          (a tie dismisses).
        </p>
        <div className={energyLineClass}>
          <Icon icon="bolt" style={{ color: Color.orange() }} />
          <span>Your Energy is used only if Lumine runs.</span>
        </div>
      </div>
    );
  }

  if (!request) return null;

  const outcome = getShareholderOutcomeMeta(request, viewerUserId, ownerUsername);
  const isOpen = request.status === 'open';
  const isRequester = Number(viewerUserId) === Number(request.requesterUserId);
  const canVote =
    Boolean(onVote) &&
    canViewerVoteShareholderAsk({
      request,
      shareholderAsk,
      viewerUserId,
      isFounder,
      nowSeconds
    });
  const totalVotes = request.yesCount + request.noCount;
  const yesPct = totalVotes > 0 ? Math.round((100 * request.yesCount) / totalVotes) : 0;
  const countdown = formatShareholderCountdown(request.deadlineAt, nowSeconds);
  const deadlineLabel = formatShareholderDeadlineDate(request.deadlineAt);
  const founderName = request.founderUsername || ownerUsername || 'The founder';
  const payer = isRequester ? 'your' : `${request.requesterUsername || 'requester'}’s`;

  const decidingApprove = busyId === `sh-decide-${request.id}-approve`;
  const decidingDismiss = busyId === `sh-decide-${request.id}-dismiss`;
  const votingBusy = busyId === `sh-vote-${request.id}`;

  return (
    <div
      className={cardClass}
      data-tone={outcome.tone}
      data-status={request.status}
      data-testid={`shareholder-ask-card-${request.id}`}
      aria-live="polite"
    >
      <div className={summaryRowClass}>
        <strong className={summaryTitleClass}>
          <Icon
            icon={
              isOpen
                ? 'sparkles'
                : outcome.ranLumine
                  ? 'circle-check'
                  : 'xmark'
            }
            style={{
              color:
                outcome.tone === 'positive'
                  ? 'var(--tw-success-ink, #15803d)'
                  : outcome.tone === 'warning'
                    ? Color.darkAmber()
                    : Color.darkerOceanBlue()
            }}
          />
          {outcome.title}
        </strong>
        <div className={badgeRowClass}>
          <span
            className={statusPillClass}
            data-tone={outcome.tone}
            data-testid={`shareholder-ask-badge-${request.id}`}
          >
            {outcome.badgeLabel}
          </span>
          {outcome.showDeadlineTimer ? (
            <span className={timerClass}>
              <Icon icon="clock" />
              {countdown}
            </span>
          ) : null}
        </div>
      </div>

      <div className={tallyRowClass}>
        <div className={barTrackClass} aria-hidden="true">
          <i
            className={barFillClass}
            data-tone={outcome.tone}
            style={{ width: `${yesPct}%` }}
          />
        </div>
        <span>
          <strong>{request.yesCount} Yes</strong> &middot; {request.noCount} No
        </span>
      </div>

      {isOpen ? (
        <>
          <p className={copyClass}>
            {isFounder ? 'You can ask or dismiss until' : `${founderName} can ask or dismiss until`}{' '}
            <strong>{deadlineLabel || 'the 48-hour deadline'}</strong>.{' '}
            {isFounder ? 'If you don’t decide,' : `If ${founderName} doesn’t decide,`}{' '}
            built-in Lumine replies only if Yes beats No. A tie dismisses the request.
          </p>
          <div className={energyLineClass}>
            <Icon icon="bolt" style={{ color: Color.orange() }} />
            <span>Only {payer} Energy is used if Lumine runs. Built-in reply only.</span>
          </div>
          {isFounder && onDecide ? (
            <div className={actionsRowClass}>
              <button
                type="button"
                className={`${btnBaseClass} ${btnPrimaryClass}`}
                disabled={decidingApprove || decidingDismiss}
                data-testid={`shareholder-founder-approve-${request.id}`}
                onClick={() => onDecide(request.id, 'approve')}
              >
                <Icon icon="sparkles" />
                {decidingApprove ? 'Asking...' : 'Ask Lumine'}
              </button>
              <button
                type="button"
                className={btnBaseClass}
                disabled={decidingApprove || decidingDismiss}
                data-testid={`shareholder-founder-dismiss-${request.id}`}
                onClick={() => onDecide(request.id, 'dismiss')}
              >
                {decidingDismiss ? 'Dismissing...' : 'Dismiss'}
              </button>
            </div>
          ) : isRequester ? (
            <div className={votedLineClass}>
              <Icon icon="check" />
              <span>Your Yes vote is included.</span>
            </div>
          ) : canVote && onVote ? (
            <div className={actionsRowClass}>
              {(['yes', 'no'] as const).map((choice) => {
                const pressed = request.viewerVote === choice;
                return (
                  <button
                    key={choice}
                    type="button"
                    aria-pressed={pressed}
                    disabled={votingBusy}
                    className={`${btnBaseClass}${pressed ? ` ${btnPressedClass}` : ''}`}
                    data-testid={`shareholder-vote-${choice}-${request.id}`}
                    onClick={() => onVote(request.id, choice)}
                  >
                    {pressed ? <Icon icon="check" /> : null}
                    {choice === 'yes' ? 'Vote Yes' : 'Vote No'}
                  </button>
                );
              })}
            </div>
          ) : null}
        </>
      ) : (
        <p className={copyClass}>{outcome.description}</p>
      )}
    </div>
  );
}
