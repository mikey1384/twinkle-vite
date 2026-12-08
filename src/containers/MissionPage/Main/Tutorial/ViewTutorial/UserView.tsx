import React from 'react';
import Button from '~/components/Button';

export default function UserView({
  onStartClick,
  tutorialPrompt,
  tutorialButtonLabel
}: {
  onStartClick: () => void;
  tutorialPrompt?: string;
  tutorialButtonLabel?: string;
}) {
  return (
    <div>
      <h2
        style={{ textAlign: 'center', marginBottom: '2rem', fontSize: '2rem' }}
      >
        {tutorialPrompt || 'Need Help? Read the Tutorial'}
      </h2>
      <div
        style={{
          display: 'flex',
          justifyContent: 'center'
        }}
      >
        <Button
          variant="solid"
          size="lg"
          color="theme"
          icon="star"
          onClick={onStartClick}
        >
          {tutorialButtonLabel || 'Show tutorial'}
        </Button>
      </div>
    </div>
  );
}
