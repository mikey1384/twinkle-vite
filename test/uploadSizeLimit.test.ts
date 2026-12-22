import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

interface DefaultValuesUploadExports {
  mb: number;
  maxSizes: number[];
  returnMaxUploadSize: (fileUploadLvl: number) => number;
}

function loadDefaultValues(): DefaultValuesUploadExports {
  const entryPoint = path.join(repoRoot, 'src/constants/defaultValues.ts');
  const output = buildSync({
    bundle: true,
    define: { 'import.meta.env': JSON.stringify({}) },
    entryPoints: [entryPoint],
    format: 'cjs',
    platform: 'node',
    write: false
  }).outputFiles[0].text;
  const mod: { exports: DefaultValuesUploadExports } = {
    exports: {} as DefaultValuesUploadExports
  };
  new Function('require', 'module', 'exports', output)(
    createRequire(entryPoint),
    mod,
    mod.exports
  );
  return mod.exports;
}

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(fullPath));
    } else if (/\.(?:ts|tsx|js|jsx|mjs|cjs)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

const { mb, returnMaxUploadSize } = loadDefaultValues();

test('mb and returnMaxUploadSize use real decimal bytes matching the API', () => {
  assert.equal(mb, 1_000_000);
  assert.equal(returnMaxUploadSize(0), 500_000_000);
  assert.equal(returnMaxUploadSize(4), 900_000_000);
  assert.equal(returnMaxUploadSize(10), 3_500_000_000);
  assert.equal(returnMaxUploadSize(-1), 500_000_000);
  assert.equal(returnMaxUploadSize(99), 3_500_000_000);
  assert.equal(returnMaxUploadSize(0) / mb, 500);
  assert.equal(returnMaxUploadSize(4) / mb, 900);
  assert.equal(returnMaxUploadSize(10) / mb, 3500);
});

test('8.10 MB file is accepted at level 0 and level 4 while 901 MB is rejected at level 4', () => {
  const eightPointOneMiBInBytes = 8_493_465;
  const nineHundredOneMBInBytes = 901_000_000;

  assert.equal(eightPointOneMiBInBytes > returnMaxUploadSize(0), false);
  assert.equal(eightPointOneMiBInBytes > returnMaxUploadSize(4), false);
  assert.equal(nineHundredOneMBInBytes > returnMaxUploadSize(4), true);
  assert.equal(nineHundredOneMBInBytes > returnMaxUploadSize(5), false);
});

test('no source file divides file size by mb before comparing to maxSize', () => {
  const srcRoot = path.join(repoRoot, 'src');
  const offenders: string[] = [];
  const dividedSizePattern = /\.size\s*\/\s*mb\b/;

  for (const filePath of collectSourceFiles(srcRoot)) {
    const content = readFileSync(filePath, 'utf8');
    if (dividedSizePattern.test(content)) {
      offenders.push(path.relative(repoRoot, filePath));
    }
  }

  assert.deepEqual(
    offenders,
    [],
    `Found leftover .size / mb comparisons in: ${offenders.join(', ')}`
  );

  const startScreen = readFileSync(
    path.join(
      repoRoot,
      'src/containers/Home/TopMenu/InputPanel/InputModal/SubjectInput/AttachContentModal/StartScreen.tsx'
    ),
    'utf8'
  );
  assert.match(startScreen, /if \(fileObj\.size > maxSize\)/);

  const assistantDock = readFileSync(
    path.join(repoRoot, 'src/containers/App/AssistantDock/index.tsx'),
    'utf8'
  );
  assert.match(assistantDock, /if \(file\.size > maxSize\)/);
});
