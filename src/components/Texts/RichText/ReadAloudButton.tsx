import React from 'react';
import AIAudioButton from './AIAudioButton';
import {
  READ_ALOUD_DEFAULT_VOICE,
  isReadAloudEligible,
  readAloudText
} from './readAloud';

// Action-row or header-placeable speaker for text that RichText does not render
// tools for itself (comments, replies, or a page's description header). Same
// player, billing, and eligibility rule as RichText's inline read-aloud tools.
export default function ReadAloudButton({
  text,
  contentKey,
  voice = READ_ALOUD_DEFAULT_VOICE,
  alwaysShow = false,
  className,
  style
}: {
  text: string;
  contentKey: string;
  voice?: string;
  alwaysShow?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  const spokenText = alwaysShow ? String(text || '') : readAloudText(text);
  if (!alwaysShow && !isReadAloudEligible(text)) return null;
  if (!spokenText.trim()) return null;
  return (
    <span
      className={className}
      style={{ display: 'inline-flex', alignItems: 'center', ...style }}
    >
      <AIAudioButton text={spokenText} voice={voice} contentKey={contentKey} />
    </span>
  );
}
