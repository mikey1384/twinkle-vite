import assert from 'node:assert/strict';
import test from 'node:test';
import { isRepeatedView, type LastView } from '../src/containers/Build/PreviewPanel/helpers/repeatedView';

const view = (level: number, over: Partial<LastView> = {}): LastView => ({
  viewer: 9, landmarkId: 'firestar.main', at: 1000,
  pixels: new Uint8Array(144).fill(level), ...over
});

test('a member who stands still does not post the same picture on every line', () => {
  assert.equal(isRepeatedView(null, view(90)), false);
  assert.equal(isRepeatedView(view(90), view(93)), true, 'light flickers a little');
  assert.equal(isRepeatedView(view(90), view(110)), false);
  const turned = view(90);
  turned.pixels.fill(200, 0, 48);
  assert.equal(isRepeatedView(view(90), turned), false, 'a third of the view changed');
  assert.equal(isRepeatedView(view(90), view(90, { landmarkId: 'firestar.cave-world' })), false);
  assert.equal(isRepeatedView(view(90), view(90, { viewer: 8 })), false);
  assert.equal(isRepeatedView(view(90), view(90, { at: 1000 + 11 * 60_000 })), false);
});
