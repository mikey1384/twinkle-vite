import assert from 'node:assert/strict';
import test from 'node:test';
import {
  batteries,
  shotCount,
  settles,
  shotsIn,
  unconfirmed
} from '../src/containers/Build/Movies/shots';
import {
  describeMovieTake,
  isMovieTakePage,
  movieTakeLink,
  normalizeMovieTakeNotice
} from '../src/helpers/movieTakeFinished';
import {
  nextLuminePose,
  FILM_SET_MODES
} from '../src/containers/Build/PreviewPanel/LumineAtWork/activity';
import {
  FILMING_POSES,
  renderScene,
  SCENE_H
} from '../src/containers/Build/PreviewPanel/LumineAtWork/pixelScene';

test('Battery reads in batteries and shots', () => {
  assert.equal(batteries(1_000_000, 2_000_000), '½ Battery');
  assert.equal(batteries(2_000_000, 2_000_000), '1 Battery');
  assert.equal(batteries(3_000_000, 2_000_000), '1½ Batteries');
  assert.equal(batteries(4_000_000, 2_000_000), '2 Batteries');
  assert.equal(shotsIn(2_900_000, 1_000_000), 2);
  assert.equal(shotCount(1), '1 shot');
});

test('only an unanswered press repeats the same request', () => {
  const reply = (status: number, code?: string) => ({
    response: { status, data: { code } }
  });
  assert.equal(unconfirmed(new Error('offline')), true);
  assert.equal(unconfirmed(reply(500)), true);
  assert.equal(unconfirmed(reply(502, 'movie_take_failed')), false);
  // Too many presses leaves an earlier unanswered request open; a refusal
  // for lack of Battery has the same status but ends it.
  assert.equal(settles(reply(429, 'rate_limited')), false);
  assert.equal(settles(reply(425)), false);
  assert.equal(settles(reply(429)), true);
  assert.equal(settles(reply(409, 'movie_fund_shortfall')), true);
  assert.equal(settles(new Error('offline')), false);
  assert.equal(unconfirmed(reply(409, 'movie_shot_busy')), false);
});

test('a finished take points its owner at the shot', () => {
  const raw = { takeId: 3, buildId: 9, shotId: 2, title: 'Fox', ready: true };
  const mine = normalizeMovieTakeNotice({ ...raw, own: true })!;
  assert.equal(movieTakeLink(mine), '/build/movies/9?shot=2');
  assert.equal(isMovieTakePage('/build/movies/9/', mine), true);
  assert.equal(isMovieTakePage('/build/movies', mine), false);
  assert.equal(
    movieTakeLink(normalizeMovieTakeNotice({ ...raw, own: false })!),
    '/build/movies'
  );
  assert.equal(describeMovieTake(mine).success, true);
  assert.match(
    describeMovieTake({ ...mine, ready: false, blocked: true }).message,
    /Battery is back/
  );
  assert.equal(normalizeMovieTakeNotice({ ...raw, takeId: 'x' }), null);
});

test('Lumine films only while filming, and every film scene draws', () => {
  const seen = (mode: any) => {
    const poses = new Set<string>();
    let previous: any = 'rest';
    for (let i = 0; i < 300; i++) {
      previous = nextLuminePose({
        mode,
        previous,
        roll: (i * 0.37) % 1,
        lengthRoll: 0.5
      }).pose;
      poses.add(previous);
    }
    return poses;
  };
  for (const pose of FILMING_POSES) assert.ok(seen('filming').has(pose), pose);
  for (const mode of ['writing', 'thinking', 'standby', 'reviewing'])
    for (const pose of seen(mode))
      assert.ok(!FILMING_POSES.has(pose as any), mode + ':' + pose);
  for (const mode of FILM_SET_MODES)
    for (const pose of seen(mode))
      for (const compact of [false, true]) {
        const width = compact ? 112 : 220;
        const pixels = renderScene(width, {
          pose: pose as any,
          frame: 30,
          poseFrame: 12,
          typed: 200,
          savedLabel: false,
          idle: false,
          set: true,
          compact
        });
        assert.equal(pixels.length, width * SCENE_H * 4);
      }
});
