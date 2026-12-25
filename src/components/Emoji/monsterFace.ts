import { generateMonster, toRGBA } from '~/components/WordMonster/generator';

// A Word Battle monster cropped to its face, so it reads at text size. Drawn by
// the game's own generator and kept, since the same word is often on screen
// many times.
const SIZE = 36;
const SCALE = 4;
const cache = new Map<string, string>();

export function monsterFace(word: string, level: number, pose = 'idle') {
  const key = `${word}:${level}:${pose}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const { frames, palette, width, height } = generateMonster(word, level);
  const frame =
    pose === 'sleep' ? frames.sleep[0]
    : pose === 'yawn' ? frames.yawn
    : pose === 'peek' ? frames.peek
    : frames.idle[0];
  const sheet = document.createElement('canvas');
  sheet.width = width;
  sheet.height = height;
  const pixels = toRGBA(frame, palette);
  const image = sheet.getContext('2d')!.createImageData(width, height);
  image.data.set(pixels);
  sheet.getContext('2d')!.putImageData(image, 0, 0);
  let top = 0;
  while (top < height - 1 && !rowHasInk(top)) top += 1;
  const face = document.createElement('canvas');
  face.width = face.height = SIZE * SCALE;
  const ctx = face.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sheet, (width - SIZE) / 2, top, SIZE, SIZE, 0, 0, face.width, face.height);
  const url = face.toDataURL();
  if (cache.size > 600) cache.delete(cache.keys().next().value!);
  cache.set(key, url);
  return url;

  function rowHasInk(y: number) {
    for (let x = 0; x < width; x += 1) if (pixels[(y * width + x) * 4 + 3]) return true;
    return false;
  }
}
