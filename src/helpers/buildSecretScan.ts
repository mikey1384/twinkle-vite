// Keep byte-identical with twinkle-vite/src/helpers/buildSecretScan.ts.
// Match credential syntax, never arbitrary high-entropy IDs or prose.
const credentialPattern =
  /(?:^|[^A-Za-z0-9])(sk-[A-Za-z0-9_-]{16,}|AIza[A-Za-z0-9_-]{35}|gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[baprs]-[A-Za-z0-9-]{12,}|AKIA[A-Z0-9]{16}|eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,})|-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----[\s\S]*?(?:-----END (?:[A-Z0-9]+ )*PRIVATE KEY-----|$)|\b[Bb][Ee][Aa][Rr][Ee][Rr][ \t]+([A-Za-z0-9._~+/-]{20,})/g;
const keyAssignment =
  /(?:api[_-]?key|access[_-]?token|client[_-]?secret|secret[_-]?key|secret[_-]?access[_-]?key|jwt[_-]?secret|auth[_-]?token|twinkle[_-]?token|database[_-]?url|\bappid)["']?\s*[:=]\s*["']?(sk-[A-Za-z0-9_-]{5,}|(?:postgres|postgresql|mysql|mongodb(?:\+srv)?|redis|rediss):\/\/[^\s"']{12,}|[A-Za-z0-9._~+/-]{16,})/gi;
const placeholder =
  /^(?:sk-)?(?:YOUR[_-]|REPLACE[_-]|INSERT[_-]|EXAMPLE[_-]|PLACEHOLDER|[A-Z][A-Z0-9_]*_(?:API_KEY|SECRET|TOKEN)$)/i;
const literalHint =
  /sk-|AIza|gh[pousr]_|github_pat_|xox[baprs]-|AKIA|eyJ|PRIVATE KEY|bearer|api[_-]?key|access[_-]?token|client[_-]?secret|secret[_-]?key|secret[_-]?access[_-]?key|jwt[_-]?secret|auth[_-]?token|twinkle[_-]?token|database[_-]?url|\bappid/i;
const hexOrPercentEscape = /\\(?:x|u00)[0-9a-f]{2}|%[0-9a-f]{2}/i;
const escapedQuote = /\\["']/;
const adjacentStringConcat = /["']\s*\+\s*["']/;
const escapeHint = /\\(?:x|u00)[0-9a-f]{2}|%[0-9a-f]{2}|["']\s*\+\s*\\?["']/i;

function isExample(token: string) {
  if (token.startsWith('-----BEGIN ')) return false;
  if (placeholder.test(token)) return true;
  const value = token.replace(
    /^(?:sk-(?:proj-|ant-)?|AIza|gh[pousr]_|github_pat_|xox[baprs]-|AKIA)/,
    ''
  );
  return (
    (value.length >= 5 && new Set(value).size <= 2) ||
    (/^[0-9]{10,}$/.test(value) &&
      '1234567890'.repeat(Math.ceil(value.length / 10)).startsWith(value)) ||
    /^test-placeholder(?:[-_a-z0-9.]*)$/.test(value) ||
    // Lowercase, word-sized CSS segments only. Never exempt provider prefixes.
    /^sk-(?!(?:proj|ant)-)[a-z]{2,14}(?:-[a-z]{2,14}){2,}$/.test(token)
  );
}

// Each normalization pass only shortens text. Map matched boundaries back
// through the edits in reverse order so we never rewrite unrelated escapes.
interface Span {
  start: number;
  end: number;
}
function normalize(text: string, restore?: Array<(spans: Span[]) => void>) {
  function replace(
    present: RegExp,
    pattern: RegExp,
    decode: (match: string) => string
  ) {
    if (!present.test(text)) return;
    const edits: Array<{ at: number; removed: number }> = [];
    let removed = 0;
    text = text.replace(pattern, (match, index: number) => {
      const result = decode(match);
      if (restore) {
        removed += match.length - result.length;
        edits.push({ at: index + match.length - removed, removed });
      }
      return result;
    });
    if (edits.length) {
      restore?.unshift((spans) => {
        let i = 0;
        function original(position: number) {
          while (i < edits.length && edits[i].at <= position) i++;
          return position + (i ? edits[i - 1].removed : 0);
        }
        for (const span of spans) {
          span.start = original(span.start);
          span.end = original(span.end);
        }
      });
    }
  }
  replace(hexOrPercentEscape, /\\(?:x|u00)[0-9a-f]{2}|%[0-9a-f]{2}/gi, (m) =>
    String.fromCharCode(parseInt(m.slice(-2), 16))
  );
  replace(escapedQuote, /\\["']/g, (m) => m[1]);
  replace(adjacentStringConcat, /["']\s*\+\s*["']/g, () => '');
  return text;
}

function secretSpans(text: string) {
  if (!text) return [];
  const hasLiteral = literalHint.test(text);
  const hasEscape = escapeHint.test(text);
  if (!hasLiteral && !hasEscape) return [];
  const normalized =
    hasEscape || escapedQuote.test(text) ? normalize(text) : text;
  if (normalized !== text && !literalHint.test(normalized)) return [];
  if (!hasLiteral && normalized === text) return [];
  const spans: Array<{ start: number; end: number }> = [];
  for (const pattern of [credentialPattern, keyAssignment]) {
    for (const match of normalized.matchAll(pattern)) {
      const token = match[1] || match[2] || match[0];
      if (
        isExample(token) ||
        (pattern === keyAssignment &&
          !/^sk-/i.test(token) &&
          !/:\/\//.test(token) &&
          !(/\d/.test(token) && /[a-z]/i.test(token)))
      )
        continue;
      const end = match.index! + match[0].length;
      spans.push({ start: end - token.length, end });
    }
  }
  // An assignment and a provider prefix can match the same literal.
  const merged: Span[] = [];
  for (const span of spans.sort((a, b) => a.start - b.start)) {
    const last = merged[merged.length - 1];
    if (last && span.start < last.end) last.end = Math.max(last.end, span.end);
    else merged.push(span);
  }
  if (merged.length && normalized !== text) {
    const restore: Array<(spans: Span[]) => void> = [];
    normalize(text, restore);
    for (const undo of restore) undo(merged);
  }
  return merged;
}

// Allow local edits around old keys, including removing them one by one.
// A new or duplicated literal is still refused. Saves always scan everything.
export function introducesBuildSecret(before: string, after: string) {
  const next = secretSpans(after);
  if (!next.length) return false;
  const previous = secretSpans(before).map(({ start, end }) =>
    before.slice(start, end)
  );
  for (const { start, end } of next) {
    const token = after.slice(start, end);
    const index = previous.findIndex((old) => old.includes(token));
    if (index < 0) return true;
    previous.splice(index, 1);
  }
  return false;
}

export function redactBuildSecrets(text: string, replacement: string) {
  let result = '';
  let cursor = 0;
  for (const { start, end } of secretSpans(text)) {
    result += text.slice(cursor, start) + replacement;
    cursor = end;
  }
  return cursor ? result + text.slice(cursor) : text;
}

export function scanBuildSecret(text: string, file?: string) {
  const hit = { detected: true, code: 'build_secret_detected' } as const;
  if (file && scanBuildSecret(file)) return hit;
  const [first] = secretSpans(text);
  if (!first) return null;
  const line = text.slice(0, first.start).split(/\r\n?|\n/).length;
  return { ...hit, ...(file ? { file } : {}), line };
}

export function assertNoBuildSecret(text: string, file?: string) {
  const hit = scanBuildSecret(text, file);
  if (hit) {
    throw Object.assign(
      new Error(
        'file' in hit && hit.file
          ? 'Remove the private key in ' +
              hit.file +
              ' on line ' +
              hit.line +
              ' before saving. Keep it in Settings → App Secrets.'
          : 'That looks like a private key. Remove it and use Settings → App Secrets.'
      ),
      hit,
      { status: 400 }
    );
  }
}
