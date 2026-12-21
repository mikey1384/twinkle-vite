import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';

// Render both real profile surfaces with their WebP imports resolved.
const bundle = buildSync({
  stdin: {
    contents: `
      export { default as SettingsUnlocks } from './src/containers/Profile/Body/Achievements/SettingsUnlocks';
      export { AchievementShelf } from './src/containers/Profile/Body/Home/Showcase';
    `,
    resolveDir: fileURLToPath(new URL('..', import.meta.url))
  },
  bundle: true,
  platform: 'node',
  packages: 'external',
  format: 'cjs',
  loader: { '.webp': 'file' },
  outdir: 'out',
  write: false
});
const mod = { exports: {} };
const source = bundle.outputFiles.find((file) => file.path.endsWith('.js'));
new Function('module', 'require', source.text)(
  mod,
  createRequire(import.meta.url)
);
const { SettingsUnlocks, AchievementShelf } = mod.exports;

const platinum = {
  key: 'platinum',
  title: 'Platinum',
  unlocked: false,
  currency: 'XP',
  required: 100_000_000
};
const username = {
  key: 'username',
  title: 'Custom Username',
  unlocked: false,
  currency: 'KP',
  required: 50
};
function render(component, props) {
  return renderToStaticMarkup(h(MemoryRouter, null, h(component, props)));
}
function home(items, owner = true) {
  return render(AchievementShelf, {
    items,
    owner,
    badges: [],
    to: '/users/Sky/achievements'
  });
}

test('locked Platinum explains automatic XP access on both profile views', () => {
  const items = [platinum];
  const card = render(SettingsUnlocks, { items, visitor: false });
  assert.match(card, /0 of 1 unlocked/);
  for (const html of [card, home(items)]) {
    assert.match(html, /automatically/);
    assert.ok(html.includes(platinum.required.toLocaleString() + ' XP'));
    assert.match(html, /Change theme.*Platinum.*Apply theme/);
    assert.doesNotMatch(html, /href="\/settings"/);
  }
});

test('visitors see the viewed member’s status and only their own Settings link', () => {
  const items = [{ ...platinum, unlocked: true }, username];
  const html = render(SettingsUnlocks, {
    items,
    visitor: true,
    otherMember: 'Sky'
  });
  assert.match(html, /Sky · 1 of 2 unlocked/);
  assert.match(html, /✓ Unlocked/);
  assert.match(html, /Change theme.*their own profile/);
  assert.equal(
    html.includes(platinum.required.toLocaleString() + ' XP'),
    false
  );
  assert.doesNotMatch(html, /Unlocks automatically|Unlock in Settings/);
  assert.match(html, /href="\/settings".*Open your Settings/);
  assert.equal(html.match(/href="\/settings"/g).length, 1);
  assert.doesNotMatch(home(items, false), /Next unlock|href="\/settings"/);
});

test('KP still takes precedence and its Settings action stays available', () => {
  const items = [platinum, username];
  assert.match(home(items), /href="\/settings".*Custom Username · 50 KP/);
  assert.match(
    render(SettingsUnlocks, { items, visitor: false }),
    /href="\/settings".*Unlock in Settings/
  );
});

test('visiting without a display name preserves visitor guidance and the XP fallback', () => {
  const html = render(SettingsUnlocks, {
    items: [{ ...platinum, required: null }, username],
    visitor: true,
    otherMember: ''
  });
  assert.match(html, /Members apply Platinum/);
  assert.ok(html.includes(platinum.required.toLocaleString() + ' XP'));
  assert.match(html, /Open your Settings for Custom Username/);
  assert.equal(html.match(/href="\/settings"/g)?.length, 1);
});

test('owners with Platinum see the application steps without the threshold', () => {
  const html = render(SettingsUnlocks, {
    items: [{ ...platinum, unlocked: true }],
    visitor: false
  });
  assert.match(
    html,
    /Change theme.*Platinum.*Apply theme on your profile cover/
  );
  assert.doesNotMatch(html, /Unlocks automatically|Then choose|settings/);
});
