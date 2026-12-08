import React from 'react';
import Button from '~/components/Button';
import Icon from '~/components/Icon';

export default function ChatFlatButton({
  label = 'Button',
  onClick,
  buttonColor,
  buttonHoverColor,
  textColor: _textColor,
  textShadowColor: _textShadowColor,
  icon = 'plus',
  disabled = false,
  style
}: {
  label?: string;
  onClick: () => void;
  buttonColor?: string;
  buttonHoverColor?: string;
  textColor?: string;
  textShadowColor?: string;
  icon?: string;
  disabled?: boolean;
  style?: React.CSSProperties;
}) {
  return (
    <Button
      variant="solid"
      size="md"
      stretch
      color={buttonColor || 'theme'}
      hoverColor={buttonHoverColor}
      disabled={disabled}
      onClick={onClick}
      style={style}
    >
      <Icon icon={icon} spin={icon === 'spinner'} />
      <span>{label}</span>
    </Button>
  );
}
