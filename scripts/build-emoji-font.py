#!/usr/bin/env python3
"""Builds public/fonts/twinkle-emoji-space.ttf: blank, emoji-wide letters.

In a text box each emoji of ours is one private character. This leaves its gap,
and src/helpers/emojiField.ts puts the picture there (keep the slots in step):
    python3 scripts/build-emoji-font.py
"""
import struct, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'public/fonts/twinkle-emoji-space.ttf'
SLOT_FIRST, SLOTS = 0xE000, 1024
EM, ADVANCE = 1000, 1300
# Glyphs: 0 missing, 1 the gap.
cmap, count = {SLOT_FIRST + slot: 1 for slot in range(SLOTS)}, 2
advance = [ADVANCE] * count

u16, i16, u32 = (lambda f: lambda *v: struct.pack(f'>{len(v)}{f}', *v))('H'), (lambda *v: struct.pack(f'>{len(v)}h', *v)), (lambda *v: struct.pack(f'>{len(v)}I', *v))

groups = []
for char, glyph in sorted(cmap.items()):
    if groups and groups[-1][1] == char - 1 and groups[-1][2] + char - groups[-1][0] == glyph:
        groups[-1][1] = char
    else:
        groups.append([char, char, glyph])
sub12 = u16(12, 0) + u32(16 + 12 * len(groups), 0, len(groups)) + b''.join(u32(*g) for g in groups)
cmap_table = u16(0, 1, 3, 10) + u32(12) + sub12

ascent, descent = 950, -250
name_text = {1: 'Twinkle Emoji Space', 2: 'Regular', 3: 'TwinkleEmojiSpace1', 4: 'Twinkle Emoji Space', 5: 'Version 1.0', 6: 'TwinkleEmojiSpace'}
strings, records = b'', b''
for key, text in name_text.items():
    raw = text.encode('utf-16-be'); records += u16(3, 1, 0x409, key, len(raw), len(strings)); strings += raw
dot = i16(1, 0, 0, 0, 0) + u16(2, 0) + bytes([0x31] * 3) + bytes(3)
tables = {
    b'cmap': cmap_table,
    # Chrome refuses a font with no outline at all, so "missing" has one dot.
    b'glyf': dot,
    b'loca': u32(0, *([len(dot)] * count)),
    b'head': u32(0x10000, 0x10000, 0, 0x5F0F3CF5) + u16(0x000B, EM) + struct.pack('>qq', 0, 0) + i16(0, -200, ADVANCE, 900) + u16(0, 8) + i16(2, 1, 0),
    b'hhea': u32(0x10000) + i16(ascent, descent, 0) + u16(ADVANCE) + i16(0, 0, ADVANCE, 1, 0, 0, 0, 0, 0, 0, 0) + u16(count),
    b'hmtx': b''.join(u16(a) + i16(0) for a in advance),
    b'maxp': u32(0x10000) + u16(count, 3, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0),
    b'name': u16(0, len(name_text), 6 + 12 * len(name_text)) + records + strings,
    b'post': u32(0x30000, 0) + i16(-100, 50) + u32(0, 0, 0, 0, 0),
    b'OS/2': u16(4) + i16(ADVANCE) + u16(400, 5, 0) + i16(650, 600, 0, 75, 650, 600, 0, 350, 50, 300, 0) + bytes(10) + u32(0, 0x02000000, 0, 0) + b'TWNK' + u16(0x40, min(cmap), 0xFFFF) + i16(ascent, descent, 0) + u16(ascent, -descent) + u32(1, 0) + i16(500, 700) + u16(0, 32, 6),
}
order = sorted(tables); power = 1
while power * 2 <= len(order): power *= 2
checksum = lambda raw: sum(struct.unpack(f'>{len(raw) // 4}I', raw)) & 0xFFFFFFFF
pad = lambda raw: raw + bytes(-len(raw) % 4)
header = u32(0x10000) + u16(len(order), power * 16, power.bit_length() - 1, (len(order) - power) * 16)
at = 12 + 16 * len(order); directory = body = b''
for tag in order:
    raw = pad(tables[tag]); directory += tag + u32(checksum(raw), at + len(body), len(tables[tag])); body += raw
font = header + directory + body
total = (0xB1B0AFBA - checksum(font)) & 0xFFFFFFFF
where = at + sum(len(pad(tables[t])) for t in order[:order.index(b'head')]) + 8
font = font[:where] + u32(total) + font[where + 4:]
OUT.parent.mkdir(parents=True, exist_ok=True); OUT.write_bytes(font)
print(len(font), 'bytes')
