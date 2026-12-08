// Only the foreground, rendered hosted runtime can observe input inside its
// game. The parent accepts one such signal from the selected frame.
export const SHOWCASE_ENGAGED = 'twinkle:showcase-play-engaged';

export function acceptsShowcaseInput(
  event: MessageEvent,
  frame: Window | null,
  origin: string,
  visible: boolean
) {
  return (
    visible &&
    frame !== null &&
    event.source === frame &&
    event.origin === origin &&
    event.data === SHOWCASE_ENGAGED
  );
}
