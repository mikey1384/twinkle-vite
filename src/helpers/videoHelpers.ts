import { v1 as uuidv1 } from 'uuid';
import { returnImageFileFromUrl } from '~/helpers';
import { captureVideoPoster } from './videoPoster';

// A picture for a video that is being posted without one. Never throws and
// never hangs: a post must go through whether or not its picture works.
export async function extractVideoThumbnail(
  videoUrl: string
): Promise<string | null> {
  try {
    return await captureVideoPoster({ src: videoUrl });
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(videoUrl);
  }
}

// Uploads the picture chosen in the form, or takes one from the video when the
// member posted before it was ready. '' when there is none; the post goes out
// either way.
export async function uploadPostThumbnail({
  thumbnail,
  file,
  uploadThumb
}: {
  thumbnail?: string;
  file?: File;
  uploadThumb: (options: { file: File; path: string }) => Promise<string>;
}): Promise<string> {
  try {
    const picture =
      thumbnail ||
      (file && isVideoFile(file)
        ? await extractVideoThumbnail(URL.createObjectURL(file))
        : null);
    if (!picture) return '';
    return (
      (await uploadThumb({
        file: returnImageFileFromUrl({ imageUrl: picture }),
        path: uuidv1()
      })) || ''
    );
  } catch (error) {
    console.error('Thumbnail upload failed:', error);
    return '';
  }
}

function isVideoFile(file: File) {
  return (
    file.type.startsWith('video/') || /\.(mp4|mov|m4v|webm)$/i.test(file.name)
  );
}
