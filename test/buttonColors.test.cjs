const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// A button says what it means (theme, neutral, danger…), never a raw colour
// name. The types catch most of it; this catches values typed as `any`.
const src = path.join(__dirname, '../src');
const button = fs.readFileSync(path.join(src, 'components/Button.tsx'), 'utf8');
const union = button.match(/export type ButtonColor =([\s\S]*?);/)[1];
const allowed = new Set([...union.matchAll(/'(\w+)'/g)].map((m) => m[1]));

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return files(full);
    return full.endsWith('.tsx') ? [full] : [];
  });
}

test('every shared button uses a meaning, not an old colour name', () => {
  const wrong = [];
  for (const file of files(src)) {
    const text = fs.readFileSync(file, 'utf8');
    if (!/components\/Button'/.test(text)) continue;
    for (const [tag] of text.matchAll(/<Button\b(?:[^>]|=>)*?>/g)) {
      const color = tag.match(/\scolor=("(\w+)"|\{([^}]*)\})/);
      if (!color) continue;
      const names = color[2]
        ? [color[2]]
        : [...color[3].matchAll(/[?:]\s*'(\w+)'/g)].map((m) => m[1]);
      for (const name of names) {
        if (!allowed.has(name)) wrong.push(`${path.relative(src, file)}: ${name}`);
      }
      if (/\bprofileTheme\b|themeColor|ThemeColor/.test(color[3] || '')) {
        wrong.push(`${path.relative(src, file)}: pass a theme as theme={…}`);
      }
    }
  }
  assert.deepEqual(wrong, []);
});

test('the button keeps no path for raw colour names', () => {
  assert.doesNotMatch(button, /hoverColor\b|from '~\/constants\/css'.*Color\b|\bColor\s*as any/);
});
