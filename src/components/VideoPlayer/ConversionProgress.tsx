import React from 'react';
import { css } from '@emotion/css';
import ProgressBar from '~/components/ProgressBar';
import type { ConversionProgress as Progress } from '~/helpers/convertedVideo';

export const GETTING_READY = {
  title: 'Getting this video ready',
  detail: 'It will play here as soon as it is ready.'
};

const NO_NEWS =
  'No news of it right now. It goes on by itself, so you can come back later.';

// What the member who posted a video sees while the server makes a copy that
// plays. Everyone else sees GETTING_READY.
export default function ConversionProgress({
  color,
  progress: { step, label, position, isStale }
}: {
  color: string;
  progress: Progress;
}) {
  const { title, detail } = describe(step);
  return (
    <div className={progressClass}>
      <strong>{title}</strong>
      {position > 0 && (
        // Read when a screen reader comes to it, not at every step.
        <div
          role="progressbar"
          aria-live="off"
          aria-label={GETTING_READY.title}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={position}
          aria-valuetext={label}
        >
          <ProgressBar
            compactMode
            hideText
            color={color}
            progress={position}
            fillTransition="width 2s ease-out"
          />
          <span>{label}</span>
        </div>
      )}
      {(isStale || detail) && <span>{isStale ? NO_NEWS : detail}</span>}
    </div>
  );
}

function describe(step: Progress['step']) {
  if (step === 'checking') return { title: 'Checking this video', detail: '' };
  if (step === 'waiting') {
    return {
      title: 'This video is waiting for its turn',
      detail: 'It starts by itself. You can leave this page.'
    };
  }
  if (step === 'daily_limit') {
    return {
      title: 'This video will be ready later',
      detail: `Today's limit has been reached. It starts by itself after ${describeNextDay()}.`
    };
  }
  return {
    title: GETTING_READY.title,
    detail: `${GETTING_READY.detail} You can leave this page.`
  };
}

// The server's day ends at midnight UTC.
function describeNextDay(now = new Date()) {
  const next = new Date(now);
  next.setUTCHours(24, 0, 0, 0);
  const time = next.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit'
  });
  return next.getDate() === now.getDate() ? time : `${time} tomorrow`;
}

const progressClass = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.6rem;
  width: 100%;
  max-width: 36rem;
  font-size: 1.3rem;
  line-height: 1.35;
  strong {
    font-size: 1.6rem;
  }
  [role='progressbar'] {
    width: 100%;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    > span {
      display: block;
      margin-top: 0.4rem;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    [role='progressbar'] section {
      transition: none !important;
    }
  }
`;
