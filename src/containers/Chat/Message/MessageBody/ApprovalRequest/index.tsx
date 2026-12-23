import React, { useEffect, useState } from 'react';
import Card from './Card';
import Loading from '~/components/Loading';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { socket } from '~/constants/sockets/api';
import type { SignupReason } from '~/helpers/signupReason';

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
  const [type, setType] = useState('');
  const [content, setContent] = useState(null);
  const [signupReason, setSignupReason] = useState<SignupReason | null>(null);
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
    init();
    async function init() {
      try {
        const requestItem = await loadApprovalItemById(requestId);
        setType(requestItem.type);
        setContent(requestItem.content);
        setSignupReason(requestItem.signupReason || null);
        setStatus(requestItem.status);
      } catch (error) {
        // Not visible to this viewer (or gone): render nothing rather than an
        // endless spinner.
        console.error(error);
        setUnavailable(true);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestId]);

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
      if (Number(userId) === Number(myId) &&
          (resultType === 'dob' || resultType === 'mentor') && resultType === type) {
        handleConfirmedStatus(resultStatus);
      }
    }

    return function cleanUp() {
      socket.off('approval_result_received', handleApprovalResultReceived);
    };
  });

  if (unavailable) return null;

  if (!content) return <Loading />;

  return (
    <Card
      content={content}
      signupReason={signupReason}
      displayedThemeColor={displayedThemeColor}
      messageId={messageId}
      myId={myId}
      userId={userId}
      username={username}
      status={confirmedStatus || status}
      type={type}
      onSetStatus={handleConfirmedStatus}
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
