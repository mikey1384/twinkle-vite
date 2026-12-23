import React, { useState } from 'react';
import { css } from '@emotion/css';
import BuildMessageCard, { BuildMessageCardChip } from '../BuildMessageCard';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import ErrorBoundary from '~/components/ErrorBoundary';
import LabeledFacts from '~/components/LabeledFacts';
import RichText from '~/components/Texts/RichText';
import { MIKEY_USER_ID } from '~/constants/defaultValues';
import { useAppContext, useManagementContext } from '~/contexts';
import { birthdateFact, signupReasonFacts } from '~/helpers/approvalFacts';
import type { SignupReason } from '~/helpers/signupReason';

const ASKS: Record<string, { icon: string; text: string }> = {
  dob: { icon: 'calendar-day', text: 'Birthday check' },
  mentor: { icon: 'school', text: 'Teacher account' }
};

export default function Card({
  displayedThemeColor,
  messageId,
  username,
  content,
  signupReason,
  userId,
  myId,
  status,
  type,
  onSetStatus
}: {
  username: string;
  content: string;
  signupReason: SignupReason | null;
  userId: number;
  myId: number;
  status: string;
  type: string;
  onSetStatus: (status: string) => void;
  displayedThemeColor: string;
  messageId: number;
}) {
  const [submitting, setSubmitting] = useState<
    'approve' | 'reject' | 'undo' | null
  >(null);
  const approveRequest = useAppContext((v) => v.requestHelpers.approveRequest);
  const revertApproval = useAppContext((v) => v.requestHelpers.revertApproval);
  const onApproveRequest = useManagementContext(
    (v) => v.actions.onApproveRequest
  );
  const isMine = userId === myId;
  const canDecide = !isMine && (type !== 'dob' || myId === MIKEY_USER_ID);
  const ask = ASKS[type] || { icon: 'clipboard-check', text: 'Request' };

  return (
    <ErrorBoundary componentPath="Chat/Message/ApprovalRequest/Card">
      <BuildMessageCard
        bannerIcon={ask.icon}
        bannerText={isMine ? `Your request: ${ask.text.toLowerCase()}` : ask.text}
        title={username}
        chips={
          <BuildMessageCardChip
            icon={
              status === 'approved'
                ? 'check'
                : status === 'rejected'
                  ? 'times'
                  : 'clock'
            }
            muted={status === 'rejected'}
          >
            {status === 'approved'
              ? 'Approved'
              : status === 'rejected'
                ? 'Rejected'
                : isMine
                  ? 'Waiting for an answer'
                  : 'Waiting for you'}
          </BuildMessageCardChip>
        }
        actions={canDecide ? renderActions() : null}
      >
        {type === 'meetup' ? (
          <div className={textClass}>
            <RichText
              contentId={messageId}
              contentType="chat"
              section="main"
              theme={displayedThemeColor}
            >
              {(content || '').trimEnd()}
            </RichText>
          </div>
        ) : (
          <LabeledFacts facts={getFacts()} />
        )}
      </BuildMessageCard>
    </ErrorBoundary>
  );

  function getFacts() {
    if (type === 'dob') {
      return [birthdateFact(content), ...signupReasonFacts(signupReason)];
    }
    if (type !== 'mentor') return [];
    const { realName = '', branchName, className } = JSON.parse(content);
    return [
      { name: 'Name', text: realName },
      { name: 'Branch', text: branchName || '---' },
      { name: 'Class', text: className || '---' }
    ];
  }

  function renderActions() {
    if (status !== 'pending') {
      return (
        <GameCTAButton
          variant="neutral"
          size="md"
          icon="undo"
          loading={submitting === 'undo'}
          disabled={!!submitting}
          onClick={handleUndo}
        >
          Undo
        </GameCTAButton>
      );
    }
    return (
      <>
        <GameCTAButton
          variant="success"
          size="md"
          icon="check"
          shiny
          loading={submitting === 'approve'}
          disabled={!!submitting}
          onClick={() => handleDecide(true)}
        >
          Approve
        </GameCTAButton>
        <GameCTAButton
          variant="neutral"
          size="md"
          loading={submitting === 'reject'}
          disabled={!!submitting}
          onClick={() => handleDecide(false)}
        >
          Reject
        </GameCTAButton>
      </>
    );
  }

  async function handleDecide(isApproved: boolean) {
    setSubmitting(isApproved ? 'approve' : 'reject');
    try {
      applyStatus(
        await approveRequest({
          isApproved,
          type,
          userId,
          data: type === 'dob' ? { dob: content } : {}
        })
      );
    } catch (error) {
      console.error('Could not answer the request:', error);
    } finally {
      setSubmitting(null);
    }
  }

  async function handleUndo() {
    setSubmitting('undo');
    try {
      applyStatus(await revertApproval({ userId, type }));
    } catch (error) {
      console.error('Could not undo the answer:', error);
    } finally {
      setSubmitting(null);
    }
  }

  function applyStatus(nextStatus: string) {
    onSetStatus(nextStatus);
    onApproveRequest({ userId, status: nextStatus, requestType: type });
  }
}

const textClass = css`
  font-size: 1.5rem;
  line-height: 1.5;
`;
