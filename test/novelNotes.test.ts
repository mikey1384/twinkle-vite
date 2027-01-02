import test from 'node:test';
import assert from 'node:assert/strict';
import { groupByBook, isNovelNotes, readNoteTitle } from '../src/containers/PlaylistPage/novelNotes';

const video = (id: number, title: string) => ({ id, title, content: '' });

test('a title gives its book, session and part, however it was typed', () => {
  for (const [title, name, session, part] of [
    ['Holes Se02 Part 1 V2- Novel Notes, Twin.kle English Academy', 'Holes', 2, 1],
    ['Judy Moody Se01 Part1 - Novel Notes, Twin.kle English Academy', 'Judy Moody', 1, 1],
    ['Animal Farm Part 2 Se04 Novel Notes - Twin.kle English Academy', 'Animal Farm', 4, 2],
    ['Alvin Ho2 Se04 Part 1-Novel Notes , Twin.kle English Academy', 'Alvin Ho 2', 4, 1],
    ['Alvin Ho #1 Novel Notes', 'Alvin Ho 1', 0, 0],
    ['Dragon Masters S3 Novel Notes Updated v2', 'Dragon Masters', 3, 0],
    ['Jeremy Tatcher Se02 Part 1 2024- Novel Notes', 'Jeremy Thatcher, Dragon Hatcher', 2, 1],
    ['A Brand New Book Se05 Part 2- Novel Notes', 'A Brand New Book', 5, 2]
  ] as const)
    assert.deepEqual(readNoteTitle(title), { name, session, part }, title);
});

test('parts of one book stay together, in order', () => {
  const [book, ...rest] = groupByBook([
    video(3, 'The Wild Robot Part 2 - Novel Notes'),
    video(2, 'The Wild Robot Se01 Part 1- Novel Notes')
  ]);
  assert.equal(rest.length, 0);
  assert.equal(book.slug, 'wild-robot');
  assert.deepEqual(book.parts.map((one) => [one.video.id, one.session, one.part]), [[2, 1, 1], [3, 1, 2]]);
});

test('only a Novel Notes playlist gets the book page', () => {
  const notes = Array.from({ length: 6 }, (_, i) => video(i, `Book ${i} Novel Notes`));
  assert.equal(isNovelNotes(notes), true);
  assert.equal(isNovelNotes([...notes, ...Array.from({ length: 9 }, (_, i) => video(i, 'Song'))]), false);
  assert.equal(isNovelNotes([]), false);
});
