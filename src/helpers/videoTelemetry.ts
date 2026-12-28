import { readMp4VideoCodec } from './mp4Boxes';
import { reportFeatureHealth } from './featureHealthBeacon';
import type { VideoLocationPlan } from './videoLocation';

// Counts for how uploaded videos behave on members' devices. A report is a
// device family, a file format and a codec: no name, link, file or place.

const FORMATS = [
  'mp4',
  'mov',
  'm4v',
  '3gp',
  'mkv',
  'webm',
  'avi',
  'wmv',
  'asf',
  'divx',
  'flv',
  'mpg',
  'mpeg',
  'vob',
  'mts',
  'm2ts',
  'ogg'
];

export type VideoPlaybackOutcome =
  | 'started'
  | 'unsupported'
  | 'decode_error'
  | 'network_error'
  | 'no_picture';

export function getDeviceFamily({
  userAgent,
  maxTouchPoints = 0
}: {
  userAgent: string;
  maxTouchPoints?: number;
}) {
  if (/iPhone|iPod|iPad/i.test(userAgent)) return 'ios';
  if (/Android/i.test(userAgent)) return 'android';
  // An iPad asks for desktop pages and calls itself a Mac.
  if (/Macintosh/i.test(userAgent)) return maxTouchPoints > 1 ? 'ios' : 'mac';
  if (/Windows/i.test(userAgent)) return 'windows';
  if (/CrOS|Linux/i.test(userAgent)) return 'linux';
  return 'other';
}

export function getVideoFormat(src: string) {
  const extension = /\.([a-z0-9]{2,5})$/i
    .exec(src.split(/[?#]/)[0])?.[1]
    ?.toLowerCase();
  return extension && FORMATS.includes(extension) ? extension : 'other';
}

export function getPlaybackOutcome(errorCode?: number): VideoPlaybackOutcome {
  if (errorCode === 2) return 'network_error';
  if (errorCode === 3) return 'decode_error';
  return 'unsupported';
}

const MAX_STARTED_REPORTS = 20;
let startedReports = 0;

export async function reportVideoPlayback({
  outcome,
  src
}: {
  outcome: VideoPlaybackOutcome;
  src: string;
}) {
  // A long evening of videos must not use up the page's whole report budget.
  if (outcome === 'started' && ++startedReports > MAX_STARTED_REPORTS) return;
  // Only a failure is worth a few extra kilobytes to learn the codec.
  const codec =
    outcome === 'started' || outcome === 'network_error'
      ? 'unknown'
      : await readRemoteCodec(src);
  reportFeatureHealth({
    feature: 'video_playback',
    outcome,
    detail: `${currentDevice()}:${getVideoFormat(src)}:${codec || 'unknown'}`,
    attemptKey: src
  });
}

export function reportVideoLocationOutcome({
  status,
  extension
}: VideoLocationPlan) {
  if (status === 'not_video') return;
  reportFeatureHealth({
    feature: 'video_location',
    outcome: status,
    detail: `${currentDevice()}:${getVideoFormat(`.${extension}`)}`,
    attemptKey: `${Date.now()}`
  });
}

export function reportVideoPosterFailure(format: string) {
  reportFeatureHealth({
    feature: 'video_poster',
    outcome: 'failed',
    detail: `${currentDevice()}:${format}`
  });
}

function currentDevice() {
  return typeof navigator === 'undefined'
    ? 'other'
    : getDeviceFamily(navigator);
}

async function readRemoteCodec(src: string) {
  if (!['mp4', 'mov', 'm4v', '3gp'].includes(getVideoFormat(src))) return '';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    return await readMp4VideoCodec({
      size: Number.MAX_SAFE_INTEGER,
      read: async (start, end) => {
        const response = await fetch(src, {
          headers: { Range: `bytes=${start}-${end - 1}` },
          signal: controller.signal
        });
        // Anything but a partial answer would be the whole video.
        if (response.status !== 206) {
          controller.abort();
          throw new Error('no_range');
        }
        return new Uint8Array(await response.arrayBuffer());
      }
    });
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}
