import React from 'react';
import { css, keyframes } from '@emotion/css';

const press = keyframes`
  0%, 45%, 100% { transform: translateY(0); }
  60%, 80% { transform: translateY(4px); }
`;
const cap = css`
  display: inline-block;
  padding: 0.4rem 1.1rem;
  border: 2px solid #0b0a1f;
  border-radius: 7px;
  background: #ffe12a;
  color: #0b0a1f;
  font-size: 1.7rem;
  font-weight: 700;
  line-height: 1.4;
`;
// the dark edge a key sinks into
const well = css`
  display: inline-block;
  border-radius: 7px;
  background: #0b0a1f;
  padding-bottom: 4px;
`;

// Keyboard keys that go down together, one after another
export default function Keys({ keys, still }: { keys: string[]; still?: boolean }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.6rem', whiteSpace: 'nowrap' }}>
      {keys.map((key, index) => (
        <React.Fragment key={key}>
          {index > 0 && '+'}
          <span className={well}>
            <span
              className={`${cap} ${
                still
                  ? ''
                  : css`
                      animation: ${press} 1.6s ease-in-out ${index * 0.12}s infinite;
                      @media (prefers-reduced-motion: reduce) {
                        animation: none;
                      }
                    `
              }`}
            >
              {key}
            </span>
          </span>
        </React.Fragment>
      ))}
    </span>
  );
}
