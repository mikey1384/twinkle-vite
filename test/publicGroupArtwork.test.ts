import assert from 'node:assert/strict';
import test from 'node:test';
import { publicGroupArtwork, getPublicGroupInitial } from '../src/helpers/publicGroupFeed';

test('group previews prefer the project logo and fall back through the group avatar and initial', () => {
  const root = 'https://cdn.test';
  const logo = 'https://cdn.test/builds/2/red-square.png?v=2';
  const avatar = 'https://cdn.test/thumbs/5/card/thumb.png';
  const group = { url: avatar, isProject: false };
  assert.deepEqual(publicGroupArtwork(logo, null, root), { url: logo, isProject: true });
  assert.deepEqual(publicGroupArtwork(logo, '5/card', root), { url: logo, isProject: true });
  assert.deepEqual(publicGroupArtwork(logo, '5/card', root, [logo]), group);
  for (const invalid of [null, undefined, {}, '', '   ', 'bad-url', 'javascript:foo']) {
    assert.deepEqual(publicGroupArtwork(invalid, '5/card', root), group);
    assert.equal(publicGroupArtwork(invalid, null, root), null);
  }
  assert.equal(publicGroupArtwork(logo, '5/card', root, [logo, avatar]), null);
  assert.equal(getPublicGroupInitial('Twinkle · Red Square'), 'T');
});
