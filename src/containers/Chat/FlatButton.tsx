import React from 'react';
import Button, { type ButtonColor } from '~/components/Button';
import Icon from '~/components/Icon';

export default function ChatFlatButton({
  label = 'Button',
  onClick,
  buttonColor,
  icon = 'plus',
  disabled = false,
  style
}: {
  label?: string;
  onClick: () => void;
  buttonColor?: ButtonColor;
  icon?: string;
  disabled?: boolean;
  style?: React.CSSProperties;
}) {
  return (
    <Button
      variant="solid"
      size="md"
      stretch
      color={buttonColor}
      disabled={disabled}
      onClick={onClick}
      style={style}
    >
      <Icon icon={icon} spin={icon === 'spinner'} />
      <span>{label}</span>
    </Button>
  );
}
