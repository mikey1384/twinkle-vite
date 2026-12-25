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
    box('moov', track('vide', 'avc1'), track('meta', 'gpmd', points.map((p) => p.length), at))
  ]);
  const { plan, output } = await clean(input);
  assert.equal(plan.status, 'removed');
  assert.ok(!output.includes(ascii('140.0000')));
  assert.equal(output.indexOf(picture), ftyp.length + 8);
  assert.ok(output.lastIndexOf(picture) > at);
  assert.equal(output.length, input.length);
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
