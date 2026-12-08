// The API's word mask stays regex-safe for website clients predating the shared
// display getters. The website presents all hidden fields as ???.
export const TOTAL_MYSTERY_HIDDEN_WORD = '•••';

function hasRevealedImage(card: any) {
  const path = typeof card?.imagePath === 'string' ? card.imagePath.trim() : '';
  return Boolean(path && !/^generating\.{0,3}$/i.test(path));
}

export function isRevealedDiscoverCard(card: any) {
  return Boolean(
    hasRevealedImage(card) &&
    Number(card.isBurned || 0) === 0 &&
    Number(card.isMystery || 0) === 0 &&
    Number(card.isMysteryCard || 0) === 0 &&
    card.quality !== '???'
  );
}

export function isUnrevealedTotalMystery(card: any) {
  if (!card || Number(card.isBurned) === 1) return false;
  // The sentinel also covers cards loaded before the total-mystery flag was
  // included in a projection. Streaming previews do not complete a reveal.
  return (
    card.quality === '???' ||
    (Number(card.isTotalMystery) === 1 && !hasRevealedImage(card))
  );
}

export function getAICardDisplayWord(card: any): string {
  return isUnrevealedTotalMystery(card) ? '???' : card?.word || '';
}

export function getAICardDisplayPrompt(card: any): string {
  return isUnrevealedTotalMystery(card) ? '???' : card?.prompt || '';
}

export function getAICardDisplayEngine(card: any) {
  if (!card) return '';
  const isUnrevealedMystery =
    Number(card.isBurned) !== 1 &&
    (card.isMysteryCard === true || !hasRevealedImage(card));
  if (isUnrevealedMystery) return '';
  // Cards created before engine attribution was persisted used DALL-E 2.
  return card.engine || 'DALL-E 2';
}
