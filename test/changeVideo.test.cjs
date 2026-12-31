const {
  assert,
  test,
  compile,
  driver,
  find,
  deferred,
  settle
} = require('./helpers/chatDialogHarness.cjs');
const permissions = compile('src/helpers/contentPermissions.ts', {});
const video = { name: 'a.mp4', size: 100, type: 'video/mp4' };
function fixture(kind = 'subject') {
  const view = driver(),
    pending = deferred(),
    upload = deferred(),
    writes = [],
    edits = [];
  const helpers = {
    uploadFile: async (args) => {
      await upload.promise;
      args.onUploadCompletedMeta({ uploadId: 'id', uploadToken: 'token' });
    },
    saveFileData: async (args) => writes.push(args),
    [kind === 'subject'
      ? 'replaceSubjectAttachment'
      : 'replaceCommentAttachment']: (args) => {
      writes.push(args);
      return pending.promise;
    }
  };
  const Change = compile('src/components/ContentFileViewer/ChangeVideo.tsx', {
    react: view.hooks,
    uuid: { v1: () => 'fresh' },
    '~/components/Button': 'button',
    '~/components/Icon': 'icon',
    '~/constants/css': { Color: { rose: () => 'red' } },
    '~/components/FileUploadStatusIndicator': 'progress',
    '~/constants/defaultValues': { mb: 100, returnMaxUploadSize: () => 100 },
    '~/contexts': {
      useKeyContext: () => 1,
      useAppContext: (f) => f({ requestHelpers: helpers }),
      useContentContext: (f) =>
        f({ actions: { onEditContent: (e) => edits.push(e) } })
    },
    '~/helpers/stringHelpers': {
      generateFileName: () => 'new.mp4',
      getFileInfoFromFileName: (n) => ({
        fileType: n.endsWith('.mp4') ? 'video' : 'image'
      })
    },
    '~/helpers/videoHelpers': { uploadPostThumbnail: async () => 'fresh.png' },
    '~/helpers/contentPermissions': permissions
  }).default;
  const render = (owner = true, locked = false) =>
    view.render(() =>
      Change({
        contentType: kind,
        contentId: 8,
        userIsUploader: owner,
        attachmentLocked: locked
      })
    );
  const pick = (file) =>
    find(render(), (n) => n.type === 'input').props.onChange({
      target: { files: [file] }
    });
  return { render, pick, writes, edits, pending, upload };
}
for (const kind of ['subject', 'comment'])
  test(
    kind + ' waits for canonical attachment and clears old poster',
    async () => {
      const f = fixture(kind);
      assert.equal(f.render(false), null);
      assert.equal(f.render(true, true), null);
      const work = f.pick(video);
      assert.deepEqual(f.writes, []);
      f.upload.resolve();
      await settle();
      assert.equal(f.writes[1].thumbUrl, 'fresh.png');
      assert.equal(f.writes[1][kind + 'Id'], 8);
      assert.deepEqual(f.edits, []);
      const saved = {
        fileName: 'saved.mp4',
        filePath: 'server',
        thumbUrl: null,
        fileSize: 98
      };
      f.pending.resolve({ success: true, ...saved });
      await work;
      assert.deepEqual(f.edits, [
        { contentType: kind, contentId: 8, data: saved }
      ]);
    }
  );
test('invalid, cancelled and failed uploads leave the post alone', async () => {
  const f = fixture();
  for (const file of [
    { ...video, size: 101 },
    { ...video, name: 'x.png' }
  ]) {
    await f.pick(file);
    assert.ok(find(f.render(), (n) => n.props?.role === 'alert'));
  }
  const work = f.pick(video);
  find(f.render(), (n) => n.props?.children === 'Cancel').props.onClick();
  f.upload.resolve();
  await work;
  assert.deepEqual(f.writes, []);
  const g = fixture();
  const failure = g.pick(video);
  g.upload.reject(new Error('offline'));
  await failure;
  assert.deepEqual(g.writes, []);
  assert.deepEqual(g.edits, []);
});

test('a new source starts at zero and ignores an old pending poster', async () => {
  const currentTimes = {};
  const saved = deferred();
  const updates = [];
  function player(src) {
    const view = driver();
    const Player = compile('src/components/ContentFileViewer/PostVideo.tsx', {
      react: view.hooks,
      uuid: { v1: () => 'poster' },
      '~/components/VideoFrame': 'video',
      '~/components/VideoFrame/usePreview': {
        videoTimeKey: (...parts) => parts.join('-')
      },
      '~/constants/state': { currentTimes },
      '~/contexts': {
        useAppContext: (select) =>
          select({
            requestHelpers: {
              uploadThumb: (args) => {
                assert.equal(args.sourceFilePath, 'old');
                return saved.promise;
              }
            }
          }),
        useContentContext: (select) =>
          select({ actions: { onSetThumbUrl: (args) => updates.push(args) } })
      },
      '~/helpers': { returnImageFileFromUrl: () => ({}) }
    }).default;
    const frame = view.render(() =>
      Player({
        contentId: 7,
        contentType: 'subject',
        userIsUploader: true,
        filePath: src,
        src: src + '/movie.mp4'
      })
    );
    return { view, frame };
  }
  const old = player('old');
  old.frame.props.onProgress(51);
  const pending = old.frame.props.onPosterCaptured('old.png');
  old.view.dispose();
  saved.resolve('old.png');
  await pending;
  assert.deepEqual(updates, []);
  assert.equal(player('old').frame.props.initialTime, 51);
  assert.equal(player('new').frame.props.initialTime, 0);
});

test('restricted subject refresh keeps edited text and attachment together', async () => {
  const view = driver();
  const handlers = {};
  const edits = [];
  const subject = {
    content: 'Updated caption',
    fileName: 'replacement.mp4',
    filePath: 'new',
    fileSize: 500,
    thumbUrl: 'replacement.jpg'
  };
  const select = (selector) =>
    selector({
      myState: { userId: 7 },
      user: { actions: {}, state: {} },
      state: {},
      actions: { onEditContent: (edit) => edits.push(edit) },
      getContentStateSnapshot: () => ({ subject8: { content: 'Old caption' } }),
      requestHelpers: { loadContent: async () => subject }
    });
  const noop = () => {};
  const hook = compile(
    'src/containers/App/Header/hooks/useAPISocket/useNotiSocket.ts',
    {
      react: view.hooks,
      '~/contexts': new Proxy({}, { get: () => select }),
      '~/constants/sockets/api': {
        socket: { on: (key, fn) => (handlers[key] = fn), off: noop }
      },
      '~/contexts/Toast': { useToast: noop },
      '~/components/AchievementItem/achievementBadges': {},
      '~/constants/defaultValues': {},
      '~/helpers/homeFeedFreshness': {},
      './achievementProgressEventDedupe': { clearAchievementProgressEventMemory: noop },
      '~/helpers/liveComments': compile('src/helpers/liveComments.ts', {
        '~/helpers/aiEnergySponsorship': compile('src/helpers/aiEnergySponsorship.ts', {})
      }),
      '~/helpers/canonicalUserCoins': {},
      '~/helpers/authTokenIdentity': {},
      '~/helpers/contentPermissions': permissions,
      '~/helpers/recommendationInvalidation': {
        createRecommendationRefresher: () => ({ clear: noop }),
        recommendationRootTypeMatches: () => true
      }
    }
  ).default;
  const target = { contentType: 'subject', contentId: 8 };
  view.render(() => hook({ onUpdateMyXp: noop }));
  await handlers.content_edited({ ...target, refresh: true });
  view.dispose();
  assert.deepEqual(edits, [{ ...target, data: { ...subject, secretHidden: false } }]);
});
