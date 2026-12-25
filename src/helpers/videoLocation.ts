// Phones write the place a video was filmed into the file. Attachments are
// served exactly as uploaded, so anyone with the link could read it. Before an
// upload we find those tags and overwrite them in place: the file keeps its
// exact size, picture, sound and rotation, and nothing is re-encoded.
//
// Best effort by design: whatever cannot be read is uploaded as it was, and
// only the fact that it could not be read is reported, never a value.
//
// Covered: MP4/MOV/M4V/3GP, wherever phones, cameras and drones put it: the
// ©xyz / loci / GPS user-data tags, QuickTime and iTunes metadata keys, XMP
// blocks, and separate timed GPS tracks. It is the same list the cleanup of
// already stored videos uses.
// Not covered: MKV, WebM, AVI, WMV and fragmented timed GPS tracks.

import {
  blobByteSource,
  isMp4Header,
  latin1,
  Mp4Reader,
  uint32,
  type ByteSource,
  type Mp4Box
} from './mp4Boxes';

const COVERED_EXTENSIONS = ['mp4', 'mov', 'm4v', '3gp', '3g2', 'qt'];
const OTHER_VIDEO_EXTENSIONS = ['mkv', 'webm', 'avi', 'wmv'];

const ISO6709 =
  /[+-]\d{2,6}(?:\.\d+)?[+-]\d{3,7}(?:\.\d+)?(?:[+-]\d+(?:\.\d+)?)?(?:CRS\w+)?\//;
const LOCATION_KEY =
  /location|gps|geo(?!metry)|latitude|longitude|iso6709|\bxyz\b|©xyz/i;
const XMP_LOCATION =
  /exif(?:EX)?:GPS\w+|photoshop:(?:City|State|Country)|Iptc4xmp\w+:(?:Location|City|CountryName|Sublocation|ProvinceState)|drone-dji:Gps\w+|GPSL(?:at|ong)itude/i;
const NMEA = /freeGPS|\$G[PN](?:RMC|GGA)/;
const LOCATION_ATOMS = new Set(['\xa9xyz', 'loci', 'GPS ', 'gps ', 'GPMF']);
const TIMED_LOCATION_FORMATS = new Set([
  'gpmd',
  'camm',
  'rtmd',
  'djmd',
  'dbgi',
  'nmea',
  'gps ',
  'mett',
  'metx'
]);
const MAX_TEXT_BYTES = 1024 * 1024;
const MAX_TIMED_SAMPLES = 400_000;

// One overwrite: `fill` repeats a byte, `text` writes these exact characters.
export interface BytePatch {
  start: number;
  end: number;
  fill?: number;
  text?: string;
}

export type VideoLocationStatus =
  | 'not_video'
  | 'not_covered'
  | 'clean'
  | 'removed'
  | 'failed';

export interface VideoLocationPlan {
  status: VideoLocationStatus;
  patches: BytePatch[];
  extension: string;
}

export async function planVideoLocationRemoval(
  file: Blob & { name?: string },
  fileName = file.name || ''
): Promise<VideoLocationPlan> {
  const extension = extensionOf(fileName);
  const looksLikeVideo =
    COVERED_EXTENSIONS.includes(extension) ||
    /^video\/(mp4|quicktime|x-m4v|3gpp2?)/.test(file.type || '');
  if (!looksLikeVideo) {
    return {
      status: OTHER_VIDEO_EXTENSIONS.includes(extension)
        ? 'not_covered'
        : 'not_video',
      patches: [],
      extension
    };
  }
  try {
    const { patches, complete } = await findVideoLocationPatches(
      blobByteSource(file)
    );
    return {
      // Tags found before a damaged part are still removed; the file as a
      // whole is counted as one we could not fully read.
      status: !complete ? 'failed' : patches.length ? 'removed' : 'clean',
      patches,
      extension
    };
  } catch {
    return { status: 'failed', patches: [], extension };
  }
}

// The bytes [start, end) of the file with every overwrite applied. A range no
// tag touches is the plain slice, so an ordinary part costs nothing extra.
export function sliceWithPatches(
  file: Blob,
  start: number,
  end: number,
  patches: BytePatch[]
): Blob {
  const touching = patches.filter(
    (patch) => patch.start < end && patch.end > start
  );
  if (!touching.length) return file.slice(start, end);
  const parts: BlobPart[] = [];
  let offset = start;
  for (const patch of touching) {
    const from = Math.max(patch.start, start);
    const to = Math.min(patch.end, end);
    if (from > offset) parts.push(file.slice(offset, from));
    parts.push(patchBytes(patch, from, to));
    offset = to;
  }
  if (offset < end) parts.push(file.slice(offset, end));
  return new Blob(parts, { type: file.type });
}

function patchBytes({ start, fill = 0, text }: BytePatch, from: number, to: number) {
  const bytes = new Uint8Array(to - from).fill(fill);
  if (text !== undefined) {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = text.charCodeAt(from - start + i);
    }
  }
  return bytes;
}

export async function findVideoLocationPatches(
  source: ByteSource
): Promise<{ patches: BytePatch[]; complete: boolean }> {
  const reader = new Mp4Reader(source);
  if (!isMp4Header(await reader.read(0, 16))) throw new Error('not_mp4');
  const patches: BytePatch[] = [];
  let complete = true;
  let hasMovie = false;
  // One damaged section must not hide the tags in the others.
  const attempt = async (scan: (out: BytePatch[]) => Promise<void>) => {
    const found: BytePatch[] = [];
    try {
      await scan(found);
    } catch {
      complete = false;
    }
    patches.push(...found);
  };
  await attempt(async () => {
    for await (const box of reader.boxes(0, reader.size)) {
      if (box.type !== 'moov') {
        await attempt((out) => scanLooseBox(reader, box, out));
        continue;
      }
      hasMovie = true;
      for await (const child of reader.boxes(box.body, box.end)) {
        await attempt((out) => scanMovieChild(reader, child, out));
      }
    }
  });
  return { patches: mergePatches(patches), complete: complete && hasMovie };
}

async function scanMovieChild(
  reader: Mp4Reader,
  box: Mp4Box,
  out: BytePatch[]
) {
  if (box.type === 'udta') await scanUserData(reader, box, out);
  else if (box.type === 'meta') await scanMetadata(reader, box, out);
  else if (box.type === 'trak') await scanTrack(reader, box, out);
  else await scanLooseBox(reader, box, out);
}

// Boxes that are not part of the picture or sound: XMP blocks and the padding
// some cameras hide GPS lines in.
async function scanLooseBox(
  reader: Mp4Reader,
  box: Mp4Box,
  out: BytePatch[]
) {
  if (!['uuid', 'XMP_', 'free', 'skip'].includes(box.type)) return;
  if (await hasLocationText(reader, box)) {
    out.push({ start: box.body, end: box.end, fill: 0 });
    if (box.type === 'uuid' || box.type === 'XMP_') out.push(asPadding(box));
  }
}

async function scanUserData(
  reader: Mp4Reader,
  userData: Mp4Box,
  out: BytePatch[]
) {
  for await (const box of reader.boxes(userData.body, userData.end)) {
    if (box.type === 'meta') {
      await scanMetadata(reader, box, out);
    } else if (LOCATION_ATOMS.has(box.type)) {
      out.push(asPadding(box), { start: box.body, end: box.end, fill: 0 });
    } else if (await hasLocationText(reader, box)) {
      out.push({ start: box.body, end: box.end, fill: 0 }, asPadding(box));
    }
  }
}

async function scanMetadata(
  reader: Mp4Reader,
  metadata: Mp4Box,
  out: BytePatch[]
) {
  const head = await reader.read(metadata.body, 8);
  if (head.length < 8) return;
  // An MP4 'meta' box has four extra bytes before its children; MOV's has none.
  const start = metadata.body + (latin1(head, 4, 8) === 'hdlr' ? 0 : 4);
  let handler = '';
  let list: Mp4Box | null = null;
  const keys: { name: string; start: number; end: number }[] = [];
  for await (const box of reader.boxes(start, metadata.end)) {
    if (box.type === 'hdlr') {
      handler = latin1(await reader.read(box.body + 8, 4));
    } else if (box.type === 'keys') {
      if (box.end - box.body > MAX_TEXT_BYTES) throw new Error('bad_keys');
      const bytes = await reader.read(box.body, box.end - box.body);
      const count = uint32(bytes, 4);
      let offset = 8;
      for (let i = 0; i < count && offset + 8 <= bytes.length; i++) {
        const length = uint32(bytes, offset);
        if (length < 8 || offset + length > bytes.length) {
          throw new Error('bad_keys');
        }
        keys.push({
          name: latin1(bytes, offset + 8, offset + length),
          start: box.body + offset + 8,
          end: box.body + offset + length
        });
        offset += length;
      }
    } else if (box.type === 'ilst') {
      list = box;
    } else {
      await scanLooseBox(reader, box, out);
    }
  }
  if (!list) return;
  for await (const item of reader.boxes(list.body, list.end)) {
    const index = uint32(await reader.read(item.start + 4, 4), 0);
    const key = handler === 'mdta' ? keys[index - 1] : undefined;
    let name = key ? key.name : item.type;
    let custom = false;
    const values: Mp4Box[] = [];
    for await (const child of reader.boxes(item.body, item.end)) {
      if (child.type === 'data') values.push(child);
      if (child.type === 'name') {
        custom = true;
        name += `:${latin1(
          await reader.read(child.body + 4, Math.min(256, child.end - child.body - 4))
        )}`;
      }
    }
    const named = LOCATION_KEY.test(name);
    if (
      !named &&
      (item.type === 'covr' || !(await hasLocationText(reader, item)))
    ) {
      continue;
    }
    for (const value of values) {
      if (value.end - value.body <= 8) continue;
      const isText =
        (uint32(await reader.read(value.body, 4), 0) & 0xffffff) === 1;
      out.push({
        start: value.body + 8,
        end: value.end,
        fill: isText ? 0x20 : 0
      });
    }
    if (!named) continue;
    if (key) {
      const length = key.end - key.start;
      out.push({
        start: key.start,
        end: key.end,
        text: 'removed'.slice(0, length).padEnd(length, '.')
      });
    } else if (!custom) {
      out.push(asPadding(item));
    }
  }
}

async function scanTrack(reader: Mp4Reader, track: Mp4Box, out: BytePatch[]) {
  let media: Mp4Box | null = null;
  for await (const box of reader.boxes(track.body, track.end)) {
    if (box.type === 'mdia') media = box;
    else if (box.type === 'udta') await scanUserData(reader, box, out);
    else if (box.type === 'meta') await scanMetadata(reader, box, out);
  }
  if (!media) return;
  let handler = '';
  let info: Mp4Box | null = null;
  for await (const box of reader.boxes(media.body, media.end)) {
    if (box.type === 'hdlr') {
      handler = latin1(await reader.read(box.body + 8, 4));
    } else if (box.type === 'minf') {
      info = box;
    }
  }
  if (!info || ['vide', 'soun', 'hint', 'alis', ''].includes(handler)) return;
  for await (const box of reader.boxes(info.body, info.end)) {
    if (box.type !== 'stbl') continue;
    const tables = new Map<string, Mp4Box>();
    for await (const table of reader.boxes(box.body, box.end)) {
      tables.set(table.type, table);
    }
    const description = tables.get('stsd');
    if (!description) return;
    const bytes = await reader.read(
      description.body,
      Math.min(64 * 1024, description.end - description.body)
    );
    if (
      TIMED_LOCATION_FORMATS.has(latin1(bytes, 12, 16)) ||
      LOCATION_KEY.test(latin1(bytes))
    ) {
      await blankTrackSamples(reader, tables, out);
    }
  }
}

// A timed GPS track keeps its points among the picture and sound data, so its
// own samples are looked up and zeroed one by one.
async function blankTrackSamples(
  reader: Mp4Reader,
  tables: Map<string, Mp4Box>,
  out: BytePatch[]
) {
  const sizes = tables.get('stsz');
  const layout = tables.get('stsc');
  const chunks = tables.get('stco') || tables.get('co64');
  if (!sizes || !layout || !chunks) throw new Error('unsupported_track');
  const sizeHead = await reader.read(sizes.body, 12);
  const fixedSize = uint32(sizeHead, 4);
  const sampleCount = uint32(sizeHead, 8);
  if (sampleCount > MAX_TIMED_SAMPLES) throw new Error('track_too_long');
  const sizeTable = fixedSize
    ? null
    : await reader.read(sizes.body + 12, sampleCount * 4);
  const runs = await reader.read(layout.body + 8, layout.end - layout.body - 8);
  const wide = chunks.type === 'co64' ? 8 : 4;
  const chunkCount = uint32(await reader.read(chunks.body + 4, 4), 0);
  if (chunkCount > MAX_TIMED_SAMPLES) throw new Error('track_too_long');
  const offsets = await reader.read(chunks.body + 8, chunkCount * wide);
  let sample = 0;
  let run = 0;
  for (let chunk = 1; chunk <= chunkCount && sample < sampleCount; chunk++) {
    while ((run + 1) * 12 < runs.length && uint32(runs, (run + 1) * 12) <= chunk) {
      run++;
    }
    const at = (chunk - 1) * wide;
    const start =
      wide === 8
        ? uint32(offsets, at) * 2 ** 32 + uint32(offsets, at + 4)
        : uint32(offsets, at);
    let end = start;
    const perChunk = uint32(runs, run * 12 + 4);
    for (let i = 0; i < perChunk && sample < sampleCount; i++, sample++) {
      end += sizeTable ? uint32(sizeTable, sample * 4) : fixedSize;
    }
    if (end > reader.size) throw new Error('bad_track');
    if (end > start) out.push({ start, end, fill: 0 });
  }
}

async function hasLocationText(reader: Mp4Reader, box: Mp4Box) {
  const text = latin1(
    await reader.read(box.body, Math.min(MAX_TEXT_BYTES, box.end - box.body))
  );
  return ISO6709.test(text) || XMP_LOCATION.test(text) || NMEA.test(text);
}

// Renames a box to 'free', the standard "ignore this space" marker.
function asPadding(box: Mp4Box): BytePatch {
  return { start: box.start + 4, end: box.start + 8, text: 'free' };
}

function mergePatches(patches: BytePatch[]) {
  const sorted = [...patches].sort((a, b) => a.start - b.start);
  const merged: BytePatch[] = [];
  for (const patch of sorted) {
    if (patch.end <= patch.start) continue;
    const last = merged[merged.length - 1];
    if (last && patch.start < last.end) throw new Error('overlapping_tags');
    if (
      last &&
      last.end === patch.start &&
      last.text === undefined &&
      patch.text === undefined &&
      last.fill === patch.fill
    ) {
      last.end = patch.end;
    } else {
      merged.push({ ...patch });
    }
  }
  return merged;
}

function extensionOf(fileName: string) {
  const dot = fileName.lastIndexOf('.');
  return dot < 0 ? '' : fileName.slice(dot + 1).toLowerCase();
}
