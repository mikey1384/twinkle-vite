import React, { useEffect, useState } from 'react';
import Card from './Card';
import ParentReplyCard, { type ParentReply } from './ParentReplyCard';
import ParentFeedbackCard, { type ParentFeedback } from './ParentFeedbackCard';
import ParentProofCard, { type ParentProof } from './ParentProofCard';
import AccountClosingCard, { type AccountClosing } from './AccountClosingCard';
import BranchCheckerCard, { type BranchChecker } from './BranchCheckerCard';
import HagwonEndingCard, { type HagwonEnding } from './HagwonEndingCard';
import ParentHagwonCard, { type ParentHagwon } from './ParentHagwonCard';
import Loading from '~/components/Loading';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { socket } from '~/constants/sockets/api';
import type { SignupReason } from '~/helpers/signupReason';
import type { NamedMember, OtherAccounts, ParentLinkRequest } from './parentFacts';

interface RequestItem {
  type: string;
  content: string;
  status: string;
  signupReason?: SignupReason | null;
  // for Mikey only: where a grown-up stands, and who they named
  accountKind?: 'parent' | 'waiting' | 'declined' | null;
  namedMembers?: NamedMember[];
  otherAccounts?: OtherAccounts | null;
  parentLink?: ParentLinkRequest | null;
  parentReply?: ParentReply | null;
  parentFeedback?: ParentFeedback | null;
  branchQuestions?: {branchKey:string;questions:{kind:string;username:string}[]};
  branchChecker?: BranchChecker | null;
  parentHagwon?: ParentHagwon | null;
  accountClosing?: AccountClosing | null;
  parentProof?: ParentProof | null;
  hagwonEnding?: HagwonEnding | null;
}

export default function ApprovalRequest({
  channelId,
  cardSettings,
  displayedThemeColor,
  messageId,
  requestId,
  userId,
  username
}: {
  channelId: number;
  cardSettings?: Record<string, any>;
  displayedThemeColor: string;
  messageId: number;
  requestId: number;
  userId: number;
  username: string;
}) {
  const myId = useKeyContext((v) => v.myState.userId);
  const loadApprovalItemById = useAppContext(
    (v) => v.requestHelpers.loadApprovalItemById
  );
  const onUpdateMessageSettings = useChatContext(
    (v) => v.actions.onUpdateMessageSettings
  );
  const [item, setItem] = useState<RequestItem | null>(null);
  const [updates, setUpdates] = useState(0);
  const [status, setStatus] = useState('');
  const [unavailable, setUnavailable] = useState(false);
  const confirmedStatus = typeof cardSettings?.approvalCardStatus === 'string'
    ? cardSettings.approvalCardStatus
    : '';

  useEffect(() => {
    if (typeof confirmedStatus === 'string' && confirmedStatus) {
      setStatus(confirmedStatus);
    }
  }, [confirmedStatus]);

  useEffect(() => {
    let current = true;
    init();
    async function init() {
      try {
        const requestItem = await loadApprovalItemById(requestId);
        if (!current) return;
        setItem(requestItem);
        setStatus(requestItem.status);
      } catch (error) {
        // Not visible to this viewer (or gone): render nothing rather than an
        // endless spinner.
        console.error(error);
        if (current && !item) setUnavailable(true);
      }
    }
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestId, confirmedStatus, updates]);

  useEffect(() => {
    socket.on('approval_result_received', handleApprovalResultReceived);

    function handleApprovalResultReceived({
      type: resultType,
      status: resultStatus
    }: {
      type: string;
      status: string;
    }) {
      // This notification is sent only to the requester. Another person's
      // approval card can be visible in the same chat at the same time.
      if (Number(userId) !== Number(myId) || resultType !== item?.type) return;
      if (resultType === 'dob' || resultType === 'mentor') {
        handleConfirmedStatus(resultStatus);
      }
      // a child can have one for each parent
      if (resultType === 'parentLink') setUpdates((count) => count + 1);
    }

    return function cleanUp() {
      socket.off('approval_result_received', handleApprovalResultReceived);
    };
  });

  if (unavailable) return null;

  if (!item?.content) return <Loading />;

  if (item.type === 'parentReply') {
    return item.parentReply ? (
      <ParentReplyCard
        reply={item.parentReply}
        requestId={requestId}
        status={status}
        onAnswered={(nextStatus) => {
          handleConfirmedStatus(nextStatus);
          setUpdates((count) => count + 1);
        }}
      />
    ) : null;
  }

  if (item.type === 'branchQuestions' && item.branchQuestions) {
    const { branchKey, questions } = item.branchQuestions;
    return (
      <div>
        <strong>{branchKey.replace(/\b[a-z]/g, (c) => c.toUpperCase())}: the staff weren’t sure, or haven’t answered in a week</strong>
        {questions.map((q) => (
          <p key={q.kind + q.username}>
            {q.username}:{' '}
            {q.kind === 'missing'
              ? 'no longer on the list. Still a student?'
              : q.kind === 'match'
                ? 'confirmed before, but which name on the list?'
                : 'says they go here, but isn’t on the list.'}
          </p>
        ))}
        {questions.length ? <a href="/management/hagwon-students">Review students</a> : 'All answered.'}
      </div>
    );
  }
  if (item.type === 'branchChecker') {
    return item.branchChecker ? (
      <BranchCheckerCard
        card={item.branchChecker}
        requestId={requestId}
        status={status}
        onChanged={() => setUpdates((count) => count + 1)}
        onAnswered={(nextStatus) => {
          handleConfirmedStatus(nextStatus);
          setUpdates((count) => count + 1);
        }}
      />
    ) : null;
  }

  if (item.type === 'parentHagwon') {
    return item.parentHagwon ? (
      <ParentHagwonCard
        hagwon={item.parentHagwon}
        requestId={requestId}
        status={status}
        onChanged={() => setUpdates((count) => count + 1)}
        onAnswered={(nextStatus) => {
          handleConfirmedStatus(nextStatus);
          setUpdates((count) => count + 1);
        }}
      />
    ) : null;
  }

  if (item.type === 'accountClosing') {
    return item.accountClosing ? (
      <AccountClosingCard
        closing={item.accountClosing}
        requestId={requestId}
        onChanged={() => setUpdates((count) => count + 1)}
        onAnswered={(nextStatus) => {
          handleConfirmedStatus(nextStatus);
          setUpdates((count) => count + 1);
        }}
      />
    ) : null;
  }

  if (item.type === 'parentProof') {
    return item.parentProof ? (
      <ParentProofCard
        proof={item.parentProof}
        requestId={requestId}
        onChanged={() => setUpdates((count) => count + 1)}
        onAnswered={(nextStatus) => {
          handleConfirmedStatus(nextStatus);
          setUpdates((count) => count + 1);
        }}
      />
    ) : null;
  }

  if (item.type === 'hagwonEnding') {
    return item.hagwonEnding ? (
      <HagwonEndingCard
        ending={item.hagwonEnding}
        requestId={requestId}
        onChanged={() => setUpdates((count) => count + 1)}
        onAnswered={(nextStatus) => {
          handleConfirmedStatus(nextStatus);
          setUpdates((count) => count + 1);
        }}
      />
    ) : null;
  }

  if (item.type === 'parentFeedback') {
    return item.parentFeedback ? (
      <ParentFeedbackCard
        feedback={item.parentFeedback}
        requestId={requestId}
        status={status}
        onAnswered={(nextStatus) => {
          handleConfirmedStatus(nextStatus);
          setUpdates((count) => count + 1);
        }}
      />
    ) : null;
  }

  return (
    <Card
      item={item}
      displayedThemeColor={displayedThemeColor}
      messageId={messageId}
      myId={myId}
      requestId={requestId}
      userId={userId}
      username={username}
      status={(item.type !== 'parentLink' && confirmedStatus) || status}
      onSetStatus={handleConfirmedStatus}
      onChanged={() => setUpdates((count) => count + 1)}
    />
  );

  function handleConfirmedStatus(nextStatus: string) {
    setStatus(nextStatus);
    if (channelId && messageId) {
      onUpdateMessageSettings({
        channelId,
        messageId,
        settings: { approvalCardStatus: nextStatus }
      });
    }
  }
}
