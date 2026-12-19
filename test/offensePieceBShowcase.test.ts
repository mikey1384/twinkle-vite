import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectShowcaseLang,
  parseShowcaseEntry,
  SHOWCASE_COPY
} from '../src/containers/Showcase/copy';
import {
  isLumineBadgeBetaEnabled,
  isStudentCreatedApp,
  resolveBetaShowcaseBaseUrl
} from '../src/liteHost/ui';
import { isShowcasePagePath } from '../src/helpers/appAddressLinks';

test('Showcase query parsing supports default, stage5, and badge entry modes', () => {
  assert.equal(detectShowcaseLang('?lang=en'), 'en');
  assert.equal(detectShowcaseLang('?lang=ko'), 'ko');

  const direct = parseShowcaseEntry('');
  assert.equal(direct.mode, 'default');
  assert.equal(direct.from, '');

  const stage5 = parseShowcaseEntry(
    '?ref=stage5&utm_source=youtube&utm_medium=stage5&utm_campaign=lumine_launch'
  );
  assert.equal(stage5.mode, 'stage5');
  assert.equal(stage5.utmSource, 'youtube');
  assert.equal(stage5.utmMedium, 'referral');
  assert.equal(stage5.utmCampaign, 'lumine_launch');

  const badge = parseShowcaseEntry('?ref=badge&from=Alzebra');
  assert.equal(badge.mode, 'badge');
  assert.equal(badge.from, 'alzebra');
});

test('Showcase public copy has zero 5x battery claim and zero twin-kle.com / twinkle.network leak', () => {
  const serialized = JSON.stringify(SHOWCASE_COPY);
  assert.doesNotMatch(serialized, /5×|5배/);
  assert.doesNotMatch(serialized, /twin-kle\.com/i);
  assert.doesNotMatch(serialized, /twinkle\.network/i);
  assert.match(SHOWCASE_COPY.ko.why3Title, /부모님/);
  assert.match(SHOWCASE_COPY.en.why3Title, /parents/i);
  assert.match(SHOWCASE_COPY.ko.npName, /신문|Newspaper/);
  assert.doesNotMatch(serialized, /트윈클 아카데미/);
});

test('LiteHost beta badge gate defaults strictly off and classifies student vs flagship apps', () => {
  assert.equal(isLumineBadgeBetaEnabled(''), false);
  assert.equal(isLumineBadgeBetaEnabled('?lumineBadgeBeta=0'), false);
  assert.equal(isLumineBadgeBetaEnabled('?lumineBadgeBeta=1'), true);
  assert.equal(isLumineBadgeBetaEnabled('?foo=bar&lumineBadgeBeta=true'), true);

  assert.equal(isStudentCreatedApp({ owner: { id: 5, username: 'mikey' } }), false);
  assert.equal(isStudentCreatedApp({ owner: { id: 263, username: 'programmer' } }), false);
  assert.equal(isStudentCreatedApp({ owner: { id: 554, username: 'turtle' } }), false);
  assert.equal(isStudentCreatedApp({ owner: { id: 19135, username: 'Stage5' } }), false);
  assert.equal(isStudentCreatedApp({ owner: { id: 0, username: '' } }), false);
  assert.equal(isStudentCreatedApp({ owner: { id: 14867, username: 'student' } }), true);

  assert.equal(
    resolveBetaShowcaseBaseUrl(
      { root: 'lumine.app', siteOrigin: 'https://www.twin-kle.com' },
      false
    ),
    'https://lumine.app'
  );
  assert.equal(
    resolveBetaShowcaseBaseUrl(
      { root: 'lumine.app', siteOrigin: 'https://www.twin-kle.com', showcaseOrigin: 'https://lumine.app' },
      true
    ),
    'https://lumine.app'
  );
});

test('isShowcasePagePath matches /showcase routes only', () => {
  assert.equal(isShowcasePagePath('/showcase'), true);
  assert.equal(isShowcasePagePath('/showcase/stage5'), true);
  assert.equal(isShowcasePagePath('/build'), false);
  assert.equal(isShowcasePagePath('/'), false);
});
