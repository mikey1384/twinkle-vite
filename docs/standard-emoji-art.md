# Standard emoji artwork

Ordinary emoji (😂 🎉 🐶) are saved as normal emoji characters and drawn with
Twinkle's own pictures in posts and in the emoji keyboard. Search, copying,
notifications and titles keep using the characters.

- `src/helpers/standardEmojiList.ts` lists the emoji that have a picture in
  `public/img/emoji/standard/`, named by code point, 128 x 128 WebP.
- `src/helpers/standardEmojiArt.ts` finds them in text. It also points 18 emoji
  at the chat reactions' existing pictures, which are unchanged.
- An emoji without a picture, a skin tone or a joined emoji stays the device's own.

The pictures were generated on December 25, 2026 with Codex's built-in imagegen,
16 to a sheet, using Twinkle's reaction set as the style reference. No other
company's emoji artwork was used as input. `standard-emoji-art-prompt.md` holds
the prompt. To add one: draw it in the same style, save it under its code point
and add it to the list. A test checks that every listed emoji has a picture.
