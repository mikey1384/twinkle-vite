import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import InvalidPage from '../src/components/InvalidPage';

const repoRoot = resolve(import.meta.dirname, '..');

function readRepoFile(relPath: string) {
  return readFileSync(resolve(repoRoot, relPath), 'utf8');
}

test('InvalidPage renders defaults and supports legacy empty-string fallbacks', () => {
  const defaultHtml = renderToStaticMarkup(React.createElement(InvalidPage));
  assert.match(defaultHtml, /<h2[^>]*>Not Found<\/h2>/);
  assert.match(
    defaultHtml,
    /<p[^>]*>The page you requested does not exist<\/p>/
  );
  assert.match(defaultHtml, /aria-hidden="true"/);

  const emptyFallbackHtml = renderToStaticMarkup(
    React.createElement(InvalidPage, { title: '', text: '' })
  );
  assert.match(emptyFallbackHtml, /<h2[^>]*>Not Found<\/h2>/);
  assert.match(
    emptyFallbackHtml,
    /<p[^>]*>The page you requested does not exist<\/p>/
  );
});

test('InvalidPage supports compact, role, action, icon, className, and style props', () => {
  const fullHtml = renderToStaticMarkup(
    React.createElement(InvalidPage, {
      title: 'Restricted',
      text: React.createElement('strong', null, 'Members only'),
      className: 'custom-invalid-root',
      style: { paddingTop: '13rem' }
    })
  );
  const compactHtml = renderToStaticMarkup(
    React.createElement(InvalidPage, {
      compact: true,
      title: 'Chat Unavailable',
      text: 'This chat is unavailable.',
      role: 'status',
      icon: null,
      action: React.createElement('button', { type: 'button' }, 'Try again')
    })
  );

  assert.match(fullHtml, /custom-invalid-root/);
  assert.match(fullHtml, /padding-top:13rem/);
  assert.match(fullHtml, /<strong>Members only<\/strong>/);

  assert.match(compactHtml, /role="status"/);
  assert.match(compactHtml, /Chat Unavailable/);
  assert.match(compactHtml, /This chat is unavailable\./);
  assert.match(compactHtml, /<button type="button">Try again<\/button>/);
  assert.doesNotMatch(compactHtml, /aria-hidden="true"/);
  assert.notEqual(
    fullHtml.match(/class="([^"]+)"/)?.[1],
    compactHtml.match(/class="([^"]+)"/)?.[1],
    'compact and full-page modes should use distinct layout classes'
  );
});

test('InvalidPage replaces hardcoded 25rem top padding with responsive tokens and valid Color methods', () => {
  const invalidPageSrc = readRepoFile('src/components/InvalidPage.tsx');
  assert.doesNotMatch(invalidPageSrc, /25rem/);
  assert.doesNotMatch(invalidPageSrc, /var\(--tw-border/);
  assert.match(invalidPageSrc, /var\(--tw-surface/);
  assert.match(invalidPageSrc, /var\(--tw-line,/);
  assert.match(invalidPageSrc, /border-radius:\s*14px/);
  assert.match(invalidPageSrc, /button,\s*a\[role='button'\]/);
  assert.match(invalidPageSrc, /@media \(pointer: coarse\)/);
  assert.match(invalidPageSrc, /min-height:\s*44px/);

  // Verify zero unguarded :hover rules in InvalidPage.tsx
  assert.doesNotMatch(invalidPageSrc, /:hover\b/);

  // Verify every Color.<method>( call in all touched files exists in src/constants/css.ts
  const cssSrc = readRepoFile('src/constants/css.ts');
  const definedColors = new Set(
    Array.from(cssSrc.matchAll(/^\s*([a-zA-Z0-9_]+):\s*\(opacity\s*=\s*1\)/gm)).map(
      (m) => m[1]
    )
  );
  const touchedFiles = [
    'src/components/InvalidPage.tsx',
    'src/containers/Profile/Body/Highlights/index.tsx',
    'src/containers/Chat/Main.tsx',
    'src/containers/Profile/Body/Achievements/index.tsx',
    'src/containers/Profile/Body/Posts/index.tsx',
    'src/containers/Profile/Body/LikedPosts/index.tsx'
  ];
  for (const relPath of touchedFiles) {
    const src = readRepoFile(relPath);
    for (const match of src.matchAll(/\bColor\.([a-zA-Z0-9_]+)\s*\(/g)) {
      assert.ok(
        definedColors.has(match[1]),
        `${relPath} calls unknown Color.${match[1]}()`
      );
    }
  }
});

test('DRY unification across Highlights, Chat/Main, and Profile Achievements', () => {
  const highlightsSrc = readRepoFile(
    'src/containers/Profile/Body/Highlights/index.tsx'
  );
  const studioCss = readRepoFile(
    'src/containers/Profile/Body/Highlights/studio.css'
  );
  assert.doesNotMatch(highlightsSrc, /\bfunction Status\b/);
  assert.doesNotMatch(highlightsSrc, /highlight-status/);
  assert.doesNotMatch(studioCss, /\.highlight-status\b/);
  assert.match(
    highlightsSrc,
    /<LoggedOutPrompt[^>]*\stitle="Sign in to see these highlights"\s*\/>/
  );
  assert.match(
    highlightsSrc,
    /<Loading\s+text="Loading highlights\.\.\."\s*\/>/
  );
  assert.match(
    highlightsSrc,
    /<InvalidPage[\s\S]*compact[\s\S]*title="Highlights Unavailable"[\s\S]*text="These highlights aren’t available\."[\s\S]*role="status"[\s\S]*\/>/
  );

  const chatMainSrc = readRepoFile('src/containers/Chat/Main.tsx');
  assert.doesNotMatch(
    chatMainSrc,
    /<p\s+role="status">This chat is unavailable\.<\/p>/
  );
  assert.match(chatMainSrc, /background:\s*'var\(--tw-well, #f5f7fa\)'/);
  assert.match(
    chatMainSrc,
    /<InvalidPage[\s\S]*compact[\s\S]*title="Chat Unavailable"[\s\S]*text="This chat is unavailable\."[\s\S]*role="status"[\s\S]*action=\{[\s\S]*handleChannelEnter[\s\S]*Try again[\s\S]*\}[\s\S]*\/>/
  );

  const achievementsSrc = readRepoFile(
    'src/containers/Profile/Body/Achievements/index.tsx'
  );
  assert.match(
    achievementsSrc,
    /import EmptyStateMessage from '~\/components\/EmptyStateMessage';/
  );
  assert.match(
    achievementsSrc,
    /loadError && allAchievements\.length === 0 \? \([\s\S]*?padding: 0 1\.4rem;[\s\S]*?<EmptyStateMessage/
  );
  assert.match(
    achievementsSrc,
    /visibleAchievements\.length === 0 \? \([\s\S]*?padding: 0 1\.4rem;[\s\S]*?<EmptyStateMessage/
  );

  const postsSrc = readRepoFile('src/containers/Profile/Body/Posts/index.tsx');
  const likedPostsSrc = readRepoFile(
    'src/containers/Profile/Body/LikedPosts/index.tsx'
  );
  assert.match(postsSrc, /<InvalidPage compact\b[^>]*\/>/);
  assert.match(likedPostsSrc, /<InvalidPage compact\b[^>]*\/>/);
});
