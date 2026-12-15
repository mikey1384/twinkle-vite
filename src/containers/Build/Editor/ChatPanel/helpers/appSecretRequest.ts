import { unified } from 'unified';
import remarkParse from 'remark-parse';
import type { Service } from '~/helpers/buildSecrets';
import type { ChatMessage } from '../types';

const providers = {
  deepseek: 'DeepSeek',
  openai: 'OpenAI',
  openweather: 'OpenWeather'
};
const setupPrefix = '🔒 Settings → App Secrets → ';
const markdown = unified().use(remarkParse);

// Only a standalone protocol line in top-level assistant prose can ask for
// setup. Server notices can follow it. Code samples remain verbatim.
export function appSecretRequest(message: ChatMessage, streaming = false) {
  if (
    message.role !== 'assistant' ||
    message.kind === 'notice' ||
    message.source === 'runtime_observation' ||
    !message.content?.includes(streaming ? '🔒' : setupPrefix)
  )
    return null;
  const tree = markdown.parse(message.content);
  let provider: Service['provider'] | undefined;
  const content = message.content.replace(
    /^🔒 Settings → App Secrets → (DeepSeek|OpenAI|OpenWeather)[ \t]*$/gm,
    (line, label: string, offset: number) => {
      const prose = tree.children.some(
        (block) =>
          block.type === 'paragraph' &&
          block.children.some(
            (child) =>
              child.type === 'text' &&
              (child.position?.start.offset ?? Infinity) <= offset &&
              (child.position?.end.offset ?? -1) >= offset + line.trim().length
          )
      );
      if (!prose) return line;
      provider = label.toLowerCase() as Service['provider'];
      return '🔒 App Secrets · ' + label;
    }
  );
  if (provider) return { content, provider };
  if (streaming) {
    const tail = message.content.slice(message.content.lastIndexOf('\n') + 1);
    if (
      tail &&
      Object.values(providers).some((label) =>
        (setupPrefix + label).startsWith(tail)
      )
    ) {
      return {
        content: message.content.slice(0, -tail.length),
        provider: undefined
      };
    }
  }
  return null;
}

export function latestSecretRequest(
  messages: ChatMessage[],
  generating: boolean
) {
  if (generating) return;
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index];
    if (message.source === 'runtime_observation' || message.kind === 'notice')
      continue;
    const request = appSecretRequest(message);
    return request?.provider
      ? { id: message.id, provider: request.provider }
      : undefined;
  }
}

// An explicit open belongs to the creator, independent of the latest reply.
// Its identity must survive the turn changing while Continue is in flight.
export function resolveSecretCard({
  buildId, explicit, request, dismissed
}: {
  buildId: number;
  explicit: boolean;
  request: ReturnType<typeof latestSecretRequest>;
  dismissed: string;
}) {
  if (explicit) return { key: 'manual:' + buildId, provider: undefined };
  if (!request) return null;
  const key = buildId + ':' + request.id + ':' + request.provider;
  return dismissed === key ? null : { key, provider: request.provider };
}
