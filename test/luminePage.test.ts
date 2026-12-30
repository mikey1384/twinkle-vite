import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HELP_ME_THINK,
  lumineStart,
  projectsToContinue
} from '../src/containers/Lumine/starts';

test('the idea is sent exactly as typed, and Lumine knows the title is not their choice', () => {
  const { prompt, context } = lumineStart('  My cat runs\na noodle shop  ');
  assert.equal(prompt, 'My cat runs\na noodle shop');
  assert.match(context, /never treat it as their choice/);
  assert.doesNotMatch(context, /no idea yet/);
});

test('with no idea, Lumine asks first instead of building', () => {
  const { prompt, context } = lumineStart('  ');
  assert.equal(prompt, HELP_ME_THINK);
  assert.match(context, /Do not build/);
});

test('Keep going shows the member’s own three latest projects, in the server’s order', () => {
  const builds = [2, 3, 5, 6, 7].map((id) => ({ id, userId: id === 3 ? 9 : 5 }));
  assert.deepEqual(
    projectsToContinue(builds, 5).map((build) => build.id),
    [2, 5, 6]
  );
  assert.deepEqual(projectsToContinue(undefined as any, 5), []);
});
