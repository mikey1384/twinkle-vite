import React from 'react';
import { css } from '@emotion/css';
import SurfaceCard from '~/components/SurfaceCard';
import { leadClass } from '~/containers/Classrooms/shared';

export default function TeacherCard({
  title,
  description,
  artwork,
  children,
  highlight = false
}: {
  title: string;
  description: string;
  artwork: React.ReactNode;
  children: React.ReactNode;
  highlight?: boolean;
}) {
  return (
    <SurfaceCard
      as="section"
      highlight={highlight ? 'theme' : 'none'}
      padding="1.8rem"
      mobilePadding="1.4rem"
    >
      <div className={layout}>
        <div>
          <h2>{title}</h2>
          <p className={leadClass}>{description}</p>
        </div>
        {artwork}
      </div>
      <div className={actions}>{children}</div>
    </SurfaceCard>
  );
}

const layout = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.2rem;
  h2 {
    font-size: 1.9rem;
    margin: 0 0 0.5rem;
    color: var(--tw-ink);
  }
  > svg,
  img {
    width: clamp(6rem, 14vw, 9rem);
    flex: none;
    display: block;
    border-radius: var(--tw-radius-sm);
  }
`;
export const actions = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 1rem;
  margin-top: 1.2rem;
`;
