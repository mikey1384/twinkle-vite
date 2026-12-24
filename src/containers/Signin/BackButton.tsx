import React from 'react';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import { useSignupVoice } from './signupVoice';

// The way back, at the left of the sign-in window's footer.
export default function BackButton({
  disabled,
  onClick
}: {
  disabled?: boolean;
  onClick: () => void;
}) {
  const { say } = useSignupVoice();
  return (
    <Button
      variant="ghost"
      disabled={disabled}
      style={{ marginRight: 'auto' }}
      onClick={onClick}
    >
      <Icon icon="chevron-left" />
      <span>{say('Back', '뒤로')}</span>
    </Button>
  );
}
