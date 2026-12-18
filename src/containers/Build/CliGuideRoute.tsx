import React from 'react';
import { Link } from 'react-router-dom';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { CliGuideContent } from '~/components/Build/ProjectChannel/CliGuideModal';

const pageClass = css`
  max-width: 72rem;
  margin: 2.8rem auto;
  padding: 2.2rem;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.05);
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
`;

const headerClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.1rem;
  flex-wrap: wrap;
`;

export default function CliGuideRoute() {
  return (
    <div style={{ padding: '1.4rem' }}>
      <div className={pageClass}>
        <div className={headerClass}>
          <h1
            style={{
              margin: 0,
              fontSize: '2rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.8rem',
              color: '#0f172a'
            }}
          >
            <Icon icon="sparkles" style={{ color: '#2563eb' }} />
            Build with your own AI
          </h1>
          <Link
            to="/build"
            style={{
              color: '#2563eb',
              fontWeight: 700,
              fontSize: '1.35rem',
              textDecoration: 'none'
            }}
          >
            &larr; Back to Build Studio
          </Link>
        </div>
        <CliGuideContent />
      </div>
    </div>
  );
}
