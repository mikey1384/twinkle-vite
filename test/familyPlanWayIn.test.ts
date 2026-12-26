import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  askParentPath,
  noticePlanNeeded,
  onPlanNeeded,
  readAskParent,
  withoutAskParent
} from '../src/helpers/familyPlanWayIn';

test('only an answer the server marked opens the popup', () => {
  const opened: string[] = [];
  const stop = onPlanNeeded((feature) => opened.push(feature));
  const denial = { code: 'ai_plan_required', feature: 'image', wayIn: true };
  noticePlanNeeded(denial);
  noticePlanNeeded({ ...denial, wayIn: undefined }); // switched off
  noticePlanNeeded({ ...denial, code: 'ai_access_unavailable' });
  noticePlanNeeded({ ...denial, feature: 'agent' }); // may be a page by itself
  noticePlanNeeded({ ...denial, feature: 'toString' });
  noticePlanNeeded(undefined);
  assert.deepEqual(opened, ['image']);
  stop();
  noticePlanNeeded(denial);
  assert.equal(opened.length, 1);
});

test('twin-kle.com hands the question over in the address, and it leaves again', () => {
  const search = askParentPath('video').slice(1);
  assert.equal(readAskParent(search), 'video');
  assert.equal(readAskParent('?askParent=agent'), null);
  assert.equal(readAskParent(''), null);
  assert.equal(withoutAskParent(`${search}&a=b`), '?a=b');
  assert.equal(withoutAskParent(search), '');
});
