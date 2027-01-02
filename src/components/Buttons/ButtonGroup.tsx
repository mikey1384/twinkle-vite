import React from 'react';
import Button, { type ButtonColor } from '~/components/Button';
import ErrorBoundary from '~/components/ErrorBoundary';

export default function ButtonGroup({
  buttons,
  style
}: {
  buttons: {
    label: string;
    color: ButtonColor;
    disabled?: boolean;
    variant?: 'solid' | 'soft' | 'outline' | 'ghost';
    tone?: 'flat' | 'raised';
    onClick: () => void;
  }[];
  style?: React.CSSProperties;
}) {
  return (
    <ErrorBoundary
      componentPath="ButtonGroup"
      style={{ ...style, display: 'flex' }}
    >
      {(buttons || []).map((button, index) => {
        const { label, ...rest } = button;
        return (
          <Button
            key={index}
            style={{ marginLeft: index !== 0 ? '1rem' : 0 }}
            {...rest}
          >
            {label}
          </Button>
        );
      })}
    </ErrorBoundary>
  );
}
