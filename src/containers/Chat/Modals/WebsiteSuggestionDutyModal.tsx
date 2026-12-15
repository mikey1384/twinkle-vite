import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import Modal from '~/components/Modal';
import ModalFooter from '~/components/Modal/Footer';
import Icon from '~/components/Icon';
import { useAppContext } from '~/contexts';
import { isAccountChangedError } from '~/helpers/authTokenIdentity';
import {
  canSaveDuty,
  dutyChoice,
  replyIntervals,
  replyModeNames,
  type DutyChoice,
  type SuggestionDuty
} from '~/helpers/websiteSuggestionDuty';
import {
  getAdvancedLumineModelOptions,
  getAvailableLumineModes,
  getLumineSelectionForMode,
  LUMINE_MODE_LABELS
} from '~/containers/Build/Editor/helpers/lumineModelSelection';

const modes = ['off', 'manual', 'scheduled'] as const;
const currentModeLabels = {
  off: 'Currently off',
  manual: 'Currently on Manual CLI',
  scheduled: 'Currently scheduled'
};
const runLabels = {
  idle: 'Idle',
  running: 'Checking suggestions',
  replied: 'Replied',
  failed: 'Check failed',
  unavailable: 'Schedule stopped. Choose an available model to restart.',
  cancelled: 'Cancelled',
  skipped: 'No reply needed',
  limited: 'Paused at limit'
};

function localTime(seconds: number) {
  return new Date(seconds * 1000).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
}

export default function WebsiteSuggestionDutyModal({
  viewerId,
  onClose
}: {
  viewerId: number;
  onClose: () => void;
}) {
  const load = useAppContext((v) => v.requestHelpers.loadWebsiteSuggestionDuty);
  const save = useAppContext((v) => v.requestHelpers.saveWebsiteSuggestionDuty);
  const [snapshot, setSnapshot] = useState<SuggestionDuty>();
  const [edited, setEdited] = useState<DutyChoice>();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState('');
  const requestId = useRef(0);
  const writing = useRef(false);
  const duty = snapshot?.duty;
  const draft = edited && edited.revision === duty?.revision ? edited : duty;
  const changed = !!(snapshot && draft && canSaveDuty(snapshot, draft));
  const activeCli = duty?.active && duty.mode === 'manual';
  const stopping = !!(activeCli && draft?.mode === 'off');
  const hosted = draft?.mode === 'scheduled';
  const changingSchedule = duty?.mode === 'scheduled' && changed;
  const action = stopping
    ? 'End shift & turn off'
    : changingSchedule
      ? hosted
        ? 'Restart schedule'
        : draft?.mode === 'off'
          ? 'Stop schedule'
          : 'Switch to CLI'
      : hosted && duty?.mode !== 'scheduled'
        ? 'Start schedule'
        : 'Save changes';
  const options = snapshot?.modelOptions || [];
  const selected = options.find((option) => option.model === draft?.model);
  const available = getAvailableLumineModes(options);
  const models = selected
    ? getAdvancedLumineModelOptions({
        mode: selected.mode,
        modelOptions: options
      })
    : [];

  useEffect(() => {
    const requests = requestId;
    function refresh() {
      if (!document.hidden && !writing.current) void read();
    }
    refresh();
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', refresh);
    return () => {
      requests.current++;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('online', refresh);
    };
    // The account-bound modal unmounts when the owner or channel changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewerId]);

  useEffect(() => {
    if (edited && edited.revision !== duty?.revision) {
      setEdited(undefined);
      setNotice('The shift changed. Review the latest settings.');
    }
  }, [duty?.revision, edited]);

  return (
    <Modal
      isOpen
      title="Lumine replies"
      modalKey="WebsiteSuggestionDuty"
      onClose={onClose}
    >
      <div className={panel}>
        <div className="privacy">
          <Icon icon="lock" /> Only you can see Lumine’s replies in Suggestion
          for Twinkle.
        </div>
        {duty && draft && (
          <>
            <div className="status">
              <strong>{currentModeLabels[duty.mode]}</strong>
              {duty.active ? (
                <span>
                  {duty.provider === 'claude-code'
                    ? 'Claude Code'
                    : duty.provider === 'codex'
                      ? 'Codex'
                      : 'Lumine'}{' '}
                  on duty until {localTime(duty.expiresAt)}
                </span>
              ) : duty.mode === 'manual' ? (
                <span>Waiting for a CLI session</span>
              ) : duty.mode === 'scheduled' && duty.scheduledAvailable ? (
                <span>
                  {duty.nextRunAt
                    ? 'Next check ' + localTime(duty.nextRunAt)
                    : 'Waiting for the next check'}
                </span>
              ) : (
                <span>No automatic replies</span>
              )}
              {!!duty.lastRunAt && (
                <small>
                  {runLabels[duty.lastRunStatus]} · {localTime(duty.lastRunAt)}
                </small>
              )}
            </div>
            <fieldset disabled={saving || failed}>
              <legend>How should Lumine reply?</legend>
              <div className="modes">
                {modes.map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={mode === draft.mode}
                    disabled={
                      mode === 'scheduled' &&
                      (!duty.scheduledAvailable || activeCli)
                    }
                    onClick={() => change({ mode })}
                  >
                    {replyModeNames[mode]}
                  </button>
                ))}
              </div>
              <p>
                {stopping
                  ? 'Turning off ends the current CLI shift immediately.'
                  : draft.mode === 'manual'
                    ? 'Start a shift from lumine-cli. The CLI session chooses its own model.'
                    : hosted
                      ? 'Lumine checks your new private replies and answers in the same conversation.'
                      : 'Lumine stays quiet. You can still read and reply to earlier conversations.'}
              </p>
              {changingSchedule && (
                <p>
                  {duty.active ? 'This ends the current check. ' : ''}
                  {hosted
                    ? 'The schedule restarts with your new settings.'
                    : 'Automatic replies will stop.'}
                </p>
              )}
              <details open={hosted || undefined}>
                <summary>Scheduled replies</summary>
                {!duty.scheduledAvailable ? (
                  <p>
                    Scheduling is disabled for this pilot. You can save
                    preferences for later.
                  </p>
                ) : activeCli ? (
                  <p>End the CLI shift before scheduling replies.</p>
                ) : (
                  !hosted && (
                    <p>These preferences only apply to scheduled replies.</p>
                  )
                )}
                <div className="fields">
                  <label>
                    Check every
                    <select
                      value={draft.intervalMinutes}
                      onChange={(e) => {
                        const intervalMinutes = replyIntervals.find(
                          (v) => String(v) === e.target.value
                        );
                        if (intervalMinutes) change({ intervalMinutes });
                      }}
                    >
                      {replyIntervals.map((n) => (
                        <option key={n} value={n}>
                          {n === 60 ? '1 hour' : n + ' minutes'}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Mode
                    <select
                      value={selected?.mode || ''}
                      onChange={(e) => {
                        const mode = available.find(
                          (m) => m === e.target.value
                        );
                        const next =
                          mode &&
                          getLumineSelectionForMode({
                            mode,
                            modelOptions: options
                          });
                        if (next) change({ model: next.model });
                      }}
                    >
                      {!selected && (
                        <option value="" disabled>
                          Choose mode
                        </option>
                      )}
                      {available.map((m) => (
                        <option key={m} value={m}>
                          {LUMINE_MODE_LABELS[m]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {models.length > 0 && (
                  <label>
                    Model
                    <select
                      value={draft.model}
                      onChange={(e) => change({ model: e.target.value })}
                    >
                      {models.map((option) => (
                        <option key={option.model} value={option.model}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </details>
            </fieldset>
          </>
        )}
        {failed ? (
          <p role="alert">
            Couldn’t confirm the current settings. Check again before making
            changes.
          </p>
        ) : (
          <span role="status">
            {snapshot ? notice : 'Checking Lumine’s status…'}
          </span>
        )}
      </div>
      <ModalFooter>
        <Button variant="ghost" color="darkGray" onClick={onClose}>
          Close
        </Button>
        {failed ? (
          <Button variant="soft" color="logoBlue" onClick={() => void read()}>
            Check again
          </Button>
        ) : (
          <Button
            variant="solid"
            tone="raised"
            color={stopping ? 'redOrange' : 'logoBlue'}
            disabled={!changed || saving}
            loading={saving}
            onClick={submit}
          >
            {action}
          </Button>
        )}
      </ModalFooter>
    </Modal>
  );

  function change(fields: Partial<Omit<DutyChoice, 'revision'>>) {
    if (!draft || writing.current) return;
    setNotice('');
    setEdited({ ...dutyChoice(draft), ...fields });
  }

  function denied(error: any) {
    return (
      isAccountChangedError(error) ||
      [401, 403, 404].includes(error?.response?.status ?? error?.status)
    );
  }

  async function read(message?: string) {
    const id = ++requestId.current;
    try {
      const next: SuggestionDuty = await load(viewerId);
      if (id !== requestId.current) return;
      setSnapshot(next);
      setFailed(false);
      if (message) setNotice(message);
      else setNotice((old) => (old === 'Changes saved.' ? '' : old));
    } catch (error) {
      if (id !== requestId.current) return;
      if (denied(error)) return onClose();
      setFailed(true);
    }
  }

  async function submit() {
    if (!draft || !changed || writing.current || failed) return;
    const id = ++requestId.current;
    writing.current = true;
    setSaving(true);
    setNotice('');
    try {
      const next: SuggestionDuty = await save(viewerId, dutyChoice(draft));
      if (id !== requestId.current) return;
      setEdited(undefined);
      setSnapshot(next);
      setNotice('Changes saved.');
    } catch (error: any) {
      if (id !== requestId.current) return;
      if (denied(error)) return onClose();
      setEdited(undefined);
      await read(
        error?.response?.status === 409
          ? 'The shift changed. Review the latest settings.'
          : 'Save unconfirmed. Showing current settings.'
      );
    } finally {
      writing.current = false;
      setSaving(false);
    }
  }
}

const panel = css`
  box-sizing: border-box;
  min-width: 0;
  width: 100%;
  display: grid;
  gap: 16px;
  color: #20314a;
  font: 500 max(14px, 1.4rem)/1.45 var(--tw-font-ui, sans-serif);
  overflow-wrap: anywhere;
  .privacy,
  p,
  small {
    color: #50647d;
    font-size: max(13px, 1.3rem);
  }
  .privacy svg {
    margin-right: 5px;
  }
  .status {
    display: grid;
    gap: 3px;
    padding: 12px 15px;
    background: #eff6ff;
    border-radius: 14px;
    color: #234d83;
  }
  .status strong {
    font-size: max(17px, 1.7rem);
  }
  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }
  legend,
  summary,
  label {
    font-weight: 750;
  }
  legend {
    padding: 0;
    margin: 0 0 8px;
  }
  .modes,
  .fields {
    display: flex;
    gap: 7px;
    flex-wrap: wrap;
  }
  .fields label {
    flex: 1 1 125px;
  }
  button,
  select {
    font: inherit;
    font-weight: 650;
    border: 1px solid #c7d5e6;
    color: #2a425e;
    background: white;
    border-radius: 11px;
    min-height: 44px;
    padding: 7px 10px;
    cursor: pointer;
    min-width: 0;
    max-width: 100%;
  }
  button {
    flex: 1 1 auto;
  }
  button[aria-pressed='true'] {
    background: #e3f0ff;
    color: #1355ab;
    border: 2px solid #2673cf;
    padding: 6px 9px;
  }
  :disabled {
    cursor: default;
  }
  button:disabled {
    color: #66758c;
    background: #f6f8fb;
  }
  select {
    display: block;
    width: 100%;
    margin-top: 4px;
    font-size: 16px;
  }
  label {
    min-width: 0;
    display: block;
    margin-top: 10px;
  }
  p {
    margin: 8px 0 0;
  }
  details {
    border-top: 1px solid #dce4ed;
    margin-top: 14px;
  }
  summary {
    cursor: pointer;
    padding-top: 13px;
    min-height: 44px;
  }
  [role='status']:empty {
    display: none;
  }
  [role='status'] {
    color: #096450;
  }
  [role='alert'] {
    color: #9f3d2d;
  }
`;
