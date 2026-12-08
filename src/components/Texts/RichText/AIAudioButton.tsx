import React, { memo, useId } from 'react';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import { TactileActionButton } from '~/components/ContentActions';
import { css, cx, keyframes } from '@emotion/css';
import useVoicePlayback from './useVoicePlayback';

const eqBounce = keyframes`
  0%, 100% { transform: scaleY(0.45); }
  50% { transform: scaleY(1); }
`;

const ringPulse = keyframes`
  0% { box-shadow: 0 0 0 0 var(--tw-accent-ring, rgba(65, 140, 235, 0.28)); }
  100% { box-shadow: 0 0 0 7px rgba(0, 0, 0, 0); }
`;

const speakingBtnClass = css`
  &&::after {
    content: '';
    position: absolute;
    inset: -1.5px;
    border-radius: calc(8 * var(--px));
    pointer-events: none;
    animation: ${ringPulse} 1.4s ease-out infinite;
    @media (prefers-reduced-motion: reduce) {
      animation: none;
    }
  }
`;

const eqWrapClass = css`
  display: inline-flex;
  align-items: flex-end;
  gap: 2px;
  height: 13px;
  i {
    display: block;
    width: 3px;
    border-radius: 1.5px;
    background: currentColor;
    transform-origin: bottom;
    animation: ${eqBounce} 0.9s ease-in-out infinite;
  }
  i:nth-of-type(1) {
    height: 6px;
    animation-delay: -0.2s;
  }
  i:nth-of-type(2) {
    height: 13px;
    animation-delay: -0.5s;
  }
  i:nth-of-type(3) {
    height: 9px;
    animation-delay: -0.1s;
  }
  @media (prefers-reduced-motion: reduce) {
    i {
      animation: none;
    }
  }
`;

function AIAudioButton({
  text,
  voice,
  contentKey,
  chat = false
}: {
  text: string;
  voice?: string;
  contentKey: string;
  chat?: boolean;
}) {
  const audio = useVoicePlayback({ text, voice, contentKey });
  const noticeId = useId();
  const label = audio.preparing
    ? 'Preparing voice audio'
    : audio.playing
      ? 'Pause voice audio'
      : audio.error
        ? 'Retry voice audio'
        : audio.ended
          ? 'Replay voice audio'
          : audio.prepared
            ? 'Play voice audio'
            : 'Read aloud';
  const caption = audio.preparing
    ? 'Preparing…'
    : audio.playing
      ? 'Pause'
      : audio.error
        ? 'Retry'
        : audio.ended
          ? 'Replay'
          : 'Listen';

  if (chat) {
    return (
      <>
        <Button
          loading={audio.preparing}
          className={chatFocusClass}
          aria-label={label}
          aria-describedby={audio.error || audio.hint ? noticeId : undefined}
          aria-busy={audio.preparing}
          disabled={!text.trim()}
          variant="soft"
          tone="raised"
          size="md"
          shape="rounded"
          uppercase={false}
          onClick={audio.playOrPause}
          style={chatControlStyle}
          color={
            audio.error
              ? 'redOrange'
              : audio.prepared
                ? 'logoBlue'
                : 'darkerGray'
          }
        >
          {!audio.preparing && (
            <Icon icon={audio.playing ? 'pause' : 'volume'} />
          )}
          <span>{caption}</span>
        </Button>
        {audio.downloadUrl && (
          <Button
            aria-label="Download voice audio"
            variant="soft"
            tone="raised"
            size="md"
            shape="rounded"
            className={chatFocusClass}
            style={{ ...chatControlStyle, padding: 10 }}
            onClick={handleDownloadClick}
            color="darkerGray"
          >
            <Icon icon="download" />
          </Button>
        )}
        {audio.preparing && (
          <span className={hiddenStatusClass} role="status">
            Preparing voice audio…
          </span>
        )}
        {(audio.error || audio.hint) && (
          <span
            id={noticeId}
            className="voice-notice"
            role={audio.error ? 'alert' : 'status'}
            style={{
              color: audio.error ? '#9f2737' : '#526176',
              fontSize: 13,
              lineHeight: 1.5,
              overflowWrap: 'anywhere',
              flexBasis: '100%',
              textAlign: 'right'
            }}
          >
            {audio.error || audio.hint}
          </span>
        )}
      </>
    );
  }

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        flexWrap: 'wrap',
        minWidth: 0,
        maxWidth: '100%'
      }}
    >
      <TactileActionButton
        variant={
          audio.error
            ? 'danger'
            : audio.playing || audio.prepared
              ? 'accentTint'
              : 'neutral'
        }
        iconOnly
        disabled={!text.trim() || audio.preparing}
        aria-label={label}
        title={label}
        aria-pressed={audio.playing}
        aria-describedby={audio.error || audio.hint ? noticeId : undefined}
        aria-busy={audio.preparing || undefined}
        className={cx('tw-speak-btn', audio.playing && speakingBtnClass)}
        onClick={audio.playOrPause}
      >
        {audio.preparing ? (
          <Icon icon="spinner" pulse />
        ) : audio.playing ? (
          <span className={eqWrapClass} aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        ) : (
          <Icon icon="volume" />
        )}
      </TactileActionButton>
      {audio.downloadUrl && (
        <TactileActionButton
          variant="neutral"
          iconOnly
          aria-label="Download voice audio"
          title="Download voice audio"
          onClick={handleDownloadClick}
        >
          <Icon icon="download" />
        </TactileActionButton>
      )}
      {audio.preparing && (
        <span className={hiddenStatusClass} role="status">
          Preparing voice audio…
        </span>
      )}
      {(audio.error || audio.hint) && (
        <span
          id={noticeId}
          className="voice-notice"
          role={audio.error ? 'alert' : 'status'}
          style={{
            color: audio.error ? '#9f2737' : '#526176',
            fontSize: 12,
            lineHeight: 1.5,
            overflowWrap: 'anywhere'
          }}
        >
          {audio.error || audio.hint}
        </span>
      )}
    </span>
  );

  function handleDownloadClick() {
    if (!audio.downloadUrl) return;
    const link = document.createElement('a');
    link.href = audio.downloadUrl;
    link.download = `${contentKey}.mp3`;
    try {
      document.body.appendChild(link);
      link.click();
    } finally {
      link.remove();
    }
  }
}

const chatControlStyle: React.CSSProperties = {
  minHeight: 44,
  minWidth: 44,
  borderRadius: 12,
  padding: '10px 12px',
  fontFamily: 'inherit',
  fontSize: 'calc(13 * var(--px))',
  fontWeight: 600,
  lineHeight: 1.3,
  color: '#334155'
};
const chatFocusClass = css`
  &:focus-visible {
    outline-color: #334155;
  }
`;
const hiddenStatusClass = css`
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
`;

export default memo(AIAudioButton);
