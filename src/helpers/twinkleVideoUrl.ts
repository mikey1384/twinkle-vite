const TWINKLE_VIDEO_URL_REGEX =
  /^(?:https?:\/\/(?:www\.)?|www\.)(?:twin-kle\.com|twinkle\.network)\/videos\/([0-9]+)(?:$|[\s/?#])/i;

export function containsTwinkleVideoUrl(string: string): boolean {
  return TWINKLE_VIDEO_URL_REGEX.test(String(string || '').trim());
}

export function extractVideoIdFromTwinkleVideoUrl(
  string: string
): string | null {
  const match = String(string || '').trim().match(TWINKLE_VIDEO_URL_REGEX);
  return match?.[1] || null;
}
