import React from 'react';
import Button from '~/components/Button';

const THEME_COLOR_MAP: Record<string, string> = {
  default: 'theme',
  blue: 'logoBlue',
  purple: 'purple',
  pink: 'pink',
  orange: 'orange',
  gold: 'gold'
};

// Migrated onto the unified flat tactile Button primitive (0 gradients,
// sentence-case, profileTheme-aware by default) while preserving the prop
// signature for remaining callers.
export default function GradientButton({
  theme = 'default',
  isFlat,
  disabled,
  onClick,
  children = null,
  fontSize,
  mobileFontSize: _mobileFontSize,
  loading,
  style
}: {
  theme?: 'default' | 'blue' | 'purple' | 'pink' | 'orange' | 'gold';
  isFlat?: boolean;
  disabled?: boolean;
  onClick: () => any;
  children?: React.ReactNode;
  fontSize?: string;
  mobileFontSize?: string;
  loading?: boolean;
  style?: React.CSSProperties;
}) {
  return (
    <Button
      variant="solid"
      size="lg"
      color={THEME_COLOR_MAP[theme] || 'theme'}
      disabled={disabled}
      loading={loading}
      onClick={onClick}
      style={{
        ...(isFlat ? { borderRadius: 0 } : {}),
        ...(fontSize ? { fontSize } : {}),
        ...style
      }}
    >
      {children}
    </Button>
  );
}
