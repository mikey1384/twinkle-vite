import assert from 'node:assert/strict';
import test from 'node:test';
import { sanitizeCustomNavTabs } from '../src/helpers/navTabOrder';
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

test('pinned tabs keep dynamic internal paths and discard unsafe saved destinations', () => {
  const paths = ['/subjects/42?q=test#reply', '/app/my-work', '/reflections', '//outside.example', '/\\outside.example', '/a\tb', '/a\u007fb'];
  const tabs = paths.map(to => ({ id: to, to, icon: 'star', label: 'Page', pinned: true }));
  assert.deepEqual(sanitizeCustomNavTabs(tabs).map(tab => tab.to), paths.slice(0, 3));
});
