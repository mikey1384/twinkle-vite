import { Color, borderRadius, mobileMaxWidth } from '~/constants/css';

export const mobilePreviewStyles = `
  @media (max-width: ${mobileMaxWidth}) {
    .home-feed-card__panel-preview {
      height: max(19rem, 190px);
    }
    .home-feed-card__panel-preview--has-attachment,
    .home-feed-card__panel-preview--build,
    .home-feed-card__panel-preview--daily-goals,
    .home-feed-card__panel-preview--pass,
    .home-feed-card__panel-preview--reflection,
    .home-feed-card__panel-preview--shared-topic,
    .home-feed-card__panel-preview--url,
    .home-feed-card__panel-preview--video {
      height: max(20rem, 200px);
    }
    .home-feed-card__panel-preview--rich-embed {
      height: max(25rem, 250px);
    }
    .home-feed-card__panel-preview--reflection {
      height: max(32rem, 320px);
    }
    .home-feed-card__panel-preview--reflection-compact {
      height: max(18rem, 270px);
    }
    .home-feed-card__panel-preview--subject {
      height: max(30rem, 300px);
    }
    .home-feed-card__panel-preview--subject-media-compact {
      height: max(20rem, 200px);
    }
    .home-feed-card__panel-preview--secret {
      height: max(11rem, 110px);
    }
    .home-feed-card__panel-preview--build {
      height: max(14rem, 140px);
    }
    .home-feed-card__panel-preview--text-compact {
      height: max(10rem, 100px);
    }
    .home-feed-card__panel-preview--text-tall {
      height: max(30rem, 300px);
    }
    .home-feed-card__panel-preview--reflection-tight {
      height: max(21rem, 210px);
    }
    .home-feed-card__panel-preview--size-attachment-only {
      height: max(11rem, 110px);
    }
    .home-feed-card__panel-preview--size-ai-story-listening {
      height: max(17rem, 170px);
    }
    .home-feed-card__panel-preview--size-ai-story-reading {
      height: max(19rem, 190px);
    }
    .home-feed-card__ai-story-story {
      max-height: max(7.17rem, 71.7px);
      -webkit-line-clamp: 3;
    }
    .home-feed-card__ai-story-preview--has-image .home-feed-card__ai-story-main {
      grid-template-columns: minmax(0, 1fr) minmax(8.5rem, 34%);
      gap: 0.7rem;
    }
    .home-feed-card__ai-story-preview--has-image h3 {
      font-size: max(1.5rem, 15px);
      max-height: 2.84em;
    }
    .home-feed-card__ai-story-preview--has-image .home-feed-card__ai-story-story {
      font-size: max(1.22rem, 12.2px);
      line-height: 1.35;
      max-height: 4.05em;
    }
    .home-feed-card__panel-preview--size-build {
      height: max(14rem, 140px);
    }
    .home-feed-card__panel-preview--size-compact {
      height: max(10rem, 100px);
    }
    .home-feed-card__panel-preview--size-compact-desktop {
      height: max(19rem, 190px);
    }
    .home-feed-card__panel-preview--size-compact.home-feed-card__panel-preview--text-fit {
      height: var(--home-feed-card-text-fit-mobile-panel-height, max(10rem, 100px));
    }
    .home-feed-card__panel-preview--size-fallback {
      height: max(19rem, 190px);
    }
    .home-feed-card__panel-preview--size-media {
      height: max(20rem, 200px);
    }
    .home-feed-card__panel-preview--size-picture-post {
      height: max(42rem, 420px);
    }
    .home-feed-card__panel-preview--url,
    .home-feed-card__panel-preview--size-url {
      height: max(23rem, 230px);
    }
    .home-feed-card__panel-preview--size-media-attachment {
      height: max(25rem, 250px);
    }
    .home-feed-card__panel-preview--size-media-attachment-with-text {
      height: max(31rem, 310px);
    }
    .home-feed-card__panel-preview--pass,
    .home-feed-card__panel-preview--size-pass {
      height: max(17.5rem, 175px);
    }
    .home-feed-card__panel-preview--size-profile {
      height: max(23rem, 230px);
    }
    .home-feed-card__panel-preview--size-arena-challenge {
      height: max(34rem, 340px);
    }
    .home-feed-card__panel-preview--size-arena-daily {
      height: max(27.5rem, 275px);
    }
    .home-feed-card__panel-preview--size-reflection {
      height: max(27rem, 270px);
    }
    .home-feed-card__panel-preview--size-reflection-tall {
      height: max(32rem, 320px);
    }
    .home-feed-card__panel-preview--size-reflection-tight {
      height: max(21rem, 210px);
    }
    .home-feed-card__panel-preview--size-reflection-picture {
      height: max(42rem, 420px);
    }
    .home-feed-card__panel-preview--size-rich-image-compact {
      height: max(15.5rem, 155px);
    }
    .home-feed-card__panel-preview--size-rich-embed {
      height: max(25rem, 250px);
    }
    .home-feed-card__panel-preview--size-rich-embed-compact {
      height: max(20rem, 200px);
    }
    .home-feed-card__panel-preview--size-secret {
      height: max(11rem, 110px);
    }
    .home-feed-card__panel-preview--size-standard {
      height: max(19rem, 190px);
    }
    /* Media-bearing subject sizes: must match the mobile PANEL_HEIGHT_REM
       values in helpers/sizing.ts (the stacked hero row below needs the extra
       room). */
    .home-feed-card__panel-preview--size-subject-media {
      height: max(27rem, 270px);
    }
    .home-feed-card__panel-preview--size-subject-minimal {
      height: max(11rem, 110px);
    }
    .home-feed-card__panel-preview--size-subject-root {
      height: max(15.5rem, 155px);
    }
    .home-feed-card__panel-preview--size-subject-root-text {
      height: max(27rem, 270px);
    }
    .home-feed-card__panel-preview--size-subject-comment-embed {
      height: var(--home-feed-card-comment-embed-mobile-panel-height, 100%);
    }
    .home-feed-card__panel-preview--size-subject-rich-embed {
      height: max(36rem, 360px);
    }
    .home-feed-card__panel-preview--size-subject-secret-compact {
      height: max(20rem, 200px);
    }
    .home-feed-card__panel-preview--size-subject-secret-fit {
      height: var(--home-feed-card-subject-secret-mobile-panel-height, 100%);
    }
    .home-feed-card__panel-preview--size-subject-secret-preview {
      height: max(22rem, 220px);
    }
    .home-feed-card__panel-preview--size-subject-secret-media {
      height: max(28rem, 280px);
    }
    .home-feed-card__panel-preview--size-subject-tall,
    .home-feed-card__panel-preview--size-tall {
      height: max(30rem, 300px);
    }
    .home-feed-card__target-preview--size-compact {
      height: max(8.5rem, 85px);
    }
    .home-feed-card__target-preview--size-fallback,
    .home-feed-card__target-preview--size-standard {
      height: max(12rem, 120px);
    }
    .home-feed-card__target-preview--size-build-comment {
      height: max(12rem, 120px);
    }
    /* Mobile counterpart of the prompt target height; must match
       TARGET_HEIGHT_REM['shared-prompt']. */
    .home-feed-card__target-preview--size-shared-prompt {
      height: max(15rem, 150px);
    }
    .home-feed-card__target-preview--size-media-comment {
      height: max(18rem, 180px);
    }
    /* Mobile counterpart of the subject-embed target height in
       panelPreviewStyles; must match TARGET_HEIGHT_REM['subject-embed']. */
    .home-feed-card__target-preview--size-subject-embed {
      height: max(20rem, 200px);
    }
    /* Mobile counterpart of the Arena target height; must match
       TARGET_HEIGHT_REM['arena-challenge']. */
    .home-feed-card__target-preview--size-arena-challenge {
      height: max(14.5rem, 145px);
    }
    .home-feed-card__panel-preview,
    .home-feed-card__target-preview {
      border-left: 0;
      border-right: 0;
      border-radius: 0;
    }
    .home-feed-card__target-preview--type-video {
      border: 1px solid ${Color.borderGray()};
      border-radius: ${borderRadius};
    }
    .home-feed-card__reflection-footer.daily-reflection-meta-badges--has-masterpiece.daily-reflection-meta-badges--has-progress {
      display: grid;
      grid-template-columns: minmax(0, 1fr) max-content;
      grid-template-rows: auto auto;
      align-items: center;
      column-gap: 0.75rem;
      row-gap: 0.35rem;
      width: 100%;
      min-height: 4.7rem;
    }
    .home-feed-card__reflection-footer.daily-reflection-meta-badges--has-masterpiece.daily-reflection-meta-badges--has-progress
      .daily-reflection-meta-badges__masterpiece {
      grid-column: 1;
      grid-row: 1;
      max-width: 100%;
      overflow: hidden;
      justify-self: start;
    }
    .home-feed-card__reflection-footer.daily-reflection-meta-badges--has-masterpiece.daily-reflection-meta-badges--has-progress
      .daily-reflection-meta-badges__masterpiece-label {
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .home-feed-card__reflection-footer.daily-reflection-meta-badges--has-masterpiece.daily-reflection-meta-badges--has-progress
      .daily-reflection-meta-badges__progress {
      grid-column: 1;
      grid-row: 2;
      min-width: 0;
      gap: 0.6rem;
      flex-wrap: nowrap;
    }
    .home-feed-card__reflection-footer.daily-reflection-meta-badges--has-masterpiece.daily-reflection-meta-badges--has-progress
      .daily-reflection-meta-badges__refined,
    .home-feed-card__reflection-footer.daily-reflection-meta-badges--has-masterpiece.daily-reflection-meta-badges--has-progress
      .daily-reflection-meta-badges__edited {
      grid-column: 2;
      grid-row: 1 / span 2;
      align-self: center;
      flex-shrink: 0;
      justify-self: end;
      min-width: max-content;
      max-width: none;
      padding-right: 0.35rem;
      overflow: visible;
      white-space: nowrap;
      word-break: keep-all;
    }
    .home-feed-card__reflection-footer.daily-reflection-meta-badges--has-masterpiece.daily-reflection-meta-badges--has-progress
      .daily-reflection-meta-badges__refined span,
    .home-feed-card__reflection-footer.daily-reflection-meta-badges--has-masterpiece.daily-reflection-meta-badges--has-progress
      .daily-reflection-meta-badges__edited span {
      white-space: nowrap;
      word-break: keep-all;
    }
      .home-feed-card__subject-copy
        .home-feed-card__subject-description,
      .home-feed-card__subject-copy
        .home-feed-card__subject-description p {
        font-size: max(1.52rem, 15.2px);
      }
      .home-feed-card__text-copy
        > div.home-feed-card__primary-preview-text,
      .home-feed-card__subject-copy
        .home-feed-card__subject-description,
      .home-feed-card__subject-copy
        .home-feed-card__subject-description p,
      .home-feed-card__rich-embed-copy
        > div.home-feed-card__primary-preview-text,
      .home-feed-card__system-prompt-box
        > div.home-feed-card__primary-preview-text {
        line-height: 1.36;
      }
      .home-feed-card__panel-preview--profile-panel {
        height: max(23rem, 230px);
      }
      .home-feed-card__text-preview--with-attachment,
      .home-feed-card__subject-main--with-attachment,
      .home-feed-card__rich-embed-preview--with-text,
      .home-feed-card__target-content.has-media,
      .home-feed-card__target-video.has-media,
      .home-feed-card__build-preview,
      .home-feed-card__url-preview {
        grid-template-columns: minmax(0, 1fr) minmax(8.5rem, 34%);
        gap: 0.7rem;
        padding: 0.85rem 1rem;
      }
      .home-feed-card__rich-embed-preview--with-text.home-feed-card__rich-embed-preview--compact-image {
        grid-template-columns: minmax(0, 1fr) minmax(8.5rem, 10.5rem);
      }
      /* the stacked Wand Card keeps one column on phones too */
      .home-feed-card__rich-embed-preview.home-feed-card__rich-embed-preview--wand {
        display: flex;
        padding: 0.75rem 0.8rem;
      }
      .home-feed-card__rich-embed-preview--video-only
        > .home-feed-card__rich-embed-internal--video {
        width: min(100%, 27rem);
      }
      .home-feed-card__target-video.has-media {
        grid-template-columns: minmax(18rem, 50%) minmax(0, 1fr);
      }
      /* target-url puts its thumbnail in the FIRST column (thumb-left), so the
         shared thumb-right rule above would drop it into the wide 1fr column and
         blow the thumb up past 60%. Keep the thumb column narrow instead. */
      .home-feed-card__target-url.has-media {
        grid-template-columns: minmax(8.5rem, 34%) minmax(0, 1fr);
      }
      /* target-subject uses tighter 0.65rem padding (matching targetPreviewStyles
         and WideSubjectEmbedPreview) so a two-line title, reward bar, meta line
         and one description line fit inside the fixed 120px mobile target box. */
      .home-feed-card__target-subject.has-media {
        padding: 0.65rem;
      }
      /* Phone: a subject's hero attachment stacks as a full-width media row
         under the copy (the comment card's --with-media-attachment model)
         instead of the desktop 34% column, where a wide photo shrank to a
         thin strip inside a tall grey tile beside squeezed text. The copy row
         is content-sized and the media row takes the rest of the panel's
         fixed height bucket. A secret box lives inside the copy and the
         attachment must never sit below the secret, so with-secret cards put
         the media row FIRST (copy is ordered after it). */
      .home-feed-card__subject-main--with-attachment {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto minmax(0, 1fr);
        align-content: stretch;
      }
      .home-feed-card__subject-main--with-attachment
        > .home-feed-card__subject-copy {
        height: auto;
      }
      .home-feed-card__subject-preview--with-secret
        .home-feed-card__subject-main--with-attachment {
        grid-template-rows: minmax(0, 1fr) auto;
      }
      .home-feed-card__subject-preview--with-secret
        .home-feed-card__subject-main--with-attachment
        > .home-feed-card__subject-copy {
        order: 1;
      }
      /* Every hero kind (image tile, square video tile, square file tile,
         promoted markdown image) becomes the same full-width row; the
         desktop square/centered tile rules are undone here. */
      .home-feed-card__subject-main--with-attachment
        > .home-feed-card__attachment-preview {
        align-self: stretch;
        justify-self: stretch;
        width: 100%;
        height: 100%;
        min-height: 0;
        max-height: none;
        aspect-ratio: auto;
      }
      /* ImagePreview writes object-fit inline (SubjectMediaPreview asks for
         'contain' so the desktop tile letterboxes instead of cropping); the
         wide, short phone row wants the photo to fill it, so the inline value
         has to be overridden with !important. */
      .home-feed-card__subject-main--with-attachment
        .home-feed-card__attachment-preview--subject-image img,
      .home-feed-card__subject-main--with-attachment
        img.home-feed-card__attachment-preview--subject-image {
        object-fit: cover !important;
      }
      /* The file tile's stacked icon/name/extension column needs a tall
         square; in the short row it reads as the regular horizontal card. */
      .home-feed-card__subject-main--with-attachment
        .home-feed-card__attachment-preview--subject-file
        .home-feed-card__attachment-card {
        flex-direction: row;
        align-items: center;
        justify-content: flex-start;
        gap: 0.75rem;
        padding: 0.75rem 0.9rem;
        text-align: left;
      }
      .home-feed-card__subject-main--with-attachment
        .home-feed-card__attachment-preview--subject-file
        .home-feed-card__attachment-card-icon {
        flex: 0 0 auto;
        width: 3.8rem;
        height: 3.8rem;
        border-radius: 1rem;
        font-size: 1.75rem;
      }
      .home-feed-card__subject-main--with-attachment
        .home-feed-card__attachment-preview--subject-file
        .home-feed-card__attachment-card-copy {
        flex: 1 1 auto;
        align-items: flex-start;
        width: auto;
        text-align: left;
      }
      .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--subject {
        align-self: center;
        height: auto;
        max-height: none;
      }
      .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--subject
        > .home-feed-card__target-subject {
        height: auto;
        min-height: 0;
        align-items: start;
      }
      .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--subject
        .home-feed-card__target-copy {
        height: auto;
        justify-content: flex-start;
      }
      .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--subject
        .home-feed-card__target-media-wrap {
        align-self: start;
        justify-self: center;
        height: auto;
        aspect-ratio: 1 / 1;
        max-height: none;
      }
      .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--subject
        .home-feed-card__target-media-wrap
        > * {
        height: 100%;
      }
      .home-feed-card__url-preview {
        grid-template-columns: minmax(0, 1fr) minmax(13rem, 40%);
      }
      .home-feed-card__url-copy h3,
      .home-feed-card__video-copy h3 {
        font-size: max(1.8rem, 18px);
      }
      .home-feed-card__url-copy p,
      .home-feed-card__video-copy p {
        font-size: max(1.52rem, 15.2px);
      }
      .home-feed-card__url-thumb {
        width: min(100%, max(14rem, 140px));
      }
      .home-feed-card__url-meta-description {
        max-width: max(14rem, 140px);
        font-size: max(1.02rem, 10.2px);
        line-height: 1.18;
      }
      .home-feed-card__rich-embed-preview--ai-card.home-feed-card__rich-embed-preview--with-text {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto minmax(0, 1fr);
        gap: 0.35rem;
      }
      .home-feed-card__rich-embed-preview--ai-card
        .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--ai-card {
        padding: 0;
      }
      .home-feed-card__subject-embed-preview.home-feed-card__rich-embed-internal--build {
        flex-basis: max(14rem, 140px);
        height: max(14rem, 140px);
        max-height: max(14rem, 140px);
      }
      .home-feed-card__subject-embed-preview .compact-default-internal-embed {
        grid-template-columns: clamp(5rem, 16cqw, 6.4rem) minmax(0, 1fr);
        gap: 0.78rem;
        padding: 1rem;
      }
      .home-feed-card__subject-embed-preview
        .compact-default-internal-embed__icon {
        width: clamp(4.7rem, 14cqw, 5.8rem);
        height: clamp(4.7rem, 14cqw, 5.8rem);
        font-size: max(2rem, 20px);
      }
      .home-feed-card__subject-embed-preview
        .compact-default-internal-embed__label {
        font-size: max(1.12rem, 11.2px);
      }
      .home-feed-card__subject-embed-preview
        .compact-default-internal-embed strong {
        font-size: max(1.72rem, 17.2px);
      }
      .home-feed-card__subject-embed-preview
        .compact-default-internal-embed__description {
        font-size: max(1.18rem, 11.8px);
      }
      .home-feed-card__text-preview--with-media-attachment {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto minmax(0, 1fr);
      }
      .home-feed-card__video-preview {
        grid-template-columns: minmax(8rem, 44%) minmax(0, 1fr);
        gap: 0.7rem;
        padding: 0.85rem 1rem;
      }
      .home-feed-card__target-achievement.has-media,
      .home-feed-card__target-daily-goals.has-media {
        grid-template-columns: minmax(5.8rem, 30%) minmax(0, 1fr);
      }
      .home-feed-card__target-mission {
        grid-template-columns: 4.8rem minmax(0, 1fr);
      }
      .home-feed-card__target-mission-icon {
        width: 4rem;
        height: 4rem;
        font-size: 1.65rem;
      }
      .home-feed-card__target-comment {
        grid-template-columns: 6.8rem minmax(0, 1fr);
        padding: 0.75rem;
      }
      .home-feed-card__target-comment-content.has-embed {
        grid-template-columns: minmax(0, 1fr) minmax(7.2rem, 34%);
      }
      .home-feed-card__daily-goals-preview.has-media:not(.home-feed-card__daily-goals-preview--target) {
        --home-feed-daily-goals-thumb-height: 15rem;
        --home-feed-daily-goals-thumb-width: 10.72rem;
        gap: 2rem;
        padding: 0.85rem 1rem;
      }
      .home-feed-card__target-daily-goals.home-feed-card__daily-goals-preview--target {
        gap: 0.55rem;
        padding: 0.62rem 0.72rem;
      }
      .home-feed-card__target-daily-goals.home-feed-card__daily-goals-preview--target.has-media {
        --home-feed-daily-goals-thumb-height: max(10rem, 100px);
        --home-feed-daily-goals-thumb-width: max(7.15rem, 71.5px);
        grid-template-columns: max(7.15rem, 71.5px) minmax(0, 1fr);
      }
      .home-feed-card__daily-goals-preview--target h3 {
        font-size: max(1.48rem, 14.8px);
      }
      .home-feed-card__daily-goals-preview--target .home-feed-card__bonus-question {
        font-size: max(1.12rem, 11.2px);
      }
      .home-feed-card__daily-goals-preview--target .home-feed-card__choice-list span {
        padding: 0.24rem 0.36rem;
        font-size: max(1.02rem, 10.2px);
      }
    h3:where(:not(.rich-text--block-preview *), .rich-text-embedded-component *) {
      font-size: 1.5rem;
    }
    .home-feed-card__subject-preview .home-feed-card__subject-title {
      font-size: max(1.811rem, 18.11px) !important;
      line-height: 1.24;
    }
    .home-feed-card__target-subject .home-feed-card__target-copy > h4 {
      font-size: max(1.8rem, 18px);
      line-height: 1.24;
    }
    .home-feed-card__target-subject-description {
      font-size: max(1.6rem, 16px);
    }
    .home-feed-card__subject-preview .home-feed-card__subject-secret-answer,
    .home-feed-card__subject-preview .home-feed-card__subject-secret-text,
    .home-feed-card__subject-preview .home-feed-card__subject-secret-text p {
      font-size: max(1.62rem, 16.2px);
    }
    .home-feed-card__subject-preview
      .home-feed-card__subject-secret-answer--locked
      > div {
      font-size: max(1.215rem, 12.15px) !important;
    }
    .home-feed-card__target-subject .home-feed-card__target-copy > h4 {
      min-height: max(2.36rem, 23.6px);
    }
    /* Feed photos need their own space instead of the remainder of a fixed
       text budget. The frame measures the rendered height for lazy loading.
       Keep the compact profile showcase's separate height rules intact. */
    article:not(.home-feed-card--showcase) & {
      .home-feed-card__panel-preview:has(.home-feed-card__subject-main--with-attachment),
      .home-feed-card__subject-preview:has(.home-feed-card__subject-main--with-attachment) {
        height: auto;
      }
      .home-feed-card__subject-main--with-attachment {
        display: flex;
        flex-direction: column;
        height: auto;
        gap: 1rem;
        padding: 0;
      }
      .home-feed-card__subject-main--with-attachment > .home-feed-card__subject-copy {
        display: contents;
      }
      .home-feed-card__subject-main--with-attachment .home-feed-card__subject-text-stack {
        order: 0;
        flex: 0 0 auto;
        height: auto;
      }
      .home-feed-card__subject-main--with-attachment .home-feed-card__subject-embed-preview {
        order: 1;
      }
      .home-feed-card__subject-main--with-attachment > .home-feed-card__attachment-preview {
        order: 2;
        flex: 0 0 auto;
        height: clamp(max(16rem, 160px), 56.25vw, max(24rem, 240px));
      }
      .home-feed-card__subject-main--with-attachment > .home-feed-card__attachment-preview--subject-file {
        height: auto;
        min-height: max(8rem, 80px);
      }
      .home-feed-card__subject-main--with-attachment .home-feed-card__attachment-preview--subject-image img,
      .home-feed-card__subject-main--with-attachment img.home-feed-card__attachment-preview--subject-image,
      .home-feed-card__subject-main--with-attachment .home-feed-card__video-attachment img,
      .home-feed-card__subject-main--with-attachment .home-feed-card__video-attachment video {
        object-fit: contain !important;
      }
      .home-feed-card__subject-main--with-attachment .home-feed-card__subject-secret-answer {
        order: 3;
        flex: 0 0 auto;
        margin: 0;
      }
    }
  }
`;
