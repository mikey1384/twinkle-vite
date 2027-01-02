import React, { useState } from 'react';
import Button from '~/components/Button';
import Modal from '~/components/Modal';
import LegacyModalLayout from '~/components/Modal/LegacyModalLayout';
import Icon from '~/components/Icon';
import Dob from './Dob';
import Mentor from './Mentor';
import Meetup from './Meetup';
import MeetupReview from '~/containers/BridgeBuilderQuest/MeetupReview';
import { useAppContext, useManagementContext } from '~/contexts';
import { borderRadius, Color } from '~/constants/css';
import { css } from '@emotion/css';
import type { SignupReason } from '~/helpers/signupReason';
import { MIKEY_USER_ID } from '~/constants/defaultValues';
import { useMyState } from '~/helpers/hooks';
import { parseGuardianItem } from '../../Main/Approvals';
import { parseTeacherRequest } from '~/helpers/teacherRequest';

export default function ApproveModal({
  target,
  onSetApprovalModalTarget,
  onHide
}: {
  target: {
    userId: number;
    username: string;
    content: string;
    signupReason?: SignupReason | null;
    status: string;
    type: string;
    ownAltIds?: number[];
    timeStamp?: number;
    reviewEvidence?: string;
    reviewFingerprint?: string;
    id?: number | string;
  };
  onSetApprovalModalTarget: (target: any) => void;
  onHide: () => void;
}) {
  const [fingerprint, setFingerprint] = useState('');
  const revocation = target.type === 'meetupRevocation';
  const [error, setError] = useState('');
  const [reverting, setReverting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isApproved, setIsApproved] = useState(false);
  const [asStaff, setAsStaff] = useState(false);
  const { userId: myId } = useMyState();
  // what they asked for is the green button
  const isStaffRequest =
    target.type === 'mentor' && !!parseTeacherRequest(target.content)?.isStaff;
  const approveRequesterAsStaff = useAppContext(
    (v) => v.requestHelpers.approveRequesterAsStaff
  );
  const approveRequest = useAppContext((v) => v.requestHelpers.approveRequest);
  const revertApproval = useAppContext((v) => v.requestHelpers.revertApproval);
  const onApproveRequest = useManagementContext(
    (v) => v.actions.onApproveRequest
  );

  return (
    <Modal
      modalKey="ApproveModal"
      isOpen
      onClose={onHide}
      hasHeader={false}
      bodyPadding={0}
    >
      <LegacyModalLayout>
        <header>
          {revocation ? 'Review Bridge Builder unlock' : 'Approve Request'}
        </header>
        <main>
          <div
            style={{
              width: '100%',
              marginTop: '1rem',
              lineHeight: 1.7,
              textAlign: 'center'
            }}
          >
            {target.type === 'dob' && (
              <Dob
                username={target.username}
                content={target.content}
                signupReason={target.signupReason}
              />
            )}
            {target.type === 'mentor' && <Mentor content={target.content} />}
            {target.type === 'domainGuardian' && (() => {
              const item = parseGuardianItem(target.content);
              return (
                <div style={{ textAlign: 'left' }}>
                  <p>
                    <b>{item.childUsername || target.username}</b> asked a parent to buy <b>{item.domain}</b>
                    {item.appTitle ? <> for “{item.appTitle}”</> : null}.
                  </p>
                  <p>
                    Parent email they typed: <b>{item.parentEmail}</b>
                  </p>
                  {item.reasons.length > 0 && (
                    <div
                      className={css`
                        margin: 1rem 0;
                        padding: 1rem 1.2rem;
                        border-radius: ${borderRadius};
                        background: ${Color.wellGray()};
                        font-size: 1.4rem;
                      `}
                    >
                      <div style={{ fontWeight: 'bold', marginBottom: '0.4rem' }}>
                        Why this needs review:
                      </div>
                      <ul style={{ margin: 0, paddingLeft: '1.8rem' }}>
                        {item.reasons.map((reason, idx) => (
                          <li key={idx}>{reason}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <p style={{ fontSize: '1.3rem', opacity: 0.75 }}>
                    No verified parent is on record. Approve if this is really their parent: the request email goes out
                    and the kid is told. Reject if not: the kid is asked to have their parent send their email again.
                  </p>
                </div>
              );
            })()}
            {revocation && (
              <p>
                {target.username}&apos;s unlock depended on{' '}
                {target.ownAltIds?.map((id) => `#${id}`).join(', ')}, now
                recognized as the same person. Review the original decision and
                the check-in evidence before revoking the achievement.
              </p>
            )}
            {(target.type === 'bridgeTour' ||
              target.type === 'bridgeAmbassador') && (
              <div style={{ textAlign: 'left' }}>
                <p>
                  Review the{' '}
                  {target.type === 'bridgeAmbassador'
                    ? 'App Ambassador'
                    : 'tour'}{' '}
                  evidence for <b>{target.username}</b>.
                </p>
                <pre
                  className={css`
                    white-space: pre-wrap;
                    font-size: 1.3rem;
                    line-height: 1.5;
                    background: ${Color.wellGray()};
                    padding: 1rem;
                    border-radius: ${borderRadius};
                  `}
                >
                  {target.reviewEvidence || target.content}
                </pre>
              </div>
            )}
            {(target.type === 'meetup' || revocation) && (
              <>
                <Meetup username={target.username} content={target.content} />
                <MeetupReview
                  userId={target.userId}
                  onFingerprint={setFingerprint}
                />
              </>
            )}
          </div>
          {error && <p role="alert">{error}</p>}
          {revocation ? (
            target.status === 'pending' ? (
              <Button
                color="danger"
                variant="solid"
                disabled={!fingerprint || reverting}
                loading={reverting}
                onClick={handleMeetupRevocation}
              >
                Revoke Bridge Builder
              </Button>
            ) : (
              <p>Bridge Builder was revoked.</p>
            )
          ) : target.status === 'pending' ? (
            <div
              style={{
                marginTop: '3rem',
                width: '100%',
                display: 'flex',
                flexWrap: 'wrap',
                rowGap: '1rem',
                justifyContent: 'center'
              }}
            >
              <Button
                color="danger"
                variant="solid"
                disabled={
                  submitting ||
                  (target.type === 'meetup' && !fingerprint) ||
                  ((target.type === 'bridgeTour' ||
                    target.type === 'bridgeAmbassador') &&
                    !target.reviewFingerprint)
                }
                loading={submitting && !isApproved}
                onClick={() =>
                  handleSubmit({
                    isApproved: false,
                    userId: target.userId
                  })
                }
              >
                Reject
              </Button>
              <Button
                style={{ marginLeft: '1.5rem' }}
                variant="solid"
                color={isStaffRequest ? 'theme' : 'success'}
                disabled={
                  submitting ||
                  (target.type === 'meetup' && !fingerprint) ||
                  ((target.type === 'bridgeTour' ||
                    target.type === 'bridgeAmbassador') &&
                    !target.reviewFingerprint)
                }
                loading={submitting && isApproved && !asStaff}
                onClick={() =>
                  handleSubmit({
                    isApproved: true,
                    userId: target.userId
                  })
                }
              >
                {target.type === 'mentor' ? 'Approve as teacher' : 'Approve'}
              </Button>
              {target.type === 'mentor' && myId === MIKEY_USER_ID && (
                <Button
                  style={{ marginLeft: '1.5rem' }}
                  variant="solid"
                  color={isStaffRequest ? 'success' : 'theme'}
                  disabled={submitting}
                  loading={submitting && asStaff}
                  onClick={() =>
                    handleSubmit({
                      isApproved: true,
                      userId: target.userId,
                      staff: true
                    })
                  }
                >
                  Approve as staff
                </Button>
              )}
            </div>
          ) : (
            <div>
              <div
                style={{
                  marginTop: '2.5rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '1rem',
                  borderRadius,
                  boxShadow: '0px 4px 8px rgba(0, 0, 0, 0.2)',
                  background:
                    Color[
                      target.status === 'approved'
                        ? 'limeGreen'
                        : target.status === 'rejected'
                          ? 'redOrange'
                          : 'logoBlue'
                    ](),
                  color: '#fff',
                  fontWeight: 'bold'
                }}
              >
                <Icon
                  // 'settled': resolved on its own, never decided
                  icon={target.status === 'rejected' ? 'times' : 'check'}
                  style={{ marginRight: '0.7rem' }}
                />
                {target.status.toUpperCase()}
              </div>
              {target.type !== 'meetup' &&
                target.type !== 'bridgeTour' &&
                target.type !== 'bridgeAmbassador' && (
                <div
                  className={css`
                    margin-top: 1rem;
                    font-size: 1.3rem;
                    color: ${
                      reverting ? Color.lightGray() : Color.darkerGray()
                    };
                    display: flex;
                    justify-content: center;
                    align-items: center;
                  `}
                >
                  <Icon icon="undo" style={{ marginRight: '0.5rem' }} />
                  <span
                    onClick={handleRevert}
                    className={css`
                      cursor: ${reverting ? 'default' : 'pointer'};
                      ${
                        reverting
                          ? ''
                          : '&:hover { text-decoration: underline; }'
                      }
                    `}
                  >
                    revert
                  </span>
                </div>
              )}
            </div>
          )}
        </main>
        <footer>
          <Button
            variant="ghost"
            onClick={onHide}
            style={{ marginRight: '0.7rem' }}
          >
            Close
          </Button>
        </footer>
      </LegacyModalLayout>
    </Modal>
  );

  async function handleMeetupRevocation() {
    setReverting(true);
    setError('');
    try {
      const status = await revertApproval({
        userId: target.userId,
        type: 'meetup',
        fingerprint
      });
      onSetApprovalModalTarget({ ...target, status });
    } catch {
      setError(
        'Could not revoke Bridge Builder. Reopen the review to check the current evidence.'
      );
      setFingerprint('');
    } finally {
      setReverting(false);
    }
  }

  async function handleRevert() {
    setReverting(true);
    const status = await revertApproval({
      userId: target.userId,
      type: target.type
    });
    onApproveRequest({
      userId: target.userId,
      status,
      requestType: target.type
    });
    onSetApprovalModalTarget({
      ...target,
      status
    });
    setReverting(false);
  }

  async function handleSubmit({
    isApproved,
    userId,
    staff = false
  }: {
    isApproved: boolean;
    userId: number;
    staff?: boolean;
  }) {
    setSubmitting(true);
    setError('');
    setIsApproved(isApproved);
    setAsStaff(staff);
    const data: {
      dob?: string;
      fingerprint?: string;
      itemId?: number;
      orderId?: number;
    } = {};
    if (target.type === 'dob') data.dob = target.content;
    if (target.type === 'domainGuardian') {
      data.itemId = Number(target.id);
      data.orderId = parseGuardianItem(target.content).orderId || undefined;
    }
    if (target.type === 'meetup') data.fingerprint = fingerprint;
    if (target.type === 'bridgeTour' || target.type === 'bridgeAmbassador')
      data.fingerprint = target.reviewFingerprint;
    try {
      const status = staff
        ? await approveRequesterAsStaff(userId)
        : await approveRequest({
            isApproved,
            type: target.type,
            userId,
            data
          });
      onApproveRequest({ userId, status, requestType: target.type });
      onSetApprovalModalTarget({
        ...target,
        status
      });
    } catch {
      setError(
        'The decision was not confirmed. Reload the evidence and request before trying again.'
      );
      if (target.type === 'meetup') setFingerprint('');
    } finally {
      setSubmitting(false);
    }
  }
}
