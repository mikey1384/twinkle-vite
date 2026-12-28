// Where a menu above its trigger ends (its bottom edge) and how tall it may
// be, inside the part of the page that is really visible: the on-screen
// keyboard covers the rest. With too little room above, it covers the trigger
// rather than leave the visible area.
export function placeAboveTrigger(
  triggerTop: number,
  visible: { top: number; bottom: number },
  edge = 8
) {
  const height = Math.max(0, visible.bottom - visible.top - 2 * edge);
  const bottom = Math.max(
    visible.top + edge + Math.min(160, height),
    Math.min(triggerTop - 5, visible.bottom - edge)
  );
  return { bottom, maxHeight: bottom - visible.top - edge };
}

export function getVisibleArea() {
  const viewport = window.visualViewport;
  const top = viewport?.offsetTop ?? 0;
  return { top, bottom: top + (viewport?.height ?? window.innerHeight) };
}
