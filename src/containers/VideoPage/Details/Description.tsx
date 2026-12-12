import React from 'react';
import RichText from '~/components/Texts/RichText';
import { stringIsEmpty } from '~/helpers/stringHelpers';
const noDescriptionLabel = 'No description';

export default function Description({
  videoId,
  description
}: {
  videoId: number;
  description: string;
}) {
  return (
    <div style={{ fontSize: '1.6rem' }}>
      <RichText
        contentType="video"
        contentId={videoId}
        section="description"
        readAloud
        aiActionPlacement="inline"
        style={{
          whiteSpace: 'pre-wrap',
          overflowWrap: 'break-word',
          wordBreak: 'break-word',
          padding: '1rem 0',
          lineHeight: '2.3rem'
        }}
      >
        {stringIsEmpty(description) ? noDescriptionLabel : description}
      </RichText>
    </div>
  );
}
