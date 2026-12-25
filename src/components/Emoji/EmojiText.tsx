import React from 'react';
import { parseEmojiToken, TWINKLE_EMOJI_PATTERN } from '~/helpers/twinkleEmoji';
import TwinkleEmojiImage from './TwinkleEmojiImage';

const CODES = new RegExp(`(${TWINKLE_EMOJI_PATTERN.source})`);

// A plain line of writing with its earned emoji drawn. Only for writing whose
// save the server checked. (Standard emoji draw themselves: see src/jsx.)
export default function EmojiText({ children }: { children: string }) {
  return (
    <>
      {children.split(CODES).map((part, index) =>
        index % 2 && parseEmojiToken(part) ? <TwinkleEmojiImage key={index} token={part} named /> : <React.Fragment key={index}>{part}</React.Fragment>
      )}
    </>
  );
}
