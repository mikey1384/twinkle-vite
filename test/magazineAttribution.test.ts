import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { launchDetails, type Issue } from '../src/containers/Magazine/issue';
import { validateEvent } from '../src/helpers/analyticsEvents';

test('both editions classify every current website launch without card IDs, paths or contact details', () => {
  for (const edition of ['en', 'ko']) {
    const subdir = edition === 'ko' ? 'ko/' : '';
    const issue: Issue = JSON.parse(
      readFileSync('public/magazine-assets/1/' + subdir + 'manifest.json', 'utf8')
    );
    const launches = new Set<string>();
    for (const { links } of issue.pages) {
      for (const { href } of links) {
        const detail = launchDetails(href);
        if (href.startsWith('/magazine') || !href.startsWith('/')) {
          assert.equal(detail, null);
          continue;
        }
        assert.ok(detail, href);
        launches.add(detail.destination);
        assert.deepEqual(
          validateEvent('magazine_launch', { ...detail, edition, href }),
          { ...detail, edition }
        );
      }
    }
    assert.ok(launches.has('build'));
    assert.ok(launches.has('app'));
    assert.deepEqual(launchDetails('/app/2813'), {
      destination: 'app',
      app_id: 2813
    });
    assert.deepEqual(launchDetails('/ai-cards/?cardId=10'), {
      destination: 'ai_cards'
    });
    for (const event of [
      'magazine_read', 'magazine_page', 'magazine_interior', 'magazine_download'
    ] as const) {
      assert.deepEqual(validateEvent(event, { edition, member_id: 7 }), { edition });
    }
  }
  assert.deepEqual(
    validateEvent('magazine_launch', { edition: 'fr', destination: '/secret' }),
    {}
  );
  for (const href of ['/app/0', '/app/3oops', '/unknown', 'tel:+123'])
    assert.equal(launchDetails(href), null);
});
