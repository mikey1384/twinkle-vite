import React from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import AskAgentButton from '~/components/Buttons/AskAgentButton';
import { mobileMaxWidth } from '~/constants/css';
import ComicPanel from './ComicPanel';
import { SOFT } from './styles';

// The one thing to do next: a wide comic panel and a single button
export default function NextUp({
  art,
  artPosition,
  name,
  line,
  detail,
  button,
  mission,
  footer,
  onGo
}: {
  art: string;
  artPosition?: string;
  name: string;
  line: string;
  detail?: string;
  button: string;
  mission?: { id: number; title: string } | null;
  footer?: React.ReactNode;
  onGo: () => void;
}) {
  return (
    <ComicPanel
      art={art}
      artPosition={artPosition}
      name={name}
      footer={footer}
      actions={
        <div
          className={css`
            display: flex;
            align-items: center;
            gap: 1.2rem;
            @media (max-width: ${mobileMaxWidth}) {
              align-items: stretch;
              margin-top: 1.4rem;
              > :last-child {
                flex: 1;
              }
            }
          `}
        >
          {mission && (
            <AskAgentButton
              label="Help me with this"
              context={{
                kind: 'mission',
                id: Number(mission.id),
                label: `the "${mission.title}" mission`
              }}
            />
          )}
          <Button
            color="theme"
            variant="solid"
            style={{ fontSize: '1.9rem', padding: '1.3rem 3rem' }}
            onClick={onGo}
          >
            {button}
          </Button>
        </div>
      }
    >
      <p style={{ margin: 0, fontSize: '1.8rem', lineHeight: 1.5 }}>{line}</p>
      {detail && (
        <p style={{ margin: '0.2rem 0 0', fontSize: '1.5rem', color: SOFT }}>
          {detail}
        </p>
      )}
    </ComicPanel>
  );
}
