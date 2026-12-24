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
import { getAge } from '~/helpers';
import type { SignupReason } from '~/helpers/signupReason';
import {
  namedMemberFacts,
  parentLinkFacts,
  type NamedMember,
  type ParentLinkRequest
} from './parentFacts';

const ADULT_AGE = 18;

const ASKS: Record<string, { icon: string; text: string }> = {
  dob: { icon: 'calendar-day', text: 'Birthday check' },
  mentor: { icon: 'school', text: 'Teacher account' },
  meetup: { icon: 'users', text: 'Meetup check' },
  parentLink: { icon: 'child', text: 'Parent connection' }
};

const ANSWERS: Record<string, { icon: string; text: string; muted?: boolean }> =
  {
    approved: { icon: 'check', text: 'Approved' },
    rejected: { icon: 'times', text: 'Rejected', muted: true },
    // it stopped needing an answer
    settled: { icon: 'check', text: 'Settled', muted: true }
  };

const PARENT_ACCOUNT = { icon: 'child', text: 'Parent account', muted: false };

export default function Card({
  displayedThemeColor,
  messageId,
  username,
  item: { type, content, signupReason, accountKind, namedMembers, parentLink },
  requestId,
  userId,
  myId,
  status,
  onSetStatus
}: {
  username: string;
  item: {
    type: string;
    content: string;
    signupReason?: SignupReason | null;
    accountKind?: 'parent' | 'waiting' | 'declined' | null;
    namedMembers?: NamedMember[];
    parentLink?: ParentLinkRequest | null;
  };
  requestId: number;
  userId: number;
  myId: number;
  status: string;
  onSetStatus: (status: string) => void;
  displayedThemeColor: string;
  messageId: number;
}) {
  const [submitting, setSubmitting] = useState<
    'approve' | 'parent' | 'reject' | 'undo' | null
  >(null);
  const approveRequest = useAppContext((v) => v.requestHelpers.approveRequest);
  const revertApproval = useAppContext((v) => v.requestHelpers.revertApproval);
  const makeRequesterParent = useAppContext(
    (v) => v.requestHelpers.makeRequesterParent
  );
  const answerParentRequest = useAppContext(
    (v) => v.requestHelpers.answerParentRequest
  );
  const onApproveRequest = useManagementContext(
    (v) => v.actions.onApproveRequest
  );
  const isMine = userId === myId;
  const canDecide =
    !isMine &&
    (!['dob', 'parentLink'].includes(type) || myId === MIKEY_USER_ID);
  // absent while the server doesn't have parent accounts yet
  const isGrownUp =
    type === 'dob' && accountKind !== undefined && getAge(content) >= ADULT_AGE;
  const isNowParent = status === 'settled' && accountKind === 'parent';
  const note = canDecide && status === 'pending' ? getNote() : '';
  const ask = ASKS[type] || { icon: 'clipboard-check', text: 'Approval' };
  const shown = (isNowParent && PARENT_ACCOUNT) ||
    ANSWERS[status] || {
    icon: 'clock',
    text: canDecide ? 'Waiting for you' : 'Waiting for an answer'
  };

  return (
    <ErrorBoundary componentPath="Chat/Message/ApprovalRequest/Card">
      <BuildMessageCard
        bannerIcon={ask.icon}
        bannerText={isMine ? `Your request: ${ask.text.toLowerCase()}` : ask.text}
        title={username}
        chips={
          <BuildMessageCardChip icon={shown.icon} muted={shown.muted}>
            {shown.text}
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
        {note ? <p className={noteClass}>{note}</p> : null}
      </BuildMessageCard>
    </ErrorBoundary>
  );

  // what an answer does, where that isn't plain from the request
  function getNote() {
    if (type === 'parentLink') {
      return parentLink?.stoppedByChild
        ? 'The child stopped this connection, so the parent sees nothing now. Approve connects them again.'
        : 'Approve lets this parent see how the child is learning, how often they visit and the apps they publish. Never chats, Zero and Ciel or Daily Reflections.';
    }
    if (!isGrownUp) return '';
    return accountKind
      ? 'Approve lets this grown-up into the kids’ community. A parent account opens only the parent page.'
      : 'This grown-up is already in the kids’ community. A parent account takes them out and opens only the parent page.';
  }

  function getFacts() {
    if (type === 'parentLink') return parentLinkFacts(parentLink || null);
    if (type === 'dob') {
      return [
        birthdateFact(content),
        ...signupReasonFacts(signupReason),
        ...namedMemberFacts(namedMembers)
      ];
    }
    if (type !== 'mentor') return [];
    let teacher: any = null;
    try {
      teacher = JSON.parse(content);
    } catch {
      // shown as it is, below
    }
    if (!teacher || typeof teacher !== 'object') {
      return [{ name: 'Details', text: String(content) }];
    }
    const { realName = '', branchName, className } = teacher;
    return [
      { name: 'Name', text: realName },
      { name: 'Branch', text: branchName || '---' },
      { name: 'Class', text: className || '---' }
    ];
  }

  function renderActions() {
    if (status === 'settled' && !isNowParent) return null;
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
        {isGrownUp && accountKind !== 'parent' ? (
          <GameCTAButton
            variant="neutral"
            size="md"
            icon="child"
            loading={submitting === 'parent'}
            disabled={!!submitting}
            onClick={handleMakeParent}
          >
            Make parent account
          </GameCTAButton>
        ) : null}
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
        type === 'parentLink'
          ? await answerParentRequest({ itemId: requestId, yes: isApproved })
          : await approveRequest({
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

  async function handleMakeParent() {
    setSubmitting('parent');
    try {
      applyStatus(await makeRequesterParent(userId));
    } catch (error) {
      console.error('Could not make a parent account:', error);
    } finally {
      setSubmitting(null);
    }
  }

  async function handleUndo() {
    setSubmitting('undo');
    try {
      applyStatus(
        type === 'parentLink'
          ? await answerParentRequest({ itemId: requestId, yes: null })
          : await revertApproval({ userId, type })
      );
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

const noteClass = css`
  margin: calc(12 * var(--px)) 0 0;
  font-size: 1.4rem;
  line-height: 1.5;
  color: var(--tw-muted, #64748b);
`;
