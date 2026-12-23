const test = require('node:test');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');

const TEST_CIEL_TWINKLE_ID = 434343;
const TEST_ZERO_TWINKLE_ID = 424242;
const sizingModule = loadTypeScriptModule(
  path.resolve(
    __dirname,
    '../src/containers/Home/Stories/FeedCard/helpers/sizing.ts'
  ),
  {
    'import.meta.env': JSON.stringify({
      VITE_CIEL_TWINKLE_ID: String(TEST_CIEL_TWINKLE_ID),
      VITE_ZERO_TWINKLE_ID: String(TEST_ZERO_TWINKLE_ID)
    })
  }
);
const {
  getDailyReflectionAnswerPreviewMaxLines,
  getFeedCardSizing,
  getMarkdownEmbedFileInfo,
  getMarkdownImageEmbedPreview,
  isMarkdownFileEmbed,
  isMarkdownImageFileEmbed,
  removeMarkdownImageEmbeds,
  shouldAttemptMarkdownImagePreview,
  getSubjectPreviewLineLimits
} = sizingModule.exports;

test('uses compact bucket for short plain comments', () => {
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content: 'short answer'
    },
    userId: 1
  });

  assert.equal(sizing.main.size, 'compact');
  assert.equal(sizing.main.textMaxLines, 2);
  assert.equal(sizing.target, null);
  assert.equal(sizing.card.hasTarget, false);
  assert.equal(sizing.card.size, 'compact-card');
  assert.equal(sizing.card.bodyHeight, 'max(11rem, 110px)');
  assert.equal(sizing.card.desktopHeight, 'calc(max(22.9rem, 229px) + 2px)');
  assert.equal(sizing.card.mobileHeight, 'calc(max(21.75rem, 217.5px) + 2px)');
  assert.equal(sizing.card.placeholderHeight, sizing.card.desktopHeight);
  assert.match(
    sizing.main.className,
    /home-feed-card__panel-preview--size-compact/
  );
});

test('counts blank line breaks before compacting plain comments', () => {
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content: 'first line\n\n\nsecond line'
    },
    userId: 1
  });

  assert.equal(sizing.main.size, 'standard');
  assert.equal(sizing.main.textMaxLines, 7);
  assert.equal(sizing.main.mobileTextMaxLines, 8);
});

test('uses compact body space for visually short comments with target previews', () => {
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content:
        "My korean name is \uD558\uC740 which is \uC5F0\uAF43\u8377, \uC740(silver)\u9280 I don't know my English name meaning hehe",
      rootId: 10,
      rootType: 'subject',
      targetObj: {
        subject: {
          id: 10,
          title: 'What does your name mean?',
          description: 'What is your name meaning? (English and korean)',
          rewardLevel: 3,
          uploader: { username: '_aespa' }
        }
      }
    },
    userId: 1
  });

  assert.equal(sizing.main.size, 'compact');
  assert.equal(sizing.main.textMaxLines, 2);
  assert.equal(sizing.main.mobileTextMaxLines, 3);
  assert.equal(sizing.target?.size, 'standard');
  assert.equal(sizing.card.hasTarget, true);
  // the comment panel hugs its (conservatively estimated) lines above the
  // target: two lines on desktop, three on phones
  assert.match(sizing.main.className, /home-feed-card__panel-preview--text-fit/);
  assert.equal(sizing.card.textFitPanelHeight, 'max(7.2rem, 72px)');
  assert.equal(sizing.card.mobileTextFitPanelHeight, 'max(9.24rem, 92.4px)');
  assert.equal(sizing.card.bodyHeight, 'max(21.05rem, 210.5px)');
  assert.equal(sizing.card.desktopHeight, 'calc(max(32.95rem, 329.5px) + 2px)');
});

test('promotes medium plain comments out of compact bucket', () => {
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content:
        'This medium comment has enough words to need the standard preview bucket without becoming tall. '.repeat(
          2
        )
    },
    userId: 1
  });

  assert.equal(sizing.main.size, 'standard');
  assert.equal(sizing.card.bodyHeight, 'max(20rem, 200px)');
  assert.equal(sizing.main.textMaxLines, 7);
  assert.equal(sizing.main.mobileTextMaxLines, 8);
  assert.equal(sizing.card.size, 'standard-card');
});

test('uses tall bucket for long plain comments', () => {
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content: 'This is a long public feed comment. '.repeat(30)
    },
    userId: 1
  });

  assert.equal(sizing.main.size, 'tall');
  assert.equal(sizing.card.size, 'tall-card');
  assert.equal(sizing.main.textMaxLines, 10);
  assert.equal(sizing.main.mobileTextMaxLines, 11);
});

test('uses reduced RichText line height space for long comment target cards', () => {
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content:
        'Because I need to learn more things as I grow up. I do not need to live if I am gonna live like a rock by the road. Instead, I get up again because that is the point of living. Yes, I have to face many problems as I grow up, but I like to see myself taller than yesterday, ready to face another day. Also life is '.repeat(
          2
        ),
      rootId: 300,
      rootType: 'subject',
      targetObj: {
        subject: {
          id: 300,
          rewardLevel: 3,
          title: 'Why do you live ?',
          uploader: { username: 'Roosevelt' }
        }
      }
    },
    userId: 1
  });

  assert.equal(sizing.main.size, 'tall');
  assert.equal(sizing.main.textMaxLines, 10);
  assert.equal(sizing.main.mobileTextMaxLines, 11);
  assert.equal(sizing.target?.size, 'standard');
  assert.equal(sizing.card.hasTarget, true);
});

test('reserves reply preview height outside the primary body slot', () => {
  const sizing = getFeedCardSizing({
    content: {
      __homeFeedHasCommentPreview: true,
      contentType: 'comment',
      content: 'short answer',
      comments: [{ id: 1, content: 'reply' }]
    },
    userId: 1
  });

  assert.equal(sizing.card.hasCommentPreview, true);
  assert.equal(sizing.card.bodyHeight, 'max(11rem, 110px)');
  assert.equal(sizing.card.commentPreviewHeight, 'max(7.4rem, 74px)');
  assert.equal(sizing.card.mobileCommentPreviewHeight, 'max(7.05rem, 70.5px)');
  assert.equal(sizing.card.desktopHeight, 'calc(max(31.15rem, 311.5px) + 2px)');
  assert.equal(sizing.card.mobileHeight, 'calc(max(29.8rem, 298px) + 2px)');
});

test('moves mobile reply preview upward without shrinking the card frame', () => {
  const feedCardSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/index.tsx'
    ),
    'utf8'
  );
  const mobileCommentPreviewSlotSource = feedCardSource.slice(
    feedCardSource.lastIndexOf('.home-feed-card__comment-preview-slot {')
  );
  const mobileCommentPreviewSlotBlock = mobileCommentPreviewSlotSource.match(
    /\.home-feed-card__comment-preview-slot \{([\s\S]*?)\n    \}/
  )?.[1];

  assert.ok(mobileCommentPreviewSlotBlock);
  assert.match(mobileCommentPreviewSlotBlock, /margin-top: -0\.5rem;/);
  assert.match(
    mobileCommentPreviewSlotBlock,
    /flex-basis: var\(--home-feed-card-mobile-comment-preview-height\);/
  );
});

test('reserves reply preview height outside build app body slots', () => {
  const sizing = getFeedCardSizing({
    content: {
      __homeFeedHasCommentPreview: true,
      contentType: 'build',
      comments: [{ id: 1, content: 'app reply' }],
      title: 'Super Flappy Bird'
    },
    userId: 1
  });

  assert.equal(sizing.main.size, 'build');
  assert.equal(sizing.card.hasCommentPreview, true);
  assert.equal(sizing.card.bodyHeight, 'max(18rem, 180px)');
  assert.equal(sizing.card.mobileBodyHeight, 'max(14rem, 140px)');
  assert.equal(sizing.card.mobileCommentPreviewHeight, 'max(7.05rem, 70.5px)');
  assert.equal(sizing.card.desktopHeight, 'calc(max(38.15rem, 381.5px) + 2px)');
  assert.equal(sizing.card.mobileHeight, 'calc(max(33.8rem, 338px) + 2px)');
});

test('keeps mobile build app thumbnails close to square without changing desktop', () => {
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'build',
      thumbnailUrl: '/builds/draw.png',
      title: 'draw'
    },
    userId: 1
  });
  const noThumbnailSizing = getFeedCardSizing({
    content: {
      contentType: 'build',
      title: 'draw'
    },
    userId: 1
  });
  const buildMiniCardSource = readFileSync(
    path.resolve(__dirname, '../src/components/Build/Cards/BuildMiniCard.tsx'),
    'utf8'
  );
  const mobileStylesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/styles/mobilePreviewStyles.ts'
    ),
    'utf8'
  );
  const mobileBuildSizeBlock = getCssBlock(
    mobileStylesSource,
    '.home-feed-card__panel-preview--size-build'
  );

  assert.equal(sizing.main.size, 'build');
  assert.equal(sizing.card.bodyHeight, 'max(18rem, 180px)');
  assert.equal(sizing.card.mobileBodyHeight, 'max(14rem, 140px)');
  assert.equal(noThumbnailSizing.main.size, 'build');
  assert.equal(noThumbnailSizing.card.mobileBodyHeight, 'max(14rem, 140px)');
  assert.match(
    buildMiniCardSource,
    /&\.no-preview \{\n\s+grid-template-columns: minmax\(0, 1fr\);/
  );
  assert.match(
    buildMiniCardSource,
    /\(!thumbnailUrl \|\| isCompactEmbed\) && 'no-preview'/
  );
  assert.match(
    mobileStylesSource,
    /\.home-feed-card__build-preview,\n\s+\.home-feed-card__url-preview \{\n\s+grid-template-columns: minmax\(0, 1fr\) minmax\(8\.5rem, 34%\);/
  );
  assert.match(mobileBuildSizeBlock, /height: max\(14rem, 140px\);/);
});

test('separates subject buckets by available content', () => {
  assert.equal(
    getFeedCardSizing({
      content: { contentType: 'subject', title: 'Best move?' },
      userId: 1
    }).main.size,
    'subject-minimal'
  );

  assert.equal(
    getFeedCardSizing({
      content: {
        contentType: 'subject',
        description: 'Read this carefully before answering.',
        title: 'Best move?'
      },
      userId: 1
    }).main.size,
    'compact'
  );

  assert.equal(
    getFeedCardSizing({
      content: {
        contentType: 'subject',
        filePath: '/attachments/board.png',
        title: 'Best move?'
      },
      userId: 1
    }).main.size,
    'subject-media'
  );
});

test('uses compact space for short plain subject descriptions', () => {
  const content = {
    contentType: 'subject',
    description: 'hi henti fjdkslajfkl',
    title: 'fdsafdsaafdsa'
  };
  const sizing = getFeedCardSizing({
    content,
    userId: 1
  });

  assert.equal(sizing.main.size, 'compact');
  assert.equal(sizing.card.bodyHeight, 'max(11rem, 110px)');
  assert.deepEqual(
    getSubjectPreviewLineLimits({
      axis: 'desktop',
      content,
      hasDescriptionText: true,
      hasSecretAnswer: false,
      hasSecretAnswerText: false,
      hasSecretAttachment: false,
      hasTitle: true,
      size: sizing.main.size
    }),
    {
      descriptionMaxLines: 2,
      secretMaxLines: 0
    }
  );
});

test('counts blank line breaks before compacting subject descriptions', () => {
  const content = {
    contentType: 'subject',
    description: 'first line\n\n\nsecond line',
    title: 'Short prompt'
  };
  const sizing = getFeedCardSizing({
    content,
    userId: 1
  });

  assert.equal(sizing.main.size, 'standard');
  assert.equal(sizing.card.bodyHeight, 'max(20rem, 200px)');
  assert.deepEqual(
    getSubjectPreviewLineLimits({
      axis: 'mobile',
      content,
      hasDescriptionText: true,
      hasSecretAnswer: false,
      hasSecretAnswerText: false,
      hasSecretAttachment: false,
      hasTitle: true,
      size: sizing.main.size
    }),
    {
      descriptionMaxLines: 6,
      secretMaxLines: 0
    }
  );
});

test('uses available mobile space for plain subject descriptions', () => {
  const content = {
    contentType: 'subject',
    description:
      "I think we should make people to not change their username i can't know who they are when they come back after a long time.",
    rewardLevel: 2,
    title: "i wasn't here for like 5 months....."
  };
  const sizing = getFeedCardSizing({
    content,
    userId: 1
  });

  assert.equal(sizing.main.size, 'standard');
  assert.deepEqual(
    getSubjectPreviewLineLimits({
      axis: 'mobile',
      content,
      hasDescriptionText: true,
      hasSecretAnswer: false,
      hasSecretAnswerText: false,
      hasSecretAttachment: false,
      hasTitle: true,
      size: sizing.main.size
    }),
    {
      descriptionMaxLines: 6,
      secretMaxLines: 0
    }
  );
});

test('keeps secret-answer subjects above the action floor', () => {
  const content = {
    contentType: 'subject',
    description:
      "Inktober is a drawing challenge where you have to create a drawing **everyday** throughout October & share it on social media! Let's use the twin-kle website to share our drawings.\n\n_ Inktober will begin on Tuesday October 1st. It will end on Thursday October 31st._",
    rewardLevel: 4,
    secretAnswer: '.',
    secretShown: true,
    title: 'let me think of something'
  };
  const sizing = getFeedCardSizing({
    content,
    userId: 1
  });

  assert.equal(sizing.main.size, 'subject-secret-preview');
  assert.equal(sizing.card.bodyHeight, 'max(22.5rem, 225px)');
  assert.equal(sizing.card.mobileBodyHeight, 'max(22rem, 220px)');
  assert.deepEqual(
    getSubjectPreviewLineLimits({
      axis: 'desktop',
      content,
      hasDescriptionText: true,
      hasSecretAnswer: true,
      hasSecretAnswerText: true,
      hasSecretAttachment: false,
      hasTitle: true,
      size: sizing.main.size
    }),
    {
      descriptionMaxLines: 3,
      secretMaxLines: 1
    }
  );
});

test('uses compact height for short subjects with short revealed secrets', () => {
  const content = {
    __homeFeedHasCommentPreview: true,
    comments: [{ id: 1, content: 'comment' }],
    contentType: 'subject',
    description: 'Session 2 Week 5 2024',
    rewardLevel: 5,
    secretAnswer: 'https://www.twin-kle.com/videos/25166',
    secretShown: true,
    title:
      'Week 5: Should police be replaced by robots? Should teachers be replaced by robots? Which jobs should not be replaced by robots?'
  };
  const sizing = getFeedCardSizing({
    content,
    userId: 1
  });

  assert.equal(sizing.main.size, 'subject-secret-compact');
  assert.equal(sizing.card.size, 'compact-card');
  assert.equal(sizing.card.hasCommentPreview, true);
  assert.equal(sizing.card.bodyHeight, 'max(19rem, 190px)');
  assert.equal(sizing.card.mobileBodyHeight, 'max(20rem, 200px)');
  assert.equal(sizing.card.desktopHeight, 'calc(max(39.15rem, 391.5px) + 2px)');
  assert.equal(sizing.card.mobileHeight, 'calc(max(39.8rem, 398px) + 2px)');
  assert.deepEqual(
    getSubjectPreviewLineLimits({
      axis: 'desktop',
      content,
      hasDescriptionText: true,
      hasSecretAnswer: true,
      hasSecretAnswerText: true,
      hasSecretAttachment: false,
      hasTitle: true,
      size: sizing.main.size
    }),
    {
      descriptionMaxLines: 2,
      secretMaxLines: 1
    }
  );
  assert.deepEqual(
    getSubjectPreviewLineLimits({
      axis: 'mobile',
      content,
      hasDescriptionText: true,
      hasSecretAnswer: true,
      hasSecretAnswerText: true,
      hasSecretAttachment: false,
      hasTitle: true,
      size: sizing.main.size
    }),
    {
      descriptionMaxLines: 2,
      secretMaxLines: 2
    }
  );
});

test('uses preview height for short public subjects with long revealed secrets', () => {
  const content = {
    __homeFeedHasCommentPreview: true,
    comments: [{ id: 1, content: 'comment' }],
    contentType: 'subject',
    description: 'The Dinosaur Museum (Dorset, UK)',
    rewardLevel: 2,
    secretAnswer:
      'The dinosaur with the longest name was Micropachycephalosaurus meaning tiny thick-headed lizard. It lived during the Late Cretaceous period and was discovered in China.',
    secretShown: true,
    title: 'The Longest Dinosaur Name'
  };
  const sizing = getFeedCardSizing({
    content,
    userId: 1
  });

  assert.equal(sizing.main.size, 'subject-secret-preview');
  assert.equal(sizing.card.hasCommentPreview, true);
  assert.equal(sizing.card.bodyHeight, 'max(22.5rem, 225px)');
  assert.equal(sizing.card.mobileBodyHeight, 'max(22rem, 220px)');
  assert.equal(sizing.card.desktopHeight, 'calc(max(42.65rem, 426.5px) + 2px)');
  assert.equal(sizing.card.mobileHeight, 'calc(max(41.8rem, 418px) + 2px)');
  assert.deepEqual(
    getSubjectPreviewLineLimits({
      axis: 'mobile',
      content,
      hasDescriptionText: true,
      hasSecretAnswer: true,
      hasSecretAnswerText: true,
      hasSecretAttachment: false,
      hasTitle: true,
      size: sizing.main.size
    }),
    {
      descriptionMaxLines: 3,
      secretMaxLines: 3
    }
  );
});

test('uses compact root sizing for sparse secret subjects with root previews', () => {
  const content = {
    contentType: 'subject',
    rewardLevel: 4,
    rootId: 200,
    rootType: 'video',
    secretAnswer: '...',
    secretShown: true,
    title: 'What do you think Mojang will add in the Minecraft 1.20 update?'
  };
  const sizing = getFeedCardSizing({
    content,
    rootObj: {
      id: 200,
      contentType: 'video',
      title: 'THE SPRING LOFT CONDO Video Presentation 21 Sep 2021'
    },
    userId: 1
  });

  assert.equal(sizing.main.kind, 'subject');
  assert.equal(sizing.main.size, 'subject-root');
  assert.equal(sizing.target?.size, 'standard');
  assert.equal(sizing.card.bodyHeight, 'max(29.35rem, 293.5px)');
  assert.equal(sizing.card.mobileBodyHeight, 'max(28.35rem, 283.5px)');
  assert.deepEqual(
    getSubjectPreviewLineLimits({
      axis: 'desktop',
      content,
      hasDescriptionText: false,
      hasSecretAnswer: true,
      hasSecretAnswerText: true,
      hasSecretAttachment: false,
      hasTitle: true,
      size: sizing.main.size
    }),
    {
      descriptionMaxLines: 0,
      secretMaxLines: 1
    }
  );
});

test('uses root-aware subject sizing for standard subject root types', () => {
  for (const rootType of ['aiStory', 'build', 'subject']) {
    const sizing = getFeedCardSizing({
      content: {
        contentType: 'subject',
        rootId: 300,
        rootType,
        secretAnswer: '...',
        secretShown: true,
        title: `Short subject on ${rootType}`
      },
      rootObj: {
        id: 300,
        contentType: rootType,
        title: `Root ${rootType}`
      },
      userId: 1
    });

    assert.equal(sizing.main.size, 'subject-root', rootType);
    assert.equal(sizing.target?.size, 'standard', rootType);
    assert.equal(sizing.card.hasTarget, true, rootType);
    assert.equal(
      sizing.card.mobileBodyHeight,
      'max(28.35rem, 283.5px)',
      rootType
    );
  }
});

test('keeps target and comment preview space deterministic for short secret subjects', () => {
  const sizing = getFeedCardSizing({
    content: {
      __homeFeedHasCommentPreview: true,
      comments: [{ id: 1, content: 'comment' }],
      contentType: 'subject',
      description: 'Session 2 Week 5 2024',
      rewardLevel: 5,
      rootId: 200,
      rootType: 'video',
      secretAnswer: 'https://www.twin-kle.com/videos/25166',
      secretShown: true,
      title:
        'Week 5: Should police be replaced by robots? Should teachers be replaced by robots? Which jobs should not be replaced by robots?'
    },
    rootObj: {
      id: 200,
      contentType: 'video',
      title: 'Video'
    },
    userId: 1
  });

  assert.equal(sizing.main.size, 'subject-root');
  assert.equal(sizing.target?.size, 'standard');
  assert.equal(sizing.card.hasTarget, true);
  assert.equal(sizing.card.hasCommentPreview, true);
  assert.equal(sizing.card.bodyHeight, 'max(29.35rem, 293.5px)');
  assert.equal(sizing.card.mobileBodyHeight, 'max(28.35rem, 283.5px)');
  assert.equal(sizing.card.commentPreviewHeight, 'max(7.4rem, 74px)');
  assert.equal(sizing.card.mobileCommentPreviewHeight, 'max(7.05rem, 70.5px)');
  assert.equal(sizing.card.desktopHeight, 'calc(max(49.5rem, 495px) + 2px)');
  assert.equal(sizing.card.mobileHeight, 'calc(max(48.15rem, 481.5px) + 2px)');
});

test('keeps image-only secret attachments centered without tall root spacing', () => {
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'subject',
      description: 'tests',
      rootId: 200,
      rootType: 'video',
      secretAttachment: {
        fileName: 'board.png',
        filePath: '/attachments/board.png'
      },
      secretShown: true,
      title: 'Best move?'
    },
    rootObj: {
      id: 200,
      contentType: 'video',
      title: 'GPT-4 Khan Academy In Depth Demo'
    },
    userId: 1
  });
  const bodySource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/index.tsx'
    ),
    'utf8'
  );
  const stylesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/styles/mainPreviewStyles.ts'
    ),
    'utf8'
  );
  const panelStylesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/styles/panelPreviewStyles.ts'
    ),
    'utf8'
  );

  assert.equal(sizing.main.size, 'subject-secret-media');
  assert.equal(sizing.target?.size, 'standard');
  assert.equal(sizing.card.bodyHeight, 'max(38.85rem, 388.5px)');
  assert.match(
    bodySource,
    /home-feed-card__subject-secret-answer--attachment-only/
  );
  assert.match(
    stylesSource,
    /home-feed-card__subject-secret-answer--attachment-only[\s\S]*justify-content: center/
  );
  assert.match(
    stylesSource,
    /home-feed-card__subject-secret-answer--attachment-only[\s\S]*width: min\(100%, 32rem\)/
  );
  assert.match(
    stylesSource,
    /home-feed-card__subject-secret-answer--attachment-only[\s\S]*height: 14rem/
  );
  assert.match(panelStylesSource, /size-subject-secret-media/);
});

test('keeps secret attachments and public media in media-sized subject buckets', () => {
  const secretAttachmentSizing = getFeedCardSizing({
    content: {
      contentType: 'subject',
      description: 'Short description',
      rewardLevel: 5,
      secretAttachment: {
        fileName: 'board.png',
        filePath: '/attachments/board.png'
      },
      secretShown: true,
      title: 'Prompt'
    },
    userId: 1
  });
  const publicMediaSizing = getFeedCardSizing({
    content: {
      contentType: 'subject',
      description: 'Short description',
      filePath: '/attachments/public.png',
      rewardLevel: 5,
      secretAnswer: 'short',
      secretShown: true,
      title: 'Prompt'
    },
    userId: 1
  });

  assert.equal(secretAttachmentSizing.main.size, 'subject-secret-media');
  assert.equal(secretAttachmentSizing.card.bodyHeight, 'max(25rem, 250px)');
  assert.equal(
    secretAttachmentSizing.card.mobileBodyHeight,
    'max(28rem, 280px)'
  );
  assert.equal(publicMediaSizing.main.size, 'subject-media');
  assert.equal(publicMediaSizing.card.bodyHeight, 'max(21rem, 210px)');
  assert.equal(publicMediaSizing.card.mobileBodyHeight, 'max(27rem, 270px)');
});

test('gives real secret-answer text enough root-subject panel space', () => {
  const content = {
    contentType: 'subject',
    rewardLevel: 2,
    rootId: 200,
    rootType: 'video',
    secretAnswer:
      'I think Mojang will add an update to the End dimension because we had updates to the overworld and the nether, but we never had an update to the End. Maybe there could be a new ore that generates only in the End.',
    secretShown: true,
    title: 'What do you think Mojang will add in the Minecraft 1.20 update?'
  };
  const sizing = getFeedCardSizing({
    content,
    rootObj: {
      id: 200,
      contentType: 'video',
      title: 'THE SPRING LOFT CONDO Video Presentation 21 Sep 2021'
    },
    userId: 1
  });

  assert.equal(sizing.main.size, 'standard');
  assert.equal(sizing.target?.size, 'standard');
  assert.equal(sizing.card.bodyHeight, 'max(33.85rem, 338.5px)');
  assert.deepEqual(
    getSubjectPreviewLineLimits({
      axis: 'desktop',
      content,
      hasDescriptionText: false,
      hasSecretAnswer: true,
      hasSecretAnswerText: true,
      hasSecretAttachment: false,
      hasTitle: true,
      size: sizing.main.size
    }),
    {
      descriptionMaxLines: 0,
      secretMaxLines: 3
    }
  );
});

test('lets long root-subject descriptions use dedicated text-heavy root space', () => {
  const content = {
    contentType: 'subject',
    description:
      "hello 😊\nFrom my own experience, I can say that gaming isn't just fun; it can be quite educational too. For instance, playing Diablo 2 back in high school taught me about arbitrage, which surprisingly came in handy later when I got into cryptocurrency. Plus, the whole idea of using XP and rankings on this educational website was inspired by video game mechanics. ".repeat(
        2
      ),
    rootId: 148,
    rootType: 'url',
    secretAnswer: '...',
    secretShown: true,
    title: 'Secret subject test!'
  };
  const sizing = getFeedCardSizing({
    content,
    rootObj: {
      id: 148,
      contentType: 'url',
      title: 'CoWordle'
    },
    userId: 1
  });

  assert.equal(sizing.main.size, 'subject-root-text');
  assert.equal(sizing.target?.size, 'standard');
  assert.deepEqual(
    getSubjectPreviewLineLimits({
      axis: 'desktop',
      content,
      hasDescriptionText: true,
      hasSecretAnswer: true,
      hasSecretAnswerText: true,
      hasSecretAttachment: false,
      hasTitle: true,
      size: sizing.main.size
    }),
    {
      descriptionMaxLines: 6,
      secretMaxLines: 1
    }
  );
});

test('keeps subject description styling separate from secret styling', () => {
  const bodySource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/index.tsx'
    ),
    'utf8'
  );
  const stylesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/styles/mainPreviewStyles.ts'
    ),
    'utf8'
  );
  const mobileStylesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/styles/mobilePreviewStyles.ts'
    ),
    'utf8'
  );
  const rootDescriptionBlock = stylesSource.match(
    /\.home-feed-card__subject-preview--with-root \.home-feed-card__subject-description \{([\s\S]*?)\n  \}/
  )?.[1];
  const subjectDescriptionBlock = stylesSource.match(
    /\n  \.home-feed-card__subject-description \{([\s\S]*?)\n  \}/
  )?.[1];

  assert.ok(rootDescriptionBlock);
  assert.ok(subjectDescriptionBlock);
  assert.doesNotMatch(rootDescriptionBlock, /background:/);
  assert.doesNotMatch(rootDescriptionBlock, /border:/);
  assert.match(rootDescriptionBlock, /color: inherit/);
  assert.doesNotMatch(rootDescriptionBlock, /Color\.gold|Color\.ivory/);
  assert.match(subjectDescriptionBlock, /font-family: inherit;/);
  assert.match(subjectDescriptionBlock, /font-size: inherit;/);
  assert.match(
    stylesSource,
    /\.home-feed-card__reflection-answer \{[\s\S]*line-height: 1\.36;/
  );
  assert.match(
    mobileStylesSource,
    /\.home-feed-card__subject-copy\s+\.home-feed-card__subject-description,[\s\S]*?\.home-feed-card__subject-copy\s+\.home-feed-card__subject-description p,[\s\S]*?\{\s+line-height: 1\.36;/
  );
  assert.match(
    bodySource,
    /const homeFeedPreviewLineHeight = HOME_FEED_MARKDOWN_LINE_HEIGHT;/
  );
  assert.match(
    bodySource,
    /const homeFeedPreviewRichTextStyle: React\.CSSProperties = \{\s+lineHeight: homeFeedPreviewLineHeight\s+\};/
  );
  assert.equal(
    (bodySource.match(/style=\{homeFeedPreviewRichTextStyle\}/g) || []).length,
    5
  );
  assert.doesNotMatch(
    subjectDescriptionBlock,
    /font-size: max\(1\.28rem, 12\.8px\)/
  );
  assert.match(stylesSource, /\.home-feed-card__subject-secret-answer \{/);
  assert.match(
    stylesSource,
    /\.home-feed-card__subject-secret-answer[\s\S]*background: \$\{Color\.ivory\(\)\}/
  );
});

test('keeps mobile main and target subject title typography explicit across variants', () => {
  const mobileStylesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/styles/mobilePreviewStyles.ts'
    ),
    'utf8'
  );
  const composedStylesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/styles.ts'
    ),
    'utf8'
  );
  const mainPreviewStylesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/styles/mainPreviewStyles.ts'
    ),
    'utf8'
  );
  const targetPreviewStylesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/styles/targetPreviewStyles.ts'
    ),
    'utf8'
  );
  const mainSubjectTitleRule = mobileStylesSource.match(
    /\.home-feed-card__subject-preview \.home-feed-card__subject-title \{([\s\S]*?)\n\s+\}/
  );
  const targetSubjectTitleRule = mobileStylesSource.match(
    /\.home-feed-card__target-subject \.home-feed-card__target-copy > h4 \{([\s\S]*?)\n\s+\}/
  );
  const genericHeadingRule = mobileStylesSource.match(
    /\n\s+h3:where\(:not\(\.rich-text--block-preview \*\), \.rich-text-embedded-component \*\) \{([\s\S]*?)\n\s+\}/
  );

  assert.ok(mainSubjectTitleRule);
  assert.ok(targetSubjectTitleRule);
  assert.ok(genericHeadingRule);
  assert.match(
    mainSubjectTitleRule[1],
    /font-size: max\(1\.811rem, 18\.11px\) !important;/
  );
  assert.match(mainSubjectTitleRule[1], /line-height: 1\.24;/);
  assert.match(targetSubjectTitleRule[1], /font-size: max\(1\.8rem, 18px\);/);
  assert.match(targetSubjectTitleRule[1], /line-height: 1\.24;/);
  // Target titles retain the existing 18px floor when the root font shrinks.
  assert.ok(
    mobileStylesSource.indexOf(mainSubjectTitleRule[0]) >
      mobileStylesSource.indexOf(genericHeadingRule[0])
  );
  assert.ok(
    mobileStylesSource.indexOf(targetSubjectTitleRule[0]) >
      mobileStylesSource.indexOf(genericHeadingRule[0])
  );
  assert.doesNotMatch(genericHeadingRule[1], /font-size: 1\.9rem;/);
  assert.match(
    composedStylesSource,
    /mainPreviewStyles[\s\S]*mobilePreviewStyles/
  );
  assert.match(
    composedStylesSource,
    /targetPreviewStyles[\s\S]*mobilePreviewStyles/
  );

  for (const variantSelector of [
    '.home-feed-card__subject-preview--root-compact\n    .home-feed-card__subject-title',
    '.home-feed-card__subject-preview--minimal\n    .home-feed-card__subject-title'
  ]) {
    assert.ok(getCssBlock(mainPreviewStylesSource, variantSelector));
    assert.ok(
      getCssSelectorClassCount(
        '.home-feed-card__subject-preview .home-feed-card__subject-title'
      ) >= getCssSelectorClassCount(variantSelector)
    );
  }
  assert.ok(
    getCssSelectorClassCount(
      '.home-feed-card__target-subject .home-feed-card__target-copy > h4'
    ) > getCssSelectorClassCount('.home-feed-card__target-copy h4')
  );
  assert.ok(
    getCssBlock(targetPreviewStylesSource, '.home-feed-card__target-copy h4')
  );
});

test('reserves the picture frame through hydration unless replying to a comment', () => {
  const content = {
    contentType: 'comment',
    content: 'Nice!',
    rootType: 'picture',
    rootId: 1
  };
  const rootObj = { id: 1, src: '/portrait.jpg' };
  for (const root of [{}, rootObj]) {
    assert.equal(
      getFeedCardSizing({ content, rootObj: root, userId: 1 }).target?.size,
      'picture'
    );
  }
  const targetObj = { comment: { id: 5, content: 'Nice too!' } };
  assert.equal(
    getFeedCardSizing({ content, rootObj, targetObj, userId: 1 }).target?.size,
    'standard'
  );
});

test('protects crowded target-subject titles before lower-priority preview rows', () => {
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content: 'it had no four and had two 9, so I fixed it ^^'
    },
    targetObj: {
      subject: {
        description: "Skystar's Anime Picture Shop\n\nJoin my group plz!",
        filePath: '/attachments/shop.png',
        id: 44,
        rewardLevel: 2,
        title: "Skystar's Anime Picture Shop",
        uploader: { username: 'Skystar' }
      }
    },
    userId: 1
  });
  const targetPreviewSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/TargetPreview.tsx'
    ),
    'utf8'
  );
  const wideSubjectPreviewSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/components/Subjects/WideSubjectEmbedPreview.tsx'
    ),
    'utf8'
  );
  const subjectTargetPreviewSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/components/Subjects/HomeFeedSubjectTargetPreview.tsx'
    ),
    'utf8'
  );
  const mobileStylesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/styles/mobilePreviewStyles.ts'
    ),
    'utf8'
  );
  const targetSubjectCopyBlock = getCssBlock(
    wideSubjectPreviewSource,
    '.home-feed-card__target-copy'
  );
  const protectedTitleRule = wideSubjectPreviewSource.match(
    /\.home-feed-card__target-copy > h4 \{([\s\S]*?)\n\s+\}/
  );
  const targetTitleMinHeightRule = wideSubjectPreviewSource.match(
    /\.home-feed-card__target-copy > h4 \{[\s\S]*?min-height: max\(2\.25rem, 22\.5px\);[\s\S]*?\n\s+\}/
  );
  const metadataBlock = getCssBlock(
    wideSubjectPreviewSource,
    '.home-feed-card__target-subject-meta'
  );
  const descriptionSlotBlock = getCssBlock(
    wideSubjectPreviewSource,
    '.home-feed-card__target-subject-description-slot'
  );
  const mobileTitleMinHeightRule = mobileStylesSource.match(
    /\.home-feed-card__target-subject \.home-feed-card__target-copy > h4 \{[\s\S]*?min-height: max\(2\.36rem, 23\.6px\);[\s\S]*?\n\s+\}/
  );

  assert.equal(sizing.target?.size, 'standard');
  assert.match(
    sizing.target?.className || '',
    /home-feed-card__target-preview--size-standard/
  );
  assert.match(
    targetPreviewSource,
    /<WideSubjectEmbedPreview[\s\S]*subject=\{target\}/
  );
  assert.match(
    subjectTargetPreviewSource,
    /className="home-feed-card__target-subject-description-slot"/
  );
  assert.match(
    subjectTargetPreviewSource,
    /className="home-feed-card__target-subject-description"/
  );
  assert.match(targetSubjectCopyBlock, /height: auto;/);
  assert.match(targetSubjectCopyBlock, /min-height: 0;/);
  assert.match(targetSubjectCopyBlock, /overflow: hidden;/);
  assert.ok(protectedTitleRule);
  assert.match(protectedTitleRule[1], /flex: 0 0 auto;/);
  assert.ok(targetTitleMinHeightRule);
  assert.match(metadataBlock, /flex: 0 0 auto;/);
  assert.match(metadataBlock, /min-height: max\(1\.37rem, 13\.7px\);/);
  assert.match(descriptionSlotBlock, /flex: 1 1 auto;/);
  assert.match(descriptionSlotBlock, /min-height: 0;/);
  assert.match(descriptionSlotBlock, /overflow: hidden;/);
  assert.doesNotMatch(wideSubjectPreviewSource, /CompactEffortStrip/);
  assert.ok(mobileTitleMinHeightRule);
});

test('uses compact rich embed bucket for sparse internal RichText embeds', () => {
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content: 'hi ![1318](/subjects/1318)'
    },
    userId: 1
  });

  assert.equal(sizing.main.size, 'rich-embed-compact');
  assert.equal(sizing.flags.hasRichTextEmbed, true);
});

test('uses confirmed file extensions without misclassifying opaque image URLs', () => {
  const imageEmbed = getMarkdownImageEmbedPreview(
    '![Vietnam pool](https://cdn.example.com/vietnam.jpg)'
  );
  const pdfEmbed = getMarkdownImageEmbedPreview(
    '![Trip notes](https://cdn.example.com/trip-notes.pdf?download=1)'
  );
  const unknownFileEmbed = getMarkdownImageEmbedPreview(
    '![Trip notes](https://cdn.example.com/download/asset)'
  );
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content:
        'TRIIP TO VIETNAM\n\n![Vietnam pool](https://cdn.example.com/vietnam.jpg)'
    },
    userId: 1
  });
  const longTextSizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content: `${'Long-form image context must retain its uncropped contained preview. '.repeat(
        3
      )}\n\n![Diagram](https://cdn.example.com/diagram.png)`
    },
    userId: 1
  });
  const imageOnlySizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content: '![Diagram](https://cdn.example.com/diagram.png)'
    },
    userId: 1
  });
  const pdfSizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content:
        'TRIIP TO VIETNAM\n\n![Trip notes](https://cdn.example.com/trip-notes.pdf?download=1)'
    },
    userId: 1
  });
  const unknownFileSizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content:
        'TRIIP TO VIETNAM\n\n![Trip notes](https://cdn.example.com/download/asset)'
    },
    userId: 1
  });
  const bodySource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/index.tsx'
    ),
    'utf8'
  );
  const mainStylesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/styles/mainPreviewStyles.ts'
    ),
    'utf8'
  );
  const mobileStylesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/styles/mobilePreviewStyles.ts'
    ),
    'utf8'
  );

  assert.equal(sizing.main.size, 'rich-image-compact');
  assert.equal(longTextSizing.main.size, 'rich-embed');
  assert.equal(imageOnlySizing.main.size, 'rich-embed');
  assert.equal(pdfSizing.main.size, 'standard');
  assert.equal(unknownFileSizing.main.size, 'rich-image-compact');
  assert.equal(sizing.card.size, 'rich-embed-card');
  assert.equal(sizing.card.bodyHeight, 'max(20rem, 200px)');
  assert.equal(sizing.card.mobileBodyHeight, 'max(15.5rem, 155px)');
  assert.equal(isMarkdownImageFileEmbed(imageEmbed), true);
  assert.equal(isMarkdownImageFileEmbed(pdfEmbed), false);
  assert.equal(isMarkdownImageFileEmbed(unknownFileEmbed), false);
  assert.equal(shouldAttemptMarkdownImagePreview(imageEmbed), true);
  assert.equal(shouldAttemptMarkdownImagePreview(pdfEmbed), false);
  assert.equal(shouldAttemptMarkdownImagePreview(unknownFileEmbed), true);
  assert.equal(isMarkdownFileEmbed(imageEmbed), false);
  assert.equal(isMarkdownFileEmbed(pdfEmbed), true);
  assert.equal(isMarkdownFileEmbed(unknownFileEmbed), false);
  assert.deepEqual(
    getMarkdownEmbedFileInfo(
      'https://cdn.example.com/trip%20notes.pdf?download=1#page=2'
    ),
    {
      extension: 'pdf',
      fileName: 'trip notes.pdf',
      fileType: 'pdf'
    }
  );
  assert.deepEqual(
    getMarkdownEmbedFileInfo('https://cdn.example.com/download/3JR4WRK2'),
    {
      extension: '',
      fileName: '3JR4WRK2',
      fileType: 'other'
    }
  );
  assert.deepEqual(getMarkdownEmbedFileInfo('https://cdn.example.com'), {
    extension: '',
    fileName: 'Image unavailable',
    fileType: 'other'
  });
  assert.deepEqual(
    getMarkdownEmbedFileInfo('https://cdn.example.com/files/archive.zip'),
    {
      extension: 'zip',
      fileName: 'archive.zip',
      fileType: 'archive'
    }
  );
  assert.deepEqual(
    getMarkdownEmbedFileInfo('https://cdn.example.com/files/readme.md'),
    {
      extension: 'md',
      fileName: 'readme.md',
      fileType: 'text'
    }
  );
  assert.match(
    bodySource,
    /const isImageEmbed = shouldAttemptMarkdownImagePreview\(imageEmbed\);[\s\S]*?const isCompactImageEmbed =[\s\S]*?isImageEmbed &&[\s\S]*?resolvedSizing\.main\.size === 'rich-image-compact';/
  );
  assert.match(
    bodySource,
    /isImageEmbed \? ' home-feed-card__rich-embed-preview--image'/
  );
  assert.match(
    bodySource,
    /isCompactImageEmbed[\s\S]*?home-feed-card__rich-embed-preview--compact-image/
  );
  assert.match(
    mainStylesSource,
    /\.home-feed-card__rich-embed-preview--with-text\.home-feed-card__rich-embed-preview--compact-image \{[\s\S]*?grid-template-columns: minmax\(0, 1fr\) minmax\(13rem, 14\.5rem\);[\s\S]*?align-items: center;/
  );
  assert.match(
    mainStylesSource,
    /\.home-feed-card__rich-embed-preview--with-text\.home-feed-card__rich-embed-preview--compact-image[\s\S]*?> \.home-feed-card__rich-embed-image \{[\s\S]*?height: auto;[\s\S]*?aspect-ratio: 4 \/ 5;[^}]*object-fit: contain;/
  );
  assert.match(
    mainStylesSource,
    /\.home-feed-card__rich-embed-preview--with-text\.home-feed-card__rich-embed-preview--image[\s\S]*?> \.home-feed-card__rich-embed-image \{[\s\S]*?border: 0;[\s\S]*?background: transparent;/
  );
  assert.match(
    mobileStylesSource,
    /\.home-feed-card__rich-embed-preview--with-text\.home-feed-card__rich-embed-preview--compact-image \{[\s\S]*?grid-template-columns: minmax\(0, 1fr\) minmax\(8\.5rem, 10\.5rem\);/
  );
});

test('classifies ordinary and Shorts YouTube links as video embeds', () => {
  const videoId = 'dQw4w9WgXcQ';
  const watchEmbed = getMarkdownImageEmbedPreview(
    `![watch](https://www.youtube.com/watch?v=${videoId}&feature=shared)`
  );
  const mobileWatchEmbed = getMarkdownImageEmbedPreview(
    `![watch](https://m.youtube.com/watch?app=desktop&v=${videoId})`
  );
  const shortsEmbed = getMarkdownImageEmbedPreview(
    `![watch](https://youtube.com/shorts/${videoId}?feature=share)`
  );
  const storedEscapedWatchEmbed = getMarkdownImageEmbedPreview(
    `![watch](https://www.youtube.com/watch?v\\=${videoId})`
  );
  const nonYouTubeEmbed = getMarkdownImageEmbedPreview(
    `![watch](https://example.com/watch?v=${videoId})`
  );

  assert.equal(watchEmbed?.type, 'youtube');
  assert.equal(mobileWatchEmbed?.type, 'youtube');
  assert.equal(shortsEmbed?.type, 'youtube');
  assert.equal(storedEscapedWatchEmbed?.type, 'youtube');
  assert.equal(nonYouTubeEmbed?.type, 'image');
});

test('promotes opaque subject image endpoints and content-sizes real file embeds', () => {
  const opaqueGifSizing = getFeedCardSizing({
    content: {
      contentType: 'subject',
      description:
        'A typing Snoopy GIF\n\n![Snoopy](https://cdn.example.com/3JR4WRK2)',
      title: 'New text and image effects'
    },
    userId: 1
  });
  const pdfSizing = getFeedCardSizing({
    content: {
      contentType: 'subject',
      description:
        'Read the attached notes\n\n![Lesson notes](https://cdn.example.com/lesson-notes.pdf)',
      title: "Today's lesson"
    },
    userId: 1
  });

  assert.equal(opaqueGifSizing.flags.hasRichTextEmbed, false);
  assert.equal(opaqueGifSizing.main.size, 'rich-image-compact');
  assert.equal(pdfSizing.flags.hasRichTextEmbed, true);
  assert.equal(pdfSizing.main.size, 'subject-comment-embed');
  assert.notEqual(pdfSizing.card.bodyHeight, 'max(34rem, 340px)');
});

test('matches AI card modal coin styling in rich text compact previews', () => {
  const compactPreviewSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/components/Texts/RichText/Markdown/EmbeddedComponent/InternalComponent/AICardComponent/CompactPreview.tsx'
    ),
    'utf8'
  );
  const marketDetailsSource = readFileSync(
    path.resolve(__dirname, '../src/components/AICardMarketDetails.tsx'),
    'utf8'
  );
  const previewSource = readFileSync(
    path.resolve(__dirname, '../src/components/AICardPreview.tsx'),
    'utf8'
  );

  assert.match(compactPreviewSource, /<AICardPreview/);
  // the live copy of the card (a trade passes { id } stubs past its 5th card)
  assert.match(previewSource, /<AICardMarketDetails card=\{displayedCard\}/);

  assert.match(
    marketDetailsSource,
    /compact-ai-card-preview__stat compact-ai-card-preview__stat--listed/
  );
  assert.match(
    marketDetailsSource,
    /<Icon\s+style=\{\{ color: Color\.brownOrange\(\) \}\}\s+icon="coins"\s+\/>/
  );
  assert.match(
    marketDetailsSource,
    /className="compact-ai-card-preview__coin-price"/
  );
  assert.match(
    marketDetailsSource,
    /\.compact-ai-card-preview__stat--listed b \{[\s\S]*gap: 0\.5rem;/
  );
  assert.match(
    marketDetailsSource,
    /\.compact-ai-card-preview__coin-price \{[\s\S]*color: \$\{Color\.darkerGray\(\)\};/
  );
});

test('sizes subject AI-card markdown embeds for the card and description', () => {
  const description =
    'Looking forward to the next chapter\n\n![focus](/ai-cards?cardId=1267)';
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'subject',
      description,
      title: 'final fantasy'
    },
    userId: 1
  });
  const bodySource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/index.tsx'
    ),
    'utf8'
  );
  const stylesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/styles/mainPreviewStyles.ts'
    ),
    'utf8'
  );
  const primitivesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/PreviewPrimitives.tsx'
    ),
    'utf8'
  );
  const embedCopyBlock = stylesSource.match(
    /\.home-feed-card__subject-preview--with-embed \.home-feed-card__subject-copy \{([\s\S]*?)\n  \}/
  )?.[1];
  const embedTextStackBlock = stylesSource.match(
    /\.home-feed-card__subject-preview--with-embed\s+\.home-feed-card__subject-copy\s+\.home-feed-card__subject-text-stack \{([\s\S]*?)\n  \}/
  )?.[1];

  assert.equal(sizing.main.size, 'subject-comment-embed');
  assert.equal(sizing.flags.hasRichTextEmbed, true);
  assert.equal(sizing.card.bodyHeight, sizing.card.commentEmbedPanelHeight);
  assert.ok(parseFloat(sizing.card.bodyHeight.slice(4)) < 34);
  assert.ok(parseFloat(sizing.card.mobileBodyHeight.slice(4)) < 36);
  assert.deepEqual(getMarkdownImageEmbedPreview(description), {
    alt: 'focus',
    src: '/ai-cards?cardId=1267',
    type: 'internal'
  });
  assert.equal(
    removeMarkdownImageEmbeds(description),
    'Looking forward to the next chapter'
  );
  assert.match(
    bodySource,
    /const descriptionEmbed = getMarkdownImageEmbedPreview\(description\);/
  );
  assert.match(
    bodySource,
    /const descriptionText = descriptionEmbed\s+\? removeMarkdownImageEmbeds\(description\)\s+: description;/
  );
  assert.match(
    bodySource,
    /const promotedDescriptionAttachmentEmbed =\s+!attachmentPreview && shouldAttemptMarkdownImagePreview\(descriptionEmbed\)\s+\? descriptionEmbed\s+: null;/
  );
  assert.match(
    bodySource,
    /const richDescriptionEmbed = promotedDescriptionAttachmentEmbed\s+\? null\s+: descriptionEmbed;/
  );
  assert.match(
    bodySource,
    /\{richDescriptionEmbed \? \(\s+<MarkdownEmbedPreview\s+className="home-feed-card__subject-embed-preview"\s+contentId=\{contentId\}\s+contentType=\{contentType\}\s+embed=\{richDescriptionEmbed\}/
  );
  assert.match(bodySource, /function renderRichTextEmbedPreview/);
  assert.match(bodySource, /className="home-feed-card__rich-embed-image"/);
  assert.match(
    primitivesSource,
    /internalLinkType === 'subjects'[\s\S]*home-feed-card__rich-embed-internal--subject/
  );
  assert.match(
    stylesSource,
    /\.home-feed-card__rich-embed-preview--with-text[\s\S]*\.home-feed-card__rich-embed-image\.home-feed-card__rich-embed-internal:not\([\s\S]*home-feed-card__rich-embed-internal--comment[\s\S]*border: 0;[\s\S]*background: transparent;/
  );
  assert.match(
    stylesSource,
    /\.home-feed-card__subject-embed-preview:has\([\s\S]*compact-main-content-embed--ai-story-card:not[\s\S]*compact-main-content-embed--ai-story-has-image[\s\S]*flex: 0 0 auto;[\s\S]*align-self: start;/
  );
  assert.match(
    stylesSource,
    /\.home-feed-card__subject-embed-preview[\s\S]*\.compact-main-content-embed--ai-story-card:not\([\s\S]*compact-main-content-embed--ai-story-has-image[\s\S]*height: auto;[\s\S]*max-height: none;/
  );
  assert.ok(embedCopyBlock);
  assert.match(embedCopyBlock, /min-height: 0;/);
  assert.match(embedCopyBlock, /height: 100%;/);
  assert.ok(embedTextStackBlock);
  assert.match(embedTextStackBlock, /flex: 0 0 auto;/);
  assert.match(embedTextStackBlock, /height: auto;/);
  assert.match(embedTextStackBlock, /overflow: hidden;/);
});

test('reuses the Continue Watching video tile for compact XP video embeds', () => {
  const content = 'here you go\n\n![Video](/videos/24312)';
  const videoOnlyContent = '![Video](/videos/24312)';
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content
    },
    userId: 1
  });
  const videoOnlySizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content: videoOnlyContent
    },
    userId: 1
  });
  const bodySource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/index.tsx'
    ),
    'utf8'
  );
  const mainStylesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/styles/mainPreviewStyles.ts'
    ),
    'utf8'
  );
  const mobileStylesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/styles/mobilePreviewStyles.ts'
    ),
    'utf8'
  );
  const primitivesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/PreviewPrimitives.tsx'
    ),
    'utf8'
  );
  const mainContentSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/components/Texts/RichText/Markdown/EmbeddedComponent/InternalComponent/MainContentComponent.tsx'
    ),
    'utf8'
  );
  const videoThumbSource = readFileSync(
    path.resolve(__dirname, '../src/components/VideoThumb.tsx'),
    'utf8'
  );
  const continueWatchingSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Explore/Videos/ContinueWatchingPanel.tsx'
    ),
    'utf8'
  );

  assert.deepEqual(getMarkdownImageEmbedPreview(content), {
    alt: 'Video',
    src: '/videos/24312',
    type: 'internal'
  });
  assert.equal(sizing.main.size, 'rich-embed-compact');
  assert.equal(videoOnlySizing.main.size, 'rich-embed-compact');
  assert.match(
    mainStylesSource,
    /\.home-feed-card__rich-embed-preview--with-text \{[\s\S]*?grid-template-columns: minmax\(0, 1fr\) minmax\(16rem, 40%\);[\s\S]*?\}/
  );
  assert.match(
    mobileStylesSource,
    /\.home-feed-card__rich-embed-preview--with-text,[\s\S]*?grid-template-columns: minmax\(0, 1fr\) minmax\(8\.5rem, 34%\);/
  );
  assert.match(
    mainStylesSource,
    /\.home-feed-card__rich-embed-image\.home-feed-card__rich-embed-internal:not\([\s\S]*?home-feed-card__rich-embed-internal--comment[\s\S]*?\) \{[\s\S]*?border: 0;[\s\S]*?background: transparent;[\s\S]*?\}/
  );
  assert.match(
    primitivesSource,
    /internalLinkType === 'videos'[\s\S]*home-feed-card__rich-embed-internal--video/
  );
  assert.match(
    mainStylesSource,
    /\.home-feed-card__rich-embed-preview--with-text[\s\S]*?\.home-feed-card__rich-embed-internal--video \{[\s\S]*?align-items: center;[\s\S]*?\}/
  );
  assert.match(
    bodySource,
    /const isVideoOnlyEmbed =[\s\S]*?!hasText && internalEmbedInfo\?\.kind === 'video';[\s\S]*?isVideoOnlyEmbed[\s\S]*?home-feed-card__rich-embed-preview--video-only/
  );
  assert.match(
    mainStylesSource,
    /\.home-feed-card__rich-embed-preview--video-only[\s\S]*?> \.home-feed-card__rich-embed-internal--video \{[\s\S]*?width: min\(100%, 30rem\);[\s\S]*?height: auto;[\s\S]*?max-height: 100%;[\s\S]*?align-items: center;[\s\S]*?justify-content: center;/
  );
  assert.match(
    mobileStylesSource,
    /\.home-feed-card__rich-embed-preview--video-only[\s\S]*?> \.home-feed-card__rich-embed-internal--video \{[\s\S]*?width: min\(100%, 27rem\);/
  );
  assert.match(
    mainContentSource,
    /contentType === 'video' && embedPreviewMode !== 'compactComment'[\s\S]*?<VideoThumb[\s\S]*?showMetadata=\{false\}[\s\S]*?video=\{\{ \.\.\.content, id: contentId \}\}/
  );
  assert.match(
    videoThumbSource,
    /showMetadata = true[\s\S]*?<VideoThumbImage[\s\S]*?\{showMetadata \? \(/
  );
  assert.match(
    continueWatchingSource,
    /<VideoThumb[\s\S]*?video=\{video\}[\s\S]*?user=\{video\.uploader\}/
  );
});

test('expands attachment-only image comments into full-width media frames', () => {
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content: '',
      fileName: '1768454621269-pzfdsq.svg',
      filePath: '/attachments/1768454621269-pzfdsq.svg'
    },
    userId: 1
  });
  const bodySource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/index.tsx'
    ),
    'utf8'
  );
  const subjectMediaPreviewSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/components/Subjects/SubjectMediaPreview.tsx'
    ),
    'utf8'
  );
  const fileViewerSource = readFileSync(
    path.resolve(__dirname, '../src/components/ContentFileViewer/index.tsx'),
    'utf8'
  );
  const imagePreviewSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/components/ContentFileViewer/ImagePreview.tsx'
    ),
    'utf8'
  );
  const stylesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/styles/mainPreviewStyles.ts'
    ),
    'utf8'
  );
  const attachmentPreviewBlock = stylesSource.match(
    /\.home-feed-card__attachment-preview \{([\s\S]*?)\n  \}/
  )?.[1];
  const videoAttachmentBlock = stylesSource.match(
    /\.home-feed-card__video-attachment \{([\s\S]*?)\n  \}/
  )?.[1];
  const videoMediaBlock = stylesSource.match(
    /\.home-feed-card__video-attachment img,\n  \.home-feed-card__video-attachment video \{([\s\S]*?)\n  \}/
  )?.[1];
  const videoPlayBlock = stylesSource.match(
    /\.home-feed-card__video-attachment-play \{([\s\S]*?)\n  \}/
  )?.[1];
  const videoTitleBlock = stylesSource.match(
    /\.home-feed-card__video-attachment-title \{([\s\S]*?)\n  \}/
  )?.[1];

  assert.equal(sizing.main.size, 'media-attachment');
  assert.equal(sizing.card.size, 'media-card');
  assert.equal(sizing.card.bodyHeight, 'max(40rem, 400px)');
  assert.equal(sizing.card.mobileBodyHeight, 'max(25rem, 250px)');
  assert.match(bodySource, /home-feed-card__attachment-only-preview/);
  assert.match(bodySource, /home-feed-card__attachment-only-preview--media/);
  assert.match(
    bodySource,
    /attachmentFileType === 'image' \|\| attachmentFileType === 'video'/
  );
  assert.match(bodySource, /`comment-\$\{attachmentFileType\}`/);
  assert.match(
    bodySource,
    /import \{ AttachmentSurface \} from '~\/components\/Subjects\/SubjectMediaPreview';/
  );
  assert.match(subjectMediaPreviewSource, /export function AttachmentSurface/);
  assert.match(subjectMediaPreviewSource, /fillUnavailablePreview/);
  assert.match(
    fileViewerSource,
    /fillUnavailablePreview=\{fillUnavailablePreview\}/
  );
  assert.match(
    subjectMediaPreviewSource,
    /fillPreview=\{fileType === 'image'\}/
  );
  assert.match(
    subjectMediaPreviewSource,
    /previewObjectFit=\{fileType === 'image' \? 'contain' : undefined\}/
  );
  assert.match(fileViewerSource, /fillPreview=\{fillPreview\}/);
  assert.match(fileViewerSource, /previewObjectFit=\{previewObjectFit\}/);
  assert.match(
    imagePreviewSource,
    /height: \$\{fillUnavailablePreview \? '100%' : 'auto'\}/
  );
  assert.match(
    imagePreviewSource,
    /border: \$\{fillUnavailablePreview[\s\S]*\? '0'/
  );
  assert.ok(attachmentPreviewBlock);
  assert.match(attachmentPreviewBlock, /width: 100%;/);
  assert.match(stylesSource, /aspect-ratio: 16 \/ 9;/);
  assert.match(
    stylesSource,
    /home-feed-card__attachment-preview--comment-image img[\s\S]*object-fit: contain/
  );
  assert.ok(videoAttachmentBlock);
  assert.doesNotMatch(videoAttachmentBlock, /cursor: pointer;/);
  assert.ok(videoMediaBlock);
  assert.match(videoMediaBlock, /object-fit: contain;/);
  assert.match(videoMediaBlock, /pointer-events: none;/);
  assert.ok(videoPlayBlock);
  assert.match(videoPlayBlock, /pointer-events: none;/);
  assert.ok(videoTitleBlock);
  assert.match(videoTitleBlock, /width: fit-content;/);
  assert.doesNotMatch(videoTitleBlock, /right:/);
  assert.match(videoTitleBlock, /pointer-events: none;/);
  assert.match(imagePreviewSource, /previewObjectFit \|\| 'cover'/);
});

test('expands attachment-only video comments into media frames', () => {
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content: '',
      fileName: '1712570559.mp4',
      filePath: '/attachments/1712570559.mp4'
    },
    userId: 1
  });
  const bodySource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/index.tsx'
    ),
    'utf8'
  );
  const stylesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/styles/mainPreviewStyles.ts'
    ),
    'utf8'
  );

  assert.equal(sizing.main.size, 'media-attachment');
  assert.equal(sizing.card.size, 'media-card');
  assert.equal(sizing.card.bodyHeight, 'max(40rem, 400px)');
  assert.equal(sizing.card.mobileBodyHeight, 'max(25rem, 250px)');
  assert.match(bodySource, /home-feed-card__attachment-only-preview--media/);
  assert.match(
    bodySource,
    /attachmentFileType === 'image' \|\| attachmentFileType === 'video'/
  );
  assert.match(bodySource, /`comment-\$\{attachmentFileType\}`/);
  assert.match(stylesSource, /aspect-ratio: 16 \/ 9;/);
  assert.match(
    stylesSource,
    /home-feed-card__attachment-preview--comment-video video[\s\S]*object-fit: contain/
  );
});

test('reserves extra height for mixed comment text and media attachments', () => {
  for (const fileName of ['diagram.png', 'demo.mp4']) {
    const sizing = getFeedCardSizing({
      content: {
        contentType: 'comment',
        content:
          'Here is the media attachment with enough text to prove the frame still gets reserved.',
        fileName,
        filePath: `/attachments/${fileName}`
      },
      userId: 1
    });

    assert.equal(sizing.main.size, 'media-attachment-with-text', fileName);
    assert.equal(sizing.main.textMaxLines, 2, fileName);
    assert.equal(sizing.card.size, 'media-card', fileName);
    assert.equal(sizing.card.bodyHeight, 'max(45rem, 450px)', fileName);
    assert.equal(sizing.card.mobileBodyHeight, 'max(31rem, 310px)', fileName);
  }
});

test('keeps non-previewable attachment-only files compact', () => {
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content: '',
      fileName: 'worksheet.pdf',
      filePath: '/attachments/worksheet.pdf'
    },
    userId: 1
  });

  assert.equal(sizing.main.size, 'attachment-only');
  assert.equal(sizing.card.size, 'compact-card');
  assert.equal(sizing.card.bodyHeight, 'max(12rem, 120px)');
  assert.equal(sizing.card.mobileBodyHeight, 'max(11rem, 110px)');
});

test('uses comment text plus profile target for comments rooted on profile messages', () => {
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content: 'ok',
      rootType: 'user',
      targetObj: {
        contentType: 'user',
        user: { id: 5, username: 'mikey' }
      }
    },
    rootObj: { id: 5, username: 'mikey' },
    userId: 1
  });

  assert.equal(sizing.main.size, 'compact');
  assert.equal(sizing.target?.size, 'standard');
  assert.equal(sizing.card.hasTarget, true);
  assert.equal(sizing.card.size, 'comment-with-target-card');
});

test('uses preview root object when hook state is still empty', () => {
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content: 'reply',
      rootObj: { id: 123, contentType: 'video' },
      rootType: 'video'
    },
    rootObj: {},
    userId: 1
  });

  assert.equal(sizing.target?.size, 'standard');
  assert.equal(sizing.card.hasTarget, true);
  assert.equal(sizing.card.size, 'comment-with-target-card');
});

test('uses reflection buckets from answer length', () => {
  assert.equal(
    getFeedCardSizing({
      content: {
        contentType: 'dailyReflection',
        description: 'Short answer.',
        question: 'Question?'
      },
      userId: 1
    }).main.size,
    'reflection-tight'
  );

  assert.equal(
    getFeedCardSizing({
      content: {
        contentType: 'dailyReflection',
        description: 'A long reflection. '.repeat(70),
        question: 'Question?'
      },
      userId: 1
    }).main.size,
    'reflection-tall'
  );
});

test('uses layout-aware answer lines for daily reflection previews', () => {
  const mediumContent = {
    contentType: 'dailyReflection',
    description: 'A medium reflection. '.repeat(20),
    question: 'Question?'
  };
  const mediumSizing = getFeedCardSizing({ content: mediumContent, userId: 1 });

  assert.equal(mediumSizing.main.size, 'reflection');
  assert.equal(
    getDailyReflectionAnswerPreviewMaxLines({
      axis: 'desktop',
      content: mediumContent,
      maxLines: mediumSizing.main.reflectionAnswerMaxLines,
      size: mediumSizing.main.size
    }),
    7
  );

  const content = {
    contentType: 'dailyReflection',
    description: 'A long reflection. '.repeat(70),
    isRefined: true,
    question:
      'When was the last time a question grabbed your mind and would not let go, the kind you kept turning over during quiet moments, and why?',
    streakAtTime: 1,
    xpAwarded: 10000
  };
  const sizing = getFeedCardSizing({ content, userId: 1 });

  assert.equal(sizing.main.size, 'reflection-tall');
  assert.equal(sizing.card.bodyHeight, 'max(34rem, 340px)');
  assert.equal(sizing.card.desktopHeight, 'calc(max(45.9rem, 459px) + 2px)');
  assert.equal(sizing.card.mobileHeight, 'calc(max(43.75rem, 437.5px) + 2px)');
  assert.equal(sizing.card.placeholderHeight, sizing.card.desktopHeight);
  assert.equal(sizing.main.reflectionAnswerMaxLines, 13);
  assert.equal(
    getDailyReflectionAnswerPreviewMaxLines({
      axis: 'desktop',
      content,
      maxLines: sizing.main.reflectionAnswerMaxLines,
      size: sizing.main.size
    }),
    7
  );
  assert.equal(
    getDailyReflectionAnswerPreviewMaxLines({
      axis: 'mobile',
      content,
      maxLines: sizing.main.reflectionAnswerMaxLines,
      size: sizing.main.size
    }),
    7
  );
});

test('uses layout-aware description lines for subjects with secret answers', () => {
  const content = {
    contentType: 'subject',
    description:
      'Inktober is a drawing challenge where you have to create a drawing everyday throughout October and share it on social media. '.repeat(
        5
      ),
    rewardLevel: 4,
    secretAnswer: '.',
    title: 'let me think of something',
    userId: 1
  };
  const sizing = getFeedCardSizing({ content, userId: 1 });

  assert.equal(sizing.main.size, 'subject-tall');
  assert.equal(sizing.main.subjectDescriptionMaxLines, 12);
  assert.equal(sizing.card.bodyHeight, 'max(32rem, 320px)');
  assert.equal(sizing.card.desktopHeight, 'calc(max(43.9rem, 439px) + 2px)');
  assert.equal(sizing.card.mobileHeight, 'calc(max(41.75rem, 417.5px) + 2px)');
  assert.deepEqual(
    getSubjectPreviewLineLimits({
      axis: 'desktop',
      content,
      hasDescriptionText: true,
      hasSecretAnswer: true,
      hasSecretAnswerText: true,
      hasSecretAttachment: false,
      hasTitle: true,
      size: sizing.main.size
    }),
    {
      descriptionMaxLines: 6,
      secretMaxLines: 1
    }
  );
  assert.deepEqual(
    getSubjectPreviewLineLimits({
      axis: 'mobile',
      content,
      hasDescriptionText: true,
      hasSecretAnswer: true,
      hasSecretAnswerText: true,
      hasSecretAttachment: false,
      hasTitle: true,
      size: sizing.main.size
    }),
    {
      descriptionMaxLines: 8,
      secretMaxLines: 1
    }
  );
});

test('reserves space for long secret answers in subject previews', () => {
  const content = {
    contentType: 'subject',
    description:
      'Inktober is a drawing challenge where you have to create a drawing everyday throughout October and share it on social media. '.repeat(
        5
      ),
    rewardLevel: 4,
    secretAnswer:
      'This private note is long enough to require several lines in the yellow secret answer preview. '.repeat(
        4
      ),
    title: 'let me think of something',
    userId: 1
  };
  const sizing = getFeedCardSizing({ content, userId: 1 });

  assert.deepEqual(
    getSubjectPreviewLineLimits({
      axis: 'desktop',
      content,
      hasDescriptionText: true,
      hasSecretAnswer: true,
      hasSecretAnswerText: true,
      hasSecretAttachment: false,
      hasTitle: true,
      size: sizing.main.size
    }),
    {
      descriptionMaxLines: 5,
      secretMaxLines: 3
    }
  );
});

test('keeps long public subject content with secret messages in tall space', () => {
  assert.equal(
    getFeedCardSizing({
      content: {
        contentType: 'subject',
        description: 'Long description. '.repeat(60),
        rewardLevel: 5,
        secretAnswer: 'short',
        secretShown: true,
        title: 'Long prompt'
      },
      userId: 1
    }).main.size,
    'subject-tall'
  );
});

test('keeps short public subjects with long secret messages out of tall space', () => {
  assert.equal(
    getFeedCardSizing({
      content: {
        contentType: 'subject',
        description: 'Short description',
        rewardLevel: 5,
        secretAnswer: 'Long secret answer. '.repeat(25),
        secretShown: true,
        title: 'Prompt'
      },
      userId: 1
    }).main.size,
    'subject-secret-preview'
  );
});

test('keeps long-question reflection previews inside the fixed panel', () => {
  const content = {
    contentType: 'dailyReflection',
    description: 'Short answer.',
    question:
      'Why does this very long question keep taking up the whole preview before the answer gets a fair amount of room? '.repeat(
        3
      ),
    xpAwarded: 1
  };
  const sizing = getFeedCardSizing({ content, userId: 1 });

  assert.equal(sizing.main.size, 'reflection-tight');
  assert.equal(
    getDailyReflectionAnswerPreviewMaxLines({
      axis: 'desktop',
      content,
      maxLines: sizing.main.reflectionAnswerMaxLines,
      size: sizing.main.size
    }),
    2
  );
  assert.equal(
    getDailyReflectionAnswerPreviewMaxLines({
      axis: 'mobile',
      content,
      maxLines: sizing.main.reflectionAnswerMaxLines,
      size: sizing.main.size
    }),
    2
  );
});

test('uses explicit AI Story buckets instead of plain text sizing', () => {
  const readingSizing = getFeedCardSizing({
    content: {
      contentType: 'aiStory',
      difficulty: 1,
      story: 'Ants work together. '.repeat(80),
      title: 'how ants work together: follow scent trails, share food'
    },
    userId: 1
  });

  assert.equal(readingSizing.main.kind, 'ai-story');
  assert.equal(readingSizing.main.size, 'ai-story-reading');
  assert.equal(readingSizing.card.size, 'media-card');
  assert.equal(readingSizing.card.bodyHeight, 'max(20rem, 200px)');
  assert.match(
    readingSizing.main.className,
    /home-feed-card__panel-preview--size-ai-story-reading/
  );

  const listeningSizing = getFeedCardSizing({
    content: {
      contentType: 'aiStory',
      difficulty: 2,
      isListening: true,
      title: 'topic: the basics of data science'
    },
    userId: 1
  });

  assert.equal(listeningSizing.main.kind, 'ai-story');
  assert.equal(listeningSizing.main.size, 'ai-story-listening');
  assert.equal(listeningSizing.card.bodyHeight, 'max(18rem, 180px)');
  assert.match(
    listeningSizing.main.className,
    /home-feed-card__panel-preview--size-ai-story-listening/
  );
});

test('clamps AI Story home preview text deterministically on mobile and desktop', () => {
  const imageBackedLongTitleSizing = getFeedCardSizing({
    content: {
      contentType: 'aiStory',
      imagePath: '/ai-story/baby-thalattosauria.png',
      story:
        'The baby thalattosauria wakes up in the warm, blue sea.\nIt is small, with a long tail and shiny, wet skin. '.repeat(
          4
        ),
      title:
        'baby thalattosauria adventure: a little sea reptile learns to survive in the warm blue sea'
    },
    userId: 1
  });
  const bodySource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/index.tsx'
    ),
    'utf8'
  );
  const primitivesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/PreviewPrimitives.tsx'
    ),
    'utf8'
  );
  const mainStylesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/styles/mainPreviewStyles.ts'
    ),
    'utf8'
  );
  const mobileStylesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/styles/mobilePreviewStyles.ts'
    ),
    'utf8'
  );
  const titleBlock = getCssBlock(
    mainStylesSource,
    '.home-feed-card__ai-story-preview h3'
  );
  const storyBlock = getCssBlock(
    mainStylesSource,
    '.home-feed-card__ai-story-story'
  );
  const longTitleStoryBlock = getCssBlock(
    mainStylesSource,
    '.home-feed-card__ai-story-preview--long-title .home-feed-card__ai-story-story'
  );
  const imageStoryBlock = getCssBlock(
    mainStylesSource,
    '.home-feed-card__ai-story-preview--has-image .home-feed-card__ai-story-story'
  );
  const mobileStoryBlock = getCssBlock(
    mobileStylesSource,
    '.home-feed-card__ai-story-story'
  );
  const mobileImageTitleBlock = getCssBlock(
    mobileStylesSource,
    '.home-feed-card__ai-story-preview--has-image h3'
  );
  const mobileImageStoryBlock = getCssBlock(
    mobileStylesSource,
    '.home-feed-card__ai-story-preview--has-image .home-feed-card__ai-story-story'
  );

  assert.equal(imageBackedLongTitleSizing.main.kind, 'ai-story');
  assert.equal(imageBackedLongTitleSizing.main.size, 'ai-story-reading');
  assert.equal(imageBackedLongTitleSizing.card.bodyHeight, 'max(20rem, 200px)');
  assert.equal(
    imageBackedLongTitleSizing.card.mobileBodyHeight,
    'max(19rem, 190px)'
  );
  assert.match(bodySource, /title\.length > 56/);
  assert.match(bodySource, /home-feed-card__ai-story-preview--has-image/);
  assert.match(primitivesSource, /story\.trim\(\)\.replace\(\/\\s\+\/g, ' '\)/);
  assert.match(titleBlock, /display: -webkit-box;/);
  assert.match(titleBlock, /max-height: max\(5\.06rem, 50\.6px\);/);
  assert.match(titleBlock, /-webkit-line-clamp: 2;/);
  assert.match(storyBlock, /max-height: max\(9\.56rem, 95\.6px\);/);
  assert.match(storyBlock, /white-space: normal;/);
  assert.match(storyBlock, /-webkit-line-clamp: 4;/);
  assert.doesNotMatch(storyBlock, /white-space: pre-line;/);
  assert.match(longTitleStoryBlock, /max-height: max\(7\.17rem, 71\.7px\);/);
  assert.match(longTitleStoryBlock, /-webkit-line-clamp: 3;/);
  assert.match(imageStoryBlock, /max-height: max\(7\.17rem, 71\.7px\);/);
  assert.match(imageStoryBlock, /-webkit-line-clamp: 3;/);
  assert.match(mobileStoryBlock, /max-height: max\(7\.17rem, 71\.7px\);/);
  assert.match(mobileStoryBlock, /-webkit-line-clamp: 3;/);
  assert.match(mobileImageTitleBlock, /max-height: 2\.84em;/);
  assert.match(mobileImageStoryBlock, /font-size: max\(1\.22rem, 12\.2px\);/);
  assert.match(mobileImageStoryBlock, /line-height: 1\.35;/);
  assert.match(mobileImageStoryBlock, /max-height: 4\.05em;/);
});

test('keeps AI Story listening cards out of story text clamps', () => {
  const listeningSizing = getFeedCardSizing({
    content: {
      contentType: 'aiStory',
      difficulty: 1,
      imagePath: '/ai-story/listening.png',
      isListening: true,
      story: 'This should not render as the visible preview body.',
      title:
        'listening practice: a longer title still uses the audio preview body'
    },
    userId: 1
  });
  const bodySource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/index.tsx'
    ),
    'utf8'
  );
  const mainStylesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/styles/mainPreviewStyles.ts'
    ),
    'utf8'
  );

  assert.equal(listeningSizing.main.kind, 'ai-story');
  assert.equal(listeningSizing.main.size, 'ai-story-listening');
  assert.equal(listeningSizing.card.bodyHeight, 'max(18rem, 180px)');
  assert.equal(listeningSizing.card.mobileBodyHeight, 'max(17rem, 170px)');
  assert.match(bodySource, /isListening \? \(/);
  assert.match(bodySource, /home-feed-card__ai-story-listening-body/);
  assert.match(mainStylesSource, /home-feed-card__audio-wave/);
});

test('keeps sibling media-like content in their bounded feed buckets', () => {
  const aiStorySizing = getFeedCardSizing({
    content: {
      contentType: 'aiStory',
      imagePath: '/ai-story/preview.png',
      story: 'A short generated story preview.',
      title: 'Generated story'
    },
    userId: 1
  });

  assert.equal(aiStorySizing.main.size, 'ai-story-reading');
  assert.equal(aiStorySizing.card.bodyHeight, 'max(20rem, 200px)');
  assert.equal(aiStorySizing.card.mobileBodyHeight, 'max(19rem, 190px)');

  for (const contentType of ['sharedTopic', 'video']) {
    const sizing = getFeedCardSizing({
      content: {
        contentType,
        description: 'A short media-like feed item.',
        title: `${contentType} item`
      },
      userId: 1
    });

    assert.equal(sizing.main.size, 'media', contentType);
    assert.equal(sizing.card.bodyHeight, 'max(22rem, 220px)', contentType);
    assert.equal(
      sizing.card.mobileBodyHeight,
      'max(20rem, 200px)',
      contentType
    );
  }

  const urlSizing = getFeedCardSizing({
    content: {
      contentType: 'url',
      description: 'A short media-like feed item.',
      title: 'url item'
    },
    userId: 1
  });

  assert.equal(urlSizing.main.size, 'url');
  assert.equal(urlSizing.card.size, 'media-card');
  assert.equal(urlSizing.card.bodyHeight, 'max(25rem, 250px)');
  assert.equal(urlSizing.card.mobileBodyHeight, 'max(23rem, 230px)');
});

test('AI Story home previews render generated images when available', () => {
  const bodySource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/index.tsx'
    ),
    'utf8'
  );
  const targetSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/TargetPreview.tsx'
    ),
    'utf8'
  );
  const primitivesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/PreviewPrimitives.tsx'
    ),
    'utf8'
  );
  const stylesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/styles/mainPreviewStyles.ts'
    ),
    'utf8'
  );
  const toplineBlock = getCssBlock(
    stylesSource,
    '.home-feed-card__ai-story-topline'
  );
  const toplineLabelBlock = getCssBlock(
    stylesSource,
    '.home-feed-card__ai-story-topline span:first-child'
  );

  assert.match(primitivesSource, /function getAIStoryImageUrl/);
  assert.match(primitivesSource, /imageUrl/);
  assert.match(primitivesSource, /imagePath/);
  assert.match(bodySource, /getAIStoryImageUrl\(content\)/);
  assert.match(targetSource, /getAIStoryImageUrl\(target\)/);
  assert.match(bodySource, /home-feed-card__ai-story-preview--has-image/);
  assert.match(bodySource, /home-feed-card__ai-story-image/);
  assert.match(targetSource, /home-feed-card__ai-story-image/);
  assert.match(stylesSource, /home-feed-card__ai-story-image-frame/);
  assert.match(toplineBlock, /line-height: 1\.25;/);
  assert.match(toplineLabelBlock, /overflow: visible;/);
  assert.match(toplineLabelBlock, /padding-block: 0\.08rem;/);
  assert.match(toplineLabelBlock, /line-height: 1\.35;/);
  assert.doesNotMatch(toplineBlock, /line-height: 1;/);
});

test('uses secret bucket for hidden secret subjects', () => {
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'subject',
      secretAnswer: 'hidden',
      uploader: { id: 2 }
    },
    userId: 1
  });

  assert.equal(sizing.main.size, 'secret');
  assert.equal(sizing.flags.secretHidden, true);
});

test('keeps public subject media visible when only the secret answer is hidden', () => {
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'subject',
      fileName: 'board.png',
      filePath: '/attachments/board.png',
      hasSecretAnswer: true,
      secretAnswer: 'hidden',
      title: 'Best move?',
      uploader: { id: 2 }
    },
    userId: 1
  });

  assert.equal(sizing.flags.secretHidden, true);
  assert.equal(sizing.flags.hasAttachment, true);
  assert.equal(sizing.main.size, 'subject-secret-media');
  assert.equal(sizing.card.bodyHeight, 'max(25rem, 250px)');
  assert.equal(sizing.card.mobileBodyHeight, 'max(28rem, 280px)');
  assert.match(
    sizing.main.className,
    /home-feed-card__panel-preview--size-subject-secret-media/
  );
});

test('uses subject secret-message wording for locked subject previews', () => {
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'subject',
      hasSecretAnswer: true,
      secretAnswer: 'hidden answer',
      title: 'tewt',
      uploader: { id: 2 }
    },
    userId: 1
  });
  const bodySource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/index.tsx'
    ),
    'utf8'
  );
  const bodyStylesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/styles.ts'
    ),
    'utf8'
  );

  assert.equal(sizing.flags.secretHidden, true);
  assert.equal(sizing.main.size, 'subject-secret-fit');
  assert.equal(sizing.card.bodyHeight, 'max(15.71rem, 157.1px)');
  assert.equal(sizing.card.mobileBodyHeight, 'max(15.71rem, 157.1px)');
  assert.equal(sizing.card.subjectSecretPanelHeight, sizing.card.bodyHeight);
  assert.equal(
    sizing.card.mobileSubjectSecretPanelHeight,
    sizing.card.mobileBodyHeight
  );
  assert.match(bodySource, /Submit your response to view the secret message/);
  assert.match(bodySource, /secretHidden && contentType !== 'subject'/);
  assert.match(bodySource, /home-feed-card__subject-secret-answer--locked/);
  assert.match(bodySource, /label=\{lockedSubjectSecretPreviewLabel\}/);
  assert.match(bodySource, /style=\{homeFeedSecretGuardBannerStyle\}/);
  assert.match(bodyStylesSource, /homeFeedSecretGuardBannerStyle/);
  assert.match(bodyStylesSource, /\.\.\.compactSecretCommentStyle/);
});

test('reserves blockquote margins in content-sized locked subjects', () => {
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'subject',
      description: '> quote',
      hasSecretAnswer: true,
      secretAnswer: 'hidden answer',
      title: 'Prompt',
      uploader: { id: TEST_ZERO_TWINKLE_ID }
    },
    userId: 1
  });

  assert.equal(sizing.flags.secretHidden, true);
  assert.equal(sizing.main.size, 'subject-secret-fit');
  assert.equal(sizing.card.bodyHeight, 'max(28.8rem, 288px)');
  assert.equal(sizing.card.mobileBodyHeight, 'max(28.12rem, 281.2px)');
  assert.equal(sizing.card.subjectSecretPanelHeight, sizing.card.bodyHeight);
  assert.equal(
    sizing.card.mobileSubjectSecretPanelHeight,
    sizing.card.mobileBodyHeight
  );
});

test('reserves one wrap-safety line for locked subject copy', () => {
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'subject',
      description: 'Short description',
      hasSecretAnswer: true,
      secretAnswer: 'hidden answer',
      title: 'Prompt',
      uploader: { id: 2 }
    },
    userId: 1
  });

  assert.equal(sizing.flags.secretHidden, true);
  assert.equal(sizing.main.size, 'subject-secret-fit');
  assert.equal(sizing.card.bodyHeight, 'max(21.46rem, 214.6px)');
  assert.equal(sizing.card.mobileBodyHeight, 'max(21.19rem, 211.9px)');
});

test('hides target comments when a secret subject locks the feed card', () => {
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content: 'hidden reply',
      rootType: 'subject',
      targetObj: {
        comment: {
          id: 7,
          content: 'parent comment should not leak'
        },
        subject: {
          id: 3,
          hasSecretAnswer: true,
          secretShown: false,
          uploader: { id: 2 }
        }
      }
    },
    userId: 1
  });
  const bodySource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/index.tsx'
    ),
    'utf8'
  );
  const targetPreviewSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/TargetPreview.tsx'
    ),
    'utf8'
  );

  assert.equal(sizing.flags.secretHidden, true);
  assert.equal(sizing.main.size, 'secret');
  assert.equal(sizing.target, null);
  assert.equal(sizing.card.hasTarget, false);
  assert.match(bodySource, /secretHidden=\{secretHidden\}/);
  assert.match(targetPreviewSource, /secretHidden: boolean;/);
  assert.match(targetPreviewSource, /if \(secretHidden\) return null;/);
});

test('home feed cards keep latest canonical preview comments from feed and loaded state', () => {
  const feedCardSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/index.tsx'
    ),
    'utf8'
  );

  assert.match(
    feedCardSource,
    // memoized since 10-28 (fewer Home feed remounts)
    /const selectedPreviewComments = useMemo\(\s*\(\) => getHomeFeedCardPreviewComments\(\{\s*contentComments,\s*feedPreviewComments\s*\}\),\s*\[contentComments, feedPreviewComments\]\s*\);/
  );
  assert.match(
    feedCardSource,
    /const livePreviewComment = useLiveComment\(selectedPreviewComments\[0\]\);/
  );
  assert.match(
    feedCardSource,
    /const previewComments = useMemo\(\s*\(\) => livePreviewComment === selectedPreviewComments\[0\]\s*\? selectedPreviewComments\s*: \[livePreviewComment, \.\.\.selectedPreviewComments\.slice\(1\)\],/
  );
  assert.match(
    feedCardSource,
    /const renderablePreviewComments = useMemo\(\s*\(\) => getRenderableHomeFeedPreviewComments\(previewComments\),/
  );
  assert.match(feedCardSource, /function getHomeFeedCardPreviewComments/);
  assert.match(
    feedCardSource,
    /const renderableFeedPreviewComments =[\s\S]*getRenderableHomeFeedPreviewComments\(feedPreviewComments\);/
  );
  assert.match(
    feedCardSource,
    /flattenHomeFeedPreviewComments\(contentComments\)/
  );
  assert.match(
    feedCardSource,
    /flattenedComments\.push\(\.\.\.flattenHomeFeedPreviewComments\(comment\?\.replies\)\);/
  );
  assert.match(
    feedCardSource,
    /compareHomeFeedPreviewComments\(candidate, current\)/
  );
  assert.match(feedCardSource, /Number\(a\?\.timeStamp \|\| 0\)/);
  assert.match(
    feedCardSource,
    /Number\(a\?\.id \|\| 0\) - Number\(b\?\.id \|\| 0\)/
  );
});

test('hides recommendation actions and notes when a secret subject locks the feed card', () => {
  const feedCardSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/index.tsx'
    ),
    'utf8'
  );

  assert.match(
    feedCardSource,
    /!secretHidden &&\s*\(friendPick \|\| topPick \|\| recommendAction\.recommendationsCount > 0\)/
  );
  assert.match(
    feedCardSource,
    /const recommendShown =\s+isHomeFeedRecommendActionSupported\(contentType\) && !secretHidden;/
  );
});

test('uses standard video-scale target previews for link roots', () => {
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'subject',
      rootId: 9,
      rootType: 'url',
      title: 'subject on a link'
    },
    rootObj: {
      id: 9,
      contentType: 'url',
      thumbUrl: 'https://example.com/thumb.jpg'
    },
    userId: 1
  });
  const targetSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/TargetPreview.tsx'
    ),
    'utf8'
  );
  const stylesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/styles/targetPreviewStyles.ts'
    ),
    'utf8'
  );

  assert.equal(sizing.target?.size, 'standard');
  assert.match(sizing.target?.className || '', /home-feed-card__url-target/);
  assert.doesNotMatch(
    sizing.target?.className || '',
    /home-feed-card__url-target-compact/
  );
  assert.match(targetSource, /<TargetUrlPreview target=\{resolvedRootObj\}/);
  assert.match(targetSource, /LinkPreviewImage/);
  assert.doesNotMatch(
    targetSource,
    /<Embedly small contentId=\{resolvedRootObj\.id\}/
  );
  assert.match(stylesSource, /home-feed-card__target-url\.has-media/);
});

test('uses feed-level uploader ids for hidden secret subject sizing', () => {
  assert.equal(
    getFeedCardSizing({
      content: {
        contentType: 'subject',
        secretAnswer: 'hidden',
        uploaderId: 2
      },
      userId: 1
    }).main.size,
    'secret'
  );

  assert.notEqual(
    getFeedCardSizing({
      content: {
        contentType: 'subject',
        secretAnswer: 'hidden',
        userId: 1
      },
      userId: 1
    }).main.size,
    'secret'
  );
});

test('uses compact media target bucket for image target comments and rich-media bucket for internal card embeds', () => {
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content: 'reply'
    },
    targetObj: {
      comment: {
        id: 10,
        content: '',
        filePath: '/attachments/image.svg'
      }
    },
    userId: 1
  });
  const aiCardSizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content: 'reply'
    },
    targetObj: {
      comment: {
        id: 12,
        content: '![AI Card](/ai-cards/42)'
      }
    },
    userId: 1
  });
  const profileSizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content: 'reply'
    },
    targetObj: {
      comment: {
        id: 13,
        content: '![Profile](/users/mikey)'
      }
    },
    userId: 1
  });
  const reflectionSizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content: 'reply'
    },
    targetObj: {
      comment: {
        id: 14,
        content: '![Reflection](/daily-reflections/7)'
      }
    },
    userId: 1
  });
  const missionSizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content: 'reply'
    },
    targetObj: {
      comment: {
        id: 15,
        content: '![Mission](/missions/3)'
      }
    },
    userId: 1
  });
  const commentThenAiCardSizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content: 'reply'
    },
    targetObj: {
      comment: {
        id: 16,
        content: 'See ![comment](/comments/10) ![AI Card](/ai-cards/42)'
      }
    },
    userId: 1
  });
  const commentRefOnlySizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content: 'reply'
    },
    targetObj: {
      comment: {
        id: 17,
        content: 'See ![comment](/comments/10)'
      }
    },
    userId: 1
  });

  assert.equal(sizing.target?.size, 'media-comment');
  assert.equal(sizing.card.hasTarget, true);
  assert.equal(sizing.card.size, 'comment-with-target-card');
  // one-line comment panel (4.75 / 4.61) + gap + compact media target (11.2 / 9.8)
  assert.equal(sizing.card.bodyHeight, 'max(16.8rem, 168px)');
  assert.equal(sizing.card.mobileBodyHeight, 'max(15.26rem, 152.6px)');
  assert.equal(sizing.card.desktopHeight, 'calc(max(28.7rem, 287px) + 2px)');
  assert.equal(sizing.card.mobileHeight, 'calc(max(27.01rem, 270.1px) + 2px)');
  assert.match(
    sizing.target?.className || '',
    /home-feed-card__target-preview--size-media-comment/
  );
  assert.equal(aiCardSizing.target?.size, 'rich-media-comment');
  assert.equal(profileSizing.target?.size, 'rich-media-comment');
  assert.equal(reflectionSizing.target?.size, 'rich-media-comment');
  assert.equal(missionSizing.target?.size, 'rich-media-comment');
  assert.equal(commentThenAiCardSizing.target?.size, 'rich-media-comment');
  assert.equal(commentRefOnlySizing.target?.size, 'standard');
  assert.match(
    aiCardSizing.target?.className || '',
    /home-feed-card__target-preview--size-rich-media-comment/
  );
});

test('keeps target-comment Lumine embeds proportional in a fitted panel', () => {
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content: 'reply'
    },
    targetObj: {
      comment: {
        id: 10,
        content: 'shared an app\n\n![Lumine App](/builds/198)'
      }
    },
    userId: 1
  });
  const attachmentFirstSizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content: 'reply'
    },
    targetObj: {
      comment: {
        id: 11,
        content: 'shared both\n\n![Lumine App](/builds/198)',
        filePath: '/attachments/image.png'
      }
    },
    userId: 1
  });
  const compactCommentSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/components/Comments/CompactCommentEmbedPreview.tsx'
    ),
    'utf8'
  );
  const panelStylesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/styles/panelPreviewStyles.ts'
    ),
    'utf8'
  );
  const mobileStylesSource = readFileSync(
    path.resolve(
      __dirname,
      '../src/containers/Home/Stories/FeedCard/Body/styles/mobilePreviewStyles.ts'
    ),
    'utf8'
  );

  assert.equal(sizing.target?.size, 'build-comment');
  assert.equal(attachmentFirstSizing.target?.size, 'media-comment');
  assert.match(
    sizing.target?.className || '',
    /home-feed-card__target-preview--size-build-comment/
  );
  assert.match(
    compactCommentSource,
    /hasBuildMedia \? 'compact-comment-embed--build-media'/
  );
  assert.match(
    compactCommentSource,
    /\.compact-comment-embed--target-root\.compact-comment-embed--build-media[\s\S]*?> \.compact-comment-embed__media \{[\s\S]*?width: 100%;[\s\S]*?height: auto;[\s\S]*?aspect-ratio: 16 \/ 10;/
  );
  assert.match(
    compactCommentSource,
    /\.compact-comment-embed__media-tile\.home-feed-card__rich-embed-internal--build[\s\S]*?> \* \{[\s\S]*?height: 100%;/
  );
  assert.match(
    panelStylesSource,
    /\.home-feed-card__target-preview--size-build-comment \{[\s\S]*?height: max\(15\.5rem, 155px\);/
  );
  assert.match(
    mobileStylesSource,
    /\.home-feed-card__target-preview--size-build-comment \{[\s\S]*?height: max\(12rem, 120px\);/
  );
});

test('uses fallback bucket for malformed content', () => {
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'unexpectedThing',
      content: 'still controlled'
    },
    userId: 1
  });

  assert.equal(sizing.main.kind, 'fallback');
  assert.equal(sizing.main.size, 'fallback');
  assert.equal(sizing.card.size, 'fallback-card');
});

function loadTypeScriptModule(entryPoint, define = {}) {
  const output = esbuild.buildSync({
    bundle: true,
    define,
    entryPoints: [entryPoint],
    format: 'cjs',
    platform: 'node',
    write: false
  }).outputFiles[0].text;
  const mod = { exports: {} };
  const localRequire = createRequire(entryPoint);
  const compiled = new Function('require', 'module', 'exports', output);

  compiled(localRequire, mod, mod.exports);

  return mod;
}

function getCssBlock(source, selector) {
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = source.match(
    new RegExp(`${escapedSelector} \\{([\\s\\S]*?)\\n\\s+\\}`)
  );

  assert.ok(match, `Missing CSS block for ${selector}`);
  return match[1];
}

function getCssSelectorClassCount(selector) {
  return (selector.match(/\.[_a-zA-Z0-9-]+/g) || []).length;
}

test('AI card comments reserve a visible target preview on desktop and mobile', () => {
  const sizing = getFeedCardSizing({
    content: {
      contentType: 'comment',
      content: 'Love this card!',
      rootType: 'aiCard',
      rootId: 42
    },
    rootObj: {
      id: 42,
      contentType: 'aiCard',
      card: { id: 42, word: 'wonder' }
    },
    userId: 1
  });
  assert.equal(sizing.card.hasTarget, true);
  assert.equal(sizing.target.size, 'ai-card');
  assert.notEqual(sizing.target.desktopHeight, '0');
  assert.notEqual(sizing.target.mobileHeight, '0');
});

test('bounty stories and their comment targets have a recognized compact layout', () => {
  const bounty = {
    id: 19,
    contentType: 'bounty',
    title: 'Daily angles',
    buildTitle: 'Math Lab',
    xpEarned: 50000,
    coinEarned: 1000
  };
  const main = getFeedCardSizing({ content: bounty, userId: 1 });
  assert.equal(main.main.kind, 'bounty');
  assert.equal(main.main.size, 'bounty');
  const reply = getFeedCardSizing({
    content: {
      id: 20,
      contentType: 'comment',
      content: 'Well done!',
      rootType: 'bounty',
      rootId: 19
    },
    rootObj: bounty,
    userId: 1
  });
  assert.equal(reply.card.hasTarget, true);
  assert.equal(reply.target.size, 'standard');
});

test('Picture Day reflections get the picture size, whatever the text length', () => {
  for (const description of ['A fox', 'A long description. '.repeat(60)]) {
    const sizing = getFeedCardSizing({
      content: {
        contentType: 'dailyReflection',
        description,
        picturePath: 'daily-reflection/abc.png',
        pictureStyle: 'Storybook'
      },
      userId: 1
    });
    assert.equal(sizing.main.size, 'reflection-picture');
    assert.equal(sizing.card.bodyHeight, 'max(30rem, 300px)');
  }
});

test('Arena challenge comment roots reserve the compact Arena slot only when it draws', () => {
  const comment = {
    contentType: 'comment',
    content: '6',
    rootType: 'arenaChallenge',
    rootId: 71
  };
  const sizeFor = (rootObj) =>
    getFeedCardSizing({ content: comment, rootObj, userId: 1 });

  // before the root hydrates: the slot it will most likely fill
  const pending = sizeFor(undefined);
  assert.equal(pending.target?.size, 'arena-challenge');
  // the comment's own text is unknown until it loads: keep the compact box
  const pendingText = getFeedCardSizing({
    content: { ...comment, content: '' },
    userId: 1
  });
  assert.equal(pendingText.target?.size, 'arena-challenge');
  assert.equal(pendingText.card.bodyHeight, 'max(27.85rem, 278.5px)');

  const daily = sizeFor({ id: 71, kind: 'today', dayKey: '2026-11-23' });
  const battle = sizeFor({ id: 72, kind: 'battle', examKey: 'ssat-middle' });
  for (const sizing of [daily, battle]) {
    assert.equal(sizing.target?.size, 'arena-challenge');
    assert.match(
      sizing.target.className,
      /home-feed-card__target-preview--size-arena-challenge/
    );
    assert.equal(sizing.card.size, 'comment-with-target-card');
    // one-line comment (4.75 / 4.61) + target gap (0.85) + Arena slot (16 / 14.5)
    assert.equal(sizing.card.bodyHeight, 'max(21.6rem, 216px)');
    assert.equal(sizing.card.mobileBodyHeight, 'max(19.96rem, 199.6px)');
  }

  // a boss battle the panel can't draw, or a deleted challenge: no box at all
  for (const rootObj of [
    { id: 74, kind: 'battle', examKey: '' },
    { id: 75, notFound: true, contentType: 'arenaChallenge' }
  ]) {
    const sizing = sizeFor(rootObj);
    assert.equal(sizing.target, null);
    assert.equal(sizing.card.hasTarget, false);
    assert.equal(sizing.card.bodyHeight, 'max(11rem, 110px)');
  }
});

test('Arena target CSS heights match the budgeted slot', () => {
  const stylesDir = path.resolve(
    __dirname,
    '../src/containers/Home/Stories/FeedCard/Body/styles'
  );
  const desktop = readFileSync(path.join(stylesDir, 'panelPreviewStyles.ts'), 'utf8');
  const mobile = readFileSync(path.join(stylesDir, 'mobilePreviewStyles.ts'), 'utf8');
  const selector = '.home-feed-card__target-preview--size-arena-challenge';
  assert.match(getCssBlock(desktop, `  ${selector}`), /height: max\(16rem, 160px\)/);
  assert.match(getCssBlock(mobile, `    ${selector}`), /height: max\(14\.5rem, 145px\)/);
});

test('only plain short comments above a target hug their text', () => {
  const arenaRoot = { id: 71, kind: 'today', dayKey: '2026-11-23' };
  const sizeFor = (content) =>
    getFeedCardSizing({
      content: {
        contentType: 'comment',
        rootType: 'arenaChallenge',
        rootId: 71,
        ...content
      },
      rootObj: arenaRoot,
      userId: 1
    });

  assert.equal(sizeFor({ content: 'gg' }).card.textFitPanelHeight, 'max(4.75rem, 47.5px)');
  // AI Energy placeholders draw the sponsor notice; links can draw previews
  for (const content of [
    { content: 'thinking', uploader: { id: TEST_ZERO_TWINKLE_ID } },
    { content: 'look https://example.com' },
    { content: '- one\n- two' }
  ]) {
    const sizing = sizeFor(content);
    assert.equal(sizing.card.textFitPanelHeight, '100%');
    assert.doesNotMatch(sizing.main.className, /--text-fit/);
    assert.equal(sizing.card.bodyHeight, 'max(27.85rem, 278.5px)');
  }

  // no target: the short-comment card keeps its compact bucket
  const alone = getFeedCardSizing({
    content: { contentType: 'comment', content: 'gg' },
    userId: 1
  });
  assert.equal(alone.card.textFitPanelHeight, '100%');
  assert.equal(alone.card.bodyHeight, 'max(11rem, 110px)');

  const stylesDir = path.resolve(
    __dirname,
    '../src/containers/Home/Stories/FeedCard/Body/styles'
  );
  const fitSelector =
    '.home-feed-card__panel-preview--size-compact.home-feed-card__panel-preview--text-fit';
  assert.match(
    getCssBlock(readFileSync(path.join(stylesDir, 'panelPreviewStyles.ts'), 'utf8'), `  ${fitSelector}`),
    /var\(--home-feed-card-text-fit-panel-height/
  );
  assert.match(
    getCssBlock(readFileSync(path.join(stylesDir, 'mobilePreviewStyles.ts'), 'utf8'), `    ${fitSelector}`),
    /var\(--home-feed-card-text-fit-mobile-panel-height/
  );
});

test('uses domain-launch sizing bucket for domainLaunch cards and supports comments targeting domainLaunch', () => {
  const launchSizing = getFeedCardSizing({
    content: {
      id: 1042,
      contentType: 'domainLaunch',
      hostname: 'redsquareadventure.com',
      liveUrl: 'https://redsquareadventure.com',
      build: {
        id: 101,
        title: 'The Adventure of a Red Square 2',
        description: 'Precision platformer'
      }
    },
    userId: 1
  });

  assert.equal(launchSizing.main.kind, 'domain-launch');
  assert.equal(launchSizing.main.size, 'domain-launch');
  assert.equal(launchSizing.target, null);
  assert.match(
    launchSizing.main.className,
    /home-feed-card__panel-preview--size-domain-launch/
  );

  const commentOnLaunchSizing = getFeedCardSizing({
    content: {
      id: 500,
      contentType: 'comment',
      content: 'Congrats on going live!!',
      rootType: 'domainLaunch',
      rootId: 1042
    },
    rootObj: {
      id: 1042,
      contentType: 'domainLaunch',
      hostname: 'redsquareadventure.com',
      build: { id: 101, title: 'The Adventure of a Red Square 2' }
    },
    userId: 2
  });

  assert.equal(commentOnLaunchSizing.card.hasTarget, true);
  assert.equal(commentOnLaunchSizing.target?.size, 'standard');
});

test('Home sizes published magazine covers naturally and gives generic links a short row', () => {
  function sizingFor(src) {
    return getFeedCardSizing({
      content: {
        contentType: 'subject',
        title: 'Twinkle World',
        description: `![](${src})`
      },
      userId: 1
    });
  }
  const fallback = sizingFor('/magazine/12');
  assert.equal(fallback.main.size, 'subject-comment-embed');
  for (const link of ['https://www.twin-kle.com/chat/157510311', '/arena/grammar-game']) {
    const linkSizing = sizingFor(link);
    assert.equal(linkSizing.card.bodyHeight, fallback.card.bodyHeight);
    assert.equal(linkSizing.card.mobileBodyHeight, fallback.card.mobileBodyHeight);
    assert.notEqual(linkSizing.card.bodyHeight, sizingFor('/app/88').card.bodyHeight);
  }
  for (const src of [
    'https://www.twin-kle.com/magazine/1',
    '/magazine/1/?lang=ko&page=12#here'
  ]) {
    const sizing = sizingFor(src);
    assert.equal(sizing.main.size, 'subject-comment-embed');
    assert.equal(sizing.card.bodyHeight, sizing.card.commentEmbedPanelHeight);
    assert.notEqual(sizing.card.bodyHeight, fallback.card.bodyHeight);
    assert.notEqual(sizing.card.mobileBodyHeight, fallback.card.mobileBodyHeight);
  }
});
