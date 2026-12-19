const INTERNAL_LINK_REGEX =
  /^(https?:\/\/(?:www\.)?|www\.)(twin-kle\.com|twinkle\.network|localhost:3000)/;

export function processInternalLink(url = '') {
  const isInternalLink = INTERNAL_LINK_REGEX.test(url);
  const replacedLink = url.replace(INTERNAL_LINK_REGEX, '');
  return { isInternalLink, replacedLink };
}
