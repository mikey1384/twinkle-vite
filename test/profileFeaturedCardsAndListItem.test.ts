import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  getFeaturedAttachmentLabel,
  getFeaturedCommentPreview,
  getFeaturedExpandLabel,
  getFeaturedSubjectCounts,
  getFeaturedSubjectExcerpt,
  getFeaturedThumbnail,
  mergeFeaturedContentState
} from '../src/containers/Profile/Body/Home/Activities/FeaturedSubjects/FeaturedItemHelpers';

function readRepoFile(relativePath: string) {
  return readFileSync(
    path.join(path.dirname(fileURLToPath(import.meta.url)), relativePath),
    'utf8'
  );
}

test('getFeaturedExpandLabel produces contextual "Show all N featured" copy', () => {
  assert.equal(getFeaturedExpandLabel(5), 'Show all 5 featured');
  assert.equal(getFeaturedExpandLabel(10), 'Show all 10 featured');
  assert.equal(getFeaturedExpandLabel(0), 'Show more');
  assert.equal(getFeaturedExpandLabel(Number.NaN), 'Show more');
});

test('getFeaturedSubjectExcerpt strips markdown and returns empty string for title-only or embed-only descriptions', () => {
  assert.equal(getFeaturedSubjectExcerpt(''), '');
  assert.equal(getFeaturedSubjectExcerpt('   \n\t  '), '');
  assert.equal(
    getFeaturedSubjectExcerpt('![](https://www.twin-kle.com/magazine/1)'),
    ''
  );
  assert.equal(
    getFeaturedSubjectExcerpt(
      'We packed **warm cocoa** and read the [trail notes](https://example.org).'
    ),
    'We packed warm cocoa and read the trail notes.'
  );
});

test('getFeaturedSubjectCounts reads likes and comment counts cleanly', () => {
  assert.deepEqual(
    getFeaturedSubjectCounts({
      likes: [{ id: 1 }, { id: 2 }, { id: 3 }],
      numComments: 7
    }),
    { likeCount: 3, replyCount: 7 }
  );
  assert.deepEqual(
    getFeaturedSubjectCounts({
      numLikes: 4,
      commentCount: 2
    }),
    { likeCount: 4, replyCount: 2 }
  );
  assert.deepEqual(getFeaturedSubjectCounts({}), {
    likeCount: 0,
    replyCount: 0
  });
});

test('getFeaturedCommentPreview strips markdown and redacts locked secrets', () => {
  assert.equal(
    getFeaturedCommentPreview({
      content: 'Use a **red-light** headlamp on the trail!'
    }),
    'Use a red-light headlamp on the trail!'
  );
  assert.equal(
    getFeaturedCommentPreview({
      content: 'Should not leak',
      secretHidden: true
    }),
    ''
  );
});

test('getFeaturedThumbnail and getFeaturedAttachmentLabel respect auth, media type, rootObj, and secretHidden', () => {
  const imageSubject = {
    contentType: 'subject',
    title: 'Night sky',
    filePath: 'abc123',
    fileName: 'stars.jpg',
    thumbUrl: 'https://cdn.example.com/stars-thumb.jpg'
  };
  assert.deepEqual(getFeaturedThumbnail(imageSubject, 55), {
    kind: 'image',
    src: 'https://cdn.example.com/stars-thumb.jpg',
    alt: 'stars.jpg'
  });
  // Uploaded attachments require a signed-in viewer
  assert.equal(getFeaturedThumbnail(imageSubject, 0), null);
  assert.equal(
    getFeaturedThumbnail({ ...imageSubject, secretHidden: true }, 55),
    null
  );

  // Video attachment with thumbUrl
  assert.deepEqual(
    getFeaturedThumbnail(
      {
        contentType: 'comment',
        filePath: 'vid1',
        fileName: 'clip.mp4',
        thumbUrl: 'https://cdn.example.com/clip.jpg'
      },
      55
    ),
    {
      kind: 'video',
      src: 'https://cdn.example.com/clip.jpg',
      alt: 'clip.mp4'
    }
  );

  // Subject attached to a YouTube video rootObj works even for guests
  assert.deepEqual(
    getFeaturedThumbnail(
      {
        contentType: 'subject',
        title: 'Paper glider',
        rootType: 'video',
        rootObj: { id: 9, contentType: 'video', content: 'abc123XYZ00' }
      },
      0
    ),
    {
      kind: 'video',
      src: 'https://img.youtube.com/vi/abc123XYZ00/mqdefault.jpg',
      alt: 'Paper glider'
    }
  );

  // Subject attached to a URL rootObj with thumbnail
  assert.deepEqual(
    getFeaturedThumbnail(
      {
        contentType: 'subject',
        title: 'Field guide',
        rootType: 'url',
        rootObj: {
          id: 10,
          contentType: 'url',
          actualTitle: 'Constellation Guide',
          thumbUrl: 'https://example.org/sky.jpg'
        }
      },
      0
    ),
    {
      kind: 'image',
      src: 'https://example.org/sky.jpg',
      alt: 'Constellation Guide'
    }
  );

  // Non-image attachment (PDF) surfaces compact chip label for signed-in viewer
  const pdfComment = {
    contentType: 'comment',
    filePath: 'doc1',
    fileName: 'notes.pdf'
  };
  assert.equal(getFeaturedThumbnail(pdfComment, 55), null);
  assert.equal(getFeaturedAttachmentLabel(pdfComment, 55), 'notes.pdf');
  assert.equal(getFeaturedAttachmentLabel(pdfComment, 0), null);
  assert.equal(
    getFeaturedAttachmentLabel({ ...pdfComment, secretHidden: true }, 55),
    null
  );
});

test('mergeFeaturedContentState preserves canonical fields against partial ContentContext defaults and honors deletion even before loaded', () => {
  const canonicalSubject = {
    id: 102,
    contentType: 'subject',
    title: 'Original title',
    likes: [{ id: 1 }, { id: 2 }],
    numComments: 5,
    rootObj: { id: 404, contentType: 'video', content: 'abc123XYZ00' },
    uploader: { id: 55, username: 'Chu_Xn' }
  };

  // Deletion arrives before contentState.loaded is true
  const deleted = mergeFeaturedContentState(canonicalSubject, {
    loaded: false,
    isDeleted: true
  });
  assert.equal(deleted.isDeleted, true);

  // Partial loaded state with default empty rootObj/likes must not clobber item fields
  const mergedSubject = mergeFeaturedContentState(canonicalSubject, {
    loaded: true,
    title: 'Edited title',
    rootObj: {},
    likes: [],
    uploader: {}
  });
  assert.equal(mergedSubject.title, 'Edited title');
  assert.deepEqual(mergedSubject.rootObj, canonicalSubject.rootObj);
  assert.deepEqual(mergedSubject.likes, canonicalSubject.likes);
  assert.equal(mergedSubject.numComments, 5);
  assert.deepEqual(mergedSubject.uploader, canonicalSubject.uploader);

  // Comment targetObj must not be clobbered by partial loaded state
  const canonicalComment = {
    id: 201,
    contentType: 'comment',
    content: 'Great hike!',
    targetObj: { contentType: 'subject', subject: { id: 102, title: 'Hike' } }
  };
  const mergedComment = mergeFeaturedContentState(canonicalComment, {
    loaded: true,
    content: 'Great night hike!'
  });
  assert.equal(mergedComment.content, 'Great night hike!');
  assert.deepEqual(mergedComment.targetObj, canonicalComment.targetObj);
});

test('Profile Featured section renders modern cards in responsive grid with contextual expand control', () => {
  const featuredIndex = readRepoFile(
    '../src/containers/Profile/Body/Home/Activities/FeaturedSubjects/index.tsx'
  );
  const featuredCard = readRepoFile(
    '../src/containers/Profile/Body/Home/Activities/FeaturedSubjects/FeaturedItemCard.tsx'
  );

  assert.doesNotMatch(featuredIndex, /import ContentListItem/);
  assert.match(featuredIndex, /<FeaturedItemCard item=\{item\} \/>/);
  assert.match(featuredIndex, /label=\{getFeaturedExpandLabel\(items\.length\)\}/);
  assert.match(featuredIndex, /data-testid="profile-featured-grid"/);
  assert.match(featuredIndex, /align-items:\s*stretch/);
  assert.match(
    featuredIndex,
    /> :last-child:nth-child\(odd\):not\(:only-child\)\s*\{\s*grid-column:\s*1 \/ -1;/
  );
  assert.equal(
    Array.from(featuredIndex.matchAll(/disabled=\{!loaded\}/g)).length,
    2
  );

  assert.match(featuredCard, /border:\s*1px solid var\(--tw-line,\s*#e2e8f0\)/);
  assert.match(featuredCard, /border-radius:\s*12px/);
  assert.match(featuredCard, /padding:\s*14px 16px/);
  assert.match(featuredCard, /height:\s*100%/);
  assert.match(featuredCard, /margin-top:\s*auto/);
  assert.doesNotMatch(featuredCard, /border:\s*none|border-radius:\s*0|17rem/);
  assert.match(featuredCard, /<SubjectPrestigeBadge/);
  assert.match(featuredCard, /<WritingProvenanceBadge/);
  assert.match(featuredCard, /!mergedSubject\.secretHidden && excerpt/);
  assert.match(featuredCard, /contentState\.isDeleted \|\|\s*contentState\.notFound/);
  assert.match(featuredCard, /<SecretComment/);
  assert.match(featuredCard, /getCommentContextTitle/);
  assert.match(featuredCard, /shouldSkipFeedCardNavigation/);
});

test('legacy non-embedded ContentListItem removes fixed 17rem height and mobile border removal while preserving embeds and builds', () => {
  const listItemSource = readRepoFile(
    '../src/components/ContentListItem/index.tsx'
  );
  const rootContentSource = readRepoFile(
    '../src/components/ContentListItem/RootContent.tsx'
  );
  const commentContentSource = readRepoFile(
    '../src/components/ContentListItem/CommentContent.tsx'
  );

  assert.doesNotMatch(listItemSource, /'17rem'/);
  assert.match(listItemSource, /lazyContentShown\(\{/);

  assert.match(rootContentSource, /height:\s*auto;/);
  assert.doesNotMatch(
    rootContentSource,
    /@media \(max-width: \$\{mobileMaxWidth\}\)\s*\{\s*border:\s*none/
  );
  assert.match(
    rootContentSource,
    /embedMode === 'joined' \? joinedEmbedCard : embedCard/
  );
  assert.match(rootContentSource, /&\.is-build\s*\{/);

  assert.match(commentContentSource, /height:\s*auto;/);
  assert.doesNotMatch(
    commentContentSource,
    /@media \(max-width: \$\{mobileMaxWidth\}\)\s*\{\s*border:\s*none/
  );
  assert.match(commentContentSource, /&\.embedded\s*\{/);
});
