import React, { useEffect, useId, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Modal from '~/components/Modal';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import { useAppContext, useKeyContext } from '~/contexts';
import type { AppChatReportRequest } from '~/containers/Build/PreviewPanel/helpers/appChatReport';
import useBlockedUsers, { canBlockUser } from '~/helpers/hooks/useBlockedUsers';
import BlockUserModal from './BlockUserModal';
import { REPORT_WORDS, type ReportLang, type ReportSubject } from './reportWords';
import {
  safetyFieldsetClass,
  safetyHintClass,
  safetyNoteClass,
  safetyOptionClass,
  safetyTextClass
} from './styles';

// Kept in sync with CHAT_REPORT_REASONS in twinkle-api
// controllers/chat/model/messageReports.ts.
const REASONS = ['harassment', 'sexual', 'personal_info', 'spam', 'other'] as const;

const NOTE_MAX_LENGTH = 500;

// Reports one chat message, (subject "cover") a member's platinum cover
// photo, (subject "notice") a shared-moment notice in a DM, or (subject "app")
// something or someone in an app, or the whole app; all go through the same report pipeline.
export default function ReportMessageModal({
  messageId = 0,
  subject = 'message',
  coverKey = '',
  momentId = 0,
  revision = 0,
  appReport,
  reportedUser: givenUser,
  canBlock = true,
  lang = 'en',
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
  lang?: ReportLang;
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
  const t = REPORT_WORDS[lang];
  const subjectLabel: ReportSubject =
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
  const reportedName = reportedUser.username || t.someone;
  const [includeScreenshot, setIncludeScreenshot] = useState(true);
  const [screenshotBroken, setScreenshotBroken] = useState(false);
  const [pictureBroken, setPictureBroken] = useState(false);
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
        title={sent ? t.sent : t.title(subjectLabel)}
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
                {t.done}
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
                {t.cancel}
              </Button>
              <Button
                color="darkRed"
                disabled={!reason || submitting}
                loading={submitting}
                onClick={handleSubmit}
              >
                {t.send}
              </Button>
            </>
          )
        }
      >
        {sent ? (
          <div role="status" className={safetyTextClass}>
            <p style={{ margin: 0, fontWeight: 700 }}>{t.received}</p>
            <p className={safetyHintClass} style={{ marginTop: '0.8rem' }}>
              {t.wontBeTold(subjectLabel, reportedName)}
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
            {appReport && (appReport.text.trim() || appReport.image || subjectLabel === 'player') && (
              <blockquote className={quoteClass}>
                {subjectLabel !== 'app' && <b>{reportedName}</b>}
                <span>{appReport.text}</span>
                {appReport.image && !pictureBroken && (
                  <img src={appReport.image} alt="" onError={() => setPictureBroken(true)} />
                )}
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
              <legend>{t.whatIsWrong(subjectLabel)}</legend>
              {REASONS.map((option) => (
                <label key={option} className={safetyOptionClass}>
                  <input
                    type="radio"
                    name={groupName}
                    value={option}
                    checked={reason === option}
                    onChange={() => {
                      setReason(option);
                      setError('');
                    }}
                  />
                  <span>
                    <span className="label">{t.reasons[option][0]}</span>
                    <span className="hint">{option === 'other' && subjectLabel === 'app' ? t.otherForApp : t.reasons[option][1]}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <label htmlFor={noteId} className={safetyNoteClass}>
              {t.addNote}
            </label>
            <textarea
              id={noteId}
              className={textareaClass}
              value={note}
              maxLength={NOTE_MAX_LENGTH}
              rows={3}
              placeholder={t.notePlaceholder}
              onChange={(event) => setNote(event.target.value)}
            />
            <p className={safetyHintClass}>
              {t.wontBeTold(subjectLabel, reportedName)}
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
          : t.failed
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
  white-space: pre-line;
  b {
    margin-right: 0.8rem;
  }
  img {
    display: block;
    max-width: 100%;
    max-height: 16rem;
    margin-top: 0.8rem;
    border-radius: 6px;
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
