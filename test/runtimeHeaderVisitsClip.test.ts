import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const runtimeSource = readFileSync(
  new URL('../src/containers/Build/Runtime/index.tsx', import.meta.url),
  'utf8'
);

function readCssBlock(name: string) {
  const marker = `const ${name} = css\``;
  const start = runtimeSource.indexOf(marker);
  assert.notEqual(start, -1, `Expected ${name} css block in Runtime/index.tsx`);
  const bodyStart = start + marker.length;
  const bodyEnd = runtimeSource.indexOf('`;', bodyStart);
  assert.notEqual(bodyEnd, -1, `Expected closing backtick for ${name}`);
  return runtimeSource.slice(bodyStart, bodyEnd);
}

test('headerVisitsButtonClass never shrinks below its visits count + chart icon pill', () => {
  const buttonCss = readCssBlock('headerVisitsButtonClass');
  assert.match(buttonCss, /flex-shrink:\s*0;/);
  assert.match(buttonCss, /white-space:\s*nowrap;/);
  assert.doesNotMatch(buttonCss, /min-width:\s*0;/);
  assert.doesNotMatch(buttonCss, /max-width:\s*100%;/);

  const chartIconCss = readCssBlock('headerVisitsChartIconClass');
  assert.match(chartIconCss, /flex:\s*none;/);
});

test('headerVisitsClass and headerVisitsValueClass never clip or ellipsize numeric visit digits', () => {
  const visitsCss = readCssBlock('headerVisitsClass');
  assert.match(visitsCss, /flex-shrink:\s*0;/);
  assert.match(visitsCss, /white-space:\s*nowrap;/);
  assert.doesNotMatch(visitsCss, /max-width:\s*100%;/);
  assert.doesNotMatch(visitsCss, /overflow:\s*hidden;/);

  const valueCss = readCssBlock('headerVisitsValueClass');
  assert.match(valueCss, /white-space:\s*nowrap;/);
  assert.match(valueCss, /flex-shrink:\s*0;/);
  assert.doesNotMatch(valueCss, /min-width:\s*0;/);
  assert.doesNotMatch(valueCss, /overflow:\s*hidden;/);
  assert.doesNotMatch(valueCss, /text-overflow:\s*ellipsis;/);
});

test('desktop single-line header flattens headerSubRowClass so title and address absorb squeeze first', () => {
  const subRowCss = readCssBlock('headerSubRowClass');
  assert.match(
    subRowCss,
    /@media\s*\(min-width:\s*1101px\)\s*\{\s*display:\s*contents;\s*\}/
  );

  const addressCss = readCssBlock('headerAddressClass');
  assert.match(addressCss, /min-width:\s*0;/);
  assert.match(addressCss, /overflow:\s*hidden;/);

  const addressHostCss = readCssBlock('headerAddressHostClass');
  assert.match(addressHostCss, /min-width:\s*0;/);
  assert.match(addressHostCss, /overflow:\s*hidden;/);
  assert.match(addressHostCss, /text-overflow:\s*ellipsis;/);

  assert.match(
    runtimeSource,
    /<button[\s\S]*?className=\{headerVisitsButtonClass\}[\s\S]*?<ViewCount[\s\S]*?className=\{headerVisitsClass\}[\s\S]*?valueClassName=\{headerVisitsValueClass\}[\s\S]*?\/>[\s\S]*?<Icon\s+icon="chart-line"\s+className=\{headerVisitsChartIconClass\}\s*\/>[\s\S]*?<\/button>/
  );
});
