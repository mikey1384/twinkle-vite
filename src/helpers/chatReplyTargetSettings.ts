import { newestAsyncTaskCard } from './asyncTaskCard';
import { newestSocialTogetherCard } from './socialTogetherCard';
function mergeSettings(message: any, settings: Record<string, unknown>) {
  let previous: Record<string, unknown> = {};
  try {
    const value = typeof message.settings === 'string'
      ? JSON.parse(message.settings)
      : message.settings;
    if (value && typeof value === 'object' && !Array.isArray(value)) previous = value;
  } catch {
    previous = {};
  }
  const nextSettings = { ...previous, ...settings };
  if (settings.websiteAgentCard)
    nextSettings.websiteAgentCard = newestAsyncTaskCard(
      previous.websiteAgentCard as any,
      settings.websiteAgentCard as any
    );
  // A shared-moment notice update never replaces a newer revision.
  if (settings.socialTogether)
    nextSettings.socialTogether = newestSocialTogetherCard(
      previous.socialTogether as any,
      settings.socialTogether as any
    );
  return { ...message, settings: nextSettings };
}

// A card may be visible as the original, in several replies, or as the
// composer's current target. A server-confirmed action updates every copy,
// even when the original message is outside the loaded page.
export function updateChannelMessageSettings(
  channel: any,
  messageId: number,
  settings: Record<string, unknown>,
  editedMessage?: string
) {
  const id = Number(messageId);
  if (!channel || !id) return channel;

  function updateMessage(message: any, fallbackId?: string): any {
    if (!message) return message;
    let next = message;
    if (Number(message.id || fallbackId || 0) === id) {
      const hasSettings = Object.keys(settings).length > 0;
      if (hasSettings) {
        next = mergeSettings(message, settings);
        if (editedMessage !== undefined) next.content = editedMessage;
      } else if (
        editedMessage !== undefined &&
        message.content !== editedMessage
      ) {
        next = { ...message, content: editedMessage };
      }
    }
    if (message.targetMessage) {
      const target = updateMessage(message.targetMessage);
      if (target !== message.targetMessage) next = { ...next, targetMessage: target };
    }
    return next;
  }

  function updateContainer(container: any) {
    if (!container) return container;
    let changed = false;
    let messagesObj = container.messagesObj;
    for (const [key, message] of Object.entries<any>(container.messagesObj || {})) {
      const next = updateMessage(message, key);
      if (next !== message) {
        if (!changed) messagesObj = { ...messagesObj };
        messagesObj[key] = next;
        changed = true;
      }
    }
    const replyTarget = updateMessage(container.replyTarget);
    if (replyTarget !== container.replyTarget) changed = true;
    return changed ? { ...container, messagesObj, replyTarget } : container;
  }

  const updated = updateContainer(channel);
  let subchannelObj = updated.subchannelObj;
  let subchannelsChanged = false;
  for (const [key, subchannel] of Object.entries<any>(updated.subchannelObj || {})) {
    const next = updateContainer(subchannel);
    if (next !== subchannel) {
      if (!subchannelsChanged) subchannelObj = { ...subchannelObj };
      subchannelObj[key] = next;
      subchannelsChanged = true;
    }
  }
  return subchannelsChanged ? { ...updated, subchannelObj } : updated;
}
