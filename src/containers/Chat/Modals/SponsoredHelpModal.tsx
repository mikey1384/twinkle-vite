import React, { useEffect, useRef, useState } from 'react';
import { css, cx } from '@emotion/css';
import Modal from '~/components/Modal';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import { useAppContext } from '~/contexts';
import { Color, mobileMaxWidth } from '~/constants/css';
import {
  OPEN_WAND_DEFAULT_SPONSOR_CAP,
  OPEN_WAND_MAX_SPONSOR_CAP,
  OPEN_WAND_PER_PERSON_PERCENT,
  OPEN_WAND_PRESETS,
  openWandEditState,
  openWandEnergyLine,
  openWandModalCopy,
  openWandPresetKey,
  openWandPresetsFor,
  SPONSORED_HELP_MAX_OBJECTIVES,
  SPONSORED_HELP_OBJECTIVE_MAX,
  energyPercentLabel,
  type OpenWandContext,
  type OpenWandCardView,
  type SponsoredHelpPreview
} from '~/helpers/sponsoredHelp';
import {
  featureHealthErrorCode,
  reportFeatureHealth
} from '~/helpers/featureHealthBeacon';

export type SponsoredHelpTarget =
  | { channelId: number }
  | {
      parentType: string;
      parentId: number;
      rootCommentId?: number | null;
      targetCommentId?: number | null;
      subjectId?: number | null;
    };

const KIND_ICON: Record<string, string> = {
  lumine_build: 'code-branch',
  chat_session: 'comment',
  open_page: 'arrow-right',
  app_address: 'globe',
  not_possible: 'ban',
  not_right: 'exclamation-triangle'
};

// ✨ Polish (inline, like the recommendation note, Mikey 12-09): the words are
// simply replaced, never marked as AI-polished, and the member's own wording
// is kept for one-tap Undo until they edit it or pick a preset.
export const WAND_POLISH_MIN_LENGTH = 10;
// the character count shows only near the limit
const COUNTER_RATIO = 0.8;
const OPEN_TASK_FIELD = 'task';
const thingField = (index: number) => `thing-${index}`;

// The server keeps one line per instruction (every run of whitespace becomes
// one space), so the textarea only wraps for reading: typed or pasted line
// breaks become spaces and Enter adds nothing (it never submits either).
export function oneLineObjective(value: string) {
  return String(value || '').replace(/\r\n?|\n/g, ' ');
}

// Polished words, as the server will keep them, within the field's limit
// (cut at a word boundary when the reply runs long).
export function fitWandObjective(value: string, maxLength: number) {
  let text = String(value || '').replace(/\s+/g, ' ').trim();
  if (text.length <= maxLength) return text;
  text = text.slice(0, maxLength);
  if (/[\uD800-\uDBFF]$/.test(text)) text = text.slice(0, -1);
  const lastSpace = text.lastIndexOf(' ');
  if (lastSpace >= maxLength * 0.6) text = text.slice(0, lastSpace);
  return text.replace(/[\s,;:–—-]+$/, '').trim();
}

export function canPolishWandObjective(value: string) {
  // UTF-16 length, like the textarea maxLength and the server's check
  return String(value || '').trim().length >= WAND_POLISH_MIN_LENGTH;
}

// grows with the words from its rows up to the CSS max-height (~5 lines)
function fitTextareaHeight(element: HTMLTextAreaElement | null) {
  if (!element) return;
  element.style.height = 'auto';
  const border = element.offsetHeight - element.clientHeight;
  element.style.height = `${element.scrollHeight + Math.max(0, border)}px`;
}

function handleObjectiveKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
  if (event.key === 'Enter' && !event.nativeEvent?.isComposing) {
    event.preventDefault();
  }
}

// The magic wand (twinkle-api helpers/sponsoredHelp/cards.ts): the sender
// writes 1 to 3 short things for Zero/Ciel to do for the other person,
// picks Zero or Ciel and some of their own AI Energy, then reads
// Zero/Ciel's plan for every objective and the total estimate before
// sending. In a one-on-one chat it becomes a message; by a comment box it
// becomes a comment addressed to the person being replied to. The server
// decides what is possible; this only collects the request and shows the
// preview it wrote.
//
// Open mode (twinkle-api helpers/sponsoredHelp/openCards.ts; the Subject
// composer's attach menu): a card for anyone who reads the post, inserted
// into the text being written. One compact sheet: what Zero/Ciel helps with
// (a pick or typed; nothing is picked until the member chooses, and the
// domain pick shows only while domain sales are open to them), Zero or
// Ciel, how many people to sponsor (first come, first served; 0 allowed:
// after them, or with 0, people use their own AI Energy), the honest worst
// case, Insert.
//
// Open edit mode (openEditCard; the author's Edit on a posted card): the same
// sheet filled in with the card's words, Zero or Ciel and sponsor count.
// Save stays off until something valid changed; the server re-checks new
// words like a new card and answers with the canonical card (onEdited), so
// nothing here is shown before the server says so. Presses already made
// keep the words they were made with.
export default function SponsoredHelpModal({
  target,
  recipientUsername,
  percents = [5, 10, 25],
  maxObjectives = SPONSORED_HELP_MAX_OBJECTIVES,
  objectiveMaxLength = SPONSORED_HELP_OBJECTIVE_MAX,
  cardsSupported = true,
  open = false,
  openContext = 'subject',
  openDefaultSponsorCap = OPEN_WAND_DEFAULT_SPONSOR_CAP,
  openMaxSponsorCap = OPEN_WAND_MAX_SPONSOR_CAP,
  openPerPersonPercent = OPEN_WAND_PER_PERSON_PERCENT,
  openDomainHelpOpen = false,
  openEditCard = null,
  onEdited,
  onInserted,
  onHide,
  onSent
}: {
  target?: SponsoredHelpTarget | null;
  // an open wand card (see above) instead of an addressed one
  open?: boolean;
  // where the open card is being added (copy names the audience)
  openContext?: OpenWandContext;
  openDefaultSponsorCap?: number;
  openMaxSponsorCap?: number;
  openPerPersonPercent?: number;
  // domain sales are open to this member (config.domainHelpOpen): only then
  // is the domain pick offered
  openDomainHelpOpen?: boolean;
  // the open card was made: insert into draft or send immediately in chat
  onInserted?: (openCardId: number) => void | Promise<void>;
  // edit this posted open card instead of making one (see above)
  openEditCard?: OpenWandCardView | null;
  // the server's card after a saved edit
  onEdited?: (card: OpenWandCardView) => void;
  recipientUsername: string;
  percents?: number[];
  maxObjectives?: number;
  objectiveMaxLength?: number;
  // false: an API from before wand cards (one task, DMs only)
  cardsSupported?: boolean;
  onHide: () => void;
  onSent?: (result: any) => void;
}) {
  const previewSponsoredHelp = useAppContext((v) => v.requestHelpers.previewSponsoredHelp);
  const sendSponsoredHelpCard = useAppContext((v) => v.requestHelpers.sendSponsoredHelpCard);
  const sendSponsoredHelp = useAppContext((v) => v.requestHelpers.sendSponsoredHelp);
  const createOpenWandCard = useAppContext((v) => v.requestHelpers.createOpenWandCard);
  const editOpenWandCard = useAppContext((v) => v.requestHelpers.editOpenWandCard);
  const polishWriting = useAppContext((v) => v.requestHelpers.polishWriting);
  const editing = !!openEditCard;
  const [task, setTask] = useState(openEditCard?.task || '');
  // one key per sheet: a retried Insert (double tap, slow network) returns
  // the same card instead of making a second one
  const [clientKey] = useState(
    () => `ow-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  );
  // an edited card may already sponsor more than this sheet's usual maximum
  const maxSponsorCap = Math.max(openMaxSponsorCap, Math.min(openEditCard?.sponsorCap ?? 0, OPEN_WAND_MAX_SPONSOR_CAP));
  const [sponsorCap, setSponsorCap] = useState(
    openEditCard
      ? Math.max(0, Number(openEditCard.sponsorCap) || 0)
      : Math.max(0, Math.min(openDefaultSponsorCap, openMaxSponsorCap))
  );
  const [objectives, setObjectives] = useState<string[]>(['']);
  const [persona, setPersona] = useState<'zero' | 'ciel'>(openEditCard?.persona === 'ciel' ? 'ciel' : 'zero');
  const [percent, setPercent] = useState(percents.includes(10) ? 10 : percents[0]);
  const [preview, setPreview] = useState<SponsoredHelpPreview | null>(null);
  const [working, setWorking] = useState('');
  const [error, setError] = useState('');
  // one polish at a time; Undo and the quiet hint are kept per field
  const [polishingField, setPolishingField] = useState('');
  const [polishUndo, setPolishUndo] = useState<Record<string, string>>({});
  const [polishHint, setPolishHint] = useState<{
    field: string;
    text: string;
    error?: boolean;
  } | null>(null);
  // bumped by every edit, preset pick, row removal and close: a slow reply
  // whose number is no longer current is dropped
  const polishRequestRef = useRef(0);
  const polishFieldRef = useRef('');
  const mountedRef = useRef(true);
  // auto-growing textareas, refit when the width changes (a phone rotating)
  const autoFitRef = useRef<Set<HTMLTextAreaElement>>(new Set());
  const submitLockRef = useRef(false);
  const onInsertedRef = useRef(onInserted);
  const onHideRef = useRef(onHide);
  onInsertedRef.current = onInserted;
  onHideRef.current = onHide;
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      polishRequestRef.current += 1;
      polishFieldRef.current = '';
    };
  }, []);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let frame = 0;
    const refit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        for (const element of autoFitRef.current) {
          if (element.isConnected) fitTextareaHeight(element);
          else autoFitRef.current.delete(element);
        }
      });
    };
    window.addEventListener('resize', refit);
    window.addEventListener('orientationchange', refit);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', refit);
      window.removeEventListener('orientationchange', refit);
    };
  }, []);
  const personaName = persona === 'ciel' ? 'Ciel' : 'Zero';
  const isComment = !target || !('channelId' in target);
  const isOpen = open || editing || !target;
  const openModalCopy = openWandModalCopy(openContext);
  const dismissBlocked = working === 'insert';
  const handleClose = () => {
    if (dismissBlocked) return;
    onHide();
  };
  const polishing = !!polishingField;
  const canInsert = task.trim().length >= 3 && !working && !polishing;
  const editState = openEditCard
    ? openWandEditState(openEditCard, { task, persona, sponsorCap }, maxSponsorCap)
    : null;
  const canSave = !!editState?.canSave && !working && !polishing;
  const filled = objectives.map((text) => text.trim()).filter(Boolean);
  const canCheck =
    filled.length > 0 &&
    filled.every((text) => text.length >= 3) &&
    !working &&
    !polishing;
  const who = recipientUsername || preview?.recipientUsername || 'them';
  const max = cardsSupported ? Math.max(1, Math.min(maxObjectives, SPONSORED_HELP_MAX_OBJECTIVES)) : 1;

  return (
    <Modal
      modalKey="SponsoredHelpModal"
      isOpen
      onClose={handleClose}
      showCloseButton={!dismissBlocked}
      closeOnBackdropClick={!dismissBlocked}
      closeOnEscape={!dismissBlocked}
      title={editing ? 'Edit wand card' : isOpen ? openModalCopy.title : preview ? `${personaName}’s plan for ${who}` : `Have ${personaName} help ${who}`}
      size="md"
      footer={
        editing ? (
          <>
            <Button variant="ghost" onClick={onHide} style={{ marginRight: '0.7rem' }}>
              Cancel
            </Button>
            <Button
              color={persona === 'ciel' ? 'pink' : 'logoBlue'}
              loading={working === 'save'}
              disabled={!canSave}
              onClick={handleSave}
            >
              <Icon icon="check" style={{ marginRight: '0.7rem' }} />
              Save changes
            </Button>
          </>
        ) : isOpen ? (
          <>
            <Button
              variant="ghost"
              disabled={dismissBlocked}
              onClick={handleClose}
              style={{ marginRight: '0.7rem' }}
            >
              Cancel
            </Button>
            <Button
              color={persona === 'ciel' ? 'pink' : 'logoBlue'}
              loading={working === 'insert'}
              disabled={!canInsert}
              onClick={handleInsert}
            >
              <Icon icon="wand-magic-sparkles" style={{ marginRight: '0.7rem' }} />
              {openModalCopy.submitLabel}
            </Button>
          </>
        ) : preview ? (
          <>
            <Button variant="ghost" onClick={() => setPreview(null)} style={{ marginRight: '0.7rem' }}>
              <Icon icon="arrow-left" style={{ marginRight: '0.5rem' }} />
              Edit
            </Button>
            <Button
              color={persona === 'ciel' ? 'pink' : 'logoBlue'}
              loading={working === 'send'}
              disabled={!preview.canSend || !!working}
              onClick={handleSend}
            >
              <Icon icon="wand-magic-sparkles" style={{ marginRight: '0.7rem' }} />
              {isComment ? 'Post the card' : 'Send the card'}
            </Button>
          </>
        ) : (
          <>
            <Button variant="ghost" onClick={onHide} style={{ marginRight: '0.7rem' }}>
              Cancel
            </Button>
            <Button
              color={persona === 'ciel' ? 'pink' : 'logoBlue'}
              loading={working === 'check'}
              disabled={!canCheck}
              onClick={cardsSupported ? handleCheck : handleLegacySend}
            >
              <Icon icon="wand-magic-sparkles" style={{ marginRight: '0.7rem' }} />
              {cardsSupported ? 'Check the plan' : 'Send the button'}
            </Button>
          </>
        )
      }
    >
      {isOpen ? renderOpenCompose() : preview ? renderPreview(preview) : renderCompose()}
    </Modal>
  );

  function renderOpenCompose() {
    // an edited card's own pick stays shown even if it is no longer offered
    const offered = openWandPresetsFor({ domainHelpOpen: openDomainHelpOpen });
    const visiblePresets = editing
      ? OPEN_WAND_PRESETS.filter((preset) => offered.includes(preset) || preset.text === openEditCard?.task)
      : offered;
    const selectedPreset = visiblePresets.find((preset) => preset.text === task) || null;
    const custom = !selectedPreset;
    const hasCustomTask = custom && task.trim().length > 0;
    return (
      <div className={bodyClass} data-wand-open-compose data-wand-open-edit={editing || undefined}>
        {editing ? (
          <p className={editNoteClass}>
            <Icon icon="info-circle" />
            <span>Existing uses stay as-is; changes apply to new uses.</span>
          </p>
        ) : openContext === 'comment' ? (
          <p className={noteClass}>
            {personaName} can help anyone who sees your comment.
          </p>
        ) : openContext === 'chat' ? (
          <p className={noteClass}>
            {personaName} can help anyone in this chat.
          </p>
        ) : openContext === 'dm' ? (
          <p className={noteClass}>
            {personaName} can help
            {recipientUsername ? ` ${recipientUsername}` : ' them'} — or anyone
            you share the link with.
          </p>
        ) : null}
        <span className={labelClass}>What should {personaName} help with?</span>
        <div className={presetGridClass} role="radiogroup" aria-label="Pick one">
          {visiblePresets.map(({ text: value }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={task === value}
              className={cx(choiceClass, presetClass, task === value && (persona === 'ciel' ? cielOnClass : zeroOnClass))}
              onClick={() => {
                clearPolish(OPEN_TASK_FIELD);
                setTask(value);
              }}
            >
              {value}
            </button>
          ))}
        </div>
        <div className={fieldStackClass}>
          <textarea
            ref={autoFitTextarea}
            className={cx(ownTaskClass, hasCustomTask && (persona === 'ciel' ? ownTaskCielOnClass : ownTaskOnClass))}
            aria-label="Or write your own"
            placeholder="Or write your own"
            rows={2}
            value={custom ? task : ''}
            maxLength={objectiveMaxLength}
            onKeyDown={handleObjectiveKeyDown}
            onChange={(event) => {
              clearPolish(OPEN_TASK_FIELD);
              setTask(oneLineObjective(event.target.value));
              fitTextareaHeight(event.currentTarget);
            }}
          />
          {renderPolishBar({
            field: OPEN_TASK_FIELD,
            text: custom ? task : '',
            label: 'Polish your words with AI',
            undoLabel: 'Undo polish',
            apply: setTask
          })}
        </div>
        <div className={rowClass}>
          <span className={labelClass}>Who helps</span>
          <div className={choiceRowClass} role="radiogroup" aria-label="Who helps">
            {(['zero', 'ciel'] as const).map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={persona === value}
                className={cx(choiceClass, persona === value && (value === 'ciel' ? cielOnClass : zeroOnClass))}
                onClick={() => setPersona(value)}
              >
                {value === 'ciel' ? 'Ciel' : 'Zero'}
              </button>
            ))}
          </div>
        </div>
        <div className={rowClass}>
          <span className={labelClass} id="wand-sponsor-label">
            Sponsor up to {sponsorCap} {sponsorCap === 1 ? 'person' : 'people'}
          </span>
          <div className={stepperClass} role="group" aria-labelledby="wand-sponsor-label">
            <button
              type="button"
              aria-label="Fewer"
              disabled={sponsorCap <= 0}
              onClick={() => setSponsorCap((value) => Math.max(0, value - 1))}
            >
              <Icon icon="minus" />
            </button>
            <span aria-live="polite">{sponsorCap}</span>
            <button
              type="button"
              aria-label="More"
              disabled={sponsorCap >= maxSponsorCap}
              onClick={() => setSponsorCap((value) => Math.min(maxSponsorCap, value + 1))}
            >
              <Icon icon="plus" />
            </button>
          </div>
        </div>
        <div className={estimateClass}>
          <Icon icon="bolt" />
          <div>
            <strong>{openWandEnergyLine(sponsorCap, openPerPersonPercent)}</strong>
            <span>
              {sponsorCap > 0
                ? `The first ${sponsorCap === 1 ? 'person' : `${sponsorCap} people`} who press it use your Energy (never more than ${openPerPersonPercent}% each), and only what ${personaName} uses comes out. A spot is used when ${personaName} makes someone a plan, even if they then say No thanks. After that, people can still use the card with their own AI Energy. ${editing ? 'Changing the words uses a little too.' : 'Making the card uses a little too.'}`
                : `Everyone who uses it pays with their own AI Energy.`}{' '}
              Each person can use it once and sees a plan before anything happens.
            </span>
          </div>
        </div>
        {error ? <p className={errorClass}>{error}</p> : null}
      </div>
    );
  }

  async function handleInsert() {
    if (!canInsert || submitLockRef.current) return;
    submitLockRef.current = true;
    let handedOff = false;
    setWorking('insert');
    setError('');
    try {
      const trimmedTask = task.trim();
      const result = await createOpenWandCard({
        task: trimmedTask,
        presetKey: openWandPresetKey(trimmedTask) || undefined,
        persona,
        sponsorCap,
        clientKey
      });
      if (result?.openCardId) {
        handedOff = true;
        await onInsertedRef.current?.(Number(result.openCardId));
        if (mountedRef.current) {
          onHideRef.current();
        }
      } else if (mountedRef.current) {
        setError('Something went wrong. Please try again.');
      }
    } catch (insertError: any) {
      if (mountedRef.current) {
        setError(insertError?.message || 'Something went wrong. Please try again.');
      }
    } finally {
      if (!handedOff) {
        submitLockRef.current = false;
      }
      if (mountedRef.current) {
        setWorking('');
      }
    }
  }

  async function handleSave() {
    if (!openEditCard || !editState?.canSave || working) return;
    setWorking('save');
    setError('');
    try {
      const result = await editOpenWandCard(openEditCard.openCardId, {
        task: editState.task,
        polishOriginal: polishUndo[OPEN_TASK_FIELD],
        presetKey: openWandPresetKey(editState.task) || undefined,
        persona,
        sponsorCap
      });
      if (result?.card?.openCardId === openEditCard.openCardId) {
        onEdited?.(result.card);
        onHide();
      }
    } catch (saveError: any) {
      setError(saveError?.message || 'Something went wrong. Please try again.');
    } finally {
      setWorking('');
    }
  }

  function autoFitTextarea(element: HTMLTextAreaElement | null) {
    if (!element) return;
    autoFitRef.current.add(element);
    fitTextareaHeight(element);
  }

  function renderPolishBar({
    field,
    text,
    label,
    undoLabel,
    apply
  }: {
    field: string;
    text: string;
    label: string;
    undoLabel: string;
    apply: (next: string) => void;
  }) {
    const undoText = polishUndo[field];
    const hint = polishHint?.field === field ? polishHint : null;
    const busy = polishingField === field;
    const showCount = text.length >= Math.floor(objectiveMaxLength * COUNTER_RATIO);
    return (
      <div className={polishBarClass} data-wand-polish-bar={field}>
        {hint ? (
          <span
            className={cx(polishHintClass, hint.error && polishErrorClass)}
            role={hint.error ? 'alert' : 'status'}
          >
            {hint.text}
          </span>
        ) : null}
        {showCount ? (
          <span
            className={polishCountClass}
            data-full={text.length >= objectiveMaxLength || undefined}
            aria-live="polite"
          >
            {text.length}/{objectiveMaxLength}
          </span>
        ) : null}
        {undoText !== undefined ? (
          <button
            type="button"
            className={undoClass}
            aria-label={undoLabel}
            disabled={!!working}
            onClick={() => handleUndoPolish(field, apply)}
          >
            Undo
          </button>
        ) : (
          <button
            type="button"
            className={polishButtonClass}
            aria-label={label}
            title="Polish with AI"
            aria-busy={busy || undefined}
            data-loading={busy || undefined}
            disabled={polishing || !!working || !canPolishWandObjective(text)}
            onClick={() => handlePolish(field, text, apply)}
          >
            {busy ? <Icon icon="spinner" pulse /> : <span aria-hidden="true">✨</span>}
            <span>Polish</span>
          </button>
        )}
      </div>
    );
  }

  async function handlePolish(field: string, text: string, apply: (next: string) => void) {
    const source = text.trim();
    if (polishFieldRef.current || working || !canPolishWandObjective(source)) return;
    const request = ++polishRequestRef.current;
    polishFieldRef.current = field;
    setPolishingField(field);
    setPolishHint(null);
    try {
      const result = await polishWriting(source, { context: 'wand_objective' });
      if (request !== polishRequestRef.current || !mountedRef.current) return;
      const polished = fitWandObjective(String(result?.polishedText || ''), objectiveMaxLength);
      if (!polished || result?.unchanged || polished === source) {
        setPolishHint({ field, text: 'Reads well as it is.' });
        return;
      }
      setPolishUndo((current) => ({ ...current, [field]: text }));
      apply(polished);
      reportFeatureHealth({ feature: 'ai_polish_ui', outcome: 'applied', detail: 'wand_objective' });
    } catch (polishError: any) {
      if (request !== polishRequestRef.current || !mountedRef.current) return;
      const limited = polishError?.response?.status === 429 || polishError?.status === 429;
      reportFeatureHealth({
        feature: 'ai_polish_ui',
        outcome: 'error',
        detail: ['wand_objective', limited ? 'http_429' : featureHealthErrorCode(polishError)]
          .filter(Boolean)
          .join(':')
      });
      setPolishHint({
        field,
        error: true,
        text: limited ? 'Daily polish limit reached.' : 'Couldn’t polish this. Please try again.'
      });
    } finally {
      if (request === polishRequestRef.current) {
        polishFieldRef.current = '';
        if (mountedRef.current) setPolishingField('');
      }
    }
  }

  function handleUndoPolish(field: string, apply: (next: string) => void) {
    const original = polishUndo[field];
    if (original === undefined) return;
    apply(original);
    clearPolish(field);
    reportFeatureHealth({ feature: 'ai_polish_ui', outcome: 'undone', detail: 'wand_objective' });
  }

  function cancelPolish() {
    polishRequestRef.current += 1;
    polishFieldRef.current = '';
    setPolishingField('');
  }

  // their own edit or a preset pick replaces the polished wording
  function clearPolish(field: string) {
    if (polishFieldRef.current === field) cancelPolish();
    setPolishUndo((current) => {
      if (!(field in current)) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    setPolishHint((current) => (current?.field === field ? null : current));
  }

  // rows below the removed one move up: their Undo and hint move with them
  function removeObjective(index: number) {
    if (polishFieldRef.current) cancelPolish();
    const shift = (field: string) => {
      const match = /^thing-(\d+)$/.exec(field);
      if (!match) return field;
      const at = Number(match[1]);
      return at < index ? field : at === index ? '' : thingField(at - 1);
    };
    setPolishUndo((current) => {
      const next: Record<string, string> = {};
      for (const [field, value] of Object.entries(current)) {
        const moved = shift(field);
        if (moved) next[moved] = value;
      }
      return next;
    });
    setPolishHint((current) => {
      if (!current) return current;
      const moved = shift(current.field);
      return moved ? { ...current, field: moved } : null;
    });
    setObjectives((current) => current.filter((_, i) => i !== index));
  }

  function renderCompose() {
    return (
      <div className={bodyClass} data-wand-compose>
        <span className={labelClass}>
          What should {personaName} do for {who}?
          {max > 1 ? <span className={hintClass}>Up to {max} things, one per line</span> : null}
        </span>
        <ol className={objectiveListClass}>
          {objectives.map((text, index) => (
            <li key={index}>
              <span className={numberClass}>{index + 1}</span>
              <div className={fieldStackClass}>
                <textarea
                  ref={autoFitTextarea}
                  aria-label={`Thing ${index + 1}`}
                  rows={1}
                  value={text}
                  maxLength={objectiveMaxLength}
                  autoFocus={index === objectives.length - 1}
                  placeholder={
                    index === 0
                      ? 'For example: Make a game with Lumine'
                      : index === 1
                        ? 'For example: Quiz me on fractions'
                        : 'For example: Show me the Arena'
                  }
                  onKeyDown={handleObjectiveKeyDown}
                  onChange={(event) => {
                    const next = oneLineObjective(event.target.value);
                    clearPolish(thingField(index));
                    setObjectives((current) => current.map((value, i) => (i === index ? next : value)));
                    fitTextareaHeight(event.currentTarget);
                  }}
                />
                {/* empty rows stay clean; the bar appears once there are words */}
                {text.trim() || polishUndo[thingField(index)] !== undefined || polishHint?.field === thingField(index)
                  ? renderPolishBar({
                      field: thingField(index),
                      text,
                      label: `Polish thing ${index + 1} with AI`,
                      undoLabel: `Undo polish for thing ${index + 1}`,
                      apply: (next) =>
                        setObjectives((current) => current.map((value, i) => (i === index ? next : value)))
                    })
                  : null}
              </div>
              {objectives.length > 1 ? (
                <button
                  type="button"
                  className={removeClass}
                  aria-label={`Remove thing ${index + 1}`}
                  onClick={() => removeObjective(index)}
                >
                  <Icon icon="times" />
                </button>
              ) : null}
            </li>
          ))}
        </ol>
        {objectives.length < max ? (
          <button
            type="button"
            className={addClass}
            onClick={() => setObjectives((current) => [...current, ''])}
          >
            <Icon icon="plus" /> Add another
          </button>
        ) : null}
        <div className={rowClass}>
          <span className={labelClass}>Who helps</span>
          <div className={choiceRowClass} role="radiogroup" aria-label="Who helps">
            {(['zero', 'ciel'] as const).map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={persona === value}
                className={cx(choiceClass, persona === value && (value === 'ciel' ? cielOnClass : zeroOnClass))}
                onClick={() => setPersona(value)}
              >
                {value === 'ciel' ? 'Ciel' : 'Zero'}
              </button>
            ))}
          </div>
        </div>
        <div className={rowClass}>
          <span className={labelClass}>
            <Icon icon="bolt" style={{ marginRight: '0.5rem', color: Color.gold() }} />
            Your AI Energy to give
          </span>
          <div className={choiceRowClass} role="radiogroup" aria-label="AI Energy to give">
            {percents.map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={percent === value}
                className={cx(choiceClass, percent === value && energyOnClass)}
                onClick={() => setPercent(value)}
              >
                {value}%
              </button>
            ))}
          </div>
        </div>
        <p className={noteClass}>
          {isComment
            ? `The card goes on your comment for everyone to see; only ${who} can press it.`
            : `${who} gets a card.`}{' '}
          {personaName} shows them a plan and waits for their OK before doing anything. Only what{' '}
          {personaName} actually uses comes out of your Energy. The card lasts 7 days.
        </p>
        {error ? <p className={errorClass}>{error}</p> : null}
      </div>
    );
  }

  function renderPreview(current: SponsoredHelpPreview) {
    const over = !current.enough;
    return (
      <div className={bodyClass} data-wand-preview>
        <p className={summaryClass}>{current.summary}</p>
        <ol className={previewListClass}>
          {current.objectives.map((objective, index) => (
            <li key={index} data-kind={objective.kind}>
              <span className={numberClass}>{index + 1}</span>
              <div>
                <p className={previewTextClass}>{objective.text}</p>
                <p className={previewLineClass}>
                  <Icon icon={KIND_ICON[objective.kind] || 'arrow-right'} />
                  <span>{objective.line}</span>
                </p>
              </div>
            </li>
          ))}
        </ol>
        <div className={estimateClass} data-over={over || undefined}>
          <Icon icon="bolt" />
          <div>
            <strong>Uses {energyPercentLabel(current.estimatePercent)} of your AI Energy in all</strong>
            <span>
              You’re giving up to {Math.round(current.budgetPercent)}%, shared equally between the{' '}
              {current.objectives.length === 1 ? 'one thing' : `${current.objectives.length} things`}. What
              isn’t used stays yours.
            </span>
            {over ? (
              <span className={overClass}>
                That may not be enough for everything. Pick a bigger amount, or {personaName} does what fits.
              </span>
            ) : null}
          </div>
        </div>
        {!current.canSend ? (
          <p className={errorClass}>{personaName} can’t do one of these. Tap Edit to change or remove it.</p>
        ) : null}
        {error ? <p className={errorClass}>{error}</p> : null}
      </div>
    );
  }

  async function handleCheck() {
    if (!canCheck) return;
    setWorking('check');
    setError('');
    try {
      const result = await previewSponsoredHelp({ objectives: filled, persona, percent, target });
      setPreview(result);
    } catch (checkError: any) {
      setError(checkError?.message || 'Something went wrong. Please try again.');
    } finally {
      setWorking('');
    }
  }

  async function handleSend() {
    if (!preview || working) return;
    setWorking('send');
    setError('');
    try {
      const result = await sendSponsoredHelpCard(preview.previewId);
      onSent?.(result);
      onHide();
    } catch (sendError: any) {
      setError(sendError?.message || 'Something went wrong. Please try again.');
    } finally {
      setWorking('');
    }
  }

  async function handleLegacySend() {
    if (!canCheck || !target || !('channelId' in target)) return;
    setWorking('check');
    setError('');
    try {
      const result = await sendSponsoredHelp({
        channelId: target.channelId,
        task: filled[0],
        persona,
        percent
      });
      onSent?.(result);
      onHide();
    } catch (sendError: any) {
      setError(sendError?.message || 'Something went wrong. Please try again.');
    } finally {
      setWorking('');
    }
  }
}

const bodyClass = css`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 1.3rem;
`;

const labelClass = css`
  font-size: 1.45rem;
  font-weight: 700;
  color: ${Color.darkerGray()};
  display: inline-flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.2rem 0.8rem;
`;

const hintClass = css`
  font-size: 1.2rem;
  font-weight: 500;
  color: ${Color.gray()};
`;

const objectiveListClass = css`
  list-style: none;
  margin: -0.3rem 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  li {
    display: flex;
    align-items: flex-start;
    gap: 0.8rem;
  }
  li > span:first-of-type {
    margin-top: 0.85rem;
  }
  li > button {
    margin-top: 0.65rem;
  }
  textarea {
    display: block;
    width: 100%;
    min-width: 0;
    box-sizing: border-box;
    font-size: 1.5rem;
    line-height: 1.45;
    padding: 0.9rem 1rem;
    border-radius: 1rem;
    border: 1px solid ${Color.borderGray()};
    font-family: inherit;
    resize: none;
    overflow-y: auto;
    max-height: calc(1.45em * 5 + 1.8rem + 2px);
    &:focus {
      outline: none;
      border-color: ${Color.logoBlue()};
      box-shadow: 0 0 0 3px ${Color.logoBlue(0.15)};
    }
  }
`;

const numberClass = css`
  flex-shrink: 0;
  width: 2.6rem;
  height: 2.6rem;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1.3rem;
  font-weight: 800;
  background: ${Color.highlightGray()};
  color: ${Color.darkerGray()};
`;

const removeClass = css`
  flex-shrink: 0;
  width: 3rem;
  height: 3rem;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: ${Color.gray()};
  cursor: pointer;
  font-size: 1.4rem;
  &:hover {
    background: ${Color.highlightGray()};
    color: ${Color.darkerGray()};
  }
`;

const addClass = css`
  align-self: flex-start;
  margin: -0.4rem 0 0 3.4rem;
  border: 1px dashed ${Color.borderGray()};
  background: transparent;
  border-radius: 999px;
  padding: 0.5rem 1.2rem;
  font-size: 1.3rem;
  font-weight: 700;
  color: ${Color.darkerGray()};
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  &:hover {
    border-color: ${Color.logoBlue()};
    color: ${Color.logoBlue()};
  }
`;

const presetGridClass = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  margin-top: -0.4rem;
`;

const presetClass = css`
  text-align: left;
  line-height: 1.35;
  @media (max-width: ${mobileMaxWidth}) {
    width: 100%;
  }
`;

const ownTaskClass = css`
  display: block;
  width: 100%;
  box-sizing: border-box;
  font-size: 1.5rem;
  line-height: 1.45;
  padding: 0.9rem 1rem;
  border-radius: 1rem;
  border: 1px solid ${Color.borderGray()};
  font-family: inherit;
  resize: none;
  overflow-y: auto;
  max-height: calc(1.45em * 5 + 1.8rem + 2px);
  &:focus {
    outline: none;
    border-color: ${Color.logoBlue()};
    box-shadow: 0 0 0 3px ${Color.logoBlue(0.15)};
  }
`;

const fieldStackClass = css`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
`;

const polishBarClass = css`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 0.4rem 1rem;
`;

const polishHintClass = css`
  flex: 1;
  min-width: 0;
  font-size: 1.2rem;
  color: ${Color.gray()};
`;

const polishErrorClass = css`
  color: ${Color.rose()};
`;

const polishCountClass = css`
  font-size: 1.2rem;
  font-variant-numeric: tabular-nums;
  color: ${Color.gray()};
  &[data-full] {
    color: ${Color.rose()};
    font-weight: 700;
  }
`;

const polishButtonClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.35rem 1.1rem;
  border-radius: 999px;
  border: 1px solid ${Color.borderGray()};
  background: #fff;
  font-family: inherit;
  font-size: 1.25rem;
  font-weight: 700;
  color: ${Color.darkerGray()};
  cursor: pointer;
  transition: border-color 0.15s, color 0.15s;
  &:hover:not(:disabled) {
    border-color: ${Color.logoBlue()};
    color: ${Color.logoBlue()};
  }
  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
  &[data-loading] {
    opacity: 1;
  }
`;

const undoClass = css`
  padding: 0.35rem 0.2rem;
  border: 0;
  background: transparent;
  font-family: inherit;
  font-size: 1.25rem;
  font-weight: 700;
  color: ${Color.darkerGray()};
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
`;

const ownTaskOnClass = css`
  border-color: ${Color.logoBlue()};
  background: ${Color.logoBlue(0.06)};
`;

const ownTaskCielOnClass = css`
  border-color: ${Color.pink()};
  background: ${Color.pink(0.06)};
  &:focus {
    border-color: ${Color.pink()};
    box-shadow: 0 0 0 3px ${Color.pink(0.15)};
  }
`;

const stepperClass = css`
  display: inline-flex;
  align-items: center;
  border: 1px solid ${Color.borderGray()};
  border-radius: 999px;
  overflow: hidden;
  background: #fff;
  button {
    width: 4rem;
    height: 3.6rem;
    border: none;
    background: transparent;
    font-size: 1.3rem;
    color: ${Color.darkerGray()};
    cursor: pointer;
    &:hover:not(:disabled) {
      background: ${Color.highlightGray()};
    }
    &:disabled {
      color: ${Color.lightGray()};
      cursor: default;
    }
  }
  span {
    min-width: 4rem;
    text-align: center;
    font-size: 1.6rem;
    font-weight: 800;
    color: ${Color.black()};
  }
`;

const rowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
  @media (max-width: ${mobileMaxWidth}) {
    flex-direction: column;
    align-items: flex-start;
  }
`;

const choiceRowClass = css`
  display: flex;
  gap: 0.6rem;
`;

const choiceClass = css`
  min-width: 6.4rem;
  padding: 0.7rem 1.4rem;
  border-radius: 999px;
  border: 1px solid ${Color.borderGray()};
  background: #fff;
  font-size: 1.4rem;
  font-weight: 600;
  color: ${Color.darkerGray()};
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, color 0.15s;
  &:hover {
    border-color: ${Color.darkGray()};
  }
`;

const zeroOnClass = css`
  background: ${Color.logoBlue(0.12)};
  border-color: ${Color.logoBlue()};
  color: ${Color.logoBlue()};
`;

const cielOnClass = css`
  background: ${Color.pink(0.12)};
  border-color: ${Color.pink()};
  color: ${Color.pink()};
`;

const energyOnClass = css`
  background: ${Color.gold(0.15)};
  border-color: ${Color.gold()};
  color: ${Color.darkerGray()};
`;

const noteClass = css`
  margin: 0;
  font-size: 1.3rem;
  line-height: 1.5;
  color: ${Color.gray()};
`;

const summaryClass = css`
  margin: 0;
  font-size: 1.55rem;
  line-height: 1.55;
  color: ${Color.black()};
`;

const previewListClass = css`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  li {
    display: flex;
    align-items: flex-start;
    gap: 0.9rem;
    padding: 0.9rem 1rem;
    border-radius: 1rem;
    background: ${Color.highlightGray()};
  }
  li[data-kind='not_right'],
  li[data-kind='not_possible'] {
    background: ${Color.rose(0.05)};
  }
  li > span {
    background: #fff;
  }
`;

const previewTextClass = css`
  margin: 0.15rem 0 0;
  font-size: 1.45rem;
  font-weight: 700;
  color: ${Color.black()};
  word-break: break-word;
`;

const previewLineClass = css`
  margin: 0.3rem 0 0;
  display: flex;
  gap: 0.6rem;
  align-items: flex-start;
  font-size: 1.35rem;
  line-height: 1.45;
  color: ${Color.darkerGray()};
  svg {
    margin-top: 0.3rem;
    color: ${Color.gray()};
  }
`;

const estimateClass = css`
  display: flex;
  gap: 0.9rem;
  align-items: flex-start;
  padding: 1rem 1.1rem;
  border-radius: 1rem;
  background: ${Color.gold(0.14)};
  border: 1px solid ${Color.gold(0.5)};
  > svg {
    margin-top: 0.3rem;
    color: rgb(190, 140, 0);
    font-size: 1.6rem;
  }
  div {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }
  strong {
    font-size: 1.45rem;
    color: ${Color.black()};
  }
  span {
    font-size: 1.3rem;
    line-height: 1.45;
    color: ${Color.darkerGray()};
  }
`;

const overClass = css`
  color: ${Color.rose()} !important;
  font-weight: 600;
`;

const editNoteClass = css`
  margin: 0;
  display: flex;
  gap: 0.7rem;
  align-items: flex-start;
  padding: 0.9rem 1.1rem;
  border-radius: 1rem;
  background: ${Color.highlightGray()};
  font-size: 1.3rem;
  line-height: 1.45;
  color: ${Color.darkerGray()};
  > svg {
    margin-top: 0.25rem;
    color: ${Color.gray()};
  }
`;

const errorClass = css`
  margin: 0;
  font-size: 1.35rem;
  color: ${Color.rose()};
`;
