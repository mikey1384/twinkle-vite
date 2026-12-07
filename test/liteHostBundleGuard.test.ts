import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LITE_HOST_SHIMS,
  matchForbiddenLiteHostModule
} from '../vite.lite-host.config';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

function resolveLocalImport(fromFile: string, specifier: string): string | null {
  const cleanSpec = specifier.split('?')[0].split('#')[0];
  let base: string;
  if (cleanSpec.startsWith('~/')) {
    base = path.join(repoRoot, 'src', cleanSpec.slice(2));
  } else if (cleanSpec.startsWith('.')) {
    base = path.resolve(path.dirname(fromFile), cleanSpec);
  } else {
    return null;
  }
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    `${base}.js`,
    `${base}.jsx`,
    path.join(base, 'index.ts'),
    path.join(base, 'index.tsx'),
    path.join(base, 'index.js'),
    path.join(base, 'index.jsx')
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
}

function stripTypeOnlyImports(source: string): string {
  // Remove only real `import type ... from` / `export type ... from` statements
  // without ever crossing semicolons into subsequent value imports/exports.
  return source
    .replace(
      /^\s*(?:import|export)\s+type\s+(?:\{[^};]*\}|\*\s+as\s+\w+|\w+)\s+from\s+['"][^'"]+['"];?/gm,
      ''
    )
    .replace(/^\s*import\s+type\s+['"][^'"]+['"];?/gm, '');
}

test('LiteHost import graph (with LITE_HOST_SHIMS) never reaches heic2any, pdfjs-dist, gifshot, or full-website modals/RichText', () => {
  const shimMap = new Map(
    Object.entries(LITE_HOST_SHIMS).map(([from, to]) => [
      path.resolve(repoRoot, from),
      path.resolve(repoRoot, to)
    ])
  );
  assert.ok(
    LITE_HOST_SHIMS['src/components/AiEnergyCard.tsx'],
    'LITE_HOST_SHIMS must shim AiEnergyCard so LiteHost never pulls in AiEnergyDashboardModal/heic2any'
  );

  const entry = path.resolve(repoRoot, 'src/liteHost/react/main.tsx');
  const parent = new Map<string, string | null>([[entry, null]]);
  const queue: string[] = [entry];
  const violations: string[] = [];

  const importPattern =
    /(?:^|\n)\s*(?:import|export)\s+(?:[^;\n]*?\s+from\s+|\{[^};]*\}\s+from\s+)?['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|require\s*\(\s*['"]([^'"]+)['"]\s*\)|new\s+URL\s*\(\s*['"]([^'"]+)['"]\s*,\s*import\.meta\.url\s*\)/g;

  while (queue.length > 0) {
    const current = queue.shift()!;
    const relCurrent = path.relative(repoRoot, current).replace(/\\/g, '/');
    const source = stripTypeOnlyImports(fs.readFileSync(current, 'utf8'));
    let match: RegExpExecArray | null;
    importPattern.lastIndex = 0;

    while ((match = importPattern.exec(source))) {
      const specifier = match[1] || match[2] || match[3] || match[4];
      if (!specifier) continue;

      const directHit = matchForbiddenLiteHostModule(specifier);
      if (directHit) {
        const chain: string[] = [relCurrent];
        let cursor = parent.get(current) ?? null;
        while (cursor) {
          chain.push(path.relative(repoRoot, cursor).replace(/\\/g, '/'));
          cursor = parent.get(cursor) ?? null;
        }
        violations.push(`${directHit} via ${chain.reverse().join(' -> ')}`);
        continue;
      }

      let next = resolveLocalImport(current, specifier);
      if (!next) continue;
      if (!relCurrent.startsWith('src/liteHost/react/shims/')) {
        next = shimMap.get(next) || next;
      }

      const relNext = path.relative(repoRoot, next).replace(/\\/g, '/');
      const resolvedHit = matchForbiddenLiteHostModule(relNext);
      if (resolvedHit) {
        const chain: string[] = [relNext, relCurrent];
        let cursor = parent.get(current) ?? null;
        while (cursor) {
          chain.push(path.relative(repoRoot, cursor).replace(/\\/g, '/'));
          cursor = parent.get(cursor) ?? null;
        }
        violations.push(`${resolvedHit} via ${chain.reverse().join(' -> ')}`);
        continue;
      }

      if (!parent.has(next)) {
        parent.set(next, current);
        queue.push(next);
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `LiteHost must not pull forbidden website/eval modules:\n${violations.join('\n')}`
  );
});

test('matchForbiddenLiteHostModule catches bare packages, node_modules paths, and website-only src prefixes', () => {
  assert.ok(matchForbiddenLiteHostModule('heic2any'));
  assert.ok(matchForbiddenLiteHostModule('/repo/node_modules/heic2any/dist/heic2any.js'));
  assert.ok(matchForbiddenLiteHostModule('pdfjs-dist/legacy/build/pdf.mjs'));
  assert.ok(matchForbiddenLiteHostModule('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'));
  assert.ok(matchForbiddenLiteHostModule('gifshot'));
  assert.ok(matchForbiddenLiteHostModule('/repo/src/components/AiEnergyDashboardModal/index.tsx'));
  assert.ok(matchForbiddenLiteHostModule('/repo/src/components/LumineRescueEntry.tsx'));
  assert.ok(matchForbiddenLiteHostModule('/repo/src/components/Texts/RichText/index.tsx'));
  assert.equal(matchForbiddenLiteHostModule('/repo/src/liteHost/react/shims/AiEnergyCard.tsx'), null);
  assert.equal(matchForbiddenLiteHostModule('react'), null);
});
