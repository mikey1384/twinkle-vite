import { Color, desktopMinWidth, mobileMaxWidth } from '~/constants/css';

export const mainPreviewStyles = `
  /* Card details and the subject title wrap independently in tablet columns.
     This preview already clamps its prompt, so let the bounded contents size
     the body instead of clipping them against the estimated feed height.
     A Book Maker card's height follows the column width (its cover is a
     quarter of the card at 3:4), so it hugs the same way; its estimate is the
     smallest card (BOOK_EMBED_PREVIEW_HEIGHT_REM), so no band is left below. */
  &.home-feed-card__body:has(
      > .home-feed-card__panel-preview--size-subject-comment-embed
      .home-feed-card__subject-embed-preview > .compact-ai-card-preview
    ),
  &.home-feed-card__body:has(
      > .home-feed-card__panel-preview--size-subject-comment-embed
      .home-feed-card__subject-embed-preview.home-feed-card__rich-embed-internal--book
    ) {
    flex-basis: auto;
    height: auto;
    min-height: var(--home-feed-card-body-height);
    justify-content: center;
    @media (max-width: ${mobileMaxWidth}) {
      min-height: var(--home-feed-card-mobile-body-height);
    }

    > .home-feed-card__panel-preview--size-subject-comment-embed,
    > .home-feed-card__panel-preview--size-subject-comment-embed
      .home-feed-card__subject-preview,
    > .home-feed-card__panel-preview--size-subject-comment-embed
      .home-feed-card__subject-main,
    > .home-feed-card__panel-preview--size-subject-comment-embed
      .home-feed-card__subject-copy {
      height: auto;
    }
  }
  &.home-feed-card__body:has([data-open-wand]) {
    flex-basis: auto;
    height: auto;
    min-height: 0;
    padding-bottom: 0.4rem;
    > .home-feed-card__panel-preview,
    .home-feed-card__subject-preview,
    .home-feed-card__subject-main,
    .home-feed-card__subject-copy {
      height: auto;
    }
    [data-open-wand] {
      margin: 0.6rem auto 0.4rem;
    }
  }
  .home-feed-card__secret-preview {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 100%;
    padding: 1rem;
  }
  .home-feed-card__ai-energy-sponsor-preview {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
    height: 100%;
  }
  .home-feed-card__text-preview,
  .home-feed-card__subject-main {
    box-sizing: border-box;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.8rem;
    height: 100%;
    padding: 1rem;
  }
  .home-feed-card__text-preview--with-attachment,
  .home-feed-card__subject-main--with-attachment {
    grid-template-columns: minmax(0, 1fr) minmax(10rem, 32%);
  }
  .home-feed-card__text-preview--with-media-attachment {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
    align-content: stretch;
    row-gap: 2rem;
  }
  .home-feed-card__text-copy,
  .home-feed-card__subject-copy {
    min-width: 0;
    color: ${Color.darkerGray()};
    font-size: var(--home-feed-content-font-size);
    line-height: 1.36;
  }
  .home-feed-card__subject-copy {
    display: flex;
    height: 100%;
    min-height: 0;
    flex-direction: column;
    gap: 0;
  }
  .home-feed-card__subject-text-stack {
    display: flex;
    min-width: 0;
    min-height: 0;
    flex: 1 1 auto;
    flex-direction: column;
    gap: 0.85rem;
  }
  .home-feed-card__subject-prestige {
    display: flex;
    flex: 0 0 auto;
    margin-bottom: -0.35rem;
  }
  .home-feed-card__subject-copy:not(
      .home-feed-card__subject-copy--with-secret-preview
    )
    .home-feed-card__subject-text-stack {
    height: 100%;
  }
  .home-feed-card__subject-copy--with-secret-preview {
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
    gap: 1rem;
  }
  .home-feed-card__subject-copy--with-secret-preview
    .home-feed-card__subject-text-stack {
    flex: 0 1 auto;
    overflow: hidden;
  }
  .home-feed-card__subject-copy--with-secret-preview
    .home-feed-card__subject-description {
    flex: 1 1 auto;
    overflow: hidden;
  }
  /* Whatever vertical slack the panel's fixed/estimated height leaves is
     distributed around the secret box (auto margins) instead of pooling below
     it, so the box reads as centered in the leftover space. The margins
     collapse to 0 when the copy column is exactly filled, so tight cards are
     unaffected. */
  .home-feed-card__subject-copy--with-secret-preview
    .home-feed-card__subject-secret-answer {
    flex: 0 0 auto;
    align-self: stretch;
    margin-top: auto;
    margin-bottom: auto;
  }
  .home-feed-card__subject-copy--secret-only {
    display: flex;
    justify-content: center;
  }
  .home-feed-card__subject-text-stack > h3,
  .home-feed-card__subject-secret-answer {
    flex: 0 0 auto;
  }
  .home-feed-card__subject-preview .home-feed-card__subject-title {
    font-size: max(2.675rem, 26.75px) !important;
    line-height: 1.14;
  }
  .home-feed-card__subject-description {
    flex: 0 1 auto;
    font-family: inherit;
    font-size: inherit;
    min-height: 0;
  }
  .home-feed-card__subject-description
    + .home-feed-card__subject-secret-answer:not(.home-feed-card__subject-secret-answer--locked) {
    margin-top: 0.15rem;
  }
  .home-feed-card__text-copy {
    align-self: start;
  }
  .home-feed-card__panel-preview--text-compact .home-feed-card__text-copy {
    align-self: center;
  }
    .home-feed-card__rich-embed-preview {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      justify-content: center;
      height: 100%;
      min-width: 0;
      padding: 0.7rem;
      background: #fff;
    }
    .home-feed-card__rich-embed-preview--image-only {
      padding: 0.25rem;
    }
    .home-feed-card__rich-embed-preview--video-only
      > .home-feed-card__rich-embed-internal--video {
      width: min(100%, 30rem);
      height: auto;
      max-height: 100%;
      align-items: center;
      justify-content: center;
    }
    .home-feed-card__rich-embed-preview--with-text {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(16rem, 40%);
      gap: 0.85rem;
      justify-content: stretch;
    }
    .home-feed-card__rich-embed-preview--with-text.home-feed-card__rich-embed-preview--file,
    .home-feed-card__rich-embed-preview--with-text:has(
        > .home-feed-card__rich-file-embed
      ) {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: minmax(0, 1fr) auto;
      align-content: center;
    }
    .home-feed-card__rich-embed-preview--with-text.home-feed-card__rich-embed-preview--compact-image {
      grid-template-columns: minmax(0, 1fr) minmax(13rem, 14.5rem);
      align-items: center;
    }
    /* An Open Wand Card is a whole card (header, description, four buttons):
       the copy sits on top and the card stacks full-width beneath it,
       centered and bounded like the full post view, never squeezed into the
       thumbnail column. The body already grows to fit ([data-open-wand]). */
    .home-feed-card__rich-embed-preview.home-feed-card__rich-embed-preview--wand {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      justify-content: flex-start;
      gap: 0.8rem;
      height: auto;
      padding: 0.9rem 1rem;
    }
    .home-feed-card__rich-embed-preview--wand > .home-feed-card__rich-embed-copy {
      width: 100%;
    }
    .home-feed-card__rich-embed-preview--wand > .home-feed-card__rich-embed-image {
      width: 100%;
      max-width: 46rem;
      height: auto;
      max-height: none;
      margin: 0 auto;
      overflow: visible;
      border-radius: 0;
      background: transparent;
    }
    .home-feed-card__rich-embed-preview--wand
      > .home-feed-card__rich-embed-image
      [data-open-wand] {
      width: 100%;
      max-width: 100%;
      margin: 0 auto;
    }
    .home-feed-card__rich-embed-copy {
      display: flex;
      min-width: 0;
      flex-direction: column;
      gap: 0.55rem;
      color: ${Color.darkerGray()};
      font-size: var(--home-feed-content-font-size);
      line-height: 1.36;
    }
    .home-feed-card__rich-embed-image {
      width: 100%;
      height: 100%;
      min-height: 0;
      max-height: 100%;
      object-fit: contain;
      overflow: hidden;
      border-radius: 0.7rem;
      background: #fff;
      container-type: inline-size;
    }
    .home-feed-card__rich-embed-video {
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .home-feed-card__rich-embed-internal {
      display: flex;
      min-width: 0;
    }
    .home-feed-card__rich-embed-internal > * {
      width: 100%;
    }
    .home-feed-card__rich-embed-preview--with-text
      .home-feed-card__rich-embed-internal--video {
      align-items: center;
    }
    .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--build {
      align-items: center;
      justify-content: center;
      border: 0;
      background: transparent;
    }
    /* The prompt tile hugs its content and centers in the leftover space. */
    .home-feed-card__rich-embed-internal--shared-prompt {
      align-items: center;
      justify-content: center;
    }
    .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--build
      > * {
      height: auto;
    }
    /* With adjacent text the embed sits in a full-height grid cell that can be
       much taller than a Lumine app window; give the build embed a fixed
       app-window aspect and vertically center it so it renders like the target
       subject's build thumbnail (toolbar + cover) instead of a squashed strip. */
    .home-feed-card__rich-embed-preview--with-text
      .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--build {
      align-self: center;
      align-items: stretch;
      justify-content: stretch;
      height: auto;
      aspect-ratio: 16 / 10;
      max-height: 100%;
    }
    .home-feed-card__rich-embed-preview--with-text
      .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--build
      > * {
      height: 100%;
    }
    /* Without a cover there is no app window to show, so the cell becomes a
       framed thumb card that hugs the chip + title + meta (like the AI-card
       and subject embeds beside text) instead of an empty 16/10 box. */
    .home-feed-card__rich-embed-preview--with-text
      .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--build:has(
        .compact-embed:not(.has-thumbnail-background)
      ) {
      height: auto;
      aspect-ratio: auto;
      max-height: 100%;
      border: 1px solid ${Color.borderGray()};
      background: #fff;
    }
    .home-feed-card__rich-embed-preview--with-text
      .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--build:has(
        .compact-embed:not(.has-thumbnail-background)
      )
      > * {
      height: auto;
    }
    .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--ai-card {
      align-items: center;
      justify-content: center;
      height: 100%;
      padding: 0.3rem;
      border: 0;
      background: transparent;
    }
    .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--ai-card
      .compact-ai-card-preview {
      width: 100%;
      height: 100%;
      max-height: 100%;
    }
    @media (min-width: ${desktopMinWidth}) {
      .home-feed-card__rich-embed-preview--with-text
        .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--ai-card
        .compact-ai-card-preview {
        grid-template-columns: minmax(7.2rem, 0.88fr) minmax(0, 1.12fr);
        grid-template-rows: auto auto;
        grid-template-areas:
          'card details'
          'card market';
        align-content: center;
        align-items: center;
        gap: 0.5rem 0.65rem;
        min-height: 0;
        padding: 0.55rem 0.65rem;
      }
      .home-feed-card__rich-embed-preview--with-text
        .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--ai-card
        .compact-ai-card-preview__card-stage {
        grid-area: card;
        align-self: center;
      }
      .home-feed-card__rich-embed-preview--with-text
        .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--ai-card
        .compact-ai-card-preview__card-stage
        .compact-ai-card-thumb--static {
        width: clamp(7.1rem, 35cqw, 9.2rem);
        height: clamp(9.9rem, 49cqw, 12.8rem);
        max-width: 100%;
        max-height: calc(100% - 0.2rem);
      }
      .home-feed-card__rich-embed-preview--with-text
        .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--ai-card
        .compact-ai-card-preview__details {
        grid-area: details;
        align-items: center;
        justify-content: flex-end;
        gap: 0.18rem;
        text-align: center;
      }
      .home-feed-card__rich-embed-preview--with-text
        .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--ai-card
        .ai-card-details__identity,
      .home-feed-card__rich-embed-preview--with-text
        .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--ai-card
        .ai-card-details__meta,
      .home-feed-card__rich-embed-preview--with-text
        .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--ai-card
        .ai-card-details__quality {
        justify-content: center;
        text-align: center;
      }
      .home-feed-card__rich-embed-preview--with-text
        .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--ai-card
        .ai-card-details__prompt,
      .home-feed-card__rich-embed-preview--with-text
        .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--ai-card
        .ai-card-details__summoned,
      .home-feed-card__rich-embed-preview--with-text
        .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--ai-card
        .compact-ai-card-preview__stat--listed {
        display: none;
      }
      .home-feed-card__rich-embed-preview--with-text
        .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--ai-card
        .compact-ai-card-preview__market {
        grid-area: market;
        flex-direction: row;
        align-items: flex-start;
        justify-content: space-evenly;
        gap: 0.4rem;
        height: auto;
        padding: 0.4rem 0 0;
        border-top: 1px solid ${Color.borderGray()};
        border-left: 0;
        text-align: center;
      }
      .home-feed-card__rich-embed-preview--with-text
        .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--ai-card
        .compact-ai-card-preview__stat {
        align-items: center;
        text-align: center;
      }
      .home-feed-card__rich-embed-preview--with-text
        .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--ai-card
        .compact-ai-card-preview__stat b {
        justify-content: center;
        font-size: 1.05rem;
      }
      .home-feed-card__rich-embed-preview--with-text
        .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--ai-card
        .compact-ai-card-preview__stat--burn b {
        font-size: 1.12rem;
      }
    }
    .home-feed-card__rich-embed-video > div {
      width: 100%;
      min-width: 100%;
      max-height: 100%;
    }
    .home-feed-card__rich-embed-preview--with-text
      .home-feed-card__rich-embed-image {
      border: 1px solid ${Color.borderGray()};
      background: ${Color.whiteGray()};
    }
    .home-feed-card__rich-embed-preview--with-text.home-feed-card__rich-embed-preview--image
      > .home-feed-card__rich-embed-image {
      border: 0;
      background: transparent;
    }
    .home-feed-card__rich-embed-preview--with-text.home-feed-card__rich-embed-preview--compact-image
      > .home-feed-card__rich-embed-image {
      align-self: center;
      height: auto;
      max-height: 100%;
      aspect-ratio: 4 / 5;
      object-fit: cover;
    }
    /* Internal preview components own their card border. The wrapper supplies
       one only for comment embeds, whose compact surface is intentionally
       borderless in this slot. */
    .home-feed-card__rich-embed-preview--with-text
      .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal:not(
        .home-feed-card__rich-embed-internal--comment
      ),
    .home-feed-card__rich-embed-preview--with-text
      .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--comment:not(
        :has([data-compact-comment-embed])
      ) {
      border: 0;
      background: transparent;
    }
    /* Comment embeds keep the slot border but stay white: the generic
       rich-embed-image rule inside CompactCommentEmbedPreview makes the card
       background transparent, which would show this slot's whiteGray. */
    .home-feed-card__rich-embed-preview--with-text
      .home-feed-card__rich-embed-image.home-feed-card__rich-embed-internal--comment {
      background: #fff;
    }
    .home-feed-card__rich-embed-image.home-feed-card__rich-file-embed {
      display: flex;
      align-self: center;
      align-items: center;
      justify-content: flex-start;
      width: 100%;
      height: auto;
      min-height: 0;
      max-height: none;
      overflow: visible;
      border: 0;
      border-radius: 0;
      background: transparent;
    }
    .home-feed-card__rich-embed-preview--image-only
      > .home-feed-card__rich-file-embed {
      max-width: 42rem;
      margin-inline: auto;
    }
    .home-feed-card__embed-fallback {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 0.55rem;
      padding: 1rem;
      color: ${Color.darkGray()};
      font-size: 1.1rem;
      font-weight: 800;
      line-height: 1.2;
      text-align: center;
    }
    .home-feed-card__embed-fallback svg {
      font-size: 1.8rem;
    }
  .home-feed-card__subject-preview {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    height: 100%;
    padding: 0.8rem;
  }
  .home-feed-card__subject-preview--minimal {
    justify-content: flex-start;
    gap: 0.7rem;
    padding: 0.3rem 0.35rem 0.8rem;
    border-left: 0;
    background: #fff;
  }
  .home-feed-card__subject-main {
    padding: 0;
    flex: 1 1 auto;
    min-height: 0;
  }
  .home-feed-card__subject-preview--with-root {
    padding: 0.95rem;
  }
  .home-feed-card__subject-preview--with-root .home-feed-card__subject-main {
    align-content: start;
  }
  /* Secret-bearing previews need the grid row to stretch to the panel height —
     with align-content: start the copy column ends at its content and the
     panel's leftover height sits outside it, so the secret box's centering
     auto-margins (below) would have no free space to distribute. */
  .home-feed-card__subject-preview--with-secret .home-feed-card__subject-main {
    align-content: stretch;
  }
  .home-feed-card__subject-preview--with-root
    .home-feed-card__subject-copy:not(.home-feed-card__subject-copy--with-secret-preview) {
    gap: 0;
  }
  .home-feed-card__subject-preview--with-root .home-feed-card__subject-text-stack {
    gap: 0.75rem;
  }
  .home-feed-card__subject-preview--with-root .home-feed-card__subject-description {
    color: inherit;
  }
  .home-feed-card__subject-preview--root-compact {
    padding: 0.35rem 0.4rem 0.45rem;
  }
  .home-feed-card__subject-preview--root-compact .home-feed-card__subject-main {
    padding: 0;
  }
  .home-feed-card__subject-preview--root-compact
    .home-feed-card__subject-copy:not(.home-feed-card__subject-copy--with-secret-preview) {
    gap: 0;
  }
  .home-feed-card__subject-preview--root-compact .home-feed-card__subject-text-stack {
    gap: 0.72rem;
  }
  .home-feed-card__subject-preview--root-compact
    .home-feed-card__subject-title {
    font-size: max(2.48rem, 24.8px) !important;
    line-height: 1.12;
  }
  .home-feed-card__subject-preview--root-compact .home-feed-card__subject-description {
    font-family: inherit;
    font-size: inherit;
  }
  .home-feed-card__subject-secret-answer {
    box-sizing: border-box;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-items: center;
    gap: 0.62rem;
    min-height: 5.4rem;
    overflow: hidden;
    padding: 0.85rem 1rem;
    border: 1px solid ${Color.gold(0.3)};
    border-radius: 0.68rem;
    background: ${Color.ivory()};
    color: ${Color.darkerGray()};
    font-size: max(1.8rem, 18px);
    font-weight: 500;
    line-height: 1.3;
  }
  .home-feed-card__subject-secret-answer--has-attachment {
    grid-template-columns: 6.2rem minmax(0, 1fr);
  }
  .home-feed-card__subject-secret-answer--attachment-only {
    display: flex;
    min-height: 14.8rem;
    align-items: center;
    justify-content: center;
    padding: 0.35rem 1rem;
  }
  .home-feed-card__subject-main--with-attachment
    .home-feed-card__subject-secret-answer--attachment-only {
    min-height: 12.6rem;
    padding: 0.25rem 0.85rem;
  }
  .home-feed-card__subject-secret-answer--locked {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 4.9rem;
    border-color: transparent;
    background: transparent;
    color: ${Color.darkerGray()};
    text-align: center;
  }
  .home-feed-card__subject-secret-attachment {
    width: 6.2rem;
    height: 5.4rem;
    min-width: 0;
    overflow: hidden;
    border-radius: 0.55rem;
    background: #fff;
  }
  .home-feed-card__subject-secret-answer--attachment-only
    .home-feed-card__subject-secret-attachment {
    width: min(100%, 32rem);
    height: 14rem;
  }
  .home-feed-card__subject-main--with-attachment
    .home-feed-card__subject-secret-answer--attachment-only
    .home-feed-card__subject-secret-attachment {
    width: min(100%, 24rem);
    height: 11.8rem;
  }
  .home-feed-card__subject-secret-attachment > * {
    width: 100%;
    height: 100%;
  }
  .home-feed-card__subject-secret-answer--attachment-only
    .home-feed-card__subject-secret-attachment img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .home-feed-card__subject-secret-text,
  .home-feed-card__subject-secret-text p {
    min-width: 0;
    color: ${Color.darkerGray()};
    font-size: max(1.8rem, 18px);
    font-weight: 500;
    line-height: 1.3;
  }
  .home-feed-card__subject-secret-text p + p {
    margin-top: 0.25em;
  }
  .home-feed-card__subject-main--with-embed:not(
      .home-feed-card__subject-main--with-attachment
    ) {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
  }
  .home-feed-card__subject-preview--with-embed .home-feed-card__subject-copy {
    min-height: 0;
    height: 100%;
    gap: 0.85rem;
  }
  .home-feed-card__subject-preview--with-embed
    .home-feed-card__subject-copy
    .home-feed-card__subject-text-stack {
    flex: 0 0 auto;
    height: auto;
    overflow: hidden;
  }
  .home-feed-card__subject-preview--with-embed
    .home-feed-card__subject-copy
    .home-feed-card__subject-description {
    flex: 0 0 auto;
  }
  .home-feed-card__subject-embed-preview {
    display: flex;
    flex: 1 1 auto;
    min-height: 0;
    overflow: hidden;
    border: 1px solid ${Color.borderGray()};
    border-radius: 0.9rem;
    background: #fff;
    container-type: inline-size;
  }
  /* Internal cards own their frame, including error replacements. Bare build
     previews get their slot frame separately below. */
  .home-feed-card__subject-embed-preview.home-feed-card__rich-embed-internal {
    border: 0;
    background: transparent;
  }
  .home-feed-card__rich-embed-internal--book {
    flex: 0 0 auto;
    height: auto;
    align-items: center;
  }
  .home-feed-card__rich-embed-internal--book > * {
    height: auto;
  }
  .home-feed-card__subject-embed-preview.home-feed-card__rich-file-embed {
    flex: 0 0 auto;
    align-items: center;
    justify-content: flex-start;
    height: auto;
    max-height: none;
    overflow: visible;
    border: 0;
    border-radius: 0;
    background: transparent;
  }
  .home-feed-card__subject-embed-preview.home-feed-card__rich-file-embed
    > * {
    height: auto;
  }
  .home-feed-card__subject-embed-preview.home-feed-card__rich-embed-internal--build {
    flex: 0 0 max(18rem, 180px);
    height: max(18rem, 180px);
    max-height: max(18rem, 180px);
    margin-block: auto;
    border: 0;
    background: transparent;
  }
  /* The 18rem transparent window is for a build WITH a cover (toolbar +
     screenshot). Without one the wide card is just a chip, title and meta,
     so the slot keeps its frame and hugs the card, centered in the leftover
     like the other content-height embeds. */
  .home-feed-card__subject-embed-preview.home-feed-card__rich-embed-internal--build:has(
      .home-feed-card__build-preview.no-preview
    ) {
    flex: 0 0 auto;
    height: auto;
    max-height: none;
    border: 1px solid ${Color.borderGray()};
    background: #fff;
  }
  .home-feed-card__subject-embed-preview.home-feed-card__rich-embed-internal--build:has(
      .home-feed-card__build-preview.no-preview
    )
    > * {
    height: auto;
  }
  .home-feed-card__subject-embed-preview:has(
      .compact-main-content-embed--ai-story-card:not(
          .compact-main-content-embed--ai-story-has-image
        )
    ) {
    /* keep natural height, but stay on the default cross-axis stretch:
       align-self: start here shrink-wraps the column-flex item to its
       min-content width (~0 for clamped text), collapsing the card to a
       2px vertical line. The panel reserves the worst-case card height
       (AI_STORY_EMBED_PREVIEW_HEIGHT_REM); margin-block centers shorter
       cards in the leftover. */
    flex: 0 0 auto;
    margin-block: auto;
  }
  .home-feed-card__subject-embed-preview:has(.compact-default-internal-embed) {
    border: 0;
    background: transparent;
  }
  .home-feed-card__subject-embed-preview.home-feed-card__rich-embed-internal--ai-card {
    border: 0;
    background: transparent;
  }
  .home-feed-card__subject-embed-preview.home-feed-card__rich-embed-internal--ai-card:has(
      .compact-ai-card-preview, .compact-ai-card-multi
    ) {
    flex: 0 0 auto;
    margin-block: auto;
  }
  .home-feed-card__subject-embed-preview.home-feed-card__rich-embed-internal--ai-card
    .compact-ai-card-preview,
  .home-feed-card__subject-embed-preview.home-feed-card__rich-embed-internal--ai-card
    .compact-ai-card-multi {
    height: auto;
  }
  /* The slot hugs the prompt tile and centers it in the leftover height. */
  .home-feed-card__subject-embed-preview.home-feed-card__rich-embed-internal--shared-prompt {
    flex: 0 0 auto;
    margin-block: auto;
  }
  /* Nested subjects use the shared wide card's frame and natural height. */
  .home-feed-card__subject-embed-preview.home-feed-card__rich-embed-internal--subject {
    flex: 0 0 auto;
    margin-block: auto;
  }
  .home-feed-card__subject-embed-preview.home-feed-card__rich-embed-internal--subject
    > .home-feed-card__target-subject {
    height: auto;
    min-height: 0;
  }
  @media (hover: hover) and (pointer: fine) {
    .home-feed-card__subject-embed-preview.home-feed-card__rich-embed-internal--subject:hover
      > .home-feed-card__target-subject {
      border-color: ${Color.logoBlue(0.34)};
    }
  }
  .home-feed-card__subject-embed-preview > * {
    box-sizing: border-box;
    width: 100%;
    height: 100%;
    min-height: 0;
  }
  .home-feed-card__subject-embed-preview:has([data-compact-comment-embed]) {
    flex: 0 0 auto;
    align-self: stretch;
    overflow: visible;
    border: 0;
    border-radius: 0;
    background: transparent;
  }
  .home-feed-card__subject-embed-preview:has([data-compact-comment-embed]) > * {
    height: auto;
  }
  .home-feed-card__subject-embed-preview:has([data-compact-comment-embed])
    .compact-comment-embed__username,
  .home-feed-card__subject-embed-preview:has([data-compact-comment-embed])
    .compact-comment-embed__meta
    > div,
  .home-feed-card__subject-embed-preview:has([data-compact-comment-embed])
    .compact-comment-embed__meta
    a,
  .home-feed-card__subject-embed-preview:has([data-compact-comment-embed])
    .compact-comment-embed__meta
    strong {
    font-size: max(1.6rem, 16px);
  }
  .home-feed-card__subject-embed-preview:has([data-compact-comment-embed])
    .compact-comment-embed__timestamp {
    font-size: max(1.25rem, 12.5px);
  }
  /* Inside a subject description the comment row has a fixed allowance
     (COMMENT_EMBED_PREVIEW_HEIGHT_REM), so its one media tile sits beside the
     text instead of under it, where the card would clip it. Nested under
     bodyClass, these outrank the feed-scoped stacked layout in
     CompactCommentEmbedPreview by one class. */
  .home-feed-card__subject-embed-preview
    [data-compact-comment-embed]:is(
      .compact-comment-embed--has-media,
      .compact-comment-embed--media-only
    ):not(.compact-comment-embed--target-root):not(
      .compact-comment-embed--column
    ) {
    grid-template-columns: 4.2rem minmax(0, 1fr) minmax(10rem, 32%);
    grid-template-rows: minmax(0, 1fr);
  }
  .home-feed-card__subject-embed-preview
    [data-compact-comment-embed]:is(
      .compact-comment-embed--has-media,
      .compact-comment-embed--media-only
    ):not(.compact-comment-embed--target-root):not(
      .compact-comment-embed--column
    )
    > :is(.compact-comment-embed__avatar, .compact-comment-embed__copy) {
    grid-row: 1;
    align-self: center;
  }
  .home-feed-card__subject-embed-preview
    [data-compact-comment-embed]:is(
      .compact-comment-embed--has-media,
      .compact-comment-embed--media-only
    ):not(.compact-comment-embed--target-root):not(
      .compact-comment-embed--column
    )
    > .compact-comment-embed__media {
    grid-column: 3;
    grid-row: 1;
    height: 100%;
    min-height: 0;
    max-height: none;
  }
  /* A comment shared on its own fills the card's hero slot. Its text inherits
     the slot's tiny base size otherwise (8px), which made the comment the
     least readable thing in its own card. */
  .home-feed-card__rich-embed-preview--image-only
    > .home-feed-card__rich-embed-internal--comment
    [data-compact-comment-embed]:not(.compact-comment-embed--column)
    > .compact-comment-embed__copy {
    font-size: max(1.4rem, 14px);
    line-height: 1.32;
  }
  .home-feed-card__rich-embed-preview--image-only
    > .home-feed-card__rich-embed-internal--comment
    [data-compact-comment-embed]:not(.compact-comment-embed--column)
    > .compact-comment-embed__copy
    > .compact-comment-embed__meta
    :is(a, strong, .compact-comment-embed__username) {
    font-size: max(1.4rem, 14px);
  }
  .home-feed-card__rich-embed-preview--image-only
    > .home-feed-card__rich-embed-internal--comment
    .compact-comment-embed__reference,
  .home-feed-card__subject-embed-preview:has([data-compact-comment-embed])
    .compact-comment-embed__reference {
    font-size: max(1.3rem, 13px);
  }
  .home-feed-card__subject-embed-preview:has([data-compact-comment-embed])
    .compact-comment-embed__copy,
  .home-feed-card__subject-embed-preview:has([data-compact-comment-embed])
    .compact-comment-embed__copy
    p,
  .home-feed-card__subject-embed-preview:has([data-compact-comment-embed])
    .compact-comment-embed__copy
    .rich-text,
  .home-feed-card__subject-embed-preview:has([data-compact-comment-embed])
    .compact-comment-embed__empty {
    font-size: max(1.45rem, 14.5px);
    line-height: 1.32;
  }
  .home-feed-card__subject-embed-preview .compact-default-internal-embed {
    grid-template-columns: clamp(6.3rem, 10cqw, 8.8rem) minmax(0, 1fr);
    gap: clamp(1.05rem, 2.1cqw, 1.85rem);
    min-height: 100%;
    padding: clamp(1.2rem, 3cqw, 2.45rem);
  }
  .home-feed-card__subject-embed-preview
    .compact-default-internal-embed__icon {
    width: clamp(5.7rem, 8.6cqw, 7.4rem);
    height: clamp(5.7rem, 8.6cqw, 7.4rem);
    border-radius: 1.15rem;
    font-size: clamp(2.35rem, 4cqw, 3.25rem);
  }
  .home-feed-card__subject-embed-preview
    .compact-default-internal-embed__copy {
    gap: 0.46rem;
  }
  .home-feed-card__subject-embed-preview
    .compact-default-internal-embed__label {
    font-size: max(1.28rem, 12.8px);
  }
  .home-feed-card__subject-embed-preview
    .compact-default-internal-embed strong {
    font-size: max(2.05rem, 20.5px);
    line-height: 1.12;
  }
  .home-feed-card__subject-embed-preview
    .compact-default-internal-embed__description {
    font-size: max(1.38rem, 13.8px);
    line-height: 1.22;
  }
  .home-feed-card__subject-embed-preview.home-feed-card__rich-embed-internal--ai-card
    .compact-ai-card-preview,
  .home-feed-card__subject-embed-preview.home-feed-card__rich-embed-internal--ai-card
    .compact-ai-card-multi {
    border: 1px solid ${Color.borderGray()};
  }
  .home-feed-card__subject-embed-preview
    .compact-main-content-embed--ai-story-card:not(
      .compact-main-content-embed--ai-story-has-image
    ) {
    height: auto;
    min-height: 0;
    max-height: none;
  }
  .home-feed-card__subject-embed-preview .compact-main-content-embed__copy {
    gap: 0.36rem;
  }
  .home-feed-card__subject-embed-preview .compact-main-content-embed__label,
  .home-feed-card__subject-embed-preview .compact-main-content-embed__attachment {
    font-size: 1rem;
  }
  .home-feed-card__subject-embed-preview strong {
    font-size: max(1.45rem, 14.5px);
  }
  .home-feed-card__subject-embed-preview p {
    font-size: max(1.12rem, 11.2px);
  }
  /* ...but the prompt tile carries its own type scale, so the slot must not
     shrink its instructions below the size the block set. */
  .home-feed-card__subject-embed-preview.home-feed-card__rich-embed-internal--shared-prompt
    p {
    font-size: inherit;
  }
  .home-feed-card__subject-embed-preview .compact-main-content-embed__media {
    height: 100%;
    min-height: 0;
    max-height: none;
    object-fit: cover;
  }
  img.home-feed-card__subject-embed-preview {
    width: 100%;
    height: 100%;
    padding: 0.35rem;
    object-fit: contain;
  }
  .home-feed-card__subject-embed-preview.home-feed-card__rich-embed-video > div {
    width: 100%;
    min-width: 100%;
    height: 100%;
  }
  .home-feed-card__subject-preview--minimal .home-feed-card__subject-main {
    flex: 0 0 auto;
    align-items: flex-start;
  }
  .home-feed-card__subject-preview--minimal .home-feed-card__subject-copy {
    display: flex;
    min-height: 0;
    flex-direction: column;
    justify-content: flex-start;
    gap: 0.85rem;
    width: 100%;
  }
  .home-feed-card__subject-preview--minimal
    .home-feed-card__subject-title {
    font-size: max(2.344rem, 23.44px) !important;
    line-height: 1.15;
  }
  .home-feed-card__reward-bar {
    font-size: 1.15rem;
    flex-shrink: 0;
  }
  .home-feed-card__attachment-only-preview {
    display: flex;
    height: 100%;
    padding: 0.75rem;
  }
  .home-feed-card__attachment-only-preview--media {
    align-items: center;
    justify-content: center;
    padding: 1rem;
  }
  .home-feed-card__attachment-preview {
    min-width: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    border: 1px solid ${Color.borderGray()};
    border-radius: 0.75rem;
    background: ${Color.whiteGray()};
  }
  /* File attachments render an AttachmentCard that already has its own border,
     so drop the wrapper's border/background to avoid a double border. */
  .home-feed-card__attachment-preview:has(.home-feed-card__attachment-card) {
    border: 0;
    background: transparent;
  }
  .home-feed-card__attachment-preview--subject-image {
    border: 0;
    background: ${Color.whiteGray()};
    box-shadow: none;
  }
  /* File attachments (subject hero or comment attachment) render as a
     centered SQUARE tile (mirrors the square-video treatment below) rather
     than a card stretched to the full height of the text-matched column. */
  .home-feed-card__attachment-preview--file-tile {
    display: flex;
    align-self: center;
    aspect-ratio: 1 / 1;
    height: auto;
    max-height: 100%;
    border: 0;
    background: transparent;
    box-shadow: none;
  }
  /* A file that is the whole comment: the tile's box is full-width and
     clamped to the panel height, so the square never fits. Safari sized the
     card from the width instead (a 362px square clipped to a 98px box: an
     empty rectangle on phones, 10-25); Chrome clipped the stacked icon. Show
     the standard horizontal file row at its natural height instead. */
  .home-feed-card__attachment-only-preview
    > .home-feed-card__attachment-preview--file-tile {
    aspect-ratio: auto;
    height: auto;
  }
  .home-feed-card__attachment-only-preview
    > .home-feed-card__attachment-preview--file-tile
    .home-feed-card__attachment-card {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: 0.75rem;
    padding: 0.75rem 0.9rem;
    text-align: left;
  }
  .home-feed-card__attachment-only-preview
    > .home-feed-card__attachment-preview--file-tile
    .home-feed-card__attachment-card-icon {
    width: 3.8rem;
    height: 3.8rem;
    border-radius: 1rem;
    font-size: 1.75rem;
  }
  .home-feed-card__attachment-only-preview
    > .home-feed-card__attachment-preview--file-tile
    .home-feed-card__attachment-card-copy {
    align-items: flex-start;
    text-align: left;
  }
  .home-feed-card__attachment-preview.home-feed-card__rich-file-embed {
    align-self: center;
    aspect-ratio: auto;
    height: auto;
    max-height: none;
    overflow: visible;
    border: 0;
    border-radius: 0;
    background: transparent;
  }
  .home-feed-card__attachment-preview--file-tile
    .home-feed-card__attachment-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.85rem;
    /* sized by the tile's flex box, not height: 100%: Safari resolves a
       percentage against the aspect-ratio height even when max-height has
       clamped the tile, so the card overflowed the box it sits in */
    flex: 1 1 auto;
    height: auto;
    min-height: 0;
    padding: 1.2rem;
    text-align: center;
  }
  .home-feed-card__attachment-preview--file-tile
    .home-feed-card__attachment-card-icon {
    width: 5.6rem;
    height: 5.6rem;
    border-radius: 1.4rem;
    font-size: 2.7rem;
  }
  .home-feed-card__attachment-preview--file-tile
    .home-feed-card__attachment-card-copy {
    align-items: center;
    width: 100%;
    gap: 0.24rem;
    text-align: center;
  }
  .home-feed-card__attachment-preview--file-tile
    .home-feed-card__attachment-card-copy strong {
    display: block;
    width: 100%;
    max-width: 100%;
  }
  img.home-feed-card__attachment-preview--subject-embed-image {
    max-height: none;
    object-fit: contain;
  }
  .home-feed-card__attachment-preview--subject-video {
    align-self: center;
    aspect-ratio: 1 / 1;
    height: auto;
    max-height: 100%;
    border-color: ${Color.black(0.18)};
    background: #111827;
  }
  .home-feed-card__attachment-preview > div {
    height: 100%;
  }
  .home-feed-card__attachment-preview img {
    width: 100%;
    height: 100%;
    max-height: none;
    object-fit: cover;
  }
  .home-feed-card__attachment-preview--comment-image,
  .home-feed-card__attachment-preview--comment-video {
    align-self: center;
    aspect-ratio: 16 / 9;
    height: auto;
    max-height: 100%;
    border-color: ${Color.black(0.18)};
    background: #111827;
  }
  .home-feed-card__text-preview--with-media-attachment
    .home-feed-card__attachment-preview--comment-image,
  .home-feed-card__text-preview--with-media-attachment
    .home-feed-card__attachment-preview--comment-video {
    align-self: start;
  }
  .home-feed-card__attachment-preview--comment-image img,
  .home-feed-card__attachment-preview--comment-video img,
  .home-feed-card__attachment-preview--comment-video video {
    object-fit: contain;
  }
  .home-feed-card__attachment-preview--subject-video
    .home-feed-card__video-attachment img,
  .home-feed-card__attachment-preview--subject-video
    .home-feed-card__video-attachment video {
    object-fit: cover;
  }
  .home-feed-card__attachment-card {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.75rem;
    width: 100%;
    height: 100%;
    min-width: 0;
    padding: 0.75rem 0.9rem;
    border: 1px solid ${Color.logoBlue(0.16)};
    border-radius: 0.85rem;
    background: #fff;
    color: ${Color.darkerGray()};
  }
  .home-feed-card__attachment-card-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 3.8rem;
    height: 3.8rem;
    border-radius: 1rem;
    background: ${Color.logoBlue(0.12)};
    color: ${Color.logoBlue()};
    font-size: 1.75rem;
  }
  .home-feed-card__attachment-card-copy {
    display: flex;
    min-width: 0;
    flex-direction: column;
    gap: 0.16rem;
    line-height: 1.18;
  }
  .home-feed-card__attachment-card-copy span,
  .home-feed-card__attachment-card-copy small {
    color: ${Color.darkGray()};
    font-size: 1rem;
    font-weight: 800;
  }
  .home-feed-card__attachment-card-copy strong {
    min-width: 0;
    overflow: hidden;
    color: ${Color.black()};
    font-size: 1.16rem;
    font-weight: 850;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .home-feed-card__attachment-card-extension {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 3.2rem;
    min-height: 2rem;
    padding: 0.32rem 0.56rem;
    border-radius: 999px;
    background: ${Color.black(0.06)};
    color: ${Color.darkGray()};
    font-size: 1rem;
    font-weight: 900;
    line-height: 1;
  }
  .home-feed-card__reflection-preview,
  .home-feed-card__shared-topic-preview {
    box-sizing: border-box;
    gap: 0.75rem;
    height: 100%;
    min-height: 0;
    padding: 1rem;
    color: ${Color.darkerGray()};
    font-size: var(--home-feed-content-font-size);
    line-height: 1.36;
  }
  .home-feed-card__reflection-preview {
    display: grid;
    grid-template-rows: auto minmax(0, auto);
    align-content: start;
  }
  .home-feed-card__reflection-preview--with-footer {
    grid-template-rows: auto minmax(0, 1fr) auto;
  }
  .home-feed-card__reflection-preview > .home-feed-card__question-box {
    grid-row: 1;
  }
  .home-feed-card__reflection-preview > .home-feed-card__reflection-answer {
    grid-row: 2;
  }
  .home-feed-card__reflection-preview > .home-feed-card__reflection-footer {
    grid-row: 3;
  }
  .home-feed-card__shared-topic-preview {
    display: flex;
    flex-direction: column;
  }
  /* Picture Day: the picture leads, the member's description sits under it */
  .home-feed-card__picture-day-preview {
    box-sizing: border-box;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: start;
    gap: 1.2rem;
    height: 100%;
    min-height: 0;
    padding: 1rem;
    color: ${Color.darkerGray()};
  }
  .home-feed-card__picture-day-frame {
    height: 100%;
    aspect-ratio: 1;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    border: 1px solid ${Color.borderGray()};
    border-radius: 0.8rem;
    background: ${Color.whiteGray()};
    box-shadow: inset 0 0 0 1px ${Color.white(0.72)};
  }
  .home-feed-card__picture-day-image {
    display: block;
    width: 100%;
    height: 100%;
    min-height: 0;
    object-fit: cover;
  }
  .home-feed-card__picture-day-caption {
    display: grid;
    gap: 0.6rem;
    min-width: 0;
    padding-top: 0.4rem;
  }
  @media (max-width: ${mobileMaxWidth}) {
    .home-feed-card__picture-day-preview {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: minmax(0, 1fr) auto;
      align-items: stretch;
      gap: 0.7rem;
    }
    .home-feed-card__picture-day-frame {
      height: auto;
      aspect-ratio: auto;
    }
    .home-feed-card__picture-day-caption {
      padding-top: 0;
      gap: 0.3rem;
    }
  }
  .home-feed-card__picture-day-label {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    min-width: 0;
    color: ${Color.darkGray()};
    font-size: 1.1rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }
  .home-feed-card__picture-day-label .style {
    overflow: hidden;
    color: ${Color.gray()};
    font-weight: 700;
    letter-spacing: 0;
    text-overflow: ellipsis;
    text-transform: none;
    white-space: nowrap;
  }
  .home-feed-card__picture-day-prompt {
    display: -webkit-box;
    margin: 0;
    overflow: hidden;
    font-size: var(--home-feed-content-font-size);
    line-height: 1.36;
    text-overflow: ellipsis;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 7;
  }
  @media (max-width: ${mobileMaxWidth}) {
    .home-feed-card__picture-day-prompt {
      -webkit-line-clamp: 2;
    }
  }
  /* Wins over the card's blanket mobile h3 rule so the prompt title keeps its
     place above the instructions text at every breakpoint. */
  .home-feed-card__shared-topic-preview h3 {
    font-size: var(--home-feed-content-font-size);
    line-height: 1.15;
  }
  .home-feed-card__question-box {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    min-height: 0;
    flex-shrink: 0;
    padding: 0.85rem;
    border: 1px solid ${Color.borderGray()};
    border-radius: 0.8rem;
    background: ${Color.wellGray()};
    color: ${Color.darkerGray()};
    font-size: var(--home-feed-question-font-size);
    line-height: 1.32;
    overflow: hidden;
  }
  /* The prompt well's own look (frame, tint, ellipsis fade) belongs to
     SharedPromptBlock so every prompt surface stays identical; the feed only
     contributes the panel-fitting height. */
  .home-feed-card__system-prompt-box {
    flex: 1 1 auto;
    font-size: var(--home-feed-question-font-size);
  }
  .home-feed-card__question-box > div {
    --rich-text-preview-ellipsis-bg: ${Color.wellGray()};
    min-height: 0;
  }
  .home-feed-card__question-box span {
    overflow: hidden;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    text-overflow: ellipsis;
  }
  .home-feed-card__reflection-answer {
    align-self: start;
    min-height: 0;
    color: ${Color.black()};
    font-size: var(--home-feed-content-font-size);
    line-height: 1.36;
  }
  .home-feed-card__reflection-footer {
    display: flex;
    align-items: center;
    align-self: end;
    flex-wrap: nowrap;
    gap: 0.5rem;
    margin-top: 0.15rem;
    min-height: 2.35rem;
    overflow: hidden;
  }
  .home-feed-card__masterpiece-chip,
  .home-feed-card__build-status {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    min-height: 2rem;
    padding: 0.35rem 0.65rem;
    border-radius: 999px;
    font-size: 1.1rem;
    font-weight: 800;
    line-height: 1;
    white-space: nowrap;
  }
  .home-feed-card__masterpiece-chip {
    border: 1px solid ${Color.gold()};
    background: ${Color.gold(0.14)};
    color: ${Color.gold()};
  }
  .home-feed-card__refined-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    min-height: 1.35rem;
    padding: 0;
    border: 0;
    border-radius: 0;
    background: transparent;
    color: ${Color.darkerGray()};
    font-size: 1.2rem;
    font-weight: 800;
    line-height: 1.15;
    white-space: nowrap;
  }
  .home-feed-card__refined-chip span:last-child {
    font-style: italic;
  }
  .home-feed-card__refined-sparkle {
    color: ${Color.logoBlue()};
    font-size: 1.1rem;
    line-height: 1;
  }
  .home-feed-card__daily-goals-preview {
    box-sizing: border-box;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 1rem;
    height: 100%;
    padding: 1rem;
    align-items: center;
  }
  .home-feed-card__daily-goals-preview.has-media:not(.home-feed-card__daily-goals-preview--target) {
    --home-feed-daily-goals-thumb-height: 16.5rem;
    --home-feed-daily-goals-thumb-width: 11.79rem;
    display: flex;
    align-items: center;
    gap: 2rem;
  }
  .home-feed-card__daily-goals-card {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 100%;
    flex: 0 0 auto;
    min-width: 0;
    min-height: 0;
  }
  .home-feed-card__daily-goals-copy {
    display: flex;
    min-width: 0;
    flex-direction: column;
    gap: 0.55rem;
  }
  .home-feed-card__reward-chips,
  .home-feed-card__choice-list,
  .home-feed-card__build-status-row,
  .home-feed-card__build-actions {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.45rem;
    min-width: 0;
  }
  .home-feed-card__reward-chip.multiplier {
    border: 1px solid var(--reward-multiplier-border, transparent);
    background: var(--reward-multiplier-bg, ${Color.black(0.05)});
    color: var(--reward-multiplier-color, ${Color.darkGray()});
    box-shadow: var(--reward-multiplier-shadow, none);
  }
  .home-feed-card__reward-chip.multiplier svg {
    color: currentColor;
    font-size: 1rem;
  }
  .home-feed-card__reward-chip.multiplier--base {
    --reward-multiplier-bg: ${Color.black(0.05)};
    --reward-multiplier-color: ${Color.darkGray()};
  }
  .home-feed-card__reward-chip.multiplier--active {
    --reward-multiplier-bg: ${Color.logoBlue(0.12)};
    --reward-multiplier-border: ${Color.logoBlue(0.2)};
    --reward-multiplier-color: ${Color.logoBlue()};
  }
  .home-feed-card__reward-chip.multiplier--strong {
    --reward-multiplier-bg: ${Color.logoGreen(0.14)};
    --reward-multiplier-border: ${Color.logoGreen(0.3)};
    --reward-multiplier-color: ${Color.green()};
  }
  .home-feed-card__reward-chip.multiplier--major {
    --reward-multiplier-bg: ${Color.gold(0.17)};
    --reward-multiplier-border: ${Color.gold(0.38)};
    --reward-multiplier-color: ${Color.orange()};
    --reward-multiplier-shadow: 0 0.08rem 0.32rem ${Color.gold(0.2)};
  }
  .home-feed-card__reward-chip.multiplier--epic {
    --reward-multiplier-bg: ${Color.pink(0.13)};
    --reward-multiplier-border: ${Color.strongPink(0.28)};
    --reward-multiplier-color: ${Color.rose()};
    --reward-multiplier-shadow: 0 0.08rem 0.42rem ${Color.pink(0.17)};
    min-height: 2.12rem;
    padding-inline: 0.72rem;
    font-size: 1.14rem;
  }
  .home-feed-card__reward-chip.multiplier--legendary {
    --reward-multiplier-bg: linear-gradient(
      135deg,
      ${Color.black()},
      rgba(98, 73, 18, 1)
    );
    --reward-multiplier-border: ${Color.gold(0.55)};
    --reward-multiplier-color: ${Color.brightGold()};
    --reward-multiplier-shadow: 0 0.1rem 0.55rem ${Color.gold(0.22)};
    min-height: 2.18rem;
    padding-inline: 0.78rem;
    font-size: 1.18rem;
  }
  .home-feed-card__bonus-question {
    color: ${Color.darkerGray()};
    font-size: var(--home-feed-question-font-size);
    line-height: 1.35;
    overflow: hidden;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }
  .home-feed-card__choice-list span {
    max-width: 46%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    padding: 0.4rem 0.6rem;
    border: 1px solid ${Color.borderGray()};
    border-radius: 0.6rem;
    background: ${Color.whiteGray()};
    color: ${Color.darkGray()};
    font-size: var(--home-feed-compact-content-font-size);
    font-weight: 700;
  }
  .home-feed-card__build-preview {
    box-sizing: border-box;
    height: 100%;
    padding: 1.05rem 1.2rem;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    background: #f8fafc;
  }
  .home-feed-card__url-copy p,
  .home-feed-card__video-copy p {
    color: ${Color.darkGray()};
    font-size: var(--home-feed-content-font-size);
    line-height: 1.34;
    overflow: hidden;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }
    .home-feed-card__pass-preview {
      box-sizing: border-box;
      width: 100%;
      height: 100%;
      padding: 0.45rem 1.1rem 1.35rem;
      border: 0;
      border-radius: 0;
      background: #fff;
      overflow: hidden;
    }
    .home-feed-card__mission-preview,
    .home-feed-card__achievement-preview {
      display: grid;
      grid-template-columns: 8rem minmax(0, 1fr);
      align-items: center;
      gap: 1rem;
      box-shadow: none;
    }
    .home-feed-card__mission-icon,
    .home-feed-card__achievement-badge {
      display: flex;
      align-items: center;
      justify-content: center;
      min-width: 0;
    }
    .home-feed-card__mission-icon {
      width: 6.4rem;
      height: 6.4rem;
      justify-self: center;
      border-radius: 0.75rem;
      background: rgba(250, 193, 50, 0.2);
      color: ${Color.gold()};
      font-size: 2.6rem;
      box-shadow: inset 0 0 0 1px rgba(250, 193, 50, 0.28);
    }
    .home-feed-card__achievement-badge > div {
      padding: 0;
    }
    .home-feed-card__mission-copy,
    .home-feed-card__achievement-copy {
      display: flex;
      min-width: 0;
      flex-direction: column;
      gap: 0.45rem;
    }
    .home-feed-card__mission-status {
      color: ${Color.gold()};
      font-size: 1.35rem;
      font-weight: 900;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .home-feed-card__achievement-copy h3 span {
      margin-left: 0.45rem;
      color: ${Color.darkGray()};
      font-size: 1.35rem;
      font-weight: 700;
    }
    .home-feed-card__achievement-copy p,
    .home-feed-card__mission-copy p {
      color: ${Color.darkGray()};
      font-size: var(--home-feed-content-font-size);
      line-height: 1.34;
      overflow: hidden;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
    }
    .home-feed-card__mission-reward-row {
      margin-top: 0.1rem;
    }
    .home-feed-card__mission-copy .home-feed-card__reward-chip {
      min-height: 2.3rem;
      padding: 0.42rem 0.78rem;
      font-size: 1.35rem;
    }
    .home-feed-card__mission-copy h3,
    .home-feed-card__achievement-copy h3 {
      color: ${Color.black()};
      font-size: max(2.1rem, 21px);
      font-weight: 800;
      line-height: 1.2;
    }
  .home-feed-card__ai-story-preview {
    --home-feed-ai-story-color: ${Color.logoBlue()};
    --home-feed-ai-story-color-soft: ${Color.logoBlue(0.2)};
    --home-feed-ai-story-color-muted: ${Color.logoBlue(0.72)};
    box-sizing: border-box;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: 0.85rem;
    height: 100%;
    min-height: 0;
    padding: 1rem 1.15rem;
    border: 1px solid var(--home-feed-ai-story-color-soft);
    border-radius: inherit;
    background: #fff;
    color: ${Color.darkerGray()};
    font-size: var(--home-feed-content-font-size);
    line-height: 1.4;
    overflow: hidden;
  }
  .home-feed-card__ai-story-topline {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    min-height: 2.4rem;
    color: ${Color.darkGray()};
    font-size: 1.15rem;
    font-weight: 800;
    line-height: 1.25;
  }
  .home-feed-card__ai-story-topline span {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
  }
  .home-feed-card__ai-story-topline span:first-child {
    overflow: visible;
    padding-block: 0.08rem;
    line-height: 1.35;
  }
  .home-feed-card__ai-story-preview--listening
    .home-feed-card__ai-story-topline
    span:first-child {
    color: var(--home-feed-ai-story-color);
  }
  .home-feed-card__ai-story-topline .level {
    padding: 0.34rem 0.65rem;
    border-radius: 999px;
    background: var(--home-feed-ai-story-color);
    color: #fff;
  }
  .home-feed-card__ai-story-main {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.85rem;
    min-height: 0;
    overflow: hidden;
  }
  .home-feed-card__ai-story-preview--has-image .home-feed-card__ai-story-main {
    grid-template-columns: minmax(0, 1fr) minmax(10rem, 36%);
    align-items: stretch;
  }
  .home-feed-card__ai-story-copy {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: 0.75rem;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
  }
  .home-feed-card__ai-story-preview h3 {
    display: -webkit-box;
    margin: 0;
    max-height: max(5.06rem, 50.6px);
    overflow: hidden;
    color: ${Color.black()};
    font-size: max(1.78rem, 17.8px);
    font-weight: 900;
    line-height: 1.42;
    text-overflow: ellipsis;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }
  .home-feed-card__ai-story-story {
    display: -webkit-box;
    margin: 0;
    max-height: max(9.56rem, 95.6px);
    min-height: 0;
    overflow: hidden;
    color: ${Color.darkGray()};
    font-size: max(1.66rem, 16.6px);
    font-weight: 500;
    line-height: 1.44;
    text-overflow: ellipsis;
    white-space: normal;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 4;
  }
  .home-feed-card__ai-story-preview--long-title .home-feed-card__ai-story-story {
    max-height: max(7.17rem, 71.7px);
    -webkit-line-clamp: 3;
  }
  .home-feed-card__ai-story-preview--has-image .home-feed-card__ai-story-story {
    max-height: max(7.17rem, 71.7px);
    -webkit-line-clamp: 3;
  }
  .home-feed-card__ai-story-image-frame {
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    border: 1px solid var(--home-feed-ai-story-color-soft);
    border-radius: 0.8rem;
    background: ${Color.whiteGray()};
    box-shadow: inset 0 0 0 1px ${Color.white(0.72)};
  }
  .home-feed-card__ai-story-image {
    display: block;
    width: 100%;
    height: 100%;
    min-height: 0;
    object-fit: cover;
  }
  .home-feed-card__ai-story-listening-body {
    display: grid;
    min-height: 0;
    place-items: center;
    overflow: hidden;
  }
  .home-feed-card__ai-story-preview--listening .home-feed-card__ai-story-main {
    align-content: center;
    gap: 1rem;
    text-align: center;
  }
  .home-feed-card__ai-story-preview--listening
    .home-feed-card__ai-story-copy {
    align-content: center;
    gap: 1rem;
  }
  .home-feed-card__ai-story-preview--listening.home-feed-card__ai-story-preview--has-image
    .home-feed-card__ai-story-main {
    align-content: stretch;
    text-align: left;
  }
  .home-feed-card__ai-story-preview--listening h3 {
    color: ${Color.darkGray()};
    font-size: max(1.75rem, 17.5px);
    line-height: 1.34;
    text-transform: none;
  }
  .home-feed-card__audio-wave {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.28rem;
    min-height: 3.7rem;
    width: 100%;
    min-width: 0;
    margin: 0;
    padding: 0.7rem;
    border: 1px solid var(--home-feed-ai-story-color-soft);
    border-radius: 0.8rem;
    background: #fff;
  }
  .home-feed-card__audio-wave span {
    width: 0.35rem;
    height: 1rem;
    border-radius: 999px;
    background: var(--home-feed-ai-story-color-muted);
  }
  .home-feed-card__audio-wave span:nth-child(2n) {
    height: 1.7rem;
  }
  .home-feed-card__audio-wave span:nth-child(3n) {
    height: 2.45rem;
    background: var(--home-feed-ai-story-color);
  }
  .home-feed-card__audio-wave span:nth-child(5n) {
    height: 1.35rem;
  }
  .home-feed-card__audio-wave--small {
    min-height: 2.6rem;
    justify-content: flex-start;
    padding: 0.45rem 0.55rem;
  }
  .home-feed-card__audio-wave--small span {
    width: 0.28rem;
  }
  .home-feed-card__video-attachment {
    position: relative;
    width: 100%;
    height: 100%;
    min-height: 0;
    overflow: hidden;
    border-radius: 0.72rem;
    background: #111827;
  }
  .home-feed-card__video-attachment img,
  .home-feed-card__video-attachment video {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
    background: #111827;
    pointer-events: none;
  }
  .home-feed-card__video-attachment-play {
    position: absolute;
    top: 50%;
    left: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 3.35rem;
    height: 3.35rem;
    border: 2px solid rgba(255, 255, 255, 0.86);
    border-radius: 999px;
    background: rgba(17, 24, 39, 0.58);
    color: #fff;
    font-size: 1.25rem;
    pointer-events: none;
    transform: translate(-50%, -50%);
  }
  .home-feed-card__video-attachment-title {
    position: absolute;
    box-sizing: border-box;
    bottom: 0.55rem;
    left: 0.55rem;
    width: fit-content;
    max-width: calc(100% - 1.1rem);
    overflow: hidden;
    padding: 0.34rem 0.52rem;
    border-radius: 0.55rem;
    background: rgba(17, 24, 39, 0.74);
    color: #fff;
    font-size: 1.02rem;
    font-weight: 850;
    line-height: 1.15;
    pointer-events: none;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .home-feed-card__url-preview,
  .home-feed-card__video-preview {
    box-sizing: border-box;
    display: grid;
    gap: 1rem;
    height: 100%;
    padding: 1rem;
    align-items: stretch;
  }
  .home-feed-card__url-preview {
    grid-template-columns: minmax(0, 1fr) minmax(18rem, 38%);
    align-items: center;
  }
  .home-feed-card__video-preview {
    grid-template-columns: minmax(12rem, 46%) minmax(0, 1fr);
  }
  .home-feed-card__url-copy,
  .home-feed-card__video-copy {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    min-width: 0;
    justify-content: center;
  }
  .home-feed-card__video-channel {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    min-width: 0;
    color: ${Color.darkGray()};
    font-size: max(1.35rem, 13.5px);
    font-weight: 700;
    line-height: 1.2;
  }
  .home-feed-card__video-channel svg {
    flex-shrink: 0;
    color: #ff0000;
    font-size: 1.35rem;
  }
  .home-feed-card__video-channel span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .home-feed-card__video-reward {
    display: inline-flex;
    align-self: flex-start;
    align-items: center;
    gap: 0.55rem;
    max-width: 100%;
    font-size: max(1.3rem, 13px);
    font-weight: 850;
    line-height: 1;
    white-space: nowrap;
  }
  .home-feed-card__video-reward-xp,
  .home-feed-card__video-reward-coins {
    display: inline-flex;
    align-items: center;
    gap: 0.28rem;
  }
  .home-feed-card__video-reward-xp-number {
    color: ${Color.logoGreen()};
  }
  .home-feed-card__video-reward-xp-label {
    color: ${Color.gold()};
  }
  .home-feed-card__video-reward-coins {
    color: ${Color.brownOrange()};
  }
  .home-feed-card__video-reward-per {
    color: ${Color.darkGray()};
    font-weight: 700;
  }
  .home-feed-card__video-reward svg {
    flex-shrink: 0;
    font-size: 1.2rem;
  }
  .home-feed-card__url-copy h3 {
    font-size: max(2.4rem, 24px);
  }
  .home-feed-card__url-copy p {
    font-size: max(1.52rem, 15.2px);
  }
  .home-feed-card__url-copy span {
    color: ${Color.logoBlue()};
    font-size: 1.1rem;
    font-weight: 800;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .home-feed-card__url-media {
    display: flex;
    min-width: 0;
    min-height: 0;
    height: 100%;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.55rem;
  }
  .home-feed-card__url-thumb {
    width: min(100%, max(18rem, 180px));
    aspect-ratio: 1 / 1;
    min-height: 0;
    overflow: hidden;
    border: 1px solid var(--ui-border);
    border-radius: 0.8rem;
    background: ${Color.whiteGray()};
  }
  .home-feed-card__video-thumb {
    min-width: 0;
    height: 100%;
    overflow: hidden;
    border: 1px solid var(--ui-border);
    border-radius: 0.8rem;
    background: ${Color.whiteGray()};
  }
  .home-feed-card__url-thumb img,
  .home-feed-card__video-thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .home-feed-card__url-meta-description {
    display: -webkit-box;
    width: 100%;
    max-width: max(18rem, 180px);
    margin: 0;
    overflow: hidden;
    color: ${Color.darkGray()};
    font-size: 1.12rem;
    font-weight: 650;
    line-height: 1.22;
    text-overflow: ellipsis;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }
`;
