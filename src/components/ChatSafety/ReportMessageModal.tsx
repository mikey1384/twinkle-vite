import React, { useEffect, useId, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Modal from '~/components/Modal';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import { useAppContext, useKeyContext } from '~/contexts';
import type { AppChatReportRequest } from '~/containers/Build/PreviewPanel/helpers/appChatReport';
import useBlockedUsers, { canBlockUser } from '~/helpers/hooks/useBlockedUsers';
import BlockUserModal from './BlockUserModal';
import {
  safetyFieldsetClass,
  safetyHintClass,
  safetyNoteClass,
  safetyOptionClass,
  safetyTextClass
} from './styles';

// Kept in sync with CHAT_REPORT_REASONS in twinkle-api
// controllers/chat/model/messageReports.ts.
export const CHAT_REPORT_REASON_OPTIONS = [
  {
    value: 'harassment',
    label: 'Bullying or harassment',
    hint: 'Mean, threatening or hurtful messages'
  },
  {
    value: 'sexual',
    label: 'Sexual content',
    hint: 'Sexual words, pictures or requests'
  },
  {
    value: 'personal_info',
    label: 'Asking for personal info',
    hint: 'Your address, school, phone number, photos or passwords'
  },
  {
    value: 'spam',
    label: 'Spam or scam',
    hint: 'Tricks, fake offers or the same message over and over'
  },
  { value: 'other', label: 'Something else', hint: 'Tell us in the note' }
] as const;

const NOTE_MAX_LENGTH = 500;
const RECEIVED_MESSAGE = 'Thanks. Our team will look at this.';

// Reports one chat message, (subject "cover") a member's platinum cover
// photo, (subject "notice") a shared-moment notice in a DM, or (subject "app")
// a message, post, comment or picture in an app; all go through the same report pipeline.
export default function ReportMessageModal({
  messageId = 0,
  subject = 'message',
  coverKey = '',
  momentId = 0,
  revision = 0,
  appReport,
  reportedUser: givenUser,
  canBlock = true,
  onHide
}: {
  messageId?: number;
  subject?: 'message' | 'cover' | 'notice' | 'app';
  // the cover photo on screen when the form opened
  coverKey?: string;
  // the notice and the revision on screen when the form opened
  momentId?: number;
  revision?: number;
  // what the app handed over, and how to send it
  appReport?: AppChatReportRequest;
  canBlock?: boolean;
  reportedUser: { id: number; username: string };
  onHide: () => void;
}) {
  const reportChatMessage = useAppContext(
    (v) => v.requestHelpers.reportChatMessage
  );
  const reportProfileCover = useAppContext(
    (v) => v.requestHelpers.reportProfileCover
  );
  const reportSocialMoment = useAppContext(
    (v) => v.requestHelpers.reportSocialMoment
  );
  const subjectLabel =
    subject === 'cover'
      ? 'cover photo'
      : subject === 'notice'
        ? 'notice'
        : appReport?.noun || 'message';
  const myId = Number(useKeyContext((v) => v.myState.userId) || 0);
  const blockList = useBlockedUsers(canBlock);
  // An app only says who it thinks wrote the message: Block uses the member
  // the server names once the report is in.
  const [confirmedUser, setConfirmedUser] = useState<{
    id: number;
    username: string;
  } | null>(null);
  const reportedUser = confirmedUser || givenUser;
  const reportedName = reportedUser.username || 'The other player';
  const [includeScreenshot, setIncludeScreenshot] = useState(true);
  const [screenshotBroken, setScreenshotBroken] = useState(false);
  const groupName = useId();
  const noteId = useId();
  const doneButtonRef = useRef<HTMLButtonElement>(null);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [blockModalShown, setBlockModalShown] = useState(false);
  const canOfferBlock =
    canBlock &&
    reportedUser.id > 0 &&
    canBlockUser(blockList, reportedUser.id, myId) &&
    blockList.status === 'loaded' &&
    !blockList.blockedIds.has(reportedUser.id);

  useEffect(() => {
    if (sent) doneButtonRef.current?.focus({ preventScroll: true });
  }, [sent]);

  return (
    <>
      <Modal
        modalKey="ReportMessageModal"
        isOpen={!blockModalShown}
        onClose={onHide}
        hasHeader
        title={sent ? 'Report sent' : `Report this ${subjectLabel}`}
        size="sm"
        closeOnBackdropClick={!submitting}
        closeOnEscape={!submitting}
        showCloseButton={!submitting}
        footer={
          sent ? (
            <>
              {canOfferBlock && (
                <Button
                  variant="ghost"
                  color="darkRed"
                  style={{ marginRight: '0.7rem' }}
                  onClick={() => setBlockModalShown(true)}
                >
                  <Icon icon="ban" />
                  <span style={{ marginLeft: '0.7rem' }}>
                    Block {reportedUser.username}
                  </span>
                </Button>
              )}
              <Button buttonRef={doneButtonRef} color="blue" onClick={onHide}>
                Done
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="ghost"
                style={{ marginRight: '0.7rem' }}
                disabled={submitting}
                onClick={onHide}
              >
                Cancel
              </Button>
              <Button
                color="darkRed"
                disabled={!reason || submitting}
                loading={submitting}
                onClick={handleSubmit}
              >
                Send report
              </Button>
            </>
          )
        }
      >
        {sent ? (
          <div role="status" className={safetyTextClass}>
            <p style={{ margin: 0, fontWeight: 700 }}>{RECEIVED_MESSAGE}</p>
            <p className={safetyHintClass} style={{ marginTop: '0.8rem' }}>
              {reportedName} won’t be told who reported them.
            </p>
          </div>
        ) : (
          <form
            className={safetyTextClass}
            onSubmit={(event) => {
              event.preventDefault();
              if (reason && !submitting) handleSubmit();
            }}
          >
            {appReport?.text.trim() && (
              <blockquote className={quoteClass}>
                <b>{reportedName}</b>
                <span>{appReport.text}</span>
              </blockquote>
            )}
            {appReport?.screenshot && !screenshotBroken && (
              <label className={screenshotClass}>
                <input
                  type="checkbox"
                  checked={includeScreenshot}
                  onChange={(event) =>
                    setIncludeScreenshot(event.target.checked)
                  }
                />
                <img
                  src={appReport.screenshot}
                  alt="Your game screen"
                  onError={() => setScreenshotBroken(true)}
                />
                <span>
                  <span className="label">Send this screenshot too</span>
                  <span className="hint">Only our safety team can see it.</span>
                </span>
              </label>
            )}
            <fieldset className={safetyFieldsetClass}>
              <legend>What’s wrong with this {subjectLabel}?</legend>
              {CHAT_REPORT_REASON_OPTIONS.map((option) => (
                <label key={option.value} className={safetyOptionClass}>
                  <input
                    type="radio"
                    name={groupName}
                    value={option.value}
                    checked={reason === option.value}
                    onChange={() => {
                      setReason(option.value);
                      setError('');
                    }}
                  />
                  <span>
                    <span className="label">{option.label}</span>
                    <span className="hint">{option.hint}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <label htmlFor={noteId} className={safetyNoteClass}>
              Add a note (optional)
            </label>
            <textarea
              id={noteId}
              className={textareaClass}
              value={note}
              maxLength={NOTE_MAX_LENGTH}
              rows={3}
              placeholder="Anything else we should know?"
              onChange={(event) => setNote(event.target.value)}
            />
            <p className={safetyHintClass}>
              {reportedName} won’t be told who reported them.
            </p>
            {error && (
              <p role="alert" className={errorClass}>
                {error}
              </p>
            )}
          </form>
        )}
      </Modal>
      {blockModalShown && (
        <BlockUserModal
          user={reportedUser}
          mode="block"
          onHide={() => setBlockModalShown(false)}
          onDone={onHide}
        />
      )}
    </>
  );

  async function handleSubmit() {
    if (!reason) return;
    setSubmitting(true);
    setError('');
    try {
      if (appReport) {
        const result = await appReport.send({
          reason,
          note: note.trim() || undefined,
          includeScreenshot: includeScreenshot && !screenshotBroken
        });
        if (result?.reported) setConfirmedUser(result.reported);
      } else if (subject === 'notice') {
        await reportSocialMoment({
          momentId,
          revision,
          reason,
          note: note.trim() || undefined
        });
      } else if (subject === 'cover') {
        await reportProfileCover({
          userId: reportedUser.id,
          coverKey,
          reason,
          note: note.trim() || undefined
        });
      } else {
        await reportChatMessage({
          messageId,
          reason,
          note: note.trim() || undefined
        });
      }
      setSent(true);
    } catch (submitError: any) {
      setError(
        submitError?.message && !(submitError.status >= 500)
          ? submitError.message
          : 'The report couldn’t be sent. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }
}

const textareaClass = css`
  display: block;
  width: 100%;
  box-sizing: border-box;
  margin-top: 0.6rem;
  padding: 1rem 1.2rem;
  border: 1px solid var(--ui-border, #cbd5e1);
  border-radius: 8px;
  font: inherit;
  font-size: 1.5rem;
  line-height: 1.45;
  resize: vertical;
  &:focus-visible {
    outline: 2px solid #334155;
    outline-offset: 1px;
  }
`;

const quoteClass = css`
  margin: 0 0 1.2rem;
  padding: 0.9rem 1.2rem;
  border-left: 3px solid #94a3b8;
  border-radius: 4px;
  background: #f1f5f9;
  overflow-wrap: anywhere;
  b {
    margin-right: 0.8rem;
  }
`;

const screenshotClass = css`
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1.4rem;
  padding: 0.8rem 0.9rem;
  border: 1px solid var(--ui-border, #cbd5e1);
  border-radius: 8px;
  cursor: pointer;
  input {
    flex: none;
    width: 2rem;
    height: 2rem;
  }
  img {
    flex: none;
    width: 8rem;
    height: 5.4rem;
    object-fit: contain;
    border-radius: 4px;
    background: #0f172a;
  }
  .label {
    display: block;
    font-weight: 700;
  }
  .hint {
    display: block;
    font-size: 1.3rem;
    color: #475569;
  }
`;

const errorClass = css`
  margin: 1rem 0 0;
  color: #b42318;
  font-size: 1.4rem;
  font-weight: 700;
`;
