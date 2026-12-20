import React, { useLayoutEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { QRCodeSVG } from 'qrcode.react';
import Button from '~/components/Button';
import Modal from '~/components/Modal';
import Input from '~/components/Texts/Input';
import { useAppContext } from '~/contexts';
import { Color } from '~/constants/css';
import { QuestNote } from '~/containers/BridgeBuilderQuest/StepCard';
import { getErrorMessage } from '~/helpers/errorMessageHelpers';
import { ClassroomPrint, CopyLinkButton } from './ClassroomShare';
import {
  leadClass,
  type Classroom,
  type PendingStudentCard,
  type StudentCardAction
} from './shared';

type IssuedCard = PendingStudentCard & { joinUrl: string };
type Dialog =
  | { step: 'create' }
  | { step: 'reissue' | 'revoke'; card: PendingStudentCard }
  | { step: 'share'; card: IssuedCard };

export default function StudentCards({
  classroom,
  disabled,
  onOpenChange,
  onUpdated
}: {
  classroom: Classroom;
  disabled: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated: (cards: PendingStudentCard[]) => void;
}) {
  const manage = useAppContext((v) => v.requestHelpers.manageStudentCard);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const pending = classroom.studentCards || [];
  const trimmed = name.trim();
  const sameName = pending.some(
    (c) => c.firstName.toLowerCase() === trimmed.toLowerCase()
  );
  const joined =
    !!trimmed &&
    classroom.roster?.some(
      (c) => c.firstName?.toLowerCase() === trimmed.toLowerCase()
    );
  const full = classroom.code.state === 'full';
  const stale =
    dialog &&
    'card' in dialog &&
    !pending.some(
      (c) => c.id === dialog.card.id && c.version === dialog.card.version
    );
  const sharing = dialog?.step === 'share';
  const open = !!dialog;

  // Hide the reusable class invitation while handing one student a card.
  useLayoutEffect(() => {
    if (!open) return;
    onOpenChange(true);
    return () => onOpenChange(false);
  }, [open, onOpenChange]);

  if (full && !pending.length && !open) return null;

  return (
    <>
      <Button
        icon="user-plus"
        variant="soft"
        color="logoBlue"
        aria-haspopup="dialog"
        disabled={disabled}
        onClick={() => show({ step: 'create' })}
      >
        {full ? 'Student sign-in cards' : 'Create student account'}
      </Button>
      {dialog && (
        <Modal
          modalKey="StudentCards"
          isOpen
          size="sm"
          title={
            sharing
              ? 'Student sign-in card'
              : full || dialog.step !== 'create'
                ? 'Student sign-in cards'
                : 'Create student account'
          }
          onClose={() => show(null)}
          showCloseButton={!busy}
          closeOnBackdropClick={!busy && !sharing}
          closeOnEscape={!busy}
        >
          <div className={column}>
            {stale ? (
              <QuestNote tone="info">
                This card is no longer active. Check your class roster.
              </QuestNote>
            ) : sharing ? (
              <ShareCard card={dialog.card} classroom={classroom} />
            ) : dialog.step === 'create' ? (
              <>
                {full ? (
                  <QuestNote tone="info">
                    This class is full. You can still revoke a card.
                  </QuestNote>
                ) : (
                  <form
                    className={column}
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (trimmed)
                        submit({ action: 'create', firstName: trimmed });
                    }}
                  >
                    <label>
                      <b>Student’s first name</b>
                      <Input
                        autoFocus
                        aria-label="Student’s first name"
                        value={name}
                        style={{ marginTop: '0.5rem' }}
                        disabled={busy}
                        maxLength={40}
                        onChange={(value) => {
                          setError('');
                          setName(value);
                        }}
                      />
                    </label>
                    <p className={leadClass}>
                      {sameName
                        ? `There’s already a card for ${trimmed}. Replace it below unless this is a different student.`
                        : joined
                          ? `A student named ${trimmed} already joined. Only make a card for a different student.`
                          : `Give them a one-time card for ${classroom.className}. They’ll choose a private password when they scan it.`}
                    </p>
                    <Button
                      type="submit"
                      color="logoBlue"
                      loading={busy}
                      disabled={!trimmed || busy}
                    >
                      {sameName || joined
                        ? 'Make a separate card'
                        : 'Make sign-in card'}
                    </Button>
                  </form>
                )}
                {!!pending.length && (
                  <section className={column}>
                    <b>Waiting for first sign-in ({pending.length})</b>
                    {pending.map((card) => (
                      <div className={row} key={card.id}>
                        <div style={{ flex: '1 1 12rem' }}>
                          <b>{card.firstName}</b>
                          <div>@{card.username}</div>
                        </div>
                        {(['reissue', 'revoke'] as const).map((step) => (
                          <Button
                            key={step}
                            size="sm"
                            style={{ minHeight: 40 }}
                            variant="ghost"
                            color={
                              step === 'reissue' ? 'logoBlue' : 'darkerGray'
                            }
                            disabled={busy || (full && step === 'reissue')}
                            onClick={() => show({ step, card })}
                          >
                            {step === 'reissue' ? 'Replace' : 'Revoke'}
                          </Button>
                        ))}
                      </div>
                    ))}
                  </section>
                )}
              </>
            ) : (
              <>
                <p className={leadClass}>
                  {dialog.step === 'reissue' ? 'Replace' : 'Revoke'} the card
                  for{' '}
                  <b>
                    {dialog.card.firstName} (@{dialog.card.username})
                  </b>
                  ? The old QR code and link will stop working.
                </p>
                <div className={row}>
                  <Button
                    variant="ghost"
                    disabled={busy}
                    onClick={() => show({ step: 'create' })}
                  >
                    Cancel
                  </Button>
                  <Button
                    color={dialog.step === 'revoke' ? 'redOrange' : 'logoBlue'}
                    disabled={busy || (full && dialog.step === 'reissue')}
                    loading={busy}
                    onClick={() =>
                      submit({
                        action: dialog.step,
                        cardId: dialog.card.id,
                        version: dialog.card.version
                      })
                    }
                  >
                    {dialog.step === 'reissue' ? 'Replace card' : 'Revoke card'}
                  </Button>
                </div>
              </>
            )}
            {error && <QuestNote tone="warning">{error}</QuestNote>}
            {(stale || sharing) && (
              <Button color="logoBlue" onClick={() => show(null)}>
                Done
              </Button>
            )}
          </div>
        </Modal>
      )}
    </>
  );

  function show(next: Dialog | null) {
    if (submitting.current) return;
    setError('');
    if (!next) setName('');
    setDialog(next);
  }

  async function submit(command: StudentCardAction) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      const data = await manage(classroom.id, command);
      onUpdated(data.cards);
      setName('');
      setDialog(
        command.action === 'revoke'
          ? { step: 'create' }
          : { step: 'share', card: data.card }
      );
    } catch (err) {
      setError(
        getErrorMessage(err, 'Check the pending cards before trying again.')
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
}

// Only the issuing response contains the single-use link. Never cache it.
function ShareCard({
  card,
  classroom
}: {
  card: IssuedCard;
  classroom: Classroom;
}) {
  const [printing, setPrinting] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const expires = new Date(card.expiresAt * 1000).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
  const signInCard = (
    <div className={cardClass}>
      <b>
        {card.firstName} · {classroom.className}
      </b>
      <strong>@{card.username}</strong>
      <QRCodeSVG value={card.joinUrl} size={184} marginSize={4} />
      <div>Scan once to choose your Twinkle password.</div>
      <small>Use by {expires}</small>
    </div>
  );

  return (
    <>
      {signInCard}
      <div className={row}>
        <CopyLinkButton
          url={card.joinUrl}
          onError={() => setCopyFailed(true)}
        />
        <Button
          variant="soft"
          color="logoBlue"
          onClick={() => setPrinting(true)}
        >
          Print
        </Button>
      </div>
      {copyFailed && (
        <div>
          Copy this private link
          <div style={{ userSelect: 'all' }}>{card.joinUrl}</div>
        </div>
      )}
      {printing && (
        <ClassroomPrint onDone={() => setPrinting(false)}>
          {signInCard}
        </ClassroomPrint>
      )}
    </>
  );
}

const column = css`
  display: flex;
  flex-direction: column;
  gap: 1.4rem;
  width: 100%;
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: max(1.5rem, 14px);
  p {
    font-size: inherit;
  }
  section {
    border-top: 1px solid var(--ui-border);
    padding-top: 1.5rem;
  }
`;
const row = css`
  display: flex;
  gap: 0.6rem;
  align-items: center;
  flex-wrap: wrap;
  justify-content: center;
`;
const cardClass = css`
  align-self: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  max-width: 34rem;
  padding: 1.2rem;
  border: 1px dashed ${Color.darkGray()};
  border-radius: 1rem;
  text-align: center;
  font-size: max(1.5rem, 14px);
  overflow-wrap: anywhere;
  strong {
    font-size: 2rem;
  }
`;
