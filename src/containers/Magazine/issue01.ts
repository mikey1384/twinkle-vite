import type { PageLink } from './issue';

interface Launch {
  x: number;
  y: number;
  width: number;
  height: number;
  label: [string, string];
  icon: string;
  shape?: 'wide' | 'badge';
}

// In the first issue's 600-unit A4 print coordinates. Each tile stays
// within the existing PDF link, so its hit target, label and URL stay intact.
// The taller Build tile and wider puzzle tiles also cover print instructions.
const play: [string, string] = ['Play!', '시작'];
function tile(
  x: number,
  y: number,
  size: number,
  label: Launch['label'] = play,
  icon = 'play'
): Launch {
  return { x, y, width: size, height: size, label, icon };
}

const slots: Record<number, Launch[]> = {
  2: [tile(444, 373, 104, ['Home', '홈으로'], 'house')],
  3: [tile(464, 366, 101, ['Watch', '영상'])],
  4: [tile(456, 624, 96)],
  6: [
    {
      ...tile(445, 382, 100, ['Build', '만들기'], 'wand-magic-sparkles'),
      height: 119
    }
  ],
  8: [tile(453, 659, 97)],
  9: [
    {
      ...tile(42, 756, 43, [
        'Play Grammarbles Quest',
        'Grammarbles Quest 시작'
      ]),
      width: 526,
      shape: 'wide'
    }
  ],
  10: [tile(421, 332, 90), tile(421, 614, 88)],
  11: [tile(468, 567, 96)],
  12: [
    {
      ...tile(306, 449, 97, ['Play now', '게임 시작']),
      width: 241,
      shape: 'wide'
    }
  ],
  13: [
    {
      ...tile(322, 449, 97, ['Play now', '게임 시작']),
      width: 241,
      shape: 'wide'
    }
  ],
  14: [tile(414, 640, 92)],
  18: [tile(441, 674, 112, ['Visit', '놀러 가기'], 'arrow-right')],
  19: [{ ...tile(305, 539, 44), shape: 'badge' }],
  21: [{ ...tile(308, 562, 44), shape: 'badge' }],
  22: [tile(457, 596, 97, ['Games', '게임'], 'bolt')],
  24: [tile(455, 673, 97, ['Write', '쓰기'], 'pen-to-square')],
  28: [tile(37, 707, 100, ['Home', '홈으로'], 'house')]
};

export const canvasHeight = 600 * Math.SQRT2;

// Only the hotspot containing a tile gets a visible button. The screenshot
// link may have the same href and should remain an unobstructed game preview.
export function launchSlot(
  issueNumber: number,
  page: number,
  link: PageLink
) {
  if (issueNumber !== 1) return undefined;
  return slots[page]?.find(({ x, y, width, height }) => {
    const centerX = (x + width / 2) / 6;
    const centerY = ((y + height / 2) * 100) / canvasHeight;
    return (
      centerX > link.x &&
      centerX < link.x + link.w &&
      centerY > link.y &&
      centerY < link.y + link.h
    );
  });
}

export function onlineText(issueNumber: number, text: string) {
  if (issueNumber !== 1) return text;
  return text
    .replace(
      '오른쪽 QR 코드를 누르거나 스캔하세요.',
      '오른쪽 버튼을 눌러 트윈클을 열어 보세요.'
    )
    .replace(
      'TO PLAY, TAP A SCREENSHOT OR SCAN ITS CODE',
      'TAP A GAME SCREEN TO PLAY'
    )
    .replace(
      '게임 화면을 누르거나 QR 코드를 스캔하세요',
      '게임 화면을 눌러 바로 시작하세요'
    )
    .replace('Scan below.', 'Tap Visit.')
    .replace('TAP OR SCAN TO PLAY', 'TAP TO VISIT FIRESTAR’S WORLD')
    .replace(
      '여기를 누르거나 QR을 찍어 방문해요',
      '여기를 눌러 Firestar의 세계로!'
    )
    .replace('TAP OR SCAN', '')
    .replace('누르거나 스캔', '');
}
