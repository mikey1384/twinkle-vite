import React, { useId, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import UsernameText from '~/components/Texts/UsernameText';
import { useAppContext } from '~/contexts';
import { chatFormActionStyle } from '~/containers/Chat/Modals/chatFormStyles';
import TopicPostersModal from '~/containers/Chat/Modals/TopicSettingsModal/TopicPostersModal';
import {
  formatTeamMuteTime,
  type TeamMuteLength,
  type TeamPosting,
  type TeamPostingMode,
  type TeamPostingPerson
} from './useTeamPosting';

export interface TeamPostingDraft {
  mode: TeamPostingMode;
  posters: TeamPostingPerson[];
  slowMode: boolean;
}

export function teamPostingDraftOf(posting: TeamPosting): TeamPostingDraft {
  return { mode: posting.mode, posters: posting.posters, slowMode: posting.slowMode };
}

export function teamPostingDraftChanged(draft: TeamPostingDraft, posting: TeamPosting) {
  const ids = (people: TeamPostingPerson[]) =>
    people.map(({ id }) => id).sort((a, b) => a - b).join();
  return (
    draft.mode !== posting.mode ||
    draft.slowMode !== posting.slowMode ||
    (draft.mode === 'chosen' && ids(draft.posters) !== ids(posting.posters))
  );
}

const MUTE_LENGTHS: Array<{ value: TeamMuteLength; label: string }> = [
  { value: 'hour', label: 'An hour' },
  { value: 'day', label: 'A day' },
  { value: 'undone', label: 'Until I undo it' }
];

// The owner's controls for one room of a Team Chat. Who can post and slow mode
// are saved with the window they are in; muting and unmuting happen at once.
export default function TeamPostingSettings({
  posting,
  draft,
  members,
  disabled,
  onDraft,
  onPosting
}: {
  posting: TeamPosting;
  draft: TeamPostingDraft;
  members: any[];
  disabled: boolean;
  onDraft: (draft: TeamPostingDraft) => void;
  onPosting: (posting: TeamPosting) => void;
}) {
  const muteTeamChatMember = useAppContext((v) => v.requestHelpers.muteTeamChatMember);
  const inputId = useId();
  const [picker, setPicker] = useState<'posters' | 'mute' | ''>('');
  const [muting, setMuting] = useState<TeamPostingPerson | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const branch = posting.subchannelId > 0;
  // you, the project owner in a branch room, and the CEO
  const others = posting.exemptIds.length - 1;
  const alwaysAllowed = branch
    ? 'You and the project’s owner can always post.'
    : others > 0
      ? 'You and your CEO can always post.'
      : 'You can always post.';

  return (
    <div className={settingsClass}>
      <fieldset disabled={disabled}>
        <legend>Who can post</legend>
        {(
          [
            { value: 'everyone', label: 'Everyone' },
            { value: 'chosen', label: 'People I choose' },
            { value: 'owner', label: 'Only me' }
          ] as const
        ).map(({ value, label }) => (
          <React.Fragment key={value}>
          <label>
            <input
              type="radio"
              name={`${inputId}-mode`}
              checked={draft.mode === value}
              onChange={() => {
                onDraft({ ...draft, mode: value });
                if (value === 'chosen' && !draft.posters.length) setPicker('posters');
              }}
            />
            {label}
          </label>
          {value === 'chosen' && draft.mode === 'chosen' && (
            <div className="people chosen">
              <span>
                {draft.posters.length
                  ? draft.posters.map(({ username }) => username).join(', ')
                  : 'Nobody chosen yet'}
              </span>
              <Button
                variant="ghost"
                uppercase={false}
                style={chatFormActionStyle}
                disabled={disabled}
                onClick={() => setPicker('posters')}
              >
                Choose
              </Button>
            </div>
          )}
          </React.Fragment>
        ))}
        {draft.mode !== 'everyone' && <p>{alwaysAllowed}</p>}
      </fieldset>
      <div className="setting">
        <label>
          <input
            type="checkbox"
            role="switch"
            checked={draft.slowMode}
            disabled={disabled}
            onChange={(event) => onDraft({ ...draft, slowMode: event.target.checked })}
          />
          Slow mode
        </label>
        <p>Each person can send one message about every 30 seconds.</p>
      </div>
      <section aria-label="Muted people">
        <h4>Muted people</h4>
        {posting.mutes.map((person) => (
          <div className="people" key={person.id}>
            <span>
              <UsernameText plain user={{ id: person.id, username: person.username }} /> ·{' '}
              {person.mutedUntil
                ? `until ${formatTeamMuteTime(person.mutedUntil)}`
                : 'until you undo it'}
            </span>
            <Button
              variant="ghost"
              uppercase={false}
              style={chatFormActionStyle}
              disabled={disabled || busy}
              aria-label={`Unmute ${person.username}`}
              onClick={() => handleMute(person, null)}
            >
              Unmute
            </Button>
          </div>
        ))}
        {muting ? (
          <div className="muting" role="group" aria-label={`Mute ${muting.username}`}>
            <span>
              Mute <b>{muting.username}</b> for how long?
            </span>
            <div>
              {MUTE_LENGTHS.map(({ value, label }) => (
                <Button
                  key={value}
                  variant="soft"
                  color="logoBlue"
                  uppercase={false}
                  style={chatFormActionStyle}
                  disabled={busy}
                  onClick={() => handleMute(muting, value)}
                >
                  {label}
                </Button>
              ))}
              <Button
                variant="ghost"
                uppercase={false}
                style={chatFormActionStyle}
                disabled={busy}
                onClick={() => setMuting(null)}
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <Button
            variant="soft"
            uppercase={false}
            style={chatFormActionStyle}
            disabled={disabled || busy}
            onClick={() => setPicker('mute')}
          >
            Mute someone
          </Button>
        )}
        <p>
          {branch
            ? 'They can still read this branch’s chat, but not write in it.'
            : 'They can still read the chat, but not write in it.'}
        </p>
        {error && (
          <p role="alert" data-error="true">
            {error}
          </p>
        )}
      </section>
      {picker && (
        <TopicPostersModal
          key={picker}
          channelId={posting.channelId}
          members={members}
          selected={picker === 'posters' ? draft.posters : []}
          alwaysAllowedIds={posting.exemptIds}
          {...(picker === 'mute'
            ? {
                single: true,
                title: 'Mute someone',
                hint: 'Pick one person. Next, choose for how long.'
              }
            : { title: 'People who can post', hint: `Tick who can post. ${alwaysAllowed}` })}
          onHide={() => setPicker('')}
          onDone={(chosen) => {
            setPicker('');
            if (picker === 'posters') onDraft({ ...draft, mode: 'chosen', posters: chosen });
            else {
              setError('');
              setMuting(chosen[0] || null);
            }
          }}
        />
      )}
    </div>
  );

  async function handleMute(person: TeamPostingPerson, length: TeamMuteLength | null) {
    setBusy(true);
    setError('');
    try {
      onPosting(
        await muteTeamChatMember({
          channelId: posting.channelId,
          subchannelId: posting.subchannelId,
          mutedUserId: person.id,
          length
        })
      );
      setMuting(null);
    } catch (error: any) {
      setError(
        error?.message ||
            (length
              ? `Couldn’t mute ${person.username}. Please try again.`
              : `Couldn’t unmute ${person.username}. Please try again.`)
      );
    } finally {
      setBusy(false);
    }
  }
}

const settingsClass = css`
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
  fieldset { min-width: 0; margin: 0; padding: 0; border: 0; }
  legend, h4 { margin: 0 0 8px; padding: 0; font-size: calc(15 * var(--px)); font-weight: 600; color: var(--tw-ink-2, #1e293b); }
  fieldset > label { display: flex; align-items: center; gap: 12px; min-height: 44px; margin: 0; font-size: calc(15 * var(--px)); font-weight: 400; cursor: pointer; }
  fieldset > label > input { width: 20px; height: 20px; margin: 0; flex-shrink: 0; accent-color: var(--tw-accent, #418ceb); }
  fieldset:disabled > label { cursor: default; opacity: 0.7; }
  p { margin: 6px 0 0; color: var(--tw-muted, #64748b); font-size: calc(14 * var(--px)); }
  p[data-error] { color: var(--tw-danger-ink, #b91c1c); }
  section { padding-top: 14px; border-top: 1px solid var(--tw-line, #e2e8f0); }
  .people { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-width: 0; min-height: 44px; padding: 4px 0; font-size: calc(15 * var(--px)); }
  .people > span, .muting > span { min-width: 0; overflow-wrap: anywhere; }
  .people.chosen { padding-left: 32px; }
  .people > button { flex-shrink: 0; }
  .muting { display: flex; flex-direction: column; gap: 10px; font-size: calc(15 * var(--px)); }
  .muting > div { display: flex; flex-wrap: wrap; gap: 8px; }
`;
