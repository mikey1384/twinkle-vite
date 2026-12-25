import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyFrame, fitWithin, pickPosterIndex } from '../src/helpers/videoPoster';
import { getDeviceFamily, getPlaybackOutcome, getVideoFormat } from '../src/helpers/videoTelemetry';
import { getVideoFrameColors, luminance, toFrameRatio } from '../src/components/VideoFrame/appearance';
import { themeAccentRegistry } from '../src/theme';

const frame = (...pixels: number[][]) => pixels.flat();
const fill = (pixel: number[], count = 200) => Array.from({ length: count }, () => pixel);

test('an empty canvas, a black opening and a night scene are told apart', () => {
  assert.equal(classifyFrame([]), 'empty');
  assert.equal(classifyFrame(frame(...fill([0, 0, 0, 0]))), 'empty');
  assert.equal(classifyFrame(frame(...fill([3, 3, 3, 255]))), 'dark');
  assert.equal(classifyFrame(frame(...fill([3, 3, 3, 255], 190), ...fill([200, 180, 90, 255], 10))), 'picture');
  assert.equal(classifyFrame(frame(...fill([255, 255, 255, 255]))), 'picture');
});

test('posters are at most 1280 on the long side and never enlarged', () => {
  assert.deepEqual(fitWithin(2160, 3840, 1280), { width: 720, height: 1280 });
  assert.deepEqual(fitWithin(320, 240, 1280), { width: 320, height: 240 });
  assert.equal(pickPosterIndex(9), 4);
  assert.equal(pickPosterIndex(1), 0);
});

test('playback reports name a device family and format, nothing else', () => {
  assert.equal(getDeviceFamily({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1)' }), 'ios');
  assert.equal(getDeviceFamily({ userAgent: 'Mozilla/5.0 (Macintosh)', maxTouchPoints: 5 }), 'ios');
  assert.equal(getDeviceFamily({ userAgent: 'Mozilla/5.0 (Macintosh)' }), 'mac');
  assert.equal(getVideoFormat('https://x.test/a/My%20Name.MOV?x=1'), 'mov');
  assert.equal(getVideoFormat('https://x.test/a/secret.zzz'), 'other');
  assert.equal(getPlaybackOutcome(4), 'unsupported');
  assert.equal(getPlaybackOutcome(3), 'decode_error');
  assert.equal(getPlaybackOutcome(2), 'network_error');
});

test('every theme has a control colour that reads on the dark bar', () => {
  for (const theme of Object.keys(themeAccentRegistry)) {
    const { bar } = getVideoFrameColors(theme);
    assert.ok((luminance(bar) + 0.05) / (luminance('#1f2024') + 0.05) >= 3, `${theme}: ${bar}`);
  }
  assert.equal(toFrameRatio(0, 0), 0);
  assert.equal(toFrameRatio(10000, 10), 4);
});
