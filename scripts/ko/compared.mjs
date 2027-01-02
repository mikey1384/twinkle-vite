// Words we put in Korean that the code also compares, in any file: a label used
// as a name would stop matching. node scripts/ko/compared.mjs
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { parse } from '@babel/parser';
import { findStrings } from './strings.mjs';
import { SKIP } from './plugin.mjs';
const phrases = JSON.parse(readFileSync('scripts/ko/phrases.json', 'utf8'));
const files = execSync("git ls-files 'src/*.ts' 'src/*.tsx'", { maxBuffer: 1e8 }).toString().split('\n').filter(Boolean);
const wrapped = new Map(), compared = new Map();
const add = (map, key, value) => map.set(key, [...(map.get(key) || []), value]);
for (const file of files) {
  const code = readFileSync(file, 'utf8');
  const at = (i) => `${file}:${code.slice(0, i).split('\n').length}`;
  if (!SKIP.test('/' + file)) for (const s of findStrings(code, file)) if (s.kind === 'value' && Object.hasOwn(phrases, s.text)) add(wrapped, s.text, at(s.start));
  let ast; try { ast = parse(code, { sourceType: 'module', plugins: ['typescript', ...(file.endsWith('x') ? ['jsx'] : [])] }); } catch { console.log('unparsed', file); continue; }
  const lit = (n) => n?.type === 'StringLiteral' ? n.value : null;
  const walk = (n) => {
    if (!n || typeof n.type !== 'string') return;
    const hit = (x) => { const v = lit(x); if (v !== null) add(compared, v, at(x.start)); };
    if (n.type === 'BinaryExpression' && /^[!=]==?$/.test(n.operator)) { hit(n.left); hit(n.right); }
    if (n.type === 'SwitchCase') hit(n.test);
    if (n.type === 'CallExpression' && /^(includes|startsWith|endsWith|indexOf|has|get)$/.test(n.callee?.property?.name || '')) n.arguments.forEach(hit);
    if (n.type === 'CallExpression' && n.callee?.property?.name === 'includes') (n.callee.object?.elements || []).forEach(hit);
    for (const k in n) { const v = n[k]; if (k === 'loc') continue; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') walk(v); }
  };
  walk(ast.program);
}
let n = 0;
for (const [text, where] of wrapped) { const c = compared.get(text); if (!c) continue;
  const own = c.filter((x) => where.some((w) => w.split(':')[0] === x.split(':')[0]));
  n++; console.log(own.length ? 'SAME FILE' : 'elsewhere', JSON.stringify(text), '| label', where.slice(0, 3).join(' '), '| compared', (own.length ? own : c).slice(0, 3).join(' ')); }
console.log(n, 'to look at');
