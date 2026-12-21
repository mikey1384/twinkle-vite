import PagePin from '~/components/PagePin';
import React from 'react';
import FullTextReveal from '~/components/Texts/FullTextReveal';
import UsernameText from '~/components/Texts/UsernameText';
import { timeSince } from '~/helpers/timeStampHelpers';
import { mobileMaxWidth } from '~/constants/css';
import { css } from '@emotion/css';
const addedByLabel = 'Added by';

export default function BasicInfos({
  innerRef,
  onMouseLeave,
  onMouseOver,
  onTitleClick,
  title,
  titleHovered,
  timeStamp,
  uploader
}: {
  innerRef: React.RefObject<any>;
  onMouseLeave: () => void;
  onMouseOver: () => void;
  onTitleClick: () => void;
  title: string;
  titleHovered: boolean;
  timeStamp: number;
  uploader: { id: number; username: string };
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <div
          ref={innerRef}
          style={{
            minWidth: 0,
            whiteSpace: 'nowrap',
            textOverflow: 'ellipsis',
            overflow: 'hidden',
            lineHeight: 'normal'
          }}
        >
          <span
            className={css`
              font-size: 2.5rem;
              @media (max-width: ${mobileMaxWidth}) {
                font-size: 2rem;
              }
            `}
            style={{
              fontWeight: 'bold',
              cursor: 'default'
            }}
            onClick={onTitleClick}
            onMouseOver={onMouseOver}
            onMouseLeave={onMouseLeave}
          >
            {title}
          </span>
        </div>
        <PagePin />
        <FullTextReveal show={titleHovered} text={title} />
      </div>
      <div
        className={css`
          margin-top: 0.5rem;
          font-size: 1.5rem;
          @media (max-width: ${mobileMaxWidth}) {
            font-size: 1.2rem;
          }
        `}
      >
        {addedByLabel} <UsernameText user={uploader} />{' '}
        <span>{`${timeStamp ? timeSince(timeStamp) : ''}`}</span>
      </div>
    </div>
  );
}
