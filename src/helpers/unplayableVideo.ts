import { loadConvertedExtensions } from '~/helpers/convertedVideo';
import { getFileInfoFromFileName } from '~/helpers/stringHelpers';

// Video files no browser plays. The MKV converter (videoUploadConversion.ts)
// cannot open them either, so the member is told before the upload starts.
// Names only: '.ts' is left out because here it is far more often code.
export const UNPLAYABLE_VIDEO_EXTENSIONS = [
  'avi',
  'wmv',
  'asf',
  'divx',
  'flv',
  'mpg',
  'mpeg',
  'vob',
  'rm',
  'rmvb',
  'mts',
  'm2ts'
];

type Ask = (file: File, signal: AbortSignal) => Promise<boolean>;
let ask: Ask | null = null;
// A file already answered for is not asked about twice, as when an attached
// file is then dragged into the text.
const accepted = new WeakSet<File>();

// The one dialog, mounted by App.
export function setUnplayableVideoPrompt(next: Ask | null) {
  ask = next;
}

// Every place that shares a member's file calls this first. True means carry
// on, at once for any other file. False means the member would rather save the
// video as MP4, or `signal` ended because what asked is gone.
export function confirmUnplayableVideo(
  file: File,
  signal: AbortSignal,
  // For an attachment to a post, which the server may convert by itself.
  { isAttachment }: { isAttachment?: boolean } = {}
): true | Promise<boolean> {
  const { extension } = getFileInfoFromFileName(file.name);
  if (
    !ask ||
    accepted.has(file) ||
    !UNPLAYABLE_VIDEO_EXTENSIONS.includes(extension)
  ) {
    return true;
  }
  return isAttachment
    ? loadConvertedExtensions(signal).then((extensions) => {
        if (!extensions.includes(extension)) return askAbout(file, signal);
        return !signal.aborted;
      })
    : askAbout(file, signal);
}

async function askAbout(file: File, signal: AbortSignal) {
  if (signal.aborted) return false;
  if (!ask) return true;
  const share = await ask(file, signal);
  if (share) accepted.add(file);
  return share;
}
