import API_URL from '~/constants/URL';
import { cloudFrontURL } from '~/constants/defaultValues';

// The server turns new uploads into videos every browser plays. Plain fetches:
// neither answer depends on who is asking, and neither may hold a page up.

const TIMEOUT_MS = 6000;

type Step =
  | 'starting'
  | 'copying'
  | 'converting'
  | 'finishing'
  | 'waiting'
  | 'daily_limit';

export type ConvertedVideo =
  | { status: 'ready'; url: string }
  | { status: 'none' }
  // `percent` is what the converter itself says, for the files it can tell.
  | { status: 'converting'; step?: Step; percent?: number };

export interface ConversionProgress {
  step: Step | 'checking';
  label: string;
  // Of the bar, out of 100. None while nothing moves.
  position: number;
  // No news of it lately.
  isStale?: boolean;
}

export async function loadConvertedVideo(
  url: string,
  signal: AbortSignal
): Promise<ConvertedVideo> {
  if (!url.startsWith(`${cloudFrontURL}/attachments/`)) return { status: 'none' };
  const answer = await get(
    `converted?url=${encodeURIComponent(url)}`,
    signal
  );
  // The server says `none` here for older websites.
  return answer.step === 'daily_limit'
    ? { status: 'converting', step: 'daily_limit' }
    : answer;
}

export const CHECKING: ConversionProgress = {
  step: 'checking',
  label: '',
  position: 0
};

// Most of the time goes to converting, so most of the bar does. The end is
// the video itself.
export function describeProgress(
  answer: ConvertedVideo
): ConversionProgress {
  if (answer.status !== 'converting') return CHECKING;
  const { step = 'converting', percent } = answer;
  if (step === 'waiting' || step === 'daily_limit') {
    return { step, label: '', position: 0 };
  }
  if (step === 'starting') return { step, label: 'Starting', position: 3 };
  if (step === 'copying') return { step, label: 'Copying', position: 8 };
  if (step === 'finishing') return { step, label: 'Finishing', position: 95 };
  const done = Math.min(99, percent || 0);
  return {
    step,
    label: done ? `Converting ${done}%` : 'Converting',
    position: Math.round(12 + done * 0.8)
  };
}

// Kinds of file the server will convert, so nobody needs warning about them.
// Empty while it is switched off.
export async function loadConvertedExtensions(
  signal: AbortSignal
): Promise<string[]> {
  try {
    const { extensions } = await get('converted/extensions', signal);
    return Array.isArray(extensions) ? extensions : [];
  } catch {
    return [];
  }
}

async function get(path: string, signal: AbortSignal) {
  const controller = new AbortController();
  const stop = () => controller.abort();
  const timer = setTimeout(stop, TIMEOUT_MS);
  signal.addEventListener('abort', stop);
  if (signal.aborted) stop();
  try {
    const response = await fetch(`${API_URL}/content/video/${path}`, {
      signal: controller.signal
    });
    if (!response.ok) throw new Error(`http_${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', stop);
  }
}
