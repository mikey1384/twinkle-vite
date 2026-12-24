import React, { useState } from 'react';
import { css } from '@emotion/css';
import zeroGreet from '~/assets/welcome/zero-greet.webp';
import cielGreet from '~/assets/welcome/ciel-greet.webp';
import { Color } from '~/constants/css';
import { missionGuide, saveMissionGuide } from '~/helpers/featureGates';

const GUIDES = {
  zero: { name: 'Zero', picture: zeroGreet, color: '#1f6fd1' },
  ciel: { name: 'Ciel', picture: cielGreet, color: '#c2257a' }
};

// The guide the member picked says each page's and chapter's opening line
export default function GuideLine({ children }: { children: React.ReactNode }) {
  const [guide, setGuide] = useState(missionGuide);
  const { name, picture, color } = GUIDES[guide];
  const other = guide === 'zero' ? 'ciel' : 'zero';
  return (
    <div
      className={css`
        display: flex;
        align-items: flex-end;
        gap: 1.2rem;
        margin-bottom: 1.6rem;
      `}
    >
      <img
        src={picture}
        alt={name}
        style={{ width: '8rem', height: '9rem', objectFit: 'cover', objectPosition: 'top', flexShrink: 0 }}
      />
      <div
        style={{
          flex: 1,
          minWidth: 0,
          padding: '1rem 1.4rem',
          border: `2px solid ${color}`,
          borderRadius: 10,
          color: Color.black()
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem' }}>
          <b style={{ color }}>{name}</b>
          <button
            type="button"
            onClick={() => {
              saveMissionGuide(other);
              setGuide(other);
            }}
            style={{
              border: 0,
              padding: 0,
              background: 'none',
              font: 'inherit',
              fontSize: '1.3rem',
              color: Color.darkerGray(),
              textDecoration: 'underline',
              cursor: 'pointer'
            }}
          >
            Switch to {GUIDES[other].name}
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
