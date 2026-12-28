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
// Not covered: MKV, WebM, AVI, WMV, and GPS tracks of fragmented files, which
// are reported as not fully checked.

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
const MAX_SAMPLES = 2_000_000;
// A file with a place beside every single frame has some hundred pieces in one
// upload part. Past these a crafted file could tie up the browser.
const MAX_PATCHES = 200_000;
const MAX_NEARBY_PATCHES = 5000;
const NEARBY_BYTES = 5 * 1024 * 1024;

// One overwrite: `fill` repeats a byte, `text` writes these exact characters.
export interface BytePatch {
  start: number;
  end: number;
  fill?: number;
  text?: string;
}

interface ByteRange {
  start: number;
  end: number;
}

interface Findings {
  patches: BytePatch[];
  // Something was too long or cut short, so a place may still be in it.
  unread: boolean;
}

// What the tracks of one file say about where their samples are.
interface TrackSamples {
  places: Map<string, Mp4Box>[];
  media: Map<string, Mp4Box>[];
}

export type VideoLocationStatus =
  'not_video' | 'not_covered' | 'clean' | 'removed' | 'failed';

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

function patchBytes(
  { start, fill = 0, text }: BytePatch,
  from: number,
  to: number
) {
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
  const tracks: TrackSamples = { places: [], media: [] };
  const soundAndPicture: ByteRange[] = [];
  let complete = true;
  let unread = false;
  let hasMovie = false;
  let hasFragments = false;
  // One damaged section must not hide the tags in the others.
  const attempt = async (scan: (out: Findings) => Promise<void>) => {
    const found: Findings = { patches: [], unread: false };
    try {
      await scan(found);
    } catch {
      complete = false;
    }
    for (const patch of found.patches) patches.push(patch);
    unread ||= found.unread;
  };
  await attempt(async () => {
    for await (const box of reader.boxes(0, reader.size)) {
      if (box.type === 'mdat') {
        soundAndPicture.push({ start: box.body, end: box.end });
      } else if (box.type !== 'moov') {
        hasFragments ||= box.type === 'moof';
        await attempt((out) => scanTagBox(reader, box, out));
      } else {
        hasMovie = true;
        for await (const child of reader.boxes(box.body, box.end)) {
          await attempt((out) => scanMovieChild(reader, child, out, tracks));
        }
      }
    }
  });
  if (tracks.places.length && hasFragments) {
    // The points are listed piece by piece through the file; not followed here.
    unread = true;
  } else if (tracks.places.length && complete) {
    // With any part damaged, what those samples share is unknown: leave them.
    await attempt((out) =>
      blankTimedPlaces(reader, tracks, soundAndPicture, out)
    );
  }
  const merged = mergePatches(patches);
  checkPatchCount(merged);
  return { patches: merged, complete: complete && hasMovie && !unread };
}

async function scanMovieChild(
  reader: Mp4Reader,
  box: Mp4Box,
  out: Findings,
  tracks: TrackSamples
) {
  if (box.type === 'trak') await scanTrack(reader, box, out, tracks);
  else await scanTagBox(reader, box, out);
}

// User data and metadata can describe the whole file as well as the movie.
async function scanTagBox(reader: Mp4Reader, box: Mp4Box, out: Findings) {
  if (box.type === 'udta') await scanUserData(reader, box, out);
  else if (box.type === 'meta') await scanMetadata(reader, box, out);
  else await scanLooseBox(reader, box, out);
}

const TEXT_BOXES = ['uuid', 'XMP_', 'xml ', 'bxml'];
const PADDING_BOXES = ['free', 'skip'];

// Boxes that are not part of the picture or sound: XMP blocks and the padding
// some cameras hide GPS lines in.
async function scanLooseBox(reader: Mp4Reader, box: Mp4Box, out: Findings) {
  const isText = TEXT_BOXES.includes(box.type);
  if (!isText && !PADDING_BOXES.includes(box.type)) return;
  if (await hasLocationText(reader, box, out)) {
    out.patches.push({ start: box.body, end: box.end, fill: 0 });
    if (isText) out.patches.push(asPadding(box));
  }
}

async function scanUserData(
  reader: Mp4Reader,
  userData: Mp4Box,
  out: Findings
) {
  for await (const box of reader.boxes(userData.body, userData.end)) {
    if (box.type === 'meta') {
      await scanMetadata(reader, box, out);
    } else if (LOCATION_ATOMS.has(box.type)) {
      out.patches.push(asPadding(box), { start: box.body, end: box.end, fill: 0 });
    } else if (await hasLocationText(reader, box, out)) {
      out.patches.push({ start: box.body, end: box.end, fill: 0 }, asPadding(box));
    }
  }
}

async function scanMetadata(
  reader: Mp4Reader,
  metadata: Mp4Box,
  out: Findings
) {
  const head = await reader.read(metadata.body, 8);
  if (head.length < 8) return;
  // An MP4 'meta' box has four extra bytes before its children; MOV's has none.
  const start = metadata.body + (latin1(head, 4, 8) === 'hdlr' ? 0 : 4);
  let handler = '';
  let list: Mp4Box | null = null;
  const keys: { isPlace: boolean; start: number; end: number }[] = [];
  for await (const box of reader.boxes(start, metadata.end)) {
    if (box.type === 'hdlr') {
      handler = latin1(await reader.read(box.body + 8, 4));
    } else if (box.type === 'keys') {
      if (box.end - box.body > MAX_TEXT_BYTES) throw new Error('bad_keys');
      const bytes = await reader.read(box.body, box.end - box.body);
      if (bytes.length < 8) {
        out.unread = true;
        continue;
      }
      const count = uint32(bytes, 4);
      let offset = 8;
      for (let i = 0; i < count && offset + 8 <= bytes.length; i++) {
        const length = uint32(bytes, offset);
        if (length < 8 || offset + length > bytes.length) {
          throw new Error('bad_keys');
        }
        keys.push({
          isPlace: LOCATION_KEY.test(
            latin1(bytes, offset + 8, offset + length)
          ),
          start: box.body + offset + 8,
          end: box.body + offset + length
        });
        offset += length;
      }
      if (keys.length < count) out.unread = true;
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
    let named = key ? key.isPlace : LOCATION_KEY.test(item.type);
    let custom = false;
    const values: Mp4Box[] = [];
    for await (const child of reader.boxes(item.body, item.end)) {
      if (child.type === 'data') values.push(child);
      if (child.type === 'name') {
        custom = true;
        named ||= LOCATION_KEY.test(
          latin1(
            await reader.read(
              child.body + 4,
              Math.min(256, child.end - child.body - 4)
            )
          )
        );
      }
    }
    if (
      !named &&
      (item.type === 'covr' || !(await hasLocationText(reader, item, out)))
    ) {
      continue;
    }
    for (const value of values) {
      if (value.end - value.body <= 8) continue;
      const isText =
        (uint32(await reader.read(value.body, 4), 0) & 0xffffff) === 1;
      out.patches.push({
        start: value.body + 8,
        end: value.end,
        fill: isText ? 0x20 : 0
      });
    }
    if (!named) continue;
    if (key) {
      const length = key.end - key.start;
      out.patches.push({
        start: key.start,
        end: key.end,
        text: 'removed'.slice(0, length).padEnd(length, '.')
      });
    } else if (!custom) {
      out.patches.push(asPadding(item));
    }
  }
}

async function scanTrack(
  reader: Mp4Reader,
  track: Mp4Box,
  out: Findings,
  tracks: TrackSamples
) {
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
  if (!info || ['hint', 'alis', ''].includes(handler)) return;
  for await (const box of reader.boxes(info.body, info.end)) {
    if (box.type !== 'stbl') continue;
    const tables = new Map<string, Mp4Box>();
    for await (const table of reader.boxes(box.body, box.end)) {
      tables.set(table.type, table);
    }
    if (handler === 'vide' || handler === 'soun') {
      tracks.media.push(tables);
      return;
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
      tracks.places.push(tables);
    }
  }
}

// A timed GPS track keeps its points among the picture and sound data, so its
// samples are looked up and zeroed. A wrong table here could wipe the picture,
// so it is all or nothing: every range must lie inside the media data and away
// from every picture and sound sample, or the file is sent as it is.
async function blankTimedPlaces(
  reader: Mp4Reader,
  tracks: TrackSamples,
  mediaData: ByteRange[],
  out: Findings
) {
  const places: BytePatch[] = [];
  for (const tables of tracks.places) {
    await eachSampleRange(reader, tables, (start, end) => {
      const home = lastStartingBy(mediaData, start);
      if (!home || end > home.end) throw new Error('outside_media_data');
      places.push({ start, end, fill: 0 });
      if (places.length > MAX_PATCHES) throw new Error('too_many_pieces');
    });
  }
  const blanks = mergePatches(places);
  checkPatchCount(blanks);
  for (const tables of tracks.media) {
    await eachSampleRange(reader, tables, (start, end) => {
      const near = lastStartingBy(blanks, end - 1);
      if (near && near.end > start) throw new Error('shared_samples');
    });
  }
  for (const blank of blanks) out.patches.push(blank);
}

// patches: sorted. Each becomes a piece of its own in the upload part it is in.
function checkPatchCount(patches: BytePatch[]) {
  if (patches.length > MAX_PATCHES) throw new Error('too_many_pieces');
  for (let i = MAX_NEARBY_PATCHES; i < patches.length; i++) {
    if (patches[i].start - patches[i - MAX_NEARBY_PATCHES].start < NEARBY_BYTES) {
      throw new Error('too_many_pieces');
    }
  }
}

// ranges: sorted, not overlapping.
function lastStartingBy<T extends ByteRange>(ranges: T[], offset: number) {
  let low = 0;
  let high = ranges.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (ranges[middle].start <= offset) low = middle + 1;
    else high = middle;
  }
  return ranges[low - 1];
}

// Visits where a track's samples are, one range per chunk. Throws unless its
// tables are whole and agree with each other.
async function eachSampleRange(
  reader: Mp4Reader,
  tables: Map<string, Mp4Box>,
  visit: (start: number, end: number) => void
) {
  const sizes = tables.get('stsz');
  const layout = tables.get('stsc');
  const chunks = tables.get('stco') || tables.get('co64');
  if (!sizes || !layout || !chunks) throw new Error('unsupported_track');
  const fixedSize = uint32(await tableBytes(reader, sizes, 4, 4), 0);
  const sampleCount = await entryCount(reader, sizes, 8);
  const sizeTable = fixedSize
    ? null
    : await tableBytes(reader, sizes, 12, sampleCount * 4);
  const runCount = await entryCount(reader, layout, 4);
  const runs = await tableBytes(reader, layout, 8, runCount * 12);
  const wide = chunks.type === 'co64' ? 8 : 4;
  const chunkCount = await entryCount(reader, chunks, 4);
  const offsets = await tableBytes(reader, chunks, 8, chunkCount * wide);
  if (!sampleCount) return;
  if (!runCount || uint32(runs, 0) !== 1) throw new Error('bad_track');
  let sample = 0;
  let run = 0;
  for (let chunk = 1; chunk <= chunkCount && sample < sampleCount; chunk++) {
    if (chunk % 1024 === 0) await reader.breathe();
    if (run + 1 < runCount && uint32(runs, (run + 1) * 12) <= chunk) {
      run++;
      if (uint32(runs, run * 12) !== chunk) throw new Error('bad_track');
    }
    const at = (chunk - 1) * wide;
    const start =
      wide === 8
        ? uint32(offsets, at) * 2 ** 32 + uint32(offsets, at + 4)
        : uint32(offsets, at);
    const count = Math.min(uint32(runs, run * 12 + 4), sampleCount - sample);
    let end = start;
    if (sizeTable) {
      for (let i = 0; i < count; i++) {
        end += uint32(sizeTable, (sample + i) * 4);
      }
    } else {
      end += count * fixedSize;
    }
    sample += count;
    if (end > reader.size) throw new Error('bad_track');
    if (end > start) visit(start, end);
  }
  if (sample !== sampleCount) throw new Error('bad_track');
}

async function entryCount(reader: Mp4Reader, box: Mp4Box, at: number) {
  const count = uint32(await tableBytes(reader, box, at, 4), 0);
  if (count > MAX_SAMPLES) throw new Error('track_too_long');
  return count;
}

// Bytes of one table, never beyond the box that holds it.
async function tableBytes(
  reader: Mp4Reader,
  box: Mp4Box,
  at: number,
  length: number
) {
  if (box.body + at + length > box.end) throw new Error('short_table');
  return reader.read(box.body + at, length);
}

async function hasLocationText(
  reader: Mp4Reader,
  box: Mp4Box,
  out: Findings
) {
  await reader.breathe();
  const text = latin1(
    await reader.read(box.body, Math.min(MAX_TEXT_BYTES, box.end - box.body))
  );
  if (ISO6709.test(text) || XMP_LOCATION.test(text) || NMEA.test(text)) {
    return true;
  }
  if (box.end - box.body > MAX_TEXT_BYTES) out.unread = true;
  return false;
}

// Renames a box to 'free', the standard "ignore this space" marker.
function asPadding(box: Mp4Box): BytePatch {
  return { start: box.start + 4, end: box.start + 8, text: 'free' };
}

// Sorted and free of overlaps. Two tags can name the same bytes (two entries
// under one key, two tracks sharing samples): the first one writes them and
// the other covers only what is left.
function mergePatches(patches: BytePatch[]) {
  const sorted = [...patches].sort((a, b) => a.start - b.start);
  const merged: BytePatch[] = [];
  for (let patch of sorted) {
    const last = merged[merged.length - 1];
    if (last && patch.start < last.end) {
      const covered = last.end - patch.start;
      patch = {
        ...patch,
        start: last.end,
        text: patch.text?.slice(covered)
      };
    }
    if (patch.end <= patch.start) continue;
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
