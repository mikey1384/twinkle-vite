import React, { useState } from 'react';
import { css, cx } from '@emotion/css';
import Icon from '~/components/Icon';
import {
  approvePrimaryBtnClass,
  playBtnClass,
  projectActionTouchTarget,
  secondaryActionBtnClass
} from './styles';
import type { ProjectChannelMessage } from './types';

type Suggestion = NonNullable<ProjectChannelMessage['branchSuggestion']>;
type Choice = 'mine' | 'theirs';

export interface SuggestionAnswer {
  choices?: Choice[];
  payer: 'branch_owner' | 'creator';
}

// The project the suggestion is for, so the card has its look from the start.
export interface SuggestionProject {
  title: string;
  thumbnailUrl?: string | null;
}

export default function SuggestionDecisionView({
  suggestion,
  project,
  title,
  isCreator,
  viewerUserId,
  busy = '',
  error = '',
  onAccept,
  onDecline,
  onPlay,
  onPlayDraft
}: {
  suggestion: Suggestion;
  project?: SuggestionProject;
  // With a title this is the whole card, so its picture reaches the edges.
  title?: React.ReactNode;
  // The creator, looking at a suggestion for their own project.
  isCreator: boolean;
  viewerUserId: number;
  busy?: string;
  error?: string;
  onAccept: (answer: SuggestionAnswer) => void;
  onDecline: () => void;
  onPlay: () => void;
  onPlayDraft: () => void;
}) {
  const [chosen, setChosen] = useState<Record<number, Choice>>({});
  const [coverIt, setCoverIt] = useState(false);
  const [failedPicture, setFailedPicture] = useState('');
  const [failedCover, setFailedCover] = useState('');
  const [shownPicture, setShownPicture] = useState('');
  const { accept, status } = suggestion;
  const maker = suggestion.contributorUsername || 'your teammate';
  const creator = suggestion.ownerUsername || 'the creator';
  const isMaker = viewerUserId === suggestion.contributorUserId;
  const items = suggestion.creatorChanges?.items || [];
  // What the suggestion is for needs no question: that is what Accept means.
  const asked = items
    .map((item, index) => ({ ...item, index }))
    .filter((item) => !item.isPoint);
  const isOpen = status === 'open';
  const canDecide =
    isCreator && isOpen && Boolean(suggestion.canAccept) && accept?.state !== 'working';
  const isFirstAnswer = canDecide && !accept;
  const canPlay =
    Boolean(suggestion.canAccept) &&
    accept?.state !== 'accepted' &&
    status !== 'closed';
  const locked = Boolean(busy);
  const payer = coverIt ? 'creator' : 'branch_owner';
  const picture =
    suggestion.pictureUrl && suggestion.pictureUrl !== failedPicture
      ? suggestion.pictureUrl
      : '';
  const cover =
    project?.thumbnailUrl && project.thumbnailUrl !== failedCover
      ? project.thumbnailUrl
      : '';

  return (
    <>
      {(suggestion.canAccept || suggestion.pictureUrl) && renderStage()}
      <div className={title ? bodyClass : undefined}>
        {title}
        {accept ? renderProgress() : isOpen ? renderChanges() : null}
        {isFirstAnswer && asked.length > 0 && (
          <label className={coverClass}>
            <input
              type="checkbox"
              checked={coverIt}
              disabled={locked}
              onChange={(event) => setCoverIt(event.target.checked)}
            />
            <span>
              Use my battery if Lumine has to switch it. Otherwise it uses {maker}’s.
            </span>
          </label>
        )}
        <div className={actionsClass}>
          {isFirstAnswer && renderAnswers()}
          {canDecide &&
            (accept?.state === 'waiting_energy' || accept?.state === 'failed') &&
            renderCarryOn()}
          {!isCreator &&
            isMaker &&
            isOpen &&
            accept?.state === 'waiting_energy' &&
            accept.paidBy === 'branch_owner' && (
              <Action
                main
                disabled={locked}
                onClick={() => onAccept({ payer: 'branch_owner' })}
              >
                Try again
              </Action>
            )}
          {accept?.state === 'accepted' && isCreator && (
            <button
              type="button"
              className={cx(playBtnClass, actionClass)}
              onClick={onPlayDraft}
            >
              <Icon icon="play" />
              Play the draft
            </button>
          )}
          {canDecide && accept?.state !== 'accepted' && (
            <Action disabled={locked} onClick={onDecline}>
              Decline
            </Action>
          )}
        </div>
        {error && (
          <p className={errorClass} role="alert">
            {error}
          </p>
        )}
      </div>
    </>
  );

  // The picture is taken after the suggestion is sent, so it can arrive a minute
  // later or never. The project's own cover holds its place until then, also on
  // a card that is settled by the time it comes, so the chat never moves.
  function renderStage() {
    const stage = (
      <>
        {cover ? (
          <img
            src={cover}
            alt=""
            loading="lazy"
            onError={() => setFailedCover(cover)}
          />
        ) : (
          <span className={coverTitleClass} aria-hidden="true">
            <span>{project?.title}</span>
          </span>
        )}
        {picture && (
          <img
            key={picture}
            className={pictureClass}
            data-shown={shownPicture === picture}
            src={picture}
            alt={`${maker}’s version`}
            loading="lazy"
            onLoad={() => setShownPicture(picture)}
            onError={() => setFailedPicture(picture)}
          />
        )}
      </>
    );
    const className = cx(stageClass, Boolean(title) && edgeStageClass);
    return canPlay ? (
      <button
        type="button"
        className={className}
        onClick={onPlay}
        aria-label="Play it"
      >
        {stage}
        <span className={cx(playBtnClass, stagePlayClass)}>
          <Icon icon="play" />
          Play it
        </span>
      </button>
    ) : (
      <div className={className}>{stage}</div>
    );
  }

  function renderChanges() {
    if (!asked.length)
      return suggestion.creatorChanges?.isComplete === false ? (
        <p className={warnClass}>
          Lumine couldn’t check everything in this one. Play it before you accept.
        </p>
      ) : null;
    const whose = isCreator ? 'your' : `${creator}’s`;
    return (
      <div className={warnClass}>
        {asked.map((item) => (
          <div key={item.index} className={changeClass}>
            <strong>
              It also changes {whose} {lowerFirst(item.what)}.
            </strong>
            <span>
              {isCreator ? 'Yours' : `${creator}’s`}: {tidy(item.yours)}
            </span>
            <span>
              {isMaker ? 'Yours' : isCreator ? 'Theirs' : `${maker}’s`}: {tidy(item.theirs)}
            </span>
            {isFirstAnswer && asked.length > 1 && (
              <div
                className={choiceClass}
                role="group"
                aria-label={`Which ${lowerFirst(item.what)} to keep`}
              >
                {(['mine', 'theirs'] as const).map((choice) => (
                  <button
                    key={choice}
                    type="button"
                    aria-pressed={chosen[item.index] === choice}
                    disabled={locked}
                    onClick={() =>
                      setChosen((current) => ({ ...current, [item.index]: choice }))
                    }
                  >
                    {choice === 'mine' ? 'Keep mine' : 'Use theirs'}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {suggestion.creatorChanges?.isComplete === false && (
          <span>Lumine couldn’t check everything. Play it before you accept.</span>
        )}
      </div>
    );
  }

  function renderAnswers() {
    if (asked.length === 1)
      return (
        <>
          <Action main disabled={locked} onClick={() => answer('mine')}>
            Accept, keep mine
          </Action>
          <Action disabled={locked} onClick={() => answer('theirs')}>
            Accept, use theirs
          </Action>
        </>
      );
    const isReady = asked.every((item) => chosen[item.index]);
    return (
      <Action main disabled={locked || !isReady} onClick={() => answer()}>
        {isReady ? 'Accept' : 'Pick one for each first'}
      </Action>
    );
  }

  function renderCarryOn() {
    if (accept?.state === 'waiting_energy' && accept.paidBy === 'branch_owner')
      return (
        <Action
          main
          disabled={locked}
          onClick={() => onAccept({ payer: 'creator' })}
        >
          Cover it with my battery
        </Action>
      );
    return (
      <Action
        main
        disabled={locked}
        onClick={() => onAccept({ payer: accept?.paidBy || 'branch_owner' })}
      >
        Try again
      </Action>
    );
  }

  function answer(only?: Choice) {
    onAccept({
      choices: items.map((item, index) =>
        item.isPoint ? 'theirs' : only || chosen[index]
      ),
      payer
    });
  }

  function renderProgress() {
    if (!accept) return null;
    const startedText = accept.hasProgress
      ? 'Lumine did part of it before the battery ran out. If the project stays the same, the next try carries on from there. Nothing was added to the draft yet.'
      : '';
    const kept = accept.kept.map(lowerFirst);
    const keptText = joinNames(kept);
    const whose = isCreator ? 'your' : `${creator}’s`;
    if (accept.state === 'accepted')
      return (
        <div className={cx(noteClass, doneClass)} role="status">
          <strong>Accepted. Thank you, {maker}!</strong>
          <span>
            It’s in the draft{kept.length ? `, with ${whose} ${keptText}` : ''}.
            {isMaker && accept.branchUpdated === false
              ? ' Your newer work is in the same places, so your branch stayed as it was. Update it from Main before you send it again.'
              : isMaker && kept.length
                ? ' Your branch has it now too.'
                : ''}
          </span>
        </div>
      );
    if (!isOpen) return null;
    const [title, body] =
      accept.state === 'working'
        ? [
            'Lumine is finishing it',
            kept.length
              ? `Putting back ${whose} ${keptText}, then adding the rest to the draft. This can take a few minutes.`
              : 'Adding it to the draft.'
          ]
        : accept.state === 'waiting_energy'
          ? accept.paidBy === 'creator'
            ? [
                `Waiting for ${isCreator ? 'your' : `${creator}’s`} AI Energy`,
                startedText || 'There isn’t enough right now. Nothing has changed yet.'
              ]
            : isMaker
              ? [
                  'You need more AI Energy',
                  `${creator} said yes, and wants to keep their ${keptText}. ${startedText || 'Lumine needs your AI Energy to switch it.'} Press Try again when you have more.`
                ]
              : [
                  `Waiting for ${maker}`,
                  startedText ||
                    'They don’t have enough AI Energy for Lumine to switch it. Nothing has changed yet.'
                ]
          : accept.state === 'needs_branch_owner'
            ? [
                isMaker ? 'This needs you' : `This needs ${maker}`,
                `${
                  accept.left.length
                    ? `Lumine couldn’t switch the ${joinNames(accept.left.map(lowerFirst))} safely.`
                    : 'The project changed in the same places since this was sent.'
                } Nothing was added. ${
                  isMaker
                    ? 'Ask Lumine to help on your branch, then send it again.'
                    : 'They can fix it and send it again.'
                }`
              ]
            : accept.state === 'nothing_left'
              ? [
                  'Nothing left to add',
                  `With ${whose} ${keptText || 'version'} kept, there was nothing new in this one. The draft is the same.`
                ]
              : ['That didn’t finish', 'Nothing was added to the draft.'];
    return (
      <div className={noteClass} role="status">
        <strong>{title}</strong>
        <span>{body}</span>
      </div>
    );
  }
}

function Action({
  main = false,
  disabled = false,
  onClick,
  children
}: {
  main?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className={cx(
        main ? approvePrimaryBtnClass : secondaryActionBtnClass,
        actionClass
      )}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

// "Speedrun leaderboard" reads as "your speedrun leaderboard" mid-sentence.
// Names in capitals, like "XP bar", stay as they are.
function lowerFirst(text: string) {
  return /^[A-Z][a-z]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text;
}

function tidy(text: string) {
  const plain = lowerFirst(text.trim());
  return /[.!?]$/.test(plain) ? plain : `${plain}.`;
}

function joinNames(names: string[]) {
  return names.length > 1
    ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
    : names[0] || '';
}

const bodyClass = css`
  padding: 1.1rem 1.3rem 1.3rem;
`;

const stageClass = css`
  position: relative;
  display: block;
  width: 100%;
  max-width: 48rem;
  aspect-ratio: 16 / 9;
  padding: 0;
  border: 0;
  border-radius: 1.2rem;
  background: #312e81;
  overflow: hidden;
  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: top;
  }
  button& {
    cursor: pointer;
    &:focus-visible {
      outline: 3px solid var(--tw-accent, #418ceb);
      outline-offset: 2px;
    }
    &:active > span:last-child {
      transform: translateY(1px);
      box-shadow: 0 1px 0 #166534;
    }
    @media (hover: hover) and (pointer: fine) {
      &:hover > span:last-child {
        background: #166534;
      }
    }
  }
`;

const edgeStageClass = css`
  border-radius: 1.5rem 1.5rem 0 0;
`;

const pictureClass = css`
  opacity: 0;
  transition: opacity 0.35s ease;
  &[data-shown='true'] {
    opacity: 1;
  }
  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const coverTitleClass = css`
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.6rem 1.6rem 5rem;
  color: #ffffff;
  font-size: 2.2rem;
  font-weight: 800;
  line-height: 1.2;
  text-align: center;
  overflow-wrap: anywhere;
  /* A long name stays clear of Play on a narrow card. */
  > span {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }
`;

// Team Chat's buttons, in a row that wraps: a full touch target on phones, and
// long words go onto a second line instead of out of the card.
const actionClass = css`
  ${projectActionTouchTarget};
  white-space: normal;
  @container (max-width: 520px) {
    width: auto;
  }
`;

const stagePlayClass = css`
  position: absolute;
  left: 1.2rem;
  bottom: 1.2rem;
`;

const warnClass = css`
  margin: 0.8rem 0 0;
  padding: 0.8rem 1rem;
  border-radius: 10px;
  background: #fff6d8;
  color: #4a3500;
  font-size: 1.35rem;
  line-height: 1.45;
`;

const changeClass = css`
  display: flex;
  flex-direction: column;
  & + & {
    margin-top: 1rem;
  }
`;

const choiceClass = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  margin-top: 0.6rem;
  button {
    ${projectActionTouchTarget};
    min-height: 34px;
    padding: 0.4rem 1.1rem;
    border: 1px solid #b98a00;
    border-radius: 10px;
    background: #fff;
    color: #4a3500;
    font-size: 1.3rem;
    font-weight: 700;
    cursor: pointer;
    &[aria-pressed='true'] {
      background: #7a5600;
      color: #fff;
    }
  }
`;

const noteClass = css`
  display: flex;
  flex-direction: column;
  margin-top: 0.8rem;
  color: var(--tw-body, #334155);
  font-size: 1.35rem;
  line-height: 1.45;
`;

const doneClass = css`
  strong {
    color: #15803d;
  }
`;

const coverClass = css`
  display: flex;
  align-items: flex-start;
  gap: 0.7rem;
  margin-top: 0.8rem;
  color: var(--tw-body, #334155);
  font-size: 1.3rem;
  line-height: 1.4;
  cursor: pointer;
  input {
    flex: 0 0 auto;
    width: 1.7rem;
    height: 1.7rem;
    margin: 0.1rem 0 0;
  }
`;

const actionsClass = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.7rem;
  margin-top: 0.9rem;
  &:empty {
    display: none;
  }
`;

const errorClass = css`
  margin: 0.8rem 0 0;
  color: #b91c1c;
  font-size: 1.3rem;
  line-height: 1.4;
`;
