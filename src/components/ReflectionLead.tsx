import React from 'react';
import { css, cx } from '@emotion/css';
import { REFLECTION_STAT_LABELS } from '~/components/ReflectionStatShape';
import { PAPER } from '~/components/Modals/DailyQuestionModal/paperTheme';

// What a Daily Reflection was written on (Mikey 12-28: the grey "Question:" box
// "doesnt reflect the various reflection modes very well"). A piece of the
// page's painted cover, its name, and the question or the author's own topic
// as the headline. Every surface that shows a reflection uses this one.
export type ReflectionKind =
  | 'classic'
  | 'training'
  | 'word'
  | 'advice'
  | 'blank'
  | 'picture';

const LABELS: Record<ReflectionKind, string> = {
  classic: 'Classic',
  training: 'Training',
  word: 'Word',
  advice: 'Advice',
  blank: 'Free Page',
  picture: 'Picture'
};

export function getReflectionKind(kind?: string | null): ReflectionKind {
  return kind && kind in LABELS ? (kind as ReflectionKind) : 'classic';
}

/** A Word page's word stands big; a longer line of the author's own doesn't. */
export function isReflectionHeadword(kind?: string | null, topic?: string | null) {
  return kind === 'word' && /^\S{1,18}$/.test(String(topic || '').trim());
}

export default function ReflectionLead({
  className,
  compact,
  kind: rawKind,
  maxLines,
  topic,
  trainingStat,
  style
}: {
  className?: string;
  // a narrow column: the cover sits beside the name, the topic goes under both
  compact?: boolean;
  kind?: string | null;
  // previews keep the headline to this many lines
  maxLines?: number;
  topic?: string | null;
  trainingStat?: string | null;
  style?: React.CSSProperties;
}) {
  const kind = getReflectionKind(rawKind);
  const line = String(topic || '').trim();
  const stat =
    !compact && kind === 'training' && trainingStat
      ? REFLECTION_STAT_LABELS[
          trainingStat as keyof typeof REFLECTION_STAT_LABELS
        ]
      : '';
  return (
    <div className={cx(leadCls, compact ? compactCls : !line && bareCls, className)} style={style}>
      <img
        alt=""
        decoding="async"
        loading="lazy"
        src={`/img/daily-reflection/thumb-${kind}.jpg`}
      />
      <div className={copyCls}>
        <div className={labelCls}>
          {LABELS[kind]}
          {stat ? <span> · {stat}</span> : null}
        </div>
        {line ? (
          <div
            className={cx(
              topicCls,
              'reflection-topic',
              !compact && isReflectionHeadword(kind, line) && headwordCls,
              maxLines ? clampCls : ''
            )}
            style={maxLines ? { WebkitLineClamp: maxLines } : undefined}
          >
            {line}
          </div>
        ) : null}
      </div>
    </div>
  );
}

const leadCls = css`
  display: flex;
  align-items: center;
  gap: 1.2rem;
  min-width: 0;
  > img {
    display: block;
    flex: none;
    width: 5.8rem;
    height: 5.8rem;
    border-radius: 0.9rem;
    object-fit: cover;
    background: ${PAPER.paperDeep};
  }
`;

const bareCls = css`
  gap: 0.8rem;
  > img {
    width: 3rem;
    height: 3rem;
    border-radius: 0.6rem;
  }
`;

const compactCls = css`
  display: grid;
  grid-template-columns: 2.6rem minmax(0, 1fr);
  gap: 0.5rem 0.7rem;
  > img {
    width: 2.6rem;
    height: 2.6rem;
    border-radius: 0.5rem;
  }
  /* the name sits beside the cover, the topic takes the whole width */
  > div {
    display: contents;
  }
  > div > div {
    min-width: 0;
  }
  .reflection-topic {
    grid-column: 1 / -1;
    margin-top: 0;
    font-size: 1.5rem;
    line-height: 1.22;
  }
`;

const copyCls = css`
  min-width: 0;
`;

const labelCls = css`
  color: #96601f;
  font-size: 1.3rem;
  font-weight: 700;
  line-height: 1.3;
  > span {
    color: ${PAPER.inkSoft};
    font-weight: 500;
  }
`;

const topicCls = css`
  margin-top: 0.1rem;
  color: ${PAPER.ink};
  font-family: ${PAPER.serif};
  font-size: max(1.9rem, 19px);
  font-weight: 600;
  line-height: 1.28;
  overflow-wrap: anywhere;
`;

const headwordCls = css`
  font-size: max(2.8rem, 26px);
  line-height: 1.1;
`;

const clampCls = css`
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
`;
