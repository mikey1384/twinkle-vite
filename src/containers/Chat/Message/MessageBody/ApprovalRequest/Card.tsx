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
import { parseTeacherRequest } from '~/helpers/teacherRequest';
import type { SignupReason } from '~/helpers/signupReason';
import {
  namedMemberFacts,
  otherAccountFacts,
  parentLinkFacts,
  type NamedMember,
  type OtherAccounts,
  type ParentLinkRequest
} from './parentFacts';

const ADULT_AGE = 18;

const ASKS: Record<string, { icon: string; text: string }> = {
  dob: { icon: 'calendar-day', text: 'Birthday check' },
  mentor: { icon: 'school', text: 'Teacher account' },
  meetup: { icon: 'users', text: 'Meetup check' },
  parentLink: { icon: 'child', text: 'Parent connection' }
};

const STAFF_ASK = { icon: 'building', text: 'Office staff account' };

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
  item: {
    type,
    content,
    signupReason,
    accountKind,
    namedMembers,
    otherAccounts,
    parentLink
  },
  requestId,
  userId,
  myId,
  status,
  onSetStatus,
  onChanged
}: {
  username: string;
  item: {
    type: string;
    content: string;
    signupReason?: SignupReason | null;
    accountKind?: 'parent' | 'waiting' | 'declined' | null;
    namedMembers?: NamedMember[];
    otherAccounts?: OtherAccounts | null;
    parentLink?: ParentLinkRequest | null;
  };
  requestId: number;
  userId: number;
  myId: number;
  status: string;
  onSetStatus: (status: string) => void;
  // reads the request again
  onChanged: () => void;
  displayedThemeColor: string;
  messageId: number;
}) {
  const [undoError, setUndoError] = useState('');
  const [submitting, setSubmitting] = useState<
    'approve' | 'staff' | 'parent' | 'card' | 'reject' | 'undo' | null
  >(null);
  const [failed, setFailed] = useState(false);
  const [askedCard, setAskedCard] = useState(false);
  const approveRequest = useAppContext((v) => v.requestHelpers.approveRequest);
  const revertApproval = useAppContext((v) => v.requestHelpers.revertApproval);
  const makeRequesterParent = useAppContext(
    (v) => v.requestHelpers.makeRequesterParent
  );
  const approveRequesterAsStaff = useAppContext(
    (v) => v.requestHelpers.approveRequesterAsStaff
  );
  const answerParentRequest = useAppContext(
    (v) => v.requestHelpers.answerParentRequest
  );
  const askParentForCard = useAppContext(
    (v) => v.requestHelpers.askParentForCard
  );
  const onApproveRequest = useManagementContext(
    (v) => v.actions.onApproveRequest
  );
  const teacher = type === 'mentor' ? parseTeacherRequest(content) : null;
  // only Mikey makes someone office staff
  const canApproveStaff = type === 'mentor' && myId === MIKEY_USER_ID;
  const isMine = userId === myId;
  const canDecide =
    !isMine &&
    ((!['dob', 'parentLink'].includes(type) && !teacher?.isStaff) ||
      myId === MIKEY_USER_ID);
  // absent while the server doesn't have parent accounts yet
  const isGrownUp =
    type === 'dob' && accountKind !== undefined && getAge(content) >= ADULT_AGE;
  // not for one the child stopped: that isn't about who the parent is
  const canAskForCard =
    !!parentLink?.cardCheck &&
    !parentLink.cardCheck.passedAt &&
    !parentLink.cardCheck.asked &&
    !askedCard &&
    !parentLink.stoppedByChild;
  const isNowParent = status === 'settled' && accountKind === 'parent';
  const note = canDecide && status === 'pending' ? getNote() : '';
  const ask = (teacher?.isStaff && STAFF_ASK) ||
    ASKS[type] || { icon: 'clipboard-check', text: 'Approval' };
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
        {failed ? (
          <p className={noteClass} role="alert">
            That didn’t go through. Try again.
          </p>
        ) : null}
      </BuildMessageCard>
    </ErrorBoundary>
  );

  // what an answer does, where that isn't plain from the request
  function getNote() {
    if (type === 'parentLink') {
      return parentLink?.stoppedByChild
        ? 'The child stopped this connection, so the parent sees nothing now. Approve connects them again.'
        : `Approve lets this parent see how the child is learning, how often they visit and the apps they publish. Never chats, Zero and Ciel or Daily Reflections.${canAskForCard ? ' A card check shows this is a grown-up with a card of their own. Nothing is charged, and you still decide.' : ''}`;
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
        ...namedMemberFacts(namedMembers),
        ...otherAccountFacts(otherAccounts)
      ];
    }
    if (type !== 'mentor') return [];
    if (!teacher) return [{ name: 'Details', text: String(content) }];
    return [
      { name: 'Name', text: teacher.realName },
      { name: 'Works as', text: teacher.isStaff ? 'Office staff' : 'Teacher' },
      { name: 'Branch', text: teacher.branchName || '---' },
      ...(teacher.isStaff
        ? []
        : [{ name: 'Class', text: teacher.className || '---' }])
    ];
  }

  function renderActions() {
    if (status === 'settled' && !isNowParent) return null;
    if (status !== 'pending') {
      return (
        <>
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
          {undoError ? (
            <p role="alert" className={noteClass}>
              {undoError}
            </p>
          ) : null}
        </>
      );
    }
    const approve = (
      <GameCTAButton
        key="approve"
        variant={canApproveStaff && teacher?.isStaff ? 'neutral' : 'success'}
        size="md"
        icon="check"
        shiny={!(canApproveStaff && teacher?.isStaff)}
        loading={submitting === 'approve'}
        disabled={!!submitting}
        onClick={() => handleDecide(true)}
      >
        {type === 'mentor' ? 'Approve as teacher' : 'Approve'}
      </GameCTAButton>
    );
    const approveStaff = canApproveStaff ? (
      <GameCTAButton
        key="staff"
        variant={teacher?.isStaff ? 'success' : 'neutral'}
        size="md"
        icon="building"
        shiny={teacher?.isStaff}
        loading={submitting === 'staff'}
        disabled={!!submitting}
        onClick={handleApproveStaff}
      >
        Approve as staff
      </GameCTAButton>
    ) : null;
    return (
      <>
        {/* what they asked for comes first */}
        {teacher?.isStaff ? [approveStaff, approve] : [approve, approveStaff]}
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
        {canAskForCard ? (
          <GameCTAButton
            variant="neutral"
            size="md"
            icon="clipboard-check"
            loading={submitting === 'card'}
            disabled={!!submitting}
            onClick={handleAskForCard}
          >
            Ask for a card check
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
    setFailed(false);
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

  async function handleApproveStaff() {
    setSubmitting('staff');
    try {
      applyStatus(await approveRequesterAsStaff(userId));
    } catch (error) {
      console.error('Could not approve as staff:', error);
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

  async function handleAskForCard() {
    setSubmitting('card');
    setFailed(false);
    try {
      await askParentForCard(requestId);
      setAskedCard(true);
      onChanged();
    } catch (error) {
      console.error('Could not ask for a card check:', error);
      setFailed(true);
    } finally {
      setSubmitting(null);
    }
  }

  async function handleUndo() {
    setSubmitting('undo');
    setUndoError('');
    // taken back, he can ask again
    setAskedCard(false);
    try {
      applyStatus(
        type === 'parentLink'
          ? await answerParentRequest({ itemId: requestId, yes: null })
          : await revertApproval({ userId, type })
      );
    } catch (error) {
      console.error('Could not undo the answer:', error);
      setUndoError(
        (error as any)?.status === 409
          ? (error as any).message
          : 'Could not undo this. Please try again.'
      );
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
