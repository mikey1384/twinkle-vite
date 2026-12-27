import API_URL from '~/constants/URL';
import { cloudFrontURL } from '~/constants/defaultValues';

// The server turns new uploads into videos every browser plays. Plain fetches:
// neither answer depends on who is asking, and neither may hold a page up.

const TIMEOUT_MS = 6000;

export type ConvertedVideo =
  | { status: 'ready'; url: string }
  | { status: 'converting' | 'none' };

export async function loadConvertedVideo(
  url: string,
  signal: AbortSignal
): Promise<ConvertedVideo> {
  if (!url.startsWith(`${cloudFrontURL}/attachments/`)) return { status: 'none' };
  return get(`converted?url=${encodeURIComponent(url)}`, signal);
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
