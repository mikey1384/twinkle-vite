import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const load = (path: string) =>
  loadTypeScriptModule(fileURLToPath(new URL(path, import.meta.url)));
const { default: ContentReducer } = load('../src/contexts/Content/reducer.ts');
const { getPreviewCommentCount } = load(
  '../src/containers/Home/Stories/FeedCard/helpers/sizing.ts'
);

const subject = (numComments?: number, comments: any[] = []) => ({
  subject7: { contentId: 7, contentType: 'subject', numComments, comments }
});
const comment = { id: 50, rootType: 'subject', rootId: 7, subjectId: 7, commentId: 0, replyId: 0 };
const remove = (state: any, commentId = 50) => ContentReducer(state, { type: 'DELETE_COMMENT', commentId });
const add = (state: any, data: any, type = 'UPLOAD_COMMENT') =>
  ContentReducer(state, { type, data, contentId: 7, contentType: 'subject' });

test('deleting the only comment leaves the post at 0, however often it is reported', () => {
  const state = {
    ...subject(1),
    comment50: { contentId: 50, contentType: 'comment', ...comment }
  };
  const once = remove(state);
  assert.equal(once.subject7.numComments, 0);
  assert.equal(once.comment50.isDeleted, true);
  assert.equal(remove(once).subject7.numComments, 0);
  assert.equal(remove({ ...once, subject7: { ...once.subject7, numComments: 3 } }).subject7.numComments, 3);
});

test('a deleted comment still in the thread is not counted on the card', () => {
  const after = remove(subject(1, [comment]));
  assert.equal(after.subject7.comments.length, 1);
  assert.equal(getPreviewCommentCount(after.subject7), 0);
});

test('a new comment counts once', () => {
  const once = add(subject(0), comment);
  assert.equal(once.subject7.numComments, 1);
  assert.equal(add(once, comment).subject7.numComments, 1);
  assert.equal(remove(once).subject7.numComments, 0);
});

test('a reply counts under its post and the comment it answers', () => {
  const state = {
    ...subject(1, [comment]),
    comment50: { contentId: 50, contentType: 'comment', ...comment, numComments: 0, comments: [] }
  };
  const reply = { ...comment, id: 51, commentId: 50 };
  const added = add(state, reply, 'UPLOAD_REPLY');
  assert.equal(added.subject7.numComments, 2);
  assert.equal(added.comment50.numComments, 1);
  const gone = remove(added, 51);
  assert.equal(gone.subject7.numComments, 1);
  assert.equal(gone.comment50.numComments, 0);
});

test('other posts, unknown comments and counts never sent are left alone', () => {
  const state = { ...subject(undefined, [comment]), video9: { contentId: 9, contentType: 'video', numComments: 4, comments: [] } };
  const after = remove(state);
  assert.equal(after.subject7.numComments, undefined);
  assert.equal(after.video9.numComments, 4);
  assert.equal(remove(state, 999).video9.numComments, 4);
});

function loadTypeScriptModule(entryPoint: string) {
  const output = buildSync({
    bundle: true,
    define: { 'import.meta.env': JSON.stringify({}) },
    entryPoints: [entryPoint],
    format: 'cjs',
    platform: 'node',
    write: false
  }).outputFiles[0].text;
  const mod: { exports: any } = { exports: {} };
  new Function('require', 'module', 'exports', output)(
    createRequire(entryPoint),
    mod,
    mod.exports
  );
  return mod.exports;
}
