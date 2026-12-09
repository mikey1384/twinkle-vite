import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  getSpotlightExtraHighlights,
  spotlightHighlightLabel
} from '../src/containers/Home/Stories/Featured/spotlightHighlights';

const highlight = (id: number, extra: Record<string, unknown> = {}) => ({
  id,
  contentType: 'moment',
  title: `Highlight ${id}`,
  signalLabel: `${id} plays`,
  path: `/app/9?moment=${id}`,
  timeStamp: 1,
  ...extra
});

test('an app slot shows at most two clean extra highlights', () => {
  const rows = getSpotlightExtraHighlights({
    id: 1,
    contentType: 'build',
    extraHighlights: [
      highlight(1, { contentType: 'build' }), // the lead story again
      highlight(2),
      highlight(2), // duplicate
      highlight(3, { title: '   ' }), // no title
      highlight(4, { path: 'https://example.com' }), // off-site
      highlight(5, { path: '//evil.example' }),
      highlight(6),
      highlight(7)
    ] as any
  });
  assert.deepEqual(rows.map((row) => row.id), [2, 6]);
  assert.deepEqual(getSpotlightExtraHighlights({ id: 1, contentType: 'build' }), []);
  assert.equal(spotlightHighlightLabel(highlight(2) as any), '2 plays');
  assert.equal(
    spotlightHighlightLabel(highlight(2, { signalLabel: '', badgeLabel: 'Book' }) as any),
    'Book'
  );
});

test('Spotlight renders the rows as their own links that never break the rails', () => {
  const source = readFileSync(
    path.resolve(process.cwd(), 'src/containers/Home/Stories/Featured/Spotlight.tsx'),
    'utf8'
  );
  assert.match(source, /const extraHighlights = getSpotlightExtraHighlights\(activeItem\)/);
  assert.match(source, /<Link\s+key=\{`\$\{highlight\.contentType\}:\$\{highlight\.id\}`\}\s+to=\{highlight\.path\}/);
  assert.match(source, /event\.stopPropagation\(\);\s*handleOpenHighlight\(highlight\)/);
  assert.match(source, /text-overflow: ellipsis;/);
  assert.match(source, /data-has-app-highlights=\{extraHighlights\.length > 0 \|\| undefined\}/);
  // The rows sit between the story link and the meta row, outside the
  // story's own <Link>, so a tap opens the highlight and not the story.
  const storyLinkEnd = source.indexOf('</Link>', source.indexOf('className={bodyLinkClass}'));
  assert.ok(source.indexOf('className={moreFromAppClass}') > storyLinkEnd);
  assert.match(source, /export interface HomeSpotlightItem extends SpotlightAppGrouping/);
});
