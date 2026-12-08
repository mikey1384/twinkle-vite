import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyPreset,
  getSectionModes,
  normalizeSectionOrder,
  presets
} from '../src/containers/Profile/Body/Home/profileSections';

test('presets cover every profile shelf and use supported display modes', () => {
  const defaults = normalizeSectionOrder(null);
  assert.equal(defaults.length, 12);
  assert.equal(getSectionModes().watched, 'compact');
  assert.equal(getSectionModes().likes, 'compact');
  assert.equal(getSectionModes().achievementsUnlocks, 'full');
  for (const name of Object.keys(presets) as (keyof typeof presets)[]) {
    const { order, modes } = applyPreset(name);
    assert.deepEqual(new Set(order), new Set(defaults));
    assert.deepEqual(Object.keys(modes), order);
    assert.ok(
      Object.values(modes).every((mode) =>
        ['full', 'compact', 'hidden'].includes(mode)
      )
    );
  }
});
