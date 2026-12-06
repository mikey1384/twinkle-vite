import {
  OPEN_WAND_SITE,
  appendOpenWandEmbed,
  openWandPath
} from '~/helpers/sponsoredHelp';

export type ChatSendFailureReason =
  | 'loading'
  | 'disabled'
  | 'empty'
  | 'too_long'
  | 'cooling_down'
  | 'disconnected'
  | 'ai_streaming'
  | 'banned'
  | 'restricted'
  | 'ai_policy_loading'
  | 'target_changed'
  | 'error';

export type ChatSendResult =
  | { sent: true }
  | {
      sent: false;
      reason: ChatSendFailureReason;
      errorMessage?: string;
    };

export interface ChatWandFallbackAlert {
  title: string;
  content: string;
}

export function buildChatWandFallbackAlert(
  result: Extract<ChatSendResult, { sent: false }>,
  openCardId?: number
): ChatWandFallbackAlert {
  const cardUrl =
    openCardId && openCardId > 0
      ? `${OPEN_WAND_SITE}${openWandPath(openCardId)}`
      : '';
  switch (result.reason) {
    case 'too_long':
      return {
        title: 'Message is too long',
        content:
          'Your wand card was created, but with your current text the message is too long to send. It was placed in your message box so you can shorten your message and send it.'
      };
    case 'disconnected':
    case 'loading':
      return {
        title: 'Wand card saved to your message box',
        content:
          'You are reconnecting right now, so the wand card could not be sent immediately. It is waiting in your message box — tap Send once you are back online.'
      };
    case 'cooling_down':
      return {
        title: 'Wand card saved to your message box',
        content:
          'Your wand card was created and placed in your message box. Tap Send to post it.'
      };
    case 'banned':
    case 'restricted':
      return {
        title: 'Couldn’t send wand card',
        content: `${
          result.errorMessage ? `${result.errorMessage} ` : ''
        }${
          cardUrl
            ? `Your wand card was still created — you can open or share it directly at ${cardUrl}.`
            : 'Your wand card was created and placed in your message box so you don’t lose it.'
        }`
      };
    case 'target_changed':
      return {
        title: 'Wand card saved to your message box',
        content: cardUrl
          ? `The topic or tab changed while your wand card was being created, so it wasn’t sent automatically. It’s waiting in your message box (or open it directly at ${cardUrl}).`
          : 'The topic or tab changed while your wand card was being created, so it wasn’t sent automatically. It’s waiting in your message box so you can send it where you want.'
      };
    default:
      return {
        title: 'Couldn’t send wand card',
        content: `${
          result.errorMessage ? `${result.errorMessage} ` : ''
        }Your wand card was created and placed in your message box so you can try sending it again.`
      };
  }
}

export async function sendChatOpenWandCard({
  existingText,
  openCardId,
  isSameTarget,
  isSameComposer = isSameTarget,
  sendMessage,
  onFallbackDraft,
  onFallbackAlert,
  onSaveOriginDraft
}: {
  existingText: string;
  openCardId: number;
  isSameTarget: () => boolean;
  isSameComposer?: () => boolean;
  sendMessage: (messageText: string) => Promise<ChatSendResult>;
  onFallbackDraft: (draftText: string) => void;
  onFallbackAlert: (alert: ChatWandFallbackAlert) => void;
  onSaveOriginDraft: (draftText: string) => void;
}): Promise<{ sent: boolean; messageText: string }> {
  const messageText = appendOpenWandEmbed(existingText, openCardId);
  if (!isSameTarget()) {
    if (isSameComposer()) {
      onFallbackDraft(messageText);
      onFallbackAlert(
        buildChatWandFallbackAlert(
          { sent: false, reason: 'target_changed' },
          openCardId
        )
      );
    } else {
      onSaveOriginDraft(messageText);
    }
    return { sent: false, messageText };
  }
  let result: ChatSendResult;
  try {
    result = await sendMessage(messageText);
  } catch (error: any) {
    result = {
      sent: false,
      reason: 'error',
      errorMessage:
        typeof error?.message === 'string' ? error.message : undefined
    };
  }
  if (result.sent) {
    return { sent: true, messageText };
  }
  if (isSameComposer()) {
    onFallbackDraft(messageText);
    onFallbackAlert(buildChatWandFallbackAlert(result, openCardId));
  } else {
    onSaveOriginDraft(messageText);
  }
  return { sent: false, messageText };
}
