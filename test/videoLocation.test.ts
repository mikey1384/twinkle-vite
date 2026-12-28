import assert from 'node:assert/strict';
import test from 'node:test';
import {
  findVideoLocationPatches,
  planVideoLocationRemoval,
  sliceWithPatches
} from '../src/helpers/videoLocation';
import { blobByteSource, readMp4VideoCodec } from '../src/helpers/mp4Boxes';

// Synthetic files only. The coordinates are the middle of an ocean.
const PLACE = '+00.0000-140.0000+000.000/';
const ascii = (text: string) => Buffer.from(text, 'latin1');
const u32 = (...values: number[]) => {
  const out = Buffer.alloc(values.length * 4);
  values.forEach((value, i) => out.writeUInt32BE(value >>> 0, i * 4));
  return out;
};
const box = (type: string, ...body: Buffer[]) => {
  const content = Buffer.concat(body);
  return Buffer.concat([u32(content.length + 8), ascii(type), content]);
};
const handler = (type: string) =>
  box('hdlr', u32(0, 0), ascii(type), Buffer.alloc(13));
const dataBox = (value: Buffer, type = 1) => box('data', u32(type, 0), value);
const ftyp = box('ftyp', ascii('qt  '), u32(0));
const picture = Buffer.from(Array.from({ length: 4096 }, (_, i) => i % 251));

function keyedMeta(entries: [string, string][], { full = false } = {}) {
  return box(
    'meta',
    ...(full ? [u32(0)] : []),
    handler('mdta'),
    box(
      'keys',
      u32(0, entries.length),
      ...entries.map(([key]) =>
        Buffer.concat([u32(key.length + 8), ascii('mdta'), ascii(key)])
      )
    ),
    box(
      'ilst',
      ...entries.map(([, value], i) => {
        const data = dataBox(ascii(value));
        return Buffer.concat([u32(data.length + 8, i + 1), data]);
      })
    )
  );
}

function track(kind: string, format: string, samples?: number[], at = 0) {
  return box(
    'trak',
    box(
      'mdia',
      handler(kind),
      box(
        'minf',
        box(
          'stbl',
          box('stsd', u32(0, 1), box(format, Buffer.alloc(8))),
          ...(samples
            ? [
                box('stsz', u32(0, 0, samples.length, ...samples)),
                box('stsc', u32(0, 1, 1, samples.length, 1)),
                box('stco', u32(0, 1, at))
              ]
            : [])
        )
      )
    )
  );
}

async function clean(bytes: Buffer, name = 'clip.mov') {
  const file = new File([new Uint8Array(bytes)], name);
  const plan = await planVideoLocationRemoval(file);
  const parts = [];
  // odd part size on purpose: tags fall across part edges
  for (let at = 0; at < file.size; at += 97) {
    parts.push(
      sliceWithPatches(file, at, Math.min(at + 97, file.size), plan.patches)
    );
  }
  const output = Buffer.from(await new Blob(parts).arrayBuffer());
  return { plan, output };
}

test('iPhone keys: the place goes, size, picture and other tags stay', async () => {
  const input = Buffer.concat([
    ftyp,
    box('mdat', picture),
    box(
      'moov',
      track('vide', 'avc1'),
      keyedMeta([
        ['com.apple.quicktime.make', 'Apple'],
        ['com.apple.quicktime.location.ISO6709', PLACE],
        ['com.apple.quicktime.location.accuracy.horizontal', '4.7'],
        ['com.apple.quicktime.software', '26.1']
      ])
    )
  ]);
  const { plan, output } = await clean(input);
  assert.equal(plan.status, 'removed');
  assert.equal(output.length, input.length);
  assert.ok(!output.includes(ascii('140.0000')));
  assert.ok(!/location/i.test(output.toString('latin1')));
  assert.ok(!output.includes(ascii('4.7')));
  assert.ok(output.includes(ascii('Apple')) && output.includes(ascii('26.1')));
  assert.ok(output.includes(picture));
});

test('Android ©xyz, 3GPP loci and MP4-style keys are covered', async () => {
  for (const userData of [
    box('udta', box('\xa9xyz', Buffer.from([0, 26, 0x15, 0xc7]), ascii(PLACE))),
    box('udta', box('loci', u32(0), ascii('Somewhere 140.0000\0'))),
    box('udta', box('meta', u32(0), handler('mdir'), box('ilst', box('\xa9xyz', dataBox(ascii(PLACE)))))),
    keyedMeta([['com.android.gps.latitude', '140.0000']], { full: true })
  ]) {
    const input = Buffer.concat([ftyp, box('moov', track('vide', 'avc1'), userData), box('mdat', picture)]);
    const { plan, output } = await clean(input, 'clip.mp4');
    assert.equal(plan.status, 'removed');
    assert.equal(output.length, input.length);
    assert.ok(!output.includes(ascii('140.0000')));
    assert.ok(output.includes(picture));
  }
});

test('a place written under an ordinary key or in XMP is found by its value', async () => {
  const input = Buffer.concat([
    ftyp,
    box('uuid', Buffer.alloc(16, 7), ascii('<x:xmpmeta exif:GPSLatitude="0,140.0000N"/>')),
    box('moov', track('vide', 'avc1'), keyedMeta([['com.apple.quicktime.comment', `shot at ${PLACE}`]])),
    box('mdat', picture)
  ]);
  const { plan, output } = await clean(input);
  assert.equal(plan.status, 'removed');
  assert.ok(!output.includes(ascii('140.0000')));
  assert.ok(output.includes(picture));
});

test('a separate GPS track is zeroed without touching the picture beside it', async () => {
  const points = [ascii(`$GPRMC,${PLACE}`), ascii(PLACE)];
  const mdat = box('mdat', picture, ...points, picture);
  const at = ftyp.length + 8 + picture.length;
  const input = Buffer.concat([
    ftyp,
    mdat,
    box('moov', track('vide', 'avc1', [4], ftyp.length + 8), track('meta', 'gpmd', points.map((p) => p.length), at))
  ]);
  const { plan, output } = await clean(input);
  assert.equal(plan.status, 'removed');
  assert.ok(!output.includes(ascii('140.0000')));
  assert.equal(output.indexOf(picture), ftyp.length + 8);
  assert.ok(output.lastIndexOf(picture) > at);
  assert.equal(output.length, input.length);
});

test('a GPS track whose tables do not add up leaves the file byte for byte', async () => {
  const point = ascii(PLACE);
  const at = ftyp.length + 8 + picture.length;
  const good: Record<string, Buffer> = {
    stsz: u32(0, 0, 2, point.length, point.length),
    stsc: u32(0, 1, 1, 2, 1),
    stco: u32(0, 1, at)
  };
  const build = (tables: Record<string, Buffer>, media: Buffer = track('vide', 'avc1', [4], ftyp.length + 8)) =>
    Buffer.concat([
      ftyp,
      box('mdat', picture, point, point),
      box('moov', media, box('trak', box('mdia', handler('meta'), box('minf', box('stbl',
        box('stsd', u32(0, 1), box('gpmd', Buffer.alloc(8))),
        ...Object.entries(tables).map(([type, body]) => box(type, body))
      ))))),
      box('free', Buffer.alloc(64))
    ]);
  assert.equal((await clean(build(good))).plan.status, 'removed');
  const moovAt = build(good).indexOf(ascii('moov'));
  const cases: Record<string, Record<string, Buffer>> = {
    'sizes cut short': { ...good, stsz: u32(0, 0, 2, point.length) },
    'more sizes than fit': { ...good, stsz: u32(0, 0, 4_000_000_000) },
    'empty layout': { ...good, stsc: u32(0, 0) },
    'layout count past its box': { ...good, stsc: u32(0, 9, 1, 2, 1) },
    'layout not from the first chunk': { ...good, stsc: u32(0, 1, 2, 2, 1) },
    'samples left over': { ...good, stsc: u32(0, 1, 1, 1, 1) },
    'offsets past their box': { ...good, stco: u32(0, 3, at) },
    'points into the movie header': { ...good, stco: u32(0, 1, moovAt) },
    'points past the end': { ...good, stco: u32(0, 1, 4_000_000_000) },
    'points at the file type': { ...good, stco: u32(0, 1, 0) },
    'points at the picture': { ...good, stco: u32(0, 1, ftyp.length + 8) },
    'no layout': { stsz: good.stsz, stco: good.stco }
  };
  for (const [name, tables] of Object.entries(cases)) {
    const input = build(tables);
    const { plan, output } = await clean(input);
    assert.equal(plan.status, 'failed', name);
    assert.ok(output.equals(input), name);
  }
});

test('the same place named twice is still removed, not given up on', async () => {
  const twice = keyedMeta([['com.apple.quicktime.location.ISO6709', PLACE], ['x', 'kept']]);
  const second = twice.lastIndexOf(u32(2)); // the second value points at the first key too
  u32(1).copy(twice, second);
  const point = ascii(PLACE);
  const at = ftyp.length + 8 + picture.length;
  const input = Buffer.concat([
    ftyp,
    box('mdat', picture, point, point),
    box('moov', track('vide', 'avc1', [4], ftyp.length + 8), twice,
      track('meta', 'gpmd', [point.length, point.length], at),
      track('meta', 'gpmd', [point.length], at + 5),
      track('meta', 'camm', [point.length], at))
  ]);
  const { plan, output } = await clean(input);
  assert.equal(plan.status, 'removed');
  assert.ok(!output.includes(ascii('140.0000')));
  assert.ok(output.includes(picture));
  assert.equal(output.length, input.length);
  for (let i = 1; i < plan.patches.length; i++) {
    assert.ok(plan.patches[i].start >= plan.patches[i - 1].end);
  }
});

test('a file made of endless tiny boxes neither freezes the page nor changes', async () => {
  const tiny = box('free');
  const input = Buffer.concat([ftyp, ...Array.from({ length: 1 << 18 }, () => tiny), box('mdat', picture)]);
  let last = performance.now();
  let longest = 0;
  const timer = setInterval(() => {
    longest = Math.max(longest, performance.now() - last);
    last = performance.now();
  }, 1);
  const plan = await planVideoLocationRemoval(new File([new Uint8Array(input)], 'clip.mp4'));
  clearInterval(timer);
  assert.deepEqual([plan.status, plan.patches], ['failed', []]);
  assert.ok(longest > 0 && longest < 250, `held the page for ${longest} ms`);
});

test('thousands of large pieces cost a few bytes each', async () => {
  const pieces = 2000;
  const piece = 2 * 1024 * 1024;
  const header = Buffer.concat([u32(piece), ascii('mdat')]);
  const tail = box('moov', track('vide', 'avc1'), keyedMeta([['com.apple.quicktime.location.ISO6709', PLACE]]));
  const tailAt = ftyp.length + pieces * piece;
  let bytesRead = 0;
  const { patches, complete } = await findVideoLocationPatches({
    size: tailAt + tail.length,
    read: async (start, end) => {
      bytesRead += end - start;
      const out = Buffer.alloc(end - start);
      const put = (bytes: Buffer, at: number) => {
        if (at < end && at + bytes.length > start) {
          bytes.copy(out, Math.max(0, at - start), Math.max(0, start - at));
        }
      };
      put(ftyp, 0);
      const near = Math.max(0, Math.floor((start - ftyp.length) / piece));
      for (const index of [near, near + 1]) {
        if (index < pieces) put(header, ftyp.length + index * piece);
      }
      put(tail, tailAt);
      return new Uint8Array(out);
    }
  });
  assert.ok(complete && patches.length > 0);
  assert.ok(bytesRead < 1024 * 1024, `${bytesRead} bytes read`);
});

test('user data, metadata and XML that describe the whole file are covered', async () => {
  const xml = box('xml ', u32(0), ascii('<rdf exif:GPSLatitude="0,140.0000N"/>'));
  const cases: Record<string, Buffer[]> = {
    'file user data': [box('udta', box('\xa9xyz', ascii(PLACE)))],
    'file metadata': [keyedMeta([['com.apple.quicktime.location.ISO6709', PLACE]], { full: true })],
    'file metadata, XML': [box('meta', u32(0), handler('mp7t'), xml)]
  };
  for (const [name, tags] of Object.entries(cases)) {
    const { plan, output } = await clean(
      Buffer.concat([ftyp, ...tags, box('moov', track('vide', 'avc1')), box('mdat', picture)])
    );
    assert.equal(plan.status, 'removed', name);
    assert.ok(!output.includes(ascii('140.0000')), name);
    assert.ok(output.includes(picture), name);
  }
  const inMovie = await clean(
    Buffer.concat([ftyp, box('moov', track('vide', 'avc1'), box('meta', u32(0), handler('mp7t'), xml)), box('mdat', picture)])
  );
  assert.equal(inMovie.plan.status, 'removed');
  assert.ok(!inMovie.output.includes(ascii('140.0000')));
});

test('a GPS track kept in fragments is reported as not fully checked, never clean', async () => {
  const tag = keyedMeta([['com.apple.quicktime.location.ISO6709', PLACE]]);
  const build = (kind: string, format: string, ...more: Buffer[]) =>
    Buffer.concat([
      ftyp,
      box('moov', track('vide', 'avc1', []), track(kind, format, []), box('mvex', box('trex', u32(0, 2, 1, 0, 0, 0))), ...more),
      box('moof', box('mfhd', u32(0, 1))),
      box('mdat', picture, ascii(PLACE))
    ]);
  const alone = build('meta', 'gpmd');
  const { plan, output } = await clean(alone);
  assert.equal(plan.status, 'failed');
  assert.ok(output.equals(alone));
  const tagged = await clean(build('meta', 'gpmd', tag));
  assert.equal(tagged.plan.status, 'failed');
  assert.equal(tagged.output.toString('latin1').split('140.0000').length, 2); // the tag went, the track stayed
  assert.equal((await clean(build('soun', 'mp4a'))).plan.status, 'clean');
});

test('cut short keys and very long text are reported as not fully checked', async () => {
  const movie = (...tags: Buffer[]) => Buffer.concat([ftyp, box('moov', track('vide', 'avc1'), ...tags), box('mdat', picture)]);
  const key = Buffer.concat([u32(12), ascii('mdta'), ascii('make')]);
  const cases: Record<string, Buffer> = {
    'empty keys': movie(box('meta', handler('mdta'), box('keys', u32(0)))),
    'fewer keys than named': movie(box('meta', handler('mdta'), box('keys', u32(0, 2), key))),
    'long XMP': movie(box('uuid', Buffer.alloc(1024 * 1024 + 1, 0x20), ascii(PLACE))),
    'long user data': movie(box('udta', box('note', Buffer.alloc(1024 * 1024 + 1, 0x20), ascii(PLACE))))
  };
  for (const [name, input] of Object.entries(cases)) {
    const plan = await planVideoLocationRemoval(new File([new Uint8Array(input)], 'clip.mp4'));
    assert.deepEqual([plan.status, plan.patches], ['failed', []], name);
  }
  // it does not stop a GPS track from being blanked
  const point = ascii(PLACE);
  const { plan, output } = await clean(Buffer.concat([
    ftyp,
    box('mdat', picture, point),
    box('moov', track('vide', 'avc1', [4], ftyp.length + 8), track('meta', 'gpmd', [point.length], ftyp.length + 8 + picture.length)),
    box('free', Buffer.alloc(1024 * 1024 + 1))
  ]), 'clip.mp4');
  assert.equal(plan.status, 'failed');
  assert.ok(!output.includes(ascii('140.0000')));
});

test('a place split into endless pieces is left alone, a real one per frame is not', async () => {
  // picture and place in turns, every place `gap` bytes after the last
  const build = (pieces: number, gap: number) => {
    const at = ftyp.length + 8;
    const chunks = (first: number) => u32(0, pieces, ...Array.from({ length: pieces }, (_, i) => first + i * gap));
    const spread = (kind: string, format: string, first: number, size: number) =>
      box('trak', box('mdia', handler(kind), box('minf', box('stbl',
        box('stsd', u32(0, 1), box(format, Buffer.alloc(8))),
        box('stsz', u32(0, size, pieces)),
        box('stsc', u32(0, 1, 1, 1, 1)),
        box('stco', chunks(first))
      ))));
    return Buffer.concat([
      ftyp,
      box('mdat', Buffer.alloc(pieces * gap, 1)),
      box('moov', spread('vide', 'avc1', at, 1), spread('meta', 'gpmd', at + 1, 1),
        box('udta', box('\xa9xyz', ascii(PLACE))))
    ]);
  };
  const plan = (bytes: Buffer) => planVideoLocationRemoval(new File([new Uint8Array(bytes)], 'clip.mp4'));
  const crafted = await plan(build(100_000, 2));
  assert.equal(crafted.status, 'failed');
  assert.ok(crafted.patches.length <= 2, 'only the ordinary tag');
  const real = await plan(build(6000, 2000)); // 100 seconds at 60 frames, a low bit rate
  assert.equal(real.status, 'removed');
  assert.ok(real.patches.length >= 6000);
  const tags = Array.from({ length: 6000 }, () => box('uuid', ascii(PLACE)));
  const many = await plan(Buffer.concat([ftyp, box('moov', track('vide', 'avc1')), ...tags]));
  assert.deepEqual([many.status, many.patches], ['failed', []]);
});

test('a file without a place is sent byte for byte', async () => {
  const input = Buffer.concat([ftyp, box('mdat', picture), box('moov', track('vide', 'hvc1'), box('udta', u32(0)))]);
  const { plan, output } = await clean(input);
  assert.equal(plan.status, 'clean');
  assert.deepEqual(plan.patches, []);
  assert.ok(output.equals(input));
});

test('damaged, cut off and other files still upload unchanged', async () => {
  for (const [bytes, status] of [
    [Buffer.from('not a video at all, just text'), 'failed'],
    [Buffer.concat([ftyp, u32(4000), ascii('moov')]), 'failed'],
    [Buffer.concat([ftyp, box('mdat', picture)]), 'failed'],
    [Buffer.alloc(0), 'failed']
  ] as const) {
    const { plan, output } = await clean(bytes);
    assert.equal(plan.status, status);
    assert.ok(output.equals(bytes));
  }
  assert.equal((await planVideoLocationRemoval(new File(['x'], 'a.mkv'))).status, 'not_covered');
  assert.equal((await planVideoLocationRemoval(new File(['x'], 'a.pdf'))).status, 'not_video');
});

test('one damaged section does not hide the place in another', async () => {
  const input = Buffer.concat([
    ftyp,
    box('moov', box('udta', u32(9999), ascii('junk')), keyedMeta([['com.apple.quicktime.location.ISO6709', PLACE]])),
    box('mdat', picture)
  ]);
  const { plan, output } = await clean(input);
  assert.equal(plan.status, 'failed');
  assert.ok(!output.includes(ascii('140.0000')));
});

test('a 6 GB file is read a few kilobytes at a time', async () => {
  const gigabytes = 6 * 1024 ** 3;
  const head = Buffer.concat([ftyp, u32(1), ascii('mdat'), u32(Math.floor((gigabytes + 16) / 2 ** 32), (gigabytes + 16) % 2 ** 32)]);
  const tail = box('moov', track('vide', 'avc1'), keyedMeta([['com.apple.quicktime.location.ISO6709', PLACE]]));
  const tailAt = head.length + gigabytes;
  let bytesRead = 0;
  const { patches, complete } = await findVideoLocationPatches({
    size: tailAt + tail.length,
    read: async (start, end) => {
      bytesRead += end - start;
      const out = new Uint8Array(end - start);
      for (const [bytes, at] of [[head, 0], [tail, tailAt]] as const) {
        const from = Math.max(start, at);
        const to = Math.min(end, at + bytes.length);
        if (to > from) out.set(bytes.subarray(from - at, to - at), from - start);
      }
      return out;
    }
  });
  assert.ok(complete);
  assert.ok(patches.length > 0 && patches.every((patch) => patch.start > tailAt));
  assert.ok(bytesRead < 512 * 1024, `${bytesRead} bytes read`);
});

test('the codec is named from the same reader', async () => {
  const make = (format: string) => new Blob([new Uint8Array(Buffer.concat([ftyp, box('mdat', picture), box('moov', track('soun', 'mp4a'), track('vide', format))]))]);
  assert.equal(await readMp4VideoCodec(blobByteSource(make('hvc1'))), 'hevc');
  assert.equal(await readMp4VideoCodec(blobByteSource(make('avc1'))), 'h264');
  assert.equal(await readMp4VideoCodec(blobByteSource(new Blob(['nothing here at all']))), '');
});
