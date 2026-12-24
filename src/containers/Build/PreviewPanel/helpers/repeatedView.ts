// A member who stands still and chats would add the same picture to every
// line. Two views are the same when a tiny grey copy of each barely differs.
// Only this tab remembers the last one, and only for a while.
const WIDTH = 16;
const HEIGHT = 9;
const SAME_DIFFERENCE = 7; // of 255, averaged over the picture
const REMEMBER_MS = 10 * 60_000;

export interface LastView {
  viewer: number;
  landmarkId: string;
  pixels: Uint8Array;
  at: number;
}

export function isRepeatedView(last: LastView | null, next: LastView) {
  if (
    !last ||
    last.viewer !== next.viewer ||
    last.landmarkId !== next.landmarkId ||
    last.pixels.length !== next.pixels.length ||
    next.at - last.at > REMEMBER_MS
  )
    return false;
  let difference = 0;
  for (let i = 0; i < next.pixels.length; i += 1)
    difference += Math.abs(next.pixels[i] - last.pixels[i]);
  return difference / next.pixels.length < SAME_DIFFERENCE;
}

// Null when the browser can't read the picture: then it counts as a new view.
export async function readTinyView(image: string): Promise<Uint8Array | null> {
  try {
    const picture = new Image();
    picture.src = image;
    await picture.decode();
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    context.imageSmoothingQuality = 'high';
    context.drawImage(picture, 0, 0, WIDTH, HEIGHT);
    const { data } = context.getImageData(0, 0, WIDTH, HEIGHT);
    const pixels = new Uint8Array(WIDTH * HEIGHT);
    for (let i = 0; i < pixels.length; i += 1)
      pixels[i] = (data[i * 4] * 3 + data[i * 4 + 1] * 6 + data[i * 4 + 2]) / 10;
    return pixels;
  } catch {
    return null;
  }
}
