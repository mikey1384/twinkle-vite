import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import BuildRuntimeKeepAliveRoute from '../src/containers/App/BuildRuntimeKeepAliveRoute';

const testLoadingFallback = React.createElement(
  'div',
  { 'data-build-runtime-loading': 'true' },
  React.createElement('svg', { 'aria-hidden': 'true' })
);

function renderRoute(initialEntry: string, keepAliveHostActive: boolean) {
  return renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: [initialEntry] },
      React.createElement(
        Routes,
        null,
        React.createElement(Route, {
          path: '/app/:buildId/*',
          element: React.createElement(BuildRuntimeKeepAliveRoute, {
            keepAliveHostActive,
            loadingFallback: testLoadingFallback
          })
        })
      )
    )
  );
}

test('BuildRuntimeKeepAliveRoute renders nothing (no hidden Spinner) when keep-alive host owns /app/:buildId', () => {
  const html = renderRoute('/app/363', true);
  assert.equal(html, '');
  assert.doesNotMatch(html, /data-build-runtime-loading/);
  assert.doesNotMatch(html, /<svg\b/);

  const deepLinkHtml = renderRoute('/app/884/432-some-slug', true);
  assert.equal(deepLinkHtml, '');
});

test('BuildRuntimeKeepAliveRoute still renders loadingFallback when keep-alive host is inactive', () => {
  const html = renderRoute('/app/363', false);
  assert.match(html, /data-build-runtime-loading="true"/);
  assert.match(html, /<svg\b/);
});

test('BuildRuntimeKeepAliveRoute preserves app-address and newspaper redirects before loading fallback', () => {
  // With keepAliveHostActive=false, a non-redirecting route renders
  // loadingFallback; redirect routes short-circuit to <Navigate /> instead.
  assert.equal(renderRoute('/app/363?domainOrder=42', false), '');
  assert.equal(renderRoute('/app/1929?edition=5', false), '');
});

test('App/index.tsx passes keep-alive host ownership to BuildRuntimeKeepAliveRoute and keeps Suspense fallback', () => {
  const appSource = readFileSync(
    new URL('../src/containers/App/index.tsx', import.meta.url),
    'utf8'
  );
  assert.match(
    appSource,
    /const buildRuntimeKeepAliveHostActive =\s*!sessionAccessBlocked &&\s*\(usingBuildAppRuntime \|\| runtimeKeepAliveHostEnabled\);/
  );
  assert.match(
    appSource,
    /<BuildRuntimeKeepAliveRoute\s+keepAliveHostActive=\{\s*buildRuntimeKeepAliveHostActive && usingBuildAppRuntime\s*\}\s+loadingFallback=\{<BuildRuntimeLoading \/>\}\s*\/>/
  );
  assert.match(
    appSource,
    /\{buildRuntimeKeepAliveHostActive \? \(\s*<Suspense\s+fallback=\{usingBuildAppRuntime \? <BuildRuntimeLoading \/> : null\}\s*>\s*<BuildRuntimeKeepAliveHost \/>\s*<\/Suspense>\s*\) : null\}/
  );
});
