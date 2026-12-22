import React from 'react';
import Button from '~/components/Button';
import Icon from '~/components/Icon';

// The way back, at the left of the sign-in window's footer.
export default function BackButton({
  disabled,
  onClick
}: {
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      variant="ghost"
      disabled={disabled}
      style={{ marginRight: 'auto' }}
      onClick={onClick}
    >
      <Icon icon="chevron-left" />
      <span>Back</span>
    </Button>
  );
}
