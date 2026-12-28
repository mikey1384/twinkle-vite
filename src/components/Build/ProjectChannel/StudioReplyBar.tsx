import React from 'react';
import AiFrame from '~/components/Avatar/AiFrame';
import Icon from '~/components/Icon';
import {
  handleLumineAvatarError,
  LUMINE_AVATAR_URL
} from '~/components/ZeroPic/lumineAvatar';
import {
  formatCompactReplyPreviewText,
  getLumineReplyBarCue,
  isLumineReplyTarget
} from './lumineReplyHelpers';
import {
  lumineAvatarImgClass,
  quotedReplyAvatarClass,
  quotedReplyFrameClass,
  studioReplyBarBodyClass,
  studioReplyBarClass,
  studioReplyBarCloseBtnClass,
  studioReplyBarCueClass,
  studioReplyBarHeaderClass,
  studioReplyBarPlainCueClass,
  studioReplyBarSnippetClass
} from './styles';
import type {
  ProjectChannelCliDutySummary,
  ProjectChannelMessage
} from './types';

export default function StudioReplyBar({
  replyTarget,
  isFounder,
  cliDuty,
  onClear
}: {
  replyTarget: ProjectChannelMessage;
  isFounder: boolean;
  cliDuty?: ProjectChannelCliDutySummary | null;
  onClear: () => void;
}) {
  const isLumine = isLumineReplyTarget(replyTarget, replyTarget);
  const cue = getLumineReplyBarCue({
    isLumineTarget: isLumine,
    isFounder,
    cliDuty
  });
  const snippet = formatCompactReplyPreviewText(replyTarget.content, 140);

  return (
    <div
      className={studioReplyBarClass}
      data-testid="studio-project-channel-reply-bar"
    >
      <div className={studioReplyBarBodyClass}>
        <div className={studioReplyBarHeaderClass}>
          {isLumine ? (
            <AiFrame ai="Lumine" className={quotedReplyFrameClass}>
              <span className={quotedReplyAvatarClass}>
                <img
                  src={LUMINE_AVATAR_URL}
                  alt="Lumine"
                  loading="eager"
                  decoding="async"
                  onError={handleLumineAvatarError}
                  className={lumineAvatarImgClass}
                />
              </span>
            </AiFrame>
          ) : (
            <Icon
              icon="reply"
              style={{
                fontSize: '1.1rem',
                color: 'var(--chat-muted-text, #64748b)'
              }}
            />
          )}
          <span
            className={
              cue?.willPrompt
                ? studioReplyBarCueClass
                : studioReplyBarPlainCueClass
            }
            data-testid="studio-lumine-reply-cue"
          >
            {cue ? cue.cueText : `Replying to ${replyTarget.username}`}
          </span>
        </div>
        {snippet ? (
          <div className={studioReplyBarSnippetClass}>{snippet}</div>
        ) : null}
      </div>
      <button
        type="button"
        className={studioReplyBarCloseBtnClass}
        onClick={onClear}
        aria-label="Cancel reply"
        data-testid="studio-reply-bar-close-btn"
      >
        <Icon icon="times" />
      </button>
    </div>
  );
}
