import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';

// The real phrase list, as a page in Korean loads it.
test('words chosen inside a sentence show in Korean, and names stay', async () => {
  (globalThis as any).window = {
    __twinkleKo: JSON.parse(readFileSync('scripts/ko/phrases.json', 'utf8'))
  };
  const { koFill, koFillIn, koMix } = await import('../src/ko');
  assert.equal(koFill('{0} Users...', 'Loading'), '사용자 불러오는 중...');
  assert.equal(koFill('{0} Groups...', 'Searching'), '그룹 찾는 중...');
  assert.equal(koFill('{0} had to go', 'They'), '이 회원님이 먼저 나갔어요');
  // a member called Loading is still Loading
  assert.equal(koFill('{0} had to go', 'Loading'), 'Loading님이 먼저 나갔어요');
  assert.equal(
    koFill('This {0} {1} by {2}', "wasn't", 'written', 'Mina'),
    '이 주제글은 Mina 본인이 쓴 글이 아니에요'
  );
  assert.equal(
    koFill('message{0}', koFillIn('message{0}|to {0}', ' to {0}', 'Mina')),
    '메시지 (Mina님에게)'
  );
  assert.equal(
    renderToStaticMarkup(koMix('Open {0}', 'attached file') as any),
    '첨부 파일 열기'
  );
});
