import React from 'react';
import Button from '~/components/Button';

// Migrated onto the unified flat tactile Button primitive (0 gradients,
// sentence-case, profileTheme-aware by default) while preserving the prop
// signature for remaining callers.
export default function GradientButton({
  isFlat,
  disabled,
  onClick,
  children = null,
  fontSize,
  mobileFontSize: _mobileFontSize,
  loading,
  style
}: {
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
