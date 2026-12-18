import {
  openAssistantDock,
  type AssistantAskContext
} from '~/containers/App/AssistantDock/dockState';
import { closeQuickAsk } from '~/containers/App/QuickAsk/state';

export function triggerAskAgent(
  assistant: 'Zero' | 'Ciel',
  context: AssistantAskContext,
  {
    forceFullDock = false,
    summon
  }: {
    forceFullDock?: boolean;
    summon?: (
      assistant: 'Zero' | 'Ciel',
      context?: AssistantAskContext | null
    ) => unknown;
  } = {}
) {
  if (forceFullDock) {
    closeQuickAsk();
    openAssistantDock(assistant, context);
    return 'dock' as const;
  }
  summon?.(assistant, context);
  return 'summon' as const;
}
