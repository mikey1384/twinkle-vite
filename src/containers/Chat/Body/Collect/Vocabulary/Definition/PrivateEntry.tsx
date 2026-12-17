import React from 'react';
import { css, cx } from '@emotion/css';
import { dictionaryView } from '../WordModal/wordShape';
import PosBlock from './PosBlock';

const notCollectibleBadgeCls = css`
  display: inline-flex;
  align-items: center;
  height: 2.6rem;
  padding: 0 0.9rem;
  border-radius: 8px;
  background: #f1f5f9;
  border: 1.5px solid #cbd5e1;
  color: #334155;
  font-size: 1.1rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  white-space: nowrap;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.75),
    inset 0 -2px 0 #cbd5e1;
`;

const statusBoxCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  margin: 0 0 1.2rem;
  padding: 1.1rem 1.25rem;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: var(--tw-well, #f8fafc);
  color: var(--tw-body, #334155);
  overflow-wrap: anywhere;
`;

const statusHeaderCls = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem;
`;

const statusSubtitleCls = css`
  font-size: 1.25rem;
  font-weight: 700;
  color: #475569;
`;

const statusReasonCls = css`
  margin: 0;
  color: var(--tw-ink-2, #1e293b);
`;

const statusHintCls = css`
  margin: 0;
  font-size: 1.3rem;
  color: #475569;
`;

export function NotCollectibleBadge({ className }: { className?: string }) {
  return (
    <span
      data-not-collectible-badge="true"
      className={cx(notCollectibleBadgeCls, className)}
    >
      Not collectible
    </span>
  );
}

export default function PrivateEntry({
  entry,
  showBadge = true,
  style
}: {
  entry: Record<string, any>;
  showBadge?: boolean;
  style?: React.CSSProperties;
}) {
  const { parts, order, posOrder } = dictionaryView({
    ...entry.definitions,
    definitionOrder: entry.definitionOrder,
    partOfSpeechOrder: entry.partOfSpeechOrder
  });
  const reason =
    typeof entry.nonCollectibleReason === 'string'
      ? entry.nonCollectibleReason.trim()
      : '';
  return (
    <section
      style={{
        fontSize: '1.5rem',
        lineHeight: 1.5,
        overflowWrap: 'anywhere',
        ...style
      }}
    >
      <div role="status" className={statusBoxCls}>
        <div className={statusHeaderCls}>
          {showBadge && <NotCollectibleBadge />}
          <span className={statusSubtitleCls}>Private dictionary lookup</span>
        </div>
        {reason ? (
          <>
            <p className={statusReasonCls}>{reason}</p>
            <p className={statusHintCls}>
              Shown only to you as a dictionary entry — not a collectible Word
              Master card.
            </p>
          </>
        ) : (
          <p className={statusReasonCls}>
            Shown only to you as a private dictionary lookup — this word is not
            a collectible Word Master card.
          </p>
        )}
      </div>
      {posOrder.map((pos) => (
        <PosBlock
          key={pos}
          pos={pos}
          wordObj={{ ...parts, definitionOrder: order }}
        />
      ))}
    </section>
  );
}
