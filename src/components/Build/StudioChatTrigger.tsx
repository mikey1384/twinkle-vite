import { ko } from '~/ko';
import React from 'react';
import { css } from '@emotion/css';
import AiFrame from '~/components/Avatar/AiFrame';
import Icon from '~/components/Icon';
import {
  handleLumineAvatarError,
  LUMINE_AVATAR_URL
} from '~/components/ZeroPic/lumineAvatar';

// What the phone's chat bar shows: Lumine's face, what Lumine is saying right
// now, and a Chat button. The whole bar is one button (ArtifactWorkspaceShell).
export default function StudioChatTrigger({
  name = 'Lumine',
  line,
  working = false,
  attention = false
}: {
  name?: string;
  line: string;
  working?: boolean;
  attention?: boolean;
}) {
  return (
    <span className={barClass}>
      <AiFrame ai="Lumine">
        <span className="portrait">
          <img
            src={LUMINE_AVATAR_URL}
            alt=""
            decoding="async"
            onError={handleLumineAvatarError}
          />
        </span>
      </AiFrame>
      <span className="bubble">
        <b>{name}</b>{' '}
        <span className="line">
          {ko(line)}
          {working ? (
            <span className="dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          ) : null}
        </span>
      </span>{' '}
      <span className="chat">
        <Icon icon="comments" />
        Chat
        {attention ? <span className="dot" aria-hidden="true" /> : null}
      </span>
    </span>
  );
}

const barClass = css`
  display: flex;
  align-items: center;
  gap: 1.2rem;
  width: 100%;
  min-width: 0;
  text-align: left;
  /* The shared button clips its children; the frame and dot reach outside. */
  overflow: visible !important;
  padding: 0.9rem 0;
  .portrait {
    display: block;
    width: 44px;
    height: 44px;
    border-radius: 999px;
    overflow: hidden;
    background: #1c2541;
  }
  .portrait img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center 18%;
    transform: scale(1.16);
  }
  .bubble {
    position: relative;
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-width: 0;
    padding: 0.6rem 1.1rem 0.7rem;
    border: 1px solid #cfdcf3;
    border-radius: 14px;
    background: #fff;
    line-height: 1.3;
  }
  .bubble::before {
    content: '';
    position: absolute;
    top: 50%;
    left: -6px;
    width: 10px;
    height: 10px;
    border: 1px solid #cfdcf3;
    border-width: 0 0 1px 1px;
    background: #fff;
    transform: translateY(-50%) rotate(45deg);
  }
  .bubble b {
    color: #1c2541;
    font-size: 1.3rem;
    font-weight: 700;
  }
  .line {
    overflow: hidden;
    color: #44506b;
    font-size: 1.4rem;
    font-weight: 500;
    text-overflow: ellipsis;
  }
  .chat {
    position: relative;
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    gap: 0.6rem;
    min-height: 40px;
    padding: 0 1.3rem;
    border-radius: 999px;
    background: #2563eb;
    color: #fff;
    font-size: 1.4rem;
    font-weight: 700;
  }
  .dot {
    position: absolute;
    top: -3px;
    right: -1px;
    width: 13px;
    height: 13px;
    border: 2px solid #eff5ff;
    border-radius: 999px;
    background: #e11d48;
  }
  .dots {
    display: inline-flex;
    gap: 3px;
    margin-left: 5px;
  }
  .dots i {
    width: 5px;
    height: 5px;
    border-radius: 999px;
    background: #2563eb;
    animation: studio-chat-dot 1.2s ease-in-out infinite;
  }
  .dots i:nth-child(2) {
    animation-delay: 0.15s;
  }
  .dots i:nth-child(3) {
    animation-delay: 0.3s;
  }
  @keyframes studio-chat-dot {
    0%,
    60%,
    100% {
      transform: none;
    }
    30% {
      transform: translateY(-3px);
    }
  }
  @media (max-width: 360px) {
    gap: 1rem;
    .bubble {
      padding-inline: 0.9rem;
    }
    .chat svg {
      display: none;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .dots i {
      animation: none;
    }
  }
`;
