// Hottest Today artwork comes in three shapes (Wave 2, 12-09): Quest room
// paintings are wide (2.5:1 forts, 16:9 worlds), Arena boss portraits are 3:4
// and most posts and app covers sit near square or 16:9. The thumbnail tile
// keeps one height and takes the width that suits the artwork.
export type SpotlightThumbShape = 'wide' | 'square' | 'portrait';

export function spotlightThumbShape(
  naturalWidth: number,
  naturalHeight: number
): SpotlightThumbShape {
  if (!(naturalWidth > 0) || !(naturalHeight > 0)) return 'square';
  const ratio = naturalWidth / naturalHeight;
  if (ratio >= 1.3) return 'wide';
  if (ratio <= 0.85) return 'portrait';
  return 'square';
}
