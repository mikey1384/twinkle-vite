import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const script = html.match(
  /<script>((?:(?!<\/script>)[\s\S])*?'hasOwn'[\s\S]*?)<\/script>/
)?.[1];

test('a browser without Object.hasOwn or at() gets them before the site starts', () => {
  assert.ok(script);
  assert.ok(html.indexOf(script) < html.indexOf('type="module"'));
  const context = vm.createContext({});
  vm.runInContext(
    'delete Object.hasOwn; delete Array.prototype.at; delete String.prototype.at;',
    context
  );
  vm.runInContext(script, context);
  const run = (code: string) => vm.runInContext(code, context);
  assert.equal(run("Object.hasOwn({ a: 1 }, 'a')"), true);
  assert.equal(run("Object.hasOwn({ a: 1 }, 'toString')"), false);
  assert.equal(run('[1, 2, 3].at(-1)'), 3);
  assert.equal(run('[1, 2, 3].at(9)'), undefined);
  assert.equal(run("'abc'.at(-2)"), 'b');
  assert.equal(run('Object.keys([1]).join()'), '0');
});
