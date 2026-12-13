import React from 'react';
import { dictionaryView } from '../WordModal/wordShape';
import PosBlock from './PosBlock';

export default function PrivateEntry({ entry, style }: { entry: Record<string, any>; style?: React.CSSProperties }) {
  const { parts, order, posOrder } = dictionaryView({
    ...entry.definitions,
    definitionOrder: entry.definitionOrder,
    partOfSpeechOrder: entry.partOfSpeechOrder
  });
  return (
    <section style={{ fontSize: '1.5rem', lineHeight: 1.5, overflowWrap: 'anywhere', ...style }}>
      <p role="status" style={{
        margin: '0 0 1rem', padding: '1rem 1.2rem', borderRadius: 8,
        background: 'var(--tw-well, #f1f5f9)', color: 'var(--tw-body, #334155)'
      }}>
        {entry.nonCollectibleReason}
      </p>
      {posOrder.map(pos => (
        <PosBlock key={pos} pos={pos} wordObj={{ ...parts, definitionOrder: order }} />
      ))}
    </section>
  );
}
