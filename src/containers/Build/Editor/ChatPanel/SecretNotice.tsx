import React from 'react';
import { css } from '@emotion/css';
import { Color } from '~/constants/css';
import Icon from '~/components/Icon';

export const BUILT_IN_AI_PROMPT =
  'Please connect my app to Twinkle.ai for built-in AI without an external API key.';

export default function SecretNotice({
  onOpen,
  onUseAI,
  inline = false
}: {
  onOpen?: () => void;
  onUseAI: () => void;
  inline?: boolean;
}) {
  return (
    <div
      role="alert"
      className={css`
        margin-bottom: 10px;
        padding: 14px;
        border-radius: 10px;
        background: ${Color.logoBlue(0.065)};
        border: 1px solid ${Color.logoBlue(0.25)};
        color: ${Color.darkBlueGray()};
        font-size: 1.4rem;
        line-height: 1.45;
        max-height: 38dvh;
        overflow-y: auto;
        p {
          margin: 6px 0 10px;
        }
        button {
          display: block;
          padding: 9px;
          width: 100%;
          border: 0;
          border-radius: 8px;
          font: inherit;
          font-weight: 700;
          background: #235bdd;
          color: white;
          cursor: pointer;
          white-space: normal;
          &:last-child {
            color: ${Color.darkBlue()};
            background: transparent;
            padding-bottom: 0;
          }
        }
      `}
    >
      <strong>
        <Icon icon="lock" /> Let’s keep that private
      </strong>
      <p>
        That looks like a private key. I kept it out of your message. If you’ve
        shared it before, turn it off with the provider and make a new one.
      </p>
      {!inline && <SecretAction onOpen={onOpen} />}
      <button type="button" onClick={onUseAI}>
        Or use Twinkle’s built-in AI (no key needed)
      </button>
    </div>
  );
}

function SecretAction({ onOpen }: { onOpen?: () => void }) {
  return onOpen ? (
    <button type="button" onClick={onOpen}>
      Open App Secrets
    </button>
  ) : (
    <p>The owner can connect keys on Main.</p>
  );
}

export function DraftSecretNotice({
  path,
  line,
  onOpen
}: {
  path?: string;
  line?: number;
  onOpen?: () => void;
}) {
  return (
    <div
      role="status"
      className={css`
        display: flex;
        flex-wrap: wrap;
        gap: 0.8rem;
        align-items: center;
        justify-content: space-between;
        padding: 1.2rem;
        font-size: 1.4rem;
        line-height: 1.45;
        background: ${Color.logoBlue(0.065)};
        color: ${Color.darkBlueGray()};
        overflow-wrap: anywhere;
        max-height: 32dvh;
        overflow-y: auto;
        span {
          flex: 1 1 26rem;
        }
        button {
          padding: 0.8rem 1.2rem;
          border: 0;
          border-radius: 8px;
          font: inherit;
          font-weight: 700;
          background: #235bdd;
          color: white;
          cursor: pointer;
        }
      `}
    >
      <span>
        <Icon icon="lock" /> Preview is paused. Remove the private key
        {path && line ? ` in ${path} on line ${line}` : ' from your files'} and
        save your changes. Keep keys in App Secrets instead.
      </span>
      <SecretAction onOpen={onOpen} />
    </div>
  );
}
