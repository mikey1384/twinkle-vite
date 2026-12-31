import assert from 'node:assert/strict';
import test from 'node:test';
import {
  appXpDayWords,
  newDayTime,
  onAppXpDayNotice,
  tellAppXpDay
} from '../src/helpers/appXpDay';

const near = { earned: 480000, limit: 500000, xp: 100000, pays: 20000 };
const full = { ...near, earned: 500000, pays: 0 };
const once = { ...near, rule: { id: 'boss', title: 'First dragon', times: 1 } };

test('the words say what the next try pays and when it is full again', () => {
  assert.match(appXpDayWords(near, '7:00 AM').message, /20,000 more XP today, so your next reward may not pay in full\. A new day starts at 7:00 AM/);
  assert.match(appXpDayWords(full, '7:00 AM').message, /can still pay Coins, and XP is back at 7:00 AM/);
  assert.match(appXpDayWords(once, '7:00 AM').message, /“First dragon” only once\. Right now it pays 20,000 of its 100,000 XP.*after 7:00 AM to get it all/);
  assert.match(appXpDayWords({ ...full, rule: { ...once.rule, times: 3 } }, '9:00 AM').message, /only 3 times\. Right now it pays no XP, because you’re at today’s limit/);
  const now = new Date('2026-12-31T15:00:00Z');
  assert.equal(newDayTime(now, 'en-US', 'Asia/Seoul').replace(/\s/g, ' '), '9:00 AM');
  assert.equal(newDayTime(now, 'en-US', 'Asia/Ho_Chi_Minh').replace(/\s/g, ' '), '7:00 AM');
});

test('each notice shows once a day per person, and a one-time reward gets its own', () => {
  const seen: number[] = [];
  const now = new Date('2026-12-31T02:00:00Z');
  const tell = (notice: any, userId = 1, at = now) => tellAppXpDay({ userId, buildId: 7, notice, now: at });
  assert.equal(tell(near), false, 'nobody is listening, so nothing is used up');
  const stop = onAppXpDayNotice((notice) => seen.push(notice.earned));
  assert.deepEqual([tell(near), tell(near), tell(once), tell(once), tell(full), tell(full)], [true, false, true, false, true, false]);
  assert.equal(tell(near, 2), true);
  assert.equal(tell(near, 1, new Date('2027-01-01T00:00:01Z')), true);
  assert.equal(tell(near, 0), false);
  stop();
  assert.equal(seen.length, 5);
});
