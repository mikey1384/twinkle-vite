import React from 'react';
import { css, cx } from '@emotion/css';
import AssistantFace from '~/components/AssistantFace';
import ErrorBoundary from '~/components/ErrorBoundary';
import { TactileActionButton } from '~/components/ContentActions';
import { useChatContext, useKeyContext } from '~/contexts';
import { mobileMaxWidth } from '~/constants/css';
import { isWebsiteAgentEnabledFor } from '~/constants/defaultValues';
import {
  type AssistantAskContext
} from '~/containers/App/AssistantDock/dockState';
import { summonAssistant } from '~/containers/App/QuickAsk/assistantMode';
import { useUserAssistant } from '~/helpers/assistantVoice';
import { triggerAskAgent } from './triggerAskAgent';

const responsiveZeroSquareClass = css`
  && {
    @container (max-width: 560px) {
      width: var(--tw-action-h);
      padding: 0;
    }
  }
`;

const responsiveZeroLabelClass = css`
  font-weight: 600;
  letter-spacing: -0.005em;
  @media (max-width: ${mobileMaxWidth}) {
    display: none;
  }
  @container (max-width: 560px) {
    display: none;
  }
`;

// THE "ask the agent" button, for every place a member might want help: it is
// Zero or Ciel (whichever they chose on Home) and it opens the same floating
// agent window the Home ask box continues into, with `context` attached so the
// agent knows what "this" is. No menu of its own: the conversation is the
// interface.
export default function AskAgentButton({
  context,
  style,
  className,
  hideLabel,
  label,
  assistant: chosenAssistant,
  showLabelOnMobile = false,
  forceFullDock = false,
  onClick
}: {
  context: AssistantAskContext;
  style?: React.CSSProperties;
  className?: string;
  hideLabel?: boolean;
  label?: string | ((assistant: 'Zero' | 'Ciel') => string);
  assistant?: 'Zero' | 'Ciel';
  showLabelOnMobile?: boolean;
  forceFullDock?: boolean;
  onClick?: () => void;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const preferredAssistant = useUserAssistant(userId);
  const assistant = chosenAssistant || preferredAssistant;
  const channelId = useChatContext((v) =>
    assistant === 'Ciel' ? v.state.cielChannelId : v.state.zeroChannelId
  );
  // the same gate as Home's ask box; no room to talk in yet means no button
  if (!isWebsiteAgentEnabledFor(userId) || !channelId) return null;
  const text =
    (typeof label === 'function' ? label(assistant) : label) ||
    `Ask ${assistant}`;
  const isCompactResponsive = !hideLabel && !showLabelOnMobile;

  return (
    <ErrorBoundary componentPath="Buttons/AskAgentButton">
      <TactileActionButton
        variant="neutral"
        iconOnly={Boolean(hideLabel)}
        iconOnlyOnMobile={isCompactResponsive}
        className={cx(
          'tw-ask-agent-btn',
          isCompactResponsive && responsiveZeroSquareClass,
          className
        )}
        style={style}
        title={text}
        aria-label={text}
        onClick={(e) => {
          e.stopPropagation();
          onClick?.();
          triggerAskAgent(assistant, context, {
            forceFullDock,
            summon: summonAssistant
          });
        }}
      >
        <AssistantFace assistant={assistant} size="1.8rem" />
        {!hideLabel && (
          <span
            className={
              showLabelOnMobile
                ? css`
                    font-weight: 600;
                    letter-spacing: -0.005em;
                  `
                : responsiveZeroLabelClass
            }
          >
            {text}
          </span>
        )}
      </TactileActionButton>
    </ErrorBoundary>
  );
}
