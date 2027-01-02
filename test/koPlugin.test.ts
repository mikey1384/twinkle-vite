import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { forBots, ko, koFill, koMix, nim } from '../src/ko';
// @ts-expect-error plain module
import { SKIP, wrapStrings } from '../scripts/ko/plugin.mjs';
// @ts-expect-error plain module
import { findStrings } from '../scripts/ko/strings.mjs';

const phrases = { Save: '저장', Home: '홈', 'Log out': '로그아웃', 'Type here': '입력하세요' };
const wrap = (code: string) => wrapStrings(code, 'a.tsx', phrases)?.code || code;

test('our own words are wrapped wherever they show', () => {
  const out = wrap(`const homeLabel = 'Home';
const A = ({ on }) => <p title="Save">{on ? 'Save' : 'Other'} <b>
  Log out
</b><input placeholder="Type here" /></p>;`);
  assert.match(out, /homeLabel = __ko\("Home"\)/);
  assert.match(out, /title=\{__ko\("Save"\)\}/);
  assert.match(out, /on \? __ko\("Save"\) : 'Other'/);
  assert.match(out, /<b>\{__ko\("Log out"\)\}<\/b>/);
  assert.match(out, /placeholder=\{__ko\("Type here"\)\}/);
});

test('spaces and line breaks in our words stay as written, in both languages', () => {
  const was = { Was: '예전 이름', 'your pick': '내 선택', '{0} votes': '{0}표', 'One Two': '하나 둘' };
  const wrapped = (code: string) => wrapStrings(code, 'a.tsx', was)!.code;
  assert.match(wrapped("const A = <p>{short ? 'Was ' : 'x'}{name}</p>;"), /__ko\("Was "\)/);
  assert.match(wrapped('const A = <p>{mine ? ` ${n} votes` : " your pick"}</p>;'), /__koFill\(" \{0\} votes", \(n\)\).*__ko\(" your pick"\)/);
  assert.match(wrapped('const A = <p><Icon icon="a" /> Was</p>;'), /\{__ko\(" Was"\)\}/);
  assert.match(wrapped("const A = <p>{'One\\nTwo'}</p>;"), /__ko\("One\\nTwo"\)/);
  // no Korean loaded here, so this is what English readers get
  assert.equal(ko(' your pick'), ' your pick');
  assert.equal(koFill(' {0} votes', 3), ' 3 votes');
});

test('values the code works with, and what members write, are left alone', () => {
  const code = `const mode = 'Save'; send({ type: 'Home' }); const B = () => <p key="Save">{post.title}{mode === 'Save' && post.body}</p>;`;
  assert.equal(wrap(code), code);
});

test('a sentence with gaps is one phrase, and words inside a gap are wrapped too', () => {
  const list = { '{0} sent you {1} coins': '{0}님이 코인 {1}개를 보냈어요', Save: '저장', 'Hi {0}!': '{0}님, 안녕하세요!' };
  const out = wrapStrings("const C = () => <p title={`Hi ${n}!`}>\n  <b>Save</b> sent you {n > 1 ? 'Save' : n}{' '}\n  coins\n</p>;", 'a.tsx', list).code;
  assert.match(out, /title=\{__koFill\("Hi \{0\}!", \(n\)\)\}/);
  const js = ts.transpileModule(out, { compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ESNext }, reportDiagnostics: true });
  assert.deepEqual(js.diagnostics, []);
  assert.match(js.outputText.replace(/\s+/g, ' '), /__koMix\("\{0\} sent you \{1\} coins", React.createElement\("b", null, __ko\("Save"\)\), \(n > 1 \? __ko\("Save"\) : n\)\)/);
});

test('an icon beside a word is not part of the phrase', () => {
  assert.match(wrap('const C = () => <p><Icon icon="x" /> Save</p>;'), /\{__ko\(" Save"\)\}/);
});

test('in English, a sentence with gaps reads exactly as written', () => {
  assert.equal(renderToStaticMarkup(createElement('p', null, koMix('{0} sent you {1} coins', createElement('b', null, 'Ann'), 5))), '<p><b>Ann</b> sent you 5 coins</p>');
  assert.equal(koFill('Hi {0}!', 'Ann'), 'Hi Ann!');
});

// Wrapping every phrase we have must still give code that parses.
test('every file in the site can be wrapped', () => {
  let count = 0;
  for (const name of readdirSync('src', { recursive: true }) as string[]) {
    if (!/\.tsx$/.test(name) || SKIP.test(`/src/${name}`)) continue;
    const code = readFileSync(`src/${name}`, 'utf8');
    const all = Object.fromEntries(findStrings(code, name).map((s: any) => [s.text, 'x']));
    const out = wrapStrings(code, name, all);
    if (!out) continue;
    const { diagnostics } = ts.transpileModule(out.code, { fileName: name, compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ESNext }, reportDiagnostics: true });
    assert.deepEqual(diagnostics?.map((d) => d.messageText), [], name);
    count++;
  }
  assert.ok(count > 500);
});

test('a label compared to its own words still matches in Korean', () => {
  const code = `const label = busy ? 'Review changes' : 'Done';\nexport const waiting = label === 'Review changes';\nexport const tab = kind === 'Review changes';`;
  const out = wrapStrings(code, '/src/a.ts', { 'Review changes': '변경 보기' })!.code;
  assert.match(out, /busy \? __ko\("Review changes"\)/);
  assert.match(out, /waiting = __koIs\(label, "Review changes"\)/);
  // whole phrases match whatever the name is; codes like 'mission' are left alone
  assert.match(out, /tab = __koIs\(kind, "Review changes"\)/);
  assert.equal(wrapStrings(`if (context !== 'mission') go();`, '/src/a.ts', { mission: '미션' }), null);
});

test('a word can have other Korean in one place', () => {
  const phrases = { Build: '작품', 'MainNavs/index.tsx|Build': '만들기' };
  const code = `export const a = <b>Build</b>;`;
  assert.match(wrapStrings(code, '/x/src/Header/MainNavs/index.tsx', phrases)!.code, /__ko\("Build", "MainNavs\/index\.tsx\|Build"\)/);
  assert.match(wrapStrings(code, '/x/src/Feed/index.tsx', phrases)!.code, /__ko\("Build"\)/);
});

test('sentences a function answers and error messages are wrapped, codes are not', () => {
  const list = { 'Please try again.': '다시 시도해 주세요.', Blocked: '차단됨', 'Blocked members': '차단한 회원', paused: '멈춤' };
  const out = wrapStrings("function why(a) { if (a) return 'Please try again.'; return 'paused'; }\nsetError('Please try again.'); setMode('Please try again.'); const A = () => <Item itemName=\"Blocked members\" />;", 'a.tsx', list).code;
  assert.match(out, /if \(a\) return __ko\("Please try again\."\); return 'paused'/);
  assert.match(out, /setError\(__ko\("Please try again\."\)\); setMode\('Please/);
  assert.match(out, /itemName=\{__ko\("Blocked members"\)\}/);
});

test('dates people read follow the language, dates the code compares do not', () => {
  const out = wrapStrings("a.toLocaleDateString('en-US', { month: 'long' }); b.toLocaleDateString('en-US', { month: '2-digit' });", 'a.ts', {}).code;
  assert.match(out, /a\.toLocaleDateString\(__koLocale\('en-US'\)/);
  assert.match(out, /b\.toLocaleDateString\('en-US'/);
});

test('words shown in Korean still match where the code compares them', () => {
  const out = wrapStrings("setNotice((old) => (old === 'Changes saved.' ? '' : old)); if (key === 'Escape') stop();", 'a.tsx', { 'Changes saved.': '저장했어요' }).code;
  assert.match(out, /__koIs\(old, "Changes saved\."\)/);
  assert.match(out, /key === 'Escape'/);
});

test('people are 님, our bots are not', () => {
  assert.equal(forBots('{0}님에게 묻기', ['Ciel']), '{0}에게 묻기');
  assert.equal(forBots('{0}님에게 묻기', ['snowball3']), '{0}님에게 묻기');
  assert.equal(forBots('{0}님이 {1}님을', ['Zero', 'Ciel']), '{0}가 {1}을');
  assert.equal(forBots('{0}님이', [createElement('b', { user: { username: 'Lumine' } } as any)]), '{0}가');
  assert.equal(nim('Ann', '이') + nim('Ciel', '이') + nim('Zero', '이') + nim('Zero'), '님이이가');
});

test('words in a variable that is only ever shown are wrapped, others are not', () => {
  assert.match(wrap("const A = () => { const s = on ? 'Save' : 'Home'; return <p>{s}</p>; }"), /__ko\("Save"\) : __ko\("Home"\)/);
  const sent = "const A = () => { const s = on ? 'Save' : 'Home'; send(s); return <p>{s}</p>; }";
  assert.equal(wrap(sent), sent);
});

test('a word chosen inside a sentence has that sentence’s Korean', () => {
  const phrases = {
    '{0} Users...': '사용자 {0}...',
    '{0} Users...|Loading': '불러오는 중',
    'Seen{0}': '봤어요{0}',
    'Seen{0}|by {0}': '({0}님)'
  };
  const code =
    'export const A = () => <Loading text={`${busy ? "Searching" : "Loading"} Users...`} title={`Seen${who ? ` by ${who}` : ""}`} />;';
  const out = wrapStrings(code, '/src/A.tsx', phrases).code;
  assert.match(out, /__koFill\("\{0\} Users\.\.\.", \(busy \? "Searching" : "Loading"\)\)/);
  assert.match(out, /__koFillIn\("Seen\{0\}\|by \{0\}", " by \{0\}", \(who\)\)/);
  const found = findStrings(code, '/src/A.tsx').filter((s: any) => s.within);
  assert.deepEqual(
    found.map((s: any) => `${s.within}|${s.text}`),
    ['{0} Users...|Searching', '{0} Users...|Loading', 'Seen{0}|by {0}']
  );
});
