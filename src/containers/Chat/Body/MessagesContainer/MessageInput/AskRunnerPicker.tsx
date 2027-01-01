import React from 'react';
import { HeaderMenu, type HeaderMenuItem } from '~/components/Build/HeaderChip';
import type { ProjectChannelCliAgent } from '~/components/Build/ProjectChannel/types';
import Icon from '~/components/Icon';
import {
  composerAskRunnerHeadingClass,
  composerAskRunnerOptionClass,
  composerAskRunnerSegmentClass,
  composerSrOnlyClass
} from './composerStyles';
import type {
  ResolvedAskSendRunner,
  SelectedAskSendRunner
} from './teamChatAskSendState';

// The left half of the Ask Lumine control while it is on: who answers your
// messages and where the replies show. It is a menu when there is a choice.
export default function AskRunnerPicker({
  agents,
  armed,
  busy = false,
  disabled,
  hintId,
  locked,
  onSelect,
  roomLabel,
  runner
}: {
  agents: ProjectChannelCliAgent[];
  armed: boolean;
  // Lumine is still answering, so a message sent now doesn't ask.
  busy?: boolean;
  // Follows the switch beside it.
  disabled: boolean;
  // The switch is described by this text.
  hintId: string;
  // A send on its way or failed keeps its runner, or it could post twice.
  locked: boolean;
  onSelect: (runner: SelectedAskSendRunner) => void;
  roomLabel: string;
  runner: ResolvedAskSendRunner;
}) {
  const note = busy ? 'Busy · just posts' : runner.replyNote;
  const hint = busy
    ? 'Lumine is still answering. What you send now just posts.'
    : runner.statusHint;
  return (
    <>
      <span id={hintId} role="status" className={composerSrOnlyClass}>
        {armed ? hint : ''}
      </span>
      {armed ? renderSegment() : null}
    </>
  );

  function renderSegment() {
    if (locked || !runner.canChooseRunner) {
      return (
        <span
          className={composerAskRunnerSegmentClass}
          title={hint}
          data-testid="composer-ask-runner"
        >
          {renderText(false)}
        </span>
      );
    }
    if (disabled || busy) {
      return (
        <button
          type="button"
          disabled
          className={composerAskRunnerSegmentClass}
          title={hint}
          data-testid="composer-ask-runner-picker"
        >
          {renderText(true)}
        </button>
      );
    }
    return (
      <HeaderMenu
        overTyping
        heading={
          <span className={composerAskRunnerHeadingClass}>
            <b>Who answers?</b>
            <small>Replies show in {roomLabel}.</small>
          </span>
        }
        label="Who answers your messages"
        items={getItems()}
        renderTrigger={({ onToggle, triggerProps }) => (
          <button
            type="button"
            {...triggerProps}
            aria-label={`${runner.label}, ${note}. Change who answers`}
            className={composerAskRunnerSegmentClass}
            title={hint}
            data-testid="composer-ask-runner-picker"
            // Keep the phone keyboard open while choosing
            onMouseDown={(event) => event.preventDefault()}
            onClick={onToggle}
          >
            {renderText(true)}
          </button>
        )}
      />
    );
  }

  function renderText(hasMenu: boolean) {
    return (
      <>
        <span data-runner-line="name">
          <span>{runner.label}</span>
          {hasMenu ? <Icon icon="chevron-down" /> : null}
        </span>
        <span data-runner-line="note">{note}</span>
      </>
    );
  }

  function getItems(): HeaderMenuItem[] {
    return [
      getOption({
        name: 'Built-in Lumine',
        isOnline: true,
        selected: runner.runnerKind === 'builtin',
        value: { runnerKind: 'builtin', targetAgentId: null }
      }),
      ...agents.map((agent) =>
        getOption({
          name: agent.agentName,
          isOnline: agent.isOnline,
          selected:
            runner.runnerKind === 'cli' && runner.targetAgentId === agent.id,
          value: { runnerKind: 'cli', targetAgentId: agent.id }
        })
      )
    ];
  }

  function getOption({
    name,
    isOnline,
    selected,
    value
  }: {
    name: string;
    isOnline: boolean;
    selected: boolean;
    value: SelectedAskSendRunner;
  }): HeaderMenuItem {
    return {
      onClick: () => onSelect(value),
      current: selected,
      style: selected ? { background: 'var(--tw-accent-tint)' } : undefined,
      label: (
        <span className={composerAskRunnerOptionClass}>
          <i data-online={isOnline} />
          <span>{name}</span>
          {isOnline ? null : <small>Offline</small>}
          {selected ? (
            <>
              <Icon icon="check" />
              <span className={composerSrOnlyClass}>, selected</span>
            </>
          ) : null}
        </span>
      )
    };
  }
}
