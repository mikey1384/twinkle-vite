import React from 'react';
import { css } from '@emotion/css';
import { Link } from 'react-router-dom';
import { useKeyContext } from '~/contexts';

const chip = css`
  display: inline-block;
  align-self: flex-start;
  padding: 0.2rem 0.65rem;
  border: 1px solid #e2e8f0;
  border-radius: 999px;
  background: #f8fafc;
  color: #334155;
  font-size: 1.2rem;
  font-weight: 700;
  line-height: 1.45;
  white-space: nowrap;
  text-decoration: none;
  &:hover, &:focus-visible {
    background: #fff;
    border-color: #94a3b8;
    color: #0f172a;
    text-decoration: none;
  }
`;

export default function KarmaStoreChip() {
  const karmaPoints = useKeyContext((v) => v.myState.karmaPoints);
  if (typeof karmaPoints !== 'number') return null;
  return (
    <Link
      className={chip}
      to="/settings"
      title="Karma Store"
      onClick={(e) => e.stopPropagation()}
    >
      ★ {karmaPoints.toLocaleString('en-US')} KP
    </Link>
  );
}
