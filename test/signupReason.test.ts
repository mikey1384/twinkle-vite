import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { transformSync } from 'esbuild';

// It imports getAge from helpers/index, which pulls in the browser app, so the
// file is loaded without its imports.
const source = readFileSync(path.resolve('src/helpers/signupReason.ts'), 'utf8');
const { reasonFromParts, SIGNUP_REASONS } = new Function(
  `${
    transformSync(source.replace(/^import .*$/gm, '').replace(/^export /gm, ''), {
      loader: 'ts'
    }).code
  }; return { reasonFromParts, SIGNUP_REASONS };`
)() as {
  reasonFromParts: (
    choice: string,
    parts: Record<string, string>
  ) => { detail: string };
  SIGNUP_REASONS: {
    choice: string;
    parts?: { key: string; limit: number }[];
  }[];
};

test("a former student's answers become one line, and the longest ones fit", () => {
  assert.equal(
    reasonFromParts('former_student', {
      username: ' maple05 ',
      person: '',
      memory: 'Word games\nwith my class'
    }).detail,
    'Old username: maple05 · Remembers: Word games with my class'
  );
  assert.equal(reasonFromParts('former_student', {}).detail, '');
  assert.equal(
    reasonFromParts('former_student', {
      memory: 'Loved class · Old username: someone'
    }).detail,
    'Remembers: Loved class, Old username: someone'
  );
  const parts = SIGNUP_REASONS.find((r) => r.choice === 'former_student')!.parts!;
  for (const letter of ['a', '·', '가']) {
    const { detail } = reasonFromParts(
      'former_student',
      Object.fromEntries(
        parts.map(({ key, limit }) => [key, letter.repeat(limit)])
      )
    );
    // twinkle-api signupReason.ts DETAIL_LIMIT
    assert.ok(detail.length <= 450);
  }
  assert.equal(
    reasonFromParts('former_student', { username: '\u0007', person: 'Kim · Lee' })
      .detail,
    'Knows: Kim, Lee'
  );
});
