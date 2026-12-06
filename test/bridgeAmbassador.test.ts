import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAmbassadorShareUrl,
  normalizeReferralCode,
  parseAmbassadorParams
} from '../src/helpers/ambassadorAttribution';
import { getShareOptions } from '../src/helpers/publicAppAddress';
import { isCustomDomainHost } from '../src/liteHost/ambassadorAttribution';

test('normalizes Friend / Creator Codes and parses ?by= / ?amb= query parameters', () => {
  assert.equal(normalizeReferralCode(' @Alice_99 '), 'Alice_99');
  assert.equal(normalizeReferralCode('a'), '');
  assert.equal(normalizeReferralCode('bad code!'), '');

  assert.deepEqual(parseAmbassadorParams('?by=Alice&amb=ba_12345678901234567890.abcdef123456'), {
    by: 'Alice',
    token: 'ba_12345678901234567890.abcdef123456'
  });
  assert.deepEqual(parseAmbassadorParams('?by=<script>&amb=invalid'), {
    by: '',
    token: ''
  });
});

test('builds clean ?by=<handle> Ambassador links and adds Ambassador row to Share menu when signed in', () => {
  assert.equal(
    buildAmbassadorShareUrl('https://alzebra.app/', 'Alice'),
    'https://alzebra.app/?by=Alice'
  );
  assert.equal(
    buildAmbassadorShareUrl('https://skydash.lumine.app/', 'Bob_1'),
    'https://skydash.lumine.app/?by=Bob_1'
  );
  assert.equal(buildAmbassadorShareUrl('javascript:alert(1)', 'Alice'), null);

  const options = getShareOptions({
    shareUrl: 'https://www.twin-kle.com/app/863',
    siteAddress: { kind: 'domain', host: 'alzebra.app', url: 'https://alzebra.app/' },
    ambassadorHandle: 'Alice'
  });
  assert.equal(options[0].key, 'site');
  assert.equal(options[1].key, 'site-ambassador');
  assert.equal(options[1].label, 'Copy Ambassador link');
  assert.equal(options[1].text, 'https://alzebra.app/?by=Alice');

  // Signed-out users (no handle) still get the standard 4-item menu
  const signedOut = getShareOptions({
    shareUrl: 'https://www.twin-kle.com/app/863',
    siteAddress: { kind: 'domain', host: 'alzebra.app', url: 'https://alzebra.app/' }
  });
  assert.equal(signedOut.some((o) => o.key === 'site-ambassador'), false);
});

test('distinguishes verified custom domains from *.lumine.app subdomains', () => {
  assert.equal(isCustomDomainHost('alzebra.app', 'lumine.app'), true);
  assert.equal(isCustomDomainHost('www.alzebra.app', 'lumine.app'), true);
  assert.equal(isCustomDomainHost('skydash.lumine.app', 'lumine.app'), false);
  assert.equal(isCustomDomainHost('lumine.app', 'lumine.app'), false);
  assert.equal(isCustomDomainHost('localhost', 'lumine.app'), false);
  assert.equal(isCustomDomainHost('demo.localhost', 'lumine.app'), false);
});
