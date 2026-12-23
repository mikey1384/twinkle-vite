import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { transformSync } from 'esbuild';

// helpers/index pulls in the browser app, so only the one function is loaded.
const source = readFileSync(path.resolve('src/helpers/index.ts'), 'utf8');
const body = source.match(/export function getAge[\s\S]*?\n}\n/)![0];
const getAge = new Function(
  `${transformSync(body.replace('export ', ''), { loader: 'ts' }).code}; return getAge;`
)();

test('a birthday counts from its own day, also west of UTC', (t) => {
  const zone = process.env.TZ;
  t.after(() => {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  });
  for (const timeZone of ['America/New_York', 'Asia/Seoul', 'UTC']) {
    process.env.TZ = timeZone;
    t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 11, 24, 10) });
    assert.equal(getAge('2008-12-25'), 17, timeZone);
    assert.equal(getAge('2008-12-24'), 18, timeZone);
    t.mock.timers.reset();
  }
});
