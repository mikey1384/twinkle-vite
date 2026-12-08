import React, { useMemo } from 'react';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';

// A leading "(informal)"-style usage tag, shown as a quiet italic label.
// Only a short parenthetical at the very start counts; anything else stays
// part of the definition text.
export function splitUsageTag(text: string): { tag: string | null; body: string } {
  const source = typeof text === 'string' ? text : '';
  const match = source.match(/^\s*\(([^()]{1,32})\)\s*([\s\S]*)$/);
  if (!match || !match[2]) return { tag: null, body: source };
  return { tag: `(${match[1].trim()})`, body: match[2] };
}

export default function PosBlock({
  contentObj,
  definitionIds,
  deletedDefIds,
  partOfSpeech,
  style
}: {
  contentObj: any;
  definitionIds: number[];
  deletedDefIds: number[];
  partOfSpeech: string;
  style?: React.CSSProperties;
}) {
  const filteredDefinitionIds = useMemo(
    () => (definitionIds || []).filter((id) => !deletedDefIds.includes(id)),
    [definitionIds, deletedDefIds]
  );
  return filteredDefinitionIds.length > 0 ? (
    <section style={style} data-pos={partOfSpeech}>
      <h3 className={posHeaderCls}>{partOfSpeech}</h3>
      <ol className={sensesCls}>
        {filteredDefinitionIds.map((definitionId, index) => {
          const { tag, body } = splitUsageTag(contentObj?.[definitionId]?.title || '');
          return (
            <li key={definitionId}>
              <span className={senseNumberCls} aria-hidden="true">
                {index + 1}
              </span>
              <p>
                {tag && <span className={usageTagCls}>{tag}</span>}
                {body}
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  ) : null;
}

const posHeaderCls = css`
  display: flex;
  align-items: center;
  gap: 1.2rem;
  margin: 0 0 1.2rem;
  font-size: 1.1rem;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #64748b;
  &::after {
    content: '';
    flex: 1;
    height: 1px;
    background: #e2e8f0;
  }
`;

const sensesCls = css`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 1.2rem;
  li {
    display: grid;
    grid-template-columns: 2.6rem minmax(0, 1fr);
    gap: 1rem;
    align-items: start;
  }
  p {
    margin: 0;
    font-size: 1.55rem;
    line-height: 1.6;
    color: #0f172a;
    overflow-wrap: anywhere;
    @media (max-width: ${mobileMaxWidth}) {
      font-size: 1.5rem;
    }
  }
`;

const senseNumberCls = css`
  width: 2.4rem;
  height: 2.4rem;
  margin-top: 0.1rem;
  border-radius: 7px;
  background: #eef2f7;
  color: #334155;
  font-size: 1.2rem;
  font-weight: 800;
  display: grid;
  place-items: center;
`;

const usageTagCls = css`
  font-size: 1.25rem;
  font-style: italic;
  color: #64748b;
  margin-right: 0.4rem;
`;
