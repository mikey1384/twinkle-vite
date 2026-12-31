// Twinkle's own emoji inside text boxes. The browser's real box does the typing,
// so Korean input, phone keyboards, selecting and undo stay the browser's. A font
// of blank letters leaves a gap for each emoji, and a layer over the box draws
// the picture in the gap.
//
// An emoji from Twinkle's keyboard (an earned one's code, or a standard one with
// our mark) is one private character on screen, so it moves and deletes as one.
// Everything that reads or sets field.value sees only the saved text; nothing
// else in the site knows about this. Emoji typed on the device are left alone.
import { emojiName, hasTwinkleEmoji, isMovingEmoji, parseEmojiToken, TWINKLE_EMOJI_PATTERN, type TwinkleEmoji } from './twinkleEmoji';
import { MARKED_EMOJI_PATTERN, standardEmojiSource, TWINKLE_MARK } from './standardEmojiArt';

type Field = HTMLInputElement | HTMLTextAreaElement;
interface Box { earned: boolean; draw: () => void }

// Keep in step with scripts/build-emoji-font.py.
export const SLOT_FIRST = 0xe000;
export const SLOTS = 1024;
const FONT_URL = '/fonts/twinkle-emoji-space.ttf';
const SLOT_PATTERN = /[\ue000-\ue3ff]/g;
const iOS = typeof navigator !== 'undefined' &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

const boxes = new WeakMap<Field, Box>();
const codes: string[] = [];
const slots = new Map<string, string>();
let fontReady = false;
let fontLoading: Promise<boolean> | null = null;

// Earned codes only count in a box whose save the server checks.
export function codesToSlots(text: string, earned = false) {
  const next = text.includes(TWINKLE_MARK) ? text.replace(MARKED_EMOJI_PATTERN, slotFor) : text;
  return earned && hasTwinkleEmoji(next)
    ? next.replace(TWINKLE_EMOJI_PATTERN, (code) => (parseEmojiToken(code) ? slotFor(code) : code))
    : next;
}
function slotFor(code: string) {
  const known = slots.get(code);
  if (known || codes.length >= SLOTS) return known || code;
  const slot = String.fromCharCode(SLOT_FIRST + codes.length);
  codes.push(code);
  slots.set(code, slot);
  return slot;
}
export const slotsToCodes = (text: string) =>
  text.replace(SLOT_PATTERN, (slot) => codes[slot.charCodeAt(0) - SLOT_FIRST] ?? slot);

const native = (field: Field) =>
  Object.getOwnPropertyDescriptor(
    field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value')!;
const shown = (field: Field): string => native(field).get!.call(field);

// The picker asks for this as it opens, so a first pick goes in as one character
// and the remembered caret stays right.
export function loadEmojiFont() {
  fontLoading ||= new FontFace('Twinkle Emoji Slots', `url(${FONT_URL})`, { unicodeRange: 'U+E000-E3FF' }).load()
    .then((face) => document.fonts.add(face))
    .then(() => (fontReady = true))
    .catch(() => {
      fontLoading = null; // Tried again the next time a box needs it.
      return false;
    });
  return fontLoading;
}

export function attachEmojiField(field: Field, earned = false) {
  const existing = boxes.get(field);
  if (existing) {
    if (existing.earned !== earned) {
      const text = field.value;
      existing.earned = earned;
      if (field.value !== text || hasTwinkleEmoji(text)) field.value = text;
    }
    return;
  }
  let layer: HTMLDivElement | null = null;
  let body: HTMLDivElement | null = null;
  let drawn = '';
  let starts = new Map<number, number>();
  let inlineFont: string | null = null; // The box's own, while ours is on.
  let pageFont = '';
  let composing = false;
  const box: Box = { earned, draw };
  boxes.set(field, box);

  // React keeps its own watch on this property; ours wraps it.
  const inner = Object.getOwnPropertyDescriptor(field, 'value') || native(field);
  Object.defineProperty(field, 'value', {
    configurable: true,
    enumerable: true,
    get: () => slotsToCodes(inner.get!.call(field)),
    set: (value) => {
      const text = String(value ?? '');
      const next = fontReady ? codesToSlots(text, box.earned) : text;
      inner.set!.call(field, next);
      if (next !== text) (field as any)._valueTracker?.setValue(text);
      draw();
    }
  });

  const parent = field.parentElement;
  const observer = new ResizeObserver(() => {
    if (field.isConnected) return place();
    if (parent) observer.unobserve(parent);
    layer?.remove();
    layer = body = null;
    drawn = '';
    starts.clear();
  });
  observer.observe(field);
  if (parent) observer.observe(parent);
  field.addEventListener('compositionstart', () => { composing = true; });
  field.addEventListener('compositionend', () => { composing = false; refresh(); });
  field.addEventListener('input', refresh);
  field.addEventListener('scroll', follow, { passive: true });
  field.addEventListener('focus', () => { draw(); place(); });
  field.addEventListener('blur', () => requestAnimationFrame(place));
  field.addEventListener('copy', (event) => copyCodes(event as ClipboardEvent));
  field.addEventListener('cut', (event) => {
    if (copyCodes(event as ClipboardEvent)) document.execCommand('delete');
  });
  refresh();

  // Codes that were typed or pasted become pictures, with the caret kept.
  function refresh() {
    const text = shown(field);
    if (fontReady && !composing) {
      // The browser counts a picture as one letter. Past the limit, show the
      // saved text instead, so the limit holds.
      const over = field.maxLength > 0 && slotsToCodes(text).length > field.maxLength;
      const show = (part: string) => (over ? slotsToCodes(part) : codesToSlots(part, box.earned));
      const next = show(text);
      if (next !== text) {
        const at = [field.selectionStart, field.selectionEnd].map((spot) => show(text.slice(0, spot ?? text.length)).length);
        native(field).set!.call(field, next);
        if (document.activeElement === field) field.setSelectionRange(at[0], at[1]);
      }
    }
    draw();
  }

  function draw() {
    const text = shown(field);
    if (text === drawn && layer?.isConnected) return follow();
    if (!field.parentElement || codesToSlots(text, box.earned).search(SLOT_PATTERN) < 0) return clear();
    if (!fontReady) {
      void loadEmojiFont().then((ready) => { if (ready && field.isConnected) refresh(); });
      return;
    }
    const previous = drawn;
    drawn = text;
    if (!layer) {
      layer = document.createElement('div');
      layer.setAttribute('aria-hidden', 'true');
      layer.setAttribute('data-emoji-layer', '');
      layer.style.cssText = 'position:absolute;overflow:hidden;pointer-events:none;user-select:none;-webkit-user-select:none;margin:0;color:transparent;';
      body = document.createElement('div');
      layer.append(body);
    }
    if (inlineFont === null) {
      inlineFont = field.style.fontFamily;
      pageFont = getComputedStyle(field).fontFamily;
    }
    field.style.fontFamily = `'Twinkle Emoji Slots', ${pageFont}`;
    // Rebuilding the overlay on each keystroke must not restart every animation.
    // Match unchanged text on either side of the caret, including duplicate emoji.
    const nextStarts = new Map<number, number>();
    const caret = field.selectionStart ?? text.length;
    const delta = text.length - previous.length;
    let suffix = text.length;
    while (suffix > caret && text[suffix - 1] === previous[suffix - 1 - delta]) suffix--;
    let prefix = 0;
    while (prefix < Math.min(suffix, suffix - delta) && text[prefix] === previous[prefix]) prefix++;
    let offset = 0;
    body!.replaceChildren(...text.split(/([\ue000-\ue3ff])/).map((part, index) => {
      const at = offset;
      offset += part.length;
      const code = index % 2 ? codes[part.charCodeAt(0) - SLOT_FIRST] : undefined;
      if (!code) return document.createTextNode(part);
      const gap = document.createElement('span');
      gap.style.cssText = 'position:relative;';
      const image = document.createElement('img');
      image.alt = '';
      image.draggable = false;
      image.style.cssText = 'position:absolute;left:50%;top:50%;width:1.24em;height:1.24em;max-width:none;object-fit:contain;transform:translate(-50%,-50%);margin:0;';
      gap.append(part, image);
      if (code.endsWith(TWINKLE_MARK)) drawStandard(image, code.slice(0, -TWINKLE_MARK.length));
      else {
        const emoji = parseEmojiToken(code)!;
        if (isMovingEmoji(emoji)) {
          const oldAt = at < prefix ? at : at >= suffix ? at - delta : -1;
          const start = starts.get(oldAt) ?? performance.now();
          nextStarts.set(at, start);
          drawEarned(image, emoji, start);
        } else drawEarned(image, emoji);
      }
      return gap;
    }));
    starts = nextStarts;
    // A last empty line still counts in the box.
    if (text.endsWith('\n')) body!.append('\u200b');
    if (layer.previousSibling !== field) field.after(layer);
    place();
  }

  function clear() {
    drawn = '';
    starts.clear();
    layer?.remove();
    if (inlineFont === null) return;
    field.style.fontFamily = inlineFont;
    inlineFont = null;
  }

  // Lay the layer's text out exactly as the box lays out its own.
  function place() {
    if (!layer?.isConnected || !body) return;
    const style = getComputedStyle(field);
    const single = field instanceof HTMLInputElement;
    const px = (key: 'borderLeftWidth' | 'borderRightWidth' | 'paddingLeft' | 'paddingRight' | 'paddingTop' | 'paddingBottom') => parseFloat(style[key]) || 0;
    // A one-line box cuts its text off at its padding, and Chrome counts that
    // padding in clientLeft; a bigger box cuts it off at its border.
    const left = single ? px('borderLeftWidth') + px('paddingLeft') : field.clientLeft;
    const width = single ? field.offsetWidth - left - px('borderRightWidth') - px('paddingRight') : field.clientWidth;
    Object.assign(layer.style, { width: `${width}px`, height: `${field.clientHeight}px`, opacity: style.opacity });
    // Moved from where the page would put it, not pinned to a spot, so the
    // pictures stay with the box when something above it grows.
    layer.style.transform = `translate(${field.offsetLeft + left - layer.offsetLeft}px, ${field.offsetTop + field.clientTop - layer.offsetTop}px)`;
    for (const key of COPIED) body.style[key] = style[key];
    body.style.boxSizing = 'border-box';
    // A phone may enlarge ordinary text, but never a text box's.
    body.style.setProperty('-webkit-text-size-adjust', 'none');
    body.style.setProperty('text-size-adjust', 'none');
    body.style.width = single ? 'max-content' : `${width}px`;
    body.style.minWidth = '100%';
    body.style.whiteSpace = single ? 'pre' : style.whiteSpace;
    if (single) {
      body.style.paddingLeft = body.style.paddingRight = '0';
      body.style.lineHeight = `${field.clientHeight - px('paddingTop') - px('paddingBottom')}px`;
    }
    // iPhones and iPads set a multi-line box's text in by 3 more pixels.
    else if (iOS) {
      body.style.paddingLeft = `${px('paddingLeft') + 3}px`;
      body.style.paddingRight = `${px('paddingRight') + 3}px`;
    }
    follow();
  }

  function follow() {
    if (body) body.style.transform = `translate(${-field.scrollLeft}px, ${-field.scrollTop}px)`;
  }

  // Copied text is the saved text, so it can be pasted anywhere on Twinkle.
  function copyCodes(event: ClipboardEvent) {
    const text = shown(field).slice(field.selectionStart ?? 0, field.selectionEnd ?? 0);
    const full = slotsToCodes(text);
    if (full === text || !event.clipboardData) return false;
    event.clipboardData.setData('text/plain', full);
    event.preventDefault();
    return true;
  }
}

function drawStandard(image: HTMLImageElement, emoji: string) {
  image.onerror = () => image.replaceWith(Object.assign(document.createElement('span'), {
    style: 'position:absolute;inset:0;text-align:center;color:#000', textContent: emoji
  }));
  image.src = standardEmojiSource(emoji)!;
}

function drawEarned(image: HTMLImageElement, emoji: TwinkleEmoji, start?: number) {
  if (emoji.kind === 'monster' || emoji.kind === 'moveMonster' || emoji.kind === 'craft') image.style.imageRendering = 'pixelated';
  if (emoji.kind === 'boss') image.style.borderRadius = '22%';
  image.onerror = () => {
    image.onerror = null;
    image.replaceWith(Object.assign(document.createElement('span'), {
      style: 'position:absolute;inset:0.1em 0;border-radius:4px;background:#dce3ed', title: emojiName(emoji)
    }));
  };
  if (isMovingEmoji(emoji) && start !== undefined) {
    void import('~/components/Emoji/motions').then(({ motionBodyClass, motionPictures, motionStyle }) => {
      if (!image.isConnected) return;
      const style = motionStyle(emoji);
      const delay = (start - performance.now()) + 'ms';
      const slot = document.createElement('span');
      slot.style.cssText = image.style.cssText;
      const body = document.createElement('span');
      body.className = motionBodyClass + ' ' + style.body;
      body.style.animationDelay = delay;
      slot.append(body);
      image.replaceWith(slot);
      motionPictures(emoji).forEach((src, index) => {
        const frame = document.createElement('img');
        frame.alt = '';
        frame.style.imageRendering = image.style.imageRendering;
        frame.style.opacity = index === style.rest ? '1' : '0';
        frame.className = style.pictures[index];
        frame.style.animationDelay = delay;
        frame.onerror = () => {
          slot.replaceWith(image);
          image.onerror?.(new Event('error'));
        };
        body.append(frame);
        frame.src = src;
      });
    }, () => image.onerror?.(new Event('error')));
    return;
  }
  void import('~/components/Emoji/details').then(({ emojiSource }) => { image.src = emojiSource(emoji); }, () => image.onerror?.(new Event('error')));
}

const COPIED = [
  'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fontStretch', 'fontKerning', 'fontFeatureSettings', 'letterSpacing',
  'wordSpacing', 'textTransform', 'textIndent', 'textAlign', 'textRendering', 'lineHeight', 'direction', 'tabSize', 'wordBreak',
  'overflowWrap', 'lineBreak', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'
] as const;

// Every other text box on the site joins in the first time it is used. A box
// for code or data opts out with data-plain-text.
export function installEmojiFields() {
  document.addEventListener('focusin', ({ target }) => {
    if (
      (target instanceof HTMLTextAreaElement || (target instanceof HTMLInputElement && /^(text|search)$/.test(target.type))) &&
      !boxes.has(target) && !target.closest('[data-plain-text]')
    ) attachEmojiField(target);
  }, true);
  // A one-line box scrolls sideways as the caret moves, often without an event.
  document.addEventListener('selectionchange', () => {
    const field = document.activeElement as Field | null;
    if (field && boxes.has(field)) boxes.get(field)!.draw();
  });
}

// Put text in at the caret as if typed, so onChange, drafts and limits all run.
// The caret counts characters as shown in the box, as the browser does.
export function insertAtCaret(field: Field, text: string, caret: { start: number; end: number } | null) {
  const before = shown(field);
  const adding = fontReady && boxes.has(field) ? codesToSlots(text, boxes.get(field)!.earned) : text;
  const start = Math.min(caret?.start ?? before.length, before.length);
  const end = Math.max(start, Math.min(caret?.end ?? start, before.length));
  return replaceText(field, before, start, end, adding);
}

// The emoji keyboard's delete key: the selection, or the one letter or emoji
// before the caret.
export function deleteAtCaret(field: Field, caret: { start: number; end: number } | null) {
  const before = shown(field);
  const end = Math.min(caret?.end ?? before.length, before.length);
  let start = Math.min(caret?.start ?? end, end);
  if (start === end) start -= lastLetter(before.slice(0, end)).length;
  return start === end ? { start, end } : replaceText(field, before, start, end, '');
}

export function lastLetter(text: string) {
  // Long enough for any joined emoji, short enough to stay quick in long text.
  const tail = text.slice(-64);
  if (typeof Intl === 'undefined' || !('Segmenter' in Intl)) return Array.from(tail).pop() || '';
  return Array.from(new Intl.Segmenter().segment(tail)).pop()?.segment || '';
}

function replaceText(field: Field, before: string, start: number, end: number, adding: string) {
  // Typing it keeps undo, but only works in a box being typed in: focusing one
  // here would open an iPhone's keyboard.
  if (document.activeElement === field) {
    field.setSelectionRange(start, end);
    if (adding ? document.execCommand('insertText', false, adding) : document.execCommand('delete')) return caretOf(field);
  }
  native(field).set!.call(field, before.slice(0, start) + adding + before.slice(end));
  const at = start + adding.length;
  // Restore the edit position before the overlay handles input, without focusing the field.
  field.setSelectionRange(at, at);
  field.dispatchEvent(new Event('input', { bubbles: true }));
  requestAnimationFrame(() => {
    // Nothing scrolls a box that isn't being typed in, so show the end of it.
    if (end === before.length && document.activeElement !== field) {
      field.scrollTop = field.scrollHeight;
      field.scrollLeft = field.scrollWidth;
    }
    if (document.activeElement === field) field.setSelectionRange(at, at);
  });
  return { start: at, end: at };
}

export const caretOf = (field: Field) => ({
  start: field.selectionStart ?? shown(field).length,
  end: field.selectionEnd ?? shown(field).length
});
