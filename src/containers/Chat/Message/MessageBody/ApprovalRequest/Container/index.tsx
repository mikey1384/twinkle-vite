import React, { useState } from 'react';
import { MIKEY_USER_ID } from '~/constants/defaultValues';
import { css } from '@emotion/css';
import {
  Color,
  liftedBoxShadow,
  liftedBoxShadowDarker,
  borderRadius
} from '~/constants/css';
import { useAppContext, useManagementContext } from '~/contexts';
import ApprovalButtons from './ApprovalButtons';
import ApprovalResult from './ApprovalResult';
import ApprovalResultForRequester from './ApprovalResultForRequester';
import Details from './Details';
import type { SignupReason } from '~/helpers/signupReason';
import { useReplyCardPresentation } from '../../ReplyCardPresentation';

export default function Container({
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
  const inReply = useReplyCardPresentation();
  const [submitting, setSubmitting] = useState(false);
  const [isApproved, setIsApproved] = useState(false);
  const approveRequest = useAppContext((v) => v.requestHelpers.approveRequest);
  const onApproveRequest = useManagementContext(
    (v) => v.actions.onApproveRequest
  );

  return (
    <div
      className={css`
        border-radius: ${borderRadius};
        box-shadow: ${liftedBoxShadow};
        background: ${Color.whiteGray()};
        &:hover {
          background: ${Color.highlightGray()};
          box-shadow: ${liftedBoxShadowDarker};
        }
      `}
      style={{
        width: '100%',
        padding: inReply ? '1rem' : '2rem 0',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        flexDirection: 'column',
        marginTop: inReply ? '0.5rem' : '1.5rem',
        marginBottom: inReply ? 0 : '3rem'
      }}
    >
      {!inReply && <div
        style={{
          fontWeight: 'bold',
          fontSize: '2rem',
          color: Color.logoBlue()
        }}
      >
        {username}
      </div>}
      <Details
        content={content}
        signupReason={signupReason}
        type={type}
        messageId={messageId}
        displayedThemeColor={displayedThemeColor}
      />
      {userId === myId && status !== 'pending' && (
        <ApprovalResultForRequester
          style={{ marginTop: '1.5rem' }}
          status={status}
          type={type}
        />
      )}
      {userId !== myId && (type !== 'dob' || myId === MIKEY_USER_ID) && (
        <>
          {status === 'pending' ? (
            <ApprovalButtons
              submitting={submitting}
              isApproved={isApproved}
              onSubmit={handleSubmit}
              userId={userId}
            />
          ) : (
            <ApprovalResult
              status={status}
              userId={userId}
              onSetStatus={onSetStatus}
              type={type}
            />
          )}
        </>
      )}
    </div>
  );

  async function handleSubmit({
    isApproved,
    userId
  }: {
    isApproved: boolean;
    userId: number;
  }) {
    setSubmitting(true);
    setIsApproved(isApproved);
    const data: {
      dob?: string;
      meetupDetails?: string;
    } = {};

    try {
      if (type === 'dob') data.dob = content;

      const status = await approveRequest({
        isApproved,
        type,
        userId,
        data
      });

      onSetStatus(status);
      onApproveRequest({ userId, status, requestType: type });
    } catch (error) {
      console.error('Error in handleSubmit:', error);
    } finally {
      setSubmitting(false);
    }
  }
}
