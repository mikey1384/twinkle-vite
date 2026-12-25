// Small random-access reader for MP4/MOV ("ISO media") files. It only ever
// loads the few kilobytes it is asked about, so a multi-gigabyte video costs
// the same as a short one. Used to find location tags before an upload and to
// name the codec of a video that would not play.

const BLOCK_BYTES = 64 * 1024;
// A real file has a few hundred boxes, a long fragmented one some thousands.
const MAX_BOXES = 100_000;
// Past this, the next header is cheaper to fetch alone than with its block.
const SPARSE_BYTES = 4096;
const BUSY_MS = 12;

export interface ByteSource {
  size: number;
  read: (start: number, end: number) => Promise<Uint8Array>;
}

export interface Mp4Box {
  type: string;
  start: number;
  body: number;
  end: number;
}

export function blobByteSource(blob: Blob): ByteSource {
  return {
    size: blob.size,
    read: async (start, end) =>
      new Uint8Array(await blob.slice(start, end).arrayBuffer())
  };
}

export class Mp4Reader {
  readonly size: number;
  private source: ByteSource;
  private blocks = new Map<number, Uint8Array>();
  private maxBytes: number;
  private bytesRead = 0;
  private boxesSeen = 0;
  private busySince = now();

  constructor(source: ByteSource, { maxBytes = 64 * 1024 * 1024 } = {}) {
    this.source = source;
    this.size = source.size;
    this.maxBytes = maxBytes;
  }

  async read(start: number, length: number): Promise<Uint8Array> {
    const end = Math.min(this.size, start + length);
    if (start < 0 || end <= start) return new Uint8Array(0);
    const result = new Uint8Array(end - start);
    const first = Math.floor(start / BLOCK_BYTES);
    const last = Math.floor((end - 1) / BLOCK_BYTES);
    for (let index = first; index <= last; index++) {
      const block = await this.block(index);
      const blockStart = index * BLOCK_BYTES;
      const from = Math.max(start, blockStart);
      const to = Math.min(end, blockStart + block.length);
      if (to <= from) throw new Error('short_read');
      result.set(
        block.subarray(from - blockStart, to - blockStart),
        from - start
      );
    }
    return result;
  }

  // Hands the thread back now and then, so a crafted or very long file never
  // freezes the page while it is looked at.
  async breathe() {
    if (now() - this.busySince < BUSY_MS) return;
    await new Promise((resolve) => setTimeout(resolve, 0));
    this.busySince = now();
  }

  // Far-apart headers are fetched on their own: some screen recorders write
  // thousands of boxes of a few kilobytes.
  private async header(offset: number, farFromLast: boolean) {
    const end = Math.min(this.size, offset + 16);
    if (
      !farFromLast ||
      this.blocks.has(Math.floor(offset / BLOCK_BYTES)) ||
      end <= offset
    ) {
      return this.read(offset, 16);
    }
    this.count(end - offset);
    return this.source.read(offset, end);
  }

  private count(bytes: number) {
    this.bytesRead += bytes;
    if (this.bytesRead > this.maxBytes) throw new Error('read_limit');
  }

  private async block(index: number) {
    const cached = this.blocks.get(index);
    if (cached) return cached;
    const start = index * BLOCK_BYTES;
    const end = Math.min(this.size, start + BLOCK_BYTES);
    this.count(end - start);
    const block = await this.source.read(start, end);
    // Keep a few recent blocks: headers are read in order.
    if (this.blocks.size >= 32) {
      this.blocks.delete(this.blocks.keys().next().value!);
    }
    this.blocks.set(index, block);
    return block;
  }

  // Yields the boxes between start and end. Throws on a malformed length so a
  // caller never acts on offsets it cannot trust.
  async *boxes(start: number, end: number): AsyncGenerator<Mp4Box> {
    let offset = start;
    let farFromLast = false;
    while (offset + 8 <= end) {
      if (++this.boxesSeen > MAX_BOXES) throw new Error('too_many_boxes');
      await this.breathe();
      const header = await this.header(offset, farFromLast);
      let size = uint32(header, 0);
      const type = latin1(header, 4, 8);
      let headerBytes = 8;
      if (size === 0 && uint32(header, 4) === 0) return; // list terminator
      if (size === 1) {
        if (header.length < 16) throw new Error('bad_box');
        size = uint32(header, 8) * 2 ** 32 + uint32(header, 12);
        headerBytes = 16;
      } else if (size === 0) {
        size = end - offset;
      }
      if (size < headerBytes || offset + size > end) {
        throw new Error('bad_box');
      }
      yield {
        type,
        start: offset,
        body: offset + headerBytes,
        end: offset + size
      };
      offset += size;
      farFromLast = size > SPARSE_BYTES;
    }
  }
}

function now() {
  return performance.now();
}

export function uint32(bytes: Uint8Array, offset: number) {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

export function latin1(bytes: Uint8Array, start = 0, end = bytes.length) {
  let text = '';
  for (let i = start; i < end && i < bytes.length; i++) {
    text += String.fromCharCode(bytes[i]);
  }
  return text;
}

export function isMp4Header(header: Uint8Array) {
  return /^(ftyp|moov|mdat|wide|free|skip|pnot|uuid|styp)$/.test(
    latin1(header, 4, 8)
  );
}

const CODEC_LABELS: Record<string, string> = {
  avc1: 'h264',
  avc3: 'h264',
  hvc1: 'hevc',
  hev1: 'hevc',
  dvh1: 'hevc',
  dvhe: 'hevc',
  av01: 'av1',
  vp09: 'vp9',
  mp4v: 'mpeg4',
  apcn: 'prores',
  apch: 'prores',
  apcs: 'prores',
  ap4h: 'prores'
};

// The picture codec of an MP4/MOV, '' when it cannot be told.
export async function readMp4VideoCodec(source: ByteSource): Promise<string> {
  const reader = new Mp4Reader(source, { maxBytes: 4 * 1024 * 1024 });
  if (!isMp4Header(await reader.read(0, 16))) return '';
  const moov = await find(reader, 0, reader.size, 'moov');
  if (!moov) return '';
  for await (const track of reader.boxes(moov.body, moov.end)) {
    if (track.type !== 'trak') continue;
    const mdia = await find(reader, track.body, track.end, 'mdia');
    if (!mdia) continue;
    const handler = await find(reader, mdia.body, mdia.end, 'hdlr');
    if (!handler || latin1(await reader.read(handler.body + 8, 4)) !== 'vide') {
      continue;
    }
    const minf = await find(reader, mdia.body, mdia.end, 'minf');
    const stbl = minf && (await find(reader, minf.body, minf.end, 'stbl'));
    const stsd = stbl && (await find(reader, stbl.body, stbl.end, 'stsd'));
    if (!stsd) return '';
    const format = latin1(await reader.read(stsd.body + 12, 4));
    return CODEC_LABELS[format] || 'other';
  }
  return '';
}

async function find(
  reader: Mp4Reader,
  start: number,
  end: number,
  type: string
) {
  for await (const box of reader.boxes(start, end)) {
    if (box.type === type) return box;
  }
  return null;
}
