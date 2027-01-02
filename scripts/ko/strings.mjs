// Finds the words of the interface in our own source: text between tags, a few
// attributes, and label constants. Never anything a member wrote, because that
// is not in the source. Used by the build (plugin.mjs) and by list.mjs.
//
// A sentence with something in the middle ("{0} sent you {1} coins") is one
// phrase with numbered gaps, because Korean puts the pieces in another order.
import ts from 'typescript';

const ATTRIBUTES = new Set(['label', 'placeholder', 'title', 'aria-label', 'text', 'alt', 'hint', 'description', 'heading', 'subtitle', 'buttonLabel', 'confirmLabel', 'emptyMessage', 'message', 'caption', 'tooltip', 'confirmText', 'descriptionText']);
// our own components' words: <ItemPanel itemName="Blocked members" />
const MORE = new Set(['ariaLabel', 'itemName', 'itemDescription', 'note', 'detail', 'button', 'emptyNote', 'empty', 'sub', 'summary', 'line', 'body', 'content', 'badge', 'displayedName', 'aria-valuetext', 'sublabel']);
// what a function answers, or setError('…'): only whole phrases, as the rest may be codes
const SETS = /^set\w*(?:Error|ErrorText|ErrorMsg|Message|Notice|Status|Note|Hint|Problem|Failed|Title|Content|TextSafely|Text|Busy)$/;
const isPhrase = (text) => text === 'just now' || /^[A-Z“"‘'({✓+]/.test(text) && /[a-z]/.test(text) && /\S\s+\S/.test(text) && !/^(?:https?:|rgba?\(|[MmLl]\d)|[;{]\s*[a-z-]+:|var\(--|\bsans-serif|^(?:\{\d+\}[\s:/|,._-]*)+$/.test(text);
const CONSTANT = /(?:label|text|placeholder|title|message|hint|heading|description|subtitle|verb|blurb|copy)$/i;
// not file or user names: LABELS, APPROVAL_TITLES, ITEM_NAMES
const LISTS = /(?:label|title|item_?name|message|hint|text|heading|description|cop(?:y|ies))(?:s|es)?$/i;
const NOT_WORDS = /^(?:img|icon|image|css|aria(?!-?label))|context$|(?:class|style|color|key|id|url|type)(?:name)?$/i;
// these stand beside words, never inside a sentence
const BESIDE = new Set(['Icon', 'br', 'hr', 'img', 'svg', 'Loading', 'input']);
// what these files answer is saved or sent (to Lumine, Zero, a title), or is English to learn
const SENT = /(?:appHelperInvitation|websiteAgentPage|bookEmbedHelpers|deriveBuildTitle|useRuntimeFollowUp|promptBindings|Editor\/helpers\/(?:roadmap|chatMessages)|WelcomeTour\/rules|liveDiff|agentManualSdk\.generated)\.ts$|\/MarbleRun\/level\//;
const isLabel = (name) => CONSTANT.test(name) && !NOT_WORDS.test(name);
const WORDS = /[A-Za-z]{2}/;
const K = ts.SyntaxKind;

// { title: 'Untitled' } handed to a function may be saved or sent: leave it
const isSent = (node) => ts.isPropertyAssignment(node) && ts.isObjectLiteralExpression(node.parent) && ts.isCallExpression(node.parent.parent);

const clean = (text) => text.replace(/\s+/g, ' ').trim();
// what React shows for JSX text: lines trimmed and joined by one space
function jsxWords(raw) {
  const lines = raw.split(/\r\n|\n|\r/);
  return lines.map((line, i) => {
    let out = line.replace(/\t/g, ' ');
    if (i) out = out.replace(/^ +/, '');
    if (i < lines.length - 1) out = out.replace(/ +$/, '');
    return out;
  }).filter(Boolean).join(' ')
    .replace(/&nbsp;/g, '\u00a0').replace(/&apos;|&#39;|&rsquo;/g, "'").replace(/&quot;|&ldquo;|&rdquo;/g, '"')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&middot;/g, '·').replace(/&amp;/g, '&');
}

/**
 * text is the phrase to look up, raw the words exactly as written (edge spaces,
 * line breaks), which is what English must keep showing.
 * kinds: text | attribute | value (plain words), fill (template literal), same (a label compared to words), mix (JSX with gaps)
 * @returns {{start:number,end:number,text:string,kind:string,gaps?:{start:number,end:number,kind:string,code:string}[],drop?:{start:number,end:number}[]}[]}
 */
export function findStrings(code, fileName) {
  const file = ts.createSourceFile(fileName, code, ts.ScriptTarget.Latest, true, fileName.endsWith('.ts') ? ts.ScriptKind.TS : ts.ScriptKind.TSX);
  const found = [];
  const seen = new Set();
  const push = (item) => {
    if (seen.has(item.start)) return;
    seen.add(item.start);
    found.push(item);
  };
  const shown = (node, kind, ok = () => true) => {
    if (ts.isParenthesizedExpression(node)) return shown(node.expression, kind, ok);
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      const text = clean(node.text);
      if (WORDS.test(text) && ok(text)) push({ start: node.getStart(file), end: node.end, text, raw: node.text, kind });
    } else if (ts.isTemplateExpression(node)) {
      const raw = node.head.text + node.templateSpans.map((span, i) => `{${i}}${span.literal.text}`).join('');
      const text = clean(raw);
      if (!WORDS.test(text.replace(/\{\d+\}/g, '')) || /^(?:https?:|\/|#)|\{\d+\}(?:px|rem|%)/.test(text) || !ok(text)) return;
      push({
        start: node.getStart(file), end: node.end, text, raw, kind: 'fill',
        gaps: node.templateSpans.map(({ expression: e }) => ({ start: e.getStart(file), end: e.end, kind: 'value', code: e.getText(file) }))
      });
      for (const { expression } of node.templateSpans) chosen(expression, text);
    } else if (ts.isConditionalExpression(node)) {
      shown(node.whenTrue, kind, ok); shown(node.whenFalse, kind, ok);
    } else if (ts.isBinaryExpression(node) && [K.AmpersandAmpersandToken, K.BarBarToken, K.QuestionQuestionToken].includes(node.operatorToken.kind)) {
      if (node.operatorToken.kind !== K.AmpersandAmpersandToken) shown(node.left, kind, ok);
      shown(node.right, kind, ok);
    }
  };
  // words chosen inside a sentence: `${searching ? 'Searching' : 'Loading'} Users...`.
  // Their Korean belongs to that sentence ("{0} Users...|Loading"), since the
  // same word may need another form elsewhere.
  const chosen = (node, within) => {
    if (ts.isParenthesizedExpression(node)) return chosen(node.expression, within);
    if (ts.isConditionalExpression(node)) { chosen(node.whenTrue, within); chosen(node.whenFalse, within); return; }
    if (ts.isBinaryExpression(node) && [K.AmpersandAmpersandToken, K.BarBarToken, K.QuestionQuestionToken].includes(node.operatorToken.kind)) {
      if (node.operatorToken.kind !== K.AmpersandAmpersandToken) chosen(node.left, within);
      return chosen(node.right, within);
    }
    const plain = ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node);
    if (!plain && !ts.isTemplateExpression(node)) return;
    const raw = plain ? node.text : node.head.text + node.templateSpans.map((span, i) => `{${i}}${span.literal.text}`).join('');
    const text = clean(raw);
    if (!WORDS.test(text.replace(/\{\d+\}/g, ''))) return;
    push({
      start: node.getStart(file), end: node.end, text, raw, kind: plain ? 'value' : 'fill', within,
      ...(plain ? {} : { gaps: node.templateSpans.map(({ expression: e }) => ({ start: e.getStart(file), end: e.end, kind: 'value', code: e.getText(file) })) })
    });
    if (!plain) for (const { expression } of node.templateSpans) chosen(expression, `${within}|${text}`);
  };
  const tagOf = (node) => (ts.isJsxSelfClosingElement(node) ? node.tagName : ts.isJsxElement(node) ? node.openingElement.tagName : null)?.getText(file);
  const run = (children) => {
    const words = children.filter((c) => ts.isJsxText(c) && WORDS.test(c.text));
    if (!words.length) return;
    const real = children.filter((c) => !ts.isJsxText(c) && !(ts.isJsxExpression(c) && !c.expression));
    if (!real.length || real.some((c) => ts.isJsxExpression(c) && c.dotDotDotToken)) {
      for (const c of words) push({ start: c.pos, end: c.end, text: clean(jsxWords(c.text)), raw: jsxWords(c.text), kind: 'text' });
      return;
    }
    let text = '';
    const gaps = [];
    const drop = [];
    for (const c of children) {
      if (ts.isJsxText(c)) { text += jsxWords(c.text); drop.push({ start: c.pos, end: c.end }); continue; }
      if (ts.isJsxExpression(c)) {
        if (!c.expression) { drop.push({ start: c.getStart(file), end: c.end }); continue; }
        if (ts.isStringLiteral(c.expression) && !WORDS.test(c.expression.text)) { text += c.expression.text; drop.push({ start: c.getStart(file), end: c.end }); continue; }
      }
      text += `{${gaps.length}}`;
      gaps.push({ start: c.getStart(file), end: c.end, kind: ts.isJsxExpression(c) ? 'braces' : 'element', code: c.getText(file) });
    }
    const edge = (c, side) => (side ? c.end : ts.isJsxText(c) ? c.pos : c.getStart(file));
    push({ start: edge(children[0], 0), end: edge(children.at(-1), 1), text, kind: 'mix', gaps, drop });
  };
  const SPOKEN = /\b(?:month|weekday): '(?:long|short)'|\b(?:dateStyle|timeStyle):|\bhour: '/;
  // const status = saved ? 'Saved' : 'Saving': words for sure when every use of
  // it in this file is on screen
  const uses = new Map();
  const collect = (node) => {
    if (ts.isIdentifier(node)) {
      const p = node.parent;
      if (!((ts.isVariableDeclaration(p) && p.name === node) || (ts.isPropertyAccessExpression(p) && p.name === node) || (ts.isPropertyAssignment(p) && p.name === node) || ts.isJsxAttribute(p))) {
        const at = ts.isJsxExpression(p) && (ts.isJsxAttribute(p.parent) ? ATTRIBUTES.has(p.parent.name.getText(file)) : true);
        uses.set(node.text, (uses.get(node.text) ?? true) && at);
      }
    }
    ts.forEachChild(node, collect);
  };
  collect(file);
  const visit = (node) => {
    // dates people read: ('en-US', { month: 'long' })
    if ((ts.isCallExpression(node) || ts.isNewExpression(node)) && /(?:toLocale(?:Date|Time)?String|DateTimeFormat)$/.test(node.expression.getText(file))) {
      const [locale, options] = node.arguments || [];
      if (locale && ts.isStringLiteral(locale) && locale.text === 'en-US' && options && SPOKEN.test(options.getText(file))) push({ start: locale.getStart(file), end: locale.end, text: 'en-US', kind: 'locale' });
    }
    if (ts.isJsxElement(node) || ts.isJsxFragment(node)) {
      const tag = ts.isJsxElement(node) ? tagOf(node) : '';
      if (tag !== 'style' && tag !== 'script' && tag !== 'code') {
        let part = [];
        for (const child of node.children) {
          if (BESIDE.has(tagOf(child))) { run(part); part = []; } else part.push(child);
        }
        run(part);
      }
    } else if (ts.isJsxAttribute(node) && (ATTRIBUTES.has(node.name.getText(file)) || MORE.has(node.name.getText(file)) || isLabel(node.name.getText(file))) && node.initializer) {
      if (ts.isStringLiteral(node.initializer)) {
        const text = clean(node.initializer.text);
        if (WORDS.test(text)) push({ start: node.initializer.getStart(file), end: node.initializer.end, text, raw: node.initializer.text, kind: 'attribute' });
      } else if (node.initializer.expression) shown(node.initializer.expression, 'value');
    } else if (ts.isJsxExpression(node) && node.expression && (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))) {
      shown(node.expression, 'value');
    } else if ((ts.isVariableDeclaration(node) || ts.isPropertyAssignment(node)) && ts.isIdentifier(node.name) && isLabel(node.name.text) && node.initializer && !isSent(node)) {
      shown(node.initializer, 'value');
    } else if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && LISTS.test(node.name.text) && node.initializer) {
      // { links: 'Link', videos: 'Video' }, ['Level 1', 'Level 2']
      const list = ts.isAsExpression(node.initializer) ? node.initializer.expression : node.initializer;
      const words = ts.isObjectLiteralExpression(list) ? list.properties.map((p) => p.initializer) : ts.isArrayLiteralExpression(list) ? list.elements : [];
      for (const word of words) if (word) shown(word, 'value', (text) => /^[A-Z]/.test(text));
    } else if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer && uses.get(node.name.text) && !NOT_WORDS.test(node.name.text)) {
      shown(node.initializer, 'value');
    } else if (ts.isBinaryExpression(node) && node.operatorToken.kind === K.EqualsToken && ts.isIdentifier(node.left) && isLabel(node.left.text)) {
      // let label = …; if (today) label = 'Today'
      shown(node.right, 'value');
    } else if (ts.isReturnStatement(node) && node.expression && !SENT.test(fileName)) {
      // getActionLabel() may answer one word
      let maker = node.parent;
      while (maker && !ts.isFunctionLike(maker)) maker = maker.parent;
      const name = (maker?.name || maker?.parent?.name)?.getText?.(file) || '';
      shown(node.expression, 'value', isLabel(name) ? (text) => isPhrase(text) || /^[A-Z][a-z]+$/.test(text) : isPhrase);
    } else if (ts.isArrowFunction(node) && !ts.isBlock(node.body) && fileName.endsWith('.tsx')) {
      shown(node.body, 'value', isPhrase);
    } else if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && SETS.test(node.expression.text)) {
      for (const word of node.arguments) shown(word, 'value', isPhrase);
    } else if (ts.isBinaryExpression(node) && [K.EqualsEqualsEqualsToken, K.ExclamationEqualsEqualsToken].includes(node.operatorToken.kind)) {
      // label === 'Review changes': the label may be in Korean by then
      for (const [name, words] of [[node.left, node.right], [node.right, node.left]]) {
        const last = ts.isPropertyAccessExpression(name) ? name.name : name;
        if (ts.isStringLiteral(words) && !ts.isTypeOfExpression(name) && ((ts.isIdentifier(last) && isLabel(last.text)) || isPhrase(words.text) || words.text === 'You')) {
          push({ start: node.getStart(file), end: node.end, text: words.text, kind: 'same', name: name.getText(file), not: node.operatorToken.kind === K.ExclamationEqualsEqualsToken });
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found.sort((a, b) => a.start - b.start);
}
