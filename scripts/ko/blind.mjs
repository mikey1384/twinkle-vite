// Strings that look like words on screen but that strings.mjs does not reach:
// node scripts/ko/blind.mjs
import { readFileSync, globSync } from 'node:fs';
import ts from 'typescript';
import { findStrings } from './strings.mjs';
import { SKIP } from './plugin.mjs';
const K = ts.SyntaxKind;
for (const file of globSync('src/**/*.{ts,tsx}')) {
  if (SKIP.test('/' + file) || /\/(constants|test|types)\/|generated/.test(file)) continue;
  const code = readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found = findStrings(code, file);
  const visit = (n) => {
    if (ts.isImportDeclaration(n) || ts.isTypeNode(n) || ts.isTaggedTemplateExpression(n)) return;
    if (ts.isCallExpression(n) && /console|Error$|logFor|report|track|emit|css$|querySelector|cx$|includes|startsWith|endsWith/.test(n.expression.getText(sf))) return;
    if (ts.isNewExpression(n) && /Error/.test(n.expression.getText(sf))) return;
    if (ts.isBinaryExpression(n) && [K.EqualsEqualsEqualsToken, K.ExclamationEqualsEqualsToken].includes(n.operatorToken.kind)) return;
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateExpression(n)) {
      const text = (n.text ?? n.getText(sf).slice(1, -1)).replace(/\s+/g, ' ').trim();
      const s = n.getStart(sf);
      if (/^[A-Z“✓+]/.test(text) && /[a-z]{2}/.test(text) && !/^[A-Z][\w]*-|[a-z][A-Z]|[;{]\s*[a-z-]+:|^Mozilla|^Arrow|^Page|^(Escape|Enter|Tab|Shift|Home|End)$/.test(text) && !found.some((f) => f.start <= s && f.end >= n.end)) {
        const p = n.parent;
        console.log(`${ts.SyntaxKind[p.kind]}\t${(p.name || p.left || p.expression)?.getText?.(sf).slice(0, 40) ?? ''}\t${text}\t${file.replace('src/', '')}:${sf.getLineAndCharacterOfPosition(s).line + 1}`);
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
}
