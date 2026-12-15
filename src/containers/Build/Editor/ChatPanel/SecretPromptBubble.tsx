import React, { useRef, useState } from 'react';
import { css } from '@emotion/css';
import { scanBuildSecret } from '~/helpers/buildSecretScan';
import { InlineAppSecrets } from '../AppSecretsSheet';
import SecretNotice from './SecretNotice';

export default function SecretPromptBubble({
  buildId,
  provider,
  intercepted,
  blocked,
  onDismiss,
  onUseAI,
  onSendMessage
}: {
  buildId: number;
  provider?: string;
  intercepted: boolean;
  blocked: boolean;
  onDismiss: () => void;
  onUseAI: () => void;
  onSendMessage: (message: string) => Promise<boolean> | boolean;
}) {
  const busy = useRef(false);
  const [error, setError] = useState('');
  const root = useRef<HTMLDivElement>(null);

  return (
    <div
      ref={root}
      data-agent-off-limits="appSecrets"
      className={css`
        align-self: flex-start;
        width: min(100%, 46rem);
        min-width: 0;
        color: var(--chat-text);
        font-size: var(--build-workshop-message-font-size);
        overflow-wrap: anywhere;
      `}
    >
      {intercepted && <SecretNotice inline onUseAI={onUseAI} />}
      <InlineAppSecrets
        buildId={buildId}
        provider={provider}
        onDismiss={onDismiss}
        onSaved={continueWithName}
      />
      {error && <p role="alert">{error}</p>}
    </div>
  );

  async function continueWithName(name: string) {
    if (busy.current) return;
    if (!/^[A-Z][A-Z0-9_]{0,63}$/.test(name) || scanBuildSecret(name)) {
      setError('Please choose a different secret name.');
      return;
    }
    if (blocked) {
      setError('Continue when Lumine is ready for your next message.');
      return;
    }
    busy.current = true;
    setError('');
    try {
      // Bypass the composer so unrelated drafts and attachments stay private.
      const sent = await onSendMessage(
        'Please continue using the App Secret named ' + name + '.'
      );
      if (!root.current) return;
      if (sent) onDismiss();
      else setError('Couldn’t send the name. Please try again.');
    } catch {
      if (root.current) setError('Couldn’t send the name. Please try again.');
    } finally {
      busy.current = false;
    }
  }
}
