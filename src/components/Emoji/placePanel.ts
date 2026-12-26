export interface Box { left: number; top: number; right: number; bottom: number }
export interface PanelPlace {
  side: 'above' | 'below' | 'under' | 'beside';
  left: number;
  top: number;
  room: number;
  // Set when the panel rests on this line and grows upward from it.
  bottom?: number;
}

const GAP = 6;
const SMALLEST = 170;
const COMFORTABLE = 246;

// Where a panel fits without covering the text box it fills or, next, the
// buttons that go with it. Null when nowhere clears the text box.
export function placePanel({ view, anchor, field, buttons, width, height, last }: {
  view: Box;
  anchor: Box;
  field: Box;
  buttons: Box[];
  width: number;
  height: number;
  // Where it is now. It stays on that side until something there gets covered.
  last?: PanelPlace | null;
}): PanelPlace | null {
  const home = Math.max(view.left, Math.min(anchor.right - width, view.right - width));
  const rowBottom = Math.max(field.bottom, ...buttons.map(({ bottom }) => bottom));
  const lefts = [home, ...(last ? [last.left] : []), ...buttons.flatMap(({ left, right }) => [left - GAP - width, right + GAP])];
  const places: PanelPlace[] = [];
  const above = field.top - GAP - view.top;
  for (const left of lefts) {
    places.push({ side: 'above', left, top: field.top - GAP - Math.min(height, above), room: above, bottom: field.top - GAP });
    places.push({ side: 'below', left, top: field.bottom + GAP, room: view.bottom - field.bottom - GAP });
    places.push({ side: 'under', left, top: rowBottom + GAP, room: view.bottom - rowBottom - GAP });
  }
  for (const left of [field.right + GAP, field.left - GAP - width, ...lefts]) {
    if (left < field.right && left + width > field.left) continue;
    const top = Math.max(view.top, Math.min(field.top, view.bottom - height));
    places.push({ side: 'beside', left, top, room: view.bottom - view.top, bottom: top < field.top ? view.bottom : undefined });
  }
  let best: PanelPlace | null = null;
  let lowest = Infinity;
  for (const place of places) {
    if (place.room < Math.min(height, SMALLEST) || place.left < view.left || place.left + width > view.right) continue;
    const cost = costOf(place);
    if (cost < lowest) [best, lowest] = [place, cost];
  }
  return best && { ...best, left: Math.round(best.left), top: Math.round(best.top) };

  function costOf({ side, left, top, room }: PanelPlace) {
    const shown = Math.min(height, room);
    const covers = (box: Box) => left < box.right && left + width > box.left && top < box.bottom && top + shown > box.top;
    // Which one sends differs from form to form, so all of them count the same.
    return buttons.filter(covers).length * 60
      + (shown < Math.min(height, COMFORTABLE) ? 15 : 0)
      + (1 - shown / height) * 8
      + ['above', 'below', 'under', 'beside'].indexOf(side)
      + Math.abs(left - (last ? last.left : home)) / width
      - (side === last?.side ? 18 : 0);
  }
}

// Taller than this around the text box is no longer its form but the page.
const FORM_ROOM = 300;

// The text box's own buttons: everything in its window, or in the closest part
// of its form holding at least two. Ones above the box are not its actions.
export function buttonsFor(field: HTMLElement) {
  const { top, bottom, height } = field.getBoundingClientRect();
  const dialog = field.closest('[role="dialog"]');
  let scope: Element | null = dialog;
  let buttons = dialog ? inside(dialog) : [];
  if (!dialog) {
    for (let parent = field.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
      const isPage = parent.getBoundingClientRect().height > height + FORM_ROOM;
      // A form made tall by a preview still has its buttons near the box.
      if (isPage && buttons.length) break;
      const found = inside(parent);
      if (found.length > buttons.length) [scope, buttons] = [parent, found];
      if (isPage || found.length > 1) break;
    }
  }
  return { scope, buttons };

  function inside(part: Element) {
    return [...part.querySelectorAll('button:not([aria-haspopup="dialog"])')]
      .map((button) => button.getBoundingClientRect())
      .filter((box) => box.width > 0 && box.bottom > top && box.top < Math.min(bottom + FORM_ROOM, window.innerHeight));
  }
}
